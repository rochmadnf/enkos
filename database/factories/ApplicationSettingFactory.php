<?php

namespace Database\Factories;

use App\Models\ApplicationSetting;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ApplicationSetting> */
class ApplicationSettingFactory extends Factory
{
    public function definition(): array
    {
        return ['id' => 1, 'name' => 'Aplikasi Uji', 'initial_password' => 'InitialPassword123'];
    }
}
