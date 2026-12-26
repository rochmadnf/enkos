import { useRef, useState } from 'react';
import { Cancel01Icon, Delete02Icon, PencilLineIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { DataTableSearch } from '@/components/data-table/search';
import { DataTableFooter } from '@/components/data-table/footer';
import { FormField } from '@/components/form-field';
import { TableActionButton } from '@/components/table-action-button';
import { ConfirmAction } from '@/components/confirm-action';
import { useIsMobile } from '@/hooks/use-mobile';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate } from '@/lib/validation';
import { LetterClassificationSchema, LetterClassificationListingSchema } from '@/schemas/purchase';
import { destroy, store, update } from '@/routes/purchases/classifications';
import type { Classification } from './types';

export function Classifications({
    items,
    open,
    onClose,
}: {
    items: Classification[];
    open: boolean;
    onClose: () => void;
}) {
    const isMobile = useIsMobile();
    const [tab, setTab] = useState('list');
    const [editing, setEditing] = useState<Classification | null>(null);
    const [deleting, setDeleting] = useState<Classification | null>(null);
    const [failure, setFailure] = useState('');
    const [keyword, setKeyword] = useState('');
    const [search, setSearch] = useState('');
    const [searchError, setSearchError] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(5);
    const pending = useRef(false);
    const nameInput = useRef<HTMLInputElement>(null);
    const listHeading = useRef<HTMLHeadingElement>(null);
    const { form, bind, submit } = useValibotForm(LetterClassificationSchema, { code: '', name: '' });
    const busy = form.processing || deleting !== null;
    const reset = () => {
        form.setData({ code: '', name: '' });
        form.clearErrors();
        setEditing(null);
        setFailure('');
        setTab('list');
    };
    const filter = (value: string) => {
        setKeyword(value);
        const result = validate(LetterClassificationListingSchema, { keyword: value });
        if (!result.success) {
            setSearchError(result.errors.keyword ?? 'Pencarian tidak valid.');
            return;
        }
        setSearchError('');
        setSearch(result.data.keyword.trim().toLocaleLowerCase('id-ID'));
        setPage(1);
    };
    const filtered = items
        .filter((item) => `${item.code} ${item.name}`.toLocaleLowerCase('id-ID').includes(search))
        .sort((a, b) => a.code.localeCompare(b.code, 'id-ID'));
    const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
    const currentPage = Math.min(page, lastPage);
    const offset = (currentPage - 1) * perPage;
    const helper = createDataTableColumnHelper<Classification>();
    const table = useDataTable({
        data: filtered.slice(offset, offset + perPage),
        columns: helper.columns([
            helper.accessor('code', { header: 'Kode' }),
            helper.accessor('name', { header: 'Nama', meta: { className: 'min-w-40 whitespace-normal break-words' } }),
            helper.display({
                id: 'actions',
                header: 'Aksi',
                cell: ({ row }) => (
                    <div className="flex items-center gap-2">
                        <TableActionButton
                            icon={PencilLineIcon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            disabled={busy}
                            onClick={() => {
                                setEditing(row.original);
                                form.setData({ code: row.original.code, name: row.original.name });
                                form.clearErrors();
                                setFailure('');
                                setTab('form');
                                requestAnimationFrame(() => nameInput.current?.focus());
                            }}
                        />
                        {row.original.can_delete && (
                            <TableActionButton
                                icon={Delete02Icon}
                                label="Hapus"
                                subject={row.original.name}
                                tone="delete"
                                disabled={busy}
                                onClick={() => setDeleting(row.original)}
                            />
                        )}
                    </div>
                ),
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: { pagination: { pageIndex: currentPage - 1, pageSize: perPage } },
    });
    const formPanel = (
        <form
            noValidate
            aria-busy={form.processing}
            className="flex min-w-0 flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (pending.current || busy) return;
                pending.current = true;
                setFailure('');
                const sent = submit(editing ? 'put' : 'post', editing ? update.url(editing.id) : store.url(), {
                    preserveScroll: true,
                    onSuccess: reset,
                    onNetworkError: () => {
                        setFailure('Koneksi gagal. Isian tetap tersedia; silakan coba lagi.');
                        return false;
                    },
                    onFinish: () => {
                        pending.current = false;
                    },
                });
                if (!sent) pending.current = false;
            }}
        >
            <h2 className="type-title-md">{editing ? 'Ubah klasifikasi' : 'Tambah klasifikasi'}</h2>
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <FormField
                label="Kode klasifikasi"
                {...bind('code')}
                error={form.errors.code}
                disabled={busy || !!editing}
                placeholder="Contoh: 001"
                required
            />
            <FormField
                ref={nameInput}
                label="Nama klasifikasi"
                {...bind('name')}
                error={form.errors.name}
                disabled={busy}
                placeholder="Contoh: Pengambilan Pertamina"
                required
            />
            <div className="flex flex-wrap gap-4">
                <Button type="submit" disabled={busy}>
                    {form.processing ? 'Menyimpan…' : 'Simpan'}
                </Button>
                {editing && (
                    <Button type="button" variant="secondary" disabled={busy} onClick={reset}>
                        Batal
                    </Button>
                )}
            </div>
        </form>
    );
    const listPanel = (
        <section aria-label="Daftar klasifikasi" className="flex min-w-0 flex-col gap-4">
            <h2 ref={listHeading} tabIndex={-1} className="type-title-md">
                Daftar klasifikasi
            </h2>
            <DataTableSearch
                value={keyword}
                onChange={filter}
                onSubmit={() => filter(keyword)}
                onClear={() => filter('')}
                placeholder="Cari kode atau nama klasifikasi"
                error={searchError}
                errorId="classification-search-error"
            />
            {searchError && (
                <p id="classification-search-error" role="alert" className="type-body-sm text-destructive">
                    {searchError}
                </p>
            )}
            <DataTable
                table={table}
                caption="Daftar klasifikasi surat"
                emptyMessage={search ? 'Tidak ada klasifikasi yang sesuai pencarian.' : 'Belum ada klasifikasi surat.'}
            />
            <DataTableFooter
                meta={{
                    current_page: currentPage,
                    last_page: lastPage,
                    per_page: perPage,
                    total: filtered.length,
                    from: filtered.length ? offset + 1 : null,
                    to: filtered.length ? Math.min(offset + perPage, filtered.length) : null,
                }}
                disabled={busy}
                onChange={(next) => {
                    setPage(next.page ?? 1);
                    if (next.per_page) setPerPage(next.per_page);
                }}
            />
        </section>
    );
    return (
        <Drawer
            open={open}
            onOpenChangeComplete={(nextOpen) => {
                if (!nextOpen) {
                    reset();
                    setKeyword('');
                    setSearch('');
                    setSearchError('');
                    setPage(1);
                    setPerPage(5);
                }
            }}
            onOpenChange={(open, details) => {
                if (!open && (pending.current || busy)) {
                    details.cancel();
                    return;
                }
                if (!open) onClose();
            }}
        >
            <DrawerContent>
                <div className="flex items-start justify-between gap-4 pb-4">
                    <div className="flex min-w-0 flex-col gap-2">
                        <DrawerTitle>Klasifikasi surat</DrawerTitle>
                        <DrawerDescription>
                            Nomor berjalan terpisah per klasifikasi dan bulan. Kode yang sudah digunakan tetap
                            dipertahankan.
                        </DrawerDescription>
                    </div>
                    <TableActionButton
                        icon={Cancel01Icon}
                        label="Tutup"
                        disabled={busy}
                        onClick={() => {
                            if (!pending.current && !busy) onClose();
                        }}
                    />
                </div>
                {isMobile ? (
                    <Tabs value={tab} onValueChange={setTab}>
                        <TabsList>
                            <TabsTrigger value="list" disabled={busy}>
                                Daftar
                            </TabsTrigger>
                            <TabsTrigger value="form" disabled={busy}>
                                {editing ? 'Ubah' : 'Tambah'}
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="list">{listPanel}</TabsContent>
                        <TabsContent value="form">{formPanel}</TabsContent>
                    </Tabs>
                ) : (
                    <div className="grid min-w-0 gap-4 md:grid-cols-3">
                        <div className="min-w-0 border-r border-border pr-4">{formPanel}</div>
                        <div className="min-w-0 md:col-span-2">{listPanel}</div>
                    </div>
                )}
                {deleting && (
                    <ConfirmAction
                        open
                        trigger={null}
                        label="Hapus"
                        title="Hapus klasifikasi surat?"
                        description={`Klasifikasi ${deleting.code} · ${deleting.name} akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
                        url={destroy.url(deleting.id)}
                        tone="delete"
                        finalFocus={listHeading}
                        onOpenChange={(open) => {
                            if (!open) setDeleting(null);
                        }}
                        onSuccess={() => {
                            if (editing?.id === deleting.id) reset();
                        }}
                    />
                )}
            </DrawerContent>
        </Drawer>
    );
}
