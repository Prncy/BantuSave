<?php

namespace Database\Factories;

use App\Enums\GroupStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class GroupFactory extends Factory
{
    protected $model = Group::class;

    public function definition(): array
    {
        return [
            'id' => Str::uuid(),
            'name' => fake()->company().' Savings Group',
            'description' => fake()->sentence(),
            'group_code' => strtoupper(Str::random(4)).'-'.now()->year,
            'member_count' => 1,
            'max_members' => 25,
            'status' => GroupStatus::ACTIVE->value,
            'location' => fake()->city(),
            'province' => 'Lusaka',
            'contribution_amount' => 500,
            'contribution_frequency' => 'WEEKLY',
            'savings_goal_amount' => 50000,
            'current_savings' => 0,
            'total_loans_outstanding' => 0,
            'cash_on_hand' => 0,
            'created_by_id' => User::factory(),
        ];
    }

    public function withMember(User $user, UserRole $role = UserRole::MEMBER): static
    {
        return $this->afterCreating(function (Group $group) use ($user, $role) {
            GroupMember::create([
                'id' => Str::uuid(),
                'user_id' => $user->id,
                'group_id' => $group->id,
                'role_in_group' => $role->value,
                'status' => \App\Enums\GroupMemberStatus::ACTIVE->value,
                'join_date' => today(),
                'approved_at' => now(),
                'approved_by_id' => $user->id,
            ]);

            $group->update(['member_count' => $group->members()->count()]);
        });
    }
}
