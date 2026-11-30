import * as v from 'valibot';

export const createRoleSchema = (permissions: string[]) =>
    v.object({
        name: v.pipe(
            v.string('Nama peran harus berupa teks.'),
            v.trim(),
            v.nonEmpty('Nama peran wajib diisi.'),
            v.maxLength(255, 'Nama peran tidak boleh lebih dari 255 karakter.'),
            v.check((value) => value !== 'Super Admin', 'Nama peran tidak boleh menggunakan Super Admin.'),
        ),
        permissions: v.array(
            v.picklist(permissions, 'Hak akses yang dipilih tidak valid.'),
            'Hak akses harus berupa daftar.',
        ),
    });
