<?php

beforeEach(fn () => app()->setLocale('id'));

it('requires a username and password', function () {
    $this->from(route('login.index'))->post(route('login.post'), [])
        ->assertRedirectToRoute('login.index')
        ->assertSessionHasErrors([
            'username' => 'Nama pengguna wajib diisi.',
            'password' => 'Kata sandi wajib diisi.',
        ]);

    $this->assertGuest();
});

it('rejects invalid login fields with the validation message', function (array $input, string $field, string $message) {
    $this->from(route('login.index'))->post(route('login.post'), [
        'username' => 'valid-user',
        'password' => 'password',
        ...$input,
    ])
        ->assertRedirectToRoute('login.index')
        ->assertSessionHasErrors([$field => $message])
        ->assertSessionMissing('_old_input.password');

    $this->assertGuest();
})->with([
    'username must be a string' => [['username' => ['invalid']], 'username', 'Nama pengguna harus berupa teks.'],
    'username minimum length' => [['username' => 'short'], 'username', 'Nama pengguna harus memiliki minimal 6 karakter.'],
    'password must be a string' => [['password' => ['invalid']], 'password', 'Kata sandi harus berupa teks.'],
    'password minimum length' => [['password' => 'short12'], 'password', 'Kata sandi harus memiliki minimal 8 karakter.'],
    'remember me must be boolean' => [['remember_me' => 'invalid'], 'remember_me', 'Ingat saya harus memiliki nilai benar atau salah.'],
]);
