import * as v from 'valibot';
import { UserSchema } from '@/schemas/user';
import { fromLocalDate, parseIsoDate } from '@/lib/date-input';

export type EnumOption = { id: number; label: string };
export function normalizeIndonesianPhone(value: string): string {
    const compact = value.replace(/[\s()-]/g, '');
    if (compact.startsWith('08')) return `+62${compact.slice(1)}`;
    if (compact.startsWith('628')) return `+${compact}`;
    return compact;
}
const text = (label: string, max = 255) =>
    v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty(`${label} wajib diisi.`),
        v.maxLength(max, `${label} maksimal ${max} karakter.`),
    );
const phone = (label: string) =>
    v.pipe(
        v.string(),
        v.transform(normalizeIndonesianPhone),
        v.regex(/^\+628\d{8,11}$/, `${label} harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.`),
    );
const validDate = (value: string) => parseIsoDate(value) !== null;
const date = (label: string) => v.pipe(v.string(), v.check(validDate, `${label} harus tanggal yang valid.`));
export const optionalUuid = v.union(
    [v.literal(''), v.pipe(v.string('Pilihan tidak valid.'), v.uuid('Pilihan tidak valid.'))],
    'Pilihan tidak valid.',
);
export const EmployeeFilterSchema = v.object({
    location_id: v.optional(v.union([v.literal('unassigned'), optionalUuid]), ''),
    status: v.picklist(['', 'active', 'inactive'], 'Status pegawai tidak valid.'),
    job_position_id: optionalUuid,
    employment_type: v.picklist(['', 'permanent', 'contract', 'daily'], 'Status kepegawaian tidak valid.'),
});

export function createEmployeeSchema(options: { religions: EnumOption[]; relationships: EnumOption[] }) {
    const other = String(options.relationships.find((option) => option.label === 'Lainnya')?.id ?? '');
    return v.pipe(
        v.object({
            location_id: v.optional(optionalUuid, ''),
            replacement_manager_id: v.optional(optionalUuid, ''),
            name: text('Nama lengkap'),
            birth_date: v.pipe(
                date('Tanggal lahir'),
                v.check((value) => value <= fromLocalDate(new Date()), 'Tanggal lahir tidak boleh di masa depan.'),
            ),
            gender: v.picklist(['male', 'female'], 'Jenis kelamin wajib dipilih.'),
            religion: v.picklist(
                options.religions.map((option) => String(option.id)),
                'Agama wajib dipilih.',
            ),
            phone: phone('Nomor HP/WA'),
            email: v.union([
                v.literal(''),
                v.pipe(v.string(), v.trim(), v.email('Email pegawai tidak valid.'), v.maxLength(255)),
            ]),
            address: text('Alamat', 2000),
            emergency_name: text('Nama kontak darurat'),
            emergency_relationship: v.picklist(
                options.relationships.map((option) => String(option.id)),
                'Hubungan kontak darurat wajib dipilih.',
            ),
            emergency_relationship_other: v.pipe(
                v.string(),
                v.trim(),
                v.maxLength(100, 'Hubungan lainnya maksimal 100 karakter.'),
            ),
            emergency_phone: phone('Nomor HP/WA kontak darurat'),
            emergency_address: text('Alamat kontak darurat', 2000),
            job_position_id: v.pipe(text('Jabatan'), v.uuid('Jabatan tidak valid.')),
            employment_type: v.picklist(['permanent', 'contract', 'daily'], 'Status kepegawaian wajib dipilih.'),
            is_active: v.boolean(),
            start_date: date('Tanggal mulai bekerja'),
            has_left: v.boolean(),
            end_date: v.string(),
            account_mode: v.picklist(['existing', 'new']),
            user_id: optionalUuid,
            account_username: v.string(),
            account_email: v.string(),
            account_role_id: optionalUuid,
            account_is_active: v.boolean(),
            copy_account_email: v.boolean(),
            confirm_deactivation: v.boolean(),
            confirm_account_change: v.boolean(),
            photo: v.nullable(
                v.pipe(
                    v.file('Pilih berkas foto.'),
                    v.mimeType(['image/webp'], 'Foto hasil crop harus WebP.'),
                    v.maxSize(5 * 1024 * 1024, 'Foto maksimal 5 MB.'),
                ),
            ),
            photo_removed: v.boolean(),
            _method: v.picklist(['post', 'put']),
        }),
        v.forward(
            v.partialCheck(
                [['start_date'], ['birth_date']],
                (data) => data.start_date >= data.birth_date,
                'Tanggal mulai bekerja tidak boleh sebelum tanggal lahir.',
            ),
            ['start_date'],
        ),
        v.forward(
            v.partialCheck(
                [['has_left'], ['end_date'], ['start_date']],
                (data) => !data.has_left || (validDate(data.end_date) && data.end_date >= data.start_date),
                'Tanggal berhenti wajib diisi dan tidak boleh sebelum tanggal mulai bekerja.',
            ),
            ['end_date'],
        ),
        v.forward(
            v.partialCheck(
                [['emergency_relationship'], ['emergency_relationship_other']],
                (data) => data.emergency_relationship !== other || data.emergency_relationship_other !== '',
                'Hubungan lainnya wajib diisi.',
            ),
            ['emergency_relationship_other'],
        ),
        v.forward(
            v.partialCheck(
                [['account_mode'], ['user_id']],
                (data) => data.account_mode !== 'existing' || data.user_id !== '',
                'Akun pengguna wajib dipilih.',
            ),
            ['user_id'],
        ),
        v.forward(
            v.partialCheck(
                [['account_mode'], ['account_username']],
                (data) =>
                    data.account_mode !== 'new' ||
                    v.safeParse(UserSchema.entries.username, data.account_username).success,
                'Nama pengguna minimal 6 karakter, diawali huruf/garis bawah, dan hanya berisi huruf, angka, atau garis bawah.',
            ),
            ['account_username'],
        ),
        v.forward(
            v.partialCheck(
                [['account_mode'], ['account_email']],
                (data) =>
                    data.account_mode !== 'new' || v.safeParse(UserSchema.entries.email, data.account_email).success,
                'Email akun wajib diisi dengan alamat email yang valid.',
            ),
            ['account_email'],
        ),
        v.forward(
            v.partialCheck(
                [['account_mode'], ['account_role_id']],
                (data) => data.account_mode !== 'new' || data.account_role_id !== '',
                'Peran akun wajib dipilih.',
            ),
            ['account_role_id'],
        ),
        v.transform((data) => ({
            ...data,
            is_active: data.has_left ? false : data.is_active,
            end_date: data.has_left ? data.end_date : '',
            emergency_relationship_other:
                data.emergency_relationship === other ? data.emergency_relationship_other : '',
        })),
    );
}
