import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyOutput } from '@/lib/upload-policy';
import { filterPhone } from '@/lib/input-filters';
import {
    options as locationOptions,
    managers as managerOptions,
} from '@/actions/App/Http/Controllers/LocationController';
import { useMemo, useState, type ComponentProps } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SaveIcon, Cancel01Icon, Tick02Icon, UserSwitchIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { RequiredMark } from '@/components/required-mark';
import { EmployeeAccountPicker } from '@/components/employee-account-picker';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { DatePickerInput } from '@/components/date-picker-input';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { fromLocalDate } from '@/lib/date-input';
import type { OptionRoute } from '@/lib/remote-options';
import { PhotoField } from '@/components/photos/photo-field';
import { PHOTO_PRESETS, type PhotoResult } from '@/lib/photos/editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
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
import { createEmployeeSchema } from '@/schemas/employee';
import {
    index,
    create,
    edit,
    show,
    store,
    update,
    positions,
    roles,
} from '@/actions/App/Http/Controllers/EmployeeController';
import type { AppLayoutProps } from '@/types/ui';
import type { EmployeeRecord, EmployeeOptions, EmployeeAccount } from './types';

const positionRoute: OptionRoute = (query) => positions.url({ query });
const placementRoute: OptionRoute = (query) => locationOptions.url({ query });
const replacementRoute: OptionRoute = (query) => managerOptions.url({ query });
const roleRoute: OptionRoute = (query) => roles.url({ query });
type NamedChoice = { id: string; name: string };

