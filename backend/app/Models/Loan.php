<?php

namespace App\Models;

use App\Enums\Frequency;
use App\Enums\LoanStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Loan extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'group_id',
        'group_member_id',
        'user_id',
        'cycle_id',
        'loan_number',
        'principal_amount',
        'interest_rate',
        'interest_type',
        'loan_term_months',
        'total_repayable',
        'total_paid',
        'outstanding_balance',
        'status',
        'purpose',
        'security_provided',
        'repayment_frequency',
        'applied_at',
        'approved_at',
        'approved_by_id',
        'disbursed_at',
        'expected_first_payment_date',
        'expected_maturity_date',
        'fully_paid_at',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return [
            'principal_amount' => 'decimal:2',
            'interest_rate' => 'decimal:2',
            'total_repayable' => 'decimal:2',
            'total_paid' => 'decimal:2',
            'outstanding_balance' => 'decimal:2',
            'status' => LoanStatus::class,
            'repayment_frequency' => Frequency::class,
            'applied_at' => 'datetime',
            'approved_at' => 'datetime',
            'disbursed_at' => 'datetime',
            'expected_first_payment_date' => 'date',
            'expected_maturity_date' => 'date',
            'fully_paid_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function groupMember(): BelongsTo
    {
        return $this->belongsTo(GroupMember::class, 'group_member_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function cycle(): BelongsTo
    {
        return $this->belongsTo(SavingsCycle::class, 'cycle_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_id');
    }

    public function repayments(): HasMany
    {
        return $this->hasMany(LoanRepayment::class, 'loan_id');
    }

    public function disbursementTransaction(): HasOne
    {
        return $this->hasOne(Transaction::class, 'loan_disbursement_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'loan_id');
    }
}
