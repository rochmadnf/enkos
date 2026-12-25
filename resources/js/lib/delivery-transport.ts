import * as v from 'valibot';
import { data, reports } from '@/routes/driver';
import { clearDeliveryAccount, isDeliveryAccount } from '@/lib/delivery-session';
import type { DeliverySyncResult, OfflineDeliveryReport, IndexedDeliveryOutbox } from '@/lib/delivery-offline';
const ServerReportSchema = v.object({
    task_id: v.pipe(v.string(), v.uuid()),
    stop_id: v.pipe(v.string(), v.uuid()),
    submission_id: v.pipe(v.string(), v.uuid()),
    status: v.picklist(['accepted', 'waiting_receipt', 'waiting_owner', 'conflict']),
    message: v.string(),
    payload: v.optional(v.unknown()),
});
// MySQL may reorder JSON object keys when it stores a report.
function comparableReport(payload: unknown) {
    return JSON.stringify(payload, (_, value) =>
        value && typeof value === 'object' && !Array.isArray(value)
            ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
            : value,
    );
}

export async function refreshDeliveryTasks(
    userId: string,
    outbox: Pick<IndexedDeliveryOutbox, 'saveTask' | 'reports' | 'acknowledge'>,
    signal?: AbortSignal,
): Promise<string> {
    let response: Response;
    try {
        response = await fetch(data.url(), { headers: { Accept: 'application/json' }, cache: 'no-store', signal });
    } catch {
        throw new Error('Koneksi server belum tersedia. Laporan perangkat tetap tersimpan; coba lagi saat terhubung.');
    }
    if (!response.ok)
        throw new Error(
            response.status === 401 || response.status === 403
                ? 'Sesi berakhir. Masuk kembali sebelum sinkronisasi.'
                : 'Tugas gagal dimuat. Laporan perangkat tetap tersimpan; coba lagi.',
        );
    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new Error('Sesi atau balasan server tidak tersedia. Masuk kembali sebelum sinkronisasi.');
    }
    const parsed = v.safeParse(
        v.object({
            user_id: v.string(),
            csrf_token: v.string(),
            tasks: v.array(v.unknown()),
            reports: v.array(ServerReportSchema),
        }),
        body,
    );
    if (!parsed.success) throw new Error('Balasan tugas tidak valid. Data perangkat dipertahankan.');
    if (parsed.output.user_id !== userId && isDeliveryAccount(userId)) clearDeliveryAccount();
    if (parsed.output.user_id !== userId || !isDeliveryAccount(userId))
        throw new Error('Akun sesi berubah. Laporan akun ini tidak dikirim.');
    for (const task of parsed.output.tasks) {
        if (!isDeliveryAccount(userId)) throw new Error('Akun berubah.');
        await outbox.saveTask(task);
    }
    for (const local of await outbox.reports()) {
        const server = parsed.output.reports.find(
            (s) => s.task_id === local.data.task_id && s.stop_id === local.data.stop_id,
        );
        if (!server) continue;
        if (!isDeliveryAccount(userId)) throw new Error('Akun berubah.');
        // A different submission is deliberately sent once so the server records the conflict audit.
        if (
            server.submission_id === local.submission_id &&
            server.payload &&
            comparableReport(server.payload) !==
                comparableReport({
                    ...local.data,
                    lines: [...local.data.lines].sort((a, b) => a.line_id.localeCompare(b.line_id)),
                })
        ) {
            await outbox.acknowledge(local.id, local.submission_id, {
                status: 'conflict',
                message: 'Laporan server telah dikoreksi owner. Data perangkat lama dipertahankan untuk pemeriksaan.',
            });
            continue;
        }
        if (server.submission_id === local.submission_id)
            await outbox.acknowledge(local.id, local.submission_id, { status: server.status, message: server.message });
    }
    return parsed.output.csrf_token;
}
export function deliveryTransport(userId: string, token: () => string) {
    return async (report: OfflineDeliveryReport): Promise<DeliverySyncResult> => {
        if (!isDeliveryAccount(userId))
            return { status: 'authentication_required', message: 'Akun berubah. Laporan tetap tersimpan.' };
        let response: Response;
        try {
            response = await fetch(reports.url(report.data.task_id), {
                method: 'POST',
                cache: 'no-store',
                credentials: 'same-origin',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': token() },
                body: JSON.stringify({ ...report.data, submission_id: report.submission_id }),
            });
        } catch {
            return { status: 'retry', message: 'Jaringan belum tersedia. Laporan tetap tersimpan.' };
        }
        if ([401, 403, 419].includes(response.status))
            return {
                status: 'authentication_required',
                message: 'Masuk kembali dengan akun yang sama untuk sinkronisasi.',
            };
        if (response.status === 422) {
            const body = (await response.json()) as { errors?: Record<string, string[]> };
            return {
                status: 'invalid',
                message:
                    Object.values(body.errors ?? {})
                        .flat()
                        .join(' ') || 'Laporan ditolak. Hubungi owner untuk pemeriksaan.',
            };
        }
        if (!response.ok) return { status: 'retry', message: 'Server belum dapat memproses laporan. Coba lagi.' };
        try {
            return (await response.json()) as DeliverySyncResult;
        } catch {
            return {
                status: 'retry',
                message: 'Balasan server tidak valid. Laporan tetap tersimpan; coba lagi setelah masuk.',
            };
        }
    };
}
