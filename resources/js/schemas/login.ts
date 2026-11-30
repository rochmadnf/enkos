import { object, pipe, string, trim, nonEmpty, minLength, InferInput, regex, boolean } from 'valibot';

export const LoginSchema = object({
    username: pipe(
        string('Nama pengguna harus berupa teks.'),
        trim(),
        nonEmpty('Nama pengguna wajib diisi.'),
        minLength(6, 'Nama pengguna minimal 6 karakter.'),
        regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Nama pengguna tidak sesuai format.'),
    ),
    password: pipe(
        string('Kata sandi harus berupa teks.'),
        nonEmpty('Kata sandi wajib diisi.'),
        minLength(8, 'Kata sandi minimal 8 karakter.'),
    ),
    remember_me: boolean('Ingat saya harus memiliki nilai benar atau salah.'),
});

export type LoginFormProps = InferInput<typeof LoginSchema>;
