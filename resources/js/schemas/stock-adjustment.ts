import * as v from 'valibot';
import { saleId, saleCount } from '@/schemas/counter-sale';
export const StockAdjustmentBalanceSchema = v.object({
    product_id: saleId('Produk'),
    location_id: saleId('Lokasi stok'),
});
export const StockAdjustmentSchema = v.object({
    ...StockAdjustmentBalanceSchema.entries,
    submission_id: saleId('Identitas koreksi stok'),
    reason: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Alasan koreksi stok wajib diisi.'),
        v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
    ),
    filled: saleCount('Jumlah aktual Isi'),
    empty: saleCount('Jumlah aktual Kosong'),
    damaged: saleCount('Jumlah aktual Bocor'),
    expected_filled: saleCount('Catatan Isi yang diperiksa'),
    expected_empty: saleCount('Catatan Kosong yang diperiksa'),
    expected_damaged: saleCount('Catatan Bocor yang diperiksa'),
});
