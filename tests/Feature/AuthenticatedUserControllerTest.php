<?php

use App\Models\MasterData\User;
use Illuminate\Support\Facades\Auth;
use Inertia\Testing\AssertableInertia as Assert;

describe('login page', function () {
    it('renders the login page for guests', function () {
        $this->get(route('login.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('auth/login')
                ->where('auth.user', null)
            );
    });

    it('redirects authenticated users to the dashboard', function (string $method) {
        $user = User::factory()->create();

        $this->actingAs($user)->{$method}(route('login.index'))
            ->assertRedirectToRoute('dashboard');

        $this->assertAuthenticatedAs($user);
    })->with(['view login' => 'get', 'submit login' => 'post']);
});

describe('login', function () {
    it('authenticates valid credentials and regenerates the session', function () {
        $user = User::factory()->create();
        $this->withSession(['cart' => 'retained']);
        $sessionId = session()->getId();

        $this->post(route('login.post'), [
            'username' => $user->username,
            'password' => 'password',
        ])
            ->assertRedirectToRoute('dashboard')
            ->assertSessionHasNoErrors()
            ->assertSessionHas('cart', 'retained');

        $this->assertAuthenticatedAs($user);
        expect(session()->getId())->not->toBe($sessionId);
    });

    it('redirects to the intended destination after login', function () {
        $user = User::factory()->create();
        $destination = route('dashboard', ['tab' => 'profile']);

        $this->withSession(['url.intended' => $destination])
            ->post(route('login.post'), [
                'username' => $user->username,
                'password' => 'password',
            ])
            ->assertRedirect($destination)
            ->assertSessionMissing('url.intended');

        $this->assertAuthenticatedAs($user);
    });

    it('rejects incorrect credentials without authenticating the user', function (bool $knownUsername) {
        $user = User::factory()->create();

        $this->from(route('login.index'))->post(route('login.post'), [
            'username' => $knownUsername ? $user->username : 'unknown-user',
            'password' => 'incorrect-password',
        ])
            ->assertRedirectToRoute('login.index')
            ->assertSessionHasErrors(['username' => trans('auth.failed')])
            ->assertSessionMissing('_old_input.password');

        $this->assertGuest();
        $this->assertDatabaseCount('users', 1);
        expect($user->fresh()->remember_token)->toBeNull();
    })->with(['wrong password' => true, 'unknown username' => false]);

    it('persists a remember token and issues a remember cookie when requested', function () {
        $user = User::factory()->create();

        $response = $this->post(route('login.post'), [
            'username' => $user->username,
            'password' => 'password',
            'remember_me' => true,
        ]);

        $response->assertRedirectToRoute('dashboard')
            ->assertCookie(Auth::guard('web')->getRecallerName());
        $this->assertAuthenticatedAs($user);
        expect($user->fresh()->remember_token)->toBeString()->not->toBeEmpty();
    });

    it('logs in without a remember cookie when remember me is not enabled', function (array $rememberInput) {
        $user = User::factory()->create();

        $this->post(route('login.post'), [
            'username' => $user->username,
            'password' => 'password',
            ...$rememberInput,
        ])
            ->assertRedirectToRoute('dashboard')
            ->assertCookieMissing(Auth::guard('web')->getRecallerName());

        $this->assertAuthenticatedAs($user);
        expect($user->fresh()->remember_token)->toBeNull();
    })->with([
        'omitted' => [[]],
        'false' => [['remember_me' => false]],
        'null' => [['remember_me' => null]],
    ]);

    it('ignores unexpected login fields without changing the user', function () {
        $user = User::factory()->create();

        $this->post(route('login.post'), [
            'username' => $user->username,
            'password' => 'password',
            'name' => 'Injected name',
            'email' => 'attacker@example.com',
        ])->assertRedirectToRoute('dashboard');

        $this->assertAuthenticatedAs($user);
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'password' => $user->password,
        ]);
    });
});

describe('logout', function () {
    it('logs out and invalidates the session', function (bool $encryptHistory) {
        config(['inertia.history.encrypt' => $encryptHistory]);
        $user = User::factory()->create();
        $this->actingAs($user)->withSession([
            'private-data' => 'secret',
            '_token' => 'old-csrf-token',
        ]);
        $sessionId = session()->getId();

        $response = $this->post(route('logout'));

        $response->assertRedirectToRoute('login.index')
            ->assertSessionMissing('private-data');
        $this->assertGuest();
        expect(session()->getId())->not->toBe($sessionId);
        expect(session()->token())->toBeString()->not->toBe('old-csrf-token');

        if ($encryptHistory) {
            $response->assertSessionHas('inertia.clear_history', true);
        } else {
            $response->assertSessionMissing('inertia.clear_history');
        }
    })->with(['plain history' => false, 'encrypted history' => true]);

    it('redirects guests attempting to log out to login', function () {
        $this->post(route('logout'))->assertRedirectToRoute('login.index');

        $this->assertGuest();
    });
});
