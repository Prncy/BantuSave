<?php

namespace App\Http\Requests\Loan;

use App\Enums\ContributionMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RepayLoanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'amount'           => ['required', 'numeric', 'gt:0'],
            'installment_number' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'method'           => ['sometimes', 'nullable', Rule::enum(ContributionMethod::class)],
            'reference_number' => ['sometimes', 'nullable', 'string', 'max:255'],
            'notes'            => ['sometimes', 'nullable', 'string', 'max:2000'],
            'received_by_id'   => ['sometimes', 'nullable', 'uuid', 'exists:users,id'],
        ];
    }
}
