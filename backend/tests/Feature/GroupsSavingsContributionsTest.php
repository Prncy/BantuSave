<?php

namespace Tests\Feature;

use App\Enums\ContributionMethod;
use App\Enums\ContributionStatus;
use App\Enums\Frequency;
use App\Enums\GroupMemberStatus;
use App\Enums\GroupStatus;
use App\Enums\SavingsCycleStatus;
use App\Enums\UserRole;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\SavingsCycle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class GroupsSavingsContributionsTest extends TestCase
{
    use RefreshDatabase;

    private function createGroupWithMember(User $user): array
    {
        $group = Group::factory()->create([
            'status' => GroupStatus::ACTIVE->value,
            'contribution_amount' => 500,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'current_savings' => 0,
            'cash_on_hand' => 0,
        ]);

        $membership = GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $user->id,
            'group_id' => $group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => today(),
            'approved_at' => now(),
            'approved_by_id' => $user->id,
        ]);

        $group->update(['member_count' => 1]);

        return [$group, $membership];
    }

    #[Test]
    public function authenticated_user_can_retrieve_their_groups(): void
    {
        $user = User::factory()->create();
        [$group] = $this->createGroupWithMember($user);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/groups');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonFragment(['id' => (string) $group->id]);
    }

    #[Test]
    public function guests_cannot_retrieve_protected_groups(): void
    {
        $this->getJson('/api/v1/groups')->assertUnauthorized();
    }

    #[Test]
    public function authenticated_user_can_retrieve_savings_overview(): void
    {
        $user = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($user);

        Contribution::create([
            'id' => Str::uuid(),
            'group_member_id' => $membership->id,
            'user_id' => $user->id,
            'group_id' => $group->id,
            'expected_amount' => 500,
            'actual_amount' => 500,
            'outstanding_amount' => 0,
            'status' => ContributionStatus::PAID->value,
            'method' => ContributionMethod::CASH->value,
            'due_date' => today(),
            'paid_at' => now(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/savings');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.summary.total_saved', '500.00');
    }

    #[Test]
    public function authenticated_user_can_retrieve_contributions(): void
    {
        $user = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($user);

        Contribution::create([
            'id' => Str::uuid(),
            'group_member_id' => $membership->id,
            'user_id' => $user->id,
            'group_id' => $group->id,
            'expected_amount' => 500,
            'actual_amount' => 500,
            'outstanding_amount' => 0,
            'status' => ContributionStatus::PAID->value,
            'due_date' => today(),
            'paid_at' => now(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/contributions');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonFragment(['group_id' => (string) $group->id]);
    }

    #[Test]
    public function valid_contribution_can_be_created(): void
    {
        $user = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($user);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/v1/contributions', [
            'group_id' => $group->id,
            'group_member_id' => $membership->id,
            'actual_amount' => 500,
            'status' => ContributionStatus::PAID->value,
            'method' => ContributionMethod::MOBILE_MONEY->value,
            'reference_number' => 'MM-123456',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.actual_amount', '500.00');

        $this->assertDatabaseHas('contributions', [
            'group_id' => $group->id,
            'user_id' => $user->id,
            'actual_amount' => 500,
        ]);

        $group->refresh();
        $this->assertSame('500.00', (string) $group->current_savings);
    }

    #[Test]
    public function invalid_contribution_is_rejected(): void
    {
        $user = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($user);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/contributions', [
            'group_id' => $group->id,
            'group_member_id' => $membership->id,
            'actual_amount' => 0,
        ])->assertUnprocessable();
    }

    #[Test]
    public function user_cannot_create_contribution_for_another_user(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($owner);

        Sanctum::actingAs($otherUser);

        $this->postJson('/api/v1/contributions', [
            'group_id' => $group->id,
            'group_member_id' => $membership->id,
            'actual_amount' => 500,
            'status' => ContributionStatus::PAID->value,
        ])->assertForbidden();
    }

    #[Test]
    public function unauthorized_group_access_is_rejected(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        [$group] = $this->createGroupWithMember($owner);

        Sanctum::actingAs($otherUser);

        $this->getJson("/api/v1/groups/{$group->id}")->assertForbidden();
    }

    #[Test]
    public function duplicate_reference_number_is_rejected(): void
    {
        $user = User::factory()->create();
        [$group, $membership] = $this->createGroupWithMember($user);

        Sanctum::actingAs($user);

        $payload = [
            'group_id' => $group->id,
            'group_member_id' => $membership->id,
            'actual_amount' => 500,
            'status' => ContributionStatus::PAID->value,
            'method' => ContributionMethod::MOBILE_MONEY->value,
            'reference_number' => 'MM-DUPLICATE-001',
        ];

        $this->postJson('/api/v1/contributions', $payload)->assertCreated();

        $this->postJson('/api/v1/contributions', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['reference_number']);
    }

    #[Test]
    public function user_can_view_group_they_belong_to(): void
    {
        $user = User::factory()->create();
        [$group] = $this->createGroupWithMember($user);

        SavingsCycle::create([
            'id' => Str::uuid(),
            'group_id' => $group->id,
            'cycle_number' => 1,
            'name' => 'Cycle 1',
            'status' => SavingsCycleStatus::ACTIVE->value,
            'start_date' => today()->subMonth(),
            'contribution_amount' => 500,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'total_expected_amount' => 10000,
            'total_collected_amount' => 2500,
        ]);

        Sanctum::actingAs($user);

        $this->getJson("/api/v1/groups/{$group->id}")
            ->assertOk()
            ->assertJsonPath('data.id', (string) $group->id)
            ->assertJsonStructure([
                'data' => [
                    'members',
                    'savings_cycles',
                    'rules',
                    'active_cycle',
                ],
            ]);
    }
}
