<?php

namespace App\Models;

use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Transaction extends Model
{
    use HasFactory;
    use HasUuids;

    protected $fillable = [
        'transaction_number',
        'transaction_date',
        'value_date',
        'type',
        'status',
        'group_id',
        'user_id',
        'debit_account',
        'credit_account',
        'amount',
        'currency',
        'exchange_rate',
        'reference_number',
        'external_reference',
        'counterparty',
        'description',
        'notes',
        // Stellar fields (future)
        'stellar_transaction_hash',
        'stellar_network',
        'stellar_asset',
        'stellar_from_address',
        'stellar_to_address',
        'blockchain_status',
        'blockchain_confirmed_at',
        // Source references
        'contribution_id',
        'loan_disbursement_id',
        'loan_repayment_id',
        'posted_by_id',
        'posted_at',
        'approved_by_id',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'transaction_date' => 'datetime',
            'value_date' => 'datetime',
            'type' => TransactionType::class,
            'status' => TransactionStatus::class,
            'amount' => 'decimal:2',
            'exchange_rate' => 'decimal:6',
            'blockchain_confirmed_at' => 'datetime',
            'posted_at' => 'datetime',
            'approved_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function postedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by_id');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_id');
    }

    public function contribution(): BelongsTo
    {
        return $this->belongsTo(Contribution::class, 'contribution_id');
    }

    public function loanDisbursement(): BelongsTo
    {
        return $this->belongsTo(Loan::class, 'loan_disbursement_id');
    }

    public function loanRepayment(): BelongsTo
    {
        return $this->belongsTo(LoanRepayment::class, 'loan_repayment_id');
    }

    public function isBlockchainSettled(): bool
    {
        return filled($this->stellar_transaction_hash);
    }
}
