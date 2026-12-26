import { Link, setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { edit, show } from '@/routes/partner-payments';
import { show as saleShow } from '@/routes/counter-sales';
import { money } from '@/pages/counter-sales/components';
import type { AppLayoutProps } from '@/types/ui';

type Receipt = {
    id: string;
    number: string;
    partner: string;
    author: string;
    paid_date: string;
    created_at: string;
    status: string;
    voided_at: string | null;
    total: number;
    entries: { account: string; method: string; amount: number }[];
    allocations: {
        id: string;
        number: string;
        channel: string;
        amount: number;
        before: number | null;
        after: number | null;
    }[];
    can_view_sales: boolean;
    can_correct: boolean;
};

export default function PartnerPaymentShow({ record }: { record: Receipt }) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Penerimaan pembayaran', href: show(record.id) }] });
    const allocated = record.allocations.reduce((sum, row) => sum + row.amount, 0);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={`Penerimaan ${record.number}`} />
            <h1 className="type-display-lg">Penerimaan {record.number}</h1>
            <p className="type-body-sm text-muted-foreground">
                {record.status} · {record.paid_date} · Dicatat oleh {record.author}
            </p>
            <section
                aria-label="Bukti penerimaan"
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
            >
                <h2 className="type-title-md">{record.partner}</h2>
                {record.voided_at ? (
                    <p role="status" className="rounded-xl bg-muted p-4 type-body-sm">
                        Penerimaan dibatalkan. Tidak ada penerimaan aktif dari bukti ini. Rincian sebelumnya tersimpan
                        dalam histori koreksi.
                    </p>
                ) : (
                    <>
                        <p className="type-display-md">{money(record.total)}</p>
                        <h3 className="type-title-md">Rincian penerimaan aktual</h3>
                        {record.entries.map((entry, index) => (
                            <div
                                key={index}
                                className="flex flex-wrap justify-between gap-4 border-b border-border py-3 type-body-sm"
                            >
                                <p>
                                    {entry.account} · {entry.method === 'cash' ? 'Tunai' : 'Transfer'}
                                </p>
                                <p>{money(entry.amount)}</p>
                            </div>
                        ))}
                        <h3 className="type-title-md">Alokasi tagihan</h3>
                        {record.allocations.map((row) => (
                            <section
                                key={row.id}
                                aria-label={row.number}
                                className="grid gap-4 rounded-xl border border-border p-4 md:grid-cols-4"
                            >
                                <p className="type-caption">
                                    {record.can_view_sales ? (
                                        <Link className="underline" href={saleShow(row.id)}>
                                            {row.number}
                                        </Link>
                                    ) : (
                                        row.number
                                    )}
                                </p>
                                <div className="type-body-sm">
                                    <p>Sisa sebelum bayar</p>
                                    <p>{row.before === null ? 'Tidak dapat dipastikan' : money(row.before)}</p>
                                </div>
                                <div className="type-body-sm">
                                    <p>Dialokasikan</p>
                                    <p>{money(row.amount)}</p>
                                </div>
                                <div className="type-body-sm">
                                    <p>Sisa setelah bayar</p>
                                    <p>{row.after === null ? 'Tidak dapat dipastikan' : money(row.after)}</p>
                                </div>
                            </section>
                        ))}
                        <div className="rounded-xl bg-muted p-4 type-body-sm">
                            <p>
                                Diterima {money(record.total)} {record.total === allocated ? '=' : '≠'} Dialokasikan{' '}
                                {money(allocated)}
                            </p>
                            <p>Selisih {money(record.total - allocated)}</p>
                        </div>
                        {record.allocations.some((row) => row.after === null) && (
                            <p className="type-body-sm text-muted-foreground">
                                Saldo historis tagihan tidak ditampilkan bila ada transaksi lanjutan, retur, atau
                                koreksi.
                            </p>
                        )}
                    </>
                )}
                <p className="type-body-sm text-muted-foreground">
                    Penerimaan terhubung ke tagihan dan mutasi rekening. Koreksi menyimpan alasan dan histori.
                </p>
            </section>
            <div className="flex flex-wrap gap-4">
                {record.can_correct && (
                    <Button variant="warning" render={<Link href={edit(record.id)} />} nativeButton={false}>
                        Koreksi dan histori
                    </Button>
                )}
            </div>
        </div>
    );
}
PartnerPaymentShow.layout = { title: 'Bukti penerimaan' };
