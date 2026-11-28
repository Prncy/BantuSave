<?php

namespace App\Http\Resources;

use App\Enums\SavingsCycleStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SavingsCycleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\SavingsCycle $this */
        return [
            'id' => $this->id,
            'group_id' => $this->group_id,
            'cycle_number' => (int) $this->cycle_number,
            'name' => $this->name,
            'description' => $this->description,
            'status' => $this->status instanceof SavingsCycleStatus ? $this->status->value : $this->status,
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'contribution_amount' => (string) $this->contribution_amount,
            'contribution_frequency' => $this->contribution_frequency,
            'total_expected_amount' => (string) $this->total_expected_amount,
            'total_collected_amount' => (string) $this->total_collected_amount,
            'progress_pct' => $this->total_expected_amount > 0
                ? round(((float) $this->total_collected_amount / (float) $this->total_expected_amount) * 100, 2)
                : 0,
            'rotation_order' => $this->rotation_order,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'group' => new GroupResource($this->whenLoaded('group')),
        ];
    }
}
