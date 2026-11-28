<?php

namespace App\Models;

use App\Enums\ContributionMethod;
use App\Enums\LoanRepaymentStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class LoanRepayment extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'loan_id',
        'user_id',
        'group_member_id',
        'installment_number',
        'due_date',
        'paid_at',
        'expected_principal',
        'expected_interest',
        'expected_total',
        'actual_paid',
        'principal_paid',
        'interest_paid',
        'penalty_paid',
        'status',
        'method',
        'reference_number',
        'notes',
        'received_by_id',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date',
            'paid_at' => 'datetime',
            'expected_principal' => 'decimal:2',
            'expected_interest' => 'decimal:2',
            'expected_total' => 'decimal:2',
            'actual_paid' => 'decimal:2',
            'principal_paid' => 'decimal:2',
            'interest_paid' => 'decimal:2',
            'penalty_paid' => 'decimal:2',
            'status' => LoanRepaymentStatus::class,
            'method' => ContributionMethod::class,
        ];
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class, 'loan_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by_id');
    }

    public function transaction(): HasOne
    {
        return $this->hasOne(Transaction::class, 'loan_repayment_id');
    }

    public function isOverdue(): bool
    {
        return in_array($this->status, [LoanRepaymentStatus::PENDING, LoanRepaymentStatus::PARTIAL]) &&
            $this->due_date && 
            $this->due_date->isPast();
    }
}
