import { QuantityField } from '@/components/quantity-field';
import { report as correctReport } from '@/routes/deliveries/corrections';
import { ReceiptCorrection } from './receipt-correction';
import { useState, useRef } from 'react';
import { Link, router, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError, validate } from '@/lib/validation';
import { DeliveryReturnSchema } from '@/schemas/delivery';
import type { OfflineDeliveryTask } from '@/lib/delivery-offline';
import { index, show, edit, depart, recover } from '@/routes/deliveries';
import { returnMethod as returnStock } from '@/routes/deliveries';
import type { AppLayoutProps } from '@/types/ui';
import type { Choice, DeliveryRecord, Remaining } from './types';
import { LoanApproval } from './loan-return';
import { Back, Remote, Confirmation, kinds, conditions, money, loanPlan } from './components';
import { ReportEditor } from './report-editor';
function Returns({ record, remaining }: { record: DeliveryRecord; remaining: Remaining[] }) {
    const { auth } = usePage().props;
    const [locations, setLocations] = useState<Record<string, Choice | null>>({});
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState('');
    const { form, submit } = useValibotForm(DeliveryReturnSchema, {
        entries: remaining.map((p) => {
            const old = record.return_entries?.find((e) => e.batch_id === p.batch_id && e.condition === p.condition);
            return {
                batch_id: p.batch_id,
                condition: p.condition,
                location_id: old?.location_id ?? '',
                filled: String(old?.filled ?? (p.condition === 'filled' ? p.quantity : 0)),
                empty: String(old?.empty ?? (p.condition === 'empty' ? p.quantity : 0)),
                damaged: String(old?.damaged ?? (p.condition === 'damaged' ? p.quantity : 0)),
            };
        }),
    });
    const errors = form.errors as Record<string, string | undefined>;
    const check = () => {
        const result = validate(DeliveryReturnSchema, form.data);
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return false;
        }
        const extra: Record<string, string> = {};
        result.data.entries.forEach((e, i) => {
            if (e.filled + e.empty + e.damaged !== remaining[i].quantity)
                extra[`entries.${i}.filled`] = 'Total kondisi harus sama dengan sisa batch.';
        });
        if (Object.keys(extra).length) {
            form.setError(extra);
            focusFirstError(extra);
            return false;
        }
        return true;
    };
    const send = (approve = false) => {
        if (!check()) return;
        setFailure('');
        submit('put', returnStock.url(record.id, { query: { approve: approve ? 1 : 0 } }), {
            onFinish: () => setConfirm(false),
            onNetworkError: () => {
                setFailure('Pengembalian gagal disimpan. Isian tetap tersedia; coba lagi.');
                return false;
            },
        });
    };
    return (
        <Card>
            <CardHeader>
                <CardTitle>Pengembalian ke gudang</CardTitle>
                <p className="type-body-sm text-muted-foreground">
                    Sisa dan tabung kosong belum tersedia dijual sampai owner mengesahkan. Modal tabung kosong hasil
                    tukar belum dinilai.
                </p>
            </CardHeader>
            <CardContent>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        send();
                    }}
                >
                    <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                        {remaining.map((p, i) => (
                            <div
                                key={`${p.batch_id}:${p.condition}`}
                                className="flex flex-col gap-4 rounded-md border border-border p-4"
                            >
                                <p className="type-body-sm">
                                    Batch Stok ({p.code}) · {conditions[p.condition]} · {p.quantity} tabung
                                </p>
                                <Remote
                                    id={`entries.${i}.location_id`}
                                    label="Gudang pengembalian"
                                    kind="warehouses"
                                    value={
                                        locations[`${p.batch_id}:${p.condition}`] ??
                                        record.return_entries?.find(
                                            (e) => e.batch_id === p.batch_id && e.condition === p.condition,
                                        )?.location ??
                                        null
                                    }
                                    onChange={(o) => {
                                        setLocations((prev) => ({ ...prev, [`${p.batch_id}:${p.condition}`]: o }));
                                        form.setData(
                                            'entries',
                                            form.data.entries.map((e, n) =>
                                                n === i ? { ...e, location_id: o?.id ?? '' } : e,
                                            ),
                                        );
                                    }}
                                    error={errors[`entries.${i}.location_id`]}
                                />
                                <div className="grid gap-4 md:grid-cols-3">
                                    {(Object.keys(conditions) as (keyof typeof conditions)[]).map((c) => (
                                        <QuantityField
                                            key={c}
                                            id={`entries.${i}.${c}`}
                                            name={`entries.${i}.${c}`}
                                            label={`Jumlah ${conditions[c].toLowerCase()}`}
                                            value={form.data.entries[i][c]}
                                            error={errors[`entries.${i}.${c}`]}
                                            onValueChange={(value) =>
                                                form.setData(
                                                    'entries',
                                                    form.data.entries.map((e, n) =>
                                                        n === i ? { ...e, [c]: value } : e,
                                                    ),
                                                )
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}
                        {!remaining.length && (
                            <p className="type-body-sm">
                                Tidak ada sisa barang. Sahkan penyelesaian setelah seluruh laporan diproses server.
                            </p>
                        )}
                        {errors.entries && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {errors.entries}
                            </p>
                        )}
                        {failure && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {failure}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-4">
                            <Button type="submit" variant="outline" disabled={form.processing}>
                                Simpan pengembalian
                            </Button>
                            {auth.can['deliveries.approve'] && (
                                <Button
                                    type="button"
                                    variant="success"
                                    appearance="solid"
                                    disabled={form.processing}
                                    onClick={() => {
                                        if (check()) setConfirm(true);
                                    }}
                                >
                                    Sahkan pengembalian
                                </Button>
                            )}
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title="Sahkan pengembalian?"
                    description="Barang menjadi tersedia di gudang. Dokumen pengembalian yang disahkan dikunci."
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => send(true)}
                />
            </CardContent>
        </Card>
    );
}
export default function DeliveryShow({ record, remaining }: { record: DeliveryRecord; remaining: Remaining[] }) {
    const { auth } = usePage().props;
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const [recovery, setRecovery] = useState<string | null>(null);
    setLayoutProps<AppLayoutProps>({
        title: 'Detail pengiriman',
        breadcrumbs: [
            { title: 'Pengiriman', href: index() },
            { title: record.number, href: show(record.id) },
        ],
    });
    const [correcting, setCorrecting] = useState<string | null>(null);
    const [receiptId, setReceiptId] = useState<string | null>(null);
    const correctionIds = useRef<Record<string, string>>({});
    const lineLabel = (lines: DeliveryRecord['stops'][number]['lines'], id: string) => {
        const line = lines.find((item) => item.id === id);
        return [line?.product.label, line?.loan?.name].filter(Boolean).join(' · ');
    };
    const mayEdit = !record.stops.some((s) => s.lines.some((l) => l.kind === 'loan_return')) || record.can_plan_loans;
    const task: OfflineDeliveryTask = {
        ...record,
        stops: record.stops.map((s) => ({
            id: s.id,
            revision: s.revision,
            name: s.name,
            address: '',
            lines: s.lines.map((l) => ({
                id: l.id,
                product: l.product.label,
                kind: l.kind,
                loan_empty: l.loan_empty,
                loan_condition: l.loan_condition,
                loan_date: l.loan_date,
                condition: l.condition,
                quantity: l.quantity,
            })),
        })),
    };
    return (
        <>
            <AppHead title={record.number} />
            <div className="flex max-w-5xl flex-col gap-4">
                <Back href={index()} />
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="type-display-lg">{record.number}</h1>
                        <p className="mt-2 type-body-sm">
                            {record.driver} · {record.truck} · {record.departure_date}
                        </p>
                    </div>
                    <Badge variant="secondary">
                        {record.returned ? 'Selesai' : record.departed ? 'Perjalanan' : 'Draf'}
                    </Badge>
                </div>
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                {!record.departed && (
                    <div className="flex flex-wrap gap-4">
                        {mayEdit && auth.can['deliveries.update'] && (
                            <Button
                                variant="warning"
                                appearance="solid"
                                render={<Link href={edit(record.id)} />}
                                nativeButton={false}
                            >
                                Ubah
                            </Button>
                        )}
                        {mayEdit && auth.can['deliveries.approve'] && (
                            <Button variant="success" appearance="solid" onClick={() => setConfirm(true)}>
                                Sahkan keberangkatan
                            </Button>
                        )}
                    </div>
                )}
                {record.purchase && (
                    <p className="rounded-md border border-border bg-muted p-4 type-body-sm">
                        Perjalanan gabungan · {record.purchase.label}. Laporan menunggu pengesahan penerimaan Pertamina
                        sebelum tagihan terbentuk.
                    </p>
                )}
                {record.stops.map((s) => (
                    <Card key={s.id}>
                        <CardHeader>
                            <CardTitle>{s.name}</CardTitle>
                            <Badge variant="secondary">
                                {s.report
                                    ? ({
                                          accepted: 'Sudah diproses',
                                          waiting_owner: 'Menunggu pengesahan Owner',
                                          waiting_receipt: 'Di server · menunggu penerimaan',
                                          conflict: 'Konflik · perlu pemeriksaan',
                                      }[s.report.status] ?? s.report.status)
                                    : 'Belum diterima server'}
                            </Badge>
                            {s.due_date && (
                                <p className="type-body-sm">
                                    Jatuh tempo {record.departed ? 'terkunci' : 'rencana'}: {s.due_date}
                                </p>
                            )}
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            {s.lines.map((l) => (
                                <div key={l.id} className="type-body-sm">
                                    <p>
                                        {l.product.label} · {kinds[l.kind]} ·{' '}
                                        {l.kind === 'loan_return'
                                            ? loanPlan(l)
                                            : `${conditions[l.condition]} · ${l.quantity} tabung`}
                                    </p>
                                    {l.loan?.price && (
                                        <p>
                                            Harga kesepakatan {money(l.loan.price)} · Sisa {l.loan.remaining} tabung
                                        </p>
                                    )}
                                    {l.unit_price !== undefined && (
                                        <p>
                                            Harga {record.departed ? 'terkunci' : 'aktif'}:{' '}
                                            {l.unit_price === null ? 'Belum tersedia' : money(l.unit_price)}
                                        </p>
                                    )}
                                    {l.batches.map((b, i) => (
                                        <p key={`${b.code}-${i}`}>
                                            Batch Stok ({b.code}): {b.quantity} pcs
                                        </p>
                                    ))}
                                </div>
                            ))}
                            {s.report && (
                                <>
                                    <p className="type-body-sm">
                                        Penerima: {s.report.recipient} ·{' '}
                                        {new Date(s.report.occurred_at).toLocaleString('id-ID')}
                                    </p>
                                    {s.report.lines.map((l) => (
                                        <p key={l.line_id} className="type-body-sm">
                                            {lineLabel(s.lines, l.line_id)} ·{' '}
                                            {l.loan_empty !== undefined
                                                ? `Dikembalikan ${l.received} isi dan ${l.loan_empty} kosong`
                                                : `Diterima ${l.received} · Kosong kembali ${l.returned_empty}`}
                                        </p>
                                    ))}
                                    {s.report.approval_token && (
                                        <LoanApproval
                                            key={s.report.approval_token}
                                            deliveryId={record.id}
                                            stop={s}
                                            token={s.report.approval_token}
                                        />
                                    )}
                                    {s.report.recovery_reason && (
                                        <p className="type-body-sm">Alasan pemulihan: {s.report.recovery_reason}</p>
                                    )}
                                    {s.report.message && <p className="type-body-sm">{s.report.message}</p>}
                                </>
                            )}
                            {!!s.conflicts?.length && (
                                <section className="flex flex-col gap-4 rounded-md border border-warning p-4">
                                    <h3 className="type-title-md">Konflik dari perangkat lain</h3>
                                    <p className="type-body-sm">
                                        Laporan berikut dipertahankan untuk pemeriksaan. Stok dan tagihan mengikuti
                                        laporan yang sudah diproses di atas.
                                    </p>
                                    {s.conflicts.map((conflict, i) => (
                                        <div key={i} className="type-body-sm">
                                            <p>
                                                Dikirim oleh {conflict.actor} · Diterima server {conflict.recorded_at}
                                            </p>
                                            <p>
                                                Penerima: {conflict.payload.recipient} · Waktu penyerahan:{' '}
                                                {new Date(conflict.payload.occurred_at).toLocaleString('id-ID')}
                                            </p>
                                            {conflict.payload.lines.map((line) => (
                                                <p key={line.line_id}>
                                                    {lineLabel(s.lines, line.line_id)} ·{' '}
                                                    {line.loan_empty !== undefined
                                                        ? `Dikembalikan ${line.received} isi dan ${line.loan_empty} kosong`
                                                        : `Diterima ${line.received} · Kosong kembali ${line.returned_empty}`}
                                                </p>
                                            ))}
                                        </div>
                                    ))}
                                </section>
                            )}
                            {s.report &&
                                s.report.status !== 'accepted' &&
                                !record.returned &&
                                auth.can['deliveries.correct'] && (
                                    <Button
                                        variant="warning"
                                        className="self-start"
                                        onClick={() => {
                                            setRecovery(null);
                                            setCorrecting(s.id);
                                        }}
                                    >
                                        Koreksi laporan setelah rekonsiliasi
                                    </Button>
                                )}
                            {!s.report && record.departed && !record.returned && auth.can['deliveries.recover'] && (
                                <Button variant="warning" className="self-start" onClick={() => setRecovery(s.id)}>
                                    Pulihkan laporan perangkat hilang
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ))}
                {correcting && (
                    <ReportEditor
                        key={`correction:${correcting}`}
                        task={task}
                        stop={task.stops.find((s) => s.id === correcting)!}
                        correction
                        initial={record.stops.find((s) => s.id === correcting)!.report!}
                        onClose={() => setCorrecting(null)}
                        onSave={(data, reason) =>
                            new Promise((resolve, reject) => {
                                router.post(
                                    correctReport.url(record.id),
                                    {
                                        ...data,
                                        submission_id: (correctionIds.current[correcting] ??= crypto.randomUUID()),
                                        reason,
                                    },
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setCorrecting(null);
                                            resolve();
                                        },
                                        onError: (fields) =>
                                            reject(
                                                Object.assign(
                                                    new Error('Koreksi belum dapat diproses. Periksa isian.'),
                                                    { fields },
                                                ),
                                            ),
                                        onNetworkError: () => {
                                            reject(new Error('Koneksi gagal. Isian koreksi dipertahankan.'));
                                            return false;
                                        },
                                    },
                                );
                            })
                        }
                    />
                )}
                {!!record.receipt_entries?.length && !record.returned && auth.can['deliveries.correct'] && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Rekonsiliasi penerimaan Pertamina</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            {record.receipt_entries.map((entry) => (
                                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-4">
                                    <p className="type-body-sm">
                                        {entry.product} · Isi {entry.filled} / Kosong {entry.empty} / Bocor{' '}
                                        {entry.damaged}
                                    </p>
                                    <Button variant="warning" onClick={() => setReceiptId(entry.id)}>
                                        Koreksi penerimaan
                                    </Button>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
                {receiptId && record.receipt_entries?.find((e) => e.id === receiptId) && (
                    <ReceiptCorrection
                        key={receiptId}
                        deliveryId={record.id}
                        entry={record.receipt_entries.find((e) => e.id === receiptId)!}
                        onClose={() => setReceiptId(null)}
                    />
                )}
                {!!record.corrections?.length && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Jejak koreksi owner</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            {record.corrections.map((c) => (
                                <section key={c.id} className="flex flex-col gap-2 rounded-md border border-border p-4">
                                    <p className="type-title-md">{c.target}</p>
                                    <p className="type-body-sm">
                                        {c.actor} · {new Date(c.recorded_at).toLocaleString('id-ID')}
                                    </p>
                                    <p className="type-body-sm">Alasan: {c.reason}</p>
                                    {['filled', 'empty', 'damaged'].map((key) =>
                                        key in c.after ? (
                                            <p key={key} className="type-body-sm">
                                                {conditions[key as keyof typeof conditions]}: {String(c.before[key])} →{' '}
                                                {String(c.after[key])}
                                                {`${key}_capital` in c.after
                                                    ? ` · Total modal: ${money(String(c.before[`${key}_capital`]))} → ${money(String(c.after[`${key}_capital`]))}`
                                                    : ''}
                                            </p>
                                        ) : null,
                                    )}
                                    {Array.isArray(c.after.lines) &&
                                        c.after.lines.map(
                                            (line: {
                                                line_id: string;
                                                received: number;
                                                returned_empty: number;
                                                loan_empty?: number;
                                            }) => {
                                                const before = Array.isArray(c.before.lines)
                                                    ? (c.before.lines.find(
                                                          (row: { line_id: string }) => row.line_id === line.line_id,
                                                      ) as
                                                          | {
                                                                received: number;
                                                                returned_empty: number;
                                                                loan_empty?: number;
                                                            }
                                                          | undefined)
                                                    : undefined;
                                                const product =
                                                    record.stops
                                                        .flatMap((stop) => stop.lines)
                                                        .find((row) => row.id === line.line_id)?.product.label ??
                                                    'Produk';
                                                if (line.loan_empty !== undefined)
                                                    return (
                                                        <p key={line.line_id} className="type-body-sm">
                                                            {product} · Isi {before?.received ?? '—'} → {line.received}{' '}
                                                            · Kosong {before?.loan_empty ?? '—'} → {line.loan_empty}
                                                        </p>
                                                    );
                                                return (
                                                    <p key={line.line_id} className="type-body-sm">
                                                        {product} · Diterima {before?.received ?? '—'} → {line.received}{' '}
                                                        · Kosong kembali {before?.returned_empty ?? '—'} →{' '}
                                                        {line.returned_empty}
                                                    </p>
                                                );
                                            },
                                        )}
                                    {'recipient' in c.after && (
                                        <p className="type-body-sm">
                                            Penerima: {String(c.before.recipient)} → {String(c.after.recipient)}
                                        </p>
                                    )}
                                </section>
                            ))}
                        </CardContent>
                    </Card>
                )}
                {recovery && (
                    <ReportEditor
                        key={recovery}
                        task={task}
                        stop={task.stops.find((s) => s.id === recovery)!}
                        recovery
                        onClose={() => setRecovery(null)}
                        onSave={(data, reason) =>
                            new Promise((resolve, reject) => {
                                router.post(
                                    recover.url(record.id),
                                    { ...data, submission_id: crypto.randomUUID(), recovery_reason: reason },
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setRecovery(null);
                                            resolve();
                                        },
                                        onError: (e) =>
                                            reject(Object.assign(new Error('Periksa isian pemulihan.'), { fields: e })),
                                        onNetworkError: () => {
                                            reject(
                                                new Error(
                                                    'Koneksi gagal. Periksa status tujuan sebelum mencoba pemulihan lagi.',
                                                ),
                                            );
                                            return false;
                                        },
                                    },
                                );
                            })
                        }
                    />
                )}
                {record.departed &&
                    !record.returned &&
                    auth.can['deliveries.returns.update'] &&
                    (record.stops.every((stop) => stop.report?.status === 'accepted') ? (
                        <Returns key={JSON.stringify(remaining)} record={record} remaining={remaining} />
                    ) : (
                        <p role="status" className="rounded-md border border-border bg-muted p-4 type-body-sm">
                            Pengembalian menunggu seluruh laporan diproses server.
                        </p>
                    ))}
                <Confirmation
                    open={confirm}
                    title="Sahkan keberangkatan?"
                    description="Stok asal berpindah ke Perjalanan. Harga dan jatuh tempo dikunci, dan supir dapat menyiapkan tugas pada perangkatnya."
                    busy={busy}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => {
                        if (busy) return;
                        setBusy(true);
                        router.post(
                            depart.url(record.id),
                            {},
                            {
                                onError: (e) => setFailure(Object.values(e).join(' ')),
                                onNetworkError: () => {
                                    setFailure('Koneksi gagal. Coba lagi.');
                                    return false;
                                },
                                onFinish: () => {
                                    setBusy(false);
                                    setConfirm(false);
                                },
                            },
                        );
                    }}
                />
            </div>
        </>
    );
}
