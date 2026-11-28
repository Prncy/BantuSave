<?php

namespace Tests\Feature;

use App\Enums\GroupMemberStatus;
use App\Enums\LoanStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\GroupRule;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupGovernanceTest extends TestCase
{
    use RefreshDatabase;

    protected User $adminUser;
    protected User $memberUser;
    protected User $outsideUser;
    protected Group $group;

    protected function setUp(): void
    {
        parent::setUp();

        $this->adminUser = User::factory()->create();
        $this->memberUser = User::factory()->create();
        $this->outsideUser = User::factory()->create();

        $this->group = Group::factory()->create([
            'status' => 'ACTIVE',
            'group_code' => 'TEST-2026',
        ]);

        GroupMember::create([
            'user_id' => $this->adminUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now(),
        ]);

        GroupMember::create([
            'user_id' => $this->memberUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now(),
        ]);

        GroupRule::create([
            'group_id' => $this->group->id,
            'rule_type' => 'LOAN',
            'rule_key' => 'loan_interest_rate',
            'rule_value' => '10',
            'is_active' => true,
        ]);
    }

    public function test_group_member_can_view_group_rules()
    {
        $response = $this->actingAs($this->memberUser)
            ->getJson("/api/v1/groups/{$this->group->id}/rules");

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonFragment(['rule_key' => 'loan_interest_rate', 'rule_value' => '10']);
    }

    public function test_unauthorized_member_cannot_modify_rules()
    {
        $response = $this->actingAs($this->memberUser)
            ->putJson("/api/v1/groups/{$this->group->id}/rules", [
                'rules' => [
                    ['rule_key' => 'loan_interest_rate', 'rule_value' => '15'],
                ],
            ]);

        $response->assertForbidden();
    }

    public function test_group_admin_can_modify_rules()
    {
        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/rules", [
                'rules' => [
                    ['rule_key' => 'loan_interest_rate', 'rule_value' => '15', 'rule_type' => 'LOAN'],
                ],
            ]);

        $response->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('group_rules', [
            'group_id' => $this->group->id,
            'rule_key' => 'loan_interest_rate',
            'rule_value' => '15',
        ]);
    }

    public function test_rule_changes_are_audited()
    {
        $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/rules", [
                'rules' => [
                    ['rule_key' => 'max_loan_multiplier', 'rule_value' => '4.0', 'rule_type' => 'LOAN'],
                ],
            ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_RULE_CHANGED',
            'group_id' => $this->group->id,
            'field_name' => 'max_loan_multiplier',
            'new_value' => '4.0',
            'actor_id' => $this->adminUser->id,
        ]);
    }

    public function test_rule_changes_do_not_modify_existing_loan_terms()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();

        $loan = Loan::create([
            'group_id' => $this->group->id,
            'group_member_id' => $memberRecord->id,
            'user_id' => $this->memberUser->id,
            'loan_number' => 'LN-EXISTING',
            'principal_amount' => 1000.00,
            'interest_rate' => 10.0,
            'total_repayable' => 1100.00,
            'total_paid' => 0,
            'outstanding_balance' => 1100.00,
            'status' => LoanStatus::ACTIVE->value,
            'loan_term_months' => 6,
            'repayment_frequency' => 'MONTHLY',
        ]);

        // Group admin changes interest rate from 10% to 20%
        $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/rules", [
                'rules' => [
                    ['rule_key' => 'loan_interest_rate', 'rule_value' => '20', 'rule_type' => 'LOAN'],
                ],
            ]);

        // Verify the existing loan's interest rate and repayable remain unchanged!
        $loan->refresh();
        $this->assertEquals('10.00', (string) $loan->interest_rate);
        $this->assertEquals('1100.00', (string) $loan->total_repayable);
    }

    public function test_unauthorized_user_cannot_manage_members()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();

        $response = $this->actingAs($this->memberUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertForbidden();
    }

    public function test_authorized_group_admin_can_add_or_invite_member()
    {
        $newUser = User::factory()->create();

        $response = $this->actingAs($this->adminUser)
            ->postJson("/api/v1/groups/{$this->group->id}/members", [
                'user_id' => $newUser->id,
                'role_in_group' => UserRole::MEMBER->value,
            ]);

        $response->assertCreated();

        $this->assertDatabaseHas('group_members', [
            'group_id' => $this->group->id,
            'user_id' => $newUser->id,
        ]);
    }

    public function test_duplicate_membership_is_prevented()
    {
        // Try to join via group code when already a member
        $response = $this->actingAs($this->memberUser)
            ->postJson("/api/v1/groups/join", [
                'group_code' => $this->group->group_code,
            ]);

        $response->assertStatus(409);
    }

    public function test_role_changes_are_authorized()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();

        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertOk();

        $this->assertDatabaseHas('group_members', [
            'id' => $memberRecord->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
        ]);
    }

    public function test_role_changes_are_audited()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();

        $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'MEMBER_ROLE_CHANGED',
            'group_id' => $this->group->id,
            'entity_id' => $memberRecord->id,
            'new_value' => UserRole::GROUP_ADMIN->value,
            'actor_id' => $this->adminUser->id,
        ]);
    }

    public function test_treasurer_role_cannot_be_assigned_to_group_member()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();

        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'role_in_group' => UserRole::TREASURER->value,
            ]);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'The Treasurer role is no longer available for new assignments.',
            ]);
    }

    public function test_global_and_group_role_separation()
    {
        // 1. Normal user is MEMBER globally
        $user = User::factory()->create(['role' => UserRole::MEMBER->value]);
        $this->assertTrue($user->hasRole(UserRole::MEMBER));
        $this->assertFalse($user->isPlatformAdmin());

        // 2 & 3. Group leadership is scoped to a specific group, and one user can be leader in one group and member in another
        $groupA = Group::factory()->create();
        $groupB = Group::factory()->create();

        GroupMember::create([
            'user_id' => $user->id,
            'group_id' => $groupA->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        GroupMember::create([
            'user_id' => $user->id,
            'group_id' => $groupB->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        $this->assertTrue($user->isGroupLeader($groupA->id));
        $this->assertTrue($user->isGroupAdmin($groupA->id));
        $this->assertFalse($user->isGroupLeader($groupB->id));
        $this->assertFalse($user->isGroupAdmin($groupB->id));
        $this->assertSame(UserRole::MEMBER, $user->fresh()->role);

        // 4. PLATFORM_ADMIN remains a global platform role and does not confer automatic group ownership
        $platformAdmin = User::factory()->create(['role' => UserRole::PLATFORM_ADMIN->value]);
        $this->assertTrue($platformAdmin->isPlatformAdmin());
        $this->assertFalse($platformAdmin->isGroupLeader($groupA->id));
        $this->assertFalse($platformAdmin->groupMemberships()->where('group_id', $groupA->id)->exists());
    }

    public function test_group_creator_automatically_becomes_active_group_leader()
    {
        $creator = User::factory()->create(['role' => UserRole::MEMBER->value]);

        $response = $this->actingAs($creator)->postJson('/api/v1/groups', [
            'name' => 'Founders Circle',
            'description' => 'A new savings group',
            'province' => 'Lusaka',
            'location' => 'Lusaka',
        ]);

        $response->assertCreated();
        $groupId = $response->json('data.id');

        // Group created with status PENDING_APPROVAL and created_by_id set
        $this->assertDatabaseHas('groups', [
            'id' => $groupId,
            'name' => 'Founders Circle',
            'created_by_id' => $creator->id,
            'status' => 'PENDING_APPROVAL',
            'member_count' => 1,
        ]);

        // Creator automatically has active GROUP_ADMIN membership
        $this->assertDatabaseHas('group_members', [
            'group_id' => $groupId,
            'user_id' => $creator->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        // Exactly one leader exists in this new group
        $leaderCount = GroupMember::where('group_id', $groupId)
            ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->count();
        $this->assertSame(1, $leaderCount);

        // Audit events recorded
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_CREATED',
            'group_id' => $groupId,
            'actor_id' => $creator->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_LEADER_ASSIGNED',
            'group_id' => $groupId,
            'user_id' => $creator->id,
        ]);
    }

    public function test_group_leader_can_transfer_leadership_to_another_active_member()
    {
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();
        $adminRecord = GroupMember::where('user_id', $this->adminUser->id)->first();

        $this->assertSame(UserRole::GROUP_ADMIN, $adminRecord->role_in_group);
        $this->assertSame(UserRole::MEMBER, $memberRecord->role_in_group);

        // Leader transfers leadership to active member
        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertOk();

        // New member is now GROUP_ADMIN
        $this->assertDatabaseHas('group_members', [
            'id' => $memberRecord->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
        ]);

        // Former leader is now demoted to MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $adminRecord->id,
            'role_in_group' => UserRole::MEMBER->value,
        ]);

        // Group still has exactly one active leader
        $activeLeaders = GroupMember::where('group_id', $this->group->id)
            ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->count();
        $this->assertSame(1, $activeLeaders);

        // Audit logs recorded
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_LEADER_CHANGED',
            'group_id' => $this->group->id,
            'old_value' => $this->adminUser->id,
            'new_value' => $this->memberUser->id,
        ]);
    }

    public function test_group_leader_cannot_demote_self_without_replacement()
    {
        $adminRecord = GroupMember::where('user_id', $this->adminUser->id)->first();

        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$adminRecord->id}", [
                'role_in_group' => UserRole::MEMBER->value,
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'Cannot demote the current Group Leader. A group must always have an active Group Leader.']);
    }

    public function test_active_group_leader_cannot_be_suspended_or_removed()
    {
        $adminRecord = GroupMember::where('user_id', $this->adminUser->id)->first();

        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$adminRecord->id}", [
                'status' => GroupMemberStatus::SUSPENDED->value,
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'The active Group Leader cannot be suspended or removed without an active leader in place.']);
    }

    public function test_suspended_group_leader_loses_administrative_privileges()
    {
        // Directly suspend admin record in DB
        $adminRecord = GroupMember::where('user_id', $this->adminUser->id)->first();
        $adminRecord->status = GroupMemberStatus::SUSPENDED;
        $adminRecord->save();

        // Model helper returns false
        $this->assertFalse($this->adminUser->isGroupAdmin($this->group->id));
        $this->assertFalse($this->adminUser->isGroupLeader($this->group->id));

        // API request is forbidden (403)
        $memberRecord = GroupMember::where('user_id', $this->memberUser->id)->first();
        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$memberRecord->id}", [
                'status' => GroupMemberStatus::SUSPENDED->value,
            ]);

        $response->assertForbidden();
    }

    public function test_normal_member_joining_group_requires_leader_approval()
    {
        $joiningUser = User::factory()->create();

        // Join active group via invitation code
        $joinResponse = $this->actingAs($joiningUser)
            ->postJson('/api/v1/groups/join', [
                'group_code' => $this->group->group_code,
            ]);

        $joinResponse->assertCreated();

        $membershipId = $joinResponse->json('data.id');

        // Created as PENDING with role MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $membershipId,
            'user_id' => $joiningUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::PENDING->value,
        ]);

        // Group Leader approves the pending member
        $approveResponse = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$membershipId}", [
                'status' => GroupMemberStatus::ACTIVE->value,
            ]);

        $approveResponse->assertOk();

        $this->assertDatabaseHas('group_members', [
            'id' => $membershipId,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'MEMBER_APPROVED',
            'group_id' => $this->group->id,
            'user_id' => $joiningUser->id,
        ]);
    }

    public function test_user_cannot_join_non_active_or_pending_group()
    {
        $pendingGroup = Group::factory()->create([
            'status' => 'PENDING_APPROVAL',
            'group_code' => 'PEND-9999',
        ]);

        $joiningUser = User::factory()->create();

        $response = $this->actingAs($joiningUser)
            ->postJson('/api/v1/groups/join', [
                'group_code' => 'PEND-9999',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'This group is currently not accepting new members.']);
    }

    public function test_leader_of_group_a_cannot_manage_members_of_group_b()
    {
        $groupB = Group::factory()->create([
            'status' => 'ACTIVE',
            'group_code' => 'GRPB-2026',
        ]);

        $userB = User::factory()->create();
        $memberB = GroupMember::create([
            'user_id' => $userB->id,
            'group_id' => $groupB->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        // adminUser is leader of groupA, NOT groupB
        $response = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/groups/{$groupB->id}/members/{$memberB->id}", [
                'status' => GroupMemberStatus::SUSPENDED->value,
            ]);

        $response->assertForbidden();
    }

    public function test_cannot_add_competing_group_leader_via_add_member()
    {
        $newUser = User::factory()->create();

        // Attempting to specify GROUP_ADMIN when adding member is rejected by validation
        $response = $this->actingAs($this->adminUser)
            ->postJson("/api/v1/groups/{$this->group->id}/members", [
                'user_id' => $newUser->id,
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertStatus(422);
    }
}
