import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SaveIcon } from '@hugeicons/core-free-icons';
import { update } from '@/actions/App/Http/Controllers/UploadPolicyController';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { FormField } from '@/components/form-field';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Frame, FrameHeader, FrameTitle, FrameDescription, FramePanel, FrameFooter } from '@/components/ui/frame';
import {
    Combobox,
    ComboboxInput,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxEmpty,
} from '@/components/ui/combobox';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError } from '@/lib/validation';
import { DIMENSION_MODES, IMAGE_EXTENSIONS, type UploadPolicy, type UploadPolicies } from '@/lib/upload-policy';
import { createUploadPolicySchema } from '@/schemas/upload-policy';

function PolicyFields({
    policy,
    general,
    canUpdate,
}: {
    policy: UploadPolicy;
    general: UploadPolicy;
    canUpdate: boolean;
}) {
    const id = `upload-${policy.key}`;
    const [failure, setFailure] = useState('');
    const { form, submit } = useValibotForm(
        createUploadPolicySchema(policy),
        {
            follow_general: policy.follow_general,
            image_mb: policy.image_mb,
            document_mb: policy.document_mb,
            extensions: policy.extensions,
            dimension_mode: policy.dimension_mode as (typeof DIMENSION_MODES)[number],
            width: policy.width ?? '',
            height: policy.height ?? '',
            photo_min: policy.photo_min ?? 0,
            photo_max: policy.photo_max ?? 3,
        },
        {
            onValidationError: (errors) =>
                focusFirstError(
                    Object.fromEntries(
                        Object.entries(errors).map(([key, message]) => [`${id}-${key.split('.')[0]}`, message]),
                    ),
                ),
        },
    );
    const disabled = !canUpdate || form.processing;
    const isGeneral = policy.key === 'general';
    const images = isGeneral || policy.supported_extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension));
    const documents = isGeneral || policy.supported_extensions.includes('pdf');
    const hasImages = !isGeneral && form.data.extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension));
    const modeLabel = (mode: string) => (mode === 'free' ? 'Bebas' : mode === 'custom' ? 'Kustom' : mode);
    const numberField = (
        name: 'image_mb' | 'document_mb' | 'width' | 'height' | 'photo_min' | 'photo_max',
        label: string,
        options: { disabled?: boolean; value?: string | number; min?: number; max?: number } = {},
    ) => (
        <FormField
            id={`${id}-${name}`}
            name={name}
            label={label}
            type="number"
            inputMode="numeric"
            min={options.min ?? 1}
            max={options.max}
            step={1}
            required
            value={options.value ?? form.data[name]}
            disabled={disabled || options.disabled}
            error={form.errors[name]}
            onChange={(event) => {
                form.setData(name, event.target.value);
                form.clearErrors(name);
            }}
        />
    );
    const errors = form.errors as Record<string, string | undefined>;
    const extensionError =
        errors.extensions ?? Object.entries(errors).find(([key]) => key.startsWith('extensions.'))?.[1];
    return (
        <form
            noValidate
            aria-label={`Batas unggah ${policy.label}`}
            aria-busy={form.processing}
            className="flex min-w-0 flex-col"
            onSubmit={(event) => {
                event.preventDefault();
                if (!canUpdate) return;
                setFailure('');
                submit('patch', update.url(policy.key), {
                    preserveScroll: true,
                    onError: () => setFailure('Batas unggah gagal disimpan. Periksa isian yang ditandai.'),
                    onNetworkError: () => {
                        setFailure('Koneksi terputus. Silakan coba lagi.');
                        return false;
                    },
                    onHttpException: () => {
                        setFailure('Batas unggah gagal disimpan. Silakan coba lagi.');
                        return false;
                    },
                    onSuccess: (page) => {
                        const saved = (page.props.upload_policies as UploadPolicies)[policy.key];
                        const values = {
                            ...form.data,
                            follow_general: saved.follow_general,
                            image_mb: saved.image_mb,
                            document_mb: saved.document_mb,
                        };
                        form.setData(values);
                        form.setDefaults(values);
                    },
                });
            }}
        >
            <FramePanel className="flex min-w-0 flex-col gap-4">
                {!isGeneral && (
                    <Field orientation="horizontal">
                        <Checkbox
                            id={`${id}-follow_general`}
                            name="follow_general"
                            checked={form.data.follow_general}
                            disabled={disabled}
                            onCheckedChange={(checked) => form.setData('follow_general', checked === true)}
                        />
                        <FieldLabel htmlFor={`${id}-follow_general`}>Ikuti batas umum</FieldLabel>
                        {form.errors.follow_general && <FieldError>{form.errors.follow_general}</FieldError>}
                    </Field>
                )}
                {images &&
                    numberField('image_mb', 'Gambar maksimal (MB)', {
                        disabled: !isGeneral && form.data.follow_general,
                        value: form.data.follow_general ? general.image_mb : undefined,
                        max: policy.transport_mb,
                    })}
                {documents &&
                    numberField('document_mb', 'Berkas maksimal (MB)', {
                        disabled: !isGeneral && form.data.follow_general,
                        value: form.data.follow_general ? general.document_mb : undefined,
                        max: policy.transport_mb,
                    })}
                <p className="type-body-sm text-muted-foreground">
                    Kapasitas unggah server:{' '}
                    {policy.transport_mb >= 1000000 ? 'tidak dibatasi PHP' : `${policy.transport_mb} MB`}. Total
                    unggahan tetap mengikuti batas permintaan server.
                </p>
                {!isGeneral && (
                    <Field data-invalid={!!extensionError}>
                        <FieldLabel htmlFor={`${id}-extensions`}>Ekstensi yang diizinkan</FieldLabel>
                        <SearchableCombobox
                            multiple
                            id={`${id}-extensions`}
                            label="Ekstensi yang diizinkan"
                            options={policy.supported_extensions.map((extension) => ({
                                id: extension,
                                label: extension.toUpperCase(),
                            }))}
                            value={form.data.extensions.map((extension) => ({
                                id: extension,
                                label: extension.toUpperCase(),
                            }))}
                            getLabel={(option) => option.label}
                            onChange={(selected) => {
                                form.setData(
                                    'extensions',
                                    selected.map((option) => option.id),
                                );
                                form.clearErrors('extensions');
                            }}
                            required
                            disabled={disabled}
                            invalid={!!extensionError}
                            describedBy={extensionError ? `${id}-extensions-error` : undefined}
                        />
                        {extensionError && <FieldError id={`${id}-extensions-error`}>{extensionError}</FieldError>}
                    </Field>
                )}
                {hasImages && (
                    <>
                        <Field data-invalid={!!form.errors.dimension_mode}>
                            <FieldLabel htmlFor={`${id}-dimension_mode`}>Dimensi gambar</FieldLabel>
                            <Combobox<string>
                                items={[...DIMENSION_MODES]}
                                value={form.data.dimension_mode}
                                disabled={disabled}
                                itemToStringLabel={modeLabel}
                                onValueChange={(value) => {
                                    if (value) {
                                        form.setData('dimension_mode', value as (typeof DIMENSION_MODES)[number]);
                                        form.clearErrors('dimension_mode');
                                    }
                                }}
                            >
                                <ComboboxInput
                                    id={`${id}-dimension_mode`}
                                    name="dimension_mode"
                                    disabled={disabled}
                                    placeholder="Pilih atau cari dimensi"
                                    triggerLabel="Buka pilihan dimensi"
                                    aria-invalid={!!form.errors.dimension_mode}
                                    aria-describedby={`${id}-dimensions-help`}
                                />
                                <ComboboxContent>
                                    <ComboboxEmpty>Dimensi tidak ditemukan.</ComboboxEmpty>
                                    <ComboboxList>
                                        {(mode: string) => (
                                            <ComboboxItem key={mode} value={mode}>
                                                {modeLabel(mode)}
                                            </ComboboxItem>
                                        )}
                                    </ComboboxList>
                                </ComboboxContent>
                            </Combobox>
                            <p id={`${id}-dimensions-help`} className="type-body-sm text-muted-foreground">
                                {form.data.dimension_mode === 'free'
                                    ? 'Tanpa rasio atau resolusi wajib.'
                                    : form.data.dimension_mode === 'custom'
                                      ? 'Hasil gambar harus persis sesuai lebar dan tinggi.'
                                      : 'Hasil gambar mengikuti rasio ini, tanpa resolusi tetap.'}
                            </p>
                            {form.errors.dimension_mode && <FieldError>{form.errors.dimension_mode}</FieldError>}
                        </Field>
                        {form.data.dimension_mode === 'custom' && (
                            <div className="grid gap-4 md:grid-cols-2">
                                {numberField('width', 'Lebar (piksel)', { max: 12000 })}
                                {numberField('height', 'Tinggi (piksel)', { max: 12000 })}
                            </div>
                        )}
                    </>
                )}
                {['partner', 'location'].includes(policy.key) && (
                    <>
                        <div className="grid gap-4 md:grid-cols-2">
                            {numberField('photo_min', 'Minimal jumlah foto', { min: 0, max: 10 })}
                            {numberField('photo_max', 'Maksimal jumlah foto', { max: 10 })}
                        </div>
                        <p className="type-body-sm text-muted-foreground">
                            Foto tersimpan tidak dihapus. Sesuaikan jumlah foto saat formulir berikutnya disimpan.
                        </p>
                    </>
                )}
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
            </FramePanel>
            {canUpdate && (
                <FrameFooter>
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="self-start"
                        aria-label={`Simpan ${policy.label}`}
                    >
                        <HugeiconsIcon icon={SaveIcon} aria-hidden="true" />
                        {form.processing ? 'Menyimpan…' : 'Simpan batas unggah'}
                    </Button>
                </FrameFooter>
            )}
        </form>
    );
}

export function UploadPolicyForms({ policies, canUpdate }: { policies: UploadPolicies; canUpdate: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-6">
            {['general', 'partner', 'location', 'employee', 'application', 'finance'].map((key) => (
                <Frame key={key} className="min-w-0">
                    <FrameHeader className="gap-2">
                        <FrameTitle>{key === 'application' ? 'Pengaturan Aplikasi' : policies[key].label}</FrameTitle>
                        <FrameDescription>Berlaku global untuk unggahan baru dan penggantian berkas.</FrameDescription>
                    </FrameHeader>
                    {key === 'application' ? (
                        ['logo', 'login_image', 'password_image'].map((slot) => (
                            <div key={slot} className="min-w-0">
                                <h3 className="px-4 py-2 type-title-sm md:px-5">{policies[slot].label}</h3>
                                <PolicyFields
                                    policy={policies[slot]}
                                    general={policies.general}
                                    canUpdate={canUpdate}
                                />
                            </div>
                        ))
                    ) : (
                        <PolicyFields policy={policies[key]} general={policies.general} canUpdate={canUpdate} />
                    )}
                </Frame>
            ))}
        </div>
    );
}
