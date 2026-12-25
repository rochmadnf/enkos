import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import { refreshDeliveryTasks, deliveryTransport } from '@/lib/delivery-transport';
import { prepareDeliveryAccount, clearDeliveryAccount, isDeliveryAccount } from '@/lib/delivery-session';
import type { OfflineDeliveryReport } from '@/lib/delivery-offline';
const account = '019b5e44-1234-7123-8123-123456789001';
const task = '019b5e44-1234-7123-8123-123456789002';
const stop = '019b5e44-1234-7123-8123-123456789003';
const submission = '019b5e44-1234-7123-8123-123456789004';
const report: OfflineDeliveryReport = {
    id: `${task}:${stop}`,
    submission_id: submission,
    status: 'pending',
    message: '',
    data: {
        task_id: task,
        stop_id: stop,
        revision: 1,
        occurred_at: '2026-12-22T06:30:00.000Z',
        recipient: 'Sari',
        note: '',
        lines: [],
    },
};
beforeEach(() => {
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => map.set(k, v),
        removeItem: (k: string) => map.delete(k),
    });
    vi.stubGlobal('window', { dispatchEvent: vi.fn() });
    prepareDeliveryAccount({ id: account, name: 'Andi' });
});
afterEach(() => vi.unstubAllGlobals());
const outbox = () => ({ saveTask: vi.fn(), reports: vi.fn().mockResolvedValue([report]), acknowledge: vi.fn() });
const server = (extra: Record<string, unknown> = {}) =>
    new Response(JSON.stringify({ user_id: account, csrf_token: 'fresh-token', tasks: [], reports: [], ...extra }));
it('verifies the current server account before writing tasks or acknowledging reports', async () => {
    const box = outbox();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(server({ user_id: 'different-user' })));
    await expect(refreshDeliveryTasks(account, box)).rejects.toThrow('Akun sesi berubah');
    expect(box.saveTask).not.toHaveBeenCalled();
    expect(box.acknowledge).not.toHaveBeenCalled();
});
it('acknowledges waiting reports when the same server submission becomes accepted', async () => {
    const box = outbox();
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            server({
                reports: [
                    {
                        task_id: task,
                        stop_id: stop,
                        submission_id: submission,
                        status: 'accepted',
                        message: 'Diproses.',
                        payload: report.data,
                    },
                ],
            }),
        ),
    );
    expect(await refreshDeliveryTasks(account, box)).toBe('fresh-token');
    expect(box.acknowledge).toHaveBeenCalledWith(report.id, submission, { status: 'accepted', message: 'Diproses.' });
});
it('marks old device content as conflict when owner corrected its server report', async () => {
    const box = outbox();
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            server({
                reports: [
                    {
                        task_id: task,
                        stop_id: stop,
                        submission_id: submission,
                        status: 'accepted',
                        message: 'Diproses.',
                        payload: { ...report.data, recipient: 'Nama terkoreksi' },
                    },
                ],
            }),
        ),
    );
    await refreshDeliveryTasks(account, box);
    expect(box.acknowledge).toHaveBeenCalledWith(
        report.id,
        submission,
        expect.objectContaining({ status: 'conflict' }),
    );
});
it('leaves a different device submission pending so its conflict reaches server audit', async () => {
    const box = outbox();
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            server({
                reports: [
                    {
                        task_id: task,
                        stop_id: stop,
                        submission_id: account,
                        status: 'accepted',
                        message: 'Dipulihkan owner.',
                    },
                ],
            }),
        ),
    );
    await refreshDeliveryTasks(account, box);
    expect(box.acknowledge).not.toHaveBeenCalled();
});
it('sends stable report identity and actual time with fresh csrf token without caching the response', async () => {
    const fetcher = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ status: 'accepted', message: 'Diproses.' })));
    vi.stubGlobal('fetch', fetcher);
    await deliveryTransport(account, () => 'token')(report);
    const config = fetcher.mock.calls[0][1];
    expect(config.cache).toBe('no-store');
    expect(config.headers['X-CSRF-TOKEN']).toBe('token');
    expect(JSON.parse(config.body)).toEqual({ ...report.data, submission_id: submission });
});
it.each([401, 403, 419])('stops synchronization when server returns session status %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status })));
    expect((await deliveryTransport(account, () => 'token')(report)).status).toBe('authentication_required');
});
it('keeps retryable reports when the network or server fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect((await deliveryTransport(account, () => 'token')(report)).status).toBe('retry');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
    expect((await deliveryTransport(account, () => 'token')(report)).status).toBe('retry');
});
it('clears active account access on logout and refuses another send', async () => {
    clearDeliveryAccount();
    expect(isDeliveryAccount(account)).toBe(false);
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect((await deliveryTransport(account, () => 'token')(report)).status).toBe('authentication_required');
    expect(fetcher).not.toHaveBeenCalled();
});

it('explains a task refresh network failure in Indonesian without modifying device data', async () => {
    const box = outbox();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(refreshDeliveryTasks(account, box)).rejects.toThrow('Koneksi server belum tersedia.');
    expect(box.saveTask).not.toHaveBeenCalled();
    expect(box.acknowledge).not.toHaveBeenCalled();
});

it('acknowledges a loan return waiting for owner approval despite reordered database keys', async () => {
    const box = outbox();
    const data = { ...report.data, lines: [{ line_id: account, received: 3, returned_empty: 0, loan_empty: 2 }] };
    box.reports.mockResolvedValue([{ ...report, data }]);
    const payload = { ...data, lines: [{ loan_empty: 2, returned_empty: 0, received: 3, line_id: account }] };
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            server({
                reports: [
                    {
                        task_id: task,
                        stop_id: stop,
                        submission_id: submission,
                        status: 'waiting_owner',
                        message: 'Menunggu Owner.',
                        payload,
                    },
                ],
            }),
        ),
    );
    await refreshDeliveryTasks(account, box);
    expect(box.acknowledge).toHaveBeenCalledWith(
        report.id,
        submission,
        expect.objectContaining({ status: 'waiting_owner' }),
    );
});
