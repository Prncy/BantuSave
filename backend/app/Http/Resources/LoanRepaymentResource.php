<?php

namespace App\Http\Resources;

use App\Enums\ContributionMethod;
use App\Enums\LoanRepaymentStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LoanRepaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\LoanRepayment $this */
        return [
            'id' => $this->id,
            'loan_id' => $this->loan_id,
            'user_id' => $this->user_id,
            'installment_number' => $this->installment_number,
            'due_date' => $this->due_date?->toDateString(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'expected_principal' => (string) $this->expected_principal,
            'expected_interest' => (string) $this->expected_interest,
            'expected_total' => (string) $this->expected_total,
            'actual_paid' => (string) $this->actual_paid,
            'principal_paid' => (string) $this->principal_paid,
            'interest_paid' => (string) $this->interest_paid,
            'penalty_paid' => (string) $this->penalty_paid,
            'status' => $this->status instanceof LoanRepaymentStatus ? $this->status->value : $this->status,
            'method' => $this->method instanceof ContributionMethod ? $this->method->value : $this->method,
            'reference_number' => $this->reference_number,
            'currency' => 'ZMW',
            'symbol' => 'K',
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
