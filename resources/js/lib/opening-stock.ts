export const openingStockModes = [
    { value: 'refill', label: 'Refill' },
    { value: 'new', label: 'Tabung + Gas' },
    { value: 'borrow', label: 'Meminjam dari Mitra' },
    { value: 'lend', label: 'Meminjamkan ke Mitra' },
];

export const isLoanMode = (mode: string) => mode === 'borrow' || mode === 'lend';

export function changeOpeningStockMode<
    T extends {
        purchase_mode: string;
        condition: string;
        price?: string;
        unit_capital: string;
        partner_id?: string;
        partner?: { id: string; name: string } | null;
    },
>(detail: T, mode: string) {
    return {
        ...detail,
        purchase_mode: mode,
        price: mode === 'borrow' ? (detail.price ?? '') : '',
        unit_capital: isLoanMode(mode) || isLoanMode(detail.purchase_mode) ? '' : detail.unit_capital,
        partner_id: isLoanMode(mode) ? (detail.partner_id ?? '') : '',
        partner: isLoanMode(mode) ? (detail.partner ?? null) : null,
        condition: isLoanMode(mode) && detail.condition === 'damaged' ? '' : detail.condition,
    };
}

type Detail = {
    purchase_mode: string;
    condition: string;
    quantity: string | number;
    unit_capital?: string | number | null;
};
type Entry = { location_id: string; received_date: string; details: Detail[] };
type Source = { date: string; entry: number; detail: number; quantity: number; capital: number };
const number = (value: string | number | null | undefined) => {
    const parsed = Number(value || 0);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

export function summarizeOpeningStock(entries: Entry[]) {
    const stock = [0, 0, 0];
    const borrowed = [0, 0];
    const lent = [0, 0];
    const sources = new Map<string, Source[]>();
    const loans: { key: string; quantity: number; path: string }[] = [];
    const errors: Record<string, string> = {};
    let totalCapital = 0;
    entries.forEach((entry, entryIndex) => {
        entry.details.forEach((detail, detailIndex) => {
            const index = ['filled', 'empty', 'damaged'].indexOf(detail.condition);
            if (index < 0) return;
            const quantity = number(detail.quantity);
            const key = `${entry.location_id}:${detail.condition}`;
            if (detail.purchase_mode === 'lend') {
                stock[index] -= quantity;
                if (index < 2) lent[index] += quantity;
                loans.push({ key, quantity, path: `entries.${entryIndex}.details.${detailIndex}.quantity` });
                return;
            }
            stock[index] += quantity;
            if (detail.purchase_mode === 'borrow') {
                if (index < 2) borrowed[index] += quantity;
                return;
            }
            const capital = number(detail.unit_capital);
            totalCapital += quantity * capital;
            const rows = sources.get(key) ?? [];
            rows.push({ date: entry.received_date, entry: entryIndex, detail: detailIndex, quantity, capital });
            sources.set(key, rows);
        });
    });
    for (const rows of sources.values()) {
        rows.sort((a, b) => a.date.localeCompare(b.date) || a.entry - b.entry || a.detail - b.detail);
    }
    let capitalAtPartners = 0;
    for (const loan of loans) {
        let remaining = loan.quantity;
        for (const source of sources.get(loan.key) ?? []) {
            const taken = Math.min(remaining, source.quantity);
            capitalAtPartners += taken * source.capital;
            source.quantity -= taken;
            remaining -= taken;
            if (remaining === 0) break;
        }
        if (remaining > 0) {
            errors[loan.path] =
                'Stok milik usaha pada lokasi dan kondisi ini tidak mencukupi untuk dipinjamkan. Tabung milik mitra tidak boleh dipinjamkan kembali.';
        }
    }
    return {
        stock,
        borrowed,
        lent,
        totalCapital,
        capitalAtPartners,
        capitalAtLocation: totalCapital - capitalAtPartners,
        errors,
    };
}
