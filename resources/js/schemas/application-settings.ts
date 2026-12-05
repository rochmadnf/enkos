import * as v from 'valibot';

const image = (label: string) =>
    v.nullable(
        v.pipe(
            v.file(`${label} harus berupa berkas gambar.`),
            v.mimeType(['image/jpeg', 'image/png', 'image/webp'], `${label} harus berformat JPEG, PNG, atau WebP.`),
            v.maxSize(5 * 1024 * 1024, `${label} berukuran maksimal 5 MB.`),
        ),
    );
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

export const ApplicationSettingsSchema = v.object({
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
    logo: image('Logo aplikasi'),
    remove_logo: v.boolean('Hapus logo aplikasi harus memiliki nilai benar atau salah.'),
    login_image: image('Gambar halaman masuk'),
    password_image: image('Gambar halaman ganti kata sandi'),
    remove_login_image: v.boolean('Hapus gambar halaman masuk harus memiliki nilai benar atau salah.'),
    remove_password_image: v.boolean('Hapus gambar halaman ganti kata sandi harus memiliki nilai benar atau salah.'),
});
