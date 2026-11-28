<?php

namespace App\Models;

use App\Enums\GroupStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Group extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'name',
        'description',
        'group_code',
        'member_count',
        'max_members',
        'status',
        'location',
        'province',
        'meeting_day',
        'meeting_time',
        'meeting_location',
        'contribution_amount',
        'contribution_frequency',
        'savings_goal_amount',
        'current_savings',
        'total_loans_outstanding',
        'cash_on_hand',
        'created_by_id',
        'approved_at',
        'approved_by_id',
    ];

    protected function casts(): array
    {
        return [
            'status' => GroupStatus::class,
            'contribution_amount' => 'decimal:2',
            'savings_goal_amount' => 'decimal:2',
            'current_savings' => 'decimal:2',
            'total_loans_outstanding' => 'decimal:2',
            'cash_on_hand' => 'decimal:2',
            'approved_at' => 'datetime',
        ];
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_id');
    }

    public function members(): HasMany
    {
        return $this->hasMany(GroupMember::class, 'group_id');
    }

    public function savingsCycles(): HasMany
    {
        return $this->hasMany(SavingsCycle::class, 'group_id');
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class, 'group_id');
    }

    public function rules(): HasMany
    {
        return $this->hasMany(GroupRule::class, 'group_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class, 'group_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'group_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'group_id');
    }

    public function leadershipRequests(): HasMany
    {
        return $this->hasMany(LeadershipChangeRequest::class, 'group_id');
    }

    public function leadershipChangeRequests(): HasMany
    {
        return $this->hasMany(LeadershipChangeRequest::class, 'group_id');
    }

    public function isActive(): bool
    {
        return $this->status === GroupStatus::ACTIVE;
    }
}
