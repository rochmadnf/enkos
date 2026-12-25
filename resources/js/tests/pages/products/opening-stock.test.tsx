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
    details: [
        { purchase_mode: 'refill', condition: 'filled', quantity: 12, unit_capital: 100000, total_capital: 1200000 },
        { purchase_mode: 'new', condition: 'empty', quantity: 3, unit_capital: 100000, total_capital: 300000 },
        { purchase_mode: 'refill', condition: 'damaged', quantity: 1, unit_capital: 0, total_capital: 0 },
    ],
};
const draft = {
    opening_date: '2026-12-25',
    approved_at: null,
    entries: [
        entry,
        {
            ...entry,
            filled: 5,
            details: [{ ...entry.details[0], quantity: 5, total_capital: 500000 }, entry.details[1], entry.details[2]],
        },
    ],
};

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
        expect(summary).toContain('2.300.000');
        expect(summary).toContain('Dua juta tiga ratus ribu rupiah');
        expect(summary.match(/aria-valuetext="0 isi dari 0 tabung"/g)).toHaveLength(2);
        expect(summary).toContain('aria-label="Dipinjam dari Mitra"');
        expect(summary).toContain('aria-label="Dipinjam Mitra"');
        expect(html).toContain('Hapus Batch 2');
        expect(html).toContain('Draf belum menambah stok tersedia. Setelah disahkan, saldo awal terkunci.');
    });

    it('keeps an approved document read-only without add or remove actions', () => {
        const html = renderToStaticMarkup(
            <OpeningStock product={product} document={{ ...draft, approved_at: '2026-12-25T00:00:00Z' }} />,
        );

        expect(html).not.toContain('Tambah batch');
        expect(html).not.toContain('Hapus Batch');
        expect(html).not.toContain('Simpan draf');
        expect(html).toContain('Saldo awal sudah disahkan dan tidak dapat diubah lagi.');
        expect(html).toContain('Dua juta tiga ratus ribu rupiah');
        expect(html).toMatch(
            /disabled=""[^>]*aria-label="Tambah jumlah isi batch 1 rincian 1"|aria-label="Tambah jumlah isi batch 1 rincian 1"[^>]*disabled=""/,
        );
    });
});

it('starts with one frame and one detail and leaves mode and condition unselected', () => {
    const html = renderToStaticMarkup(<OpeningStock product={product} document={null} />);
    expect(html).toContain('Batch 1');
    expect(html).toContain('Nol rupiah');
    expect(html).toContain('Rincian stok 1');
    expect(html).toContain('Jenis transaksi');
    expect(html).toContain('Modal per unit');
    expect(html).toContain('Tambah rincian stok');
    expect(html).not.toContain('aria-checked="true"');
    expect(html).not.toContain('Total modal kosong');
});

it('preserves legacy approved capital and does not invent the purchase mode or unit capital', () => {
    const html = renderToStaticMarkup(
        <OpeningStock
            product={product}
            document={{
                opening_date: '2026-12-25',
                approved_at: '2026-12-25T00:00:00Z',
                entries: [{ ...entry, details: [] }],
            }}
        />,
    );
    const summary = html.slice(html.indexOf('<section'));
    expect(summary).toContain('1.400.000');
    expect(summary).toContain('Satu juta empat ratus ribu rupiah');
    expect(html).toContain('Belum tercatat');
    expect(html).not.toContain('Tambah rincian stok');
    expect(html).not.toContain('Hapus Rincian');
});

it('shows original totals as a reference when a legacy draft needs mode and unit capital', () => {
    const html = renderToStaticMarkup(
        <OpeningStock
            product={product}
            document={{
                opening_date: '2026-12-25',
                approved_at: null,
                entries: [{ ...entry, details: [] }],
            }}
        />,
    );
    expect(html).toContain('Lengkapi jenis transaksi dan modal per unit');
    expect(html).toContain('Acuan modal lama:');
    expect(html).toContain('1.200.000');
    expect(html).not.toContain('aria-checked="true" aria-label="Refill"');
});

it('shows partner selection and excludes loan capital inputs while summarizing net stock and owned assets', () => {
    const html = renderToStaticMarkup(
        <OpeningStock
            product={product}
            document={{
                opening_date: '2026-12-25',
                approved_at: null,
                entries: [
                    {
                        ...entry,
                        details: [
                            {
                                purchase_mode: 'new',
                                condition: 'filled',
                                quantity: 100,
                                unit_capital: 100000,
                                total_capital: 10000000,
                            },
                            {
                                purchase_mode: 'borrow',
                                price: 24000,
                                condition: 'filled',
                                quantity: 20,
                                unit_capital: null,
                                total_capital: null,
                                partner_id: '019b5e44-1234-7123-8123-123456789abe',
                                partner: { id: '019b5e44-1234-7123-8123-123456789abe', name: 'Mitra Aman' },
                            },
                            {
                                purchase_mode: 'lend',
                                condition: 'filled',
                                quantity: 10,
                                unit_capital: null,
                                total_capital: null,
                                partner_id: '019b5e44-1234-7123-8123-123456789abe',
                                partner: { id: '019b5e44-1234-7123-8123-123456789abe', name: 'Mitra Aman' },
                            },
                        ],
                    },
                ],
            }}
        />,
    );
    expect(html).toContain('Meminjam dari Mitra');
    expect(html).toContain('Meminjamkan ke Mitra');
    expect(html).toContain('Mitra Aman');
    expect(html).toContain('id="entries.0.details.1.price"');
    expect(html).not.toContain('id="entries.0.details.2.price"');
    expect(html).not.toContain('id="entries.0.details.1.unit_capital"');
    expect(html).not.toContain('id="entries.0.details.2.unit_capital"');
    expect(html).toContain('>110</p>');
    expect(html).toMatch(/aria-label="Dipinjam dari Mitra".*?aria-valuetext="20 isi dari 20 tabung"/s);
    expect(html).toMatch(/aria-label="Dipinjam Mitra".*?aria-valuetext="10 isi dari 10 tabung"/s);
    const summary = html.split('id="opening-stock-summary"')[1].split('</section>')[0];
    expect(summary).toContain('10.000.000');
    expect(summary).toContain('Sepuluh juta rupiah');
    expect(summary).not.toContain('Modal usaha di lokasi');
    expect(summary).not.toContain('Modal di mitra');
    expect(summary).not.toContain('Total aset usaha');
});

it('keeps the loan warning visible below the cards when owned stock is insufficient', () => {
    const loan = { ...entry.details[0], purchase_mode: 'lend', unit_capital: null, total_capital: null };
    const html = renderToStaticMarkup(
        <OpeningStock product={product} document={{ ...draft, entries: [{ ...entry, details: [loan] }] }} />,
    );

    expect(html).toMatch(/role="alert"[^>]*>Stok milik usaha pada lokasi dan kondisi ini tidak mencukupi/);
});
