<?php

namespace App\Services;

use App\Enums\LeadershipChangeRequestStatus;
use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\LeadershipChangeRequest;
use App\Models\Loan;
use App\Models\LoanRepayment;
use App\Models\Notification;
use App\Models\User;

class NotificationService
{
    /**
     * Dispatch a notification record.
     */
    public function notify(
        User|string $user,
        NotificationType $type,
        string $title,
        string $message,
        ?string $groupId = null,
        ?string $relatedId = null,
        ?string $relatedType = null,
        array $data = []
    ): Notification {
        $userId = $user instanceof User ? $user->id : $user;

        return Notification::create([
            'user_id' => $userId,
            'group_id' => $groupId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'data' => $data,
            'status' => NotificationStatus::UNREAD,
            'related_id' => $relatedId,
            'related_type' => $relatedType,
            'sent_at' => now(),
        ]);
    }

    public function contributionRecorded(Contribution $contribution): Notification
    {
        $groupName = $contribution->group?->name ?? 'your savings group';
        $amount = number_format((float) $contribution->actual_amount, 2);

        return $this->notify(
            user: $contribution->user_id,
            type: NotificationType::CONTRIBUTION_CONFIRMED,
            title: 'Contribution Recorded',
            message: "Your contribution of K{$amount} to {$groupName} was recorded successfully.",
            groupId: $contribution->group_id,
            relatedId: $contribution->id,
            relatedType: 'contribution',
            data: [
                'amount' => (string) $contribution->actual_amount,
                'group_id' => $contribution->group_id,
            ]
        );
    }

    public function loanSubmitted(Loan $loan): Notification
    {
        $groupName = $loan->group?->name ?? 'your savings group';
        $amount = number_format((float) $loan->principal_amount, 2);

        return $this->notify(
            user: $loan->user_id,
            type: NotificationType::LOAN_APPLICATION_RECEIVED,
            title: 'Loan Application Submitted',
            message: "Your loan request for K{$amount} in {$groupName} has been submitted for review.",
            groupId: $loan->group_id,
            relatedId: $loan->id,
            relatedType: 'loan',
            data: [
                'principal_amount' => (string) $loan->principal_amount,
                'group_id' => $loan->group_id,
            ]
        );
    }

    public function loanApproved(Loan $loan): Notification
    {
        $groupName = $loan->group?->name ?? 'your group';
        $amount = number_format((float) $loan->principal_amount, 2);

        return $this->notify(
            user: $loan->user_id,
            type: NotificationType::LOAN_APPROVED,
            title: 'Loan Approved & Disbursed',
            message: "Your loan of K{$amount} in {$groupName} has been approved and disbursed.",
            groupId: $loan->group_id,
            relatedId: $loan->id,
            relatedType: 'loan',
            data: [
                'principal_amount' => (string) $loan->principal_amount,
                'total_repayable' => (string) $loan->total_repayable,
                'group_id' => $loan->group_id,
            ]
        );
    }

    public function loanRejected(Loan $loan, string $reason): Notification
    {
        $groupName = $loan->group?->name ?? 'your group';

        return $this->notify(
            user: $loan->user_id,
            type: NotificationType::LOAN_REJECTED,
            title: 'Loan Application Rejected',
            message: "Your loan request in {$groupName} was rejected: {$reason}",
            groupId: $loan->group_id,
            relatedId: $loan->id,
            relatedType: 'loan',
            data: [
                'reason' => $reason,
                'group_id' => $loan->group_id,
            ]
        );
    }

    public function loanRepaymentRecorded(Loan $loan, float $amount): Notification
    {
        $groupName = $loan->group?->name ?? 'your group';
        $formatted = number_format($amount, 2);

        return $this->notify(
            user: $loan->user_id,
            type: NotificationType::LOAN_REPAYMENT_CONFIRMED,
            title: 'Loan Repayment Recorded',
            message: "A repayment of K{$formatted} was applied to your loan in {$groupName}.",
            groupId: $loan->group_id,
            relatedId: $loan->id,
            relatedType: 'loan',
            data: [
                'amount' => $amount,
                'outstanding_balance' => (string) $loan->outstanding_balance,
            ]
        );
    }

    public function memberJoined(GroupMember $member): Notification
    {
        $groupName = $member->group?->name ?? 'the group';

        return $this->notify(
            user: $member->user_id,
            type: NotificationType::GROUP_MEMBER_JOINED,
            title: 'Welcome to Group',
            message: "You have joined {$groupName} as a {$member->role_in_group->label()}.",
            groupId: $member->group_id,
            relatedId: $member->id,
            relatedType: 'group_member'
        );
    }

    public function groupRuleUpdated(Group $group, string $ruleKey, string $value): void
    {
        $activeMembers = $group->members()->where('status', 'ACTIVE')->get();
        foreach ($activeMembers as $member) {
            $this->notify(
                user: $member->user_id,
                type: NotificationType::GROUP_ANNOUNCEMENT,
                title: 'Group Rule Updated',
                message: "Rule '{$ruleKey}' was updated in {$group->name}.",
                groupId: $group->id,
                data: [
                    'rule_key' => $ruleKey,
                    'rule_value' => $value,
                ]
            );
        }
    }

