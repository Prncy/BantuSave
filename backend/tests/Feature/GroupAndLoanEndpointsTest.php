<?php

namespace Tests\Feature;

use App\Enums\Frequency;
use App\Enums\GroupStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class GroupAndLoanEndpointsTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function authenticated_user_can_create_and_view_group(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $payload = [
            'name' => 'Kalingalinga Savings Circle',
            'description' => 'Local savings circle',
            'province' => 'Lusaka',
            'location' => 'Kalingalinga',
            'contribution_amount' => 500,
            'contribution_frequency' => Frequency::WEEKLY->value,
            'savings_goal_amount' => 50000,
        ];

        $createResponse = $this->postJson('/api/v1/groups', $payload);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.name', 'Kalingalinga Savings Circle');

        $groupId = $createResponse->json('data.id');

        $showResponse = $this->getJson("/api/v1/groups/{$groupId}");
        $showResponse
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.id', $groupId);
    }

    #[Test]
    public function authenticated_user_can_view_savings_overview(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/savings');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'summary' => [
                        'currency',
                        'symbol',
                        'total_saved',
                        'total_expected',
                        'contribution_count',
                        'active_cycles',
                    ],
                    'cycles',
                    'recent_contributions',
                ],
            ]);
    }
}
