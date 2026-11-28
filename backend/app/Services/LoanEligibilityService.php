<?php

namespace App\Services;

use App\Enums\GroupMemberStatus;
use App\Enums\LoanStatus;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\Loan;
use App\Models\User;

class LoanEligibilityService
{
    /**
     * Determine if a user is eligible for a loan in a specific group.
     */
    public function checkEligibility(User $user, Group $group, ?string $ignoreLoanId = null): array
    {
        $member = GroupMember::where('user_id', $user->id)
            ->where('group_id', $group->id)
            ->first();

        if (!$member) {
            return $this->ineligibleResult('User is not a member of this group.');
        }

        if ($member->status !== GroupMemberStatus::ACTIVE) {
            return $this->ineligibleResult('Membership is not active.');
        }

        // Check for existing pending loans
        $pendingQuery = Loan::where('user_id', $user->id)
            ->where('group_id', $group->id)
            ->where('status', LoanStatus::PENDING_APPROVAL);
            
        if ($ignoreLoanId) {
            $pendingQuery->where('id', '!=', $ignoreLoanId);
        }

        $pendingLoan = $pendingQuery->first();

        if ($pendingLoan) {
            return $this->ineligibleResult('You already have a pending loan application in this group.');
        }

        // Check for existing active/approved loans
        $activeLoan = Loan::where('user_id', $user->id)
            ->where('group_id', $group->id)
            ->whereIn('status', [LoanStatus::APPROVED, LoanStatus::ACTIVE])
            ->first();

        $existingOutstanding = 0;
        if ($activeLoan) {
            $existingOutstanding = (float) $activeLoan->outstanding_balance;
            return $this->ineligibleResult('You already have an active loan. Please repay it before applying for a new one.', $existingOutstanding);
        }

        $currentSavings = (float) $member->total_contributed - (float) $member->total_withdrawn;
        
        // Group rules
        $minSavingsRequired = $this->getGroupRuleValue($group, 'min_savings_for_loan', 0);
        
        if ($currentSavings < $minSavingsRequired) {
            return $this->ineligibleResult("Your current savings (K{$currentSavings}) are below the minimum required (K{$minSavingsRequired}).", 0, $currentSavings);
        }

        $multiplier = $this->getGroupRuleValue($group, 'max_loan_multiplier', 3.0);
        $maxEligibleAmount = $currentSavings * $multiplier;

        return [
            'eligible' => true,
            'current_savings' => $currentSavings,
            'minimum_required_savings' => (float)$minSavingsRequired,
            'maximum_eligible_amount' => $maxEligibleAmount,
            'existing_outstanding_loan' => $existingOutstanding,
            'reason' => 'Eligible for loan.',
            'interest_rate' => $this->getGroupRuleValue($group, 'loan_interest_rate', 10.0),
        ];
    }

    private function ineligibleResult(string $reason, float $existingOutstanding = 0, float $currentSavings = 0): array
    {
        return [
            'eligible' => false,
            'current_savings' => $currentSavings,
            'minimum_required_savings' => 0,
            'maximum_eligible_amount' => 0,
            'existing_outstanding_loan' => $existingOutstanding,
            'reason' => $reason,
            'interest_rate' => 0,
        ];
    }

    private function getGroupRuleValue(Group $group, string $ruleKey, float $default): float
    {
        $rule = $group->rules()->where('rule_key', $ruleKey)->where('is_active', true)->first();
        if ($rule) {
            return (float) $rule->rule_value;
        }
        return $default;
    }
}
