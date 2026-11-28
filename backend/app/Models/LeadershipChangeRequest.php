<?php

namespace App\Models;

use App\Enums\LeadershipChangeRequestStatus;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LeadershipChangeRequest extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'group_id',
        'current_leader_id',
        'proposed_new_leader_id',
        'reason',
        'requested_by_id',
        'status',
        'review_notes',
        'reviewed_by_id',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => LeadershipChangeRequestStatus::class,
            'reviewed_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function currentLeader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'current_leader_id');
    }

    public function proposedNewLeader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'proposed_new_leader_id');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by_id');
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_id');
    }
}
