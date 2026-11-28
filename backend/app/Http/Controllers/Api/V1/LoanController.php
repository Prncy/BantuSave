<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\GroupMemberStatus;
use App\Enums\LoanRepaymentStatus;
use App\Enums\LoanStatus;
use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loan\RepayLoanRequest;
use App\Http\Requests\Loan\StoreLoanRequest;
use App\Http\Resources\LoanResource;
use App\Models\Group;
use App\Models\Loan;
use App\Models\LoanRepayment;
use App\Services\AuditService;
use App\Services\LoanCalculationService;
use App\Services\LoanEligibilityService;
use App\Services\NotificationService;
use App\Services\TransactionService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LoanController extends Controller
{
    public function __construct(
        protected AuditService $audit,
        protected TransactionService $transactions,
        protected LoanEligibilityService $eligibilityService,
        protected LoanCalculationService $calculationService,
        protected NotificationService $notifications,
    ) {
    }

    /**
     * GET /api/v1/loans
     */
    public function index(Request $request): JsonResponse
    {
        $query = Loan::with([
            'group:id,name,group_code',
            'user:id,first_name,last_name',
        ]);

        $user = $request->user();
        if (! $user->isPlatformAdmin()) {
            // Normal loan index shows: (a) user's own loans, OR (b) loans of groups where user is Group Leader (so they can review pending approvals).
            // Platform Admin retains the full platform-wide view for support purposes only — the Group Leader is the ordinary approver.
            $leaderGroupIds = $user->groupMemberships()
                ->where('role_in_group', UserRole::GROUP_ADMIN->value)
                ->where('status', GroupMemberStatus::ACTIVE->value)
                ->pluck('group_id');

            $query->where(function ($q) use ($user, $leaderGroupIds) {
                $q->where('user_id', $user->id);
                if ($leaderGroupIds->isNotEmpty()) {
                    $q->orWhereIn('group_id', $leaderGroupIds);
                }
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('group_id')) {
            $query->where('group_id', $request->string('group_id'));
        }

        $loans = $query->latest('applied_at')->paginate($request->integer('per_page', 15));

        return $this->success(LoanResource::collection($loans));
    }

    /**
     * POST /api/v1/loans
     */
    public function store(StoreLoanRequest $request): JsonResponse
    {
        $group = Group::findOrFail($request->input('group_id'));
        $user = $request->user();

        // 1. Eligibility Check — backend is the single source of truth
        $eligibility = $this->eligibilityService->checkEligibility($user, $group);
        if (! $eligibility['eligible']) {
            return response()->json([
                'success' => false,
                'message' => 'You are not eligible for a loan.',
                'reason'  => $eligibility['reason'],
            ], 422);
        }

        $principal = (float) $request->input('principal_amount');
        $maxAmount = (float) $eligibility['maximum_eligible_amount'];

        if ($principal > $maxAmount) {
            return response()->json([
                'success' => false,
                'message' => "Requested amount exceeds maximum eligible amount of K{$maxAmount}.",
            ], 422);
        }

        $termMonths   = (int) $request->input('loan_term_months');
        $interestRate = (float) $eligibility['interest_rate'];
        $frequency    = $request->input('repayment_frequency', 'MONTHLY');

        // Preliminary calculation (recalculated on approval; stored here for display only)
        $terms = $this->calculationService->calculateTerms($principal, $interestRate, $termMonths, $frequency);

        $member = $group->members()->where('user_id', $user->id)->firstOrFail();

        $loan = Loan::create([
            'group_id'            => $group->id,
            'group_member_id'     => $member->id,
            'user_id'             => $user->id,
            'loan_number'         => 'LN-' . strtoupper(Str::random(4)) . '-' . now()->format('Ymd'),
            'principal_amount'    => $principal,
            'interest_rate'       => $terms['interest_rate'],
            'interest_type'       => 'SIMPLE',
            'loan_term_months'    => $termMonths,
            'total_repayable'     => $terms['total_repayable'],
            'total_paid'          => 0,
            'outstanding_balance' => $terms['total_repayable'],
            'status'              => LoanStatus::PENDING_APPROVAL->value,
            'purpose'             => $request->input('purpose'),
            'security_provided'   => $request->input('security_provided'),
            'repayment_frequency' => $frequency,
            'applied_at'          => now(),
        ]);

        $this->audit->loanRequested(
            loanId:  $loan->id,
            groupId: $loan->group_id,
            userId:  $loan->user_id,
            actor:   $user,
        );

        $this->notifications->loanSubmitted($loan);

        return response()->json([
            'success' => true,
            'message' => 'Loan application submitted for approval.',
            'data'    => new LoanResource($loan),
        ], 201);
    }

    /**
     * GET /api/v1/loans/{loan}
     */
    public function show(Request $request, Loan $loan): JsonResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin()
                || $loan->user_id === $request->user()->id
                || $request->user()->isGroupAdmin($loan->group_id),
            403,
            'You do not have access to this loan.'
        );

        $loan->load([
            'group:id,name,group_code',
            'user:id,first_name,last_name,email',
            'repayments',
            'groupMember',
        ]);

        // Attach live eligibility data for review UI (pending loans only)
        if ($loan->status === LoanStatus::PENDING_APPROVAL) {
            $eligibility = $this->eligibilityService->checkEligibility($loan->user, $loan->group);
            $loan->setAttribute('eligibility', $eligibility);
        }

        return $this->success(new LoanResource($loan));
    }

    /**
     * POST /api/v1/loans/{loan}/approve
     */
    public function approve(Request $request, Loan $loan): JsonResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin() || $request->user()->isGroupAdmin($loan->group_id),
            403,
            'Only group or platform admins can approve loans.'
        );

        return DB::transaction(function () use ($request, $loan) {
            // Pessimistic lock to prevent double-approval races
            $loan = Loan::where('id', $loan->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                $loan->status === LoanStatus::PENDING_APPROVAL,
                400,
                'Loan is not in an approvable state.'
            );

            // Re-check eligibility at approval time, ignoring this loan's own pending status
            $eligibility = $this->eligibilityService->checkEligibility($loan->user, $loan->group, $loan->id);
            if (! $eligibility['eligible']) {
                abort(400, "Borrower is no longer eligible: {$eligibility['reason']}");
            }

            // Recalculate terms at approval time (group rules may have changed since application)
            $terms = $this->calculationService->calculateTerms(
                (float) $loan->principal_amount,
                (float) $eligibility['interest_rate'],
                (int)   $loan->loan_term_months,
                $loan->repayment_frequency->value
            );

            $disbursedAt = now();

            // Generate the repayment schedule
            $schedule = $this->calculationService->generateSchedule(
                $terms['principal'],
                $terms['total_interest'],
                $terms['installment_count'],
                $disbursedAt,
                $loan->repayment_frequency->value
            );

            $expectedFirstPaymentDate = $schedule->isNotEmpty()
                ? Carbon::parse($schedule->first()['due_date'])
                : $disbursedAt->copy()->addMonth();

            $expectedMaturityDate = $schedule->isNotEmpty()
                ? Carbon::parse($schedule->last()['due_date'])
                : null;

            // Update the loan record — recalculated totals supersede the application estimates
            $loan->update([
                'interest_rate'              => $terms['interest_rate'],
                'total_repayable'            => $terms['total_repayable'],
                'outstanding_balance'        => $terms['total_repayable'],
                'status'                     => LoanStatus::APPROVED->value,
                'approved_at'                => now(),
                'approved_by_id'             => $request->user()->id,
                'disbursed_at'               => $disbursedAt,
                'expected_first_payment_date'=> $expectedFirstPaymentDate,
                'expected_maturity_date'     => $expectedMaturityDate,
            ]);

            // Persist the installment schedule
            // Each row = scheduled installment; actual payment data starts at zero
            foreach ($schedule as $item) {
                LoanRepayment::create([
                    'loan_id'          => $loan->id,
                    'user_id'          => $loan->user_id,
                    'group_member_id'  => $loan->group_member_id,
                    'installment_number'=> $item['installment_number'],
                    'due_date'         => $item['due_date'],
                    'expected_principal'=> $item['expected_principal'],
                    'expected_interest' => $item['expected_interest'],
                    'expected_total'   => $item['expected_total'],
                    // Actual payment fields start at zero — filled when borrower pays
                    'actual_paid'      => 0,
                    'principal_paid'   => 0,
                    'interest_paid'    => 0,
                    'penalty_paid'     => 0,
                    'status'           => LoanRepaymentStatus::PENDING->value,
                ]);
            }

            // Record disbursement in the ledger — this is the only accounting entry for the outgoing funds
            $disbursementTxn = $this->transactions->createLedgerEntry(
                type:   TransactionType::LOAN_DISBURSEMENT,
                amount: (float) $loan->principal_amount,
                attributes: [
                    'group_id'        => $loan->group_id,
                    'user_id'         => $loan->user_id,
                    'description'     => "Loan disbursement: {$loan->loan_number}",
                    'reference_number'=> 'LD-' . strtoupper(Str::random(6)),
                    'posted_by_id'    => $request->user()->id,
                    'posted_at'       => now(),
                ],
                status: TransactionStatus::COMPLETED,
            );

            // Link the disbursement transaction back to the loan
            $loan->update(['disbursement_transaction_id' => $disbursementTxn->id]);

            $this->audit->loanApproved(
                loanId:  $loan->id,
                groupId: $loan->group_id,
                userId:  $loan->user_id,
                actor:   $request->user(),
            );

            $this->notifications->loanApproved($loan);

            return $this->success(
                new LoanResource($loan->fresh(['repayments'])),
                'Loan approved and repayment schedule generated.'
            );
        });
    }

    /**
     * POST /api/v1/loans/{loan}/reject
     */
    public function reject(Request $request, Loan $loan): JsonResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin() || $request->user()->isGroupAdmin($loan->group_id),
            403,
            'Only group or platform admins can reject loans.'
        );

        $request->validate([
            'rejection_reason' => ['required', 'string', 'max:1000'],
        ]);

        abort_unless(
            $loan->status === LoanStatus::PENDING_APPROVAL,
            400,
            'Loan cannot be rejected in current state.'
        );

        $reason = (string) ($request->input('rejection_reason') ?? 'Loan rejected.');

        $loan->update([
            'status'           => LoanStatus::REJECTED->value,
            'approved_at'      => now(),
            'approved_by_id'   => $request->user()->id,
            'rejection_reason' => $reason,
        ]);

        $this->audit->loanRejected(
            loanId:  $loan->id,
            groupId: $loan->group_id,
            userId:  $loan->user_id,
            actor:   $request->user(),
        );

        $this->notifications->loanRejected($loan, $reason);

        return $this->success(new LoanResource($loan->fresh()), 'Loan rejected.');
    }

    /**
     * POST /api/v1/loans/{loan}/repay
     */
    public function repay(RepayLoanRequest $request, Loan $loan): JsonResponse
    {
        abort_unless(
            in_array($loan->status, [LoanStatus::APPROVED, LoanStatus::ACTIVE], true),
            400,
            'This loan does not accept repayments in its current state.'
        );

        return DB::transaction(function () use ($request, $loan) {
            $loan = Loan::where('id', $loan->id)->lockForUpdate()->firstOrFail();

            // Use ->input() to get the raw scalar value; never ->string() for numeric fields
            $amount = (float) $request->input('amount');

            if ($amount <= 0) {
                abort(400, 'Repayment amount must be positive.');
            }

            $outstanding = (float) $loan->outstanding_balance;
            if ($amount > $outstanding) {
                abort(400, "Cannot repay more than the outstanding balance of K{$outstanding}.");
            }

            // Apply payment to the oldest unpaid scheduled installment
            $installment = $loan->repayments()
                ->whereIn('status', [LoanRepaymentStatus::PENDING->value, LoanRepaymentStatus::PARTIAL->value])
                ->orderBy('due_date', 'asc')
                ->orderBy('installment_number', 'asc')
                ->lockForUpdate()
                ->first();

            $referenceNumber = $request->input('reference_number') ?: ('REP-' . strtoupper(Str::random(6)));

            if ($installment) {
                // Scheduled installment path — fill actual payment columns
                $alreadyPaid    = (float) $installment->actual_paid;
                $remainingOnRow = (float) $installment->expected_total - $alreadyPaid;
                $applied        = min($amount, $remainingOnRow);
                $newActualPaid  = $alreadyPaid + $applied;

                // Pro-rate principal vs interest splits proportionally
                $pct = $installment->expected_total > 0
                    ? ($applied / (float) $installment->expected_total)
                    : 0;

                $installment->update([
                    'actual_paid'      => $newActualPaid,
                    'principal_paid'   => min($newActualPaid, (float) $installment->expected_principal),
                    'interest_paid'    => max(0, $newActualPaid - (float) $installment->expected_principal),
                    'status'           => $newActualPaid >= (float) $installment->expected_total
                        ? LoanRepaymentStatus::PAID->value
                        : LoanRepaymentStatus::PARTIAL->value,
                    'paid_at'          => now(),
                    'reference_number' => $referenceNumber,
                    'notes'            => $request->input('notes'),
                    'received_by_id'   => $request->user()->id,
                    // method left null when not provided — avoids ContributionMethod cast error
                    'method'           => $request->input('method') ?: null,
                ]);

                $repaymentId = $installment->id;
            } else {
                // No scheduled installment found — create an unscheduled repayment record
                $newRepayment = LoanRepayment::create([
                    'loan_id'           => $loan->id,
                    'user_id'           => $loan->user_id,
                    'group_member_id'   => $loan->group_member_id,
                    'expected_principal'=> 0,
                    'expected_interest' => 0,
                    'expected_total'    => $amount,
                    'actual_paid'       => $amount,
                    'principal_paid'    => 0,
                    'interest_paid'     => 0,
                    'penalty_paid'      => 0,
                    'status'            => LoanRepaymentStatus::PAID->value,
                    'paid_at'           => now(),
                    'reference_number'  => $referenceNumber,
                    'notes'             => $request->input('notes'),
                    'received_by_id'    => $request->user()->id,
                    'method'            => $request->input('method') ?: null,
                ]);

                $repaymentId = $newRepayment->id;
            }

            // Update loan totals
            $newTotalPaid   = (float) $loan->total_paid + $amount;
            $newOutstanding = round(max(0, (float) $loan->total_repayable - $newTotalPaid), 2);
            $isFullyRepaid  = $newOutstanding <= 0;

            $loan->update([
                'total_paid'          => $newTotalPaid,
                'outstanding_balance' => $newOutstanding,
                'status'              => $isFullyRepaid ? LoanStatus::REPAID->value : $loan->status->value,
                'fully_paid_at'       => $isFullyRepaid ? now() : null,
            ]);

            // Record repayment in the single ledger — links back via loan_repayment_id
            $this->transactions->createLedgerEntry(
                type:   TransactionType::LOAN_REPAYMENT,
                amount: $amount,
                attributes: [
                    'group_id'          => $loan->group_id,
                    'user_id'           => $loan->user_id,
                    'description'       => $request->input('notes') ?: 'Loan repayment',
                    'reference_number'  => $referenceNumber,
                    'loan_repayment_id' => $repaymentId,
                    'posted_by_id'      => $request->user()->id,
                    'posted_at'         => now(),
                ],
                status: TransactionStatus::COMPLETED,
            );

            $this->audit->loanRepaid(
                repaymentId: $repaymentId,
                loanId:      $loan->id,
                groupId:     $loan->group_id,
                userId:      $loan->user_id,
                actor:       $request->user(),
            );

            $this->notifications->loanRepaymentRecorded($loan, $amount);

            return response()->json([
                'success' => true,
                'message' => 'Repayment recorded successfully.',
                'data'    => [
                    'outstanding_balance' => $newOutstanding,
                    'is_fully_repaid'     => $isFullyRepaid,
                ],
            ], 201);
        });
    }
}
