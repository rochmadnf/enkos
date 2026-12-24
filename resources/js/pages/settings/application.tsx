import { filterDigits, filterPositiveDecimal } from '@/lib/input-filters';
import { setLayoutProps, usePage } from '@inertiajs/react';
import {
    Tick02Icon,
    ComputerSettingsIcon,
    Image03Icon,
    ShieldKeyIcon,
    MapsIcon,
    ViewIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { AppLayoutProps } from '@/types/ui';
import { AppLogo } from '@/components/app-logo';
import { PHOTO_PRESETS } from '@/lib/photos/editor';
import { AppHead } from '@/components/app-head';
import { LocationMap, type LocationMapHandle } from '@/components/map/location-map';
import type { MapSettings } from '@/lib/maps/initial-viewport';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Separator } from '@/components/ui/separator';
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SettingsImageField } from '@/components/settings-image-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError, validate } from '@/lib/validation';
import { ApplicationMapSettingsSchema, ApplicationSettingsSchema } from '@/schemas/application-settings';
import { edit, update } from '@/actions/App/Http/Controllers/ApplicationSettingController';

type Settings = {
    name: string;
    initial_password?: string;
    logo_url: string | null;
    login_image_url: string | null;
    password_image_url: string | null;
    map: MapSettings;
    photo_limits?: { partner: { min: number; max: number }; location: { min: number; max: number } };
};
type SettingsTab = 'identity' | 'security' | 'appearance' | 'map' | 'photos';

