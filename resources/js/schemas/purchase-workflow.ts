import * as v from 'valibot';
import { parseIsoDate } from '@/lib/date-input';
const text = (label: string) => v.pipe(v.string(), v.trim(), v.nonEmpty(`${label} wajib diisi.`));
const date = (label: string) =>
    v.pipe(
        text(label),
        v.check((value) => !!parseIsoDate(value), `${label} tidak valid.`),
    );
const count = (label: string, max: number) =>
    v.pipe(
        text(label),
        v.regex(/^\d+$/, `${label} harus angka bulat.`),
        v.check(
            (value) => Number(value) > 0 && Number(value) <= max,
            `${label} harus lebih dari nol dan tidak melebihi ${max}.`,
        ),
    );
export const PurchaseExpenseSchema = v.object({
    id: text('Identitas pengeluaran'),
    account_id: text('Akun kas'),
    account_name: v.optional(v.string()),
    category_name: v.optional(v.string()),
    category_id: text('Kategori biaya'),
    occurred_date: v.pipe(
        date('Tanggal pengeluaran'),
        v.check(
            (value) => value <= new Date().toLocaleDateString('en-CA'),
            'Tanggal pengeluaran tidak boleh setelah hari ini.',
        ),
    ),
    method: v.picklist(['cash', 'transfer']),
    amount: count('Nominal pengeluaran', 999999999999),
    note: v.pipe(text('Keterangan pengeluaran'), v.maxLength(2000, 'Keterangan maksimal 2.000 karakter.')),
});
export const DistributionLineSchema = v.pipe(
    v.object({
        id: text('Identitas rincian'),
        product_id: text('Produk'),
        kind: v.picklist(['refill', 'new', 'loan_return']),
        condition: v.literal('filled'),
        quantity: count('Jumlah tabung', 1000000),
        loan_id: v.optional(v.nullable(v.string())),
        loan_empty: v.optional(v.string(), '0'),
        product_name: v.optional(v.string()),
        loan: v.optional(
            v.object({
                id: v.string(),
                name: v.string(),
                remaining: v.number(),
                price: v.nullable(v.number()),
                condition: v.picklist(['filled', 'empty']),
            }),
        ),
    }),
    v.forward(
        v.check((line) => line.kind !== 'loan_return' || !!line.loan_id, 'Pilih pinjaman tabung.'),
        ['loan_id'],
    ),
    v.forward(
        v.check(
            (line) => /^\d+$/.test(line.loan_empty) && Number(line.loan_empty) <= Number(line.quantity),
            'Jumlah kosong harus antara nol dan jumlah tabung.',
        ),
        ['loan_empty'],
    ),
);
export const DistributionStopSchema = v.pipe(
    v.object({
        id: text('Identitas tujuan'),
        partner_id: text('Mitra'),
        partner_name: v.optional(v.string()),
        location_id: v.nullable(v.string()),
        due_date: v.string(),
        lines: v.pipe(
            v.array(DistributionLineSchema),
            v.minLength(1, 'Tambahkan produk.'),
            v.maxLength(100, 'Maksimal 100 produk.'),
        ),
    }),
    v.forward(
        v.check(
            (stop) => stop.lines.every((line) => line.kind === 'loan_return') || !!parseIsoDate(stop.due_date),
            'Jatuh tempo wajib diisi dengan tanggal yang valid.',
        ),
        ['due_date'],
    ),
);
export type ExpenseInput = v.InferInput<typeof PurchaseExpenseSchema>;
export type DistributionInput = v.InferInput<typeof DistributionStopSchema>;
export const newExpense = (): ExpenseInput => ({
    id: crypto.randomUUID(),
    account_id: '',
    category_id: '',
    occurred_date: new Date().toLocaleDateString('en-CA'),
    method: 'cash',
    amount: '',
    note: '',
});
export const newDistributionLine = (): DistributionInput['lines'][number] => ({
    id: crypto.randomUUID(),
    product_id: '',
    kind: 'refill',
    condition: 'filled',
    quantity: '',
    loan_id: null,
    loan_empty: '0',
});
export const newDistribution = (): DistributionInput => ({
    id: crypto.randomUUID(),
    partner_id: '',
    location_id: null,
    due_date: '',
    lines: [newDistributionLine()],
});
export function purchaseSteps(direct: boolean) {
    return direct
        ? ['Identitas pembelian', 'Rincian produk', 'Pengeluaran tambahan', 'Periksa dan simpan']
        : ['Identitas pembelian', 'Rincian produk', 'Rencana distribusi', 'Pengeluaran tambahan', 'Periksa dan simpan'];
}
export function purchaseErrorStep(field: string, direct: boolean): number {
    if (field === 'lines' || field.startsWith('lines.')) return 2;
    if (field === 'distribution' || field.startsWith('distribution.')) return direct ? 4 : 3;
    if (field === 'expenses' || field.startsWith('expenses.')) return direct ? 3 : 4;
    if (field === 'note' || field === 'purchase') return direct ? 4 : 5;
    return 1;
}
