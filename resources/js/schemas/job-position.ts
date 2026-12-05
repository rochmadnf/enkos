import * as v from 'valibot';
import { FilterSchema } from '@/schemas/listing';

export const JobPositionSchema = v.object({
    name: v.pipe(
        v.string('Nama jabatan harus berupa teks.'),
        v.trim(),
        v.nonEmpty('Nama jabatan wajib diisi.'),
        v.maxLength(100, 'Nama jabatan tidak boleh lebih dari 100 karakter.'),
    ),
    is_active: v.boolean('Status jabatan harus memiliki nilai benar atau salah.'),
    only_one: v.boolean('Hanya untuk satu pegawai aktif harus memiliki nilai benar atau salah.'),
});

export const JobPositionFilterSchema = v.pick(FilterSchema, ['status']);
