import * as v from 'valibot';

export const CashAccountSchema = v.object({
    name: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Nama kas/rekening wajib diisi.'),
        v.maxLength(100, 'Nama kas/rekening maksimal 100 karakter.'),
    ),
    type: v.picklist(['cash', 'bank'], 'Jenis kas/rekening tidak valid.'),
    is_active: v.boolean('Status kas/rekening tidak valid.'),
    user_ids: v.pipe(
        v.array(v.pipe(v.string(), v.uuid('Kasir yang diizinkan tidak valid.'))),
        v.maxLength(100, 'Maksimal 100 kasir yang diizinkan.'),
        v.check((ids) => new Set(ids).size === ids.length, 'Kasir yang diizinkan tidak boleh berulang.'),
    ),
});
