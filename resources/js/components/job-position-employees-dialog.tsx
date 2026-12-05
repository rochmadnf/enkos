import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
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

export function JobPositionEmployeesDialog({ name }: { name: string }) {
    return (
        <Dialog>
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
                            <TableRow>
                                <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                                    Belum ada pegawai yang menggunakan jabatan ini.
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </div>
                <DialogFooter>
                    <DialogClose render={<Button variant="outline" />}>
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden="true" />
                        Tutup
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
