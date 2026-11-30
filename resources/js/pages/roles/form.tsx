import { setLayoutProps } from '@inertiajs/react';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead as Head } from '@/components/app-head';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { createRoleSchema } from '@/schemas/role';
import { Link } from '@inertiajs/react';
import { BackButton } from '@/components/back-button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { index, create, edit, store, update } from '@/actions/App/Http/Controllers/RoleController';
const groups: Record<string, string> = {
    dashboard: 'Dashboard',
    users: 'Pengguna',
    roles: 'Peran dan Hak Akses',
    settings: 'Pengaturan aplikasi',
};
const actions: Record<string, string> = {
    view: 'Lihat',
    create: 'Tambah',
    update: 'Ubah',
    delete: 'Hapus',
    'reset-password': 'Atur ulang kata sandi',
};
export default function RoleForm({
    record,
    permissions,
}: {
    record: { id: number; name: string; permissions: { name: string }[] } | null;
    permissions: string[];
}) {
    const { form, submit, bind } = useValibotForm(createRoleSchema(permissions), {
        name: record?.name ?? '',
        permissions: record?.permissions.map((permission) => permission.name) ?? [],
    });
    const permissionError = Object.entries(form.errors).find(
        ([key]) => key === 'permissions' || key.startsWith('permissions.'),
    )?.[1];
    const title = record ? 'Ubah peran' : 'Tambah peran';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Peran dan Hak Akses', href: index(), permission: 'roles.view' },
            { title, href: record ? edit(String(record.id)) : create() },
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
                    if (record) {
                        submit('put', update.url(String(record.id)));
                    } else {
                        submit('post', store.url());
                    }
                }}
            >
                <FormField
                    {...bind('name')}
                    autoFocus
                    label="Nama peran"
                    required
                    maxLength={255}
                    error={form.errors.name}
                />
                {permissionError && (
                    <p id="permissions-error" role="alert" className="type-body-sm text-destructive">
                        {permissionError}
                    </p>
                )}
                <div
                    id="permissions"
                    tabIndex={-1}
                    aria-describedby={permissionError ? 'permissions-error' : undefined}
                    className="flex flex-col gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    {Object.entries(groups).map(([group, label]) => (
                        <fieldset key={group} className="rounded-md border border-border p-4">
                            <legend className="px-2 type-caption">{label}</legend>
                            <div className="flex flex-wrap gap-x-6 gap-y-2">
                                {permissions
                                    .filter((permission) => permission.startsWith(`${group}.`))
                                    .map((permission) => (
                                        <label
                                            key={permission}
                                            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 type-body-md transition-colors focus-within:bg-accent focus-within:outline-1 focus-within:outline-foreground hover:bg-accent hover:text-body"
                                        >
                                            <Checkbox
                                                id={`permission-${permission}`}
                                                checked={form.data.permissions.includes(permission)}
                                                onCheckedChange={(checked) => {
                                                    form.clearErrors(
                                                        ...(Object.keys(form.errors).filter(
                                                            (key) =>
                                                                key === 'permissions' || key.startsWith('permissions.'),
                                                        ) as (keyof typeof form.errors)[]),
                                                    );
                                                    form.setData(
                                                        'permissions',
                                                        checked
                                                            ? [...form.data.permissions, permission]
                                                            : form.data.permissions.filter(
                                                                  (value) => value !== permission,
                                                              ),
                                                    );
                                                }}
                                            />
                                            {actions[permission.split('.')[1]]}
                                        </label>
                                    ))}
                            </div>
                        </fieldset>
                    ))}
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : 'Simpan peran'}
                    </Button>
                    <Button variant="outline" render={<Link href={index()} />} nativeButton={false}>
                        Batal
                    </Button>
                </div>
            </form>
        </div>
    );
}
RoleForm.layout = { title: 'Peran dan Hak Akses' };
