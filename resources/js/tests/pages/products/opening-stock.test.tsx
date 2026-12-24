import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import OpeningStock from '@/pages/products/opening-stock';

const state = vi.hoisted(() => ({ busy: false }));
vi.mock('@inertiajs/react', () => ({
    setLayoutProps: vi.fn(),
    Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: (_schema: unknown, data: unknown) => ({
        form: { data, errors: {}, processing: state.busy, setData: vi.fn(), clearErrors: vi.fn() },
        submit: vi.fn(),
    }),
}));

const product = { id: '019b5e44-1234-7123-8123-123456789abc', name: 'Bright Gas 12 kg' };
const entry = {
    location_id: '019b5e44-1234-7123-8123-123456789abd',
    location: { id: '019b5e44-1234-7123-8123-123456789abd', name: 'Gudang Utama' },
    received_date: '2026-12-01',
    filled: 12,
    empty: 3,
    damaged: 1,
    filled_capital: 1200000,
    empty_capital: 200000,
    damaged_capital: 0,
};
const draft = { opening_date: '2026-12-25', approved_at: null, entries: [entry, { ...entry, filled: 5 }] };

beforeEach(() => {
    state.busy = false;
});

describe('opening stock form', () => {
    it('summarizes the quantities and total capital across all batches', () => {
        const html = renderToStaticMarkup(<OpeningStock product={product} document={draft} />);
        const summary = html.slice(html.indexOf('<section'));

        expect(summary).toContain('>17</p>');
        expect(summary).toContain('>6</p>');
        expect(summary).toContain('>2</p>');
        expect(summary).toContain('2.800.000');
        expect(html).toContain('Hapus batch 2');
        expect(html).toContain('Draf belum menambah stok tersedia. Setelah disahkan, saldo awal terkunci.');
    });

    it('keeps an approved document read-only without add or remove actions', () => {
        const html = renderToStaticMarkup(
            <OpeningStock product={product} document={{ ...draft, approved_at: '2026-12-25T00:00:00Z' }} />,
        );

        expect(html).not.toContain('Tambah batch');
        expect(html).not.toContain('Hapus batch');
        expect(html).not.toContain('Simpan draf');
        expect(html).toContain('Saldo awal sudah disahkan dan tidak dapat diubah lagi.');
        expect(html).toMatch(
            /disabled=""[^>]*aria-label="Tambah jumlah isi batch 1"|aria-label="Tambah jumlah isi batch 1"[^>]*disabled=""/,
        );
    });
});
