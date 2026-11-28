<?php

namespace Database\Seeders;

use App\Enums\ContributionMethod;
use App\Enums\ContributionStatus;
use App\Enums\Frequency;
use App\Enums\GroupMemberStatus;
use App\Enums\GroupStatus;
use App\Enums\LoanStatus;
use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Enums\SavingsCycleStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Contribution;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\GroupRule;
use App\Models\Loan;
use App\Models\LoanRepayment;
use App\Models\Notification;
use App\Models\SavingsCycle;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * Development seed data — for local testing only.
     * Realistic Zambian examples in Kwacha.
     */
    public function run(): void
    {
        // ============================================================
        // Users (password is "password" for all sample accounts)
        // ============================================================
        $platformAdmin = User::create([
            'id' => Str::uuid(),
            'first_name' => 'Support',
            'last_name' => 'BantuSave',
            'email' => 'admin@bantusave.co.zm',
            'phone_number' => '+260 211 000 000',
            'password' => Hash::make('password'),
            'city' => 'Lusaka',
            'province' => 'Lusaka',
            'country' => 'Zambia',
            'role' => UserRole::PLATFORM_ADMIN->value,
            'is_verified' => true,
            'is_active' => true,
        ]);

        $mwaka = User::create([
            'id' => Str::uuid(),
            'first_name' => 'Mwaka',
            'last_name' => 'Mwale',
            'email' => 'mwaka@example.co.zm',
            'phone_number' => '+260 97 111 0001',
            'password' => Hash::make('password'),
            'city' => 'Chipata',
            'province' => 'Eastern',
            'country' => 'Zambia',
            'role' => UserRole::MEMBER->value,
            'is_verified' => true,
            'is_active' => true,
        ]);

        $chisomo = User::create([
            'id' => Str::uuid(),
            'first_name' => 'Chisomo',
            'last_name' => 'Banda',
            'email' => 'chisomo.banda@example.co.zm',
            'phone_number' => '+260 97 123 4567',
            'password' => Hash::make('password'),
            'city' => 'Chipata',
            'province' => 'Eastern',
            'country' => 'Zambia',
            'role' => UserRole::MEMBER->value,
            'is_verified' => true,
            'is_active' => true,
        ]);

        $mutale = User::create([
            'id' => Str::uuid(),
            'first_name' => 'Mutale',
            'last_name' => 'Phiri',
            'email' => 'mutale@example.co.zm',
            'phone_number' => '+260 96 555 2222',
            'password' => Hash::make('password'),
            'city' => 'Lusaka',
            'province' => 'Lusaka',
            'country' => 'Zambia',
            'role' => UserRole::MEMBER->value,
            'is_verified' => true,
            'is_active' => true,
        ]);

        $katongo = User::create([
            'id' => Str::uuid(),
            'first_name' => 'Katongo',
            'last_name' => 'Zulu',
            'email' => 'katongo@example.co.zm',
            'phone_number' => '+260 95 333 8888',
            'password' => Hash::make('password'),
            'city' => 'Kitwe',
            'province' => 'Copperbelt',
            'country' => 'Zambia',
            'role' => UserRole::MEMBER->value,
            'is_verified' => true,
            'is_active' => true,
        ]);

        // ============================================================
        // Group 1: Chipata Women's Savings Group
        // ============================================================
        $chipataGroup = Group::create([
            'id' => Str::uuid(),
            'name' => "Chipata Women's Savings Group",
            'description' => "Community savings group for market women in Chipata. Weekly contributions with group-backed small business loans and an end-of-cycle share-out.",
            'group_code' => 'CW-SG-2026',
            'member_count' => 18,
            'max_members' => 25,
            'status' => GroupStatus::ACTIVE->value,
            'location' => 'Chipata, Eastern Province',
            'province' => 'Eastern',
            'meeting_day' => 'Friday',
            'meeting_time' => '14:00',
            'meeting_location' => "St. Margaret's Hall, Chipata",
            'contribution_amount' => 500,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'savings_goal_amount' => 108000,
            'current_savings' => 62500,
            'total_loans_outstanding' => 21000,
            'cash_on_hand' => 41500,
            'created_by_id' => $mwaka->id,
            'approved_at' => now()->subMonths(8),
            'approved_by_id' => $platformAdmin->id,
            'created_at' => now()->subMonths(9),
        ]);

        // Add Chisomo & Mwaka & Katongo as members
        $gmMwaka = GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $mwaka->id,
            'group_id' => $chipataGroup->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now()->subMonths(9),
            'shares_owned' => 36,
            'total_contributed' => 18000,
            'total_withdrawn' => 0,
            'approved_at' => now()->subMonths(9),
            'approved_by_id' => $mwaka->id,
        ]);

        $gmChisomo = GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now()->subMonths(8),
            'shares_owned' => 18,
            'total_contributed' => 9000,
            'total_withdrawn' => 0,
            'approved_at' => now()->subMonths(8),
            'approved_by_id' => $mwaka->id,
        ]);

        GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $katongo->id,
            'group_id' => $chipataGroup->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now()->subMonths(9),
            'shares_owned' => 36,
            'total_contributed' => 18000,
            'approved_at' => now()->subMonths(9),
            'approved_by_id' => $mwaka->id,
        ]);

        // Cycle 3 (Rainy season — ongoing)
        $cycleCw3 = SavingsCycle::create([
            'id' => Str::uuid(),
            'group_id' => $chipataGroup->id,
            'cycle_number' => 3,
            'name' => '2026 Rainy Season Cycle',
            'status' => SavingsCycleStatus::ACTIVE->value,
            'start_date' => now()->subMonths(3),
            'end_date' => now()->addMonths(3),
            'contribution_amount' => 500,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'total_expected_amount' => 54000,
            'total_collected_amount' => 31500,
        ]);

        // Contributions for Chisomo
        Contribution::create([
            'id' => Str::uuid(),
            'group_member_id' => $gmChisomo->id,
            'savings_cycle_id' => $cycleCw3->id,
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'contribution_number' => 18,
            'period_start_date' => now()->subDays(5),
            'period_end_date' => now()->addDays(1),
            'due_date' => now()->addDays(8),
            'expected_amount' => 500,
            'actual_amount' => 500,
            'outstanding_amount' => 0,
            'status' => ContributionStatus::PAID->value,
            'method' => ContributionMethod::MOBILE_MONEY->value,
            'reference_number' => 'MM-REF-88421',
            'paid_at' => now()->subDays(2),
            'received_by_id' => $katongo->id,
        ]);

        Contribution::create([
            'id' => Str::uuid(),
            'group_member_id' => $gmChisomo->id,
            'savings_cycle_id' => $cycleCw3->id,
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'contribution_number' => 19,
            'period_start_date' => now()->addDays(2),
            'period_end_date' => now()->addDays(8),
            'due_date' => now()->addDays(8),
            'expected_amount' => 500,
            'actual_amount' => 0,
            'outstanding_amount' => 500,
            'status' => ContributionStatus::PENDING->value,
        ]);

        // Loan for Chisomo (vegetable stall)
        $loan1 = Loan::create([
            'id' => Str::uuid(),
            'group_id' => $chipataGroup->id,
            'group_member_id' => $gmChisomo->id,
            'user_id' => $chisomo->id,
            'loan_number' => 'CW-SG-2026-L014',
            'principal_amount' => 8000,
            'interest_rate' => 15,
            'interest_type' => 'SIMPLE',
            'loan_term_months' => 6,
            'total_repayable' => 9200,
            'total_paid' => 4600,
            'outstanding_balance' => 4600,
            'status' => LoanStatus::ACTIVE->value,
            'purpose' => 'Small business capital for vegetable stall at Chipata Market',
            'repayment_frequency' => Frequency::MONTHLY->value,
            'applied_at' => now()->subMonths(4),
            'approved_at' => now()->subMonths(4),
            'approved_by_id' => $mwaka->id,
            'disbursed_at' => now()->subMonths(4),
            'expected_first_payment_date' => now()->subMonths(3),
            'expected_maturity_date' => now()->addMonths(2),
        ]);

        LoanRepayment::create([
            'id' => Str::uuid(),
            'loan_id' => $loan1->id,
            'user_id' => $chisomo->id,
            'group_member_id' => $gmChisomo->id,
            'installment_number' => 3,
            'due_date' => now()->addDays(1),
            'expected_principal' => 1333.33,
            'expected_interest' => 200,
            'expected_total' => 1533.33,
            'actual_paid' => 0,
            'principal_paid' => 0,
            'interest_paid' => 0,
            'penalty_paid' => 0,
            'status' => \App\Enums\LoanRepaymentStatus::PENDING->value,
        ]);

        // ============================================================
        // Group 2: Kalingalinga Youth Cooperative
        // ============================================================
        $kalingalingaGroup = Group::create([
            'id' => Str::uuid(),
            'name' => 'Kalingalinga Youth Cooperative',
            'description' => 'Youth savings group and small-business loan cooperative in Kalingalinga, Lusaka.',
            'group_code' => 'KY-C-2026',
            'member_count' => 12,
            'max_members' => 20,
            'status' => GroupStatus::ACTIVE->value,
            'location' => 'Kalingalinga, Lusaka',
            'province' => 'Lusaka',
            'meeting_day' => 'Saturday',
            'meeting_time' => '09:00',
            'meeting_location' => 'Community Hall, Kalingalinga',
            'contribution_amount' => 1000,
            'contribution_frequency' => Frequency::MONTHLY->value,
            'savings_goal_amount' => 150000,
            'current_savings' => 24000,
            'total_loans_outstanding' => 8000,
            'cash_on_hand' => 16000,
            'created_by_id' => $mutale->id,
            'approved_at' => now()->subMonths(4),
            'approved_by_id' => $platformAdmin->id,
            'created_at' => now()->subMonths(5),
        ]);

        $gmMutale = GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $mutale->id,
            'group_id' => $kalingalingaGroup->id,
            'role_in_group' => UserRole::GROUP_ADMIN->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now()->subMonths(5),
            'shares_owned' => 5,
            'total_contributed' => 5000,
            'approved_at' => now()->subMonths(5),
            'approved_by_id' => $mutale->id,
        ]);

        $gmChisomo2 = GroupMember::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $kalingalingaGroup->id,
            'role_in_group' => UserRole::MEMBER->value,
            'status' => GroupMemberStatus::ACTIVE->value,
            'join_date' => now()->subMonths(5),
            'shares_owned' => 5,
            'total_contributed' => 5000,
            'approved_at' => now()->subMonths(5),
            'approved_by_id' => $mutale->id,
        ]);

        $cycleKy1 = SavingsCycle::create([
            'id' => Str::uuid(),
            'group_id' => $kalingalingaGroup->id,
            'cycle_number' => 1,
            'name' => 'First Cycle 2026',
            'status' => SavingsCycleStatus::ACTIVE->value,
            'start_date' => now()->subMonths(5),
            'end_date' => now()->addMonths(1),
            'contribution_amount' => 1000,
            'contribution_frequency' => Frequency::MONTHLY->value,
            'total_expected_amount' => 60000,
            'total_collected_amount' => 24000,
        ]);

        Contribution::create([
            'id' => Str::uuid(),
            'group_member_id' => $gmChisomo2->id,
            'savings_cycle_id' => $cycleKy1->id,
            'user_id' => $chisomo->id,
            'group_id' => $kalingalingaGroup->id,
            'contribution_number' => 5,
            'due_date' => now()->addDays(45),
            'expected_amount' => 1000,
            'actual_amount' => 1000,
            'outstanding_amount' => 0,
            'status' => ContributionStatus::PAID->value,
            'method' => ContributionMethod::CASH->value,
            'paid_at' => now()->subDays(5),
            'received_by_id' => $gmMutale->user_id,
        ]);

        // ============================================================
        // Group 3: St. Luke's Parish Savings Union
        // ============================================================
        Group::create([
            'id' => Str::uuid(),
            'name' => "St. Luke's Parish Savings Union",
            'description' => "Parish savings union for community members of St. Luke's, Kitwe.",
            'group_code' => 'SL-SU-2025',
            'member_count' => 34,
            'max_members' => 50,
            'status' => GroupStatus::ACTIVE->value,
            'location' => 'Kitwe, Copperbelt',
            'province' => 'Copperbelt',
            'meeting_day' => 'Sunday',
            'meeting_time' => '12:30',
            'meeting_location' => "St. Luke's Parish, Kitwe",
            'contribution_amount' => 250,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'savings_goal_amount' => 250000,
            'current_savings' => 178500,
            'total_loans_outstanding' => 64250,
            'cash_on_hand' => 114250,
            'created_by_id' => $katongo->id,
            'approved_at' => now()->subMonths(12),
            'approved_by_id' => $platformAdmin->id,
            'created_at' => now()->subMonths(13),
        ]);

        // ============================================================
        // Group Rules
        // ============================================================
        GroupRule::create([
            'id' => Str::uuid(),
            'group_id' => $chipataGroup->id,
            'rule_type' => 'CONTRIBUTION',
            'rule_key' => 'min_contribution',
            'rule_value' => '500',
            'description' => 'Minimum weekly contribution per member.',
            'is_active' => true,
        ]);

        GroupRule::create([
            'id' => Str::uuid(),
            'group_id' => $chipataGroup->id,
            'rule_type' => 'LOAN',
            'rule_key' => 'max_interest_rate_pct',
            'rule_value' => '15',
            'description' => 'Maximum flat interest rate on group-backed loans.',
            'is_active' => true,
        ]);

        GroupRule::create([
            'id' => Str::uuid(),
            'group_id' => $chipataGroup->id,
            'rule_type' => 'GOVERNANCE',
            'rule_key' => 'loan_approval_quorum_pct',
            'rule_value' => '60',
            'description' => '60% of members must approve a loan application.',
            'is_active' => true,
        ]);

        // ============================================================
        // Notifications (Chisomo)
        // ============================================================
        Notification::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'type' => NotificationType::CONTRIBUTION_REMINDER->value,
            'title' => "Weekly contribution due Friday",
            'message' => "Your K500 contribution for Chipata Women's Savings Group is due this week.",
            'status' => NotificationStatus::UNREAD->value,
            'sent_at' => now()->subDay(),
        ]);

        Notification::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'type' => NotificationType::LOAN_REPAYMENT_REMINDER->value,
            'title' => 'Loan installment due',
            'message' => 'Installment #3 of K1,533.33 for your business loan is due today.',
            'status' => NotificationStatus::UNREAD->value,
            'sent_at' => now()->subHours(2),
        ]);

        Notification::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $kalingalingaGroup->id,
            'type' => NotificationType::GROUP_MEMBER_JOINED->value,
            'title' => 'New member joined Kalingalinga Youth Cooperative',
            'message' => 'A new member has joined the group.',
            'status' => NotificationStatus::READ->value,
            'sent_at' => now()->subDays(5),
            'read_at' => now()->subDays(4),
        ]);

        Notification::create([
            'id' => Str::uuid(),
            'user_id' => $chisomo->id,
            'group_id' => $chipataGroup->id,
            'type' => NotificationType::CONTRIBUTION_CONFIRMED->value,
            'title' => 'Contribution received',
            'message' => 'Your weekly contribution of K500 has been recorded by the group leader.',
            'status' => NotificationStatus::READ->value,
            'sent_at' => now()->subDays(2),
            'read_at' => now()->subDays(1),
        ]);

        // ============================================================
        // Audit log entries
        // ============================================================
        AuditLog::create([
            'id' => Str::uuid(),
            'actor_id' => $mwaka->id,
            'action' => 'GROUP_CREATED',
            'entity_type' => 'group',
            'entity_id' => $chipataGroup->id,
            'group_id' => $chipataGroup->id,
            'timestamp' => $chipataGroup->created_at,
        ]);

        AuditLog::create([
            'id' => Str::uuid(),
            'actor_id' => $mwaka->id,
            'action' => 'MEMBER_JOINED',
            'entity_type' => 'group_member',
            'entity_id' => $gmChisomo->id,
            'group_id' => $chipataGroup->id,
            'user_id' => $chisomo->id,
            'timestamp' => $gmChisomo->created_at,
        ]);

        AuditLog::create([
            'id' => Str::uuid(),
            'actor_id' => $chisomo->id,
            'action' => 'LOAN_REQUESTED',
            'entity_type' => 'loan',
            'entity_id' => $loan1->id,
            'group_id' => $chipataGroup->id,
            'loan_id' => $loan1->id,
            'user_id' => $chisomo->id,
            'timestamp' => $loan1->applied_at,
        ]);

        AuditLog::create([
            'id' => Str::uuid(),
            'actor_id' => $mwaka->id,
            'action' => 'LOAN_APPROVED',
            'entity_type' => 'loan',
            'entity_id' => $loan1->id,
            'group_id' => $chipataGroup->id,
            'loan_id' => $loan1->id,
            'user_id' => $chisomo->id,
            'timestamp' => $loan1->approved_at,
        ]);
    }
}
