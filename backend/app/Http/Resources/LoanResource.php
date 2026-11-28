<?php

namespace App\Http\Resources;

use App\Enums\LoanStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LoanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\Loan $this */
        return [
            'id' => $this->id,
            'loan_number' => $this->loan_number,
            'group_id' => $this->group_id,
            'group_member_id' => $this->group_member_id,
            'user_id' => $this->user_id,
            'cycle_id' => $this->cycle_id,
            'principal_amount' => (string) $this->principal_amount,
            'interest_rate' => (string) $this->interest_rate,
            'interest_type' => $this->interest_type,
            'loan_term_months' => (int) $this->loan_term_months,
            'total_repayable' => (string) $this->total_repayable,
            'total_paid' => (string) $this->total_paid,
            'outstanding_balance' => (string) $this->outstanding_balance,
            'progress_pct' => $this->total_repayable > 0
                ? round(((float) $this->total_paid / (float) $this->total_repayable) * 100, 2)
                : 0,
            'status' => $this->status instanceof LoanStatus ? $this->status->value : $this->status,
            'rejection_reason' => $this->rejection_reason,
            'purpose' => $this->purpose,
            'security_provided' => $this->security_provided,
            'repayment_frequency' => $this->repayment_frequency,
            'applied_at' => $this->applied_at?->toIso8601String(),
            'approved_at' => $this->approved_at?->toIso8601String(),
            'approved_by_id' => $this->approved_by_id,
            'disbursed_at' => $this->disbursed_at?->toIso8601String(),
            'expected_first_payment_date' => $this->expected_first_payment_date?->toDateString(),
            'expected_maturity_date' => $this->expected_maturity_date?->toDateString(),
            'fully_paid_at' => $this->fully_paid_at?->toIso8601String(),
            'currency' => 'ZMW',
            'symbol' => 'K',
            'group' => new GroupResource($this->whenLoaded('group')),
            'user' => new UserResource($this->whenLoaded('user')),
            'repayments' => LoanRepaymentResource::collection($this->whenLoaded('repayments')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