    public function memberApproved(GroupMember $member): Notification
    {
        $groupName = $member->group?->name ?? 'the group';

        return $this->notify(
            user: $member->user_id,
            type: NotificationType::MEMBER_APPROVED,
            title: 'Membership Approved',
            message: "Your membership in {$groupName} has been approved. You can now participate fully.",
            groupId: $member->group_id,
            relatedId: $member->id,
            relatedType: 'group_member'
        );
    }

    public function memberRejected(GroupMember $member, ?string $reason = null): Notification
    {
        $groupName = $member->group?->name ?? 'the group';
        $message = $reason
            ? "Your request to join {$groupName} was declined: {$reason}"
            : "Your request to join {$groupName} was declined.";

        return $this->notify(
            user: $member->user_id,
            type: NotificationType::MEMBER_REJECTED,
            title: 'Membership Request Declined',
            message: $message,
            groupId: $member->group_id,
            relatedId: $member->id,
            relatedType: 'group_member'
        );
    }

    public function leadershipChangeRequested(LeadershipChangeRequest $request): void
    {
        $groupName = $request->group?->name ?? 'the group';
        $proposedName = $request->proposedNewLeader?->name ?? 'a member';

        if ($request->currentLeader) {
            $this->notify(
                user: $request->currentLeader,
                type: NotificationType::LEADERSHIP_CHANGE_REQUESTED,
                title: 'Leadership Change Requested',
                message: "A leadership change has been requested for {$groupName}. Proposed new leader: {$proposedName}.",
                groupId: $request->group_id,
                relatedId: $request->id,
                relatedType: 'leadership_change_request',
                data: [
                    'request_id' => $request->id,
                    'proposed_new_leader_id' => $request->proposed_new_leader_id,
                ]
            );
        }

        $platformAdmins = User::where('role', UserRole::PLATFORM_ADMIN->value)->get();
        foreach ($platformAdmins as $admin) {
            $this->notify(
                user: $admin,
                type: NotificationType::LEADERSHIP_CHANGE_REQUESTED,
                title: 'Leadership Change Request',
                message: "Leadership change requested for {$groupName}. Proposed: {$proposedName}. Please review.",
                groupId: $request->group_id,
                relatedId: $request->id,
                relatedType: 'leadership_change_request',
                data: [
                    'request_id' => $request->id,
                    'group_id' => $request->group_id,
                ]
            );
        }
    }

    public function leadershipChangeApproved(LeadershipChangeRequest $request): void
    {
        $groupName = $request->group?->name ?? 'the group';
        $newName = $request->proposedNewLeader?->name ?? 'the new leader';
        $oldName = $request->currentLeader?->name ?? 'the previous leader';

        $activeMembers = $request->group?->members()->where('status', 'ACTIVE')->get() ?? collect();
        foreach ($activeMembers as $member) {
            $this->notify(
                user: $member->user_id,
                type: NotificationType::LEADERSHIP_CHANGE_APPROVED,
                title: 'Group Leader Changed',
                message: "Leadership in {$groupName} has changed. {$newName} is now the Group Leader, replacing {$oldName}.",
                groupId: $request->group_id,
                relatedId: $request->id,
                relatedType: 'leadership_change_request'
            );
        }
    }

    public function leadershipChangeRejected(LeadershipChangeRequest $request, ?string $reason = null): void
    {
        $groupName = $request->group?->name ?? 'the group';
        $message = $reason
            ? "The leadership change request for {$groupName} was rejected: {$reason}"
            : "The leadership change request for {$groupName} was rejected.";

        $recipients = collect();
        if ($request->requestedBy) {
            $recipients->push($request->requestedBy);
        }
        if ($request->currentLeader && !$recipients->contains('id', $request->currentLeader->id)) {
            $recipients->push($request->currentLeader);
        }

        foreach ($recipients as $recipient) {
            $this->notify(
                user: $recipient,
                type: NotificationType::LEADERSHIP_CHANGE_REJECTED,
                title: 'Leadership Change Rejected',
                message: $message,
                groupId: $request->group_id,
                relatedId: $request->id,
                relatedType: 'leadership_change_request'
            );
        }
    }

    public function becameGroupLeader(User $user, Group $group): Notification
    {
        return $this->notify(
            user: $user,
            type: NotificationType::GROUP_LEADER_ASSIGNED,
            title: 'You Are Now Group Leader',
            message: "You have been appointed as Group Leader of {$group->name}.",
            groupId: $group->id,
            relatedId: $group->id,
            relatedType: 'group'
        );
    }

    public function lostGroupLeaderRole(User $user, Group $group): Notification
    {
        return $this->notify(
            user: $user,
            type: NotificationType::GROUP_LEADER_REMOVED,
            title: 'Group Leader Role Removed',
            message: "You are no longer the Group Leader of {$group->name}.",
            groupId: $group->id,
            relatedId: $group->id,
            relatedType: 'group'
        );
    }
}
