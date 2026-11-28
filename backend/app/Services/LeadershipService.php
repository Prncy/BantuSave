<?php

namespace App\Services;

use App\Enums\GroupMemberStatus;
use App\Enums\LeadershipChangeRequestStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\LeadershipChangeRequest;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

class LeadershipService
{
    public function __construct(
        protected AuditService $audit,
        protected NotificationService $notifications,
    ) {}

    public function getCurrentLeader(Group $group): ?GroupMember
    {
        return $group->members()
            ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->orderBy('created_at', 'asc')
            ->first();
    }

    public function validateProposedLeader(Group $group, User|string $user): GroupMember
    {
        $userId = $user instanceof User ? $user->id : $user;

        $member = $group->members()->where('user_id', $userId)->first();

        if (!$member) {
            throw new InvalidArgumentException('The proposed leader is not a member of this group.');
        }

        if ($member->status === GroupMemberStatus::SUSPENDED) {
            throw new InvalidArgumentException('Suspended members cannot become Group Leader.');
        }

        if ($member->status === GroupMemberStatus::REMOVED || $member->status === GroupMemberStatus::LEFT) {
            throw new InvalidArgumentException('Removed/left members cannot become Group Leader.');
        }

        if ($member->status !== GroupMemberStatus::ACTIVE) {
            throw new InvalidArgumentException('Only active group members can become Group Leader.');
        }

        if (in_array($member->role_in_group, [UserRole::GROUP_ADMIN, UserRole::TREASURER], true)) {
            throw new InvalidArgumentException('This member is already the Group Leader.');
        }

        if ($member->role_in_group === UserRole::PLATFORM_ADMIN) {
            throw new InvalidArgumentException('Platform Admin cannot be assigned as a group role.');
        }

        return $member;
    }

