<?php

namespace App\Http\Resources;

use App\Enums\TransactionStatus;
use App\Enums\TransactionType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\Transaction $this */
        return [
            'id' => $this->id,
            'transaction_number' => $this->transaction_number,
            'transaction_date' => $this->transaction_date?->toIso8601String(),
            'value_date' => $this->value_date?->toIso8601String(),
            'type' => $this->type instanceof TransactionType ? $this->type->value : $this->type,
            'status' => $this->status instanceof TransactionStatus ? $this->status->value : $this->status,
            'group_id' => $this->group_id,
            'user_id' => $this->user_id,
            'amount' => (string) $this->amount,
            'currency' => $this->currency,
            'symbol' => $this->currency === 'ZMW' ? 'K' : $this->currency,
            'exchange_rate' => $this->exchange_rate !== null ? (string) $this->exchange_rate : null,
            'description' => $this->description,
            'reference_number' => $this->reference_number,
            'counterparty' => $this->counterparty,
            // Stellar fields (nullable until Phase 3)
            'stellar' => [
                'transaction_hash' => $this->stellar_transaction_hash,
                'network' => $this->stellar_network,
                'asset' => $this->stellar_asset,
                'from_address' => $this->stellar_from_address,
                'to_address' => $this->stellar_to_address,
                'blockchain_status' => $this->blockchain_status,
                'confirmed_at' => $this->blockchain_confirmed_at?->toIso8601String(),
                'is_settled' => (bool) $this->stellar_transaction_hash,
            ],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
