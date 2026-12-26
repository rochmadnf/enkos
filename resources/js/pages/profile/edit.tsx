import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyOutput } from '@/lib/upload-policy';
import { filterPhone } from '@/lib/input-filters';
import { useMemo, useRef, useState, type ComponentProps } from 'react';
import { setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SaveIcon } from '@hugeicons/core-free-icons';
import { edit, update } from '@/actions/App/Http/Controllers/ProfileController';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { RequiredMark } from '@/components/required-mark';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { DatePickerInput } from '@/components/date-picker-input';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { PhotoField } from '@/components/photos/photo-field';
import { PHOTO_PRESETS, type PhotoResult } from '@/lib/photos/editor';
import { fromLocalDate } from '@/lib/date-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { createProfileSchema, profileInitialValues, type ProfileRecord, type ProfileOptions } from '@/schemas/profile';
import type { AppLayoutProps } from '@/types/ui';

export default function ProfileEdit({ record, options }: { record: ProfileRecord | null; options: ProfileOptions }) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Profil Saya', href: edit() }] });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Profil Saya" />
            <h1 className="type-display-lg">Profil Saya</h1>
            {record ? (
                <ProfileForm record={record} options={options} />
            ) : (
                <Frame stacked dense>
                    <FramePanel>
                        <p className="type-body-md">Akun Anda belum terhubung dengan data pegawai.</p>
                        <p className="mt-2 type-body-sm text-muted-foreground">
                            Hubungi administrator untuk menghubungkan akun Anda dengan data pegawai.
                        </p>
                    </FramePanel>
                </Frame>
            )}
        </div>
    );
}
ProfileEdit.layout = { title: 'Profil Saya' };

