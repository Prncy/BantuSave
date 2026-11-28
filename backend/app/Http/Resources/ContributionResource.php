<?php

namespace App\Http\Resources;

use App\Enums\ContributionMethod;
use App\Enums\ContributionStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ContributionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\Contribution $this */
        return [
            'id' => $this->id,
            'group_member_id' => $this->group_member_id,
            'savings_cycle_id' => $this->savings_cycle_id,
            'user_id' => $this->user_id,
            'group_id' => $this->group_id,
            'contribution_number' => $this->contribution_number,
            'period_start_date' => $this->period_start_date?->toDateString(),
            'period_end_date' => $this->period_end_date?->toDateString(),
            'due_date' => $this->due_date?->toDateString(),
            'expected_amount' => (string) $this->expected_amount,
            'actual_amount' => (string) $this->actual_amount,
            'outstanding_amount' => (string) $this->outstanding_amount,
            'status' => $this->status instanceof ContributionStatus ? $this->status->value : $this->status,
            'method' => $this->method instanceof ContributionMethod ? $this->method->value : $this->method,
            'reference_number' => $this->reference_number,
            'notes' => $this->notes,
            'paid_at' => $this->paid_at?->toIso8601String(),
            'currency' => 'ZMW',
            'symbol' => 'K',
            'group' => new GroupResource($this->whenLoaded('group')),
            'user' => new UserResource($this->whenLoaded('user')),
            'savings_cycle' => new SavingsCycleResource($this->whenLoaded('savingsCycle')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
