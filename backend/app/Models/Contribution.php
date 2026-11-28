<?php

namespace App\Models;

use App\Enums\ContributionMethod;
use App\Enums\ContributionStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Contribution extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'group_member_id',
        'savings_cycle_id',
        'user_id',
        'group_id',
        'contribution_number',
        'period_start_date',
        'period_end_date',
        'due_date',
        'expected_amount',
        'actual_amount',
        'outstanding_amount',
        'status',
        'method',
        'reference_number',
        'notes',
        'paid_at',
        'received_by_id',
    ];

    protected function casts(): array
    {
        return [
            'period_start_date' => 'date',
            'period_end_date' => 'date',
            'due_date' => 'date',
            'expected_amount' => 'decimal:2',
            'actual_amount' => 'decimal:2',
            'outstanding_amount' => 'decimal:2',
            'status' => ContributionStatus::class,
            'method' => ContributionMethod::class,
            'paid_at' => 'datetime',
        ];
    }

    public function groupMember(): BelongsTo
    {
        return $this->belongsTo(GroupMember::class, 'group_member_id');
    }

    public function savingsCycle(): BelongsTo
    {
        return $this->belongsTo(SavingsCycle::class, 'savings_cycle_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by_id');
    }

    public function transaction(): HasOne
    {
        return $this->hasOne(Transaction::class, 'contribution_id');
    }
}
