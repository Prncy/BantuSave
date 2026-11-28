<?php

namespace App\Http\Requests\Loan;

use App\Enums\Frequency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreLoanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'group_id'         => ['required', 'uuid', 'exists:groups,id'],
            'group_member_id'  => ['sometimes', 'nullable', 'uuid', 'exists:group_members,id'],
            'cycle_id'         => ['sometimes', 'nullable', 'uuid', 'exists:savings_cycles,id'],
            'principal_amount' => ['required', 'numeric', 'gt:0'],
            'interest_rate'    => ['sometimes', 'nullable', 'numeric', 'gte:0', 'lte:100'],
            'loan_term_months' => ['required', 'integer', 'min:1', 'max:60'],
            'purpose'          => ['sometimes', 'nullable', 'string', 'max:2000'],
            'security_provided' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'repayment_frequency' => ['sometimes', Rule::enum(Frequency::class)],
        ];
    }
}
