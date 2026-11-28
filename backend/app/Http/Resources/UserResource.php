<?php

namespace App\Http\Resources;

use App\Enums\UserRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var \App\Models\User $this */
        return [
            'id' => $this->id,
            'email' => $this->email,
            'phone_number' => $this->phone_number,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->full_name,
            'national_id' => $this->when($request->user()?->isPlatformAdmin() || $request->user()?->id === $this->id, $this->national_id),
            'date_of_birth' => $this->when($request->user()?->id === $this->id, $this->date_of_birth?->toDateString()),
            'address' => $this->address,
            'city' => $this->city,
            'province' => $this->province,
            'country' => $this->country,
            'avatar_url' => $this->avatar_url,
            'role' => $this->role instanceof UserRole ? $this->role->value : $this->role,
            'role_label' => $this->role instanceof UserRole ? $this->role->label() : $this->role,
            'is_verified' => (bool) $this->is_verified,
            'is_active' => (bool) $this->is_active,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
