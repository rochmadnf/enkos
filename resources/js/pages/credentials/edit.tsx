import { useRef, useState, type ComponentProps } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon, SaveIcon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { toast } from '@/components/ding-toaster';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Frame, FrameHeader, FrameTitle, FrameDescription, FramePanel, FrameFooter } from '@/components/ui/frame';
import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupButton } from '@/components/ui/input-group';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { CredentialIdentitySchema } from '@/schemas/credentials';
import { ChangePasswordSchema } from '@/schemas/change-password';
import { edit } from '@/routes/credentials';
import { update as updateIdentity } from '@/routes/credentials/identity';
import { update as updatePassword } from '@/routes/credentials/password';
import type { AppLayoutProps } from '@/types/ui';

function requestFailed() {
    toast.error('Perubahan gagal disimpan. Periksa koneksi Anda lalu coba lagi.', { duration: 0 });
    return false;
}

function SaveButton({ processing, children }: { processing: boolean; children: string }) {
    return (
        <Button type="submit" disabled={processing} aria-busy={processing}>
            <HugeiconsIcon
                icon={processing ? Loading03Icon : SaveIcon}
                className={processing ? 'animate-spin' : undefined}
                aria-hidden="true"
            />
            {processing ? 'Menyimpan…' : children}
        </Button>
    );
}

function IdentityForm() {
    const { auth } = usePage().props;
    const { form, submit, bind } = useValibotForm(CredentialIdentitySchema, {
        username: auth.user.username,
        email: auth.user.email,
    });
    const submitting = useRef(false);

    return (
        <form
            noValidate
            aria-label="Identitas akun"
            aria-busy={form.processing}
            onSubmit={(event) => {
                event.preventDefault();
                if (submitting.current) return;
                submitting.current = true;
                const sent = submit('patch', updateIdentity.url(), {
                    preserveScroll: true,
                    onFinish: () => {
                        submitting.current = false;
                    },
                    onHttpException: requestFailed,
                    onNetworkError: requestFailed,
                    onSuccess: (page) => {
                        if (page.flash.toast?.type !== 'success' || !page.props.auth?.user) return;
                        const user = page.props.auth.user;
                        const saved = { username: user.username, email: user.email };
                        form.setData(saved);
                        form.setDefaults(saved);
                    },
                });
                if (!sent) submitting.current = false;
            }}
        >
            <Frame stacked dense>
                <FrameHeader>
                    <FrameTitle>Identitas akun</FrameTitle>
                    <FrameDescription>
                        Perubahan nama pengguna akan mengakhiri seluruh sesi. Silakan masuk kembali setelah menyimpan.
                    </FrameDescription>
                </FrameHeader>
                <FramePanel>
                    <FormField
                        {...bind('username')}
                        layout="horizontal"
                        label="Nama pengguna"
                        required
                        minLength={6}
                        maxLength={255}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        disabled={form.processing}
                        error={form.errors.username}
                    />
                </FramePanel>
                <FramePanel>
                    <FormField
                        {...bind('email')}
                        layout="horizontal"
                        label="Alamat surel"
                        type="email"
                        required
                        maxLength={255}
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        disabled={form.processing}
                        error={form.errors.email}
                    />
                </FramePanel>
                <FrameFooter className="items-stretch md:items-end">
                    <SaveButton processing={form.processing}>Simpan perubahan</SaveButton>
                </FrameFooter>
            </Frame>
        </form>
    );
}

function PasswordField(props: ComponentProps<typeof FormField>) {
    const [visible, setVisible] = useState(false);
    const visibilityLabel = `${visible ? 'Sembunyikan' : 'Tampilkan'} ${props.label.toLocaleLowerCase('id')}`;

    return (
        <FormField
            {...props}
            layout="horizontal"
            type={visible ? 'text' : 'password'}
            renderInput={(inputProps) => (
                <InputGroup>
                    <InputGroupInput {...inputProps} />
                    <InputGroupAddon align="inline-end">
                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <InputGroupButton
                                        disabled={props.disabled}
                                        aria-label={visibilityLabel}
                                        aria-controls={props.id}
                                        aria-pressed={visible}
                                        onClick={() => setVisible((value) => !value)}
                                    />
                                }
                            >
                                <HugeiconsIcon icon={visible ? ViewOffIcon : ViewIcon} aria-hidden="true" />
                            </TooltipTrigger>
                            <TooltipContent>{visibilityLabel}</TooltipContent>
                        </Tooltip>
                    </InputGroupAddon>
                </InputGroup>
            )}
        />
    );
}

function PasswordForm() {
    const { form, submit, bind } = useValibotForm(ChangePasswordSchema, {
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const submitting = useRef(false);

    return (
        <form
            noValidate
            aria-label="Kelola kata sandi"
            aria-busy={form.processing}
            onSubmit={(event) => {
                event.preventDefault();
                if (submitting.current) return;
                submitting.current = true;
                const sent = submit('put', updatePassword.url(), {
                    preserveScroll: true,
                    onFinish: () => {
                        submitting.current = false;
                    },
                    onHttpException: requestFailed,
                    onNetworkError: requestFailed,
                });
                if (!sent) submitting.current = false;
            }}
        >
            <Frame stacked dense>
                <FrameHeader>
                    <FrameTitle>Kelola kata sandi</FrameTitle>
                    <FrameDescription>
                        Gunakan minimal 8 karakter. Setelah disimpan, seluruh sesi berakhir dan Anda perlu masuk
                        kembali.
                    </FrameDescription>
                </FrameHeader>
                <FramePanel>
                    <PasswordField
                        {...bind('current_password')}
                        label="Kata sandi saat ini"
                        required
                        autoComplete="current-password"
                        disabled={form.processing}
                        error={form.errors.current_password}
                    />
                </FramePanel>
                <FramePanel>
                    <PasswordField
                        {...bind('password')}
                        label="Kata sandi baru"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        disabled={form.processing}
                        error={form.errors.password}
                    />
                </FramePanel>
                <FramePanel>
                    <PasswordField
                        {...bind('password_confirmation')}
                        label="Konfirmasi kata sandi baru"
                        required
                        autoComplete="new-password"
                        disabled={form.processing}
                        error={form.errors.password_confirmation}
                    />
                </FramePanel>
                <FrameFooter className="items-stretch md:items-end">
                    <SaveButton processing={form.processing}>Simpan kata sandi</SaveButton>
                </FrameFooter>
            </Frame>
        </form>
    );
}

export default function CredentialsEdit() {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Kredensial', href: edit() }] });
    return (
        <div className="flex w-full min-w-0 flex-col gap-4">
            <AppHead title="Kredensial" />
            <h1 className="type-display-lg">Kredensial</h1>
            <IdentityForm />
            <PasswordForm />
        </div>
    );
}
CredentialsEdit.layout = { title: 'Kredensial' };
