<?php

namespace Tests\Feature;

use App\Enums\GroupMemberStatus;
use App\Enums\LoanStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\GroupRule;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LoanSystemTest extends TestCase
{
    use RefreshDatabase;

    protected User $adminUser;
    protected User $memberUser;
    protected Group $group;
    protected GroupMember $memberRecord;

    protected function setUp(): void
    {
        parent::setUp();

        $this->adminUser = User::factory()->create();
        $this->memberUser = User::factory()->create();

        $this->group = Group::factory()->create([
            'status' => 'ACTIVE',
        ]);

        // Setup Admin
        GroupMember::create([
            'user_id' => $this->adminUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::GROUP_ADMIN,
            'status' => GroupMemberStatus::ACTIVE,
            'join_date' => now(),
            'total_contributed' => 1000,
            'total_withdrawn' => 0,
        ]);

        // Setup Member
        $this->memberRecord = GroupMember::create([
            'user_id' => $this->memberUser->id,
            'group_id' => $this->group->id,
            'role_in_group' => UserRole::MEMBER,
            'status' => GroupMemberStatus::ACTIVE,
            'join_date' => now(),
            'total_contributed' => 1000, // They have savings
            'total_withdrawn' => 0,
        ]);

        GroupRule::create([
            'group_id' => $this->group->id,
            'rule_type' => 'LOAN',
            'rule_key' => 'max_loan_multiplier',
            'rule_value' => '3',
            'is_active' => true,
        ]);

        GroupRule::create([
            'group_id' => $this->group->id,
            'rule_type' => 'LOAN',
            'rule_key' => 'loan_interest_rate',
            'rule_value' => '10',
            'is_active' => true,
        ]);
    }

    public function test_eligible_member_can_submit_loan()
    {
        $response = $this->actingAs($this->memberUser)->postJson("/api/v1/loans", [
            'group_id' => $this->group->id,
            'principal_amount' => 1000,
            'purpose' => 'Business setup',
            'loan_term_months' => 6,
            'repayment_frequency' => 'MONTHLY',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('loans', [
            'user_id' => $this->memberUser->id,
            'group_id' => $this->group->id,
            'status' => LoanStatus::PENDING_APPROVAL->value,
            'principal_amount' => 1000,
            'interest_rate' => 10,
        ]);
    }

    public function test_member_cannot_borrow_above_maximum_eligible_amount()
    {
        // 1000 savings * 3 multiplier = 3000 max
        $response = $this->actingAs($this->memberUser)->postJson("/api/v1/loans", [
            'group_id' => $this->group->id,
            'principal_amount' => 3001,
            'purpose' => 'Business setup',
            'loan_term_months' => 6,
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Requested amount exceeds maximum eligible amount of K3000.');
    }

    public function test_authorized_group_admin_can_approve_pending_loan_and_generates_schedule()
    {
        $loan = Loan::create([
            'group_id' => $this->group->id,
            'group_member_id' => $this->memberRecord->id,
            'user_id' => $this->memberUser->id,
            'loan_number' => 'LN-1234-5678',
            'principal_amount' => 1000,
            'interest_rate' => 10, // 10% flat
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 2, // 2 months
            'repayment_frequency' => 'MONTHLY',
            'total_repayable' => 1100,
            'status' => LoanStatus::PENDING_APPROVAL->value,
        ]);

        $response = $this->actingAs($this->adminUser)->postJson("/api/v1/loans/{$loan->id}/approve");

        $response->assertStatus(200);

        $loan->refresh();
        $this->assertEquals(LoanStatus::APPROVED->value, $loan->status->value);

        // Verify schedule generation
        $this->assertDatabaseCount('loan_repayments', 2);
        
        $this->assertDatabaseHas('loan_repayments', [
            'loan_id' => $loan->id,
            'installment_number' => 1,
            'expected_total' => 550, // 1100 / 2
        ]);
        
        $this->assertDatabaseHas('loan_repayments', [
            'loan_id' => $loan->id,
            'installment_number' => 2,
            'expected_total' => 550,
        ]);

        $this->assertDatabaseHas('transactions', [
            'type' => \App\Enums\TransactionType::LOAN_DISBURSEMENT->value,
            'amount' => 1000,
            'group_id' => $this->group->id,
            'user_id' => $this->memberUser->id,
        ]);
    }

    public function test_authorized_user_can_reject_loan()
    {
        $loan = Loan::create([
            'group_id' => $this->group->id,
            'group_member_id' => $this->memberRecord->id,
            'user_id' => $this->memberUser->id,
            'loan_number' => 'LN-1234-5678',
            'principal_amount' => 1000,
            'interest_rate' => 10, 
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 2, 
            'total_repayable' => 1100,
            'status' => LoanStatus::PENDING_APPROVAL->value,
        ]);

        $response = $this->actingAs($this->adminUser)->postJson("/api/v1/loans/{$loan->id}/reject", [
            'rejection_reason' => 'Not enough info',
        ]);

        $response->assertStatus(200);

        $loan->refresh();
        $this->assertEquals(LoanStatus::REJECTED->value, $loan->status->value);
        $this->assertEquals('Not enough info', $loan->rejection_reason);
    }

    public function test_borrower_can_repay_own_loan()
    {
        $loan = Loan::create([
            'group_id' => $this->group->id,
            'group_member_id' => $this->memberRecord->id,
            'user_id' => $this->memberUser->id,
            'loan_number' => 'LN-1234-5678',
            'principal_amount' => 1000,
            'interest_rate' => 10,
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 2,
            'total_repayable' => 1100,
            'outstanding_balance' => 1100,
            'total_paid' => 0,
            'status' => LoanStatus::APPROVED->value,
        ]);

        $response = $this->actingAs($this->memberUser)->postJson("/api/v1/loans/{$loan->id}/repay", [
            'amount' => 500,
        ]);

        $response->assertStatus(201);

        $loan->refresh();
        $this->assertEquals(600, $loan->outstanding_balance);
        $this->assertEquals(500, $loan->total_paid);
        $this->assertEquals(LoanStatus::APPROVED->value, $loan->status->value); // Still active/approved

        $this->assertDatabaseHas('transactions', [
            'type' => \App\Enums\TransactionType::LOAN_REPAYMENT->value,
            'amount' => 500,
            'group_id' => $this->group->id,
            'user_id' => $this->memberUser->id,
        ]);
    }

    public function test_final_repayment_completes_the_loan()
    {
        $loan = Loan::create([
            'group_id' => $this->group->id,
            'group_member_id' => $this->memberRecord->id,
            'user_id' => $this->memberUser->id,
            'loan_number' => 'LN-1234-5678',
            'principal_amount' => 1000,
            'interest_rate' => 10,
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 2,
            'total_repayable' => 1100,
            'outstanding_balance' => 1100,
            'total_paid' => 0,
            'status' => LoanStatus::APPROVED->value,
        ]);

        $this->actingAs($this->memberUser)->postJson("/api/v1/loans/{$loan->id}/repay", [
            'amount' => 1100,
        ]);

        $loan->refresh();
        $this->assertEquals(0, $loan->outstanding_balance);
        $this->assertEquals(1100, $loan->total_paid);
        $this->assertEquals(LoanStatus::REPAID->value, $loan->status->value);
    }
}
