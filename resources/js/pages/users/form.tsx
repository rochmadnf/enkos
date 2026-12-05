import { setLayoutProps } from '@inertiajs/react';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead as Head } from '@/components/app-head';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { UserSchema } from '@/schemas/user';
import { Link, router } from '@inertiajs/react';
import { BackButton } from '@/components/back-button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { useEffect, useRef, useState } from 'react';
import { RoleCombobox } from '@/components/role-combobox';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { RequiredMark } from '@/components/required-mark';
import { index, create, edit, store, update } from '@/actions/App/Http/Controllers/UserController';
import type { UserRecord } from './index';
export default function UserForm({
    record,
    roles,
    initialPassword,
    canActivate = true,
}: {
    initialPassword?: string;
    canActivate?: boolean;
    record: UserRecord | null;
    roles: { id: string; name: string }[];
}) {
    const { form, submit, bind } = useValibotForm(UserSchema, {
        sync_employee_email: false,
        name: record?.name ?? '',
        username: record?.username ?? '',
        email: record?.email ?? '',
        role_id: String(record?.roles[0]?.id ?? ''),
        is_active: record?.is_active ?? true,
    });
    const [emailDialog, setEmailDialog] = useState(false);
    const [emailDecision, setEmailDecision] = useState<boolean | null>(null);
    useEffect(() => {
        if (emailDecision === null || !record) return;
        submit('put', update.url(record.id));
        setEmailDecision(null);
    }, [emailDecision, record, submit]);
    const [loadingRoles, setLoadingRoles] = useState(false);
    const [rolesError, setRolesError] = useState('');
    const roleRequest = useRef<{ cancel: () => void } | null>(null);
    const rolesLoading = useRef(false);
    useEffect(() => () => roleRequest.current?.cancel(), []);
    function refreshRoles() {
        if (rolesLoading.current) return;
        rolesLoading.current = true;
        setLoadingRoles(true);
        setRolesError('');
        router.reload({
            only: ['roles'],
            onCancelToken: (token) => {
                roleRequest.current = token;
            },
            onError: () => setRolesError('Daftar peran gagal dimuat.'),
            onNetworkError: () => setRolesError('Daftar peran gagal dimuat.'),
            onSuccess: (page) => {
                const updated = page.props.roles as { id: string; name: string }[];
                if (form.data.role_id && !updated.some((role) => String(role.id) === form.data.role_id)) {
                    form.setData('role_id', '');
                    form.setError('role_id', 'Peran tidak lagi tersedia. Pilih peran lain.');
                }
            },
            onFinish: () => {
                rolesLoading.current = false;
                setLoadingRoles(false);
                roleRequest.current = null;
            },
        });
    }
    const title = record ? 'Ubah pengguna' : 'Tambah pengguna';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Pengguna', href: index(), permission: 'users.view' },
            { title, href: record ? edit(record.id) : create() },
        ],
    });
    return (
        <div className="flex w-full min-w-0 flex-col gap-4">
            <Head title={title} />
            <div className="flex items-center gap-3">
                <BackButton href={index()} />
                <h1 className="type-display-lg">{title}</h1>
            </div>
            <form
                noValidate
                aria-busy={form.processing}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    const result = validate(UserSchema, form.data);
                    if (!result.success) {
                        form.clearErrors();
                        form.setError(result.errors);
                        focusFirstError(result.errors);
                        return;
                    }
                    if (record?.employee && form.data.email !== record.email) {
                        setEmailDialog(true);
                    } else if (record) {
                        submit('put', update.url(record.id));
                    } else {
                        submit('post', store.url());
                    }
                }}
            >
                {(['name', 'username', 'email'] as const).map((key) => (
                    <FormField
                        key={key}
                        label={{ name: 'Nama', username: 'Nama pengguna', email: 'Alamat surel' }[key]}
                        type={key === 'email' ? 'email' : 'text'}
                        autoFocus={key === 'name'}
                        required
                        maxLength={255}
                        minLength={key === 'username' ? 6 : undefined}
                        error={form.errors[key]}
                        {...bind(key)}
                    />
                ))}
                <Field data-invalid={!!form.errors.role_id} className="gap-2">
                    <FieldLabel htmlFor="role_id" className="gap-0">
                        Peran
                        <RequiredMark />
                    </FieldLabel>
                    <RoleCombobox
                        id="role_id"
                        roles={roles}
                        value={form.data.role_id}
                        onChange={(role_id) => {
                            form.setData('role_id', role_id);
                            form.clearErrors('role_id');
                        }}
                        onRefresh={refreshRoles}
                        loading={loadingRoles}
                        error={rolesError}
                        invalid={Boolean(form.errors.role_id)}
                        describedBy={form.errors.role_id ? 'role_id-error' : undefined}
                    />
                    {form.errors.role_id && <FieldError id="role_id-error">{form.errors.role_id}</FieldError>}
                </Field>
                <Field data-invalid={!!form.errors.is_active} className="gap-2">
                    <Field orientation="horizontal" className="gap-3">
                        <FieldLabel htmlFor="is_active" className="min-h-11 cursor-pointer gap-3 type-body-md">
                            <Checkbox
                                id="is_active"
                                name="is_active"
                                disabled={!canActivate && !record?.is_active}
                                aria-invalid={Boolean(form.errors.is_active)}
                                aria-describedby={form.errors.is_active ? 'is_active-error' : undefined}
                                checked={form.data.is_active}
                                onCheckedChange={(checked) => {
                                    form.setData('is_active', checked);
                                    form.clearErrors('is_active');
                                }}
                            />
                            Akun aktif
                        </FieldLabel>
                    </Field>
                    {form.errors.is_active && <FieldError id="is_active-error">{form.errors.is_active}</FieldError>}
                </Field>
                {!canActivate && (
                    <p className="type-body-sm text-muted-foreground">
                        Aktivasi akun pegawai Tidak Aktif memerlukan hak akses khusus.
                    </p>
                )}
                {!record && (
                    <p className="rounded-md bg-muted p-4 type-body-sm">
                        Kata sandi awal: <strong>{initialPassword}</strong>. Pengguna wajib menggantinya setelah masuk
                        pertama.
                    </p>
                )}
                <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : 'Simpan pengguna'}
                    </Button>
                    <Button variant="outline" render={<Link href={index()} />} nativeButton={false}>
                        Batal
                    </Button>
                </div>
            </form>
            <Dialog open={emailDialog} onOpenChange={setEmailDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Samakan email pegawai?</DialogTitle>
                        <DialogDescription>Apakah email pada data pegawaimu mengikuti email baru?</DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="flex flex-wrap gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                form.setData('sync_employee_email', false);
                                setEmailDecision(false);
                                setEmailDialog(false);
                            }}
                        >
                            <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
                            Tidak, simpan akun saja
                        </Button>
                        <Button
                            type="button"
                            onClick={() => {
                                form.setData('sync_employee_email', true);
                                setEmailDecision(true);
                                setEmailDialog(false);
                            }}
                        >
                            <HugeiconsIcon icon={Tick02Icon} className="size-5" />
                            Ya, samakan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
UserForm.layout = { title: 'Pengguna' };
