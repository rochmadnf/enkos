import { HugeiconsIcon } from '@hugeicons/react';
import { ChevronFirstIcon, ChevronLeftIcon, ChevronRightIcon, ChevronLastIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { PaginationMeta } from '.';
export function DataTableFooter({
    meta,
    onChange,
    disabled,
}: {
    meta: PaginationMeta;
    onChange: (params: { page?: number; per_page?: number }) => void;
    disabled: boolean;
}) {
    const pages = Array.from({ length: meta.last_page }, (_, index) => ({
        value: String(index + 1),
        label: `Halaman ${index + 1}`,
    }));
    return (
        <div className="flex flex-col items-center justify-between gap-4 xl:flex-row">
            <p className="type-body-sm text-muted-foreground" role="status">
                Menampilkan <strong>{meta.from ?? 0}</strong>–<strong>{meta.to ?? 0}</strong> dari{' '}
                <strong>{meta.total} data</strong>
            </p>
            <nav aria-label="Navigasi halaman tabel" className="flex flex-wrap items-center justify-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman pertama"
                    disabled={disabled || meta.current_page <= 1}
                    onClick={() => onChange({ page: 1 })}
                >
                    <HugeiconsIcon icon={ChevronFirstIcon} className="size-5" aria-hidden="true" />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman sebelumnya"
                    disabled={disabled || meta.current_page <= 1}
                    onClick={() => onChange({ page: meta.current_page - 1 })}
                >
                    <HugeiconsIcon icon={ChevronLeftIcon} className="size-5" aria-hidden="true" />
                </Button>
                <div className="w-36">
                    <Select
                        label="Pilih halaman"
                        value={String(meta.current_page)}
                        options={pages}
                        disabled={disabled || meta.last_page <= 1}
                        onChange={(value) => onChange({ page: Number(value) })}
                    />
                </div>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman berikutnya"
                    disabled={disabled || meta.current_page >= meta.last_page}
                    onClick={() => onChange({ page: meta.current_page + 1 })}
                >
                    <HugeiconsIcon icon={ChevronRightIcon} className="size-5" aria-hidden="true" />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman terakhir"
                    disabled={disabled || meta.current_page >= meta.last_page}
                    onClick={() => onChange({ page: meta.last_page })}
                >
                    <HugeiconsIcon icon={ChevronLastIcon} className="size-5" aria-hidden="true" />
                </Button>
            </nav>
            <div className="flex items-center gap-3">
                <span className="type-body-sm whitespace-nowrap">Per halaman</span>
                <Select
                    label="Jumlah data per halaman"
                    value={String(meta.per_page)}
                    disabled={disabled}
                    options={[5, 10, 15, 20, 50, 100].map((n) => ({ value: String(n), label: String(n) }))}
                    onChange={(value) => onChange({ page: 1, per_page: Number(value) })}
                />
            </div>
        </div>
    );
}
