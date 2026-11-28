<?php

namespace Tests\Feature;

use App\Enums\GroupMemberStatus;
use App\Enums\GroupStatus;
use App\Enums\LeadershipChangeRequestStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\LeadershipChangeRequest;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LeadershipChangeTest extends TestCase
{
    use RefreshDatabase;

    protected User $leaderUser;
    protected User $memberUser;
    protected User $candidateUser;
    protected User $outsideUser;
    protected User $platformAdmin;
    protected Group $group;
    protected GroupMember $leaderMembership;
    protected GroupMember $candidateMembership;

    protected function setUp(): void
    {
        parent::setUp();

        $this->leaderUser = User::factory()->create(['role' => UserRole::MEMBER]);
        $this->memberUser = User::factory()->create(['role' => UserRole::MEMBER]);
        $this->candidateUser = User::factory()->create(['role' => UserRole::MEMBER]);
        $this->outsideUser = User::factory()->create(['role' => UserRole::MEMBER]);
        $this->platformAdmin = User::factory()->create(['role' => UserRole::PLATFORM_ADMIN]);

        $this->group = Group::factory()->create([
            'status' => GroupStatus::ACTIVE->value,
            'group_code' => 'TEST-LEAD-2026',
        ]);

        $this->leaderMembership = GroupMember::create([
            'user_id' => $this->leaderUser->id,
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

        $this->candidateMembership = GroupMember::create([
            'user_id' => $this->candidateUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now(),
        ]);
    }

    // 1. current Group Leader can request leadership change
    public function test_current_group_leader_can_request_leadership_change(): void
    {
        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Stepping down due to relocation.',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', LeadershipChangeRequestStatus::PENDING->value);

        $this->assertDatabaseHas('leadership_change_requests', [
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING->value,
        ]);
    }

    // 2. ordinary member cannot directly change leadership
    public function test_ordinary_member_cannot_directly_change_leadership(): void
    {
        // Member attempts direct role update on another member to make them leader
        $response = $this->actingAs($this->memberUser)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$this->candidateMembership->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertForbidden();

        // Ensure candidate is still MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $this->candidateMembership->id,
            'role_in_group' => UserRole::MEMBER->value,
        ]);
    }

    // 3. pending request leaves current leader unchanged
    public function test_pending_request_leaves_current_leader_unchanged(): void
    {
        $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Stepping down.',
            ])
            ->assertStatus(201);

        // Leader remains GROUP_ADMIN and ACTIVE
        $this->assertDatabaseHas('group_members', [
            'id' => $this->leaderMembership->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        // Candidate remains MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $this->candidateMembership->id,
            'role_in_group' => UserRole::MEMBER->value,
        ]);

        // Leader can still access leader-only endpoints while pending
        $rulesResponse = $this->actingAs($this->leaderUser)
            ->putJson("/api/v1/groups/{$this->group->id}/rules", [
                'rules' => [
                    ['rule_key' => 'max_loan_ratio', 'rule_value' => '4.0'],
                ],
            ]);
        $rulesResponse->assertOk();
    }

    // 4. proposed leader must be an ACTIVE member
    public function test_proposed_leader_must_be_a_member_of_the_group(): void
    {
        $nonMember = User::factory()->create();

        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $nonMember->id,
                'reason' => 'Invalid non-member proposal.',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'The proposed leader is not a member of this group.']);
    }

    // 5. suspended member cannot become leader
    public function test_suspended_member_cannot_become_leader(): void
    {
        $this->candidateMembership->update(['status' => GroupMemberStatus::SUSPENDED->value]);

        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Testing suspended member.',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'Suspended members cannot become Group Leader.']);
    }

    // 6. removed member cannot become leader
    public function test_removed_member_cannot_become_leader(): void
    {
        $this->candidateMembership->update(['status' => GroupMemberStatus::REMOVED->value]);

        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Testing removed member.',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'Removed/left members cannot become Group Leader.']);
    }

    // 7. proposed leader cannot be PLATFORM_ADMIN as a group role
    public function test_proposed_leader_cannot_be_platform_admin_as_group_role(): void
    {
        // Directly set group role to PLATFORM_ADMIN on membership record
        $this->candidateMembership->update(['role_in_group' => UserRole::PLATFORM_ADMIN->value]);

        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Testing platform admin role.',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    // 8. Platform Admin can approve a valid request
    public function test_platform_admin_can_approve_a_valid_request(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Retiring as leader.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $response = $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve", [
                'review_notes' => 'Approved by operations support.',
            ]);

        $response->assertOk()
            ->assertJsonPath('success', true);

        // Candidate is now GROUP_ADMIN
        $this->assertDatabaseHas('group_members', [
            'id' => $this->candidateMembership->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        // Former leader is now MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $this->leaderMembership->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
        ]);

        // Request is APPROVED
        $this->assertDatabaseHas('leadership_change_requests', [
            'id' => $req->id,
            'status' => LeadershipChangeRequestStatus::APPROVED->value,
            'reviewed_by_id' => $this->platformAdmin->id,
        ]);
    }

    // 9. non-platform admin cannot approve
    public function test_non_platform_admin_cannot_approve(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing unauthorized approval.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve");

        $response->assertForbidden();

        $responseMember = $this->actingAs($this->memberUser)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve");

        $responseMember->assertForbidden();
    }

    // 10. rejection leaves current leader unchanged
    public function test_rejection_leaves_current_leader_unchanged(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing rejection.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $response = $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/reject", [
                'rejection_reason' => 'Proposed member has not met participation requirements.',
            ]);

        $response->assertOk()
            ->assertJsonPath('success', true);

        // Leader remains leader
        $this->assertDatabaseHas('group_members', [
            'id' => $this->leaderMembership->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
        ]);

        // Candidate remains member
        $this->assertDatabaseHas('group_members', [
            'id' => $this->candidateMembership->id,
            'role_in_group' => UserRole::MEMBER->value,
        ]);

        // Request status is REJECTED with notes
        $this->assertDatabaseHas('leadership_change_requests', [
            'id' => $req->id,
            'status' => LeadershipChangeRequestStatus::REJECTED->value,
            'review_notes' => 'Proposed member has not met participation requirements.',
            'reviewed_by_id' => $this->platformAdmin->id,
        ]);
    }

    // 11. cancellation works only for authorized requester
    public function test_cancellation_works_only_for_authorized_requester(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing cancellation.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        // Another member cannot cancel
        $unauthResponse = $this->actingAs($this->memberUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/requests/{$req->id}/cancel");
        $unauthResponse->assertForbidden();

        // Requester (leader) can cancel
        $cancelResponse = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$this->group->id}/leadership/requests/{$req->id}/cancel");
        $cancelResponse->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('leadership_change_requests', [
            'id' => $req->id,
            'status' => LeadershipChangeRequestStatus::CANCELLED->value,
        ]);
    }

    // 12. duplicate approval is prevented
    public function test_duplicate_approval_is_prevented(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing duplicate approval.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        // First approval succeeds
        $first = $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve");
        $first->assertOk();

        // Second approval attempt fails
        $second = $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve");
        $second->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment(['message' => 'This leadership change request is no longer pending.']);
    }

    // 13. approval results in exactly one active Group Leader
    public function test_approval_results_in_exactly_one_active_group_leader(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Preserving single leader integrity.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve")
            ->assertOk();

        $activeLeadersCount = GroupMember::where('group_id', $this->group->id)
            ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->count();

        $this->assertSame(1, $activeLeadersCount);
    }

    // 14. approval is atomic
    public function test_approval_is_atomic_and_rolls_back_if_candidate_became_invalid(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing atomicity.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        // Concurrently suspend the candidate before approval executes
        $this->candidateMembership->update(['status' => GroupMemberStatus::SUSPENDED->value]);

        $response = $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve");

        $response->assertStatus(422);

        // Leader was NOT demoted
        $this->assertDatabaseHas('group_members', [
            'id' => $this->leaderMembership->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
        ]);

        // Request was NOT marked approved
        $this->assertDatabaseHas('leadership_change_requests', [
            'id' => $req->id,
            'status' => LeadershipChangeRequestStatus::PENDING->value,
        ]);
    }

    // 15. leadership change is audited
    public function test_leadership_change_is_audited(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing audit generation.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve")
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_LEADER_CHANGED',
            'group_id' => $this->group->id,
            'old_value' => $this->leaderUser->id,
            'new_value' => $this->candidateUser->id,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'GROUP_LEADER_CHANGE_APPROVED',
            'group_id' => $this->group->id,
            'entity_id' => $req->id,
        ]);
    }

    // 16. leadership change generates notifications
    public function test_leadership_change_generates_notifications(): void
    {
        $req = LeadershipChangeRequest::create([
            'group_id' => $this->group->id,
            'current_leader_id' => $this->leaderUser->id,
            'proposed_new_leader_id' => $this->candidateUser->id,
            'reason' => 'Testing notifications.',
            'requested_by_id' => $this->leaderUser->id,
            'status' => LeadershipChangeRequestStatus::PENDING,
        ]);

        $this->actingAs($this->platformAdmin)
            ->postJson("/api/v1/admin/leadership-requests/{$req->id}/approve")
            ->assertOk();

        // Previous leader received notification of role removal
        $this->assertDatabaseHas('notifications', [
            'user_id' => $this->leaderUser->id,
            'type' => 'GROUP_LEADER_REMOVED',
            'group_id' => $this->group->id,
        ]);

        // New leader received notification of appointment
        $this->assertDatabaseHas('notifications', [
            'user_id' => $this->candidateUser->id,
            'type' => 'GROUP_LEADER_ASSIGNED',
            'group_id' => $this->group->id,
        ]);
    }

    // 17. leadership request is scoped to the correct group
    public function test_leadership_request_is_scoped_to_correct_group(): void
    {
        $groupB = Group::factory()->create([
            'status' => GroupStatus::ACTIVE->value,
            'group_code' => 'TEST-GRPB-2026',
        ]);

        // leaderUser belongs to Group A, NOT Group B
        $response = $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/groups/{$groupB->id}/leadership/request", [
                'proposed_new_leader_id' => $this->candidateUser->id,
                'reason' => 'Attempting to request on another group.',
            ]);

        $response->assertForbidden();
    }

    // 18. Platform Admin does not automatically become group leader
    public function test_platform_admin_does_not_automatically_become_group_leader(): void
    {
        // Platform Admin has global PLATFORM_ADMIN role
        $this->assertTrue($this->platformAdmin->isPlatformAdmin());

        // Platform Admin is NOT automatically a member of this group
        $this->assertFalse(
            $this->group->members()->where('user_id', $this->platformAdmin->id)->exists()
        );

        // Platform Admin does NOT report as group admin/leader of this group
        $this->assertFalse($this->platformAdmin->isGroupAdmin($this->group->id));
        $this->assertFalse($this->platformAdmin->isGroupLeader($this->group->id));
    }

    // 19. Platform Admin cannot arbitrarily change leadership without authorized workflow
    public function test_platform_admin_cannot_arbitrarily_change_leadership_without_authorized_workflow(): void
    {
        // Platform admin attempts direct leader promotion via member update
        $response = $this->actingAs($this->platformAdmin)
            ->putJson("/api/v1/groups/{$this->group->id}/members/{$this->candidateMembership->id}", [
                'role_in_group' => UserRole::GROUP_ADMIN->value,
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonFragment([
                'message' => 'Platform administrators cannot directly change group leaders. Leadership changes must be requested and approved through the governance workflow.',
            ]);

        // Candidate remains a regular MEMBER
        $this->assertDatabaseHas('group_members', [
            'id' => $this->candidateMembership->id,
            'role_in_group' => UserRole::MEMBER->value,
        ]);
    }

    // 20. Member and cross-group leader cannot approve loans
    public function test_loan_approval_is_strictly_scoped_to_authorized_group_leader(): void
    {
        $groupB = Group::factory()->create([
            'status' => GroupStatus::ACTIVE->value,
            'group_code' => 'TEST-LN-2026',
        ]);

        $borrower = User::factory()->create();
        $borrowerMembership = GroupMember::create([
            'user_id' => $borrower->id,
            'group_id' => $groupB->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now(),
        ]);

        $loan = \App\Models\Loan::create([
            'group_id' => $groupB->id,
            'group_member_id' => $borrowerMembership->id,
            'user_id' => $borrower->id,
            'loan_number' => 'LN-CROSS-TEST',
            'principal_amount' => 1000,
            'interest_rate' => 10,
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 2,
            'repayment_frequency' => 'MONTHLY',
            'total_repayable' => 1100,
            'status' => \App\Enums\LoanStatus::PENDING_APPROVAL->value,
        ]);

        // 1. Regular member of Group A cannot approve loan in Group B
        $this->actingAs($this->memberUser)
            ->postJson("/api/v1/loans/{$loan->id}/approve")
            ->assertForbidden();

        // 2. Leader of Group A cannot approve loan in Group B
        $this->actingAs($this->leaderUser)
            ->postJson("/api/v1/loans/{$loan->id}/approve")
            ->assertForbidden();
    }
}

