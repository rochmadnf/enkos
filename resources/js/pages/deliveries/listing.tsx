import { useState, type ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { DataTableSearch } from '@/components/data-table/search';
import { DataTableFooter } from '@/components/data-table/footer';
import type { PaginationMeta } from '@/components/data-table';
import { focusFirstError, validate } from '@/lib/validation';
import { ListingSchema } from '@/schemas/listing';
import { Button } from '@/components/ui/button';
export function DeliveryListing({
    url,
    filters,
    meta,
    children,
}: {
    url: string;
    filters: { keyword?: string; page?: number; per_page?: number };
    meta: PaginationMeta;
    children: ReactNode | ((context: { isLoading: boolean }) => ReactNode);
}) {
    const [keyword, setKeyword] = useState(filters.keyword ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [failure, setFailure] = useState('');
    const visit = (extra: { page?: number; per_page?: number; keyword?: string } = {}) => {
        const check = validate(ListingSchema, { ...filters, keyword, ...extra });
        if (!check.success) {
            setError(Object.values(check.errors)[0]);
            focusFirstError(check.errors);
            return;
        }
        setError('');
        setBusy(true);
        setFailure('');
        router.get(url, check.data, {
            preserveState: true,
            preserveScroll: true,
            onError: (e) => setFailure(Object.values(e).join(' ')),
            onNetworkError: () => {
                setFailure('Daftar gagal dimuat. Coba lagi.');
                return false;
            },
            onFinish: () => setBusy(false),
        });
    };
    return (
        <div className="flex min-w-0 flex-col gap-4" aria-busy={busy}>
            <DataTableSearch
                value={keyword}
                onChange={setKeyword}
                onSubmit={() => visit({ page: 1 })}
                onClear={() => {
                    setKeyword('');
                    visit({ keyword: '', page: 1 });
                }}
                placeholder="Cari tujuan atau Mitra"
                error={error}
                errorId="listing-error"
            />
            {failure && (
                <div role="alert" className="type-body-sm text-destructive">
                    {failure}
                    <Button variant="outline" onClick={() => visit()}>
                        Coba lagi
                    </Button>
                </div>
            )}
            {typeof children === 'function' ? children({ isLoading: busy }) : children}
            <DataTableFooter meta={meta} onChange={visit} disabled={busy} />
        </div>
    );
}
