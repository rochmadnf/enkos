import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { UserSchema } from '@/schemas/user';
import { LoginSchema } from '@/schemas/login';
import { createRoleSchema } from '@/schemas/role';
import { ChangePasswordSchema } from '@/schemas/change-password';
import { FilterSchema, ListingSchema } from '@/schemas/listing';

const user = {
    name: 'Rani',
    username: 'rani_01',
    email: 'rani@example.test',
    role_id: '019b5e44-1234-7123-8123-123456789abc',
    is_active: true,
};
const password = {
    current_password: 'OldPassword123',
    password: 'NewPassword123',
    password_confirmation: 'NewPassword123',
};

describe('form validation', () => {
    it('trims profile text and retains role and boolean values', () => {
        expect(validate(UserSchema, { ...user, name: ' Rani ', email: ' rani@example.test ' })).toEqual({
            success: true,
            data: user,
        });
    });
    it.each([
        ['name', ' ', 'Nama wajib diisi.'],
        ['username', 'short', 'Nama pengguna minimal 6 karakter.'],
        [
            'username',
            '1invalid',
            'Nama pengguna harus diawali huruf atau garis bawah dan hanya boleh berisi huruf, angka, atau garis bawah.',
        ],
        ['email', 'invalid', 'Alamat surel harus berupa alamat surel yang valid.'],
        ['role_id', '', 'Peran wajib dipilih.'],
        ['role_id', '1', 'Peran yang dipilih tidak valid.'],
        ['role_id', '0', 'Peran yang dipilih tidak valid.'],
        ['role_id', ['1', '2'], 'Peran tidak valid.'],
        ['is_active', 'true', 'Status aktif harus memiliki nilai benar atau salah.'],
    ])('rejects invalid %s with an Indonesian message', (field, value, message) => {
        const result = validate(UserSchema, { ...user, [field]: value });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[field]).toBe(message);
    });
    it('matches the server login minimum of six characters', () => {
        expect(validate(LoginSchema, { username: 'short', password: 'password', remember_me: false })).toEqual({
            success: false,
            errors: { username: 'Nama pengguna minimal 6 karakter.' },
        });
    });
    it('allows roles with no permissions and rejects unavailable permissions', () => {
        const schema = createRoleSchema(['users.view']);
        expect(validate(schema, { name: 'Pengawas', permissions: [] }).success).toBe(true);
        expect(validate(schema, { name: 'Pengawas', permissions: ['roles.delete'] })).toEqual({
            success: false,
            errors: { 'permissions.0': 'Hak akses yang dipilih tidak valid.' },
        });
        expect(validate(schema, { name: 'Super Admin', permissions: [] }).success).toBe(false);
    });
    it('rejects long names and malformed permission lists', () => {
        expect(validate(UserSchema, { ...user, name: 'a'.repeat(256) }).success).toBe(false);
        expect(validate(createRoleSchema([]), { name: 'Pengawas', permissions: 'users.view' })).toEqual({
            success: false,
            errors: { permissions: 'Hak akses harus berupa daftar.' },
        });
    });
    it('accepts a valid password change without trimming passwords', () => {
        expect(validate(ChangePasswordSchema, password)).toEqual({ success: true, data: password });
        const spaced = { ...password, password: ' NewPassword123 ', password_confirmation: ' NewPassword123 ' };
        expect(validate(ChangePasswordSchema, spaced)).toEqual({ success: true, data: spaced });
    });
    it.each([
        [{ current_password: '' }, 'current_password', 'Kata sandi saat ini wajib diisi.'],
        [{ password: 'short' }, 'password', 'Kata sandi baru minimal 8 karakter.'],
        [{ password_confirmation: '' }, 'password_confirmation', 'Konfirmasi kata sandi baru wajib diisi.'],
        [
            { password_confirmation: 'OtherPassword123' },
            'password_confirmation',
            'Konfirmasi kata sandi baru tidak cocok.',
        ],
        [
            { password: 'OldPassword123', password_confirmation: 'OldPassword123' },
            'password',
            'Kata sandi baru harus berbeda dari kata sandi saat ini.',
        ],
    ])('rejects invalid password changes', (changes, field, message) => {
        const result = validate(ChangePasswordSchema, { ...password, ...changes });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[field]).toBe(message);
    });
    it.each(['role_id', 'job_position_id'])('requires UUIDs for %s filters', (field) => {
        expect(validate(ListingSchema, { [field]: '019b5e44-1234-7123-8123-123456789abc' }).success).toBe(true);
        expect(validate(ListingSchema, { [field]: '2' }).success).toBe(false);
        expect(validate(ListingSchema, { [field]: 2 }).success).toBe(false);
    });
    it('allows empty queries, normalizes numeric query values, and validates limits', () => {
        expect(validate(ListingSchema, { keyword: ' ', role_id: '', status: '', page: '2', per_page: '15' })).toEqual({
            success: true,
            data: { keyword: '', role_id: '', status: '', page: 2, per_page: 15 },
        });
        expect(validate(ListingSchema, { keyword: 'a'.repeat(256) })).toEqual({
            success: false,
            errors: { keyword: 'Pencarian tidak boleh lebih dari 255 karakter.' },
        });
        expect(validate(ListingSchema, { page: 0, per_page: 9 }).success).toBe(false);
        expect(validate(FilterSchema, { role_id: '', status: '' }).success).toBe(true);
        expect(validate(FilterSchema, { role_id: '019b5e44-1234-7123-8123-123456789abc', status: 'invalid' })).toEqual({
            success: false,
            errors: { status: 'Status yang dipilih tidak valid.' },
        });
    });
});
