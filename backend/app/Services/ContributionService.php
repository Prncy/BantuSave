<?php

namespace App\Services;

use App\Enums\ContributionStatus;
use App\Enums\SavingsCycleStatus;
use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\SavingsCycle;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Database-backed contribution recording (not blockchain).
 */
class ContributionService
{
    public function __construct(
        protected AuditService $audit,
        protected TransactionService $transactions,
    ) {
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function record(User $user, array $validated): Contribution
    {
        return DB::transaction(function () use ($user, $validated) {
            /** @var GroupMember $membership */
            $membership = GroupMember::query()
                ->whereKey($validated['group_member_id'])
                ->where('user_id', $user->id)
                ->where('group_id', $validated['group_id'])
                ->lockForUpdate()
                ->first();

            if ($membership === null) {
                throw ValidationException::withMessages([
                    'group_member_id' => 'You can only record contributions for your own membership.',
                ]);
            }

            if (! $membership->isActive()) {
                throw ValidationException::withMessages([
                    'group_member_id' => 'Your membership in this group is not active.',
                ]);
            }

            /** @var Group $group */
            $group = Group::query()->whereKey($validated['group_id'])->lockForUpdate()->firstOrFail();

            if (! empty($validated['reference_number'])) {
                $duplicate = Contribution::query()
                    ->where('group_id', $group->id)
                    ->where('reference_number', $validated['reference_number'])
                    ->exists();

                if ($duplicate) {
                    throw ValidationException::withMessages([
                        'reference_number' => 'This payment reference has already been recorded.',
                    ]);
                }
            }

            $status = ContributionStatus::from($validated['status'] ?? ContributionStatus::PAID->value);
            $expectedAmount = $this->resolveExpectedAmount($validated, $group, $membership);
            $actualAmount = $this->resolveActualAmount($validated, $status);
            $outstandingAmount = max(0, round($expectedAmount - $actualAmount, 2));

            if ($actualAmount <= 0 && $status === ContributionStatus::PAID) {
                throw ValidationException::withMessages([
                    'actual_amount' => 'Paid contributions must have an amount greater than zero.',
                ]);
            }

            if ($actualAmount > $expectedAmount && $status === ContributionStatus::PAID) {
                throw ValidationException::withMessages([
                    'actual_amount' => 'Contribution amount cannot exceed the expected amount.',
                ]);
            }

            $contribution = Contribution::create([
                'group_member_id' => $membership->id,
                'savings_cycle_id' => $validated['savings_cycle_id'] ?? null,
                'user_id' => $user->id,
                'group_id' => $group->id,
                'contribution_number' => $validated['contribution_number'] ?? null,
                'period_start_date' => $validated['period_start_date'] ?? null,
                'period_end_date' => $validated['period_end_date'] ?? null,
                'due_date' => $validated['due_date'] ?? today(),
                'expected_amount' => $expectedAmount,
                'actual_amount' => $actualAmount,
                'outstanding_amount' => $outstandingAmount,
                'status' => $status,
                'method' => $validated['method'] ?? null,
                'reference_number' => $validated['reference_number'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'paid_at' => $status === ContributionStatus::PAID ? now() : null,
                'received_by_id' => $user->id,
            ]);

            if ($status === ContributionStatus::PAID) {
                $this->transactions->createLedgerEntry(
                    type: TransactionType::CONTRIBUTION,
                    amount: $contribution->actual_amount,
                    attributes: [
                        'group_id' => $contribution->group_id,
                        'user_id' => $contribution->user_id,
                        'description' => $contribution->notes ?: 'Contribution recorded',
                        'reference_number' => $contribution->reference_number,
                        'contribution_id' => $contribution->id,
                        'posted_by_id' => $user->id,
                        'posted_at' => now(),
                    ],
                    status: TransactionStatus::COMPLETED,
                );

                $group->increment('current_savings', $contribution->actual_amount);
                $group->increment('cash_on_hand', $contribution->actual_amount);
                $membership->increment('total_contributed', $contribution->actual_amount);

                if ($contribution->savings_cycle_id) {
                    SavingsCycle::query()
                        ->whereKey($contribution->savings_cycle_id)
                        ->where('group_id', $group->id)
                        ->increment('total_collected_amount', $contribution->actual_amount);
                }
            }

            $this->audit->contributionCreated(
                contributionId: $contribution->id,
                groupId: $contribution->group_id,
                userId: $contribution->user_id,
                actor: $user,
            );

            return $contribution->fresh(['group', 'savingsCycle']);
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    protected function resolveExpectedAmount(array $validated, Group $group, GroupMember $membership): float
    {
        if (isset($validated['expected_amount'])) {
            return round((float) $validated['expected_amount'], 2);
        }

        if (! empty($validated['savings_cycle_id'])) {
            $cycle = SavingsCycle::query()
                ->whereKey($validated['savings_cycle_id'])
                ->where('group_id', $group->id)
                ->first();

            if ($cycle !== null) {
                return round((float) $cycle->contribution_amount, 2);
            }
        }

        if ($group->contribution_amount !== null) {
            return round((float) $group->contribution_amount, 2);
        }

        return 0.0;
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    protected function resolveActualAmount(array $validated, ContributionStatus $status): float
    {
        if (! array_key_exists('actual_amount', $validated)) {
            return $status === ContributionStatus::PAID ? 0.0 : 0.0;
        }

        return round(max(0, (float) $validated['actual_amount']), 2);
    }
}