const tabs = [
    { value: 'identity', label: 'Identitas aplikasi', icon: ComputerSettingsIcon },
    { value: 'security', label: 'Keamanan akun', icon: ShieldKeyIcon },
    { value: 'appearance', label: 'Tampilan autentikasi', icon: Image03Icon },
    { value: 'map', label: 'Peta', icon: MapsIcon },
    { value: 'photos', label: 'Foto', icon: Image03Icon },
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
    const mapInput = useRef<LocationMapHandle>(null);
    const [activeTab, setActiveTab] = useState<SettingsTab>('identity');
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [mapPreview, setMapPreview] = useState(settings.map);
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    useLayoutEffect(() => {
        focusFirstError(validationErrors);
    }, [validationErrors]);
    const { form, submit, bind } = useValibotForm(
        ApplicationSettingsSchema,
        {
            partner_photo_min: settings.photo_limits?.partner.min ?? 0,
            partner_photo_max: settings.photo_limits?.partner.max ?? 3,
            location_photo_min: settings.photo_limits?.location.min ?? 0,
            location_photo_max: settings.photo_limits?.location.max ?? 3,
            name: settings.name,
            map_latitude: settings.map.center.latitude,
            map_longitude: settings.map.center.longitude,
            map_zoom: settings.map.zoom,
            password: canUpdate ? (settings.initial_password ?? '') : '',
            logo: null,
            remove_logo: false,
            login_image: null,
            password_image: null,
            remove_login_image: false,
            remove_password_image: false,
        },
        {
            onValidationError: (errors) => {
                const field = Object.keys(errors)[0];
                if (!field) return;
                const tab = field.includes('_photo_')
                    ? 'photos'
                    : field.startsWith('map_')
                      ? 'map'
                      : ['name', 'logo', 'remove_logo'].includes(field)
                        ? 'identity'
                        : field === 'password'
                          ? 'security'
                          : 'appearance';
                setActiveTab(tab);
                setValidationErrors(
                    Object.fromEntries(
                        Object.entries(errors).map(([key, message]) => [key.replace(/^remove_/, ''), message]),
                    ),
                );
            },
        },
    );
    const changeMapSettings = (
        changes: Partial<Pick<typeof form.data, 'map_latitude' | 'map_longitude' | 'map_zoom'>>,
    ) => {
        const next = { ...form.data, ...changes };
        form.setData(next);
        form.clearErrors(...(Object.keys(changes) as (keyof typeof changes)[]));
        const center = validate(ApplicationMapSettingsSchema, { ...next, map_zoom: mapPreview.zoom });
        const zoom = validate(ApplicationMapSettingsSchema, {
            ...next,
            map_latitude: mapPreview.center.latitude,
            map_longitude: mapPreview.center.longitude,
        });
        setMapPreview((previous) => ({
            center: center.success
                ? { latitude: center.data.map_latitude, longitude: center.data.map_longitude }
                : previous.center,
            zoom: zoom.success ? zoom.data.map_zoom : previous.zoom,
        }));
    };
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
                    if (mapInput.current?.validate() === false) {
                        setActiveTab('map');
                        return;
                    }
                    submit('post', update.url(), {
                        forceFormData: true,
                        onSuccess: (page) => {
                            const saved = page.props.settings as Settings;
                            form.setData('password', saved.initial_password ?? '');
                            form.setDefaults('password', saved.initial_password ?? '');
                            setPasswordVisible(false);
                            form.reset(
                                'logo',
                                'remove_logo',
                                'login_image',
                                'password_image',
                                'remove_login_image',
                                'remove_password_image',
                            );
                        },
                    });
                }}
            >
                <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex min-w-0 flex-col gap-2">
                        <h1 className="type-display-lg">Pengaturan aplikasi</h1>
                        <p className="type-body-sm text-muted-foreground">
                            Kelola identitas aplikasi, keamanan akun, tampilan autentikasi, peta, dan jumlah foto.
                        </p>
                    </div>
                    {canUpdate && (
                        <Button type="submit" className="shrink-0 self-start" disabled={form.processing}>
                            <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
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
                            description="Atur logo dan nama yang digunakan pada aplikasi."
                        >
                            <SettingsImageField
                                id="logo"
                                label="Logo aplikasi"
                                file={form.data.logo}
                                currentUrl={settings.logo_url}
                                removed={form.data.remove_logo}
                                output={PHOTO_PRESETS.logo}
                                previewClassName="min-h-0 w-full max-h-none"
                                fallback={<AppLogo className="size-24" iconClassName="size-16" />}
                                error={form.errors.logo ?? form.errors.remove_logo}
                                disabled={disabled}
                                onChange={(file) => {
                                    form.setData((data) => ({ ...data, logo: file, remove_logo: false }));
                                    form.clearErrors('logo', 'remove_logo');
                                }}
                                onRemove={() => {
                                    form.setData((data) => ({ ...data, logo: null, remove_logo: true }));
                                    form.clearErrors('logo', 'remove_logo');
                                }}
                            />
                            <Separator />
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
                            <Field
                                data-invalid={!!form.errors.password}
                                data-disabled={disabled}
                                className="grid min-w-0 gap-4 md:grid-cols-2"
                            >
                                <FieldContent className="min-w-0 gap-2">
                                    <FieldLabel htmlFor="password">Kata sandi awal pengguna</FieldLabel>
                                    <FieldDescription id="password-help">
                                        Digunakan untuk akun baru dan pengaturan ulang kata sandi. Pengguna wajib
                                        menggantinya saat masuk pertama. Kosongkan jika tidak ingin mengubah.
                                        {!canUpdate &&
                                            ' Nilai kata sandi hanya tersedia bagi pengguna yang dapat mengubah pengaturan.'}
                                    </FieldDescription>
                                </FieldContent>
                                <FieldContent className="min-w-0 gap-2">
                                    <InputGroup>
                                        <InputGroupInput
                                            {...bind('password')}
                                            type={passwordVisible ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            maxLength={255}
                                            disabled={disabled}
                                            aria-describedby={
                                                form.errors.password ? 'password-help password-error' : 'password-help'
                                            }
                                        />
                                        {canUpdate && (
                                            <InputGroupAddon align="inline-end">
                                                <Tooltip>
                                                    <TooltipTrigger
                                                        render={
                                                            <InputGroupButton
                                                                type="button"
                                                                aria-label={
                                                                    passwordVisible
                                                                        ? 'Sembunyikan kata sandi'
                                                                        : 'Tampilkan kata sandi'
                                                                }
                                                                aria-pressed={passwordVisible}
                                                                aria-controls="password"
                                                                disabled={form.processing}
                                                                onClick={() =>
                                                                    setPasswordVisible((visible) => !visible)
                                                                }
                                                            >
                                                                <HugeiconsIcon
                                                                    icon={passwordVisible ? ViewOffIcon : ViewIcon}
                                                                    aria-hidden="true"
                                                                />
                                                            </InputGroupButton>
                                                        }
                                                    />
                                                    <TooltipContent>
                                                        {passwordVisible
                                                            ? 'Sembunyikan kata sandi'
                                                            : 'Tampilkan kata sandi'}
                                                    </TooltipContent>
                                                </Tooltip>
                                            </InputGroupAddon>
                                        )}
                                    </InputGroup>
                                    {form.errors.password && (
                                        <FieldError id="password-error">{form.errors.password}</FieldError>
                                    )}
                                </FieldContent>
                            </Field>
                        </SettingsSection>
                    </TabsContent>
                    <TabsContent value="appearance" keepMounted>
                        <section aria-label="Tampilan autentikasi" className="flex min-w-0 flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <h2 className="type-title-md">Tampilan autentikasi</h2>
                                <p className="type-body-sm text-muted-foreground">
                                    Atur gambar pada halaman masuk dan penggantian kata sandi.
                                </p>
                            </div>
                            <div className="grid min-w-0 gap-4 md:grid-cols-2">
                                {(['login_image', 'password_image'] as const).map((field) => (
                                    <Frame
                                        key={field}
                                        stacked
                                        dense
                                        role="region"
                                        aria-labelledby={`${field}-title`}
                                        className="min-w-0"
                                    >
                                        <FrameHeader>
                                            <FrameTitle id={`${field}-title`}>
                                                {field === 'login_image'
                                                    ? 'Gambar halaman masuk'
                                                    : 'Gambar halaman ganti kata sandi'}
                                            </FrameTitle>
                                        </FrameHeader>
                                        <FramePanel className="flex min-w-0 items-center justify-center **:data-[slot=field-label]:sr-only">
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
                                                previewClassName="mx-auto min-h-0 w-full max-w-[calc(20rem*4/3)]"
                                                onChange={(file) => {
                                                    form.setData((data) => ({
                                                        ...data,
                                                        [field]: file,
                                                        [`remove_${field}`]: false,
                                                    }));
                                                    form.clearErrors(field, `remove_${field}`);
                                                }}
                                                onRemove={() => {
                                                    form.setData((data) => ({
                                                        ...data,
                                                        [field]: null,
                                                        [`remove_${field}`]: true,
                                                    }));
                                                    form.clearErrors(field, `remove_${field}`);
                                                }}
                                            />
                                        </FramePanel>
                                    </Frame>
                                ))}
                            </div>
                        </section>
                    </TabsContent>
                    <TabsContent value="map" keepMounted>
                        <SettingsSection
                            title="Peta"
                            description="Atur pusat dan zoom awal untuk peta lokasi pada aplikasi."
                        >
                            <LocationMap
                                id="map_settings"
                                active={activeTab === 'map'}
                                ref={mapInput}
                                required
                                clearable={false}
                                disabled={disabled}
                                fieldNames={{ latitude: 'map_latitude', longitude: 'map_longitude' }}
                                errors={{
                                    latitude: form.errors.map_latitude,
                                    longitude: form.errors.map_longitude,
                                }}
                                value={mapPreview.center}
                                initialZoom={mapPreview.zoom}
                                zoom={mapPreview.zoom}
                                centerOnChange
                                {...(disabled
                                    ? { mode: 'readonly' as const }
                                    : {
                                          mode: 'edit' as const,
                                          onChange: (point) => {
                                              if (!point) return;
                                              changeMapSettings({
                                                  map_latitude: point.latitude,
                                                  map_longitude: point.longitude,
                                              });
                                          },
                                          onReset: ({ center, zoom }) => {
                                              changeMapSettings({
                                                  map_latitude: center.latitude,
                                                  map_longitude: center.longitude,
                                                  map_zoom: zoom,
                                              });
                                          },
                                          onZoomChange: (zoom) => {
                                              changeMapSettings({ map_zoom: zoom });
                                          },
                                      })}
                            />
                            <FormField
                                {...bind('map_zoom')}
                                label="Zoom awal"
                                type="text"
                                inputMode="decimal"
                                filterValue={filterPositiveDecimal}
                                step="any"
                                min={0}
                                max={19}
                                required
                                disabled={disabled}
                                error={form.errors.map_zoom}
                                onChange={(event) => changeMapSettings({ map_zoom: event.target.value })}
                            />
                        </SettingsSection>
                    </TabsContent>
                    <TabsContent value="photos" keepMounted>
                        <SettingsSection
                            title="Foto"
                            description="Atur jumlah foto untuk setiap Mitra dan Lokasi. Perubahan batas tidak menghapus foto yang sudah tersimpan; jumlah harus disesuaikan saat form berikutnya disimpan."
                        >
                            {(
                                [
                                    ['partner', 'Mitra'],
                                    ['location', 'Lokasi'],
                                ] as const
                            ).map(([type, label]) => (
                                <section
                                    key={type}
                                    aria-label={`Jumlah foto ${label}`}
                                    className="flex min-w-0 flex-col gap-4"
                                >
                                    <h3 className="type-title-sm">{label}</h3>
                                    <div className="grid min-w-0 gap-4 md:grid-cols-2">
                                        {(['min', 'max'] as const).map((bound) => {
                                            const field = `${type}_photo_${bound}` as const;
                                            return (
                                                <FormField
                                                    key={field}
                                                    {...bind(field)}
                                                    label={`${bound === 'min' ? 'Minimal' : 'Maksimal'} jumlah foto`}
                                                    type="text"
                                                    inputMode="numeric"
                                                    filterValue={filterDigits}
                                                    min={bound === 'min' ? 0 : 1}
                                                    max={10}
                                                    step={1}
                                                    required
                                                    disabled={disabled}
                                                    error={form.errors[field]}
                                                />
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </SettingsSection>
                    </TabsContent>
                </Tabs>
            </form>
        </div>
    );
}
ApplicationSettings.layout = { title: 'Pengaturan' };
