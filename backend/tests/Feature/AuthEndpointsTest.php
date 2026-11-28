<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class AuthEndpointsTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function guests_can_register_and_receive_a_sanctum_token(): void
    {
        $payload = [
            'first_name' => 'Bwalya',
            'last_name' => 'Sichone',
            'email' => 'bwalya@example.co.zm',
            'phone_number' => '+260 97 444 5555',
            'password' => 'Password123',
            'password_confirmation' => 'Password123',
            'province' => 'Southern',
            'city' => 'Livingstone',
        ];

        $response = $this->postJson('/api/v1/auth/register', $payload);

        $response
            ->assertCreated()
            ->assertJson([
                'success' => true,
                'data' => [
                    'user' => [
                        'first_name' => 'Bwalya',
                        'last_name' => 'Sichone',
                        'email' => 'bwalya@example.co.zm',
                        'role' => 'MEMBER',
                    ],
                    'token_type' => 'Bearer',
                ],
            ])
            ->assertJsonStructure([
                'data' => ['access_token'],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'bwalya@example.co.zm',
        ]);
    }

    #[Test]
    public function duplicate_registration_is_rejected(): void
    {
        User::factory()->create([
            'email' => 'existing@example.co.zm',
            'phone_number' => '+260 97 000 0001',
        ]);

        $response = $this->postJson('/api/v1/auth/register', [
            'first_name' => 'Test',
            'last_name' => 'User',
            'email' => 'existing@example.co.zm',
            'phone_number' => '+260 97 000 0002',
            'password' => 'Password123',
            'password_confirmation' => 'Password123',
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    #[Test]
    public function user_can_login_with_valid_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'login@example.co.zm',
            'password' => 'Password123',
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'login@example.co.zm',
            'password' => 'Password123',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.id', (string) $user->id)
            ->assertJsonStructure(['data' => ['access_token']]);
    }

    #[Test]
    public function invalid_login_credentials_are_rejected(): void
    {
        User::factory()->create([
            'email' => 'login@example.co.zm',
            'password' => 'Password123',
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'login@example.co.zm',
            'password' => 'WrongPassword1',
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    #[Test]
    public function authenticated_user_can_access_me_endpoint(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/auth/me');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.id', (string) $user->id);
    }

    #[Test]
    public function guests_cannot_access_me_endpoint(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    #[Test]
    public function authenticated_user_can_logout(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test-token')->plainTextToken;

        $this->postJson('/api/v1/auth/logout', [], [
            'Authorization' => 'Bearer '.$token,
            'Accept' => 'application/json',
        ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();

        $this->getJson('/api/v1/auth/me', [
            'Authorization' => 'Bearer '.$token,
            'Accept' => 'application/json',
        ])->assertUnauthorized();
    }

    #[Test]
    public function guests_cannot_access_protected_groups_endpoint(): void
    {
        $this->getJson('/api/v1/groups')->assertUnauthorized();
    }

    #[Test]
    public function authenticated_user_can_access_protected_groups_endpoint(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/groups')
            ->assertOk()
            ->assertJsonPath('success', true);
    }
}
