<?php

namespace App\Models;

use App\Enums\GroupMemberStatus;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GroupMember extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'user_id',
        'group_id',
        'role_in_group',
        'status',
        'join_date',
        'membership_fee',
        'shares_owned',
        'total_contributed',
        'total_withdrawn',
        'approved_at',
        'approved_by_id',
    ];

    protected function casts(): array
    {
        return [
            'role_in_group' => UserRole::class,
            'status' => GroupMemberStatus::class,
            'join_date' => 'date',
            'membership_fee' => 'decimal:2',
            'total_contributed' => 'decimal:2',
            'total_withdrawn' => 'decimal:2',
            'approved_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class, 'group_member_id');
    }

    public function isActive(): bool
    {
        return $this->status === GroupMemberStatus::ACTIVE;
    }
}
