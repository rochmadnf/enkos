import type { Choice } from './components';
export type SaleLine = {
    id: string;
    product: string;
    size: string;
    kind: string;
    quantity: number;
    returned: number;
    replaced: number;
    unit_price?: string;
    batches: { code: string; quantity: number; returned: number; replaced: number; purpose: string }[];
};
export type SaleRecord = {
    id: string;
    number: string;
    channel: string;
    partner: string;
    location: Choice | null;
    date: string;
    due_date: string | null;
    total: string;
    net_total: string;
    received: string;
    status: string;
    note: string | null;
    price_tier: string;
    lines: SaleLine[];
    payments: {
        id: number;
        account: string;
        amount: number | string;
        method: string;
        occurred_date: string;
        actor: string;
    }[];
    replacements: {
        id: string;
        product: string;
        quantity: number;
        location: string;
        date: string;
        approved_at: string | null;
        note: string | null;
    }[];
    returns: {
        id: string;
        date: string;
        reason: string;
        total: string;
        refund: string;
        before?: { total: number; received: number };
        after?: { total: number; received: number };
        actor?: string;
        created_at?: string;
    }[];
};
