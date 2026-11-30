import { setLayoutProps, usePage } from '@inertiajs/react';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { SettingsImageField } from '@/components/settings-image-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { ApplicationSettingsSchema } from '@/schemas/application-settings';
import { edit, update } from '@/actions/App/Http/Controllers/ApplicationSettingController';

type Settings = { name: string; login_image_url: string | null; password_image_url: string | null };
export default function ApplicationSettings({ settings }: { settings: Settings }) {
    const { auth } = usePage().props;
    const canUpdate = auth.can['settings.update'];
    const { form, submit, bind } = useValibotForm(ApplicationSettingsSchema, {
        name: settings.name,
        password: '',
        login_image: null,
        password_image: null,
        remove_login_image: false,
        remove_password_image: false,
    });
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Pengaturan', href: edit(), permission: 'settings.view' },
            { title: 'Aplikasi', href: edit() },
        ],
    });
    const disabled = !canUpdate || form.processing;
    return (
        <div className="flex w-full min-w-0 flex-col gap-4">
            <AppHead title="Pengaturan aplikasi" />
            <h1 className="type-display-lg">Pengaturan aplikasi</h1>
            <form
                noValidate
                aria-busy={form.processing}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!canUpdate) return;
                    submit('post', update.url(), {
                        forceFormData: true,
                        onSuccess: () =>
                            form.reset(
                                'password',
                                'login_image',
                                'password_image',
                                'remove_login_image',
                                'remove_password_image',
                            ),
                    });
                }}
            >
                <FormField
                    {...bind('name')}
                    label="Nama aplikasi"
                    autoFocus
                    required
                    maxLength={255}
                    disabled={disabled}
                    error={form.errors.name}
                />
                <div className="flex flex-col gap-2">
                    <FormField
                        {...bind('password')}
                        label="Kata sandi awal pengguna"
                        type="password"
                        autoComplete="new-password"
                        maxLength={255}
                        disabled={disabled}
                        error={form.errors.password}
                    />
                    <p className="type-body-sm text-muted-foreground">
                        Kosongkan jika tidak ingin mengubah. Digunakan untuk akun baru dan pengaturan ulang kata sandi.
                        Pengguna tetap wajib menggantinya saat masuk pertama.
                    </p>
                </div>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    {(['login_image', 'password_image'] as const).map((field) => (
                        <SettingsImageField
                            key={field}
                            id={field}
                            label={field === 'login_image' ? 'Gambar halaman masuk' : 'Gambar halaman ganti kata sandi'}
                            file={form.data[field]}
                            currentUrl={settings[`${field}_url`]}
                            removed={form.data[`remove_${field}`]}
                            error={form.errors[field]}
                            disabled={disabled}
                            onChange={(file) => {
                                form.setData(field, file);
                                form.setData(`remove_${field}`, false);
                                form.clearErrors(field, `remove_${field}`);
                            }}
                            onRemove={() => {
                                form.setData(field, null);
                                form.setData(`remove_${field}`, true);
                                form.clearErrors(field, `remove_${field}`);
                            }}
                        />
                    ))}
                </div>
                {canUpdate && (
                    <div className="flex flex-wrap gap-3">
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan pengaturan'}
                        </Button>
                    </div>
                )}
            </form>
        </div>
    );
}
ApplicationSettings.layout = { title: 'Pengaturan' };
