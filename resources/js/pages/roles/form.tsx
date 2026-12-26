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
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { index, create, edit, store, update } from '@/actions/App/Http/Controllers/RoleController';
const groups: Record<string, string> = {
    dashboard: 'Dashboard',
    users: 'Pengguna',
    employees: 'Pegawai',
    partners: 'Mitra',
    locations: 'Lokasi',
    products: 'Produk',
    purchases: 'Pembelian',
    deliveries: 'Pengiriman',
    sales: 'Penjualan dan tagihan',
    'cash-accounts': 'Kas & rekening',
    stock: 'Koreksi stok',
    finance: 'Keuangan',
    roles: 'Peran dan Hak Akses',
    'job-positions': 'Jabatan',
    settings: 'Pengaturan aplikasi',
};
const actions: Record<string, string> = {
    manage: 'Kelola kas/rekening dan pengguna penerima pembayaran',
    'openings.manage': 'Sahkan saldo awal kas/rekening',
    'master.manage': 'Kelola kategori biaya dan perusahaan',
    'expenses.create': 'Catat biaya operasional',
    'private.create': 'Catat prive',
    'transfers.create': 'Catat transfer internal',
    'obligations.manage': 'Catat piutang awal dan pinjaman',
    'suppliers.pay': 'Kelola tagihan dan pembayaran supplier (owner)',
    'money-correct': 'Sahkan koreksi pencatatan uang',
    'payments.create': 'Catat pembayaran penjualan',
    'replacements.create': 'Ajukan penggantian Bocor pelanggan',
    'replacements.approve': 'Sahkan penggantian Bocor pelanggan',
    'returns.approve': 'Sahkan retur/koreksi dan pengembalian uang',
    'prices.view': 'Lihat harga jual',
    'prices.update': 'Ubah harga jual',
    'capital.view': 'Lihat modal',
    'opening-stock.manage': 'Kelola saldo awal',
    'receipts.update': 'Catat penerimaan',
    'returns.update': 'Catat pengembalian',
    recover: 'Pulihkan dan tinjau konflik laporan',
    correct: 'Koreksi laporan dan penerimaan belum diproses',
    tasks: 'Tugas supir sendiri',
    approve: 'Sahkan keberangkatan dan penerimaan',
    close: 'Tindak lanjut dan tutup perjalanan',
    'classifications.manage': 'Kelola klasifikasi surat',
    view: 'Lihat',
    create: 'Tambah',
    update: 'Ubah',
    delete: 'Hapus',
    'reset-password': 'Atur ulang kata sandi',
    'activate-inactive-employee': 'Aktifkan akun milik pegawai tidak aktif',
};
export default function RoleForm({
    record,
    permissions,
}: {
    record: { id: string; name: string; permissions: string[] } | null;
    permissions: string[];
}) {
    const { form, submit, bind } = useValibotForm(createRoleSchema(permissions), {
        name: record?.name ?? '',
        permissions: record?.permissions ?? [],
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
                {permissionError && <FieldError id="permissions-error">{permissionError}</FieldError>}
                <FieldGroup
                    id="permissions"
                    tabIndex={-1}
                    aria-describedby={permissionError ? 'permissions-error' : undefined}
                    className="flex flex-col gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    {Object.entries(groups).map(([group, label]) => (
                        <FieldSet key={group} className="gap-0 rounded-md border border-border p-4">
                            <FieldLegend variant="label" className="mb-0 px-2">
                                {label}
                            </FieldLegend>
                            <FieldGroup className="flex-row flex-wrap gap-x-6 gap-y-2">
                                {permissions
                                    .filter((permission) => permission.startsWith(`${group}.`))
                                    .map((permission) => (
                                        <Field
                                            key={permission}
                                            orientation="horizontal"
                                            className="min-h-11 w-auto items-center rounded-md type-body-md transition-colors focus-within:bg-accent focus-within:outline-1 focus-within:outline-foreground hover:bg-accent hover:text-body"
                                        >
                                            <FieldLabel
                                                htmlFor={`permission-${permission}`}
                                                className="min-h-11 cursor-pointer gap-3 px-2 type-body-md"
                                            >
                                                <Checkbox
                                                    id={`permission-${permission}`}
                                                    checked={form.data.permissions.includes(permission)}
                                                    onCheckedChange={(checked) => {
                                                        form.clearErrors(
                                                            ...(Object.keys(form.errors).filter(
                                                                (key) =>
                                                                    key === 'permissions' ||
                                                                    key.startsWith('permissions.'),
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
                                                {permission === 'finance.correct'
                                                    ? 'Sahkan koreksi pencatatan uang'
                                                    : permission === 'stock.correct'
                                                      ? 'Sahkan koreksi stok aktual'
                                                      : actions[permission.split('.').slice(1).join('.')]}
                                            </FieldLabel>
                                        </Field>
                                    ))}
                            </FieldGroup>
                        </FieldSet>
                    ))}
                </FieldGroup>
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
