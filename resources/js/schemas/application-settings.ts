import * as v from 'valibot';

import { createUploadFileSchema, defaultUploadPolicy, type UploadPolicies } from '@/lib/upload-policy';

const mapNumber = (label: string) =>
    v.pipe(
        v.union(
            [
                v.number(`${label} harus berupa angka.`),
                v.pipe(
                    v.string(`${label} harus berupa angka.`),
                    v.trim(),
                    v.nonEmpty(`${label} wajib diisi.`),
                    v.transform(Number),
                ),
            ],
            `${label} harus berupa angka.`,
        ),
        v.finite(`${label} harus berupa angka terbatas.`),
    );

export const ApplicationMapSettingsSchema = v.object({
    map_latitude: v.pipe(
        mapNumber('Lintang'),
        v.minValue(-90, 'Lintang minimal -90.'),
        v.maxValue(90, 'Lintang maksimal 90.'),
    ),
    map_longitude: v.pipe(
        mapNumber('Bujur'),
        v.minValue(-180, 'Bujur minimal -180.'),
        v.maxValue(180, 'Bujur maksimal 180.'),
    ),
    map_zoom: v.pipe(
        mapNumber('Zoom awal'),
        v.minValue(0, 'Zoom awal minimal 0.'),
        v.maxValue(19, 'Zoom awal maksimal 19.'),
    ),
});

const photoCount = (label: string, min: number, fallback: number) =>
    v.optional(
        v.pipe(
            mapNumber(label),
            v.integer(`${label} harus berupa bilangan bulat.`),
            v.minValue(min, `${label} minimal ${min}.`),
            v.maxValue(10, `${label} maksimal 10.`),
        ),
        fallback,
    );

const photoLimitFields = {
    partner_photo_min: photoCount('Minimal jumlah foto Mitra', 0, 0),
    partner_photo_max: photoCount('Maksimal jumlah foto Mitra', 1, 3),
    location_photo_min: photoCount('Minimal jumlah foto Lokasi', 0, 0),
    location_photo_max: photoCount('Maksimal jumlah foto Lokasi', 1, 3),
};
export const ApplicationPhotoSettingsSchema = v.pipe(
    v.object(photoLimitFields),
    v.forward(
        v.partialCheck(
            [['partner_photo_min'], ['partner_photo_max']],
            (input) => input.partner_photo_min <= input.partner_photo_max,
            'Minimal jumlah foto Mitra tidak boleh melebihi maksimal jumlah foto Mitra.',
        ),
        ['partner_photo_min'],
    ),
    v.forward(
        v.partialCheck(
            [['location_photo_min'], ['location_photo_max']],
            (input) => input.location_photo_min <= input.location_photo_max,
            'Minimal jumlah foto Lokasi tidak boleh melebihi maksimal jumlah foto Lokasi.',
        ),
        ['location_photo_min'],
    ),
);

export const createApplicationSettingsSchema = (policies: UploadPolicies = {}) =>
    v.pipe(
        v.object({
            ...photoLimitFields,

            ...ApplicationMapSettingsSchema.entries,
            name: v.pipe(
                v.string('Nama aplikasi harus berupa teks.'),
                v.trim(),
                v.nonEmpty('Nama aplikasi wajib diisi.'),
                v.maxLength(255, 'Nama aplikasi tidak boleh lebih dari 255 karakter.'),
            ),
            password: v.pipe(
                v.string('Kata sandi awal pengguna harus berupa teks.'),
                v.check((value) => value === '' || value.length >= 8, 'Kata sandi awal pengguna minimal 8 karakter.'),
                v.maxLength(255, 'Kata sandi awal pengguna tidak boleh lebih dari 255 karakter.'),
            ),
            logo: v.nullable(createUploadFileSchema(policies.logo ?? defaultUploadPolicy('logo'), 'Logo aplikasi')),
            remove_logo: v.boolean('Hapus logo aplikasi harus memiliki nilai benar atau salah.'),
            login_image: v.nullable(
                createUploadFileSchema(
                    policies.login_image ?? defaultUploadPolicy('login_image'),
                    'Gambar halaman masuk',
                ),
            ),
            password_image: v.nullable(
                createUploadFileSchema(
                    policies.password_image ?? defaultUploadPolicy('password_image'),
                    'Gambar halaman ganti kata sandi',
                ),
            ),
            remove_login_image: v.boolean('Hapus gambar halaman masuk harus memiliki nilai benar atau salah.'),
            remove_password_image: v.boolean(
                'Hapus gambar halaman ganti kata sandi harus memiliki nilai benar atau salah.',
            ),
        }),
        v.forward(
            v.partialCheck(
                [['partner_photo_min'], ['partner_photo_max']],
                (input) => input.partner_photo_min <= input.partner_photo_max,
                'Minimal jumlah foto Mitra tidak boleh melebihi maksimal jumlah foto Mitra.',
            ),
            ['partner_photo_min'],
        ),
        v.forward(
            v.partialCheck(
                [['location_photo_min'], ['location_photo_max']],
                (input) => input.location_photo_min <= input.location_photo_max,
                'Minimal jumlah foto Lokasi tidak boleh melebihi maksimal jumlah foto Lokasi.',
            ),
            ['location_photo_min'],
        ),
    );

export const ApplicationSettingsSchema = createApplicationSettingsSchema();

export const createApplicationFormSchema = (policies: UploadPolicies = {}) =>
    v.omit(createApplicationSettingsSchema(policies).pipe[0], [
        'partner_photo_min',
        'partner_photo_max',
        'location_photo_min',
        'location_photo_max',
    ]);
