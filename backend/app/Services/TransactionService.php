<?php

namespace App\Services;

use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use App\Models\Transaction;
use Illuminate\Support\Str;

/**
 * Financial transaction ledger service.
 *
 * Ensures every financial event (contribution, loan disbursement,
 * repayment, etc.) is recorded in the transactions table with
 * Decimal(15,2) precision and server-side computed amounts only.
 *
 * Later phases will extend this service to attach Stellar transaction
 * metadata (stellar_transaction_hash, stellar_network, etc.) for
 * blockchain settlement while keeping all PII off-chain.
 */
class TransactionService
{
    public function createLedgerEntry(
        TransactionType $type,
        string|float|int $amount,
        array $attributes = [],
        TransactionStatus $status = TransactionStatus::PENDING,
    ): Transaction {
        $txn = new Transaction();
        $txn->transaction_number = $this->generateTransactionNumber();
        $txn->transaction_date = $attributes['transaction_date'] ?? now();
        $txn->value_date = $attributes['value_date'] ?? null;
        $txn->type = $type;
        $txn->status = $status;
        $txn->group_id = $attributes['group_id'] ?? null;
        $txn->user_id = $attributes['user_id'] ?? null;
        $txn->debit_account = $attributes['debit_account'] ?? null;
        $txn->credit_account = $attributes['credit_account'] ?? null;

        // IMPORTANT: All amounts are cast server-side. Client-supplied
        // amounts must be validated and never blindly trusted.
        $txn->amount = $this->toDecimal($amount);
        $txn->currency = $attributes['currency'] ?? config('services.financial.default_currency', 'ZMW');
        $txn->exchange_rate = isset($attributes['exchange_rate']) ? $this->toDecimal($attributes['exchange_rate'], 6) : null;

        $txn->reference_number = $attributes['reference_number'] ?? null;
        $txn->external_reference = $attributes['external_reference'] ?? null;
        $txn->counterparty = $attributes['counterparty'] ?? null;
        $txn->description = $attributes['description'] ?? null;
        $txn->notes = $attributes['notes'] ?? null;

        // Blockchain references (all nullable — future phase)
        $txn->stellar_transaction_hash = $attributes['stellar_transaction_hash'] ?? null;
        $txn->stellar_network = $attributes['stellar_network'] ?? null;
        $txn->stellar_asset = $attributes['stellar_asset'] ?? null;
        $txn->stellar_from_address = $attributes['stellar_from_address'] ?? null;
        $txn->stellar_to_address = $attributes['stellar_to_address'] ?? null;
        $txn->blockchain_status = $attributes['blockchain_status'] ?? null;
        $txn->blockchain_confirmed_at = $attributes['blockchain_confirmed_at'] ?? null;

        $txn->contribution_id = $attributes['contribution_id'] ?? null;
        $txn->loan_disbursement_id = $attributes['loan_disbursement_id'] ?? null;
        $txn->loan_repayment_id = $attributes['loan_repayment_id'] ?? null;

        $txn->posted_by_id = $attributes['posted_by_id'] ?? null;
        $txn->posted_at = $attributes['posted_at'] ?? null;
        $txn->approved_by_id = $attributes['approved_by_id'] ?? null;
        $txn->approved_at = $attributes['approved_at'] ?? null;

        $txn->save();

        return $txn;
    }

    /**
     * Mark a transaction as settled on Stellar (future phase).
     * This is intentionally a no-op placeholder until Stellar SDKs are added.
     */
    public function markSettledOnStellar(
        Transaction $transaction,
        string $stellarTxnHash,
        string $network,
        string $asset,
    ): Transaction {
        $transaction->stellar_transaction_hash = $stellarTxnHash;
        $transaction->stellar_network = $network;
        $transaction->stellar_asset = $asset;
        $transaction->blockchain_status = 'CONFIRMED';
        $transaction->blockchain_confirmed_at = now();
        $transaction->status = TransactionStatus::COMPLETED;
        $transaction->save();

        return $transaction;
    }

    protected function generateTransactionNumber(): string
    {
        $date = now()->format('Ymd');
        $rand = strtoupper(Str::random(6));

        return "TXN-{$date}-{$rand}";
    }

    protected function toDecimal(string|float|int $value, int $scale = 2): string
    {
        return number_format((float) $value, $scale, '.', '');
    }
}
