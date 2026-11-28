<?php

namespace App\Services;

use App\Enums\GroupMemberStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

/**
 * Foundation service for financial auditability.
 *
 * This class provides a clean helper-based approach that can be expanded
 * later into a full event/listener system. Important actions should
 * eventually create AuditLog entries: GROUP_CREATED, MEMBER_JOINED,
 * CONTRIBUTION_CREATED, LOAN_REQUESTED, LOAN_APPROVED, LOAN_REJECTED,
 * LOAN_REPAID, GROUP_RULE_CHANGED, etc.
 */
class AuditService
{
    public function log(
        string $action,
        string $entityType,
        ?string $entityId = null,
        ?string $groupId = null,
        ?string $loanId = null,
        ?string $userId = null,
        ?string $fieldName = null,
        mixed $oldValue = null,
        mixed $newValue = null,
        array $metadata = [],
        ?User $actor = null,
    ): AuditLog {
        $actor ??= Auth::user();

        $log = new AuditLog();
        $log->timestamp = now();
        $log->actor_id = $actor?->id;
        $log->actor_type = $actor?->role?->value ?? UserRole::MEMBER->value;
        $log->group_id = $groupId;
        $log->loan_id = $loanId;
        $log->user_id = $userId ?? $actor?->id;
        $log->action = $action;
        $log->entity_type = $entityType;
        $log->entity_id = $entityId;
        $log->field_name = $fieldName;
        $log->old_value = $oldValue !== null ? (is_scalar($oldValue) ? (string) $oldValue : json_encode($oldValue, JSON_UNESCAPED_UNICODE)) : null;
        $log->new_value = $newValue !== null ? (is_scalar($newValue) ? (string) $newValue : json_encode($newValue, JSON_UNESCAPED_UNICODE)) : null;
        $log->ip_address = Request::ip();
        $log->user_agent = Request::userAgent();
        $log->metadata = count($metadata) > 0 ? $metadata : null;
        $log->save();

        return $log;
    }

    public function groupCreated(string $groupId, User $actor): AuditLog
    {
        return $this->log(
            action: 'GROUP_CREATED',
            entityType: 'group',
            entityId: $groupId,
            groupId: $groupId,
            actor: $actor,
        );
    }

    public function memberJoined(string $groupMemberId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_JOINED',
            entityType: 'group_member',
            entityId: $groupMemberId,
            groupId: $groupId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function contributionCreated(string $contributionId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'CONTRIBUTION_CREATED',
            entityType: 'contribution',
            entityId: $contributionId,
            groupId: $groupId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function loanRequested(string $loanId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'LOAN_REQUESTED',
            entityType: 'loan',
            entityId: $loanId,
            groupId: $groupId,
            loanId: $loanId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function loanApproved(string $loanId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'LOAN_APPROVED',
            entityType: 'loan',
            entityId: $loanId,
            groupId: $groupId,
            loanId: $loanId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function loanRejected(string $loanId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'LOAN_REJECTED',
            entityType: 'loan',
            entityId: $loanId,
            groupId: $groupId,
            loanId: $loanId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function loanRepaid(string $repaymentId, string $loanId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'LOAN_REPAID',
            entityType: 'loan_repayment',
            entityId: $repaymentId,
            groupId: $groupId,
            loanId: $loanId,
            userId: $userId,
            actor: $actor,
        );
    }

    public function groupRuleChanged(string $ruleId, string $groupId, string $fieldName, mixed $oldValue, mixed $newValue, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_RULE_CHANGED',
            entityType: 'group_rule',
            entityId: $ruleId,
            groupId: $groupId,
            fieldName: $fieldName,
            oldValue: $oldValue,
            newValue: $newValue,
            actor: $actor,
        );
    }

    public function memberRoleChanged(string $memberId, string $groupId, string $userId, string $oldRole, string $newRole, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_ROLE_CHANGED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'role_in_group',
            oldValue: $oldRole,
            newValue: $newRole,
            actor: $actor,
        );
    }

    public function memberStatusChanged(string $memberId, string $groupId, string $userId, string $oldStatus, string $newStatus, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_STATUS_CHANGED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'status',
            oldValue: $oldStatus,
            newValue: $newStatus,
            actor: $actor,
        );
    }

    public function groupLeaderAssigned(string $memberId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_ASSIGNED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'role_in_group',
            newValue: UserRole::GROUP_ADMIN->value,
            actor: $actor,
        );
    }

