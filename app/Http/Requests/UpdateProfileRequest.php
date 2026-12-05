<?php

namespace App\Http\Requests;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Models\MasterData\Employee;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class UpdateProfileRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->employee()->exists() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $data = [];
        foreach (['phone', 'emergency_phone'] as $field) {
            $value = $this->input($field);
            if (is_string($value)) {
                $value = preg_replace('/[\s()\-]/', '', $value);
                if (str_starts_with($value, '08')) {
                    $value = '+62'.substr($value, 1);
                } elseif (str_starts_with($value, '628')) {
                    $value = '+'.$value;
                }
                $data[$field] = $value;
            }
        }
        if ($this->input('emergency_relationship') != EmergencyRelationshipEnum::Lainnya->value) {
            $data['emergency_relationship_other'] = null;
        }
        $this->merge($data);
    }

    public function rules(): array
    {
        $today = today()->toDateString();
        $startDate = $this->user()->employee->start_date->toDateString();
        $rules = [
            'name' => FluentRule::string('Nama lengkap')->required()->max(255),
            'gender' => FluentRule::string('Jenis kelamin')->required()->in(array_keys(Employee::GENDERS)),
            'religion' => FluentRule::integer('Agama')->required()->enum(ReligionEnum::class),
            'birth_date' => FluentRule::date('Tanggal lahir')->required()->beforeOrEqual(min($today, $startDate),
                message: $startDate < $today ? 'Tanggal lahir tidak boleh setelah tanggal mulai bekerja.' : 'Tanggal lahir tidak boleh di masa depan.'),
            'email' => FluentRule::email('Email pegawai', defaults: false)->nullable()->max(255),
            'phone' => FluentRule::string('Nomor HP/WA')->required()->regex('/^\+628\d{8,11}$/', message: 'Nomor HP/WA harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.'),
            'address' => FluentRule::string('Alamat')->required()->max(2000),
            'emergency_name' => FluentRule::string('Nama kontak darurat')->required()->max(255),
            'emergency_relationship' => FluentRule::integer('Hubungan kontak darurat')->required()->enum(EmergencyRelationshipEnum::class),
            'emergency_relationship_other' => FluentRule::string('Hubungan lainnya')->nullable()->requiredIf('emergency_relationship', EmergencyRelationshipEnum::Lainnya->value)->max(100),
            'emergency_phone' => FluentRule::string('Nomor HP/WA kontak darurat')->required()->regex('/^\+628\d{8,11}$/', message: 'Nomor HP/WA kontak darurat harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.'),
            'emergency_address' => FluentRule::string('Alamat kontak darurat')->required()->max(2000),
            'photo' => FluentRule::image('Foto pegawai')->nullable()->mimes('webp')->max(5120)->width(600)->height(800),
            'photo_removed' => FluentRule::boolean('Hapus foto')->required(),
            'sync_account_email' => FluentRule::boolean('Samakan email akun')->required(),
        ];
        if ($this->boolean('sync_account_email')) {
            $rules['email'] = FluentRule::email('Email pegawai', defaults: false)->required()->max(255)
                ->unique('users', 'email', fn ($rule) => $rule->ignore($this->user()->id));
        }
        foreach (['id' => 'Identitas pegawai', 'uuid' => 'Identitas pegawai', 'user_id' => 'Akun pengguna', 'job_position_id' => 'Jabatan',
            'code' => 'Kode pegawai', 'employment_type' => 'Status kepegawaian', 'is_active' => 'Status pegawai',
            'start_date' => 'Tanggal mulai bekerja', 'end_date' => 'Tanggal berhenti bekerja', 'role_id' => 'Peran',
            'permissions' => 'Hak akses', 'account_email' => 'Email akun', 'account_mode' => 'Pilihan akun',
            'account_role_id' => 'Peran akun', 'account_is_active' => 'Status akun', 'has_left' => 'Pegawai telah berhenti bekerja'] as $field => $label) {
            $rules[$field] = FluentRule::field($label)->missing();
        }

        return $rules;
    }
}
