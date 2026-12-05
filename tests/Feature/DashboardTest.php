<?php

use App\Models\MasterData\User;
use Inertia\Testing\AssertableInertia as Assert;

it('redirects guests from the dashboard to login', function () {
    $this->get(route('dashboard'))->assertRedirectToRoute('login.index');

    $this->assertGuest();
});

it('renders the dashboard with the authenticated user without exposing credentials', function () {
    $user = User::factory()->create(['remember_token' => 'private-token']);

    $this->actingAs($user)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('auth.user.id', $user->uuid)
            ->where('auth.user.name', $user->name)
            ->where('auth.user.username', $user->username)
            ->missing('auth.user.password')
            ->missing('auth.user.remember_token')
        );
});
