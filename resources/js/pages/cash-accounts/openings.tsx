import { setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { index, show, openings } from '@/routes/cash-accounts';
import { money } from '@/pages/finance/components';
import { formatDate } from '@/pages/purchases/components';
import type { AppLayoutProps } from '@/types/ui';
import type { CashAccountRecord } from './index';
type Opening = {
    id: number;
    cutoff_date: string;
    amount: string;
    reason: string;
    actor: string | null;
    created_at: string;
    created_label?: string;
    is_current?: boolean;
};
export default function CashAccountOpenings({
    record,
    resources,
    filters,
}: {
    record: CashAccountRecord;
    resources: ListingPage<Opening>;
    filters: ListingFilters;
}) {
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Kas & rekening', href: index() },
            { title: record.name, href: show(record.id) },
            { title: 'Riwayat saldo awal', href: openings(record.id) },
        ],
    });
    const helper = createDataTableColumnHelper<Opening>();
    const columns = helper.columns([
        helper.accessor('cutoff_date', {
            header: 'Berlaku awal hari',
            cell: ({ row }) => formatDate(row.original.cutoff_date),
        }),
        helper.accessor('amount', { header: 'Saldo awal', cell: ({ row }) => money(row.original.amount) }),
        helper.display({
            id: 'version',
            header: 'Versi',
            cell: ({ row }) => (row.original.is_current ? 'Berlaku pada tanggal ini' : 'Digantikan koreksi'),
        }),
        helper.accessor('reason', { header: 'Dasar rekonsiliasi' }),
        helper.accessor('actor', {
            header: 'Pencatat',
            cell: ({ row }) => row.original.actor ?? 'Pengguna tidak tersedia',
        }),
        helper.accessor('created_at', {
            header: 'Waktu pencatatan',
            cell: ({ row }) =>
                row.original.created_label ??
                new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
                    new Date(
                        row.original.created_at.replace(' ', 'T') +
                            (/Z|[+-]\d\d:\d\d$/.test(row.original.created_at) ? '' : 'Z'),
                    ),
                ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={`Riwayat saldo awal — ${record.name}`} />
            <div className="flex items-center gap-4">
                <BackButton href={show(record.id)} />
                <h1 className="type-display-lg">Riwayat saldo awal · {record.name}</h1>
            </div>
            <p className="type-body-sm text-muted-foreground">
                Seluruh penetapan dan koreksi tetap tersimpan, termasuk tanggal berlaku, alasan, pencatat, dan waktu
                pencatatan.
            </p>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={openings.url(record.id)}
                filters={filters}
                caption="Riwayat saldo awal rekening"
                placeholder="Cari dasar rekonsiliasi atau pencatat"
                inlineFeedback
            />
        </div>
    );
}
CashAccountOpenings.layout = { title: 'Kas & rekening' };
