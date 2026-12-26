import * as v from 'valibot';

const Identifier = v.pipe(v.string('Pengenal wajib berupa teks.'), v.uuid('Pengenal tidak valid.'));
const Count = v.pipe(
    v.number('Jumlah wajib berupa angka.'),
    v.integer('Jumlah harus bulat.'),
    v.minValue(0, 'Jumlah minimal nol.'),
    v.maxValue(Number.MAX_SAFE_INTEGER, 'Jumlah terlalu besar.'),
);
const Revision = v.pipe(
    v.number('Versi tugas tidak valid.'),
    v.integer('Versi tugas tidak valid.'),
    v.minValue(1, 'Versi tugas tidak valid.'),
);
const TaskLine = v.object({
    product_id: v.optional(Identifier),
    id: Identifier,
    product: v.string(),
    kind: v.picklist(['refill', 'new', 'storage', 'loan_return']),
    loan_empty: v.optional(Count),
    loan_date: v.optional(v.string()),
    loan_condition: v.optional(v.picklist(['filled', 'empty'])),
    condition: v.optional(v.picklist(['filled', 'empty', 'damaged'])),
    quantity: Count,
});
const TaskSchema = v.object({
    id: Identifier,
    revision: Revision,
    number: v.string(),
    completed: v.optional(v.boolean()),
    combined: v.optional(v.boolean()),
    driver: v.string(),
    truck: v.string(),
    stops: v.array(
        v.object({
            id: Identifier,
            revision: v.optional(Revision),
            partner_id: v.optional(v.nullable(Identifier)),
            due_date: v.optional(v.nullable(v.string())),
            name: v.string(),
            address: v.string(),
            report_status: v.optional(v.picklist(['accepted', 'waiting_receipt', 'waiting_owner', 'conflict'])),
            report_message: v.optional(v.string()),
            lines: v.array(TaskLine),
        }),
    ),
});
const ReportSchema = v.object(
    {
        task_id: Identifier,
        stop_id: Identifier,
        stop_revision: v.optional(Revision),
        revision: Revision,
        occurred_at: v.pipe(v.string('Waktu penyerahan wajib diisi.'), v.isoTimestamp('Waktu penyerahan tidak valid.')),
        recipient: v.pipe(
            v.string('Nama penerima wajib diisi.'),
            v.trim(),
            v.minLength(1, 'Nama penerima wajib diisi.'),
            v.maxLength(150, 'Nama penerima maksimal 150 karakter.'),
        ),
        note: v.pipe(
            v.string('Catatan wajib berupa teks.'),
            v.trim(),
            v.maxLength(2000, 'Catatan maksimal 2.000 karakter.'),
        ),
        lines: v.pipe(
            v.array(
                v.object(
                    { line_id: Identifier, received: Count, returned_empty: Count, loan_empty: v.optional(Count) },
                    'Rincian penyerahan tidak valid.',
                ),
                'Rincian penyerahan wajib berupa daftar.',
            ),
            v.minLength(1, 'Isi minimal satu rincian penyerahan.'),
        ),
    },
    'Data laporan tidak valid.',
);

export type OfflineDeliveryTask = v.InferOutput<typeof TaskSchema>;
export type OfflineDeliveryInput = v.InferOutput<typeof ReportSchema>;
export type DeliveryQueueStatus = 'pending' | 'accepted' | 'waiting_receipt' | 'waiting_owner' | 'conflict' | 'invalid';
export type OfflineDeliveryReport = {
    id: string;
    submission_id: string;
    data: OfflineDeliveryInput;
    status: DeliveryQueueStatus;
    message: string;
};
const SyncResultSchema = v.object({
    status: v.picklist([
        'accepted',
        'waiting_receipt',
        'waiting_owner',
        'conflict',
        'invalid',
        'authentication_required',
        'retry',
    ]),
    message: v.string(),
});
export type DeliverySyncResult = v.InferOutput<typeof SyncResultSchema>;
export interface DeliveryOutbox {
    reports(): Promise<OfflineDeliveryReport[]>;
    acknowledge(id: string, submissionId: string, result: DeliverySyncResult): Promise<void>;
}

