<?php

namespace App\Support;

use App\Http\Requests\UpdateProfileRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SaveProfile
{
    public function handle(UpdateProfileRequest $request): Employee
    {
        $newPhoto = null;
        $oldPhoto = null;
        try {
            $employee = DB::transaction(function () use ($request, &$newPhoto, &$oldPhoto): Employee {
                Access::lockUsers();
                $user = User::whereKey($request->user()->id)->firstOrFail();
                $employee = $user->employee()->lockForUpdate()->first();
                abort_unless($employee, 403);
                $oldPhoto = $employee->photo_path;
                $data = $request->validated();
                if ($data['sync_account_email']) {
                    if (User::where('email', $data['email'])->whereKeyNot($user->id)->exists()) {
                        throw ValidationException::withMessages(['email' => 'Email akun sudah digunakan.']);
                    }
                    $user->update(['email' => $data['email']]);
                }
                $attributes = $request->safe()->only(['name', 'gender', 'religion', 'birth_date', 'email', 'phone', 'address',
                    'emergency_name', 'emergency_relationship', 'emergency_relationship_other', 'emergency_phone', 'emergency_address']);
                if ($request->hasFile('photo')) {
                    $newPhoto = $request->file('photo')->store('employees', 'local');
                    if (! $newPhoto) {
                        throw ValidationException::withMessages(['photo' => 'Foto pegawai gagal disimpan. Silakan coba lagi.']);
                    }
                    $attributes['photo_path'] = $newPhoto;
                } elseif ($data['photo_removed']) {
                    $attributes['photo_path'] = null;
                }
                $employee->update($attributes);

                return $employee;
            });
        } catch (Throwable $exception) {
            if ($newPhoto) {
                Storage::disk('local')->delete($newPhoto);
            }
            throw $exception;
        }
        if ($oldPhoto && $oldPhoto !== $employee->photo_path) {
            Storage::disk('local')->delete($oldPhoto);
        }

        return $employee;
    }
}
