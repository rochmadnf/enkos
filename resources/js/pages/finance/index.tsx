import { useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { ResourceDataTable, type ListingFilters, type ListingPage } from '@/components/resource-data-table';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import type { OptionRoute } from '@/lib/remote-options';
import { FinanceFilterSchema, type FinancePeriod } from '@/schemas/finance';
import { index, create, show, documents, options } from '@/routes/finance';
import { index as obligationIndex } from '@/routes/finance/obligations';
import { show as accountShow } from '@/routes/cash-accounts';
import { show as paymentShow } from '@/routes/partner-payments';
import { show as saleShow } from '@/routes/counter-sales';
import type { AppLayoutProps } from '@/types/ui';
import { formatDate } from '@/pages/purchases/components';
import { DateField, money, financeLabels, type Choice } from './components';

type Movement = {
    payment_id: string | null;
    id: number;
    account_id?: string;
    account: string;
    occurred_date: string;
    amount: string;
    category: string;
    method: string;
    actor: string;
    transaction_id: string | null;
    sale_id: string | null;
};
type Account = {
    id: string;
    name: string;
    active: boolean;
    cutoff_date: string | null;
    basis_date?: string | null;
    beginning: string | null;
    balance: string | null;
    negative: boolean;
    established_during_period?: boolean;
    adjustment_total?: string;
    adjustments?: { id: number; date: string; amount: string; reason: string }[];
};
type Report = {
    accounts: Account[];
    expenses: { name: string; amount: string }[];
    flows: { category: string; incoming: string; outgoing: string }[];
    combined: string | null;
    beginning?: string | null;
    verified_balance?: string;
    unreconciled_count?: number;
    coverage_start?: string | null;
    coverage_end?: string | null;
    adjustment_total?: string;
    transfer_net?: string;
    incoming: string;
    outgoing: string;
    receivables?: { id: string; partner: string; due_date: string | null; outstanding: string }[];
    obligations?: {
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
    }[];
};
type Filters = Pick<ListingFilters, 'keyword' | 'page' | 'per_page'> & {
    period?: FinancePeriod;
    start_date: string | null;
    end_date: string | null;
    account_id?: string;
};
const accountRoute: OptionRoute = (query) => options.url({ query: { ...query, kind: 'report_accounts' } });
const balance = (value: string | null | undefined) => (value == null ? 'Belum diketahui' : money(value));

export default function Finance({
    filters,
    resources,
    report,
    selectedAccount = null,
}: {
    filters: Filters;
    resources: ListingPage<Movement>;
    report: Report;
    selectedAccount?: Choice | null;
}) {
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Keuangan', href: index() },
            { title: 'Arus Kas', href: index() },
        ],
    });
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<Movement>();
    const columns = helper.columns([
        helper.accessor('occurred_date', {
            header: 'Tanggal',
            cell: ({ row }) => formatDate(row.original.occurred_date),
        }),
        helper.accessor('account', {
            header: 'Kas/rekening',
            cell: ({ row }) =>
                row.original.account_id ? (
                    <Link className="type-link underline" href={accountShow(row.original.account_id)}>
                        {row.original.account}
                    </Link>
                ) : (
                    row.original.account
                ),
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
        helper.accessor('actor', { header: 'Pencatat' }),
        helper.display({
            id: 'document',
            header: 'Dokumen',
            cell: ({ row }) =>
                row.original.payment_id ? (
                    <Link className="type-link underline" href={paymentShow(row.original.payment_id)}>
                        Bukti penerimaan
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
    const accountHelper = createDataTableColumnHelper<Account>();
    const accountsTable = useDataTable({
        data: report.accounts,
        columns: accountHelper.columns([
            accountHelper.accessor('name', {
                header: 'Kas/rekening',
                cell: ({ row }) => (
                    <div className="flex flex-col gap-1">
                        <Link className="type-link underline" href={accountShow(row.original.id)}>
                            {row.original.name}
                        </Link>
                        {!row.original.active && (
                            <span className="type-caption-sm text-muted-foreground">Tidak aktif</span>
                        )}
                    </div>
                ),
            }),
            accountHelper.accessor('beginning', {
                header: 'Saldo awal periode',
                cell: ({ row }) => balance(row.original.beginning),
            }),
            accountHelper.display({
                id: 'adjustment',
                header: 'Penyesuaian',
                cell: ({ row }) => money(row.original.adjustment_total ?? '0'),
            }),
            accountHelper.accessor('balance', {
                header: 'Saldo akhir periode',
                cell: ({ row }) => (
                    <div className="flex flex-col gap-1">
                        <span>{balance(row.original.balance)}</span>
                        {row.original.negative && <Badge variant="secondary">Saldo negatif</Badge>}
                    </div>
                ),
            }),
            accountHelper.display({
                id: 'basis',
                header: 'Dasar rekonsiliasi',
                cell: ({ row }) =>
                    row.original.basis_date ? (
                        <div className="flex flex-col gap-1">
                            <span>Mulai {formatDate(row.original.basis_date)}</span>
                            {row.original.beginning === null && (
                                <span className="type-caption-sm text-muted-foreground">
                                    Saldo awal periode belum diketahui
                                </span>
                            )}
                        </div>
                    ) : (
                        <Badge variant="secondary">Belum direkonsiliasi</Badge>
                    ),
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
    });
    const flowHelper = createDataTableColumnHelper<Report['flows'][number]>();
    const flowsTable = useDataTable({
        data: report.flows,
        columns: flowHelper.columns([
            flowHelper.accessor('category', {
                header: 'Kategori',
                cell: ({ row }) => financeLabels[row.original.category] ?? row.original.category,
            }),
            flowHelper.accessor('incoming', { header: 'Penerimaan', cell: ({ row }) => money(row.original.incoming) }),
            flowHelper.accessor('outgoing', { header: 'Pengeluaran', cell: ({ row }) => money(row.original.outgoing) }),
        ]),
        getRowId: (row) => row.category,
        manualPagination: true,
    });
    const expenseHelper = createDataTableColumnHelper<Report['expenses'][number]>();
    const expensesTable = useDataTable({
        data: report.expenses,
        columns: expenseHelper.columns([
            expenseHelper.accessor('name', { header: 'Kategori biaya' }),
            expenseHelper.accessor('amount', { header: 'Pengeluaran', cell: ({ row }) => money(row.original.amount) }),
        ]),
        getRowId: (row) => row.name,
        manualPagination: true,
    });
    const period = filters.period ?? 'date_range';
    const start = report.coverage_start ?? filters.start_date;
    const end = report.coverage_end ?? filters.end_date;
    const adjustments = report.accounts.flatMap((account) =>
        (account.adjustments ?? []).map((row) => ({ ...row, account: account.name })),
    );
    const tableFilters = { ...filters, start_date: filters.start_date ?? '', end_date: filters.end_date ?? '' };
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Arus Kas" />
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <h1 className="type-display-lg">Arus Kas</h1>
                    <p className="type-body-sm text-muted-foreground">
                        Penerimaan dan pengeluaran aktual, serta saldo uang usaha pada periode yang dipilih.
                    </p>
                </div>
                <div className="flex flex-wrap gap-4">
                    {auth.can['finance.transfers.create'] && (
                        <Button
                            variant="outline"
                            render={<Link href={create({ query: { operation: 'transaction', kind: 'transfer' } })} />}
                            nativeButton={false}
                        >
                            Transfer internal
                        </Button>
                    )}
                    {auth.can['finance.expenses.create'] && (
                        <Button
                            render={<Link href={create({ query: { operation: 'transaction', kind: 'expense' } })} />}
                            nativeButton={false}
                        >
                            Catat pengeluaran
                        </Button>
                    )}
                </div>
            </div>
            <CashFlowFilters key={JSON.stringify(filters)} filters={tableFilters} selectedAccount={selectedAccount} />
            <p className="type-body-sm" role="status">
                {period === 'all'
                    ? 'Seluruh periode'
                    : period === 'current_month'
                      ? 'Bulan berjalan'
                      : 'Rentang tanggal'}
                {start && end ? ` · ${formatDate(start)}–${formatDate(end)}` : ' · Belum ada histori'}. Cakupan:{' '}
                {selectedAccount?.label ?? 'Seluruh rekening'}
                {filters.keyword ? ` dengan nama “${filters.keyword}”` : ''}.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
                {[
                    ['Penerimaan eksternal', report.incoming],
                    ['Pengeluaran eksternal', report.outgoing],
                    ['Perubahan kas bersih', String(Number(report.incoming) - Number(report.outgoing))],
                ].map(([title, value]) => (
                    <Card key={title}>
                        <CardHeader>
                            <CardTitle>{title}</CardTitle>
                        </CardHeader>
                        <CardContent className="type-display-xl tabular-nums">{money(value)}</CardContent>
                    </Card>
                ))}
            </div>
            {!report.accounts.length ? (
                <p className="rounded-xl border border-border p-4 type-body-sm">
                    Tidak ada rekening yang sesuai pencarian atau filter.
                </p>
            ) : (
                report.combined === null && (
                    <div
                        role="status"
                        className="flex flex-col gap-2 rounded-xl border border-border bg-muted p-4 md:p-5"
                    >
                        <h2 className="type-title-md">Saldo gabungan belum lengkap</h2>
                        <p className="type-body-sm">
                            {report.unreconciled_count ??
                                report.accounts.filter((account) => account.balance === null).length}{' '}
                            rekening belum direkonsiliasi. Subtotal terverifikasi{' '}
                            {money(
                                report.verified_balance ??
                                    report.accounts.reduce((sum, account) => sum + Number(account.balance ?? 0), 0),
                            )}{' '}
                            hanya mencakup rekening dengan dasar saldo yang memadai.
                        </p>
                    </div>
                )
            )}
            <section className="flex min-w-0 flex-col gap-4">
                <h2 className="type-title-md">Dari saldo awal ke saldo akhir</h2>
                <DataTable
                    table={accountsTable}
                    caption="Rekonsiliasi saldo per rekening"
                    emptyMessage="Belum ada rekening dalam cakupan laporan."
                />
                <dl className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2 md:p-5 lg:grid-cols-3">
                    {[
                        ['Saldo awal periode', balance(report.beginning)],
                        ['Perubahan kas bersih', money(Number(report.incoming) - Number(report.outgoing))],
                        ['Transfer internal bersih', money(report.transfer_net ?? '0')],
                        ['Penyesuaian rekonsiliasi', money(report.adjustment_total ?? '0')],
                        ['Saldo akhir periode', balance(report.combined)],
                    ].map(([label, value]) => (
                        <div key={label}>
                            <dt className="type-body-sm text-muted-foreground">{label}</dt>
                            <dd className="type-title-md tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
                {report.accounts.some((account) => account.beginning === null) && (
                    <p className="type-body-sm text-muted-foreground">
                        Dasar saldo sebagian rekening belum tersedia pada awal periode. Mutasi sebelum dasar saldo tetap
                        ditampilkan; saldo awal dan rekonsiliasi gabungan belum dapat dipastikan.
                    </p>
                )}
            </section>
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted p-4 md:p-5">
                <h2 className="type-title-md">Transfer internal bukan penerimaan atau pengeluaran eksternal</h2>
                <p className="type-body-sm">
                    Pokok transfer tampil pada mutasi sumber dan tujuan. Pada gabungan seluruh rekening kedua sisi
                    saling meniadakan; pada sebagian rekening selisihnya tampil sebagai transfer internal bersih. Biaya
                    transfer tetap termasuk pengeluaran.
                </p>
            </div>
            {adjustments.length > 0 && (
                <section className="flex flex-col gap-4">
                    <h2 className="type-title-md">Penyesuaian rekonsiliasi</h2>
                    {adjustments.map((row) => (
                        <div key={row.id} className="rounded-xl border border-border p-4 md:p-5">
                            <p className="type-caption">
                                {row.account} · {formatDate(row.date)} · {money(row.amount)}
                            </p>
                            <p className="type-body-sm text-muted-foreground">
                                {row.reason}. Penyesuaian saldo, bukan penerimaan atau pengeluaran.
                            </p>
                        </div>
                    ))}
                </section>
            )}
            <section className="flex min-w-0 flex-col gap-4">
                <h2 className="type-title-md">Rincian kategori arus kas</h2>
                <DataTable
                    table={flowsTable}
                    caption="Penerimaan dan pengeluaran menurut kategori"
                    emptyMessage="Belum ada penerimaan atau pengeluaran pada periode ini."
                />
            </section>
            {report.expenses.length > 0 && (
                <section className="flex min-w-0 flex-col gap-4">
                    <h2 className="type-title-md">Rincian biaya operasional</h2>
                    <DataTable table={expensesTable} caption="Biaya operasional menurut kategori" />
                </section>
            )}
            <section className="flex min-w-0 flex-col gap-4">
                <h2 className="type-title-md">Mutasi rekening</h2>
                <ResourceDataTable
                    data={resources.data}
                    meta={resources.meta}
                    columns={columns}
                    getRowId={(row) => String(row.id)}
                    url={index.url()}
                    filters={tableFilters}
                    filterSchema={FinanceFilterSchema}
                    reloadProps={['filters', 'report', 'selectedAccount']}
                    caption="Mutasi rekening dalam periode aktif"
                    placeholder="Cari nama kas/rekening"
                    inlineFeedback
                />
            </section>
            <div className="flex flex-wrap gap-4">
                <Button variant="outline" render={<Link href={obligationIndex()} />} nativeButton={false}>
                    Utang & Piutang
                </Button>
                <Button variant="outline" render={<Link href={documents()} />} nativeButton={false}>
                    Dokumen aktif dan dibatalkan
                </Button>
                <Button variant="outline" render={<Link href={create()} />} nativeButton={false}>
                    Pencatatan keuangan lainnya
                </Button>
            </div>
        </div>
    );
}

function CashFlowFilters({ filters, selectedAccount }: { filters: ListingFilters; selectedAccount: Choice | null }) {
    const [account, setAccount] = useState(selectedAccount);
    const [failure, setFailure] = useState('');
    const { form } = useValibotForm(FinanceFilterSchema, {
        keyword: filters.keyword,
        page: filters.page,
        per_page: filters.per_page,
        period: (filters.period ?? 'current_month') as FinancePeriod,
        start_date: String(filters.start_date ?? ''),
        end_date: String(filters.end_date ?? ''),
        account_id: String(filters.account_id ?? ''),
    });
    const errors = form.errors as Record<string, string | undefined>;
    function apply(reset = false) {
        if (form.processing) return;
        const result = validate(
            FinanceFilterSchema,
            reset ? { period: 'current_month', per_page: filters.per_page, page: 1 } : { ...form.data, page: 1 },
        );
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        setFailure('');
        form.transform(() => result.data);
        form.get(index.url(), {
            preserveScroll: true,
            onNetworkError: () => {
                setFailure('Laporan gagal dimuat. Isian tetap tersedia; coba lagi.');
                return false;
            },
            onHttpException: (response) => {
                if (response.status === 403 || response.status === 404) return;
                setFailure('Laporan gagal dimuat. Isian tetap tersedia; coba lagi.');
                return false;
            },
        });
    }
    return (
        <form
            noValidate
            aria-busy={form.processing}
            onSubmit={(event) => {
                event.preventDefault();
                apply();
            }}
            className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
        >
            <div className="grid items-start gap-4 md:grid-cols-2">
                <Field>
                    <FieldLabel htmlFor="period">Periode laporan</FieldLabel>
                    <Select
                        id="period"
                        label="Periode laporan"
                        value={form.data.period ?? 'current_month'}
                        options={[
                            { value: 'current_month', label: 'Bulan berjalan' },
                            { value: 'date_range', label: 'Rentang tanggal' },
                            { value: 'all', label: 'Seluruh periode' },
                        ]}
                        onChange={(value) => form.setData('period', value as FinancePeriod)}
                        disabled={form.processing}
                        invalid={!!errors.period}
                        describedBy="period-error"
                    />
                    {errors.period && <FieldError id="period-error">{errors.period}</FieldError>}
                </Field>
                <Field>
                    <FieldLabel htmlFor="account_id">Kas/rekening</FieldLabel>
                    <SearchableCombobox
                        id="account_id"
                        label="Kas/rekening"
                        value={account}
                        route={accountRoute}
                        getLabel={(item: Choice) => item.label}
                        onChange={(value) => {
                            setAccount(value);
                            form.setData('account_id', value?.id ?? '');
                        }}
                        disabled={form.processing}
                        invalid={!!errors.account_id}
                        describedBy="account_id-error account_id-help"
                    />
                    <p id="account_id-help" className="type-caption-sm text-muted-foreground">
                        Kosongkan untuk seluruh rekening, termasuk rekening historis yang tidak aktif.
                    </p>
                    {errors.account_id && <FieldError id="account_id-error">{errors.account_id}</FieldError>}
                </Field>
                {form.data.period === 'date_range' && (
                    <>
                        <DateField
                            id="start_date"
                            title="Tanggal awal"
                            value={form.data.start_date ?? ''}
                            onChange={(value) => form.setData('start_date', value)}
                            error={errors.start_date}
                            disabled={form.processing}
                        />
                        <DateField
                            id="end_date"
                            title="Tanggal akhir"
                            value={form.data.end_date ?? ''}
                            onChange={(value) => form.setData('end_date', value)}
                            error={errors.end_date}
                            disabled={form.processing}
                        />
                    </>
                )}
            </div>
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <div className="flex flex-wrap gap-4">
                <Button type="submit" disabled={form.processing}>
                    {form.processing ? 'Memuat…' : failure ? 'Coba lagi' : 'Terapkan filter'}
                </Button>
                <Button type="button" variant="secondary" disabled={form.processing} onClick={() => apply(true)}>
                    Reset filter
                </Button>
            </div>
        </form>
    );
}
Finance.layout = { title: 'Arus Kas' };
