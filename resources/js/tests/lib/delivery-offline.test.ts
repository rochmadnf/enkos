import { describe, expect, it, vi } from 'vite-plus/test';
import {
    DeliverySynchronizer,
    IndexedDeliveryOutbox,
    validateDeliveryReport,
    type DeliveryOutbox,
    type DeliverySyncResult,
    type OfflineDeliveryInput,
    type OfflineDeliveryReport,
    type OfflineDeliveryTask,
} from '@/lib/delivery-offline';

const taskId = '019b5e44-1234-7123-8123-123456789001';
const stopId = '019b5e44-1234-7123-8123-123456789002';
const lineId = '019b5e44-1234-7123-8123-123456789003';
const task: OfflineDeliveryTask = {
    id: taskId,
    revision: 1,
    number: 'Contoh-001',
    driver: 'Andi',
    truck: 'Truk A',
    stops: [
        {
            id: stopId,
            name: 'Mitra A',
            address: 'Bahonsuai',
            lines: [{ id: lineId, product: 'BG 12 kg', kind: 'refill', quantity: 50 }],
        },
    ],
};
const report: OfflineDeliveryInput = {
    task_id: taskId,
    stop_id: stopId,
    revision: 1,
    occurred_at: '2026-12-22T06:30:00.000Z',
    recipient: 'Sari',
    note: '',
    lines: [{ line_id: lineId, received: 50, returned_empty: 50 }],
};
const queued = (): OfflineDeliveryReport => ({
    id: `${taskId}:${stopId}`,
    submission_id: '019b5e44-1234-7123-8123-123456789004',
    data: structuredClone(report),
    status: 'pending',
    message: '',
});
const outbox = (entries: OfflineDeliveryReport[]) =>
    ({
        reports: vi.fn(async () => structuredClone(entries)),
        acknowledge: vi.fn(async (id, submissionId, result: DeliverySyncResult) => {
            const row = entries.find((r) => r.id === id && r.submission_id === submissionId)!;
            if (result.status !== 'retry' && result.status !== 'authentication_required') row.status = result.status;
        }),
    }) satisfies DeliveryOutbox;

describe('driver report contract', () => {
    it('keeps actual handoff time and accepts a partial delivery with complete empty returns', () => {
        expect(
            validateDeliveryReport(task, {
                ...report,
                note: 'Sisa kembali ke gudang.',
                lines: [{ line_id: lineId, received: 45, returned_empty: 45 }],
            }),
        ).toMatchObject({ occurred_at: '2026-12-22T06:30:00.000Z', lines: [{ received: 45 }] });
    });

    it.each([
        ['a different task', { task_id: stopId }],
        ['a stale revision', { revision: 2 }],
        ['a different stop', { stop_id: taskId }],
        ['a missing recipient', { recipient: ' ' }],
        ['an invalid timestamp', { occurred_at: 'kemarin' }],
        ['a missing line', { lines: [] }],
        ['a different line', { lines: [{ line_id: taskId, received: 50, returned_empty: 50 }] }],
        ['a duplicated line', { lines: [report.lines[0], report.lines[0]] }],
        ['excess delivery', { lines: [{ line_id: lineId, received: 51, returned_empty: 51 }] }],
        ['short empty returns', { lines: [{ line_id: lineId, received: 50, returned_empty: 49 }] }],
        ['unexplained partial delivery', { lines: [{ line_id: lineId, received: 45, returned_empty: 45 }] }],
    ])('rejects %s before saving', (_, change) => {
        expect(() => validateDeliveryReport(task, { ...report, ...change })).toThrow();
    });

    it('validates total loan returns offline without storing financial or loan choices', () => {
        const loanTask = structuredClone(task);
        loanTask.stops[0].lines[0].kind = 'loan_return';
        const line = { line_id: lineId, received: 30, loan_empty: 20, returned_empty: 0 };
        const data = { ...report, lines: [{ ...line, loan_id: lineId, price: 1000 }] };
        expect(validateDeliveryReport(loanTask, data).lines).toEqual([line]);
        expect(() => validateDeliveryReport({ ...loanTask, combined: false }, data)).toThrow('melebihi muatan');
        expect(() => validateDeliveryReport(loanTask, { ...report, lines: [{ ...line, loan_empty: 21 }] })).toThrow(
            'melebihi rencana',
        );
        expect(() => validateDeliveryReport(loanTask, { ...report, lines: [{ ...line, loan_empty: 19 }] })).toThrow(
            'Catatan sisa',
        );
    });
    it('allows new cylinders without empty returns', () => {
        const newTask = structuredClone(task);
        newTask.stops[0].lines[0].kind = 'new';
        expect(
            validateDeliveryReport(newTask, {
                ...report,
                lines: [{ line_id: lineId, received: 50, returned_empty: 0 }],
            }),
        ).toMatchObject({ lines: [{ returned_empty: 0 }] });
    });
});

