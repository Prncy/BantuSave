<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_retrieve_profile()
    {
        $user = User::factory()->create([
            'first_name' => 'Benson',
            'last_name' => 'Chileshe',
            'email' => 'benson@example.com',
        ]);

        $response = $this->actingAs($user)->getJson('/api/v1/profile');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.first_name', 'Benson')
            ->assertJsonPath('data.last_name', 'Chileshe')
            ->assertJsonPath('data.email', 'benson@example.com');
    }

    public function test_authenticated_user_can_update_permitted_profile_fields()
    {
        $user = User::factory()->create([
            'first_name' => 'Initial',
            'last_name' => 'Name',
            'city' => 'Lusaka',
        ]);

        $response = $this->actingAs($user)->putJson('/api/v1/profile', [
            'first_name' => 'UpdatedFirst',
            'last_name' => 'UpdatedLast',
            'city' => 'Ndola',
            'province' => 'Copperbelt',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.first_name', 'UpdatedFirst')
            ->assertJsonPath('data.last_name', 'UpdatedLast');

        $user->refresh();
        $this->assertEquals('UpdatedFirst', $user->first_name);
        $this->assertEquals('UpdatedLast', $user->last_name);
        $this->assertEquals('Ndola', $user->city);
        $this->assertEquals('Copperbelt', $user->province);
    }

    public function test_user_cannot_modify_their_own_role_through_profile_endpoint()
    {
        $user = User::factory()->create([
            'role' => UserRole::MEMBER,
        ]);

        $response = $this->actingAs($user)->putJson('/api/v1/profile', [
            'first_name' => 'Attacker',
            'role' => UserRole::PLATFORM_ADMIN->value,
        ]);

        $response->assertOk();

        $user->refresh();
        // Role must strictly remain MEMBER!
        $this->assertEquals(UserRole::MEMBER, $user->role);
    }
}
