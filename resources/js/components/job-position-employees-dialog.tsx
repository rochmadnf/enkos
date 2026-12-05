import { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { employees } from '@/actions/App/Http/Controllers/JobPositionController';
import { show } from '@/actions/App/Http/Controllers/EmployeeController';
import { validate } from '@/lib/validation';
import { ListingSchema } from '@/schemas/listing';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, ArrowLeft01Icon, ArrowRight01Icon, ReloadIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';

export function JobPositionEmployeesDialog({ name, positionId }: { name: string; positionId?: string }) {
    const [open, setOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [retry, setRetry] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<{
        data: { id: string; name: string; is_active: boolean }[];
        meta: { current_page: number; last_page: number; from: number | null };
    } | null>(null);
    useEffect(() => {
        if (!open || !positionId) return;
        const controller = new AbortController();
        const parsed = validate(ListingSchema, { page });
        if (!parsed.success) return;
        setLoading(true);
        setError('');
        void fetch(employees.url(positionId, { query: parsed.data }), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data) => {
                if (!controller.signal.aborted) setResult(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError('Daftar pegawai gagal dimuat.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [open, positionId, page, retry]);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
                render={<Button variant="link" />}
                aria-label={`Lihat pegawai dengan jabatan ${name}`}
                className="h-auto min-h-11 max-w-full justify-start px-0 text-left break-words whitespace-normal"
            >
                {name}
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
                <DialogHeader className="pr-10">
                    <DialogTitle className="break-words">Pegawai dengan jabatan {name}</DialogTitle>
                    <DialogDescription>
                        Daftar pegawai aktif dan nonaktif yang menggunakan jabatan ini.
                    </DialogDescription>
                </DialogHeader>
                <div className="min-w-0 overflow-x-auto rounded-md border border-border">
                    <Table>
                        <caption className="sr-only">Pegawai dengan jabatan {name}</caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>No.</TableHead>
                                <TableHead>Nama pegawai</TableHead>
                                <TableHead>Status pegawai</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {!loading &&
                                !error &&
                                result?.data.map((employee, offset) => (
                                    <TableRow key={employee.id}>
                                        <TableCell>{(result.meta.from ?? 1) + offset}</TableCell>
                                        <TableCell>
                                            <Link
                                                href={show(employee.id)}
                                                className="type-link underline-offset-4 hover:underline"
                                            >
                                                {employee.name}
                                            </Link>
                                        </TableCell>
                                        <TableCell>{employee.is_active ? 'Aktif' : 'Tidak Aktif'}</TableCell>
                                    </TableRow>
                                ))}
                            {(loading || error || !result?.data.length) && (
                                <TableRow>
                                    <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                                        {loading ? (
                                            <span role="status">Memuat pegawai…</span>
                                        ) : error ? (
                                            <div role="alert" className="flex flex-col items-center gap-3">
                                                <span>{error}</span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setRetry(retry + 1)}
                                                >
                                                    <HugeiconsIcon icon={ReloadIcon} className="size-5" />
                                                    Coba lagi
                                                </Button>
                                            </div>
                                        ) : (
                                            'Belum ada pegawai yang menggunakan jabatan ini.'
                                        )}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={loading || page <= 1}
                        onClick={() => setPage(page - 1)}
                        aria-label="Halaman pegawai sebelumnya"
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" />
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={loading || !result || page >= result.meta.last_page}
                        onClick={() => setPage(page + 1)}
                        aria-label="Halaman pegawai berikutnya"
                    >
                        <HugeiconsIcon icon={ArrowRight01Icon} className="size-5" />
                    </Button>
                    <DialogClose render={<Button variant="outline" />}>
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden="true" />
                        Tutup
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
