<?php

namespace App\Http\Requests\Contribution;

use App\Enums\ContributionMethod;
use App\Enums\ContributionStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreContributionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $group = \App\Models\Group::find($this->input('group_id'));

        return $group !== null && $this->user()?->can('recordContribution', $group) === true;
    }

    public function rules(): array
    {
        return [
            'group_member_id'  => ['required', 'uuid', 'exists:group_members,id'],
            'savings_cycle_id' => ['sometimes', 'nullable', 'uuid', 'exists:savings_cycles,id'],
            'group_id'         => ['required', 'uuid', 'exists:groups,id'],
            'contribution_number' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'period_start_date' => ['sometimes', 'nullable', 'date'],
            'period_end_date'   => ['sometimes', 'nullable', 'date', 'after:period_start_date'],
            'due_date'         => ['sometimes', 'nullable', 'date'],
            'expected_amount'  => ['sometimes', 'numeric', 'min:0'],
            'actual_amount'    => ['required', 'numeric', 'min:0.01'],
            'status'           => ['sometimes', Rule::enum(ContributionStatus::class)],
            'method'           => ['sometimes', 'nullable', Rule::enum(ContributionMethod::class)],
            'reference_number' => ['sometimes', 'nullable', 'string', 'max:255'],
            'notes'            => ['sometimes', 'nullable', 'string', 'max:2000'],
        ];
    }
}
