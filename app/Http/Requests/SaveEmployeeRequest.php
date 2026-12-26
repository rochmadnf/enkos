<?php

namespace App\Http\Requests;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Models\MasterData\Employee;
use App\Support\UploadPolicies;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveEmployeeRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->route('employee') ? 'employees.update' : 'employees.create')
            && ($this->input('account_mode') !== 'new' || $this->user()->can('users.create'));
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
        if ($this->boolean('has_left')) {
            $data['is_active'] = false;
        }
        if ($this->input('emergency_relationship') != EmergencyRelationshipEnum::Lainnya->value) {
            $data['emergency_relationship_other'] = null;
        }
        if (! $this->boolean('has_left')) {
            $data['end_date'] = null;
        }
        $this->merge($data);
    }

    public function rules(): array
    {
        $new = $this->input('account_mode') === 'new';

        return [
            'location_id' => FluentRule::uuid('Lokasi penempatan')->nullable()->exists('locations', 'uuid'),
            'replacement_manager_id' => FluentRule::uuid('Penanggung jawab pengganti')->nullable()->exists('employees', 'uuid'),
            'name' => FluentRule::string('Nama lengkap')->required()->max(255),
            'gender' => FluentRule::string('Jenis kelamin')->required()->in(array_keys(Employee::GENDERS)),
            'religion' => FluentRule::integer('Agama')->required()->enum(ReligionEnum::class),
            'birth_date' => FluentRule::date('Tanggal lahir')->required()->beforeOrEqual('today', message: 'Tanggal lahir tidak boleh di masa depan.'),
            'email' => FluentRule::email('Email pegawai', defaults: false)->nullable()->max(255),
            'phone' => FluentRule::string('Nomor HP/WA')->required()->regex('/^\+628\d{8,11}$/', message: 'Nomor HP/WA harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.'),
            'address' => FluentRule::string('Alamat')->required()->max(2000),
            'emergency_name' => FluentRule::string('Nama kontak darurat')->required()->max(255),
            'emergency_relationship' => FluentRule::integer('Hubungan kontak darurat')->required()->enum(EmergencyRelationshipEnum::class),
            'emergency_relationship_other' => FluentRule::string('Hubungan lainnya')->nullable()->requiredIf('emergency_relationship', EmergencyRelationshipEnum::Lainnya->value)->max(100),
            'emergency_phone' => FluentRule::string('Nomor HP/WA kontak darurat')->required()->regex('/^\+628\d{8,11}$/', message: 'Nomor HP/WA kontak darurat harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.'),
            'emergency_address' => FluentRule::string('Alamat kontak darurat')->required()->max(2000),
            'job_position_id' => FluentRule::uuid('Jabatan')->required()->exists('job_positions', 'uuid'),
            'employment_type' => FluentRule::string('Status kepegawaian')->required()->in(array_keys(Employee::EMPLOYMENT_TYPES)),
            'is_active' => FluentRule::boolean('Status pegawai')->required(),
            'start_date' => FluentRule::date('Tanggal mulai bekerja')->required()->afterOrEqual('birth_date', message: 'Tanggal mulai bekerja tidak boleh sebelum tanggal lahir.'),
            'has_left' => FluentRule::boolean('Pegawai telah berhenti bekerja')->required(),
            'end_date' => FluentRule::date('Tanggal berhenti bekerja')->nullable()->requiredIf(fn () => $this->boolean('has_left'))->afterOrEqual('start_date', message: 'Tanggal berhenti bekerja tidak boleh sebelum tanggal mulai bekerja.'),
            'account_mode' => FluentRule::string('Pilihan akun')->required()->in(['existing', 'new']),
            'user_id' => FluentRule::uuid('Akun pengguna')->excludeIf($new)->required()->exists('users', 'uuid'),
            'account_username' => FluentRule::string('Nama pengguna')->excludeIf(! $new)->required()->min(6)->max(255)->regex('/^[a-zA-Z_][a-zA-Z0-9_]*$/')->unique('users', 'username'),
            'account_email' => FluentRule::email('Email akun', defaults: false)->excludeIf(! $new)->required()->max(255)->unique('users', 'email'),
            'account_role_id' => FluentRule::uuid('Peran akun')->excludeIf(! $new)->required()->exists('roles', 'uuid', fn ($rule) => $rule->where('guard_name', 'web')),
            'account_is_active' => FluentRule::boolean('Status akun')->excludeIf(! $new)->required(),
            'copy_account_email' => FluentRule::boolean('Salin email akun')->required(),
            'confirm_deactivation' => FluentRule::boolean('Konfirmasi penonaktifan')->required(),
            'confirm_account_change' => FluentRule::boolean('Konfirmasi penggantian akun')->required(),
            'photo' => UploadPolicies::fileRule('employee', 'Foto pegawai')->nullable(),
            'photo_removed' => FluentRule::boolean('Hapus foto')->required(),
        ];
    }
}
