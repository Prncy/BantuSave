<?php

namespace App\Policies;

use App\Enums\LoanStatus;
use App\Models\Loan;
use App\Models\User;

class LoanPolicy
{
    /**
     * Determine whether the user can view any loans.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Determine whether the user can view the loan.
     */
    public function view(User $user, Loan $loan): bool
    {
        return $user->isPlatformAdmin() ||
            $loan->user_id === $user->id ||
            $user->isGroupAdmin($loan->group_id);
    }

    /**
     * Determine whether the user can apply for a loan.
     */
    public function create(User $user): bool
    {
        return $user->is_active;
    }

    /**
     * Determine whether the user can approve the loan.
     */
    public function approve(User $user, Loan $loan): bool
    {
        return ($user->isPlatformAdmin() || $user->isGroupAdmin($loan->group_id)) &&
            $loan->status === LoanStatus::PENDING_APPROVAL;
    }

    /**
     * Determine whether the user can reject the loan.
     */
    public function reject(User $user, Loan $loan): bool
    {
        return ($user->isPlatformAdmin() || $user->isGroupAdmin($loan->group_id)) &&
            $loan->status === LoanStatus::PENDING_APPROVAL;
    }

    /**
     * Determine whether the user can repay the loan.
     */
    public function repay(User $user, Loan $loan): bool
    {
        return ($loan->user_id === $user->id || $user->isGroupAdmin($loan->group_id) || $user->isPlatformAdmin()) &&
            in_array($loan->status, [LoanStatus::APPROVED, LoanStatus::ACTIVE], true);
    }
}