export function validateDeliveryReport(task: OfflineDeliveryTask, input: unknown): OfflineDeliveryInput {
    const parsed = v.safeParse(ReportSchema, input);
    if (!parsed.success) throw new Error(parsed.issues[0].message);
    const report = parsed.output;
    if (report.task_id !== task.id || report.revision !== task.revision) {
        throw new Error('Versi tugas berbeda. Hubungkan perangkat dan periksa tugas terbaru.');
    }
    const stop = task.stops.find((s) => s.id === report.stop_id);
    if (stop && (report.stop_revision ?? 1) !== (stop.revision ?? 1)) {
        throw new Error('Tujuan berubah. Hubungkan perangkat dan periksa tugas terbaru.');
    }
    if (
        !stop ||
        report.lines.length !== stop.lines.length ||
        new Set(report.lines.map((l) => l.line_id)).size !== report.lines.length
    ) {
        throw new Error('Rincian laporan tidak sesuai dengan tujuan tugas.');
    }
    for (const row of report.lines) {
        const line = stop.lines.find((l) => l.id === row.line_id);
        const quantity = row.received + (row.loan_empty ?? 0);
        if (!line || quantity > line.quantity) throw new Error('Jumlah diterima melebihi rencana tugas.');
        if ((row.loan_empty !== undefined) !== (line.kind === 'loan_return'))
            throw new Error('Jumlah kosong harus diisi khusus untuk pengembalian pinjaman.');
        if (
            task.combined === false &&
            line.kind === 'loan_return' &&
            ((row.loan_empty ?? 0) > (line.loan_empty ?? 0) || row.received > line.quantity - (line.loan_empty ?? 0))
        ) {
            throw new Error('Jumlah isi atau kosong melebihi muatan tugas.');
        }
        if (row.returned_empty !== (line.kind === 'refill' ? row.received : 0)) {
            throw new Error('Tabung kosong wajib sesuai jumlah refill dengan ukuran yang sama.');
        }
        if (quantity < line.quantity && !report.note) throw new Error('Catatan sisa barang wajib diisi.');
    }
    return report;
}

type Stores = { tasks: IDBObjectStore; reports: IDBObjectStore };

/** Persistent driver data for one account. Storage failures must be shown to the driver. */
export class IndexedDeliveryOutbox implements DeliveryOutbox {
    private constructor(private readonly database: IDBDatabase) {}

    static open(
        userId: string,
        factory: IDBFactory | undefined = globalThis.indexedDB,
    ): Promise<IndexedDeliveryOutbox> {
        if (!factory)
            return Promise.reject(
                new Error('Penyimpanan offline tidak tersedia pada browser ini. Laporan belum disimpan.'),
            );
        if (!v.safeParse(Identifier, userId).success) return Promise.reject(new Error('Akun perangkat tidak valid.'));
        return new Promise((resolve, reject) => {
            const request = factory.open(`enkos-driver-${userId}`, 1);
            let refused = false;
            request.onupgradeneeded = () => {
                request.result.createObjectStore('tasks', { keyPath: 'id' });
                request.result.createObjectStore('reports', { keyPath: 'id' });
            };
            request.onblocked = () => {
                refused = true;
                reject(new Error('Tutup tab tugas lain, lalu coba membuka penyimpanan lagi.'));
            };
            request.onerror = () =>
                reject(new Error('Penyimpanan perangkat tidak dapat dibuka. Laporan belum disimpan.'));
            request.onsuccess = () => {
                const db = request.result;
                if (refused) {
                    db.close();
                    return;
                }
                db.onversionchange = () => db.close();
                resolve(new IndexedDeliveryOutbox(db));
            };
        });
    }

    private transaction<T>(
        mode: IDBTransactionMode,
        action: (stores: Stores, done: (value: T) => void, fail: (error: Error) => void) => void,
    ): Promise<T> {
        return new Promise((resolve, reject) => {
            const tx = this.database.transaction(['tasks', 'reports'], mode);
            let value: T;
            let failure: Error | undefined;
            tx.oncomplete = () => resolve(value);
            tx.onabort = () =>
                reject(failure ?? new Error('Penyimpanan perangkat gagal. Laporan belum tersimpan; coba lagi.'));
            tx.onerror = () => {
                failure ??= new Error('Penyimpanan perangkat gagal. Laporan belum tersimpan; coba lagi.');
            };
            const fail = (error: Error) => {
                failure = error;
                tx.abort();
            };
            try {
                action(
                    { tasks: tx.objectStore('tasks'), reports: tx.objectStore('reports') },
                    (result) => {
                        value = result;
                    },
                    fail,
                );
            } catch (error) {
                fail(error instanceof Error ? error : new Error('Penyimpanan perangkat gagal.'));
            }
        });
    }

