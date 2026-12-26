import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { purchaseSchema, PurchaseSchema, PurchaseReceiptSchema, PurchaseListingSchema } from '@/schemas/purchase';
const line = {
    id: 'rincian',
    product_id: 'produk',
    origin_id: 'gudang',
    empty: '180',
    damaged: '1',
    added: '10',
    capital: '59100000',
};
const draft = {
    submission_id: 'formulir',
    order_date: '2026-12-01',
    departure_date: '2026-12-02',
    classification_id: 'surat',
    driver_id: 'supir',
    truck_id: 'truk',
    note: '',
    lines: [line],
};
const receipt = {
    receipt_date: '2026-12-03',
    receipt_note: 'Satu tabung bocor.',
    entries: [
        {
            id: 'penerimaan',
            line_id: 'rincian',
            kind: 'refill',
            location_id: 'gudang',
            filled: '179',
            empty: '0',
            damaged: '1',
            filled_capital: '17900000',
            empty_capital: '0',
            damaged_capital: '75000',
        },
    ],
};
describe('purchase data before requests', () => {
    it('accepts mixed acquisition quantities without adding old cylinder capital', () => {
        expect(validate(PurchaseSchema, draft)).toMatchObject({
            success: true,
            data: { lines: [{ capital: '59100000' }] },
        });
    });
    it('allows new cylinders without an outgoing location and requires one for refill', () => {
        expect(
            validate(PurchaseSchema, { ...draft, lines: [{ ...line, origin_id: null, empty: '0', damaged: '0' }] })
                .success,
        ).toBe(true);
        expect(validate(PurchaseSchema, { ...draft, lines: [{ ...line, origin_id: null }] })).toMatchObject({
            success: false,
            errors: { 'lines.0.origin_id': 'Lokasi asal wajib dipilih untuk tabung yang ditukar.' },
        });
    });
    it('rejects impossible dates and a departure before the order', () => {
        expect(validate(PurchaseSchema, { ...draft, order_date: '2026-02-30' }).success).toBe(false);
        expect(validate(PurchaseSchema, { ...draft, departure_date: '2026-11-30' }).success).toBe(false);
    });
    it('preserves independent filled and damaged capital', () => {
        expect(validate(PurchaseReceiptSchema, receipt)).toMatchObject({
            success: true,
            data: { entries: [{ filled_capital: '17900000', damaged_capital: '75000' }] },
        });
    });
    it.each([
        ['negative quantity', { damaged: '-1' }],
        ['fractional quantity', { filled: '1.5' }],
        ['missing manual capital', { damaged_capital: '' }],
        ['cost without stock', { empty_capital: '100' }],
    ])('rejects %s', (_, change) => {
        expect(
            validate(PurchaseReceiptSchema, { ...receipt, entries: [{ ...receipt.entries[0], ...change }] }).success,
        ).toBe(false);
    });
    it('permits operational data with no financial fields for a cashier', () => {
        const entry = Object.fromEntries(
            Object.entries(receipt.entries[0]).filter(([key]) => !key.endsWith('_capital')),
        );
        expect(validate(PurchaseReceiptSchema, { ...receipt, entries: [entry] }).success).toBe(true);
    });
    it('rejects invalid filters before sending search requests', () => {
        expect(validate(PurchaseListingSchema, { keyword: 'x'.repeat(101), status: 'draft' }).success).toBe(false);
        expect(
            validate(PurchaseListingSchema, {
                keyword: '',
                status: 'draft',
                start_date: '2026-02-30',
                end_date: '2026-03-01',
            }).success,
        ).toBe(false);
    });
});

it('accepts direct receipts without trip fields and checks separate capital amounts', () => {
    const direct = {
        ...draft,
        supplier: 'direct',
        supplier_name: 'Makassar',
        receiver_name: 'Budi',
        destination_id: 'gudang',
        departure_date: '',
        driver_id: '',
        truck_id: '',
        classification_id: '',
        lines: [{ ...line, origin_id: null, damaged: '0', empty: '0', empty_capital: '0', filled_capital: '90000' }],
    };
    expect(validate(purchaseSchema(true), direct).success).toBe(true);
    for (const receiver_name of ['', '   ', 'x'.repeat(256)]) {
        expect(validate(purchaseSchema(true), { ...direct, receiver_name })).toMatchObject({
            success: false,
            errors: { receiver_name: expect.any(String) },
        });
    }
    expect(validate(purchaseSchema(true), { ...direct, receiver_name: 'Bukan pegawai' }).success).toBe(true);
    expect(
        validate(purchaseSchema(true), { ...direct, lines: [{ ...direct.lines[0], empty_capital: '500' }] }),
    ).toMatchObject({ success: false, errors: { 'lines.0.empty_capital': expect.any(String) } });
});

