import { setLayoutProps, usePage } from '@inertiajs/react';
import { ComputerSettingsIcon, Image03Icon, ShieldKeyIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SettingsImageField } from '@/components/settings-image-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError } from '@/lib/validation';
import { ApplicationSettingsSchema } from '@/schemas/application-settings';
import { edit, update } from '@/actions/App/Http/Controllers/ApplicationSettingController';

type Settings = { name: string; login_image_url: string | null; password_image_url: string | null };
type SettingsTab = 'identity' | 'security' | 'appearance';

const tabs = [
    { value: 'identity', label: 'Identitas aplikasi', icon: ComputerSettingsIcon },
    { value: 'security', label: 'Keamanan akun', icon: ShieldKeyIcon },
    { value: 'appearance', label: 'Tampilan autentikasi', icon: Image03Icon },
] as const;

function SettingsSection({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <section aria-label={title} className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-2">
                <h2 className="type-title-md">{title}</h2>
                <p className="type-body-sm text-muted-foreground">{description}</p>
            </div>
            <Card>
                <CardContent className="gap-4">{children}</CardContent>
            </Card>
        </section>
    );
}

export default function ApplicationSettings({ settings }: { settings: Settings }) {
    const { auth } = usePage().props;
    const canUpdate = auth.can['settings.update'];
    const [activeTab, setActiveTab] = useState<SettingsTab>('identity');
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    useLayoutEffect(() => {
        focusFirstError(validationErrors);
    }, [validationErrors]);
    const { form, submit, bind } = useValibotForm(
        ApplicationSettingsSchema,
        {
            name: settings.name,
            password: '',
            login_image: null,
            password_image: null,
            remove_login_image: false,
            remove_password_image: false,
        },
        {
            onValidationError: (errors) => {
                const field = Object.keys(errors)[0];
                if (!field) return;
                const tab = field === 'name' ? 'identity' : field === 'password' ? 'security' : 'appearance';
                setActiveTab(tab);
                setValidationErrors(
                    Object.fromEntries(
                        Object.entries(errors).map(([key, message]) => [key.replace(/^remove_/, ''), message]),
                    ),
                );
            },
        },
    );
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Pengaturan', href: edit(), permission: 'settings.view' },
            { title: 'Aplikasi', href: edit() },
        ],
    });
    const disabled = !canUpdate || form.processing;
    return (
        <div className="w-full min-w-0">
            <AppHead title="Pengaturan aplikasi" />
            <form
                noValidate
                aria-busy={form.processing}
                className="flex min-w-0 flex-col gap-6"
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
                <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex min-w-0 flex-col gap-2">
                        <h1 className="type-display-lg">Pengaturan aplikasi</h1>
                        <p className="type-body-sm text-muted-foreground">
                            Kelola identitas aplikasi, keamanan akun, dan tampilan autentikasi.
                        </p>
                    </div>
                    {canUpdate && (
                        <Button type="submit" className="shrink-0 self-start" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan pengaturan'}
                        </Button>
                    )}
                </header>
                <Tabs value={activeTab} onValueChange={(value: SettingsTab) => setActiveTab(value)}>
                    <TabsList aria-label="Kelompok pengaturan aplikasi" activateOnFocus>
                        {tabs.map(({ value, label, icon }) => (
                            <TabsTrigger key={value} value={value}>
                                <HugeiconsIcon icon={icon} aria-hidden="true" />
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    <TabsContent value="identity" keepMounted>
                        <SettingsSection
                            title="Identitas aplikasi"
                            description="Atur nama yang digunakan pada aplikasi."
                        >
                            <FormField
                                {...bind('name')}
                                label="Nama aplikasi"
                                description="Nama ini ditampilkan pada judul halaman dan identitas aplikasi."
                                layout="horizontal"
                                required
                                maxLength={255}
                                disabled={disabled}
                                error={form.errors.name}
                            />
                        </SettingsSection>
                    </TabsContent>
                    <TabsContent value="security" keepMounted>
                        <SettingsSection
                            title="Keamanan akun"
                            description="Kelola kata sandi awal untuk akun pengguna."
                        >
                            <FormField
                                {...bind('password')}
                                label="Kata sandi awal pengguna"
                                description="Digunakan untuk akun baru dan pengaturan ulang kata sandi. Pengguna wajib menggantinya saat masuk pertama. Kosongkan jika tidak ingin mengubah."
                                layout="horizontal"
                                type="password"
                                autoComplete="new-password"
                                maxLength={255}
                                disabled={disabled}
                                error={form.errors.password}
                            />
                        </SettingsSection>
                    </TabsContent>
                    <TabsContent value="appearance" keepMounted>
                        <SettingsSection
                            title="Tampilan autentikasi"
                            description="Atur gambar pada halaman masuk dan penggantian kata sandi."
                        >
                            {(['login_image', 'password_image'] as const).map((field, index) => (
                                <div key={field} className="flex min-w-0 flex-col gap-4">
                                    {index > 0 && <Separator />}
                                    <SettingsImageField
                                        id={field}
                                        label={
                                            field === 'login_image'
                                                ? 'Gambar halaman masuk'
                                                : 'Gambar halaman ganti kata sandi'
                                        }
                                        file={form.data[field]}
                                        currentUrl={settings[`${field}_url`]}
                                        removed={form.data[`remove_${field}`]}
                                        error={form.errors[field] ?? form.errors[`remove_${field}`]}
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
                                </div>
                            ))}
                        </SettingsSection>
                    </TabsContent>
                </Tabs>
            </form>
        </div>
    );
}
ApplicationSettings.layout = { title: 'Pengaturan' };
