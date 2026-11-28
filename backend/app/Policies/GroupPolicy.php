<?php

namespace App\Policies;

use App\Models\Group;
use App\Models\User;

class GroupPolicy
{
    /**
     * Determine whether the user can view any groups.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Determine whether the user can view the group.
     */
    public function view(User $user, Group $group): bool
    {
        return $user->isPlatformAdmin() ||
            $user->groupMemberships()->where('group_id', $group->id)->exists();
    }

    /**
     * Determine whether the user can create groups.
     */
    public function create(User $user): bool
    {
        return $user->is_active;
    }

    /**
     * Determine whether the user can update the group.
     */
    public function update(User $user, Group $group): bool
    {
        return $user->isPlatformAdmin() || $user->isGroupAdmin($group->id);
    }

    /**
     * Determine whether the user can add members to the group.
     */
    public function addMember(User $user, Group $group): bool
    {
        return $user->isPlatformAdmin() || $user->isGroupAdmin($group->id);
    }

    /**
     * Determine whether the user can record a contribution for this group.
     */
    public function recordContribution(User $user, Group $group): bool
    {
        if (! $user->is_active) {
            return false;
        }

        return $user->groupMemberships()
            ->where('group_id', $group->id)
            ->where('status', \App\Enums\GroupMemberStatus::ACTIVE->value)
            ->exists();
    }
}
