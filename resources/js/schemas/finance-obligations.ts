import * as v from 'valibot';
import { ListingSchema } from '@/schemas/listing';

export const obligationKinds = ['sales_receivable', 'supplier', 'receivable', 'loan_given', 'loan_received'] as const;
export type ObligationKind = (typeof obligationKinds)[number];
export const obligationKindLabels: Record<ObligationKind, string> = {
    sales_receivable: 'Piutang penjualan Mitra',
    supplier: 'Utang supplier',
    receivable: 'Piutang awal',
    loan_given: 'Pinjaman diberikan',
    loan_received: 'Pinjaman diterima',
};
export const ObligationListingSchema = v.object({
    ...ListingSchema.entries,
    kind: v.optional(v.picklist(['', ...obligationKinds], 'Jenis yang dipilih tidak valid.')),
    status: v.optional(
        v.picklist(['outstanding', 'settled', 'all'], 'Status yang dipilih tidak valid.'),
        'outstanding',
    ),
});
export const ObligationPartyListingSchema = v.object({
    ...ObligationListingSchema.entries,
    party: v.pipe(v.string('Pihak tidak valid.'), v.uuid('Pihak yang dipilih tidak valid.')),
    kind: v.picklist(obligationKinds, 'Jenis yang dipilih tidak valid.'),
});
