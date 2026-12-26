import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { money } from '@/pages/finance/components';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { TableActionButton } from '@/components/table-action-button';
import { Badge } from '@/components/ui/badge';
import { index, create, edit, show } from '@/routes/cash-accounts';
import type { AppLayoutProps } from '@/types/ui';

export type CashAccountRecord = {
    id: string;
    revision?: number;
    balance?: string | null;
    beginning?: string | null;
    opening_amount?: string | null;
    cutoff_date?: string | null;
    basis_date?: string | null;
    opening_id?: number;
    negative?: boolean;
    name: string;
    type: 'cash' | 'bank';
    is_active: boolean;
    users?: { id: string; label: string }[];
};

export default function CashAccounts({
    resources,
    filters,
    summary,
}: {
    resources: ListingPage<CashAccountRecord>;
    filters: ListingFilters;
    summary?: { verified_balance: string; verified_count: number; total_count: number; incomplete_count: number };
}) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Kas & rekening', href: index() }] });
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<CashAccountRecord>();
    const columns = helper.columns([
        helper.accessor('name', { header: 'Nama kas/rekening' }),
        helper.accessor('type', {
            header: 'Jenis',
            cell: ({ row }) => (row.original.type === 'cash' ? 'Kas tunai' : 'Rekening bank'),
        }),
        ...(summary
            ? [
                  helper.accessor('balance', {
                      header: 'Saldo saat ini',
                      cell: ({ row }) =>
                          row.original.balance == null ? 'Belum tersedia' : money(row.original.balance),
                  }),
                  helper.display({
                      id: 'reconciliation',
                      header: 'Rekonsiliasi',
                      cell: ({ row }) => (
                          <Badge variant="secondary">
                              {row.original.balance == null
                                  ? 'Perlu saldo awal'
                                  : row.original.negative
                                    ? 'Saldo negatif'
                                    : 'Sudah ditetapkan'}
                          </Badge>
                      ),
                  }),
              ]
            : []),
        helper.accessor('is_active', {
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Tidak Aktif'}</Badge>,
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <div className="flex flex-wrap items-center gap-2">
                    {auth.can['finance.view'] && (
                        <Button variant="link" render={<Link href={show(row.original.id)} />} nativeButton={false}>
                            Lihat detail
                        </Button>
                    )}
                    {auth.can['cash-accounts.manage'] && (
                        <TableActionButton
                            icon={PencilEdit01Icon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            href={edit(row.original.id)}
                        />
                    )}
                </div>
            ),
        }),
    ]);
    return (
        <div className="flex flex-col gap-4">
            <AppHead title="Kas & rekening" />
            <h1 className="type-display-lg">Kas & rekening</h1>
            <p className="type-body-sm text-muted-foreground">
                Lihat saldo, telusuri mutasi, dan atur pengguna penerima pembayaran penjualan dan Mitra.
            </p>
            {summary && (
                <>
                    <div className="grid gap-4 md:grid-cols-2">
                        <section className="rounded-xl border border-border p-4 md:p-5">
                            <h2 className="type-caption">Saldo terverifikasi</h2>
                            <p className="type-display-xl">{money(summary.verified_balance)}</p>
                            <p className="type-body-sm text-muted-foreground">
                                {summary.verified_count} dari {summary.total_count} kas/rekening memiliki saldo awal
                                yang berlaku.
                            </p>
                        </section>
                        <section className="rounded-xl border border-border p-4 md:p-5">
                            <h2 className="type-caption">Perlu rekonsiliasi</h2>
                            <p className="type-display-xl">{summary.incomplete_count} rekening</p>
                        </section>
                    </div>
                    {summary.incomplete_count > 0 && (
                        <div role="status" className="rounded-xl border border-border bg-muted p-4 md:p-5">
                            <h2 className="type-title-md">Saldo gabungan belum lengkap</h2>
                            <p className="type-body-sm">
                                Tetapkan saldo awal rekening yang belum tersedia agar seluruh rekening masuk dalam saldo
                                gabungan.
                            </p>
                        </div>
                    )}
                </>
            )}
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => row.id}
                url={index.url()}
                filters={filters}
                caption="Daftar kas dan rekening"
                placeholder="Cari nama kas/rekening"
                reloadProps={['filters', 'summary']}
                inlineFeedback
                toolbar={({ applyFilters, isLoading }) => (
                    <>
                        <Select
                            id="status"
                            label="Status kas/rekening"
                            value={filters.status ?? ''}
                            disabled={isLoading}
                            options={[
                                { value: '', label: 'Semua status' },
                                { value: 'active', label: 'Aktif' },
                                { value: 'inactive', label: 'Tidak aktif' },
                            ]}
                            onChange={(status) => applyFilters({ status })}
                        />
                        {auth.can['cash-accounts.manage'] && (
                            <DataTableCreateButton href={create()} label="Tambah kas/rekening" />
                        )}
                    </>
                )}
            />
        </div>
    );
}
CashAccounts.layout = { title: 'Kas & rekening' };
