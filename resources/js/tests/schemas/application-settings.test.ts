import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { ApplicationSettingsSchema } from '@/schemas/application-settings';

const values = {
    name: 'Aplikasi',
    map_latitude: -2.5,
    map_longitude: 118,
    map_zoom: 4,
    password: '',
    logo: null,
    remove_logo: false,
    login_image: null,
    password_image: null,
    remove_login_image: false,
    remove_password_image: false,
};
describe('application settings validation', () => {
    it.each(['logo', 'login_image', 'password_image'] as const)(
        'accepts %s up to five megabytes and rejects larger files',
        (field) => {
            const file = (size: number) => new File([new Uint8Array(size)], 'branding.png', { type: 'image/png' });
            const accepted = validate(ApplicationSettingsSchema, { ...values, [field]: file(5 * 1024 * 1024) });
            expect(accepted.success).toBe(true);
            if (accepted.success) expect(accepted.data[field]).toBeInstanceOf(File);
            const rejected = validate(ApplicationSettingsSchema, { ...values, [field]: file(5 * 1024 * 1024 + 1) });
            expect(rejected.success).toBe(false);
            if (!rejected.success) expect(rejected.errors[field]).toBeTruthy();
        },
    );

    it.each([
        ['map_latitude', -91],
        ['map_latitude', 91],
        ['map_longitude', -181],
        ['map_longitude', 181],
        ['map_zoom', -0.1],
        ['map_zoom', 19.1],
        ['map_zoom', NaN],
        ['map_latitude', Infinity],
        ['map_longitude', -Infinity],
        ['map_zoom', ''],
        ['map_latitude', ' '],
        ['map_longitude', '-'],
        ['map_zoom', 'abc'],
        ['map_zoom', undefined],
    ])('rejects invalid %s: %s', (field, value) => {
        const result = validate(ApplicationSettingsSchema, { ...values, [field]: value });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[field]).toBeTruthy();
    });
    it.each([
        [0, 0, 8.75],
        [-90, -180, 0],
        [90, 180, 19],
    ])('accepts map limits and zero', (latitude, longitude, zoom) => {
        expect(
            validate(ApplicationSettingsSchema, {
                ...values,
                map_latitude: latitude,
                map_longitude: longitude,
                map_zoom: zoom,
            }).success,
        ).toBe(true);
    });
    it('allows an unchanged password and optional images', () =>
        expect(validate(ApplicationSettingsSchema, values).success).toBe(true));
    it('converts manually entered map values without rounding coordinates or fractional zoom', () => {
        const result = validate(ApplicationSettingsSchema, {
            ...values,
            map_latitude: '-0.9083555',
            map_longitude: '119.8862063',
            map_zoom: '8.75',
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toMatchObject({ map_latitude: -0.9083555, map_longitude: 119.8862063, map_zoom: 8.75 });
        }
    });
    it.each([
        [{ name: ' ' }, 'name', 'Nama aplikasi wajib diisi.'],
        [{ password: 'short' }, 'password', 'Kata sandi awal pengguna minimal 8 karakter.'],
        [
            { login_image: new File(['svg'], 'test.svg', { type: 'image/svg+xml' }) },
            'login_image',
            'Gambar halaman masuk harus berformat JPEG, PNG, atau WebP.',
        ],
        [
            { password_image: new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }) },
            'password_image',
            'Gambar halaman ganti kata sandi berukuran maksimal 5 MB.',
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