it('requires a partner and price for a new loan or an existing loan at the location', () => {
    const borrowed = { ...line, source: 'new_loan', origin_id: null, damaged: '0' };
    expect(validate(PurchaseSchema, { ...draft, lines: [borrowed] })).toMatchObject({
        success: false,
        errors: { 'lines.0.price': expect.any(String), 'lines.0.partner_id': expect.any(String) },
    });
    expect(
        validate(PurchaseSchema, { ...draft, lines: [{ ...borrowed, price: '15000', partner_id: 'mitra' }] }).success,
    ).toBe(true);
    expect(
        validate(PurchaseSchema, { ...draft, lines: [{ ...line, source: 'loan', partner_id: 'mitra' }] }),
    ).toMatchObject({ success: false, errors: { 'lines.0.loan_id': expect.any(String) } });
});

const listing = { keyword: '', status: '', seller_id: '', start_date: '', end_date: '' };
it.each([
    { start_date: '', end_date: '' },
    { start_date: '2026-12-01', end_date: '2026-12-01' },
    { start_date: '2026-12-01', end_date: '2026-12-31' },
    { seller_id: 'pertamina' },
    { seller_id: '019b5e44-1234-7123-8123-123456789abc' },
])('accepts valid purchase filters %o', (change) => {
    expect(validate(PurchaseListingSchema, { ...listing, ...change }).success).toBe(true);
});
it.each([
    [{ start_date: '2026-12-01' }, 'end_date'],
    [{ end_date: '2026-12-01' }, 'start_date'],
    [{ start_date: '2026-12-31', end_date: '2026-12-01' }, 'end_date'],
    [{ start_date: '2026-02-30', end_date: '2026-03-01' }, 'start_date'],
    [{ seller_id: 'invalid' }, 'seller_id'],
] as const)('rejects invalid purchase filters %o', (change, field) => {
    expect(validate(PurchaseListingSchema, { ...listing, ...change })).toMatchObject({
        success: false,
        errors: { [field]: expect.any(String) },
    });
});

it('requires unit capital for new paid types and preserves unchanged legacy totals', () => {
    const schema = purchaseSchema(false, true);
    expect(validate(schema, draft)).toMatchObject({
        success: false,
        errors: { 'lines.0.refill_unit_capital': expect.any(String), 'lines.0.new_unit_capital': expect.any(String) },
    });
    expect(validate(schema, { ...draft, lines: [{ ...line, legacy_capital: true }] }).success).toBe(true);
    expect(
        validate(schema, { ...draft, lines: [{ ...line, refill_unit_capital: '150000', new_unit_capital: '500000' }] })
            .success,
    ).toBe(true);
    expect(validate(schema, { ...draft, lines: [{ ...line, empty: '0', added: '0', damaged: '1' }] }).success).toBe(
        true,
    );
});
it('validates stock limits and keeps new loan cylinders exempt from origin stock', () => {
    expect(
        validate(PurchaseSchema, { ...draft, lines: [{ ...line, empty_limit: 180, damaged_limit: 1 }] }).success,
    ).toBe(true);
    expect(validate(PurchaseSchema, { ...draft, lines: [{ ...line, empty_limit: 179 }] })).toMatchObject({
        success: false,
        errors: { 'lines.0.empty': expect.any(String) },
    });
    expect(validate(PurchaseSchema, { ...draft, lines: [{ ...line, damaged_limit: 0 }] })).toMatchObject({
        success: false,
        errors: { 'lines.0.damaged': expect.any(String) },
    });
    expect(
        validate(PurchaseSchema, {
            ...draft,
            lines: [
                { ...line, source: 'new_loan', partner_id: 'mitra', price: '15000', damaged: '0', origin_id: null },
            ],
        }).success,
    ).toBe(true);
});
it('rejects a total capital beyond the supported amount before submission', () => {
    expect(
        validate(purchaseSchema(false, true), {
            ...draft,
            lines: [{ ...line, refill_unit_capital: '999999999999', new_unit_capital: '0' }],
        }),
    ).toMatchObject({ success: false, errors: { 'lines.0.refill_unit_capital': 'Total modal barang terlalu besar.' } });
});

it.each([{ refill_unit_capital: 'abc' }, { empty: 'abc' }, { new_unit_capital: '1.5' }])(
    'reports malformed quantities and unit capital without interrupting validation %o',
    (patch) => {
        expect(
            validate(purchaseSchema(false, true), {
                ...draft,
                lines: [{ ...line, refill_unit_capital: '150000', new_unit_capital: '500000', ...patch }],
            }).success,
        ).toBe(false);
    },
);
