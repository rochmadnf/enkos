import type { GenericSchema } from 'valibot';
import { validate, focusFirstError } from '@/lib/validation';
import { ListingSchema } from '@/schemas/listing';
import type { RowData, TableOptions } from '@tanstack/react-table';
import { useCallback, useEffect, useRef, useState, useId } from 'react';
import { router, usePage } from '@inertiajs/react';
import { useDebounceCallback } from 'usehooks-ts';
import { DataTable, useDataTable, type DataTableFeatures, type PaginationMeta } from '@/components/data-table';
import { DataTableFooter } from '@/components/data-table/footer';
import { DataTableSearch } from '@/components/data-table/search';
import { FieldError } from '@/components/ui/field';
import type { ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ReloadIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { cn } from 'cn';
export type ListingFilters = {
    [key: string]: string | number | undefined;
    location_id?: string;
    type?: string;
    job_position_id?: string;
    employment_type?: string;
    keyword?: string;
    role_id?: string;
    status?: string;
    per_page?: number;
    page?: number;
};
export type DataTableToolbarContext = {
    isLoading: boolean;
    applyFilters: (changes: Partial<ListingFilters>, onSuccess?: () => void) => void;
};
export type ListingPage<T> = {
    data: T[];
    links: { first: string | null; last: string | null; prev: string | null; next: string | null };
    meta: PaginationMeta;
};
export function ResourceDataTable<T extends RowData>({
    data,
    columns,
    meta,
    url,
    getRowId,
    filters,
    caption,
    placeholder,
    dataProp = 'resources',
    reloadProps = ['filters'],
    toolbar,
    disabled = false,
    inlineFeedback = false,
    stackToolbarOnMobile = false,
    emptyMessage,
    filterSchema = ListingSchema,
}: {
    data: T[];
    columns: TableOptions<DataTableFeatures, T>['columns'];
    meta: PaginationMeta;
    url: string;
    getRowId: (row: T) => string;
    filters: ListingFilters;
    caption: string;
    placeholder: string;
    dataProp?: string;
    reloadProps?: string[];
    toolbar?: ReactNode | ((context: DataTableToolbarContext) => ReactNode);
    disabled?: boolean;
    inlineFeedback?: boolean;
    stackToolbarOnMobile?: boolean;
    emptyMessage?: ReactNode;
    filterSchema?: GenericSchema;
}) {
    const searchErrorId = useId();
    const { url: currentUrl } = usePage();
    const [keyword, setKeyword] = useState(filters.keyword ?? '');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [requestError, setRequestError] = useState('');
    const lastRequest = useRef<Record<string, string | number | undefined>>({});
    const activeRequest = useRef<{ cancel: () => void } | null>(null);
    const generation = useRef(0);
    const table = useDataTable({
        data,
        columns,
        getRowId,
        manualPagination: true,
        rowCount: meta.total,
        state: { pagination: { pageIndex: meta.current_page - 1, pageSize: meta.per_page } },
    });
    function visit(changes: Record<string, string | number | undefined>, onSuccess?: () => void, focusErrors = false) {
        activeRequest.current?.cancel();
        const id = ++generation.current;
        const result = validate(filterSchema, { ...filters, keyword, ...changes });
        setErrors(result.success ? {} : result.errors);
        if (!result.success) {
            activeRequest.current = null;
            setLoading(false);
            if (focusErrors) focusFirstError(result.errors);
            return;
        }
        const query = result.data as Record<string, string | number | undefined>;
        lastRequest.current = query;
        setRequestError('');
        router.get(
            url,
            Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '' && value !== undefined)),
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: [dataProp, ...reloadProps],
                onStart: () => setLoading(true),
                onSuccess,
                onError: (errors) => {
                    setErrors(errors);
                    focusFirstError(errors);
                },
                ...(inlineFeedback && {
                    onNetworkError: () => {
                        if (generation.current === id) {
                            setRequestError('Data gagal dimuat. Periksa koneksi Anda lalu coba lagi.');
                        }
                        return false;
                    },
                    onHttpException: (response: { status: number }) => {
                        if (response.status === 403 || response.status === 404) return;
                        if (generation.current === id) {
                            setRequestError('Data gagal dimuat. Coba lagi.');
                        }
                        return false;
                    },
                }),
                onCancelToken: (token) => {
                    activeRequest.current = token;
                },
                onFinish: () => {
                    if (generation.current === id) {
                        setLoading(false);
                        activeRequest.current = null;
                    }
                },
            },
        );
    }
    const visitRef = useRef(visit);
    useEffect(() => {
        visitRef.current = visit;
    });
    const runSearch = useCallback((value: string) => visitRef.current({ keyword: value.trim(), page: 1 }), []);
    const debounced = useDebounceCallback(runSearch, 500);
    useEffect(() => {
        setKeyword(filters.keyword ?? '');
    }, [filters.keyword, currentUrl]);
    useEffect(() => {
        const off = router.on('navigate', (event) => {
            if (event.detail.type === 'history') {
                debounced.cancel();
                activeRequest.current?.cancel();
            }
        });
        return () => {
            off();
            debounced.cancel();
            activeRequest.current?.cancel();
        };
    }, [debounced]);
    return (
        <div className="@container/data-table flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-2">
                <div
                    className={cn(
                        'flex items-end gap-2 @min-[40rem]/data-table:gap-4',
                        stackToolbarOnMobile && 'flex-col items-stretch md:flex-row md:items-end',
                    )}
                >
                    <DataTableSearch
                        value={keyword}
                        placeholder={placeholder}
                        error={errors.keyword}
                        errorId={searchErrorId}
                        onChange={(value) => {
                            activeRequest.current?.cancel();
                            setKeyword(value);
                            setErrors((errors) => ({ ...errors, keyword: '' }));
                            debounced(value);
                        }}
                        onSubmit={() => {
                            debounced.cancel();
                            visit({ keyword: keyword.trim(), page: 1 }, undefined, true);
                        }}
                        onClear={() => {
                            debounced.cancel();
                            setKeyword('');
                            visit({ keyword: '', page: 1 });
                        }}
                    />
                    {toolbar && (
                        <div
                            className={cn(
                                'ml-auto flex h-11 shrink-0 items-center justify-end',
                                stackToolbarOnMobile && 'ml-0 justify-start md:ml-auto md:justify-end',
                            )}
                        >
                            {typeof toolbar === 'function'
                                ? toolbar({
                                      isLoading: loading,
                                      applyFilters: (changes, onSuccess) => {
                                          debounced.cancel();
                                          visit({ ...changes, keyword: keyword.trim(), page: 1 }, onSuccess, true);
                                      },
                                  })
                                : toolbar}
                        </div>
                    )}
                </div>
                {Object.entries(errors).map(
                    ([key, message]) =>
                        message && (
                            <FieldError key={key} id={key === 'keyword' ? searchErrorId : undefined}>
                                {message}
                            </FieldError>
                        ),
                )}
            </div>
            {inlineFeedback && loading && (
                <p role="status" className="type-body-sm text-muted-foreground">
                    Memuat data…
                </p>
            )}
            {inlineFeedback && requestError && (
                <div className="flex flex-wrap items-center gap-4">
                    <p role="alert" className="type-body-sm text-destructive">
                        {requestError}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={loading}
                        onClick={() => visit(lastRequest.current)}
                    >
                        <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                        Coba lagi
                    </Button>
                </div>
            )}
            <DataTable
                table={table}
                caption={caption}
                isLoading={loading && !inlineFeedback}
                emptyMessage={
                    emptyMessage ??
                    (filters.keyword || filters.role_id || filters.status
                        ? 'Tidak ada data yang sesuai pencarian atau filter.'
                        : 'Belum ada data.')
                }
                footer={
                    <DataTableFooter
                        meta={meta}
                        disabled={disabled || loading}
                        onChange={(params) => {
                            debounced.cancel();
                            visit(params, undefined, true);
                        }}
                    />
                }
            />
        </div>
    );
}
