<?php

it('requires a username and password', function () {
    $this->from(route('login.index'))->post(route('login.post'), [])
        ->assertRedirectToRoute('login.index')
        ->assertSessionHasErrors([
            'username' => 'The Nama Pengguna field is required.',
            'password' => 'The Katasandi field is required.',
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
    'username must be a string' => [['username' => ['invalid']], 'username', 'The Nama Pengguna field must be a string.'],
    'username minimum length' => [['username' => 'short'], 'username', 'The Nama Pengguna field must be at least 6 characters.'],
    'password must be a string' => [['password' => ['invalid']], 'password', 'The Katasandi field must be a string.'],
    'password minimum length' => [['password' => 'short12'], 'password', 'The Katasandi field must be at least 8 characters.'],
    'remember me must be boolean' => [['remember_me' => 'invalid'], 'remember_me', 'The Ingat Saya field must be true or false.'],
]);
