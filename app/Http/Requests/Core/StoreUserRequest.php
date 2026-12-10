<?php

namespace App\Http\Requests\Core;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreUserRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required'],
            'email' => ['required', 'email', 'unique:users'],
            'phone' => ['nullable', 'string', 'max:20'],
            'password' => ['required', 'confirmed'],
            'role' => ['required_without:roles', 'nullable', 'string', 'exists:roles,name'],
            'roles' => ['required_without:role', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,name'],
            'branch' => ['nullable', 'string', 'max:100'],
        ];
    }
}
