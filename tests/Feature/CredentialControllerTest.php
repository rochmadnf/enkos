<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\User;
use App\Support\Access;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

it('requires authentication on every credential endpoint', function (string $method, string $name) {
    $this->{$method}(route($name))->assertRedirectToRoute('login.index');
})->with([
    ['get', 'credentials.edit'],
    ['patch', 'credentials.identity.update'],
    ['put', 'credentials.password.update'],
]);

it('lets an active account without management permissions open its credentials without exposing secrets', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('credentials.edit'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('credentials/edit')
        ->where('auth.user.username', $user->username)
        ->where('auth.user.email', $user->email)
        ->missing('auth.user.password')
        ->missing('auth.user.remember_token'));
});

it('blocks inactive accounts and preserves the mandatory password change flow', function (bool $active, bool $mustChange, string $destination) {
    $user = User::factory()->create(['is_active' => $active, 'must_change_password' => $mustChange]);

    $this->actingAs($user)->get(route('credentials.edit'))->assertRedirectToRoute($destination);
    $this->patch(route('credentials.identity.update'), ['username' => 'blocked_name', 'email' => 'blocked@example.test'])
        ->assertRedirectToRoute($destination);
    $this->put(route('credentials.password.update'), ['password' => 'blocked'])->assertRedirectToRoute($destination);
    expect($user->fresh()->username)->toBe($user->username);
})->with([
    [false, false, 'login.index'],
    [true, true, 'password.change'],
]);

it('updates only its own account email while preserving sessions and employee data', function () {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    $other = User::factory()->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'email' => 'pegawai@example.test']);
    DB::table('sessions')->insert(['id' => 'existing-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->timestamp]);
    $password = $user->password;

    $this->actingAs($user)->patch(route('credentials.identity.update'), [
        'username' => $user->username,
        'email' => 'baru@example.test',
        'id' => $other->id,
        'name' => 'Tidak boleh berubah',
        'password' => 'DoNotChange123',
        'is_active' => false,
        'must_change_password' => true,
        'role_id' => 'ignored',
    ])->assertRedirectToRoute('credentials.edit')->assertValid()->assertInertiaFlash('toast.type', 'success');

    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->only(['name', 'email', 'password', 'is_active', 'must_change_password', 'remember_token']))->toBe([
        'name' => $user->name,
        'email' => 'baru@example.test',
        'password' => $password,
        'is_active' => true,
        'must_change_password' => false,
        'remember_token' => 'old-token',
    ]);
    expect($other->fresh()->email)->toBe($other->email);
    expect($employee->fresh()->email)->toBe('pegawai@example.test');
    $this->assertDatabaseHas('sessions', ['id' => 'existing-session']);
});

