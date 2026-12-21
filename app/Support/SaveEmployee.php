<?php

namespace App\Support;

use App\Http\Requests\SaveEmployeeRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Location;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SaveEmployee
{
    public function handle(SaveEmployeeRequest $request, ?Employee $employee = null): Employee
    {
        $newPhoto = null;
        $oldPhoto = $employee?->photo_path;
        try {
            $saved = DB::transaction(function () use ($request, $employee, &$newPhoto, &$oldPhoto): Employee {
                Access::lockUsers();
                $employee = $employee ? Employee::whereKey($employee->id)->lockForUpdate()->firstOrFail() : null;
                $oldPhoto = $employee?->photo_path;
                $data = $request->validated();
                $position = JobPosition::query()->lockForUpdate()->where('uuid', $data['job_position_id'])->firstOrFail();
                if (! $position->is_active && $employee?->job_position_id !== $position->id) {
                    throw ValidationException::withMessages(['job_position_id' => 'Jabatan ini tidak aktif. Pilih jabatan lain.']);
                }
                if ($position->only_one && $data['is_active'] && Employee::where('job_position_id', $position->id)->where('is_active', true)->when($employee, fn ($q) => $q->whereKeyNot($employee->id))->exists()) {
                    throw ValidationException::withMessages(['job_position_id' => 'Jabatan ini sudah digunakan oleh satu pegawai aktif.']);
                }
                if ($data['account_mode'] === 'new') {
                    foreach (['account_username' => 'username', 'account_email' => 'email'] as $field => $column) {
                        if (User::where($column, $data[$field])->exists()) {
                            throw ValidationException::withMessages([$field => 'Nama pengguna atau email akun sudah digunakan.']);
                        }
                    }
                    $role = Role::where('uuid', $data['account_role_id'])->where('guard_name', 'web')->firstOrFail();
                    Access::protect($request->user(), role: $role->name);
                    $user = User::create(['name' => $data['name'], 'username' => $data['account_username'], 'email' => $data['account_email'],
                        'is_active' => $data['account_is_active'], 'password' => Access::initialPassword(), 'must_change_password' => true]);
                    $user->syncRoles([$role]);
                } else {
                    $user = User::where('uuid', $data['user_id'])->firstOrFail();
                    Access::protect($request->user(), $user);
                    if (Employee::where('user_id', $user->id)->when($employee, fn ($q) => $q->whereKeyNot($employee->id))->exists()) {
                        throw ValidationException::withMessages(['user_id' => 'Akun ini sudah terhubung ke pegawai lain.']);
                    }
                }
                if ($employee && $employee->user_id !== $user->id) {
                    if (! $data['confirm_account_change']) {
                        throw ValidationException::withMessages(['confirm_account_change' => 'Konfirmasikan penggantian akun terlebih dahulu.']);
                    }
                    $this->deactivate($request->user(), User::findOrFail($employee->user_id));
                }
                if (! $data['is_active']) {
                    $managed = $employee ? Location::where('manager_id', $employee->id)->lockForUpdate()->first() : null;
                    if ($managed) {
                        abort_unless($request->user()->can('locations.update'), 403);
                        $replacement = Employee::where('uuid', $data['replacement_manager_id'] ?? '')->lockForUpdate()->first();
                        if (! $replacement || ! $replacement->is_active || $replacement->id === $employee->id || Location::where('manager_id', $replacement->id)->exists()) {
                            throw ValidationException::withMessages(['replacement_manager_id' => 'Pilih pegawai aktif yang belum menjadi penanggung jawab lokasi lain.']);
                        }
                        $managed->update(['manager_id' => $replacement->id]);
                    }

                    if (($user->is_active || $data['has_left']) && ! $data['confirm_deactivation']) {
                        throw ValidationException::withMessages(['confirm_deactivation' => 'Konfirmasikan penonaktifan pegawai dan akun terlebih dahulu.']);
                    }
                    $this->deactivate($request->user(), $user);
                }
                $attributes = Arr::only($data, ['name', 'gender', 'religion', 'birth_date', 'email', 'phone', 'address', 'emergency_name',
                    'emergency_relationship', 'emergency_relationship_other', 'emergency_phone', 'emergency_address', 'job_position_id',
                    'employment_type', 'is_active', 'start_date', 'end_date']);
                $attributes['location_id'] = empty($data['location_id']) ? null : Location::where('uuid', $data['location_id'])->firstOrFail()->id;
                $attributes['user_id'] = $user->id;
                $attributes['job_position_id'] = $position->id;
                if ($data['copy_account_email']) {
                    $attributes['email'] = $user->email;
                }
                if (! $employee) {
                    DB::table('employee_code_counters')->where('id', 1)->lockForUpdate()->first();
                    DB::table('employee_code_counters')->where('id', 1)->increment('last_number');
                    $number = DB::table('employee_code_counters')->where('id', 1)->value('last_number');
                    $attributes['code'] = 'STPP-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT);
                }
                if ($request->hasFile('photo')) {
                    $newPhoto = $request->file('photo')->store('employees', 'local');
                    if (! $newPhoto) {
                        throw ValidationException::withMessages(['photo' => 'Foto pegawai gagal disimpan. Silakan coba lagi.']);
                    }
                    $attributes['photo_path'] = $newPhoto;
                } elseif ($data['photo_removed']) {
                    $attributes['photo_path'] = null;
                }
                $employee ??= new Employee;
                $employee->fill($attributes)->save();

                return $employee;
            });
        } catch (Throwable $exception) {
            if ($newPhoto) {
                Storage::disk('local')->delete($newPhoto);
            }
            throw $exception;
        }
        if ($oldPhoto && $oldPhoto !== $saved->photo_path) {
            Storage::disk('local')->delete($oldPhoto);
        }

        return $saved;
    }

    private function deactivate(User $actor, User $user): void
    {
        Access::protect($actor, $user);
        if ($user->is_active) {
            Access::protectLast($user);
        }
        abort_if($actor->is($user), 403);
        $user->update(['is_active' => false]);
        Access::revokeSessions($user);
    }
}
