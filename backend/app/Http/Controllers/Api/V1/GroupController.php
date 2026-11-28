<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Group\StoreGroupRequest;
use App\Http\Requests\Group\StoreGroupMemberRequest;
use App\Http\Requests\Group\UpdateGroupRequest;
use App\Http\Resources\GroupResource;
use App\Models\Group;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GroupController extends Controller
{
    public function __construct(protected AuditService $audit)
    {
    }

    /**
     * GET /api/v1/groups
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $query = Group::query()
            ->withCount('members')
            ->with(['createdBy:id,first_name,last_name,email']);

        if (! $user->isPlatformAdmin()) {
            // Non platform admins only see groups they are a member of
            $groupIds = $user->groupMemberships()->pluck('group_id');
            $query->whereIn('id', $groupIds);
        }

        if ($request->filled('province')) {
            $query->where('province', $request->string('province'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $groups = $query
            ->latest('created_at')
            ->paginate($request->integer('per_page', 15));

        $memberships = $user->groupMemberships()
            ->whereIn('group_id', $groups->pluck('id'))
            ->get()
            ->keyBy('group_id');

        $activeCycles = \App\Models\SavingsCycle::query()
            ->whereIn('group_id', $groups->pluck('id'))
            ->where('status', \App\Enums\SavingsCycleStatus::ACTIVE->value)
            ->get()
            ->keyBy('group_id');

        $groups->getCollection()->transform(function (Group $group) use ($memberships, $activeCycles) {
            $group->setRelation('myMembership', $memberships->get($group->id));
            $group->setRelation('activeCycle', $activeCycles->get($group->id));

            return $group;
        });

        return $this->success(GroupResource::collection($groups));
    }

    /**
     * POST /api/v1/groups
     *
     * NOTE: Placeholder controller. Financial denormalization
     * (contributionAmount / memberCount / currentSavings consistency)
     * will be added in Phase 2 with DB transactions.
     */
    public function store(StoreGroupRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $group = DB::transaction(function () use ($request, $user) {
            $group = Group::create([
                'name' => $request->input('name'),
                'description' => $request->input('description'),
                'group_code' => strtoupper(Str::random(4) . '-' . now()->year),
                'member_count' => 1,
                'max_members' => $request->input('max_members'),
                'status' => \App\Enums\GroupStatus::PENDING_APPROVAL->value,
                'location' => $request->input('location'),
                'province' => $request->input('province'),
                'meeting_day' => $request->input('meeting_day'),
                'meeting_time' => $request->input('meeting_time'),
                'meeting_location' => $request->input('meeting_location'),
                'contribution_amount' => $request->input('contribution_amount'),
                'contribution_frequency' => $request->input('contribution_frequency'),
                'savings_goal_amount' => $request->input('savings_goal_amount'),
                'current_savings' => 0,
                'total_loans_outstanding' => 0,
                'cash_on_hand' => 0,
                'created_by_id' => $user->id,
            ]);

            // Automatically add creator as founding GROUP_ADMIN (Group Leader) member
            $membership = $group->members()->create([
                'user_id' => $user->id,
                'role_in_group' => \App\Enums\UserRole::GROUP_ADMIN->value,
                'status' => \App\Enums\GroupMemberStatus::ACTIVE->value,
                'join_date' => today(),
                'approved_at' => now(),
                'approved_by_id' => $user->id,
            ]);

            $this->audit->groupCreated($group->id, $user);
            $this->audit->groupLeaderAssigned($membership->id, $group->id, $user->id, $user);

            return $group;
        });

        return response()->json([
            'success' => true,
            'message' => 'Group created. Awaiting platform approval.',
            'data' => new GroupResource($group->load('createdBy')),
        ], 201);
    }

    /**
     * GET /api/v1/groups/{group}
     */
    public function show(Request $request, Group $group): JsonResponse
    {
        $this->authorize('view', $group);

        $group->load([
            'createdBy:id,first_name,last_name,email',
            'members.user:id,first_name,last_name,email,phone_number,avatar_url',
            'savingsCycles',
            'rules',
        ])->loadCount('members');

        $group->setRelation(
            'myMembership',
            $request->user()->groupMemberships()->where('group_id', $group->id)->first()
        );

        $group->setRelation(
            'activeCycle',
            $group->savingsCycles->firstWhere('status', \App\Enums\SavingsCycleStatus::ACTIVE->value)
        );

        return $this->success(new GroupResource($group));
    }

    /**
     * PUT /api/v1/groups/{group}
     */
    public function update(UpdateGroupRequest $request, Group $group): JsonResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin() || $request->user()->isGroupAdmin($group->id),
            403,
            'Only group admins or platform admins can update this group.'
        );

        $group->update($request->safe()->only([
            'name',
            'description',
            'max_members',
            'location',
            'province',
            'meeting_day',
            'meeting_time',
            'meeting_location',
            'contribution_amount',
            'contribution_frequency',
            'savings_goal_amount',
        ]));

        return $this->success(new GroupResource($group), 'Group updated.');
    }

    /**
     * POST /api/v1/groups/{group}/members
     */
    public function addMember(StoreGroupMemberRequest $request, Group $group): JsonResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin() || $request->user()->isGroupAdmin($group->id),
            403,
            'Only the Group Leader or platform admins can add members.'
        );

        $existing = $group->members()->where('user_id', $request->string('user_id'))->first();
        if ($existing) {
            return $this->error('This user is already a member of the group.', 409);
        }

        $membership = $group->members()->create([
            'user_id' => (string) $request->input('user_id'),
            'role_in_group' => \App\Enums\UserRole::MEMBER->value,
            'status' => \App\Enums\GroupMemberStatus::PENDING->value,
        ]);

        $this->audit->memberJoined(
            groupMemberId: $membership->id,
            groupId: $group->id,
            userId: $membership->user_id,
            actor: $request->user(),
        );

        return response()->json([
            'success' => true,
            'message' => 'Membership request created.',
            'data' => $membership,
        ], 201);
    }
}
