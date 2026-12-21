<?php

namespace App\Support;

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class DeleteMasterData
{
    public function employee(User $actor, Employee $employee): void
    {
        DB::transaction(function () use ($actor, $employee): void {
            Access::lockUsers();
            $employee = Employee::whereKey($employee->id)->lockForUpdate()->firstOrFail();
            $user = User::findOrFail($employee->user_id);
            Access::protect($actor, $user);
            if ($actor->is($user)) {
                throw ValidationException::withMessages(['employee' => 'Anda tidak dapat menghapus data Pegawai yang terhubung ke akun sendiri.']);
            }
            Access::protectLast($user);
            if ($employee->is_active) {
                throw ValidationException::withMessages(['employee' => 'Nonaktifkan pegawai terlebih dahulu sebelum menghapusnya.']);
            }
            if ($employee->managedLocation()->exists()) {
                throw ValidationException::withMessages(['employee' => 'Pegawai masih menjadi penanggung jawab Lokasi. Ganti penanggung jawab melalui menu Lokasi terlebih dahulu.']);
            }
            $path = $employee->photo_path;
            $user->update(['is_active' => false]);
            Access::revokeSessions($user);
            $employee->delete();
            $this->removePhotosAfterCommit($path ? [$path] : []);
        });
    }

    public function location(Location $location): void
    {
        DB::transaction(function () use ($location): void {
            Access::lockUsers();
            $location = Location::whereKey($location->id)->lockForUpdate()->firstOrFail();
            if ($location->employees()->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi masih memiliki penempatan pegawai. Pindahkan seluruh penempatan pegawai terlebih dahulu.']);
            }
            $this->deleteGalleryRecord($location);
        });
    }

    public function partner(Partner $partner): void
    {
        DB::transaction(function () use ($partner): void {
            $partner = Partner::whereKey($partner->id)->lockForUpdate()->firstOrFail();
            if ($partner->is_active) {
                throw ValidationException::withMessages(['partner' => 'Nonaktifkan Mitra terlebih dahulu sebelum menghapusnya.']);
            }
            $this->deleteGalleryRecord($partner);
        });
    }

    private function deleteGalleryRecord(Location|Partner $record): void
    {
        $paths = $record->photos()->lockForUpdate()->pluck('path')->all();
        $record->update(['primary_photo_id' => null]);
        $record->photos()->delete();
        $record->delete();
        $this->removePhotosAfterCommit($paths);
    }

    /** @param list<string> $paths */
    private function removePhotosAfterCommit(array $paths): void
    {
        if ($paths !== []) {
            DB::afterCommit(fn () => Storage::disk('local')->delete($paths));
        }
    }
}