describe('outbox synchronization', () => {
    it('rejects unavailable persistent storage instead of pretending a report was saved', async () => {
        await expect(IndexedDeliveryOutbox.open(taskId)).rejects.toThrow('Penyimpanan offline tidak tersedia');
    });

    it('keeps the report pending when a server response has an unknown status', async () => {
        const store = outbox([queued()]);
        const send = vi.fn().mockResolvedValue({ status: 'unexpected', message: '' });
        await expect(new DeliverySynchronizer(store, send, () => true).sync()).rejects.toThrow(
            'Balasan server tidak valid',
        );
        expect(store.acknowledge).not.toHaveBeenCalled();
    });
    it('retries a network failure using the same submission identity and actual timestamp', async () => {
        const entries = [queued()];
        const store = outbox(entries);
        const send = vi
            .fn()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockResolvedValueOnce({ status: 'accepted', message: '' });
        const sync = new DeliverySynchronizer(store, send, () => true);

        await expect(sync.sync()).rejects.toThrow('offline');
        expect(store.acknowledge).not.toHaveBeenCalled();
        await sync.sync();

        expect(send.mock.calls[0][0]).toEqual(send.mock.calls[1][0]);
        expect(entries[0].data.occurred_at).toBe('2026-12-22T06:30:00.000Z');
        expect(entries[0].status).toBe('accepted');
    });

    it('shares the same in-flight run and sends a pending report only once', async () => {
        let finish!: (result: DeliverySyncResult) => void;
        const send = vi.fn(
            () =>
                new Promise<DeliverySyncResult>((resolve) => {
                    finish = resolve;
                }),
        );
        const sync = new DeliverySynchronizer(outbox([queued()]), send, () => true);
        const first = sync.sync();
        const second = sync.sync();

        expect(first).toBe(second);
        await Promise.resolve();
        finish({ status: 'accepted', message: '' });
        await first;
        expect(send).toHaveBeenCalledTimes(1);
    });

    it.each(['authentication_required', 'retry'] as const)(
        'preserves pending data and stops the queue on %s',
        async (status) => {
            const entries = [queued(), { ...queued(), id: 'another-stop' }];
            const store = outbox(entries);
            const send = vi.fn(async () => ({ status, message: 'Coba kembali.' }));

            await new DeliverySynchronizer(store, send, () => true).sync();

            expect(send).toHaveBeenCalledTimes(1);
            expect(store.acknowledge).not.toHaveBeenCalled();
            expect(entries.map((r) => r.status)).toEqual(['pending', 'pending']);
        },
    );

    it('retains conflicts and server-held reports without submitting them again', async () => {
        const entries = [queued()];
        const store = outbox(entries);
        const send = vi.fn(async () => ({ status: 'waiting_receipt' as const, message: 'Menunggu owner.' }));
        const sync = new DeliverySynchronizer(store, send, () => true);

        await sync.sync();
        await sync.sync();

        expect(entries[0].status).toBe('waiting_receipt');
        expect(send).toHaveBeenCalledTimes(1);
        entries[0].status = 'conflict';
        await sync.sync();
        expect(send).toHaveBeenCalledTimes(1);
    });

    it('does not send cached data after the active account changes', async () => {
        const send = vi.fn();
        await new DeliverySynchronizer(outbox([queued()]), send, () => false).sync();
        expect(send).not.toHaveBeenCalled();
    });

    it('does not acknowledge or continue if the account changes while sending', async () => {
        let active = true;
        const store = outbox([queued(), { ...queued(), id: 'another-stop' }]);
        const send = vi.fn(async () => {
            active = false;
            return { status: 'accepted' as const, message: '' };
        });

        await new DeliverySynchronizer(store, send, () => active).sync();

        expect(send).toHaveBeenCalledTimes(1);
        expect(store.acknowledge).not.toHaveBeenCalled();
    });
});

it('rejects an offline report after its destination was revised without invalidating other stops', () => {
    const updated = { ...task, stops: task.stops.map((stop) => ({ ...stop, revision: 2 })) };
    expect(() => validateDeliveryReport(updated, report)).toThrow('Tujuan berubah');
    expect(validateDeliveryReport(updated, { ...report, stop_revision: 2 })).toMatchObject({ stop_revision: 2 });
});
