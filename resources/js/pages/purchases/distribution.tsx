import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import type { PurchaseRecord } from './types';
const kindLabels: Record<string, string> = {
    refill: 'Refill',
    new: 'Tabung + gas baru',
    loan_return: 'Pengembalian pinjaman',
    storage: 'Penyimpanan',
};
const statusLabels: Record<string, string> = {
    planned: 'Belum dilaporkan',
    accepted: 'Sudah diproses',
    waiting_receipt: 'Menunggu penerimaan Pertamina',
    waiting_owner: 'Menunggu pengesahan Owner',
    conflict: 'Konflik',
};
export function PurchaseDistribution({ record }: { record: PurchaseRecord }) {
    return (
        <div className="grid gap-4 lg:grid-cols-2">
            <Frame stacked>
                <FrameHeader>
                    <FrameTitle>Rencana Owner</FrameTitle>
                </FrameHeader>
                <FramePanel className="flex flex-col gap-4">
                    {!(record.distribution ?? []).length && <p className="type-body-sm">Belum ada rencana tujuan.</p>}
                    {record.distribution?.map((stop, i) => (
                        <div key={stop.id} className="flex flex-col gap-2">
                            <h3 className="type-caption">
                                {i + 1}. {stop.partner_name}
                            </h3>
                            {stop.lines.map((line) => (
                                <p key={line.id} className="type-body-sm">
                                    {line.product_name} · {kindLabels[line.kind]} · {line.quantity} tabung
                                </p>
                            ))}
                        </div>
                    ))}
                </FramePanel>
            </Frame>
            <Frame stacked>
                <FrameHeader>
                    <FrameTitle>Realisasi distribusi</FrameTitle>
                </FrameHeader>
                <FramePanel className="flex flex-col gap-4">
                    {!(record.distribution_actual ?? []).length && (
                        <p className="type-body-sm">Belum ada tujuan pada tugas supir.</p>
                    )}
                    {record.distribution_actual?.map((stop, i) => (
                        <div key={stop.id} className="flex flex-col gap-2">
                            <h3 className="type-caption">
                                {i + 1}. {stop.name}
                            </h3>
                            <p className="type-body-sm text-muted-foreground">
                                {statusLabels[stop.status] ?? stop.status}
                            </p>
                            {stop.lines.map((line, j) => (
                                <p key={j} className="type-body-sm">
                                    {line.product} · {kindLabels[line.kind]} ·{' '}
                                    {line.received === null ? 'Belum dilaporkan' : `${line.received} tabung dilaporkan`}
                                </p>
                            ))}
                        </div>
                    ))}
                </FramePanel>
            </Frame>
        </div>
    );
}
