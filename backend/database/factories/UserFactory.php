<?php

namespace Database\Factories;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserFactory extends Factory
{
    protected $model = \App\Models\User::class;

    protected static ?string $password;

    public function definition(): array
    {
        return [
            'id' => Str::uuid(),
            'first_name' => fake()->firstName(),
            'last_name' => fake()->lastName(),
            'email' => fake()->unique()->safeEmail(),
            'phone_number' => '+260 ' . fake()->unique()->numerify('9# ### ####'),
            'password' => static::$password ??= Hash::make('password'),
            'city' => fake()->city(),
            'province' => fake()->randomElement([
                'Lusaka', 'Copperbelt', 'Eastern', 'Southern', 'Central',
                'Western', 'Northern', 'North-Western', 'Luapula', 'Muchinga',
            ]),
            'country' => 'Zambia',
            'role' => UserRole::MEMBER->value,
            'is_verified' => true,
            'is_active' => true,
        ];
    }

    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_verified' => false,
        ]);
    }

    public function platformAdmin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::PLATFORM_ADMIN->value,
        ]);
    }
}
