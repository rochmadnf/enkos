<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveDriverDestinationRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('deliveries.tasks') ?? false;
    }

    public function rules(): array
    {
        $rules = [
            'revision' => FluentRule::integer('Versi tugas')->required()->min(1),
            'stop_revision' => FluentRule::integer('Versi tujuan')->required()->min(1),
            'stops' => FluentRule::array(label: 'Tujuan')->required()->list()->min(1)->max(1),
        ];
        foreach ((new SaveDeliveryRequest)->rules() as $key => $rule) {
            if (str_starts_with($key, 'stops.')) {
                $rules[$key] = $rule;
            }
        }

        return $rules;
    }
}
