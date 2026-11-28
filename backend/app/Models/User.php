<?php

namespace App\Models;

use App\Enums\GroupMemberStatus;
use App\Enums\UserRole;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;
    use HasFactory;
    use HasUuids;
    use Notifiable;

    protected $fillable = [
        'email',
        'phone_number',
        'first_name',
        'last_name',
        'password',
        'national_id',
        'date_of_birth',
        'address',
        'city',
        'province',
        'country',
        'avatar_url',
        'role',
        'is_verified',
        'is_active',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'date_of_birth' => 'date',
            'last_login_at' => 'datetime',
            'is_verified' => 'boolean',
            'is_active' => 'boolean',
            'role' => UserRole::class,
        ];
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function groupMemberships(): HasMany
    {
        return $this->hasMany(GroupMember::class, 'user_id');
    }

    public function groups(): HasManyThrough
    {
        return $this->hasManyThrough(
            Group::class,
            GroupMember::class,
            'user_id',
            'id',
            'id',
            'group_id'
        );
    }

    public function createdGroups(): HasMany
    {
        return $this->hasMany(Group::class, 'created_by_id');
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class, 'user_id');
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class, 'user_id');
    }

    public function approvedLoans(): HasMany
    {
        return $this->hasMany(Loan::class, 'approved_by_id');
    }

    public function loanRepayments(): HasMany
    {
        return $this->hasMany(LoanRepayment::class, 'user_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'user_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class, 'user_id');
    }

    public function auditLogsAsActor(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'actor_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'user_id');
    }

    public function hasRole(UserRole $role): bool
    {
        return $this->role === $role;
    }

    public function isPlatformAdmin(): bool
    {
        return $this->hasRole(UserRole::PLATFORM_ADMIN);
    }

    public function isGroupAdmin(string $groupId): bool
    {
        return $this->groupMemberships()
            ->where('group_id', $groupId)
            ->where('role_in_group', UserRole::GROUP_ADMIN->value)
            ->where('status', GroupMemberStatus::ACTIVE->value)
            ->exists();
    }

    public function isGroupLeader(string $groupId): bool
    {
        return $this->isGroupAdmin($groupId);
    }
}
