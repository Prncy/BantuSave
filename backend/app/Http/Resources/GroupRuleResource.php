<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GroupRuleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\GroupRule $this */
        return [
            'id' => $this->id,
            'group_id' => $this->group_id,
            'rule_type' => $this->rule_type,
            'rule_key' => $this->rule_key,
            'rule_value' => $this->rule_value,
            'description' => $this->description,
            'effective_from' => $this->effective_from?->toIso8601String(),
            'effective_to' => $this->effective_to?->toIso8601String(),
            'is_active' => (bool) $this->is_active,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
