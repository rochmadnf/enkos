<?php

namespace App\Http\Controllers;

use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\UpdateCredentialIdentityRequest;
use App\Models\MasterData\User;
use App\Support\Access;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class CredentialController extends Controller
{
    public function edit(): Response
    {
        return inertia('credentials/edit');
    }

    public function updateIdentity(UpdateCredentialIdentityRequest $request): RedirectResponse
    {
        try {
            $usernameChanged = DB::transaction(function () use ($request): bool {
                $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
                $user->fill($request->safe()->only(['username', 'email']));
                $usernameChanged = $user->isDirty('username');
                $user->save();

                if ($usernameChanged) {
                    Access::revokeSessions($user);
                }

                return $usernameChanged;
            });
        } catch (UniqueConstraintViolationException $exception) {
            $errors = [];
            foreach (['username' => 'Nama pengguna', 'email' => 'Alamat surel'] as $field => $label) {
                if (User::query()->where($field, $request->validated($field))->whereKeyNot($request->user()->id)->exists()) {
                    $errors[$field] = "{$label} sudah digunakan.";
                }
            }

            if ($errors !== []) {
                return to_route('credentials.edit')->withErrors($errors);
            }

            report($exception);

            return $this->failed('Identitas akun');
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed('Identitas akun');
        }

        if ($usernameChanged) {
            return $this->logout($request, 'Nama pengguna berhasil diperbarui. Silakan masuk kembali.');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Identitas akun berhasil diperbarui.']);

        return to_route('credentials.edit');
    }

    public function updatePassword(ChangePasswordRequest $request): RedirectResponse
    {
        try {
            DB::transaction(function () use ($request): void {
                $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
                $user->forceFill(['password' => $request->validated('password'), 'must_change_password' => false])->save();
                Access::revokeSessions($user);
            });
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed('Kata sandi');
        }

        return $this->logout($request, 'Kata sandi berhasil diperbarui. Silakan masuk kembali.');
    }

    private function logout(Request $request, string $message): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if (config('inertia.history.encrypt')) {
            inertia()->clearHistory();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return to_route('login.index');
    }

    private function failed(string $subject): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => "{$subject} gagal disimpan. Silakan coba lagi."]);

        return to_route('credentials.edit');
    }
}
