<?php

namespace App\Http\Requests\Group;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGroupMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id'        => ['required', 'uuid', 'exists:users,id'],
            'role_in_group'  => ['sometimes', 'string', 'in:MEMBER'],
            'membership_fee' => ['sometimes', 'numeric', 'min:0'],
        ];
    }
}
