import { formatDate } from '@/pages/purchases/components';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { validate, focusFirstError } from '@/lib/validation';
import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyAccept, policyDescription, validateUploadDimensions } from '@/lib/upload-policy';
import { CurrencyField } from '@/components/currency-field';
import { VoidForm } from './void-form';
import { useRef, useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { createFinanceSchema } from '@/schemas/finance';
import { index, create, store, evidence, obligation as obligationShow } from '@/routes/finance';
import type { AppLayoutProps } from '@/types/ui';
import { FinanceRemote, localDate, DateField, money, financeLabels, type Choice } from './components';

const asText = (value: unknown, fallback = '') =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
type RecordData = {
    author: string;
    created_label: string;
    id: string;
    type: 'transaction' | 'obligation';
    values: Record<string, unknown>;
    choices: Record<string, Choice>;
};
type Opening = {
    id: number;
    account_id: string;
    account: string;
    cutoff_date: string;
    amount: string;
    reason: string;
    actor: string;
    created_at: string;
};
type Audit = {
    reason: string;
    actor: string;
    date: string;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    before_movements: { account: string; date: string; method: string; amount: string }[];
    after_movements: { account: string; date: string; method: string; amount: string }[];
};
const operations = [
    { value: 'transaction', label: 'Transaksi uang' },
    { value: 'obligation', label: 'Tagihan / pinjaman / piutang awal' },
    { value: 'opening', label: 'Saldo awal kas/rekening' },
    { value: 'category', label: 'Tambah kategori biaya' },
    { value: 'party', label: 'Tambah perusahaan/supplier' },
];

export default function FinanceForm({
    submissionId,
    record,
    audit,
    openings,
    openingVersions,
    prefill,
    settlements = [],
    financial = null,
}: {
    submissionId: string;
    record: RecordData | null;
    audit: Audit[];
    openings: Opening[];
    openingVersions: Record<string, number>;
    prefill?: { operation?: string; kind?: string; choices?: Record<string, Choice> };
    settlements?: {
        id: string;
        date: string;
        account: string;
        amount: string;
        kind: string;
        actor: string;
        voided_at: string | null;
    }[];
    financial?: { amount: string; principal: string; paid: string; outstanding: string } | null;
}) {
    const [selectedOperation, setOperation] = useState(prefill?.operation ?? 'transaction');
    const operation = record
        ? record.type === 'transaction'
            ? 'correction'
            : 'obligation_correction'
        : selectedOperation;
    const { auth } = usePage().props;
    const permitted = operations.filter((item) =>
        item.value === 'transaction'
            ? [
                  'finance.expenses.create',
                  'finance.private.create',
                  'finance.transfers.create',
                  'finance.obligations.manage',
                  'finance.suppliers.pay',
              ].some((key) => auth.can[key])
            : item.value === 'obligation'
              ? auth.can['finance.obligations.manage'] || auth.can['finance.suppliers.pay']
              : auth.can[item.value === 'opening' ? 'finance.openings.manage' : 'finance.master.manage'],
    );
    const contextual = !!prefill?.operation;
    const title = record
        ? record.type === 'obligation'
            ? 'Detail utang, piutang, dan pinjaman'
            : 'Detail transaksi keuangan'
        : contextual
          ? operation === 'opening'
              ? 'Tetapkan saldo awal'
              : prefill?.kind === 'transfer'
                ? 'Transfer internal'
                : prefill?.kind === 'expense'
                  ? 'Catat pengeluaran'
                  : prefill?.kind === 'settlement'
                    ? 'Catat pembayaran/pengembalian'
                    : prefill?.kind === 'loan_principal'
                      ? 'Pencairan pokok pinjaman'
                      : operation === 'category'
                        ? 'Tambah kategori biaya'
                        : operation === 'party'
                          ? 'Tambah perusahaan/supplier'
                          : 'Catat tagihan atau pinjaman'
          : 'Pencatatan keuangan';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Keuangan', href: index() },
            { title, href: create() },
        ],
    });
    const settlementHelper = createDataTableColumnHelper<(typeof settlements)[number]>();
    const settlementTable = useDataTable({
        data: settlements,
        columns: settlementHelper.columns([
            settlementHelper.accessor('date', {
                header: 'Tanggal',
                cell: ({ row }) => formatDate(row.original.date.slice(0, 10)),
            }),
            settlementHelper.accessor('account', { header: 'Kas/rekening' }),
            settlementHelper.accessor('kind', {
                header: 'Jenis',
                cell: ({ row }) => financeLabels[row.original.kind] ?? row.original.kind,
            }),
            settlementHelper.accessor('amount', { header: 'Nominal', cell: ({ row }) => money(row.original.amount) }),
            settlementHelper.accessor('actor', { header: 'Pencatat' }),
            settlementHelper.display({
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (row.original.voided_at ? 'Dibatalkan' : 'Disahkan'),
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={title} />
            <h1 className="type-display-lg">{title}</h1>
            <p className="type-body-sm text-muted-foreground">
                Isi data sesuai transaksi nyata, tinjau kembali, lalu sahkan. Koreksi menyimpan alasan dan histori
                pencatatan.
            </p>
            {record && (
                <p className="type-caption-sm text-muted-foreground">
                    Dicatat oleh {record.author} · {record.created_label}
                </p>
            )}
            {!record && !contextual && (
                <Field>
                    <FieldLabel htmlFor="operation">Jenis pencatatan</FieldLabel>
                    <Select
                        id="operation"
                        label="Jenis pencatatan"
                        value={
                            permitted.some((item) => item.value === operation) ? operation : (permitted[0]?.value ?? '')
                        }
                        options={permitted}
                        onChange={setOperation}
                    />
                </Field>
            )}
            {financial && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        ['Tagihan / perjanjian', financial.amount],
                        ['Pokok aktual', financial.principal],
                        ['Dibayar / dikembalikan', financial.paid],
                        ['Sisa pokok / tagihan', financial.outstanding],
                    ].map(([label, amount]) => (
                        <div key={label} className="rounded-xl border border-border p-4 md:p-5">
                            <p className="type-body-sm text-muted-foreground">{label}</p>
                            <p className="type-title-md">{money(amount)}</p>
                        </div>
                    ))}
                </div>
            )}
            {record?.type === 'obligation' && financial && (
                <div className="flex flex-wrap gap-4">
                    {Number(financial.outstanding) > 0 &&
                        auth.can[
                            record.values.kind === 'supplier' ? 'finance.suppliers.pay' : 'finance.obligations.manage'
                        ] && (
                            <Button
                                render={
                                    <Link
                                        href={create({
                                            query: {
                                                operation: 'transaction',
                                                kind: 'settlement',
                                                obligation_id: record.id,
                                            },
                                        })}
                                    />
                                }
                                nativeButton={false}
                            >
                                Catat pembayaran/pengembalian
                            </Button>
                        )}
                    {['loan_given', 'loan_received'].includes(asText(record.values.kind)) &&
                        !record.values.is_opening &&
                        Number(financial.principal) < Number(financial.amount) &&
                        auth.can['finance.obligations.manage'] && (
                            <Button
                                variant="outline"
                                render={
                                    <Link
                                        href={create({
                                            query: {
                                                operation: 'transaction',
                                                kind: 'loan_principal',
                                                obligation_id: record.id,
                                            },
                                        })}
                                    />
                                }
                                nativeButton={false}
                            >
                                Catat pencairan pokok
                            </Button>
                        )}
                </div>
            )}
            {record?.type === 'transaction' && record.choices.obligation_id && (
                <Button
                    variant="outline"
                    className="self-start"
                    render={<Link href={obligationShow(record.choices.obligation_id.id)} />}
                    nativeButton={false}
                >
                    Lihat tagihan/pinjaman terkait
                </Button>
            )}
            {settlements.length > 0 && (
                <section className="flex min-w-0 flex-col gap-4">
                    <h2 className="type-title-md">Riwayat pembayaran dan pencairan</h2>
                    <DataTable table={settlementTable} caption="Riwayat pembayaran dan pencairan dokumen" />
                </section>
            )}
            {record || permitted.length > 0 ? (
                <Editor
                    key={`${operation}:${record?.id ?? 'new'}:${Number(record?.values.revision ?? 0)}`}
                    operation={
                        record
                            ? operation
                            : permitted.some((item) => item.value === operation)
                              ? operation
                              : permitted[0].value
                    }
                    submissionId={submissionId}
                    record={record}
                    openingVersions={openingVersions}
                    prefill={prefill}
                />
            ) : (
                <p className="type-body-sm">Anda hanya memiliki akses laporan.</p>
            )}
            {record?.type === 'transaction' && !record.values.voided_at && auth.can['finance.correct'] && (
                <VoidForm
                    key={Number(record.values.revision)}
                    id={record.id}
                    type="transaction"
                    revision={Number(record.values.revision)}
                />
            )}
            {record?.values.voided_at ? (
                <p role="status" className="type-caption text-destructive">
                    Pencatatan dibatalkan pada {asText(record.values.voided_at)}. Tidak ada mutasi uang aktif dari
                    dokumen ini.
                </p>
            ) : null}
            {operation === 'opening' && openings.length > 0 && (
                <section className="flex flex-col gap-4">
                    <h2 className="type-title-md">Riwayat rekonsiliasi saldo awal (100 terbaru)</h2>
                    {openings.map((row) => (
                        <div key={row.id} className="rounded-xl border border-border p-4 md:p-5">
                            <p className="type-caption">
                                {row.account} · Awal {row.cutoff_date} · {money(row.amount)}
                            </p>
                            <p className="type-body-sm">{row.reason}</p>
                            <p className="type-caption-sm text-muted-foreground">
                                {row.actor} · {row.created_at}
                            </p>
                        </div>
                    ))}
                </section>
            )}
            {audit.length > 0 && (
                <section className="flex flex-col gap-4">
                    <h2 className="type-title-md">Riwayat koreksi</h2>
                    {audit.map((row, i) => {
                        const before = (row.before.record ?? row.before) as Record<string, unknown>;
                        const after = (row.after.record ?? row.after) as Record<string, unknown>;
                        return (
                            <div key={i} className="rounded-xl border border-border p-4 md:p-5">
                                <p className="type-caption">
                                    {row.actor} · {row.date}
                                </p>
                                <p className="type-body-sm">{row.reason}</p>
                                <p className="type-body-sm">
                                    Nominal {money(asText(before.amount, '0'))} → {money(asText(after.amount, '0'))} ·
                                    Tanggal {asText(before.occurred_date ?? before.document_date).slice(0, 10)} →{' '}
                                    {asText(after.occurred_date ?? after.document_date).slice(0, 10)}
                                </p>
                                <p className="type-body-sm">
                                    Status sesudah: {after.voided_at ? 'Dibatalkan' : 'Aktif'}
                                </p>
                                {(['before', 'after'] as const).map((side) => {
                                    const snapshot = side === 'before' ? before : after;
                                    const lines = side === 'before' ? row.before_movements : row.after_movements;
                                    return (
                                        <div key={side} className="mt-4 flex flex-col gap-2">
                                            <h3 className="type-caption">
                                                {side === 'before' ? 'Sebelum koreksi' : 'Sesudah koreksi'}
                                            </h3>
                                            {snapshot.reference ? (
                                                <p className="type-body-sm">Referensi: {asText(snapshot.reference)}</p>
                                            ) : null}
                                            {snapshot.due_date ? (
                                                <p className="type-body-sm">
                                                    Jatuh tempo: {asText(snapshot.due_date).slice(0, 10)}
                                                </p>
                                            ) : null}
                                            {snapshot.note ? (
                                                <p className="type-body-sm">Keterangan: {asText(snapshot.note)}</p>
                                            ) : null}
                                            {lines.map((line, index) => (
                                                <p key={index} className="type-body-sm">
                                                    {line.date} · {line.account} ·{' '}
                                                    {line.method === 'cash' ? 'Tunai' : 'Transfer'} ·{' '}
                                                    {money(line.amount)}
                                                </p>
                                            ))}
                                            {!lines.length && record?.type === 'transaction' && (
                                                <p className="type-body-sm text-muted-foreground">
                                                    Tidak ada mutasi aktif.
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}
                </section>
            )}
        </div>
    );
}
function Editor({
    operation,
    submissionId,
    record,
    openingVersions,
    prefill,
}: {
    operation: string;
    submissionId: string;
    record: RecordData | null;
    openingVersions: Record<string, number>;
    prefill?: { operation?: string; kind?: string; choices?: Record<string, Choice> };
}) {
    const { auth } = usePage().props;
    const policy = useUploadPolicy('finance');
    const values = record?.values;
    const [choices, setChoices] = useState<Record<string, Choice | null>>(record?.choices ?? prefill?.choices ?? {});
    const [failure, setFailure] = useState('');
    const [reviewing, setReviewing] = useState(false);
    const [checkingEvidence, setCheckingEvidence] = useState(false);
    const checking = useRef(false);
    const initialKind = operation.includes('obligation')
        ? auth.can['finance.suppliers.pay']
            ? 'supplier'
            : 'receivable'
        : auth.can['finance.expenses.create']
          ? 'expense'
          : auth.can['finance.transfers.create']
            ? 'transfer'
            : auth.can['finance.private.create']
              ? 'private'
              : 'settlement';
    const { form, submit, bind, bindValue } = useValibotForm(createFinanceSchema(policy), {
        operation: operation as 'transaction',
        submission_id: submissionId,
        record_id: record?.id ?? '',
        revision: Number(values?.revision ?? 1),
        kind: asText(values?.kind, prefill?.kind ?? initialKind),
        method: (values?.method ?? (prefill?.kind === 'transfer' ? 'transfer' : 'cash')) as 'cash' | 'transfer',
        name: '',
        account_id: choices.account_id?.id ?? '',
        destination_id: choices.destination_id?.id ?? '',
        category_id: choices.category_id?.id ?? '',
        obligation_id: choices.obligation_id?.id ?? '',
        partner_id: choices.partner_id?.id ?? '',
        party_id: choices.party_id?.id ?? '',
        purchase_id: choices.purchase_id?.id ?? '',
        delivery_id: choices.delivery_id?.id ?? '',
        occurred_date: asText(values?.occurred_date, localDate()).slice(0, 10),
        document_date: asText(values?.document_date, localDate()).slice(0, 10),
        due_date: asText(values?.due_date).slice(0, 10),
        cutoff_date: localDate(),
        amount: asText(values?.amount, '0'),
        fee: asText(values?.fee, '0'),
        expected_id: openingVersions[choices.account_id?.id ?? ''] ?? 0,
        is_opening: Boolean(values?.is_opening ?? (prefill?.kind ?? initialKind) === 'receivable'),
        reference: asText(values?.reference),
        reason: '',
        note: asText(values?.note),
        evidence: null,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const transaction = operation === 'transaction' || operation === 'correction';
    const obligation = operation === 'obligation' || operation === 'obligation_correction';
    const correction = !!record;
    const readonly = correction && (!auth.can['finance.correct'] || !!values?.voided_at);
    const remote = (
        key:
            | 'account_id'
            | 'destination_id'
            | 'category_id'
            | 'obligation_id'
            | 'party_id'
            | 'partner_id'
            | 'purchase_id'
            | 'delivery_id',
        label: string,
        kind: string,
    ) => (
        <FinanceRemote
            key={key}
            id={key}
            label={label}
            kind={kind}
            value={choices[key] ?? null}
            onChange={(item) => {
                setChoices({ ...choices, [key]: item });
                form.setData(key, item?.id ?? '');
                if (key === 'account_id') form.setData('expected_id', openingVersions[item?.id ?? ''] ?? 0);
            }}
            error={errors[key]}
            disabled={form.processing || checkingEvidence || readonly}
        />
    );
    const date = (key: 'occurred_date' | 'document_date' | 'due_date' | 'cutoff_date', title: string) => (
        <DateField
            id={key}
            title={title}
            required={key !== 'due_date'}
            value={form.data[key]}
            onChange={(value) => form.setData(key, value)}
            error={errors[key]}
            disabled={form.processing || checkingEvidence || readonly}
        />
    );
    const transactionKinds = record
        ? [asText(values?.kind)]
        : ['expense', 'private', 'transfer', 'settlement', 'loan_principal'].filter(
              (kind) =>
                  auth.can[
                      kind === 'expense'
                          ? 'finance.expenses.create'
                          : kind === 'private'
                            ? 'finance.private.create'
                            : kind === 'transfer'
                              ? 'finance.transfers.create'
                              : 'finance.obligations.manage'
                  ] ||
                  (kind === 'settlement' && auth.can['finance.suppliers.pay']),
          );
    return (
        <form
            noValidate
            aria-busy={form.processing || checkingEvidence}
            className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
            onSubmit={async (event) => {
                event.preventDefault();
                if (checking.current || form.processing || readonly) return;
                setFailure('');
                const result = validate(createFinanceSchema(policy), form.data);
                if (!result.success) {
                    form.clearErrors();
                    form.setError(result.errors);
                    focusFirstError(result.errors);
                    return;
                }
                if (form.data.evidence) {
                    checking.current = true;
                    setCheckingEvidence(true);
                    const error = await validateUploadDimensions(form.data.evidence, policy);
                    checking.current = false;
                    setCheckingEvidence(false);
                    if (error) {
                        form.setError('evidence', error);
                        focusFirstError({ evidence: error });
                        return;
                    }
                }
                if (!reviewing) {
                    setReviewing(true);
                    return;
                }
                checking.current = true;
                const sent = submit('post', store.url(), {
                    onFinish: () => {
                        checking.current = false;
                    },
                    onError: () => setReviewing(false),
                    onHttpException: (response) => {
                        if (response.status === 403 || response.status === 404) return;
                        setFailure(
                            'Pencatatan gagal disahkan. Isian dan identitas pengiriman tetap tersedia; coba lagi.',
                        );
                        return false;
                    },
                    onNetworkError: () => {
                        setFailure(
                            'Koneksi gagal. Isian tetap tersedia; kirim ulang tanpa mengganti identitas pencatatan.',
                        );
                        return false;
                    },
                });
                if (!sent) checking.current = false;
            }}
        >
            <fieldset
                disabled={form.processing || checkingEvidence || readonly}
                className={reviewing ? 'hidden' : 'flex min-w-0 flex-col gap-4'}
            >
                {(transaction || obligation) && !prefill?.kind && (
                    <Field>
                        <FieldLabel htmlFor="kind">Jenis {transaction ? 'transaksi' : 'tagihan/pinjaman'}</FieldLabel>
                        <Select
                            id="kind"
                            label="Jenis pencatatan"
                            value={form.data.kind}
                            options={(obligation
                                ? ['supplier', 'receivable', 'loan_given', 'loan_received']
                                : transactionKinds
                            ).map((kind) => ({
                                value: kind,
                                label: kind === 'supplier' && obligation ? 'Tagihan supplier' : financeLabels[kind],
                            }))}
                            onChange={(value) => {
                                form.setData('kind', value);
                                form.setData('fee', '0');
                                form.setData('obligation_id', '');
                                form.setData('destination_id', '');
                                setChoices((previous) => ({ ...previous, destination_id: null, obligation_id: null }));
                                if (value === 'receivable') form.setData('is_opening', true);
                            }}
                            disabled={correction || form.processing}
                        />
                    </Field>
                )}
                {(operation === 'category' || operation === 'party') && (
                    <FormField
                        {...bind('name')}
                        label={operation === 'party' ? 'Nama perusahaan/supplier' : 'Nama kategori biaya'}
                        error={errors.name}
                    />
                )}
                {(transaction || operation === 'opening') && remote('account_id', 'Kas/rekening sumber', 'accounts')}
                {transaction && (
                    <>
                        {date('occurred_date', 'Tanggal transaksi')}
                        {form.data.kind === 'transfer' && remote('destination_id', 'Kas/rekening tujuan', 'accounts')}
                        {form.data.kind === 'expense' && remote('category_id', 'Kategori biaya', 'categories')}
                        {['settlement', 'loan_principal'].includes(form.data.kind) &&
                            remote('obligation_id', 'Tagihan/pinjaman terkait', 'obligations')}
                        <Field>
                            <FieldLabel htmlFor="method">Metode pembayaran</FieldLabel>
                            <Select
                                id="method"
                                label="Metode pembayaran"
                                value={form.data.method}
                                options={[
                                    { value: 'cash', label: 'Tunai' },
                                    { value: 'transfer', label: 'Transfer' },
                                ]}
                                onChange={(value) => form.setData('method', value as 'cash' | 'transfer')}
                            />
                        </Field>
                        {form.data.kind === 'expense' && (
                            <div className="grid gap-4 md:grid-cols-2">
                                {remote('purchase_id', 'Pembelian terkait (opsional)', 'purchases')}
                                {remote('delivery_id', 'Pengiriman terkait (opsional)', 'deliveries')}
                            </div>
                        )}
                    </>
                )}
                {obligation && (
                    <>
                        {form.data.kind === 'receivable'
                            ? remote('partner_id', 'Mitra', 'partners')
                            : remote('party_id', 'Perusahaan/supplier', 'parties')}
                        {form.data.kind === 'supplier' &&
                            remote('purchase_id', 'Pembelian terkait (opsional)', 'purchases')}
                        <FormField {...bind('reference')} label="Nomor tagihan/referensi" error={errors.reference} />
                        {date('document_date', 'Tanggal dokumen / cutoff')}
                        {date('due_date', 'Jatuh tempo (opsional)')}
                        <Field>
                            <FieldLabel htmlFor="is_opening">Asal saldo</FieldLabel>
                            <Select
                                id="is_opening"
                                label="Asal saldo"
                                value={form.data.is_opening ? 'yes' : 'no'}
                                options={[
                                    { value: 'no', label: 'Dokumen baru' },
                                    { value: 'yes', label: 'Saldo awal hasil rekonsiliasi' },
                                ]}
                                onChange={(value) => form.setData('is_opening', value === 'yes')}
                            />
                        </Field>
                        <p className="type-body-sm text-muted-foreground">
                            Piutang di sini khusus saldo awal. Pinjaman baru belum mengubah uang sampai pencairan pokok
                            dicatat. Tagihan supplier ditetapkan manual oleh owner dan terpisah dari modal stok.
                        </p>
                    </>
                )}
                {operation === 'opening' && (
                    <>
                        {date('cutoff_date', 'Saldo pada awal tanggal cutoff')}
                        <p className="type-body-sm text-muted-foreground">
                            Masukkan saldo nyata hasil rekonsiliasi. Mutasi sebelum cutoff tetap tersimpan tetapi tidak
                            ditambahkan lagi. Pilih kas/rekening untuk memuat versi saldo awal terbaru.
                        </p>
                    </>
                )}
                {!['category', 'party'].includes(operation) && (
                    <CurrencyField
                        {...bindValue('amount')}
                        label={operation === 'opening' ? 'Saldo awal (boleh negatif)' : 'Nominal aktual / pokok'}
                        allowNegativeValue={operation === 'opening'}
                        disabled={form.processing}
                        error={errors.amount}
                    />
                )}
                {transaction && form.data.kind === 'transfer' && (
                    <CurrencyField
                        {...bindValue('fee')}
                        label="Biaya transfer dari sumber"
                        disabled={form.processing}
                        error={errors.fee}
                    />
                )}
                {(operation === 'opening' || correction) && (
                    <FormField
                        {...bind('reason')}
                        label={correction ? 'Alasan koreksi' : 'Dasar rekonsiliasi / alasan koreksi'}
                        error={errors.reason}
                    />
                )}
                {(transaction || obligation) && (
                    <>
                        <FormField
                            {...bind('note')}
                            label={obligation ? 'Catatan rekonsiliasi (opsional)' : 'Keterangan'}
                            error={errors.note}
                        />
                        <FormField
                            id="evidence"
                            description={policyDescription(policy)}
                            name="evidence"
                            type="file"
                            accept={policyAccept(policy)}
                            label="Bukti PDF/JPG/PNG (opsional, maksimal 10 MB)"
                            onChange={(event) => form.setData('evidence', event.target.files?.[0] ?? null)}
                            error={errors.evidence}
                        />
                    </>
                )}
            </fieldset>
            {reviewing && (
                <section className="flex flex-col gap-4" aria-label="Tinjau pencatatan">
                    <h2 className="type-display-sm">Tinjau sebelum mengesahkan</h2>
                    <dl className="grid gap-4 sm:grid-cols-2">
                        {[
                            [
                                'Jenis',
                                financeLabels[form.data.kind] ??
                                    operations.find((item) => item.value === operation)?.label ??
                                    'Pencatatan',
                            ],
                            [
                                'Tanggal',
                                operation === 'opening'
                                    ? form.data.cutoff_date
                                    : obligation
                                      ? form.data.document_date
                                      : form.data.occurred_date,
                            ],
                            ['Kas/rekening', choices.account_id?.label],
                            ['Tujuan', choices.destination_id?.label],
                            ['Tagihan/pinjaman', choices.obligation_id?.label],
                            [
                                'Nominal',
                                !['category', 'party'].includes(operation) ? money(form.data.amount) : undefined,
                            ],
                            [
                                'Biaya transfer',
                                transaction && form.data.kind === 'transfer' ? money(form.data.fee) : undefined,
                            ],
                            ['Keterangan', form.data.reason || form.data.note || form.data.reference || form.data.name],
                        ]
                            .filter(([, value]) => !!value)
                            .map(([label, value]) => (
                                <div key={label}>
                                    <dt className="type-body-sm text-muted-foreground">{label}</dt>
                                    <dd className="type-caption break-words">{value}</dd>
                                </div>
                            ))}
                    </dl>
                    <p className="type-body-sm text-muted-foreground">
                        Pengesahan memperbarui dokumen dan mutasi rekening secara bersama. Saldo awal dan perjanjian
                        tagihan tidak dihitung sebagai penerimaan baru.
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        disabled={form.processing}
                        onClick={() => setReviewing(false)}
                    >
                        Ubah isian
                    </Button>
                </section>
            )}
            {record && values?.evidence_path ? (
                <a
                    className="type-link underline"
                    href={evidence.url({ kind: record.type, uuid: record.id })}
                    target="_blank"
                    rel="noreferrer"
                >
                    Lihat bukti tersimpan
                </a>
            ) : null}
            {Object.entries(errors)
                .filter(
                    ([key]) =>
                        ![
                            'name',
                            'amount',
                            'reason',
                            'note',
                            'evidence',
                            'occurred_date',
                            'document_date',
                            'due_date',
                            'cutoff_date',
                            'fee',
                            'reference',
                            'account_id',
                            'destination_id',
                            'category_id',
                            'obligation_id',
                            'partner_id',
                            'party_id',
                            'purchase_id',
                            'delivery_id',
                        ].includes(key),
                )
                .map(([key, error]) => (
                    <FieldError key={key} id={key} tabIndex={-1}>
                        {error}
                    </FieldError>
                ))}
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <div className="flex flex-wrap gap-4">
                {!readonly && (
                    <Button type="submit" disabled={form.processing || checkingEvidence}>
                        {form.processing
                            ? 'Menyimpan…'
                            : !reviewing
                              ? 'Tinjau pencatatan'
                              : correction
                                ? 'Sahkan koreksi dengan audit'
                                : 'Sahkan pencatatan'}
                    </Button>
                )}
                <Button variant="outline" render={<Link href={index()} />} nativeButton={false}>
                    Kembali ke laporan
                </Button>
            </div>
        </form>
    );
}
FinanceForm.layout = { title: 'Pencatatan keuangan' };
