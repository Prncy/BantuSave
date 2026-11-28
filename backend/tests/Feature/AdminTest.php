<?php

namespace Tests\Feature;

use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    protected User $platformAdmin;
    protected User $regularUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->platformAdmin = User::factory()->create([
            'role' => UserRole::PLATFORM_ADMIN,
        ]);

        $this->regularUser = User::factory()->create([
            'role' => UserRole::MEMBER,
        ]);
    }

    public function test_platform_admin_can_view_admin_overview()
    {
        $response = $this->actingAs($this->platformAdmin)
            ->getJson('/api/v1/admin/overview');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'currency',
                    'symbol',
                    'metrics' => [
                        'total_users',
                        'active_users',
                        'total_groups',
                        'active_groups',
                        'total_contributions_volume',
                        'active_loans_count',
                        'total_loans_outstanding',
                    ],
                    'recent_activity',
                ],
            ]);
    }

    public function test_normal_member_cannot_access_admin_overview()
    {
        $response = $this->actingAs($this->regularUser)
            ->getJson('/api/v1/admin/overview');

        $response->assertForbidden();
    }

    public function test_platform_admin_can_list_users()
    {
        $response = $this->actingAs($this->platformAdmin)
            ->getJson('/api/v1/admin/users');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    '*' => [
                        'id',
                        'first_name',
                        'last_name',
                        'email',
                        'role',
                        'is_active',
                        'created_at',
                    ],
                ],
            ]);
    }

    public function test_normal_member_cannot_list_users()
    {
        $response = $this->actingAs($this->regularUser)
            ->getJson('/api/v1/admin/users');

        $response->assertForbidden();
    }

    public function test_platform_admin_can_list_groups()
    {
        Group::factory()->count(3)->create();

        $response = $this->actingAs($this->platformAdmin)
            ->getJson('/api/v1/admin/groups');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'data');
    }

    public function test_platform_admin_can_list_transactions()
    {
        $group = Group::factory()->create();

        Transaction::create([
            'transaction_number' => 'TXN-ADM-001',
            'transaction_date' => now(),
            'type' => TransactionType::CONTRIBUTION,
            'status' => TransactionStatus::COMPLETED,
            'amount' => 500.00,
            'group_id' => $group->id,
            'user_id' => $this->regularUser->id,
            'currency' => 'ZMW',
        ]);

        $response = $this->actingAs($this->platformAdmin)
            ->getJson('/api/v1/admin/transactions');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.transaction_number', 'TXN-ADM-001');
    }
}