    public function groupLeaderChangeRequested(string $requestId, string $groupId, string $currentLeaderId, string $proposedLeaderId, ?string $requestedById = null, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_CHANGE_REQUESTED',
            entityType: 'leadership_change_request',
            entityId: $requestId,
            groupId: $groupId,
            userId: $requestedById ?? $actor?->id,
            metadata: [
                'current_leader_id' => $currentLeaderId,
                'proposed_new_leader_id' => $proposedLeaderId,
            ],
            actor: $actor,
        );
    }

    public function groupLeaderChanged(string $groupId, string $oldLeaderId, string $newLeaderId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_CHANGED',
            entityType: 'group',
            entityId: $groupId,
            groupId: $groupId,
            fieldName: 'leader_id',
            oldValue: $oldLeaderId,
            newValue: $newLeaderId,
            metadata: [
                'old_leader_id' => $oldLeaderId,
                'new_leader_id' => $newLeaderId,
            ],
            actor: $actor,
        );
    }

    public function groupLeaderChangeRejected(string $requestId, string $groupId, string $currentLeaderId, string $proposedLeaderId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_CHANGE_REJECTED',
            entityType: 'leadership_change_request',
            entityId: $requestId,
            groupId: $groupId,
            metadata: [
                'current_leader_id' => $currentLeaderId,
                'proposed_new_leader_id' => $proposedLeaderId,
            ],
            actor: $actor,
        );
    }

    public function groupLeaderChangeApproved(string $requestId, string $groupId, string $oldLeaderId, string $newLeaderId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_CHANGE_APPROVED',
            entityType: 'leadership_change_request',
            entityId: $requestId,
            groupId: $groupId,
            fieldName: 'leader_id',
            oldValue: $oldLeaderId,
            newValue: $newLeaderId,
            metadata: [
                'old_leader_id' => $oldLeaderId,
                'new_leader_id' => $newLeaderId,
            ],
            actor: $actor,
        );
    }

    public function groupLeaderChangeCancelled(string $requestId, string $groupId, string $currentLeaderId, string $proposedLeaderId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'GROUP_LEADER_CHANGE_CANCELLED',
            entityType: 'leadership_change_request',
            entityId: $requestId,
            groupId: $groupId,
            metadata: [
                'current_leader_id' => $currentLeaderId,
                'proposed_new_leader_id' => $proposedLeaderId,
            ],
            actor: $actor,
        );
    }

    public function memberApproved(string $memberId, string $groupId, string $userId, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_APPROVED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'status',
            oldValue: GroupMemberStatus::PENDING->value,
            newValue: GroupMemberStatus::ACTIVE->value,
            actor: $actor,
        );
    }

    public function memberSuspended(string $memberId, string $groupId, string $userId, string $oldStatus, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_SUSPENDED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'status',
            oldValue: $oldStatus,
            newValue: GroupMemberStatus::SUSPENDED->value,
            actor: $actor,
        );
    }

    public function memberRemoved(string $memberId, string $groupId, string $userId, string $oldStatus, ?User $actor = null): AuditLog
    {
        return $this->log(
            action: 'MEMBER_REMOVED',
            entityType: 'group_member',
            entityId: $memberId,
            groupId: $groupId,
            userId: $userId,
            fieldName: 'status',
            oldValue: $oldStatus,
            newValue: GroupMemberStatus::REMOVED->value,
            actor: $actor,
        );
    }

    public function groupRuleUpdated(string $ruleId, string $groupId, string $fieldName, mixed $oldValue, mixed $newValue, ?User $actor = null): AuditLog
    {
        return $this->groupRuleChanged($ruleId, $groupId, $fieldName, $oldValue, $newValue, $actor);
    }
}
