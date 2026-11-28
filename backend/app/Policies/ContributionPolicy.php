<?php

namespace App\Policies;

use App\Models\Contribution;
use App\Models\Group;
use App\Models\User;

class ContributionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_active;
    }

    public function view(User $user, Contribution $contribution): bool
    {
        return $user->isPlatformAdmin() || $contribution->user_id === $user->id;
    }

    public function create(User $user, Group $group): bool
    {
        return $user->is_active && $user->groupMemberships()
            ->where('group_id', $group->id)
            ->where('status', \App\Enums\GroupMemberStatus::ACTIVE->value)
            ->exists();
    }
}
