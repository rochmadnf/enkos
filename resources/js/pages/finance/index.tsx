import { useState } from 'react';
import * as v from 'valibot';
import { FormField } from '@/components/form-field';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingFilters, type ListingPage } from '@/components/resource-data-table';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FieldError } from '@/components/ui/field';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { FinanceFilterSchema, FinanceMonthSchema } from '@/schemas/finance';
import { index, create, show, obligation, documents } from '@/routes/finance';
import { edit as paymentEdit } from '@/routes/partner-payments';
import { show as saleShow } from '@/routes/counter-sales';
import type { AppLayoutProps } from '@/types/ui';
import { DateField, money, financeLabels } from './components';

type Movement = {
    payment_id: string | null;
    id: number;
    account: string;
    occurred_date: string;
    amount: string;
    category: string;
    method: string;
    actor: string;
    transaction_id: string | null;
    sale_id: string | null;
};
type Obligation = {
    id: string;
    kind: string;
    reference: string;
    party: string;
    date: string;
    due_date: string | null;
    amount: string;
    principal: string;
    paid: string;
    outstanding: string;
    status: string;
};
type Report = {
    expenses: { name: string; amount: string }[];
    accounts: {
        id: string;
        name: string;
        active: boolean;
        cutoff_date: string | null;
        beginning: string | null;
        balance: string | null;
        negative: boolean;
    }[];
    combined: string | null;
    incoming: string;
    outgoing: string;
    flows: { category: string; incoming: string; outgoing: string }[];
    receivables: { id: string; partner: string; due_date: string | null; outstanding: string }[];
    obligations: Obligation[];
};
export default function Finance({
    filters,
    resources,
    report,
}: {
    filters: ListingFilters & { start_date: string; end_date: string };
    resources: ListingPage<Movement>;
    report: Report;
}) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Keuangan', href: index() }] });
    const { auth } = usePage().props;
    const [filterFailure, setFilterFailure] = useState('');
    const [month, setMonth] = useState(filters.end_date.slice(0, 7));
    const { form } = useValibotForm(FinanceFilterSchema, {
        start_date: filters.start_date,
        end_date: filters.end_date,
    });
    const helper = createDataTableColumnHelper<Movement>();
    const columns = helper.columns([
        helper.accessor('occurred_date', { header: 'Tanggal' }),
        helper.accessor('account', { header: 'Kas/rekening' }),
        helper.accessor('category', {
            header: 'Jenis',
            cell: ({ row }) => financeLabels[row.original.category] ?? row.original.category,
        }),
        helper.accessor('amount', { header: 'Uang masuk / keluar', cell: ({ row }) => money(row.original.amount) }),
        helper.accessor('method', {
            header: 'Metode',
            cell: ({ row }) => (row.original.method === 'cash' ? 'Tunai' : 'Transfer'),
        }),
        helper.accessor('actor', { header: 'Pencatat' }),
        helper.display({
            id: 'actions',
            header: 'Dokumen',
            cell: ({ row }) =>
                row.original.payment_id && auth.can['finance.correct'] ? (
                    <Link className="type-link underline" href={paymentEdit(row.original.payment_id)}>
                        Koreksi pembayaran
                    </Link>
                ) : row.original.transaction_id ? (
                    <Link className="type-link underline" href={show(row.original.transaction_id)}>
                        Detail
                    </Link>
                ) : row.original.sale_id && auth.can['sales.view'] ? (
                    <Link className="type-link underline" href={saleShow(row.original.sale_id)}>
                        Penjualan
                    </Link>
                ) : (
                    '—'
                ),
        }),
    ]);
    const totalDebt = report.obligations
        .filter((row) => row.kind === 'supplier')
        .reduce((sum, row) => sum + Number(row.outstanding), 0);
    const totalReceivable =
        report.receivables.reduce((sum, row) => sum + Number(row.outstanding), 0) +
        report.obligations
            .filter((row) => row.kind === 'receivable')
            .reduce((sum, row) => sum + Number(row.outstanding), 0);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Keuangan & Cash Flow" />
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="type-display-lg">Keuangan & Cash Flow</h1>
                <Button render={<Link href={create()} />} nativeButton={false}>
                    Pencatatan keuangan
                </Button>
            </div>
            <Button variant="outline" className="self-start" render={<Link href={documents()} />} nativeButton={false}>
                Dokumen aktif dan dibatalkan
            </Button>
            <form
                noValidate
                aria-busy={form.processing}
                className="grid gap-4 rounded-xl border border-border p-4 md:grid-cols-3 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    const result = validate(FinanceFilterSchema, form.data);
                    form.clearErrors();
                    if (!result.success) {
                        form.setError(result.errors);
                        focusFirstError(result.errors);
                        return;
                    }
                    setFilterFailure('');
                    form.get(index.url(), {
                        onNetworkError: () => {
                            setFilterFailure('Laporan gagal dimuat. Isian periode tetap tersedia; coba lagi.');
                            return false;
                        },
                    });
                }}
            >
                <FormField
                    id="report_month"
                    name="report_month"
                    type="month"
                    label="Pilih bulan (opsional)"
                    value={month}
                    disabled={form.processing}
                    onChange={(event) => {
                        setMonth(event.target.value);
                        const result = v.safeParse(FinanceMonthSchema, event.target.value);
                        if (!result.success) return;
                        const [year, selectedMonth] = result.output.split('-').map(Number);
                        const lastDay = new Date(year, selectedMonth, 0).getDate();
                        form.setData({ start_date: `${result.output}-01`, end_date: `${result.output}-${lastDay}` });
                    }}
                />
                <DateField
                    id="start_date"
                    title="Tanggal awal"
                    value={form.data.start_date}
                    onChange={(value) => form.setData('start_date', value)}
                    error={form.errors.start_date}
                    disabled={form.processing}
                />
                <DateField
                    id="end_date"
                    title="Tanggal akhir"
                    value={form.data.end_date}
                    onChange={(value) => form.setData('end_date', value)}
                    error={form.errors.end_date}
                    disabled={form.processing}
                />
                <div className="flex flex-wrap items-end gap-4">
                    <Button type="submit" disabled={form.processing}>
                        Terapkan periode
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={() => {
                            const end = new Date(`${form.data.end_date}T12:00:00`);
                            form.setData(
                                'start_date',
                                `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-01`,
                            );
                        }}
                    >
                        Awal bulan
                    </Button>
                </div>
                {filterFailure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {filterFailure}
                    </p>
                )}
                {form.hasErrors && <FieldError>Periksa periode laporan.</FieldError>}
            </form>
            <p className="type-body-sm text-muted-foreground">
                Saldo uang, utang, piutang dan pinjaman dihitung terpisah. HPP/laba belum tersedia. Koreksi menyajikan
                ulang periode terkait sesuai versi aktif.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
                {[
                    [
                        'Saldo gabungan akhir',
                        report.combined === null ? 'Belum direkonsiliasi lengkap' : money(report.combined),
                    ],
                    ['Piutang Mitra akhir', money(totalReceivable)],
                    ['Utang supplier akhir', money(totalDebt)],
                ].map(([label, value]) => (
                    <Card key={label}>
                        <CardHeader>
                            <CardTitle>{label}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="type-title-md">{value}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Saldo kas dan rekening</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Kas/rekening</TableHead>
                                <TableHead>Cutoff</TableHead>
                                <TableHead>Saldo awal periode</TableHead>
                                <TableHead>Saldo akhir periode</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {report.accounts.map((account) => (
                                <TableRow key={account.id}>
                                    <TableCell>
                                        {account.name}
                                        {!account.active && ' (Tidak Aktif)'}
                                    </TableCell>
                                    <TableCell>{account.cutoff_date ?? 'Belum ditetapkan'}</TableCell>
                                    <TableCell>
                                        {account.beginning === null ? 'Belum tersedia' : money(account.beginning)}
                                    </TableCell>
                                    <TableCell>
                                        {account.balance === null ? 'Belum direkonsiliasi' : money(account.balance)}{' '}
                                        {account.negative && (
                                            <Badge
                                                variant="outline"
                                                className="border-warning bg-warning/15 text-foreground"
                                            >
                                                Saldo negatif
                                            </Badge>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!report.accounts.length && (
                                <TableRow>
                                    <TableCell colSpan={4}>
                                        Belum ada kas/rekening. Tambahkan sumber uang dan rekonsiliasi saldo awal.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Cash Flow aktual selama periode</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    <p className="type-body-sm">
                        Transfer internal dikecualikan; biaya transfer tetap pengeluaran. Saldo awal bukan pendapatan
                        dan perubahan kas bukan laba. Mutasi sebelum cutoff tetap dapat dilihat pada histori periode
                        asal.
                    </p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Kelompok</TableHead>
                                <TableHead>Masuk</TableHead>
                                <TableHead>Keluar</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {report.flows.map((flow) => (
                                <TableRow key={flow.category}>
                                    <TableCell>{financeLabels[flow.category] ?? flow.category}</TableCell>
                                    <TableCell>{money(flow.incoming)}</TableCell>
                                    <TableCell>{money(flow.outgoing)}</TableCell>
                                </TableRow>
                            ))}
                            {!report.flows.length && (
                                <TableRow>
                                    <TableCell colSpan={3}>Belum ada arus uang pada periode ini.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                    <p className="type-caption">
                        Masuk {money(report.incoming)} · Keluar {money(report.outgoing)} · Perubahan kas eksternal{' '}
                        {money(Number(report.incoming) - Number(report.outgoing))}
                    </p>
                </CardContent>
            </Card>
            {report.expenses.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Rincian biaya per kategori</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Kategori biaya</TableHead>
                                    <TableHead>Pengeluaran aktual</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {report.expenses.map((row) => (
                                    <TableRow key={row.name}>
                                        <TableCell>{row.name}</TableCell>
                                        <TableCell>{money(row.amount)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}
            <h2 className="type-title-md">Buku kas masuk dan keluar</h2>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={index.url({ query: { start_date: filters.start_date, end_date: filters.end_date } })}
                filters={filters}
                inlineFeedback
                caption="Buku kas aktual"
                placeholder="Cari nama kas/rekening"
            />
            <Card>
                <CardHeader>
                    <CardTitle>Piutang dari penjualan sampai akhir periode</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Mitra</TableHead>
                                <TableHead>Jatuh tempo</TableHead>
                                <TableHead>Sisa tagihan</TableHead>
                                <TableHead>Dokumen</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {report.receivables.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell>{row.partner}</TableCell>
                                    <TableCell>{row.due_date ?? '—'}</TableCell>
                                    <TableCell>{money(row.outstanding)}</TableCell>
                                    <TableCell>
                                        {auth.can['sales.view'] ? (
                                            <Link className="type-link underline" href={saleShow(row.id)}>
                                                Tagihan
                                            </Link>
                                        ) : (
                                            '—'
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!report.receivables.length && (
                                <TableRow>
                                    <TableCell colSpan={4}>Tidak ada piutang penjualan.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Utang supplier, piutang awal dan pinjaman</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Referensi / pihak</TableHead>
                                <TableHead>Jenis</TableHead>
                                <TableHead>Jatuh tempo</TableHead>
                                <TableHead>Tagihan / perjanjian</TableHead>
                                <TableHead>Pokok aktual</TableHead>
                                <TableHead>Dibayar / dikembalikan</TableHead>
                                <TableHead>Sisa</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {report.obligations.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell>
                                        <Link className="type-link underline" href={obligation(row.id)}>
                                            {row.reference}
                                        </Link>
                                        <p className="type-body-sm text-muted-foreground">{row.party}</p>
                                    </TableCell>
                                    <TableCell>
                                        {row.kind === 'supplier' ? 'Utang supplier' : financeLabels[row.kind]}
                                    </TableCell>
                                    <TableCell>{row.due_date ?? '—'}</TableCell>
                                    <TableCell>{money(row.amount)}</TableCell>
                                    <TableCell>{money(row.principal)}</TableCell>
                                    <TableCell>{money(row.paid)}</TableCell>
                                    <TableCell>{money(row.outstanding)}</TableCell>
                                    <TableCell>{row.status}</TableCell>
                                </TableRow>
                            ))}
                            {!report.obligations.length && (
                                <TableRow>
                                    <TableCell colSpan={8}>
                                        Belum ada tagihan atau pinjaman yang dicatat manual.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
Finance.layout = { title: 'Keuangan & Cash Flow' };