export default function EmployeeForm({ record, options }: { record: EmployeeRecord | null; options: EmployeeOptions }) {
    const { auth } = usePage().props;
    const policy = useUploadPolicy('employee');
    const schema = useMemo(() => createEmployeeSchema(options, policy), [options, policy]);
    const { form, submit, bind } = useValibotForm(schema, {
        location_id: record?.location?.id ?? '',
        replacement_manager_id: '',
        name: record?.name ?? '',
        gender: (record?.gender as 'male' | 'female') ?? ('' as 'male'),
        religion: record ? String(record.religion) : '',
        birth_date: record?.birth_date?.slice(0, 10) ?? '',
        email: record?.email ?? '',
        phone: record?.phone ?? '',
        address: record?.address ?? '',
        emergency_name: record?.emergency_name ?? '',
        emergency_relationship: record ? String(record.emergency_relationship) : '',
        emergency_relationship_other: record?.emergency_relationship_other ?? '',
        emergency_phone: record?.emergency_phone ?? '',
        emergency_address: record?.emergency_address ?? '',
        job_position_id: record ? String(record.job_position_id) : '',
        employment_type: (record?.employment_type as 'permanent' | 'contract' | 'daily') ?? ('' as 'permanent'),
        is_active: record?.is_active ?? true,
        start_date: record?.start_date?.slice(0, 10) ?? '',
        has_left: !!record?.end_date,
        end_date: record?.end_date?.slice(0, 10) ?? '',
        account_mode: 'existing',
        user_id: record?.user ? String(record.user.id) : '',
        account_username: '',
        account_email: '',
        account_role_id: '',
        account_is_active: true,
        copy_account_email: false,
        confirm_deactivation: false,
        confirm_account_change: false,
        photo: null,
        photo_removed: false,
        _method: record ? 'put' : 'post',
    });
    type Data = typeof form.data;
    type StringKey = { [K in keyof Data]-?: NonNullable<Data[K]> extends string ? K : never }[keyof Data];
    const [selectedAccount, setSelectedAccount] = useState<EmployeeAccount | null>(record?.user ?? null);
    const [selectedPosition, setSelectedPosition] = useState(
        options.positions.find((item) => item.id === record?.job_position_id) ?? null,
    );
    const [selectedRole, setSelectedRole] = useState<NamedChoice | null>(null);
    const [placement, setPlacement] = useState<NamedChoice | null>(record?.location ?? null);
    const [replacement, setReplacement] = useState<NamedChoice | null>(null);
    const needsReplacement = !!record?.managed_location && (form.data.has_left || !form.data.is_active);
    const [changingAccount, setChangingAccount] = useState(!record);
    const [photo, setPhoto] = useState<PhotoResult | null>(null);
    const [dialog, setDialog] = useState<'email' | 'save' | null>(null);
    const [emailToCopy, setEmailToCopy] = useState('');
    const [askedEmail, setAskedEmail] = useState('');
    const title = record ? 'Ubah pegawai' : 'Tambah pegawai';
    const accountChanged =
        !!record && (form.data.account_mode === 'new' || form.data.user_id !== String(record.user?.id));
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Pegawai', href: index(), permission: 'employees.view' },
            { title, href: record ? edit(record.id) : create() },
        ],
    });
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
    function dateField(name: 'birth_date' | 'start_date' | 'end_date', label: string, min?: string, max?: string) {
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
        route?: OptionRoute,
        onSelect?: (item: T | null) => void,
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
                    route={route}
                    disabled={form.processing}
                    invalid={!!form.errors[name]}
                    describedBy={form.errors[name] ? `${name}-error` : undefined}
                    onChange={(item) => {
                        form.setData(name, item ? String(item.id) : '');
                        form.clearErrors(name);
                        onSelect?.(item);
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
    function askEmail(email: string) {
        if (!email || email === askedEmail || email === form.data.email) return;
        setAskedEmail(email);
        setEmailToCopy(email);
        setDialog('email');
    }
    function save() {
        submit('post', record ? update.url(record.id) : store.url(), {
            forceFormData: true,
            onError: (errors) => {
                if (errors.replacement_manager_id) setDialog('save');
            },
        });
    }
    function requestSave() {
        const result = validate(schema, form.data);
        if (!result.success) {
            form.clearErrors();
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        if (
            form.data.account_mode === 'new' &&
            form.data.account_email !== form.data.email &&
            form.data.account_email !== askedEmail
        ) {
            askEmail(form.data.account_email);
            return;
        }
        if (form.data.has_left || !form.data.is_active || accountChanged) {
            form.setData({ ...form.data, confirm_deactivation: true, confirm_account_change: accountChanged });
            setDialog('save');
        } else save();
    }
    const entries = (items: Record<string, string>) =>
        Object.entries(items).map(([value, label]) => ({ value, label }));
    const otherRelationship = options.relationships.find((item) => item.label === 'Lainnya')?.id;
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={title} />
            <div className="flex items-center gap-3">
                <BackButton href={record ? show(record.id) : index()} />
                <h1 className="type-display-lg">{title}</h1>
            </div>
            <form
                noValidate
                action={record ? update.url(record.id) : store.url()}
                method="post"
                aria-busy={form.processing}
                className="flex min-w-0 flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!form.processing) requestSave();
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
                                    currentUrl={form.data.photo_removed ? null : record?.photo_url}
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
                                    form.setData('copy_account_email', false);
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
                    <FramePanel className="grid min-w-0 gap-4 md:grid-cols-2">
                        {searchable(
                            'job_position_id',
                            'Jabatan',
                            selectedPosition,
                            (item) =>
                                `${item.name}${item.is_active ? '' : ' (Tidak Aktif)'}${item.only_one ? ' · satu pegawai aktif' : ''}`,
                            [],
                            positionRoute,
                            setSelectedPosition,
                        )}
                        {selection('employment_type', 'Status kepegawaian', entries(options.employmentTypes))}
                        <Field data-invalid={!!form.errors.location_id} className="min-w-0 gap-2">
                            <FieldLabel htmlFor="location_id">Lokasi penempatan (opsional)</FieldLabel>
                            <SearchableCombobox
                                id="location_id"
                                label="Lokasi penempatan"
                                value={placement}
                                getLabel={(item) => item.name}
                                route={placementRoute}
                                disabled={form.processing}
                                invalid={!!form.errors.location_id}
                                describedBy={form.errors.location_id ? 'location_id-error' : undefined}
                                onChange={(item) => {
                                    setPlacement(item);
                                    form.setData('location_id', item?.id ?? '');
                                    form.clearErrors('location_id');
                                }}
                            />
                            {form.errors.location_id && (
                                <FieldError id="location_id-error">{form.errors.location_id}</FieldError>
                            )}
                        </Field>
                        {!form.data.has_left && (
                            <Field data-invalid={!!form.errors.is_active} className="gap-2">
                                <FieldLabel htmlFor="is_active">
                                    Status pegawai
                                    <RequiredMark />
                                </FieldLabel>
                                <Select
                                    id="is_active"
                                    label="Status pegawai"
                                    value={form.data.is_active ? 'active' : 'inactive'}
                                    options={[
                                        { value: 'active', label: 'Aktif' },
                                        { value: 'inactive', label: 'Tidak Aktif' },
                                    ]}
                                    disabled={form.processing || form.data.has_left}
                                    invalid={!!form.errors.is_active}
                                    onChange={(value) => {
                                        form.setData('is_active', value === 'active');
                                        if (value !== 'active') form.setData('account_is_active', false);
                                    }}
                                />
                                {form.errors.is_active && <FieldError>{form.errors.is_active}</FieldError>}
                            </Field>
                        )}
                        {dateField('start_date', 'Tanggal mulai bekerja', form.data.birth_date)}
                        {form.data.has_left && dateField('end_date', 'Tanggal berhenti bekerja', form.data.start_date)}
                        <Field className="gap-2 md:col-span-2">
                            <FieldLabel htmlFor="has_left" className="min-h-11 cursor-pointer gap-3 type-body-md">
                                <Checkbox
                                    id="has_left"
                                    name="has_left"
                                    checked={form.data.has_left}
                                    disabled={form.processing}
                                    onCheckedChange={(checked) => {
                                        form.setData('has_left', checked);
                                        form.setData('is_active', !checked);
                                        if (checked) {
                                            form.setData('account_is_active', false);
                                        } else {
                                            form.setData('end_date', '');
                                            form.clearErrors('end_date');
                                        }
                                    }}
                                />
                                Apakah pegawai ini telah berhenti bekerja?
                            </FieldLabel>
                        </Field>
                    </FramePanel>
                </Frame>
                <Frame stacked dense role="region" aria-labelledby="account-title">
                    <FrameHeader>
                        <FrameTitle id="account-title">Akun Pengguna</FrameTitle>
                    </FrameHeader>
                    <FramePanel className="flex min-w-0 flex-col gap-4">
                        {selectedAccount && form.data.account_mode === 'existing' && (
                            <div className="flex flex-col gap-2 rounded-md border border-border p-4">
                                <p className="type-body-md wrap-break-word">
                                    {selectedAccount.name} · {selectedAccount.username}
                                </p>
                                <p className="type-body-sm wrap-break-word text-muted-foreground">
                                    {selectedAccount.email} · {selectedAccount.role ?? 'Tanpa peran'} · Akun{' '}
                                    {selectedAccount.is_active ? 'Aktif' : 'Tidak Aktif'}
                                </p>
                                {!selectedAccount.is_active && form.data.is_active && (
                                    <p className="type-body-sm">
                                        Aktivasi pegawai tidak otomatis mengaktifkan akun ini.
                                    </p>
                                )}
                            </div>
                        )}
                        {record && !changingAccount && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => setChangingAccount(true)}
                            >
                                <HugeiconsIcon icon={UserSwitchIcon} className="size-5" />
                                Ganti akun
                            </Button>
                        )}
                        {changingAccount && (
                            <>
                                <RadioGroup
                                    id="account_mode"
                                    className="flex flex-col gap-4 md:flex-row"
                                    name="account_mode"
                                    aria-label="Pilihan akun"
                                    value={form.data.account_mode}
                                    disabled={form.processing}
                                    onValueChange={(value) => {
                                        if (value !== 'existing' && value !== 'new') return;
                                        form.setData('account_mode', value);
                                        form.setData('copy_account_email', false);
                                        form.setData('confirm_account_change', false);
                                        setAskedEmail('');
                                        setEmailToCopy('');
                                        setDialog(null);
                                        form.clearErrors('account_mode');
                                    }}
                                >
                                    <FieldLabel
                                        htmlFor="account-existing"
                                        className="min-h-11 cursor-pointer gap-3 type-body-md"
                                    >
                                        <RadioGroupItem id="account-existing" value="existing" />
                                        Gunakan akun yang sudah ada
                                    </FieldLabel>
                                    <FieldLabel
                                        htmlFor="account-new"
                                        className="min-h-11 cursor-pointer gap-3 type-body-md"
                                    >
                                        <RadioGroupItem
                                            id="account-new"
                                            value="new"
                                            disabled={!auth.can['users.create']}
                                        />
                                        Buat akun baru
                                    </FieldLabel>
                                </RadioGroup>
                                {form.data.account_mode === 'existing' ? (
                                    <EmployeeAccountPicker
                                        value={selectedAccount}
                                        disabled={form.processing}
                                        error={form.errors.user_id}
                                        onChange={(account) => {
                                            setSelectedAccount(account);
                                            form.setData('user_id', account ? String(account.id) : '');
                                            form.setData('copy_account_email', false);
                                            form.setData('confirm_account_change', false);
                                            setAskedEmail('');
                                            setEmailToCopy('');
                                            setDialog(null);
                                            form.clearErrors('user_id');
                                            if (account) askEmail(account.email);
                                        }}
                                    />
                                ) : (
                                    <div className="grid min-w-0 gap-4 md:grid-cols-2">
                                        <p className="type-body-sm md:col-span-2">
                                            Nama akun: {form.data.name || 'mengikuti nama pegawai'}
                                        </p>
                                        {field('account_username', 'Username', {
                                            minLength: 6,
                                            autoComplete: 'username',
                                            autoCapitalize: 'none',
                                            spellCheck: false,
                                        })}
                                        {field('account_email', 'Email akun', {
                                            type: 'email',
                                            autoComplete: 'email',
                                            onChange: (event) => {
                                                form.setData('account_email', event.target.value);
                                                form.setData('copy_account_email', false);
                                                form.clearErrors('account_email');
                                            },
                                        })}
                                        {searchable(
                                            'account_role_id',
                                            'Peran akun',
                                            selectedRole,
                                            (item) => item.name,
                                            [],
                                            roleRoute,
                                            setSelectedRole,
                                        )}
                                        <Field className="gap-2">
                                            <FieldLabel
                                                htmlFor="account_is_active"
                                                className="min-h-11 cursor-pointer gap-3 type-body-md"
                                            >
                                                <Checkbox
                                                    id="account_is_active"
                                                    checked={form.data.account_is_active}
                                                    disabled={form.processing || !form.data.is_active}
                                                    onCheckedChange={(checked) =>
                                                        form.setData('account_is_active', checked)
                                                    }
                                                />
                                                Akun baru aktif
                                            </FieldLabel>
                                            {form.errors.account_is_active && (
                                                <FieldError>{form.errors.account_is_active}</FieldError>
                                            )}
                                        </Field>
                                        <p className="rounded-md bg-muted p-4 type-body-sm md:col-span-2">
                                            Kata sandi awal: <strong>{options.initialPassword}</strong>. Pengguna wajib
                                            menggantinya setelah masuk pertama.
                                        </p>
                                    </div>
                                )}
                            </>
                        )}
                        {(form.errors.confirm_deactivation || form.errors.confirm_account_change) && (
                            <FieldError id="confirm_deactivation">
                                {form.errors.confirm_deactivation || form.errors.confirm_account_change}
                            </FieldError>
                        )}
                    </FramePanel>
                </Frame>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <Button type="submit" disabled={form.processing}>
                        <HugeiconsIcon icon={SaveIcon} className="size-5" />
                        {form.processing ? 'Menyimpan…' : 'Simpan pegawai'}
                    </Button>
                    <Button
                        variant="outline"
                        disabled={form.processing}
                        render={<Link href={record ? show(record.id) : index()} />}
                        nativeButton={false}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
                        Batal
                    </Button>
                </div>
            </form>
            <Dialog
                open={dialog !== null}
                onOpenChange={(open) => {
                    if (!open && !form.processing) setDialog(null);
                }}
            >
                <DialogContent showCloseButton={!form.processing}>
                    <DialogHeader>
                        <DialogTitle>
                            {dialog === 'email' ? 'Samakan email pegawai?' : 'Konfirmasi perubahan pegawai'}
                        </DialogTitle>
                        <DialogDescription>
                            {dialog === 'email'
                                ? `Apakah email pegawai mengikuti email akun ${emailToCopy}?`
                                : `${accountChanged ? 'Akun lama akan dinonaktifkan dan seluruh sesinya dicabut. ' : ''}${!form.data.is_active || form.data.has_left ? 'Pegawai dan akun terhubung akan dinonaktifkan. Seluruh sesi akun akan dicabut.' : 'Simpan penggantian akun pegawai ini?'}`}
                        </DialogDescription>
                    </DialogHeader>
                    {dialog === 'save' && needsReplacement && (
                        <div className="flex flex-col gap-3">
                            <p className="type-body-sm">
                                Pegawai ini menjadi penanggung jawab {record?.managed_location?.name}. Pilih pengganti
                                sebelum dinonaktifkan.
                            </p>
                            {auth.can['locations.update'] ? (
                                <Field data-invalid={!!form.errors.replacement_manager_id}>
                                    <FieldLabel htmlFor="replacement_manager_id">
                                        Penanggung jawab pengganti
                                        <RequiredMark />
                                    </FieldLabel>
                                    <SearchableCombobox
                                        id="replacement_manager_id"
                                        label="Penanggung jawab pengganti"
                                        value={replacement}
                                        getLabel={(item) => item.name}
                                        route={replacementRoute}
                                        disabled={form.processing}
                                        invalid={!!form.errors.replacement_manager_id}
                                        describedBy="replacement_manager_id-help"
                                        onChange={(item) => {
                                            setReplacement(item);
                                            form.setData('replacement_manager_id', item?.id ?? '');
                                            form.clearErrors('replacement_manager_id');
                                        }}
                                    />
                                    <p id="replacement_manager_id-help" className="type-body-sm text-muted-foreground">
                                        Jika tidak ada pengganti tersedia, batalkan penonaktifan dan siapkan pegawai
                                        pengganti terlebih dahulu.
                                    </p>
                                    {form.errors.replacement_manager_id && (
                                        <FieldError>{form.errors.replacement_manager_id}</FieldError>
                                    )}
                                </Field>
                            ) : (
                                <p role="alert" className="type-body-sm">
                                    Penonaktifan memerlukan izin ubah Lokasi. Minta pengguna berizin mengganti
                                    penanggung jawab terlebih dahulu.
                                </p>
                            )}
                        </div>
                    )}
                    <DialogFooter className="flex flex-wrap gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={() => {
                                if (dialog === 'email') form.setData('copy_account_email', false);
                                setDialog(null);
                            }}
                        >
                            <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
                            {dialog === 'email' ? 'Tidak' : 'Batal'}
                        </Button>
                        <Button
                            type="button"
                            variant={dialog === 'save' ? 'warning' : 'default'}
                            appearance="solid"
                            disabled={
                                form.processing ||
                                (dialog === 'save' &&
                                    needsReplacement &&
                                    (!auth.can['locations.update'] || !form.data.replacement_manager_id))
                            }
                            onClick={() => {
                                if (dialog === 'email') {
                                    form.setData('email', emailToCopy);
                                    form.setData('copy_account_email', true);
                                    setDialog(null);
                                } else {
                                    save();
                                    setDialog(null);
                                }
                            }}
                        >
                            <HugeiconsIcon icon={Tick02Icon} className="size-5" />
                            {dialog === 'email' ? 'Ya, samakan' : 'Simpan perubahan'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
EmployeeForm.layout = { title: 'Pegawai' };