function ProfileForm({ record, options }: { record: ProfileRecord; options: ProfileOptions }) {
    const policy = useUploadPolicy('employee');
    const schema = useMemo(
        () => createProfileSchema(options, record.start_date, policy),
        [options, record.start_date, policy],
    );
    const { form, bind } = useValibotForm(schema, profileInitialValues(record));
    type Data = typeof form.data;
    type StringKey = { [K in keyof Data]: Data[K] extends string ? K : never }[keyof Data];
    const [photo, setPhoto] = useState<PhotoResult | null>(null);
    const [confirmEmail, setConfirmEmail] = useState(false);
    const submitting = useRef(false);
    function field(
        name: StringKey,
        label: string,
        props: ComponentProps<typeof Input> & { description?: string } = {},
    ) {
        return (
            <FormField
                {...bind(name)}
                label={label}
                disabled={form.processing}
                error={form.errors[name]}
                required
                maxLength={255}
                {...props}
            />
        );
    }
    function selection(name: StringKey, label: string, choices: { value: string; label: string }[], disabled = false) {
        return (
            <Field data-invalid={!!form.errors[name]} className="gap-2">
                <FieldLabel htmlFor={name}>
                    {label}
                    <RequiredMark />
                </FieldLabel>
                <Select
                    id={name}
                    label={label}
                    value={String(form.data[name])}
                    options={[{ value: '', label: `Pilih ${label.toLowerCase()}` }, ...choices]}
                    disabled={form.processing || disabled}
                    invalid={!!form.errors[name]}
                    describedBy={form.errors[name] ? `${name}-error` : undefined}
                    onChange={(value) => {
                        form.setData(name, value as never);
                        form.clearErrors(name);
                    }}
                />
                {form.errors[name] && <FieldError id={`${name}-error`}>{form.errors[name]}</FieldError>}
            </Field>
        );
    }
    function dateField(name: 'birth_date', label: string, min?: string, max?: string) {
        return (
            <Field data-invalid={!!form.errors[name]} className="min-w-0 gap-2">
                <FieldLabel htmlFor={name}>
                    {label}
                    <RequiredMark />
                </FieldLabel>
                <DatePickerInput
                    id={name}
                    name={name}
                    value={form.data[name]}
                    onValueChange={(value) => {
                        form.setData(name, value);
                        form.clearErrors(name);
                    }}
                    min={min}
                    max={max}
                    autoComplete={name === 'birth_date' ? 'bday' : 'off'}
                    disabled={form.processing}
                    required
                    aria-invalid={!!form.errors[name]}
                    aria-describedby={form.errors[name] ? `${name}-error` : undefined}
                />
                {form.errors[name] && <FieldError id={`${name}-error`}>{form.errors[name]}</FieldError>}
            </Field>
        );
    }
    function searchable<T extends { id: string | number }>(
        name: StringKey,
        label: string,
        value: T | null,
        getLabel: (item: T) => string,
        choices: T[],
    ) {
        return (
            <Field data-invalid={!!form.errors[name]} className="min-w-0 gap-2">
                <FieldLabel htmlFor={name}>
                    {label}
                    <RequiredMark />
                </FieldLabel>
                <SearchableCombobox
                    id={name}
                    label={label}
                    value={value}
                    getLabel={getLabel}
                    options={choices}
                    disabled={form.processing}
                    invalid={!!form.errors[name]}
                    describedBy={form.errors[name] ? `${name}-error` : undefined}
                    onChange={(item) => {
                        form.setData(name, item ? String(item.id) : '');
                        form.clearErrors(name);
                    }}
                />
                {form.errors[name] && <FieldError id={`${name}-error`}>{form.errors[name]}</FieldError>}
            </Field>
        );
    }
    function address(name: 'address' | 'emergency_address', label: string) {
        return (
            <Field data-invalid={!!form.errors[name]} className="gap-2">
                <FieldLabel htmlFor={name}>
                    {label}
                    <RequiredMark />
                </FieldLabel>
                <Textarea
                    id={name}
                    name={name}
                    required
                    maxLength={2000}
                    autoComplete={name === 'address' ? 'street-address' : 'section-emergency street-address'}
                    value={form.data[name]}
                    disabled={form.processing}
                    aria-invalid={!!form.errors[name]}
                    aria-describedby={form.errors[name] ? `${name}-error` : undefined}
                    onChange={(event) => {
                        form.setData(name, event.target.value);
                        form.clearErrors(name);
                    }}
                />
                {form.errors[name] && <FieldError id={`${name}-error`}>{form.errors[name]}</FieldError>}
            </Field>
        );
    }
    function validated(syncAccountEmail = false) {
        const result = validate(schema, { ...form.data, sync_account_email: syncAccountEmail });
        if (!result.success) {
            form.clearErrors();
            form.setError(result.errors);
            focusFirstError(result.errors);
        }
        return result;
    }
    function save(syncAccountEmail: boolean) {
        if (form.processing || submitting.current) return;
        const result = validated(syncAccountEmail);
        if (!result.success) return;
        submitting.current = true;
        setConfirmEmail(false);
        form.clearErrors();
        form.transform(() => result.data);
        form.post(update.url(), {
            forceFormData: true,
            preserveScroll: true,
            onError: focusFirstError,
            onSuccess: (page) => {
                const saved = page.props.record as ProfileRecord | null;
                if (saved) {
                    const values = profileInitialValues(saved);
                    form.setData(values);
                    form.setDefaults(values);
                    setPhoto(null);
                }
            },
            onFinish: () => {
                submitting.current = false;
            },
        });
    }
    function requestSave() {
        if (form.processing || submitting.current) return;
        const result = validated();
        if (!result.success) return;
        const email = result.data.email;
        if (email && email !== (record.email ?? '') && email !== record.account_email) {
            setConfirmEmail(true);
        } else {
            save(false);
        }
    }
    const entries = (items: Record<string, string>) =>
        Object.entries(items).map(([value, label]) => ({ value, label }));
    const otherRelationship = options.relationships.find((item) => item.label === 'Lainnya')?.id;
    const employment = [
        ['Kode pegawai', record.code],
        ['Jabatan', record.job_position.name],
        ['Status kepegawaian', record.employment_type_label],
        ['Status pegawai', record.is_active ? 'Aktif' : 'Tidak Aktif'],
        ['Tanggal mulai bekerja', dateLabel(record.start_date)],
        ['Tanggal berhenti bekerja', dateLabel(record.end_date)],
    ];
    return (
        <>
            <form
                noValidate
                action={update.url()}
                method="post"
                aria-busy={form.processing}
                className="flex min-w-0 flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    requestSave();
                }}
            >
                <Frame stacked dense role="region" aria-labelledby="personal-title">
                    <FrameHeader>
                        <FrameTitle id="personal-title">Data Diri</FrameTitle>
                    </FrameHeader>
                    <FramePanel>
                        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
                            <div className="min-w-0 md:row-span-4">
                                <PhotoField
                                    id="photo"
                                    label="Foto pegawai"
                                    value={photo}
                                    currentUrl={form.data.photo_removed ? null : record.photo_url}
                                    output={policyOutput(policy, PHOTO_PRESETS.employee)}
                                    disabled={form.processing}
                                    error={form.errors.photo}
                                    onChange={(next) => {
                                        setPhoto(next);
                                        form.setData('photo', next?.file ?? null);
                                        form.setData('photo_removed', !next);
                                        form.clearErrors('photo');
                                    }}
                                />
                            </div>
                            {field('name', 'Nama lengkap', { autoFocus: true, autoComplete: 'name' })}
                            {dateField('birth_date', 'Tanggal lahir', undefined, fromLocalDate(new Date()))}
                            {selection('gender', 'Jenis kelamin', entries(options.genders))}
                            {searchable(
                                'religion',
                                'Agama',
                                options.religions.find((item) => String(item.id) === form.data.religion) ?? null,
                                (item) => item.label,
                                options.religions,
                            )}
                        </div>
                        <div className="mt-4 flex min-w-0 flex-col gap-4 border-t border-border pt-4">
                            {field('phone', 'Nomor HP/WA', {
                                type: 'tel',
                                filterValue: filterPhone,
                                autoComplete: 'tel',
                                description: 'Nomor seluler Indonesia, 10–13 digit dalam bentuk lokal.',
                            })}
                            {field('email', 'Email pegawai', {
                                required: false,
                                type: 'email',
                                autoComplete: 'email',
                                onChange: (event) => {
                                    form.setData('email', event.target.value);
                                    form.clearErrors('email');
                                },
                            })}
                            {address('address', 'Alamat')}
                        </div>
                    </FramePanel>
                </Frame>
                <Frame stacked dense role="region" aria-labelledby="emergency-title">
                    <FrameHeader>
                        <FrameTitle id="emergency-title">Kontak Darurat</FrameTitle>
                    </FrameHeader>
                    <FramePanel className="grid min-w-0 gap-4 md:grid-cols-2">
                        {field('emergency_name', 'Nama lengkap kontak darurat', {
                            autoComplete: 'section-emergency name',
                        })}
                        {searchable(
                            'emergency_relationship',
                            'Hubungan',
                            options.relationships.find(
                                (item) => String(item.id) === form.data.emergency_relationship,
                            ) ?? null,
                            (item) => item.label,
                            options.relationships,
                        )}
                        {form.data.emergency_relationship === String(otherRelationship) && (
                            <div className="min-w-0 md:col-span-2">
                                {field('emergency_relationship_other', 'Hubungan lainnya', { maxLength: 100 })}
                            </div>
                        )}
                        <div className="min-w-0 md:col-span-2">
                            {field('emergency_phone', 'Nomor HP/WA kontak darurat', {
                                type: 'tel',
                                filterValue: filterPhone,
                                autoComplete: 'section-emergency tel',
                            })}
                        </div>
                        <div className="min-w-0 md:col-span-2">
                            {address('emergency_address', 'Alamat kontak darurat')}
                        </div>
                    </FramePanel>
                </Frame>
                <Frame stacked dense role="region" aria-labelledby="employment-title">
                    <FrameHeader>
                        <FrameTitle id="employment-title">Data Pekerjaan</FrameTitle>
                    </FrameHeader>
                    <FramePanel>
                        <dl className="grid min-w-0 gap-4 md:grid-cols-2">
                            {employment.map(([label, value]) => (
                                <div key={label} className="min-w-0">
                                    <dt className="type-caption text-muted-foreground">{label}</dt>
                                    <dd className="mt-2 type-body-md wrap-anywhere">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </FramePanel>
                </Frame>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <Button type="submit" disabled={form.processing}>
                        <HugeiconsIcon icon={SaveIcon} className="size-5" aria-hidden="true" />
                        {form.processing ? 'Menyimpan…' : 'Simpan perubahan'}
                    </Button>
                </div>
            </form>
            <Dialog
                open={confirmEmail}
                onOpenChange={(open) => {
                    if (!form.processing) setConfirmEmail(open);
                }}
            >
                <DialogContent showCloseButton={!form.processing}>
                    <DialogHeader>
                        <DialogTitle>Samakan email akun?</DialogTitle>
                        <DialogDescription>
                            Email pegawai diubah menjadi {form.data.email}. Pilih apakah email akun juga mengikuti
                            perubahan ini.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="flex flex-wrap gap-3">
                        <Button type="button" variant="outline" disabled={form.processing} onClick={() => save(false)}>
                            Email pegawai saja
                        </Button>
                        <Button type="button" disabled={form.processing} onClick={() => save(true)}>
                            Samakan email akun
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function dateLabel(value: string | null): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(
        new Date(`${value.slice(0, 10)}T00:00:00`),
    );
}