it('allows unchanged identity without logging out or revoking sessions', function () {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    DB::table('sessions')->insert(['id' => 'existing-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->timestamp]);

    $this->actingAs($user)->patch(route('credentials.identity.update'), $user->only(['username', 'email']))
        ->assertRedirectToRoute('credentials.edit')->assertValid();

    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->remember_token)->toBe('old-token');
    $this->assertDatabaseHas('sessions', ['id' => 'existing-session']);
});

it('revokes all of its sessions and remember token after changing username and permits login with the new username', function () {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    $other = User::factory()->create();
    foreach (['first-session' => $user, 'second-session' => $user, 'other-session' => $other] as $id => $owner) {
        DB::table('sessions')->insert(['id' => $id, 'user_id' => $owner->id, 'payload' => '', 'last_activity' => now()->timestamp]);
    }

    $this->actingAs($user)->patch(route('credentials.identity.update'), ['username' => 'nama_baru', 'email' => 'baru@example.test'])
        ->assertRedirectToRoute('login.index')->assertValid()->assertInertiaFlash('toast.message', 'Nama pengguna berhasil diperbarui. Silakan masuk kembali.');

    $this->assertGuest();
    expect($user->fresh()->username)->toBe('nama_baru');
    expect($user->fresh()->email)->toBe('baru@example.test');
    expect($user->fresh()->remember_token)->not->toBe('old-token');
    $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
    $this->assertDatabaseHas('sessions', ['id' => 'other-session']);
    $this->post(route('login.post'), ['username' => 'nama_baru', 'password' => 'password'])->assertValid();
    $this->assertAuthenticatedAs($user);
});

it('rejects duplicate account identity without changing data or sessions', function (string $field) {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    $other = User::factory()->create();

    $this->actingAs($user)->patch(route('credentials.identity.update'), [...$user->only(['username', 'email']), $field => $other->{$field}])
        ->assertInvalid($field);

    expect($user->fresh()->only(['username', 'email', 'remember_token']))->toBe($user->only(['username', 'email', 'remember_token']));
    $this->assertAuthenticatedAs($user);
})->with(['username', 'email']);

it('validates identity with Indonesian attribute names', function (string $field, mixed $value, string $label) {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->patch(route('credentials.identity.update'), [...$user->only(['username', 'email']), $field => $value]);
    $response->assertInvalid($field);
    expect(session('errors')->first($field))->toContain($label);
    expect($user->fresh()->only(['username', 'email']))->toBe($user->only(['username', 'email']));
})->with([
    ['username', '', 'Nama pengguna'],
    ['username', 'short', 'Nama pengguna'],
    ['username', '1invalid', 'Nama pengguna'],
    ['username', 'invalid-name', 'Nama pengguna'],
    ['username', str_repeat('a', 256), 'Nama pengguna'],
    ['email', '', 'Alamat surel'],
    ['email', 'invalid', 'Alamat surel'],
    ['email', str_repeat('a', 245).'@example.test', 'Alamat surel'],
]);

it('changes its own password, revokes sessions and allows login only with the new password', function () {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    $other = User::factory()->create();
    DB::table('sessions')->insert(['id' => 'existing-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->timestamp]);

    $this->actingAs($user)->put(route('credentials.password.update'), [
        'current_password' => 'password',
        'password' => 'NewPassword123',
        'password_confirmation' => 'NewPassword123',
        'id' => $other->id,
    ])->assertRedirectToRoute('login.index')->assertValid()->assertInertiaFlash('toast.message', 'Kata sandi berhasil diperbarui. Silakan masuk kembali.');

    $this->assertGuest();
    expect(Hash::check('NewPassword123', $user->fresh()->password))->toBeTrue();
    expect($user->fresh()->must_change_password)->toBeFalse();
    expect($user->fresh()->remember_token)->not->toBe('old-token');
    expect(Hash::check('password', $other->fresh()->password))->toBeTrue();
    $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
    $this->post(route('login.post'), ['username' => $user->username, 'password' => 'password'])->assertInvalid('username');
    $this->post(route('login.post'), ['username' => $user->username, 'password' => 'NewPassword123'])->assertValid();
    $this->assertAuthenticatedAs($user);
});

it('rejects invalid password changes without modifying the password or remember token', function (array $changes, string $field) {
    $user = User::factory()->create(['remember_token' => 'old-token']);

    $this->actingAs($user)->put(route('credentials.password.update'), [
        ...['current_password' => 'password', 'password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'],
        ...$changes,
    ])->assertInvalid($field);

    expect($user->fresh()->password)->toBe($user->password);
    expect($user->fresh()->remember_token)->toBe('old-token');
    $this->assertAuthenticatedAs($user);
})->with([
    [['current_password' => ''], 'current_password'],
    [['current_password' => 'wrong'], 'current_password'],
    [['password' => ''], 'password'],
    [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
    [['password_confirmation' => 'mismatch'], 'password'],
    [['password' => 'password', 'password_confirmation' => 'password'], 'password'],
    [['password' => Access::DEFAULT_PASSWORD, 'password_confirmation' => Access::DEFAULT_PASSWORD], 'password'],
]);

it('throttles repeated password submissions', function () {
    $user = User::factory()->create();
    $this->actingAs($user);
    for ($attempt = 0; $attempt < 6; $attempt++) {
        $this->put(route('credentials.password.update'), [])->assertInvalid('current_password');
    }
    $this->put(route('credentials.password.update'), [])->assertTooManyRequests();
});

it('rolls back failed credential saves and lets the user retry without ending the session', function (string $method, string $route, array $changes) {
    $user = User::factory()->create(['remember_token' => 'old-token']);
    $payload = [...$user->only(['username', 'email']), ...$changes];
    Exceptions::fake();
    Event::listen('eloquent.updated: '.User::class, function (User $updated) use ($user): void {
        if ($updated->is($user)) {
            throw new RuntimeException('Simulated persistence failure.');
        }
    });

    $this->actingAs($user)->{$method}(route($route), $payload)
        ->assertRedirectToRoute('credentials.edit')->assertInertiaFlash('toast.type', 'error');

    expect($user->fresh()->only(['username', 'email', 'password', 'remember_token']))->toBe($user->only(['username', 'email', 'password', 'remember_token']));
    $this->assertAuthenticatedAs($user);
    Exceptions::assertReported(RuntimeException::class);
    $this->get(route('credentials.edit'))->assertOk();
})->with([
    ['patch', 'credentials.identity.update', ['username' => 'nama_baru']],
    ['put', 'credentials.password.update', ['current_password' => 'password', 'password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123']],
]);
