import { AppHead as Head } from '@/components/app-head';
import { RequiredMark } from '@/components/required-mark';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useValibotForm } from '@/hooks/use-valibot-form';
import login from '@/routes/login';
import { LoginSchema } from '@/schemas/login';
import { SubmitEventHandler } from 'react';

export default function Login() {
    const { form, submit, bind } = useValibotForm(LoginSchema, {
        username: '',
        password: '',
        remember_me: false,
    });

    const handleLogin: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();

        submit('post', login.post().url);
    };

    return (
        <>
            <Head title="Masuk">
                <meta name="description" content="Halaman masuk pengguna." />
            </Head>

            <form action={login.post().url} method="post" onSubmit={handleLogin} noValidate aria-busy={form.processing}>
                <FieldGroup className="gap-4">
                    <Field data-invalid={!!form.errors.username}>
                        <FieldLabel htmlFor="username">
                            Nama pengguna
                            <RequiredMark />
                        </FieldLabel>
                        <Input
                            type="text"
                            placeholder="nama_pengguna"
                            autoFocus
                            autoComplete="username"
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            required
                            aria-describedby={form.errors.username ? 'username-error' : undefined}
                            {...bind('username')}
                        />
                        {form.errors.username && <FieldError id="username-error">{form.errors.username}</FieldError>}
                    </Field>
                    <Field data-invalid={!!form.errors.password}>
                        <FieldLabel htmlFor="password">
                            Kata sandi
                            <RequiredMark />
                        </FieldLabel>
                        <Input
                            type="password"
                            placeholder="********"
                            autoComplete="current-password"
                            required
                            aria-describedby={form.errors.password ? 'password-error' : undefined}
                            {...bind('password')}
                        />
                        {form.errors.password && <FieldError id="password-error">{form.errors.password}</FieldError>}
                    </Field>
                    <Field orientation="horizontal">
                        <Checkbox
                            id="remember_me"
                            name="remember_me"
                            checked={form.data.remember_me}
                            onCheckedChange={(checked) => form.setData('remember_me', checked)}
                        />
                        <FieldLabel htmlFor="remember_me" className="min-h-11 cursor-pointer items-center">
                            Ingat saya
                        </FieldLabel>
                    </Field>
                    <Field>
                        <Button type="submit" className="w-full" disabled={form.processing}>
                            {form.processing ? 'Sedang masuk…' : 'Masuk'}
                        </Button>
                    </Field>
                </FieldGroup>
            </form>
        </>
    );
}

Login.layout = {
    illustration: 'login' as const,
    title: 'Masuk',
    description: 'Masukkan kredensial Anda untuk masuk.',
};
