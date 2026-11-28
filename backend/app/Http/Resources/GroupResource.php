<?php

namespace App\Http\Resources;

use App\Enums\GroupStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GroupResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\Group $this */
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'group_code' => $this->group_code,
            'member_count' => (int) ($this->members_count ?? $this->member_count),
            'max_members' => $this->max_members,
            'status' => $this->status instanceof GroupStatus ? $this->status->value : $this->status,
            'status_label' => $this->status instanceof GroupStatus ? $this->status->label() : $this->status,
            'location' => $this->location,
            'province' => $this->province,
            'meeting_day' => $this->meeting_day,
            'meeting_time' => $this->meeting_time,
            'meeting_location' => $this->meeting_location,
            'contribution_amount' => $this->contribution_amount !== null ? (string) $this->contribution_amount : null,
            'contribution_frequency' => $this->contribution_frequency,
            'savings_goal_amount' => $this->savings_goal_amount !== null ? (string) $this->savings_goal_amount : null,
            'treasury' => [
                'current_savings' => (string) $this->current_savings,
                'total_loans_outstanding' => (string) $this->total_loans_outstanding,
                'cash_on_hand' => (string) $this->cash_on_hand,
                'currency' => 'ZMW',
                'symbol' => 'K',
            ],
            'created_by' => new UserResource($this->whenLoaded('createdBy')),
            'approved_at' => $this->approved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'members' => GroupMemberResource::collection($this->whenLoaded('members')),
            'savings_cycles' => SavingsCycleResource::collection($this->whenLoaded('savingsCycles')),
            'rules' => GroupRuleResource::collection($this->whenLoaded('rules')),
            'my_membership' => new GroupMemberResource($this->whenLoaded('myMembership')),
            'active_cycle' => new SavingsCycleResource($this->whenLoaded('activeCycle')),
        ];
    }
}
