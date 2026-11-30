import * as v from 'valibot';

export const ChangePasswordSchema = v.pipe(
    v.object({
        current_password: v.pipe(
            v.string('Kata sandi saat ini harus berupa teks.'),
            v.nonEmpty('Kata sandi saat ini wajib diisi.'),
        ),
        password: v.pipe(
            v.string('Kata sandi baru harus berupa teks.'),
            v.nonEmpty('Kata sandi baru wajib diisi.'),
            v.minLength(8, 'Kata sandi baru minimal 8 karakter.'),
            v.check((value) => value !== '12EA5GT8', 'Kata sandi baru tidak boleh sama dengan kata sandi awal.'),
        ),
        password_confirmation: v.pipe(
            v.string('Konfirmasi kata sandi baru harus berupa teks.'),
            v.nonEmpty('Konfirmasi kata sandi baru wajib diisi.'),
        ),
    }),
    v.forward(
        v.partialCheck(
            [['password'], ['password_confirmation']],
            (input) => input.password === input.password_confirmation,
            'Konfirmasi kata sandi baru tidak cocok.',
        ),
        ['password_confirmation'],
    ),
    v.forward(
        v.partialCheck(
            [['password'], ['current_password']],
            (input) => input.password !== input.current_password,
            'Kata sandi baru harus berbeda dari kata sandi saat ini.',
        ),
        ['password'],
    ),
);
