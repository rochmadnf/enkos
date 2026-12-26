import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/ui/button';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { index, show, openings, edit } from '@/routes/cash-accounts';
import { money, financeLabels } from '@/pages/finance/components';
import { formatDate } from '@/pages/purchases/components';
import type { AppLayoutProps } from '@/types/ui';
import type { CashAccountRecord } from './index';
import { OpeningForm } from './opening-form';
type Movement = {
    id: number;
    occurred_date: string;
    category: string;
    method: string;
    amount: string;
    actor: string | null;
};
export default function CashAccountShow({
    record,
    resources,
    filters,
}: {
    record: CashAccountRecord;
    resources: ListingPage<Movement>;
    filters: ListingFilters;
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Kas & rekening', href: index() },
            { title: record.name, href: show(record.id) },
        ],
    });
    const helper = createDataTableColumnHelper<Movement>();
    const columns = helper.columns([
        helper.accessor('occurred_date', {
            header: 'Tanggal',
            cell: ({ row }) => formatDate(row.original.occurred_date),
        }),
        helper.accessor('category', {
            header: 'Jenis',
            cell: ({ row }) => financeLabels[row.original.category] ?? row.original.category,
        }),
        helper.accessor('amount', { header: 'Uang masuk / keluar', cell: ({ row }) => money(row.original.amount) }),
        helper.accessor('method', {
            header: 'Metode',
            cell: ({ row }) => (row.original.method === 'cash' ? 'Tunai' : 'Transfer'),
        }),
        helper.accessor('actor', {
            header: 'Pencatat',
            cell: ({ row }) => row.original.actor ?? 'Pengguna tidak tersedia',
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={record.name} />
            <div className="flex items-center gap-4">
                <BackButton href={index()} />
                <h1 className="type-display-lg">{record.name}</h1>
            </div>
            <p className="type-body-sm text-muted-foreground">
                {record.type === 'cash' ? 'Kas tunai' : 'Rekening bank'} · {record.is_active ? 'Aktif' : 'Tidak aktif'}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
                <section className="rounded-xl border border-border p-4 md:p-5">
                    <h2 className="type-caption">Saldo awal yang berlaku</h2>
                    <p className="type-display-xl">
                        {record.opening_amount == null ? 'Belum tersedia' : money(record.opening_amount)}
                    </p>
                    <p className="type-body-sm text-muted-foreground">
                        {record.cutoff_date ? `Berlaku awal ${formatDate(record.cutoff_date)}` : 'Belum direkonsiliasi'}
                    </p>
                </section>
                <section className="rounded-xl border border-border p-4 md:p-5">
                    <h2 className="type-caption">Saldo saat ini</h2>
                    <p className="type-display-xl">
                        {record.balance == null ? 'Belum tersedia' : money(record.balance)}
                    </p>
                    {record.negative && (
                        <p role="status" className="type-body-sm text-destructive">
                            Saldo negatif. Periksa mutasi dan dasar rekonsiliasi.
                        </p>
                    )}
                </section>
            </div>
            {record.balance == null && (
                <p role="status" className="rounded-xl border border-border bg-muted p-4 type-body-sm">
                    Saldo belum diketahui. Tetapkan saldo awal untuk menghitung saldo rekening.
                </p>
            )}
            <div className="flex flex-wrap gap-4">
                <Button variant="outline" render={<Link href={openings(record.id)} />} nativeButton={false}>
                    Riwayat saldo awal
                </Button>
                {auth.can['cash-accounts.manage'] && (
                    <Button variant="warning" render={<Link href={edit(record.id)} />} nativeButton={false}>
                        Ubah rekening dan penerima pembayaran
                    </Button>
                )}
            </div>
            <section className="flex min-w-0 flex-col gap-4">
                <h2 className="type-title-md">Riwayat mutasi</h2>
                <p className="type-body-sm text-muted-foreground">
                    Mutasi sebelum tanggal saldo awal tetap terlihat, tetapi tidak ditambahkan kembali ke saldo saat
                    ini.
                </p>
                <ResourceDataTable
                    data={resources.data}
                    meta={resources.meta}
                    columns={columns}
                    getRowId={(row) => String(row.id)}
                    url={show.url(record.id)}
                    filters={filters}
                    caption="Mutasi kas/rekening"
                    placeholder="Cari pencatat atau jenis mutasi"
                    reloadProps={['filters', 'record']}
                    inlineFeedback
                />
            </section>
            <section className="rounded-xl border border-border p-4 md:p-5">
                <h2 className="type-title-md">Pengguna penerima pembayaran</h2>
                <p className="type-body-sm text-muted-foreground">
                    Khusus pembayaran penjualan dan Mitra. Tindakan keuangan lain mengikuti izin masing-masing.
                </p>
                <p className="type-body-sm">
                    {record.users?.map((user) => user.label).join(', ') || 'Belum ada pengguna yang ditetapkan.'}
                </p>
            </section>
            {auth.can['finance.openings.manage'] && (
                <OpeningForm key={`${record.id}-${record.opening_id}`} record={record} />
            )}
        </div>
    );
}
CashAccountShow.layout = { title: 'Kas & rekening' };
