import { DestinationEditor } from './destination-editor';
import { useEffect, useRef, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Empty, EmptyHeader, EmptyDescription } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import {
    IndexedDeliveryOutbox,
    DeliverySynchronizer,
    type OfflineDeliveryTask,
    type OfflineDeliveryReport,
} from '@/lib/delivery-offline';
import { refreshDeliveryTasks, deliveryTransport } from '@/lib/delivery-transport';
import { isDeliveryAccount, type DeliveryAccount } from '@/lib/delivery-session';
import { offline, worker } from '@/routes/driver';
import { ReportEditor } from './report-editor';
import { kinds, conditions, loanPlan } from './components';
const labels = {
    pending: 'Tersimpan di perangkat',
    waiting_owner: 'Menunggu pengesahan Owner',
    waiting_receipt: 'Diterima server · menunggu penerimaan',
    accepted: 'Sudah diproses server',
    conflict: 'Konflik · hubungi owner',
    invalid: 'Ditolak · hubungi owner',
};
export function DriverWorkspace({ account }: { account: DeliveryAccount }) {
    const [tasks, setTasks] = useState<OfflineDeliveryTask[]>([]);
    const [queue, setQueue] = useState<OfflineDeliveryReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [destination, setDestination] = useState<{
        task: OfflineDeliveryTask;
        stop: OfflineDeliveryTask['stops'][number] | null;
    } | null>(null);
    const [online, setOnline] = useState(typeof navigator !== 'undefined' && navigator.onLine);
    useEffect(() => {
        const update = () => setOnline(navigator.onLine);
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        return () => {
            window.removeEventListener('online', update);
            window.removeEventListener('offline', update);
        };
    }, []);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const [notice, setNotice] = useState('');
    const [ready, setReady] = useState(false);
    const [selection, setSelection] = useState<{
        task: OfflineDeliveryTask;
        stop: OfflineDeliveryTask['stops'][number];
    } | null>(null);
    const [active, setActive] = useState(true);
    const syncRef = useRef<() => Promise<void>>(async () => {});
    const outboxRef = useRef<IndexedDeliveryOutbox | null>(null);
    useEffect(() => {
        let alive = true;
        let store: IndexedDeliveryOutbox | null = null;
        let token = '';
        let running = false;
        const current = () => alive && isDeliveryAccount(account.id);
        const load = async () => {
            if (!store || !current()) return;
            const nextTasks = await store.tasks();
            const reports = await store.reports();
            if (!current()) return;
            setTasks(nextTasks);
            setQueue(reports);
        };
        const accountChanged = () => {
            if (!isDeliveryAccount(account.id)) {
                setActive(false);
                setTasks([]);
                setQueue([]);
                setSelection(null);
            }
        };
        const sync = async () => {
            if (!store || !current() || running) return;
            running = true;
            setBusy(true);
            setFailure('');
            try {
                if (navigator.onLine) {
                    token = await refreshDeliveryTasks(account.id, store);
                    if (!current()) return;
                    const synchronizer = new DeliverySynchronizer(
                        store,
                        deliveryTransport(account.id, () => token),
                        current,
                    );
                    await synchronizer.sync();
                    if (current()) token = await refreshDeliveryTasks(account.id, store);
                }
                await load();
            } catch (error) {
                if (current())
                    setFailure(
                        error instanceof Error
                            ? error.message
                            : 'Sinkronisasi gagal. Laporan perangkat tetap tersimpan.',
                    );
            } finally {
                running = false;
                if (alive) setBusy(false);
            }
        };
        syncRef.current = sync;
        void IndexedDeliveryOutbox.open(account.id)
            .then(async (value) => {
                store = value;
                if (!current()) {
                    value.close();
                    return;
                }
                outboxRef.current = value;
                await load();
                if (alive) setLoading(false);
                await sync();
            })
            .catch((error) => {
                if (alive) {
                    setFailure(error instanceof Error ? error.message : 'Penyimpanan tidak tersedia.');
                    setLoading(false);
                }
            });
        const visible = () => {
            if (document.visibilityState === 'visible') void sync();
        };
        window.addEventListener('online', sync);
        window.addEventListener('storage', accountChanged);
        window.addEventListener('delivery-account-change', accountChanged);
        document.addEventListener('visibilitychange', visible);
        const interval = window.setInterval(() => {
            if (document.visibilityState === 'visible' && navigator.onLine) void sync();
        }, 30000);
        return () => {
            alive = false;
            window.clearInterval(interval);
            store?.close();
            outboxRef.current = null;
            window.removeEventListener('online', sync);
            window.removeEventListener('storage', accountChanged);
            window.removeEventListener('delivery-account-change', accountChanged);
            document.removeEventListener('visibilitychange', visible);
        };
    }, [account.id]);
    const prepare = async () => {
        setFailure('');
        try {
            if (!('serviceWorker' in navigator))
                throw new Error('Browser belum mendukung pembukaan ulang tugas saat offline.');
            const registration = await navigator.serviceWorker.register(worker.url(), { scope: '/' });
            const target = registration.active ?? registration.installing ?? registration.waiting;
            if (!target) throw new Error('Persiapan offline belum selesai.');
            if (target.state !== 'activated')
                await new Promise<void>((resolve, reject) => {
                    const limit = window.setTimeout(
                        () => reject(new Error('Persiapan offline belum selesai. Coba lagi saat terhubung.')),
                        20000,
                    );
                    target.addEventListener('statechange', () => {
                        if (target.state === 'activated') {
                            window.clearTimeout(limit);
                            resolve();
                        }
                        if (target.state === 'redundant') {
                            window.clearTimeout(limit);
                            reject(new Error('Persiapan offline gagal. Coba lagi.'));
                        }
                    });
                });
            if (!isDeliveryAccount(account.id)) return;
            setReady(true);
            setNotice(
                'Halaman offline siap. Tetap siapkan tugas terbaru sebelum berangkat. Sinkronisasi berjalan ketika aplikasi terbuka.',
            );
        } catch (error) {
            setFailure(
                error instanceof TypeError || error instanceof DOMException
                    ? 'Halaman offline belum dapat disiapkan. Gunakan koneksi aman dan coba lagi saat terhubung.'
                    : error instanceof Error
                      ? error.message
                      : 'Persiapan offline gagal.',
            );
        }
    };
    if (!active || !isDeliveryAccount(account.id))
        return (
            <p role="alert" className="type-body-md">
                Akun berubah atau sudah keluar. Buka aplikasi saat terhubung dan masuk dengan akun yang benar.
            </p>
        );
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <h1 className="type-display-lg">Tugas saya</h1>
            <p className="type-body-sm text-muted-foreground">
                {account.name} · Laporan disimpan dalam perangkat ini. Hubungkan aplikasi yang terbuka untuk
                sinkronisasi.
            </p>
            <div className="flex flex-wrap gap-4">
                <Button variant="outline" onClick={() => void syncRef.current()} disabled={busy || loading}>
                    {busy ? 'Menyinkronkan…' : 'Muat dan sinkronkan tugas'}
                </Button>
                <Button variant="outline" onClick={() => void prepare()}>
                    {ready ? 'Siapkan ulang offline' : 'Siapkan pembukaan offline'}
                </Button>
                {ready && (
                    <Button variant="outline" onClick={() => window.location.assign(offline.url())}>
                        Buka halaman offline
                    </Button>
                )}
            </div>
            {notice && (
                <p role="status" className="type-body-sm">
                    {notice}
                </p>
            )}
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            {loading && <Skeleton className="h-32 w-full" />}
            {!loading && !tasks.length && (
                <Empty>
                    <EmptyHeader>Belum ada tugas di perangkat</EmptyHeader>
                    <EmptyDescription>
                        Hubungkan jaringan dan muat tugas yang ditugaskan kepada akun ini.
                    </EmptyDescription>
                </Empty>
            )}
            {destination ? (
                <DestinationEditor
                    key={`${destination.task.id}:${destination.stop?.id ?? 'new'}:${destination.stop?.revision ?? 1}`}
                    task={destination.task}
                    stop={destination.stop}
                    onClose={() => setDestination(null)}
                    onSaved={() => {
                        setDestination(null);
                        setNotice('Tujuan tersimpan. Tugas sedang dimuat ulang.');
                        void syncRef.current();
                    }}
                />
            ) : selection ? (
                <ReportEditor
                    key={`${selection.task.id}:${selection.stop.id}`}
                    task={selection.task}
                    stop={selection.stop}
                    onClose={() => setSelection(null)}
                    onSave={async (input) => {
                        if (!outboxRef.current || !isDeliveryAccount(account.id))
                            throw new Error('Akun atau penyimpanan tidak tersedia. Laporan belum disimpan.');
                        await outboxRef.current.enqueue(input);
                        setQueue(await outboxRef.current.reports());
                        setNotice(
                            'Laporan berhasil tersimpan di perangkat. Periksa status server setelah sinkronisasi.',
                        );
                        setSelection(null);
                        void syncRef.current();
                    }}
                />
            ) : (
                tasks.map((task) => (
                    <Card key={task.id}>
                        <CardHeader>
                            <CardTitle>{task.number}</CardTitle>
                            <p className="type-body-sm">
                                {task.driver} · {task.truck}
                            </p>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            {task.combined && !task.completed && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="self-start"
                                        disabled={!online || busy || loading}
                                        onClick={() => setDestination({ task, stop: null })}
                                    >
                                        Tambah tujuan
                                    </Button>
                                    {!online && (
                                        <p className="type-body-sm text-muted-foreground">
                                            Hubungkan jaringan untuk menambah atau memperbaiki tujuan.
                                        </p>
                                    )}
                                    {!task.stops.length && (
                                        <p className="type-body-sm">
                                            Owner belum menentukan tujuan. Tambahkan tujuan saat online.
                                        </p>
                                    )}
                                </>
                            )}
                            {task.stops.map((stop) => {
                                const report = queue.find(
                                    (r) => r.data.task_id === task.id && r.data.stop_id === stop.id,
                                );
                                return (
                                    <section
                                        key={stop.id}
                                        className="flex flex-col gap-4 rounded-md border border-border p-4"
                                    >
                                        <h2 className="type-title-md">{stop.name}</h2>
                                        <p className="type-body-sm">{stop.address}</p>
                                        {stop.lines.map((l) => (
                                            <p key={l.id} className="type-body-sm">
                                                {l.product} · {kinds[l.kind]}
                                                {l.kind === 'loan_return'
                                                    ? ' · ' + loanPlan(l)
                                                    : ` · ${l.condition ? conditions[l.condition] + ' · ' : ''}${l.quantity} tabung`}
                                            </p>
                                        ))}
                                        {task.combined &&
                                            !task.completed &&
                                            !report &&
                                            !stop.report_status &&
                                            !stop.lines.some((line) => line.kind === 'loan_return') && (
                                                <Button
                                                    type="button"
                                                    variant="warning"
                                                    className="self-start"
                                                    disabled={
                                                        !online ||
                                                        busy ||
                                                        loading ||
                                                        stop.lines.some((line) => !line.product_id)
                                                    }
                                                    onClick={() => setDestination({ task, stop })}
                                                >
                                                    Perbaiki tujuan
                                                </Button>
                                            )}
                                        {report ? (
                                            <>
                                                <Badge variant="secondary">{labels[report.status]}</Badge>
                                                <p className="type-body-sm">
                                                    {report.message || 'Belum diterima server.'}
                                                </p>
                                                <p className="type-body-sm">
                                                    Penerima: {report.data.recipient} ·{' '}
                                                    {new Date(report.data.occurred_at).toLocaleString('id-ID')}
                                                </p>
                                            </>
                                        ) : stop.report_status ? (
                                            <>
                                                <Badge variant="secondary">{labels[stop.report_status]}</Badge>
                                                <p className="type-body-sm">{stop.report_message}</p>
                                            </>
                                        ) : task.completed ? (
                                            <Badge variant="secondary">Perjalanan selesai</Badge>
                                        ) : (
                                            <Button
                                                variant="outline"
                                                className="self-start"
                                                onClick={() => setSelection({ task, stop })}
                                                disabled={loading}
                                            >
                                                Catat penyerahan
                                            </Button>
                                        )}
                                    </section>
                                );
                            })}
                        </CardContent>
                    </Card>
                ))
            )}
            {!!queue.length && (
                <Card>
                    <CardHeader>
                        <CardTitle>Status laporan perangkat</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {queue.map((r) => (
                            <div key={r.id} className="type-body-sm">
                                <Badge variant="secondary">{labels[r.status]}</Badge>
                                <p>
                                    {r.data.recipient} · {new Date(r.data.occurred_at).toLocaleString('id-ID')}
                                </p>
                                <p>{r.message}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
            <p className="type-body-sm text-muted-foreground">
                Jangan hapus data browser sebelum laporan diproses server. Sinkronisasi saat aplikasi tertutup tidak
                dijamin.
            </p>
        </div>
    );
}
