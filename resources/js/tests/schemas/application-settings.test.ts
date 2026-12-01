import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { ApplicationSettingsSchema } from '@/schemas/application-settings';

const values = {
    name: 'Aplikasi',
    password: '',
    login_image: null,
    password_image: null,
    remove_login_image: false,
    remove_password_image: false,
};
describe('application settings validation', () => {
    it('allows an unchanged password and optional images', () =>
        expect(validate(ApplicationSettingsSchema, values).success).toBe(true));
    it.each([
        [{ name: ' ' }, 'name', 'Nama aplikasi wajib diisi.'],
        [{ password: 'short' }, 'password', 'Kata sandi awal pengguna minimal 8 karakter.'],
        [
            { login_image: new File(['svg'], 'test.svg', { type: 'image/svg+xml' }) },
            'login_image',
            'Gambar halaman masuk harus berformat JPEG, PNG, atau WebP.',
        ],
        [
            { password_image: new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }) },
            'password_image',
            'Gambar halaman ganti kata sandi berukuran maksimal 2 MB.',
        ],
    ])('rejects invalid settings', (changes, field, message) => {
        const result = validate(ApplicationSettingsSchema, { ...values, ...changes });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[field]).toBe(message);
    });
    it('accepts separate files without trimming a password', () => {
        const password = ' NewPassword123 ';
        const result = validate(ApplicationSettingsSchema, {
            ...values,
            password,
            login_image: new File(['png'], 'login.png', { type: 'image/png' }),
            password_image: new File(['webp'], 'password.webp', { type: 'image/webp' }),
        });
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.password).toBe(password);
    });
});
