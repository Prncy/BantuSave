<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\GroupMemberStatus;
use App\Enums\GroupStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\GroupRule;
use App\Models\LeadershipChangeRequest;
use App\Models\User;
use App\Services\AuditService;
use App\Services\LeadershipService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

class GroupGovernanceController extends Controller
{
    public function __construct(
        protected AuditService $audit,
        protected NotificationService $notifications,
        protected LeadershipService $leadership
    ) {
    }

    public function getRules(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->groupMemberships()->where('group_id', $group->id)->exists(),
            403,
            'You must be a member of this group to view its rules.'
        );

        $rules = $group->rules()
            ->where('is_active', true)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rules,
        ]);
    }

    public function updateRules(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->isGroupAdmin($group->id),
            403,
            'Only group leaders or platform admins can modify group rules.'
        );

        $rulesInput = $request->input('rules');

        if (! is_array($rulesInput) || empty($rulesInput)) {
            return response()->json([
                'success' => false,
                'message' => 'Rules payload must be an array of rule specifications.',
            ], 422);
        }

        $updatedRules = [];

        DB::transaction(function () use ($group, $rulesInput, $user, &$updatedRules) {
            foreach ($rulesInput as $item) {
                $key = $item['rule_key'] ?? null;
                $value = $item['rule_value'] ?? null;
                $type = $item['rule_type'] ?? 'GENERAL';
                $description = $item['description'] ?? null;

                if (! $key || $value === null) {
                    continue;
                }

                $existing = GroupRule::where('group_id', $group->id)
                    ->where('rule_key', $key)
                    ->first();

                $oldValue = $existing?->rule_value;

                $rule = GroupRule::updateOrCreate(
                    [
                        'group_id' => $group->id,
                        'rule_key' => $key,
                    ],
                    [
                        'rule_value' => (string) $value,
                        'rule_type' => $type,
                        'description' => $description ?? $existing?->description,
                        'is_active' => true,
                    ]
                );

                $this->audit->groupRuleUpdated(
                    ruleId: $rule->id,
                    groupId: $group->id,
                    fieldName: $key,
                    oldValue: $oldValue,
                    newValue: (string) $value,
                    actor: $user
                );

                $updatedRules[] = $rule;
            }
        });

        $this->notifications->groupRuleUpdated($group, 'multiple_rules', 'Updated');

        return response()->json([
            'success' => true,
            'message' => 'Group rules updated successfully.',
            'data' => $updatedRules,
        ]);
    }

    public function getMembers(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->groupMemberships()->where('group_id', $group->id)->exists(),
            403,
            'You must be a member of this group to view member lists.'
        );

        $members = $group->members()
            ->with('user:id,first_name,last_name,email,phone_number,avatar_url')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $members,
        ]);
    }

    public function updateMember(Request $request, Group $group, GroupMember $member): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->isGroupAdmin($group->id),
            403,
            'Only group leaders can manage group member roles and statuses.'
        );

        abort_unless($member->group_id === $group->id, 404, 'Member does not belong to this group.');

        $request->validate([
            'role_in_group' => ['sometimes', 'string', 'in:MEMBER,GROUP_ADMIN,TREASURER'],
            'status' => ['sometimes', 'string', 'in:ACTIVE,SUSPENDED,REMOVED,LEFT,PENDING'],
            'rejection_reason' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        $newRole = $request->input('role_in_group');
        $newStatus = $request->input('status');
        $rejectionReason = $request->input('rejection_reason');

        if ($newRole === UserRole::TREASURER->value) {
            return response()->json([
                'success' => false,
                'message' => 'The Treasurer role is no longer available for new assignments.',
            ], 422);
        }

        if ($newRole === UserRole::PLATFORM_ADMIN->value) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot assign platform administrator role at group level.',
            ], 422);
        }

        if ($newRole === UserRole::GROUP_ADMIN->value && $user->isPlatformAdmin() && ! $user->isGroupAdmin($group->id)) {
            return response()->json([
                'success' => false,
                'message' => 'Platform administrators cannot directly change group leaders. Leadership changes must be requested and approved through the governance workflow.',
            ], 422);
        }

        $isTargetLeader = in_array($member->role_in_group, [UserRole::GROUP_ADMIN, UserRole::TREASURER], true);

        // Leader Protection: cannot demote sole leader
        if ($isTargetLeader && $newRole === UserRole::MEMBER->value) {
            $otherLeaderExists = $group->members()
                ->where('id', '!=', $member->id)
                ->where('role_in_group', UserRole::GROUP_ADMIN->value)
                ->where('status', GroupMemberStatus::ACTIVE->value)
                ->exists();

            if (! $otherLeaderExists) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot demote the current Group Leader. A group must always have an active Group Leader.',
                ], 422);
            }
        }

        // Leader Protection: cannot suspend or remove sole leader
        if ($isTargetLeader && $newStatus && in_array($newStatus, [GroupMemberStatus::SUSPENDED->value, GroupMemberStatus::REMOVED->value, GroupMemberStatus::LEFT->value], true)) {
            $otherLeaderExists = $group->members()
                ->where('id', '!=', $member->id)
                ->where('role_in_group', UserRole::GROUP_ADMIN->value)
                ->where('status', GroupMemberStatus::ACTIVE->value)
                ->exists();

            if (! $otherLeaderExists) {
                return response()->json([
                    'success' => false,
                    'message' => 'The active Group Leader cannot be suspended or removed without an active leader in place.',
                ], 422);
            }
        }

        // One-Leader Integrity: member being promoted to Group Leader must be active
        $effectiveStatus = $newStatus ?? $member->status->value;
        if ($newRole === UserRole::GROUP_ADMIN->value && $effectiveStatus !== GroupMemberStatus::ACTIVE->value) {
            return response()->json([
                'success' => false,
                'message' => 'Only active group members can become Group Leader.',
            ], 422);
        }

        DB::transaction(function () use ($member, $group, $user, $newRole, $newStatus, $rejectionReason) {
            // One-Leader Integrity: if promoting to GROUP_ADMIN, demote existing leader(s)
            if ($newRole === UserRole::GROUP_ADMIN->value && $member->role_in_group->value !== UserRole::GROUP_ADMIN->value) {
                $previousLeaders = $group->members()
                    ->where('id', '!=', $member->id)
                    ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
                    ->where('status', GroupMemberStatus::ACTIVE->value)
                    ->get();

                foreach ($previousLeaders as $prevLeader) {
                    $prevRole = $prevLeader->role_in_group->value;
                    $prevLeader->role_in_group = UserRole::MEMBER;
                    $prevLeader->save();

                    $this->audit->memberRoleChanged(
                        $prevLeader->id,
                        $group->id,
                        $prevLeader->user_id,
                        $prevRole,
                        UserRole::MEMBER->value,
                        $user
                    );
                    $this->audit->groupLeaderChanged($group->id, $prevLeader->user_id, $member->user_id, $user);

                    $prevLeader->load('user');
                    if ($prevLeader->user) {
                        $this->notifications->lostGroupLeaderRole($prevLeader->user, $group);
                    }
                }

                $member->load('user');
                if ($member->user) {
                    $this->notifications->becameGroupLeader($member->user, $group);
                }
            }

            if ($newRole && $newRole !== $member->role_in_group->value) {
                $oldRole = $member->role_in_group->value;
                $member->role_in_group = $newRole;
                $this->audit->memberRoleChanged($member->id, $group->id, $member->user_id, $oldRole, $newRole, $user);
            }

            if ($newStatus && $newStatus !== $member->status->value) {
                $oldStatus = $member->status->value;
                $member->status = $newStatus;
                $this->audit->memberStatusChanged($member->id, $group->id, $member->user_id, $oldStatus, $newStatus, $user);

                if ($newStatus === GroupMemberStatus::ACTIVE->value && $oldStatus === GroupMemberStatus::PENDING->value) {
                    $member->approved_at = now();
                    $member->approved_by_id = $user->id;
                    $this->audit->memberApproved($member->id, $group->id, $member->user_id, $user);
                    $member->load('user');
                    $this->notifications->memberApproved($member);
                    $group->increment('member_count');
                }

                if ($newStatus === GroupMemberStatus::SUSPENDED->value) {
                    $this->audit->memberSuspended($member->id, $group->id, $member->user_id, $oldStatus, $user);
                }

                if ($newStatus === GroupMemberStatus::REMOVED->value) {
                    $this->audit->memberRemoved($member->id, $group->id, $member->user_id, $oldStatus, $user);
                    if ($oldStatus === GroupMemberStatus::PENDING->value) {
                        $member->load('user');
                        $this->notifications->memberRejected($member, $rejectionReason);
                    }
                }
            }

            $member->save();
        });

        return response()->json([
            'success' => true,
            'message' => 'Member updated successfully.',
            'data' => $member->load('user:id,first_name,last_name,email'),
        ]);
    }

    public function join(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $request->validate([
            'group_code' => ['required', 'string'],
        ]);

        $group = Group::where('group_code', strtoupper(trim($request->string('group_code'))))->first();

        if (! $group) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid group invite code. Group not found.',
            ], 404);
        }

        if ($group->status !== GroupStatus::ACTIVE) {
            return response()->json([
                'success' => false,
                'message' => 'This group is currently not accepting new members.',
            ], 422);
        }

        $existing = GroupMember::where('group_id', $group->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'You are already a member of this group.',
            ], 409);
        }

        if ($group->max_members && $group->member_count >= $group->max_members) {
            return response()->json([
                'success' => false,
                'message' => 'Group has reached its maximum member limit.',
            ], 422);
        }

        $isPlatformAdmin = $user->isPlatformAdmin();

        $membership = DB::transaction(function () use ($group, $user, $isPlatformAdmin) {
            $defaultStatus = $isPlatformAdmin
                ? GroupMemberStatus::ACTIVE->value
                : GroupMemberStatus::PENDING->value;

            $member = GroupMember::create([
                'user_id' => $user->id,
                'group_id' => $group->id,
                'role_in_group' => UserRole::MEMBER->value,
                'status' => $defaultStatus,
                'join_date' => today(),
                'approved_at' => $isPlatformAdmin ? now() : null,
                'approved_by_id' => $isPlatformAdmin ? $user->id : null,
                'total_contributed' => 0,
                'total_withdrawn' => 0,
            ]);

            if ($isPlatformAdmin) {
                $group->increment('member_count');
            }

            $this->audit->memberJoined(
                groupMemberId: $member->id,
                groupId: $group->id,
                userId: $user->id,
                actor: $user
            );

            return $member;
        });

        if ($isPlatformAdmin) {
            $this->notifications->memberJoined($membership);
        }

        $message = $isPlatformAdmin
            ? "Successfully joined {$group->name}."
            : "Your request to join {$group->name} has been submitted and is awaiting Group Leader approval.";

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $membership->load('group'),
        ], 201);
    }

    public function getLeadership(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->groupMemberships()->where('group_id', $group->id)->exists(),
            403,
            'You must be a member of this group to view leadership information.'
        );

        $leader = $this->leadership->getCurrentLeader($group);

        $leaderData = null;
        if ($leader) {
            $leaderUser = $leader->user;
            $leaderData = [
                'group_member_id' => $leader->id,
                'user_id' => $leader->user_id,
                'name' => $leaderUser ? "{$leaderUser->first_name} {$leaderUser->last_name}" : null,
                'first_name' => $leaderUser?->first_name,
                'last_name' => $leaderUser?->last_name,
                'email' => $leaderUser?->email,
                'phone_number' => $leaderUser?->phone_number,
                'role_in_group' => $leader->role_in_group->value,
                'role_label' => $leader->role_in_group->label(),
                'since' => $leader->approved_at?->toIso8601String() ?? $leader->created_at?->toIso8601String(),
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'group_id' => $group->id,
                'leader' => $leaderData,
            ],
        ]);
    }

    public function listLeadershipRequests(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->isGroupLeader($group->id),
            403,
            'Only the Group Leader or Platform Admin can view leadership change requests.'
        );

        $requests = LeadershipChangeRequest::where('group_id', $group->id)
            ->with([
                'currentLeader:id,first_name,last_name,email',
                'proposedNewLeader:id,first_name,last_name,email',
                'requestedBy:id,first_name,last_name,email',
                'reviewedBy:id,first_name,last_name,email',
            ])
            ->latest('created_at')
            ->paginate($request->integer('per_page', 10));

        return response()->json([
            'success' => true,
            'data' => $requests->items(),
            'meta' => [
                'current_page' => $requests->currentPage(),
                'last_page' => $requests->lastPage(),
                'per_page' => $requests->perPage(),
                'total' => $requests->total(),
            ],
        ]);
    }

    public function createLeadershipRequest(Request $request, Group $group): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            $user->isPlatformAdmin() || $user->groupMemberships()->where('group_id', $group->id)->where('status', GroupMemberStatus::ACTIVE->value)->exists(),
            403,
            'You must be an active member or leader of this group to request a leadership change.'
        );

        $request->validate([
            'proposed_new_leader_id' => ['required', 'string', 'exists:users,id'],
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        try {
            $leadershipRequest = $this->leadership->createRequest(
                group: $group,
                requestedBy: $user,
                proposedNewLeader: $request->string('proposed_new_leader_id')->toString(),
                reason: $request->string('reason')->toString(),
            );
        } catch (InvalidArgumentException | RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Leadership change request submitted for Platform Admin review.',
            'data' => $leadershipRequest,
        ], 201);
    }

    public function cancelLeadershipRequest(Request $request, Group $group, string|LeadershipChangeRequest $leadershipRequest): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (is_string($leadershipRequest)) {
            $leadershipRequest = LeadershipChangeRequest::findOrFail($leadershipRequest);
        }

        abort_unless($leadershipRequest->group_id === $group->id, 404, 'Request does not belong to this group.');

        $isRequester = (string) $leadershipRequest->requested_by_id === (string) $user->id;
        $isCurrentLeader = (string) $leadershipRequest->current_leader_id === (string) $user->id;
        $isPlatformAdmin = $user->isPlatformAdmin();

        abort_unless(
            $isRequester || $isCurrentLeader || $isPlatformAdmin,
            403,
            'Only the requester, current Group Leader, or Platform Admin may cancel this request.'
        );

        try {
            $result = $this->leadership->cancelRequest($leadershipRequest, $user);
        } catch (RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Leadership change request cancelled.',
            'data' => $result,
        ]);
    }
}
