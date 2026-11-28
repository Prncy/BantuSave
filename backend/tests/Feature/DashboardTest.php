<?php

namespace Tests\Feature;

use App\Enums\ContributionStatus;
use App\Enums\GroupMemberStatus;
use App\Enums\LoanStatus;
use App\Enums\UserRole;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\Loan;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_retrieve_dashboard()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->getJson('/api/v1/dashboard');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'currency',
                    'symbol',
                    'total_savings',
                    'active_groups_count',
                    'outstanding_loan_balance',
                    'active_loans_count',
                    'recent_activity',
                    'group_summaries',
                    'unread_notifications_count',
                ],
            ]);
    }

    public function test_guest_cannot_retrieve_dashboard()
    {
        $response = $this->getJson('/api/v1/dashboard');
        $response->assertUnauthorized();
    }

    public function test_dashboard_contains_real_financial_data()
    {
        $user = User::factory()->create();
        $group = Group::factory()->create(['status' => 'ACTIVE']);

        $member = GroupMember::create([
            'user_id' => $user->id,
            'group_id' => $group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'total_contributed' => 1250.50,
            'total_withdrawn' => 0,
        ]);

        Loan::create([
            'group_id' => $group->id,
            'group_member_id' => $member->id,
            'user_id' => $user->id,
            'loan_number' => 'LN-TEST-001',
            'principal_amount' => 2000.00,
            'interest_rate' => 10.0,
            'total_repayable' => 2200.00,
            'total_paid' => 500.00,
            'outstanding_balance' => 1700.00,
            'status' => LoanStatus::ACTIVE->value,
            'loan_term_months' => 6,
            'repayment_frequency' => 'MONTHLY',
        ]);

        $response = $this->actingAs($user)->getJson('/api/v1/dashboard');

        $response->assertOk()
            ->assertJsonPath('data.total_savings', '1250.50')
            ->assertJsonPath('data.active_groups_count', 1)
            ->assertJsonPath('data.outstanding_loan_balance', '1700.00')
            ->assertJsonPath('data.active_loans_count', 1);
    }

    public function test_user_only_sees_their_own_information()
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();

        $group = Group::factory()->create(['status' => 'ACTIVE']);

        GroupMember::create([
            'user_id' => $user1->id,
            'group_id' => $group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'total_contributed' => 500.00,
            'total_withdrawn' => 0,
        ]);

        GroupMember::create([
            'user_id' => $user2->id,
            'group_id' => $group->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'total_contributed' => 3000.00,
            'total_withdrawn' => 0,
        ]);

        $response1 = $this->actingAs($user1)->getJson('/api/v1/dashboard');
        $response1->assertOk()
            ->assertJsonPath('data.total_savings', '500.00');

        $response2 = $this->actingAs($user2)->getJson('/api/v1/dashboard');
        $response2->assertOk()
            ->assertJsonPath('data.total_savings', '3000.00');
    }
}