    async saveTask(input: unknown): Promise<void> {
        const parsed = v.safeParse(TaskSchema, input);
        if (!parsed.success) throw new Error('Data tugas tidak valid dan belum disimpan.');
        const task = parsed.output;
        return this.transaction<void>('readwrite', ({ tasks, reports }, done, fail) => {
            reports.getAll().onsuccess = (event) => {
                const pending = (event.target as IDBRequest<OfflineDeliveryReport[]>).result.some(
                    (r) => r.data.task_id === task.id && r.data.revision !== task.revision && r.status === 'pending',
                );
                if (pending) {
                    fail(new Error('Ada laporan belum tersinkron untuk versi tugas sebelumnya. Jangan timpa tugas.'));
                    return;
                }
                tasks.put(task);
                done();
            };
        });
    }

    tasks(): Promise<OfflineDeliveryTask[]> {
        return this.transaction('readonly', ({ tasks }, done) => {
            tasks.getAll().onsuccess = (event) => done((event.target as IDBRequest<OfflineDeliveryTask[]>).result);
        });
    }

    reports(): Promise<OfflineDeliveryReport[]> {
        return this.transaction('readonly', ({ reports }, done) => {
            reports.getAll().onsuccess = (event) => done((event.target as IDBRequest<OfflineDeliveryReport[]>).result);
        });
    }

    enqueue(input: unknown): Promise<OfflineDeliveryReport> {
        const parsed = v.safeParse(ReportSchema, input);
        if (!parsed.success) return Promise.reject(new Error(parsed.issues[0].message));
        const data = parsed.output;
        const id = `${data.task_id}:${data.stop_id}`;
        return this.transaction('readwrite', ({ tasks, reports }, done, fail) => {
            tasks.get(data.task_id).onsuccess = (event) => {
                const task = (event.target as IDBRequest<OfflineDeliveryTask | undefined>).result;
                if (!task) {
                    fail(new Error('Tugas belum tersedia di perangkat ini.'));
                    return;
                }
                try {
                    validateDeliveryReport(task, data);
                } catch (error) {
                    fail(error as Error);
                    return;
                }
                reports.get(id).onsuccess = (reportEvent) => {
                    const existing = (reportEvent.target as IDBRequest<OfflineDeliveryReport | undefined>).result;
                    if (existing) {
                        if (JSON.stringify(existing.data) !== JSON.stringify(data)) {
                            fail(new Error('Laporan sudah disimpan. Koreksi memerlukan pemeriksaan owner.'));
                            return;
                        }
                        done(existing);
                        return;
                    }
                    const report: OfflineDeliveryReport = {
                        id,
                        submission_id: crypto.randomUUID(),
                        data,
                        status: 'pending',
                        message: '',
                    };
                    reports.add(report);
                    done(report);
                };
            };
        });
    }

    acknowledge(id: string, submissionId: string, result: DeliverySyncResult): Promise<void> {
        if (result.status === 'authentication_required' || result.status === 'retry') return Promise.resolve();
        const status = result.status;
        return this.transaction<void>('readwrite', ({ reports }, done, fail) => {
            reports.get(id).onsuccess = (event) => {
                const report = (event.target as IDBRequest<OfflineDeliveryReport | undefined>).result;
                if (!report || report.submission_id !== submissionId) {
                    fail(new Error('Identitas balasan sinkronisasi berbeda.'));
                    return;
                }
                if (report.status === 'accepted') {
                    done();
                    return;
                }
                reports.put({ ...report, status, message: result.message });
                done();
            };
        });
    }

    close(): void {
        this.database.close();
    }
}

/** The server transport must authenticate this account and deduplicate submission_id and task/stop. */
export class DeliverySynchronizer {
    private running: Promise<void> | null = null;

    constructor(
        private readonly outbox: DeliveryOutbox,
        private readonly send: (report: OfflineDeliveryReport) => Promise<DeliverySyncResult>,
        private readonly isCurrentAccount: () => boolean,
    ) {}

    sync(): Promise<void> {
        if (this.running) return this.running;
        this.running = this.flush().finally(() => {
            this.running = null;
        });
        return this.running;
    }

    private async flush(): Promise<void> {
        for (const report of await this.outbox.reports()) {
            if (!this.isCurrentAccount()) return;
            if (report.status !== 'pending') continue;
            const parsed = v.safeParse(SyncResultSchema, await this.send(report));
            if (!parsed.success)
                throw new Error('Balasan server tidak valid. Laporan tetap tersimpan dan dapat dicoba lagi.');
            const response = parsed.output;
            if (!this.isCurrentAccount()) return;
            if (response.status === 'authentication_required' || response.status === 'retry') return;
            await this.outbox.acknowledge(report.id, report.submission_id, response);
        }
    }
}
