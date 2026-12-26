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
import { index, create, store, evidence } from '@/routes/finance';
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
}: {
    submissionId: string;
    record: RecordData | null;
    audit: Audit[];
    openings: Opening[];
    openingVersions: Record<string, number>;
}) {
    const [operation, setOperation] = useState(
        record ? `${record.type}_correction`.replace('transaction_correction', 'correction') : 'transaction',
    );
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
    const title = record ? 'Detail dan koreksi keuangan' : 'Pencatatan keuangan';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Keuangan', href: index() },
            { title, href: create() },
        ],
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={title} />
            <h1 className="type-display-lg">{title}</h1>
            <p className="type-body-sm text-muted-foreground">
                Pencatatan disahkan saat disimpan. Gunakan nominal aktual dan bukti rekonsiliasi. HPP/laba belum
                tersedia sampai kebijakan penilaian disepakati.
            </p>
            {record && (
                <p className="type-caption-sm text-muted-foreground">
                    Dicatat oleh {record.author} · {record.created_label}
                </p>
            )}
            {!record && (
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
            {record || permitted.length > 0 ? (
                <Editor
                    key={operation}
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
            {openings.length > 0 && (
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
}: {
    operation: string;
    submissionId: string;
    record: RecordData | null;
    openingVersions: Record<string, number>;
}) {
    const { auth } = usePage().props;
    const policy = useUploadPolicy('finance');
    const values = record?.values;
    const [choices, setChoices] = useState<Record<string, Choice | null>>(record?.choices ?? {});
    const [failure, setFailure] = useState('');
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
        kind: asText(values?.kind, initialKind),
        method: (values?.method ?? 'cash') as 'cash' | 'transfer',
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
        expected_id: 0,
        is_opening: Boolean(values?.is_opening ?? initialKind === 'receivable'),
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
                submit('post', store.url(), {
                    onNetworkError: () => {
                        setFailure(
                            'Koneksi gagal. Isian tetap tersedia; kirim ulang tanpa mengganti identitas pencatatan.',
                        );
                        return false;
                    },
                });
            }}
        >
            <fieldset
                disabled={form.processing || checkingEvidence || readonly}
                className="flex min-w-0 flex-col gap-4"
            >
                {(transaction || obligation) && (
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
