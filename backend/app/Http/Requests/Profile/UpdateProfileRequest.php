<?php

namespace App\Http\Requests\Profile;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'first_name' => ['sometimes', 'string', 'max:100'],
            'last_name'  => ['sometimes', 'string', 'max:100'],
            'phone_number' => ['sometimes', 'string', 'max:30', Rule::unique('users', 'phone_number')->ignore($userId)],
            'address'    => ['sometimes', 'nullable', 'string', 'max:500'],
            'city'       => ['sometimes', 'nullable', 'string', 'max:100'],
            'province'   => ['sometimes', 'nullable', 'string', 'max:100'],
            'avatar_url' => ['sometimes', 'nullable', 'url', 'max:1000'],
            'date_of_birth' => ['sometimes', 'nullable', 'date'],
            'national_id' => ['sometimes', 'nullable', 'string', 'max:50', Rule::unique('users', 'national_id')->ignore($userId)],
        ];
    }
}
