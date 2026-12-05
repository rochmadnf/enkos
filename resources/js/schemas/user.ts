import * as v from 'valibot';

export const UserSchema = v.object({
    sync_employee_email: v.optional(v.boolean()),
    name: v.pipe(
        v.string('Nama harus berupa teks.'),
        v.trim(),
        v.nonEmpty('Nama wajib diisi.'),
        v.maxLength(255, 'Nama tidak boleh lebih dari 255 karakter.'),
    ),
    username: v.pipe(
        v.string('Nama pengguna harus berupa teks.'),
        v.trim(),
        v.nonEmpty('Nama pengguna wajib diisi.'),
        v.minLength(6, 'Nama pengguna minimal 6 karakter.'),
        v.maxLength(255, 'Nama pengguna tidak boleh lebih dari 255 karakter.'),
        v.regex(
            /^[a-zA-Z_][a-zA-Z0-9_]*$/,
            'Nama pengguna harus diawali huruf atau garis bawah dan hanya boleh berisi huruf, angka, atau garis bawah.',
        ),
    ),
    email: v.pipe(
        v.string('Alamat surel harus berupa teks.'),
        v.trim(),
        v.nonEmpty('Alamat surel wajib diisi.'),
        v.email('Alamat surel harus berupa alamat surel yang valid.'),
        v.maxLength(255, 'Alamat surel tidak boleh lebih dari 255 karakter.'),
    ),
    role_id: v.pipe(
        v.string('Peran tidak valid.'),
        v.nonEmpty('Peran wajib dipilih.'),
        v.regex(/^[1-9]\d*$/, 'Peran yang dipilih tidak valid.'),
    ),
    is_active: v.boolean('Status aktif harus memiliki nilai benar atau salah.'),
});