    public function createRequest(
        Group $group,
        User $requestedBy,
        User|string $proposedNewLeader,
        string $reason,
    ): LeadershipChangeRequest {
        $currentLeader = $this->getCurrentLeader($group);
        if (!$currentLeader) {
            throw new InvalidArgumentException('This group currently has no active Group Leader.');
        }

        $proposedMember = $this->validateProposedLeader($group, $proposedNewLeader);

        $isCurrentLeader = $currentLeader->user_id === $requestedBy->id;
        $isGroupLeader = $requestedBy->isGroupLeader($group->id);
        $isPlatformAdmin = $requestedBy->isPlatformAdmin();
        $isActiveMember = $group->members()
            ->where('user_id', $requestedBy->id)
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->exists();

        if (!$isCurrentLeader && !$isGroupLeader && !$isPlatformAdmin && !$isActiveMember) {
            throw new RuntimeException('Only active group members, the Group Leader, or Platform Admin may request a leadership change.');
        }

        $pendingCount = LeadershipChangeRequest::where('group_id', $group->id)
            ->where('status', LeadershipChangeRequestStatus::PENDING)
            ->count();
        if ($pendingCount > 0) {
            throw new RuntimeException('There is already a pending leadership change request for this group.');
        }

        $request = LeadershipChangeRequest::create([
            'group_id' => $group->id,
            'current_leader_id' => $currentLeader->user_id,
            'proposed_new_leader_id' => $proposedMember->user_id,
            'reason' => $reason,
            'requested_by_id' => $requestedBy->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $request->load(['group', 'currentLeader', 'proposedNewLeader', 'requestedBy']);

        $this->audit->groupLeaderChangeRequested(
            requestId: $request->id,
            groupId: $group->id,
            currentLeaderId: $currentLeader->user_id,
            proposedLeaderId: $proposedMember->user_id,
            requestedById: $requestedBy->id,
            actor: $requestedBy,
        );

        $this->notifications->leadershipChangeRequested($request);

        return $request;
    }

    public function approveRequest(LeadershipChangeRequest $request, User $reviewedBy, ?string $reviewNotes = null): LeadershipChangeRequest
    {
        if ($request->status !== LeadershipChangeRequestStatus::PENDING) {
            throw new RuntimeException('This leadership change request is no longer pending.');
        }

        return DB::transaction(function () use ($request, $reviewedBy, $reviewNotes) {
            /** @var LeadershipChangeRequest $lockedRequest */
            $lockedRequest = LeadershipChangeRequest::where('id', $request->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedRequest->status !== LeadershipChangeRequestStatus::PENDING) {
                throw new RuntimeException('This leadership change request is no longer pending.');
            }

            $group = Group::where('id', $lockedRequest->group_id)->first();
            if (!$group) {
                throw new RuntimeException('The group does not exist.');
            }
            if ($group->status !== \App\Enums\GroupStatus::ACTIVE) {
                throw new RuntimeException('Leadership can only be transferred for an active group.');
            }

            $currentLeaderId = $lockedRequest->current_leader_id;
            $proposedLeaderId = $lockedRequest->proposed_new_leader_id;

            $currentMember = GroupMember::where('group_id', $group->id)
                ->where('user_id', $currentLeaderId)
                ->lockForUpdate()
                ->first();

            $proposedMember = GroupMember::where('group_id', $group->id)
                ->where('user_id', $proposedLeaderId)
                ->lockForUpdate()
                ->first();

            if (!$currentMember || !in_array($currentMember->role_in_group, [UserRole::GROUP_ADMIN, UserRole::TREASURER], true)) {
                throw new RuntimeException('Current leader record is invalid or no longer holds leadership.');
            }
            if ($currentMember->status !== GroupMemberStatus::ACTIVE) {
                throw new RuntimeException('The current Group Leader must be active to complete this change.');
            }

            $this->validateProposedLeader($group, $proposedLeaderId);
            if (!$proposedMember || $proposedMember->role_in_group !== UserRole::MEMBER) {
                throw new InvalidArgumentException('The proposed new leader must be an active MEMBER of the group.');
            }

            $oldLeaderRole = $currentMember->role_in_group->value;

            $currentMember->role_in_group = UserRole::MEMBER;
            $currentMember->save();

            $this->audit->memberRoleChanged(
                memberId: $currentMember->id,
                groupId: $group->id,
                userId: $currentMember->user_id,
                oldRole: $oldLeaderRole,
                newRole: UserRole::MEMBER->value,
                actor: $reviewedBy,
            );

            $proposedMember->role_in_group = UserRole::GROUP_ADMIN;
            $proposedMember->save();

            $this->audit->memberRoleChanged(
                memberId: $proposedMember->id,
                groupId: $group->id,
                userId: $proposedMember->user_id,
                oldRole: UserRole::MEMBER->value,
                newRole: UserRole::GROUP_ADMIN->value,
                actor: $reviewedBy,
            );

            $this->audit->groupLeaderChanged(
                groupId: $group->id,
                oldLeaderId: $currentLeaderId,
                newLeaderId: $proposedLeaderId,
                actor: $reviewedBy,
            );

            $this->audit->groupLeaderChangeApproved(
                requestId: $lockedRequest->id,
                groupId: $group->id,
                oldLeaderId: $currentLeaderId,
                newLeaderId: $proposedLeaderId,
                actor: $reviewedBy,
            );

            $lockedRequest->status = LeadershipChangeRequestStatus::APPROVED;
            $lockedRequest->review_notes = $reviewNotes;
            $lockedRequest->reviewed_by_id = $reviewedBy->id;
            $lockedRequest->reviewed_at = now();
            $lockedRequest->save();

            $lockedRequest->load(['group', 'currentLeader', 'proposedNewLeader']);

            if ($currentMember->user) {
                $this->notifications->lostGroupLeaderRole($currentMember->user, $group);
            }
            if ($proposedMember->user) {
                $this->notifications->becameGroupLeader($proposedMember->user, $group);
            }
            $this->notifications->leadershipChangeApproved($lockedRequest);

            return $lockedRequest;
        });
    }

    public function rejectRequest(LeadershipChangeRequest $request, User $reviewedBy, string $reason): LeadershipChangeRequest
    {
        if ($request->status !== LeadershipChangeRequestStatus::PENDING) {
            throw new RuntimeException('This leadership change request is no longer pending.');
        }

        $request->status = LeadershipChangeRequestStatus::REJECTED;
        $request->review_notes = $reason;
        $request->reviewed_by_id = $reviewedBy->id;
        $request->reviewed_at = now();
        $request->save();

        $request->load(['group', 'currentLeader', 'proposedNewLeader', 'requestedBy']);

        $this->audit->groupLeaderChangeRejected(
            requestId: $request->id,
            groupId: $request->group_id,
            currentLeaderId: $request->current_leader_id,
            proposedLeaderId: $request->proposed_new_leader_id,
            actor: $reviewedBy,
        );

        $this->notifications->leadershipChangeRejected($request, $reason);

        return $request;
    }

    public function cancelRequest(LeadershipChangeRequest $request, User $actor): LeadershipChangeRequest
    {
        $status = $request->status instanceof LeadershipChangeRequestStatus
            ? $request->status
            : LeadershipChangeRequestStatus::tryFrom((string) $request->status);

        if ($status !== LeadershipChangeRequestStatus::PENDING) {
            throw new RuntimeException('This leadership change request is no longer pending.');
        }

        $isRequester = (string) $request->requested_by_id === (string) $actor->id;
        $isCurrentLeader = (string) $request->current_leader_id === (string) $actor->id;
        $isPlatformAdmin = $actor->isPlatformAdmin();

        if (!$isRequester && !$isCurrentLeader && !$isPlatformAdmin) {
            throw new RuntimeException('Only the requester, current Group Leader, or Platform Admin may cancel this request.');
        }

        $request->status = LeadershipChangeRequestStatus::CANCELLED;
        $request->reviewed_by_id = $actor->id;
        $request->reviewed_at = now();
        $request->save();

        $this->audit->groupLeaderChangeCancelled(
            requestId: $request->id,
            groupId: $request->group_id,
            currentLeaderId: $request->current_leader_id,
            proposedLeaderId: $request->proposed_new_leader_id,
            actor: $actor,
        );

        return $request;
    }
}
