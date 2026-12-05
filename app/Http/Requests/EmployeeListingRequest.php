<?php

namespace App\Http\Requests;

use App\Models\MasterData\Employee;
use SanderMuller\FluentValidation\FluentRule;

class EmployeeListingRequest extends ListingRequest
{
    public function rules(): array
    {
        return [...parent::rules(),
            'job_position_id' => FluentRule::uuid('Jabatan')->nullable()->exists('job_positions', 'uuid'),
            'employment_type' => FluentRule::string('Status kepegawaian')->nullable()->in(array_keys(Employee::EMPLOYMENT_TYPES)),
        ];
    }
}
