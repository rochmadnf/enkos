import { useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import {
    ResourceDataTable,
    type ListingFilters,
    type ListingPage,
    type DataTableToolbarContext,
} from '@/components/resource-data-table';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { validate, focusFirstError } from '@/lib/validation';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { create } from '@/routes/finance';
import { index, show } from '@/routes/finance/obligations';
import {
    ObligationListingSchema,
    obligationKinds,
    obligationKindLabels,
    type ObligationKind,
} from '@/schemas/finance-obligations';
import type { AppLayoutProps } from '@/types/ui';
import { money } from './components';

export type ObligationSummary = {
    receivable: string;
    debt: string;
    document_count: number;
    amount: string;
    principal: string;
    paid: string;
    outstanding: string;
};
export type ObligationFilters = ListingFilters & { kind?: string; party?: string };
type PartyGroup = {
    id: string;
    party_id: string;
    party: string;
    kind: ObligationKind;
    due_date: string | null;
    outstanding: string;
    document_count: number;
};
export const obligationDate = (date: string | null) =>
    date
        ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
              new Date(`${date.slice(0, 10)}T00:00:00`),
          )
        : '—';

export function ObligationStatusFilter({
    filters,
    isLoading,
    applyFilters,
    withKind = false,
}: DataTableToolbarContext & { filters: ObligationFilters; withKind?: boolean }) {
    const [open, setOpen] = useState(false);
    const [kind, setKind] = useState(filters.kind ?? '');
    const [status, setStatus] = useState(filters.status ?? 'outstanding');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const options = obligationKinds.map((id) => ({ id, label: obligationKindLabels[id] }));
    function apply(clear = false) {
        const result = validate(ObligationListingSchema, {
            kind: clear ? '' : kind,
            status: clear ? 'outstanding' : status,
        });
        setErrors(result.success ? {} : result.errors);
        if (!result.success) {
            focusFirstError(result.errors);
            return;
        }
        applyFilters(withKind ? result.data : { status: result.data.status }, () => setOpen(false));
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (next) {
                    setKind(filters.kind ?? '');
                    setStatus(filters.status ?? 'outstanding');
                    setErrors({});
                }
            }}
        >
            <DialogTrigger render={<Button variant="outline" disabled={isLoading} />}>Filter tagihan</DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Filter tagihan</DialogTitle>
                    <DialogDescription>Pilih tagihan yang ingin ditampilkan.</DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!isLoading) apply();
                    }}
                >
                    {withKind && (
                        <Field>
                            <FieldLabel htmlFor="kind">Jenis</FieldLabel>
                            <SearchableCombobox
                                id="kind"
                                label="Semua jenis"
                                options={options}
                                value={options.find((option) => option.id === kind) ?? null}
                                getLabel={(option) => option.label}
                                disabled={isLoading}
                                invalid={Boolean(errors.kind)}
                                describedBy={errors.kind ? 'kind-error' : undefined}
                                onChange={(option) => setKind(option?.id ?? '')}
                            />
                            <FieldError id="kind-error">{errors.kind}</FieldError>
                        </Field>
                    )}
                    <Field>
                        <FieldLabel htmlFor="status">Status</FieldLabel>
                        <Select
                            id="status"
                            label="Status tagihan"
                            value={status}
                            options={[
                                { value: 'outstanding', label: 'Belum selesai' },
                                { value: 'settled', label: 'Lunas' },
                                { value: 'all', label: 'Semua status' },
                            ]}
                            disabled={isLoading}
                            invalid={Boolean(errors.status)}
                            describedBy={errors.status ? 'status-error' : undefined}
                            onChange={setStatus}
                        />
                        <FieldError id="status-error">{errors.status}</FieldError>
                    </Field>
                    <DialogFooter>
                        <Button type="button" variant="warning" disabled={isLoading} onClick={() => apply(true)}>
                            Bersihkan filter
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            Terapkan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function ObligationSummaryCards({ summary }: { summary: ObligationSummary }) {
    return (
        <div className="grid gap-4 md:grid-cols-2">
            {(
                [
                    ['Total piutang', summary.receivable],
                    ['Total utang', summary.debt],
                ] as const
            ).map(([label, amount]) => (
                <Card key={label}>
                    <CardHeader>
                        <CardTitle>{label}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="type-display-md">{money(amount)}</p>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

export default function Obligations({
    filters,
    resources,
    summary,
    asOf,
}: {
    filters: ObligationFilters;
    resources: ListingPage<PartyGroup>;
    summary: ObligationSummary;
    asOf: string;
}) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Utang & Piutang', href: index() }] });
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<PartyGroup>();
    const columns = helper.columns([
        helper.accessor('party', {
            header: 'Pihak',
            cell: ({ row }) => (
                <div>
                    {row.original.party}
                    <p className="type-body-sm text-muted-foreground">{row.original.document_count} dokumen</p>
                </div>
            ),
        }),
        helper.accessor('kind', { header: 'Jenis', cell: ({ row }) => obligationKindLabels[row.original.kind] }),
        helper.accessor('due_date', {
            header: 'Jatuh tempo',
            cell: ({ row }) => obligationDate(row.original.due_date),
        }),
        helper.accessor('outstanding', { header: 'Sisa', cell: ({ row }) => money(row.original.outstanding) }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <Button
                    variant="outline"
                    render={
                        <Link
                            href={show(row.original.party_id, {
                                query: { kind: row.original.kind, status: filters.status ?? 'outstanding' },
                            })}
                        />
                    }
                    nativeButton={false}
                >
                    Lihat tagihan
                </Button>
            ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Utang & Piutang" />
            <div>
                <h1 className="type-display-lg">Utang & Piutang</h1>
                <p className="type-body-sm text-muted-foreground">Tagihan dan sisa pokok per {obligationDate(asOf)}.</p>
            </div>
            <ObligationSummaryCards summary={summary} />
            {(auth.can['finance.obligations.manage'] || auth.can['finance.suppliers.pay']) && (
                <div className="flex flex-wrap gap-4">
                    {auth.can['finance.suppliers.pay'] && (
                        <Button
                            variant="outline"
                            render={<Link href={create({ query: { operation: 'obligation', kind: 'supplier' } })} />}
                            nativeButton={false}
                        >
                            Catat tagihan supplier
                        </Button>
                    )}
                    {auth.can['finance.obligations.manage'] &&
                        (['receivable', 'loan_given', 'loan_received'] as const).map((kind) => (
                            <Button
                                key={kind}
                                variant="outline"
                                render={<Link href={create({ query: { operation: 'obligation', kind } })} />}
                                nativeButton={false}
                            >
                                {kind === 'receivable'
                                    ? 'Catat piutang awal'
                                    : kind === 'loan_given'
                                      ? 'Catat pinjaman diberikan'
                                      : 'Catat pinjaman diterima'}
                            </Button>
                        ))}
                </div>
            )}
            <ResourceDataTable
                data={resources.data}
                columns={columns}
                meta={resources.meta}
                url={index.url()}
                getRowId={(row) => row.id}
                filters={filters}
                filterSchema={ObligationListingSchema}
                caption="Daftar utang dan piutang per pihak dan jenis"
                placeholder="Cari pihak atau referensi tagihan"
                reloadProps={['filters', 'summary', 'asOf']}
                inlineFeedback
                stackToolbarOnMobile
                emptyMessage="Tidak ada tagihan yang sesuai pencarian atau filter."
                toolbar={(context) => <ObligationStatusFilter {...context} filters={filters} withKind />}
            />
            <p className="type-body-sm text-muted-foreground">
                {summary.document_count} dokumen sesuai filter. Ringkasan mencakup seluruh halaman.
            </p>
            <Card>
                <CardHeader>
                    <CardTitle>Tagihan belum tentu sudah menjadi arus kas</CardTitle>
                </CardHeader>
                <CardContent className="type-body-sm text-muted-foreground">
                    Piutang berkurang saat pembayaran diterima. Utang berkurang saat uang dibayarkan dan dicatat. Nilai
                    perjanjian pinjaman dipisahkan dari pokok yang sudah dicairkan.
                </CardContent>
            </Card>
        </div>
    );
}
