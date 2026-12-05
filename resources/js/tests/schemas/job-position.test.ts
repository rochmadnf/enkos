import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { JobPositionSchema, JobPositionFilterSchema } from '@/schemas/job-position';

const data = { name: 'Kasir', is_active: true, only_one: false };

describe('job position validation', () => {
    it('trims the name and preserves both boolean settings', () => {
        expect(validate(JobPositionSchema, { ...data, name: ' Kasir ', only_one: true })).toEqual({
            success: true,
            data: { ...data, only_one: true },
        });
    });
    it.each([
        ['name', ' ', 'Nama jabatan wajib diisi.'],
        ['name', 'a'.repeat(101), 'Nama jabatan tidak boleh lebih dari 100 karakter.'],
        ['is_active', 'true', 'Status jabatan harus memiliki nilai benar atau salah.'],
        ['only_one', 'false', 'Hanya untuk satu pegawai aktif harus memiliki nilai benar atau salah.'],
    ])('rejects invalid %s', (field, value, message) => {
        expect(validate(JobPositionSchema, { ...data, [field]: value })).toEqual({
            success: false,
            errors: { [field]: message },
        });
    });
    it('validates only status filters', () => {
        expect(validate(JobPositionFilterSchema, { status: '' }).success).toBe(true);
        expect(validate(JobPositionFilterSchema, { status: 'inactive' }).success).toBe(true);
        expect(validate(JobPositionFilterSchema, { status: 'other' }).success).toBe(false);
    });
});
