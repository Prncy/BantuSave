<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ContributionStatus;
use App\Enums\GroupMemberStatus;
use App\Enums\LoanRepaymentStatus;
use App\Enums\LoanStatus;
use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\GroupMember;
use App\Models\Loan;
use App\Models\LoanRepayment;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * GET /api/v1/dashboard
     * Aggregated live dashboard for the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        // 1. Total savings across user's active memberships
        $memberships = GroupMember::query()
            ->where('user_id', $user->id)
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->with(['group.savingsCycles' => function ($q) {
                $q->where('status', \App\Enums\SavingsCycleStatus::ACTIVE->value);
            }])
            ->get();

        $totalSavings = $memberships->sum(fn ($m) => (float) $m->total_contributed);
        $activeGroupsCount = $memberships->count();

        // 2. Outstanding loans and active loan count
        $activeLoans = Loan::query()
            ->where('user_id', $user->id)
            ->where('status', LoanStatus::ACTIVE->value)
            ->get();

        $outstandingLoanBalance = $activeLoans->sum(fn ($l) => (float) $l->outstanding_balance);
        $activeLoansCount = $activeLoans->count();

        // 3. Next upcoming contribution
        $nextContribution = Contribution::query()
            ->where('user_id', $user->id)
            ->whereIn('status', [ContributionStatus::PENDING->value, ContributionStatus::PARTIAL->value])
            ->whereNotNull('due_date')
            ->orderBy('due_date')
            ->with('group:id,name')
            ->first();

        // 4. Next upcoming loan repayment
        $nextRepayment = LoanRepayment::query()
            ->where('user_id', $user->id)
            ->whereIn('status', [LoanRepaymentStatus::PENDING->value, LoanRepaymentStatus::PARTIAL->value])
            ->whereNotNull('due_date')
            ->orderBy('due_date')
            ->with('loan.group:id,name')
            ->first();

        // 5. Recent activity (from transactions table)
        $recentTransactions = Transaction::query()
            ->where('user_id', $user->id)
            ->with(['group:id,name'])
            ->latest('transaction_date')
            ->take(10)
            ->get()
            ->map(function (Transaction $t) {
                return [
                    'id' => $t->id,
                    'transaction_number' => $t->transaction_number,
                    'type' => $t->type->value ?? (string) $t->type,
                    'amount' => (string) $t->amount,
                    'status' => $t->status->value ?? (string) $t->status,
                    'description' => $t->description ?? $t->type->value ?? 'Transaction',
                    'transaction_date' => $t->transaction_date?->toIso8601String() ?? $t->created_at?->toIso8601String(),
                    'group_id' => $t->group_id,
                    'group_name' => $t->group?->name,
                    'reference_number' => $t->reference_number,
                ];
            });

        // 6. Group summaries for the user
        $groupSummaries = $memberships->map(function (GroupMember $m) {
            $group = $m->group;
            $activeCycle = $group?->savingsCycles?->first();

            $cycleProgress = 0;
            if ($activeCycle && (float) $activeCycle->total_expected_amount > 0) {
                $cycleProgress = round(
                    ((float) $activeCycle->total_collected_amount / (float) $activeCycle->total_expected_amount) * 100,
                    1
                );
            }

            return [
                'id' => $group?->id,
                'name' => $group?->name,
                'role' => $m->role_in_group->value,
                'role_label' => $m->role_in_group->label(),
                'member_count' => $group?->member_count ?? 1,
                'location' => $group?->location ?? $group?->province,
                'total_saved' => (string) $m->total_contributed,
                'cycle_name' => $activeCycle?->name ?? ($activeCycle ? "Cycle {$activeCycle->cycleNumber}" : null),
                'cycle_progress' => $cycleProgress,
                'contribution_amount' => (string) ($group?->contribution_amount ?? 0),
                'contribution_frequency' => $group?->contribution_frequency ?? 'MONTHLY',
                'status' => $group?->status?->value ?? (string) $group?->status,
            ];
        });

        // 7. Unread notifications count
        $unreadNotificationsCount = $user->notifications()
            ->where('status', \App\Enums\NotificationStatus::UNREAD->value)
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'currency' => 'ZMW',
                'symbol' => 'K',
                'total_savings' => number_format($totalSavings, 2, '.', ''),
                'active_groups_count' => $activeGroupsCount,
                'outstanding_loan_balance' => number_format($outstandingLoanBalance, 2, '.', ''),
                'active_loans_count' => $activeLoansCount,
                'next_contribution' => $nextContribution ? [
                    'id' => $nextContribution->id,
                    'group_id' => $nextContribution->group_id,
                    'group_name' => $nextContribution->group?->name,
                    'amount' => (string) $nextContribution->expected_amount,
                    'due_date' => $nextContribution->due_date?->toDateString(),
                    'status' => $nextContribution->status->value ?? (string) $nextContribution->status,
                ] : null,
                'next_repayment' => $nextRepayment ? [
                    'id' => $nextRepayment->id,
                    'loan_id' => $nextRepayment->loan_id,
                    'loan_number' => $nextRepayment->loan?->loan_number,
                    'group_name' => $nextRepayment->loan?->group?->name,
                    'amount' => (string) $nextRepayment->expected_total,
                    'due_date' => $nextRepayment->due_date?->toDateString(),
                    'status' => $nextRepayment->status->value ?? (string) $nextRepayment->status,
                ] : null,
                'recent_activity' => $recentTransactions,
                'group_summaries' => $groupSummaries,
                'unread_notifications_count' => $unreadNotificationsCount,
            ],
        ]);
    }
}
