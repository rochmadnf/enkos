import { AppHead as Head } from '@/components/app-head';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { ChangePasswordSchema } from '@/schemas/change-password';
import { router } from '@inertiajs/react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { update } from '@/actions/App/Http/Controllers/PasswordController';
import { logout } from '@/actions/App/Http/Controllers/AuthenticatedUserController';
export default function ChangePassword() {
    const { form, submit, bind } = useValibotForm(ChangePasswordSchema, {
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    return (
        <>
            <Head title="Ganti kata sandi" />
            <form
                noValidate
                aria-busy={form.processing}
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    submit('put', update.url(), { onSuccess: () => form.reset() });
                }}
            >
                <FormField
                    {...bind('current_password')}
                    autoFocus
                    label="Kata sandi saat ini"
                    type="password"
                    autoComplete="current-password"
                    required
                    error={form.errors.current_password}
                />
                <FormField
                    {...bind('password')}
                    label="Kata sandi baru"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    error={form.errors.password}
                />
                <FormField
                    {...bind('password_confirmation')}
                    label="Konfirmasi kata sandi baru"
                    type="password"
                    autoComplete="new-password"
                    required
                    error={form.errors.password_confirmation}
                />
                <Button type="submit" disabled={form.processing}>
                    {form.processing ? 'Menyimpan…' : 'Simpan kata sandi baru'}
                </Button>
            </form>
            <Button variant="ghost" onClick={() => router.post(logout.url())}>
                Keluar
            </Button>
        </>
    );
}
ChangePassword.layout = {
    illustration: 'password' as const,
    title: 'Ganti kata sandi',
    description: 'Ganti kata sandi sebelum menggunakan aplikasi.',
};
