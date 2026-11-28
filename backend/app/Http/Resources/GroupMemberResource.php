<?php

namespace App\Http\Resources;

use App\Enums\GroupMemberStatus;
use App\Enums\UserRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GroupMemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\GroupMember $this */
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'group_id' => $this->group_id,
            'role_in_group' => $this->role_in_group instanceof UserRole ? $this->role_in_group->value : $this->role_in_group,
            'status' => $this->status instanceof GroupMemberStatus ? $this->status->value : $this->status,
            'join_date' => $this->join_date?->toDateString(),
            'shares_owned' => (int) $this->shares_owned,
            'total_contributed' => (string) $this->total_contributed,
            'total_withdrawn' => (string) $this->total_withdrawn,
            'approved_at' => $this->approved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'user' => new UserResource($this->whenLoaded('user')),
        ];
    }
}
