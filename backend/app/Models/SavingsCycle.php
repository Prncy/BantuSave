<?php

namespace App\Models;

use App\Enums\Frequency;
use App\Enums\SavingsCycleStatus;
use Illuminate\Database\Eloquent\Casts\AsCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SavingsCycle extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'group_id',
        'cycle_number',
        'name',
        'description',
        'status',
        'start_date',
        'end_date',
        'contribution_amount',
        'contribution_frequency',
        'total_expected_amount',
        'total_collected_amount',
        'rotation_order',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => SavingsCycleStatus::class,
            'start_date' => 'date',
            'end_date' => 'date',
            'contribution_amount' => 'decimal:2',
            'contribution_frequency' => Frequency::class,
            'total_expected_amount' => 'decimal:2',
            'total_collected_amount' => 'decimal:2',
            'rotation_order' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class, 'savings_cycle_id');
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class, 'cycle_id');
    }
}
