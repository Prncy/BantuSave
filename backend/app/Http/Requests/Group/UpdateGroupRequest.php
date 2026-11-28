<?php

namespace App\Http\Requests\Group;

use App\Enums\Frequency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'max_members' => ['sometimes', 'nullable', 'integer', 'min:3', 'max:500'],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'province' => ['sometimes', 'nullable', 'string', 'max:100'],
            'meeting_day' => ['sometimes', 'nullable', 'string', 'max:50'],
            'meeting_time' => ['sometimes', 'nullable', 'string', 'max:20'],
            'meeting_location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contribution_amount' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'contribution_frequency' => ['sometimes', 'nullable', Rule::enum(Frequency::class)],
            'savings_goal_amount' => ['sometimes', 'nullable', 'numeric', 'min:0'],
        ];
    }
}
