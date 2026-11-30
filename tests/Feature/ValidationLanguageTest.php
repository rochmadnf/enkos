<?php

use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\RolesAndPermissionsSeeder;

beforeEach(function () {
    app()->setLocale('id');
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
    $this->actingAs($this->admin);
});

it('uses Indonesian names for required user attributes', function () {
    $this->post(route('users.store'), [])->assertSessionHasErrors([
        'name' => 'Nama wajib diisi.',
        'username' => 'Nama pengguna wajib diisi.',
        'email' => 'Alamat surel wajib diisi.',
        'role_id' => 'Peran wajib diisi.',
        'is_active' => 'Status aktif wajib diisi.',
    ]);
});

it('translates nested permission errors without exposing their technical path', function () {
    $this->post(route('roles.store'), ['name' => 'Pengawas', 'permissions' => ['unknown.permission']])
        ->assertSessionHasErrors(['permissions.0' => 'Hak akses yang dipilih tidak valid.']);
    $this->assertDatabaseMissing('roles', ['name' => 'Pengawas']);
});

it('translates reserved role names and missing permission lists', function () {
    $this->post(route('roles.store'), ['name' => 'Super Admin'])
        ->assertSessionHasErrors([
            'name' => 'Nama peran yang dipilih tidak valid.',
            'permissions' => 'Hak akses harus tersedia.',
        ]);
});

it('translates listing attributes', function () {
    $this->get(route('users.index', ['keyword' => str_repeat('a', 256), 'page' => 0, 'per_page' => 9, 'role_id' => 'invalid', 'status' => 'invalid']))
        ->assertSessionHasErrors([
            'keyword' => 'Pencarian tidak boleh lebih dari 255 karakter.',
            'page' => 'Halaman harus minimal angka 1.',
            'per_page' => 'Jumlah data per halaman yang dipilih tidak valid.',
            'role_id' => 'Peran harus berupa bilangan bulat.',
            'status' => 'Status yang dipilih tidak valid.',
        ]);
});

it('translates password comparisons and preserves failed password fields from persistence', function () {
    $this->put(route('password.update'), [
        'current_password' => 'SamePassword123',
        'password' => 'SamePassword123',
        'password_confirmation' => 'DifferentPassword123',
    ])->assertSessionHasErrors([
        'current_password' => 'Kata sandi saat ini tidak sesuai.',
        'password' => 'Konfirmasi Kata sandi baru tidak cocok.',
    ]);
    $this->put(route('password.update'), [
        'current_password' => 'SamePassword123',
        'password' => 'SamePassword123',
        'password_confirmation' => 'SamePassword123',
    ])->assertSessionHasErrors(['password' => 'Kata sandi baru dan Kata sandi saat ini harus berbeda.']);
    expect($this->admin->fresh()->password)->toBe($this->admin->password);
});

it('keeps the initial-password rejection in Indonesian', function () {
    $this->put(route('password.update'), [
        'current_password' => 'DifferentPassword123',
        'password' => Access::DEFAULT_PASSWORD,
        'password_confirmation' => Access::DEFAULT_PASSWORD,
    ])->assertSessionHasErrors(['password' => 'Kata sandi baru yang dipilih tidak valid.']);
});
