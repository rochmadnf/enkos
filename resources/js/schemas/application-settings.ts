import * as v from 'valibot';

const image = (label: string) =>
    v.nullable(
        v.pipe(
            v.file(`${label} harus berupa berkas gambar.`),
            v.mimeType(['image/jpeg', 'image/png', 'image/webp'], `${label} harus berformat JPEG, PNG, atau WebP.`),
            v.maxSize(2 * 1024 * 1024, `${label} berukuran maksimal 2 MB.`),
        ),
    );
export const ApplicationSettingsSchema = v.object({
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
    login_image: image('Gambar halaman masuk'),
    password_image: image('Gambar halaman ganti kata sandi'),
    remove_login_image: v.boolean('Hapus gambar halaman masuk harus memiliki nilai benar atau salah.'),
    remove_password_image: v.boolean('Hapus gambar halaman ganti kata sandi harus memiliki nilai benar atau salah.'),
});
