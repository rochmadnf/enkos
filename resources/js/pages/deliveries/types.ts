import type { OfflineDeliveryTask } from '@/lib/delivery-offline';
export type Choice = { id: string; label: string };
export type LoanChoice = {
    id: string;
    name: string;
    remaining: number;
    price: number | null;
    condition: 'filled' | 'empty';
};
export type DeliveryLine = {
    loan?: LoanChoice;
    loan_empty?: number;
    loan_date?: string;
    loan_condition?: 'filled' | 'empty';
    unit_price?: string | null;
    id: string;
    product: Choice;
    kind: 'refill' | 'new' | 'storage' | 'loan_return';
    condition: 'filled' | 'empty' | 'damaged';
    quantity: number;
    batches: { code: string; quantity: number }[];
};
export type DeliveryRecord = Omit<OfflineDeliveryTask, 'stops'> & {
    can_plan_loans?: boolean;
    receipt_entries?: ReceiptRevision[];
    corrections?: {
        id: number;
        target: string;
        reason: string;
        actor: string;
        recorded_at: string;
        before: Record<string, unknown>;
        after: Record<string, unknown>;
    }[];
    departure_date: string;
    note: string;
    purchase: Choice | null;
    origin: Choice | null;
    driver_option: Choice;
    truck_option: Choice;
    departed: boolean;
    returned: boolean;
    return_entries: ReturnEntry[] | null;
    stops: {
        id: string;
        revision?: number;
        name: string;
        partner: Choice | null;
        location: Choice | null;
        due_date: string | null;
        lines: DeliveryLine[];
        conflicts?: {
            actor: string;
            recorded_at: string;
            payload: {
                recipient: string;
                occurred_at: string;
                lines: { line_id: string; received: number; returned_empty: number; loan_empty?: number }[];
            };
        }[];
        report: null | {
            approval_token?: string;
            status: string;
            message: string | null;
            recipient: string;
            note: string;
            occurred_at: string;
            recovery_reason: string | null;
            lines: { line_id: string; received: number; returned_empty: number; loan_empty?: number }[];
        };
    }[];
};
export type Remaining = {
    batch_id: string;
    code: string;
    product: number;
    condition: 'filled' | 'empty' | 'damaged';
    quantity: number;
};
export type ReturnEntry = {
    location?: Choice;
    batch_id: string;
    condition: 'filled' | 'empty' | 'damaged';
    location_id: string;
    filled: number;
    empty: number;
    damaged: number;
};

export type ReceiptRevision = {
    id: string;
    product: string;
    kind: string;
    filled: number;
    empty: number;
    damaged: number;
    filled_capital: number;
    empty_capital: number;
    damaged_capital: number;
};
