import * as v from 'valibot';
import { fromLocalDate, parseIsoDate } from '@/lib/date-input';
import { normalizeIndonesianPhone, type EnumOption } from '@/schemas/employee';
import type { EmployeeRecord } from '@/pages/employees/types';

export type ProfileRecord = Omit<EmployeeRecord, 'user'> & { account_email: string };
export type ProfileOptions = { religions: EnumOption[]; relationships: EnumOption[]; genders: Record<string, string> };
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

export function createProfileSchema(options: Pick<ProfileOptions, 'religions' | 'relationships'>, startDate?: string) {
    const other = String(options.relationships.find((option) => option.label === 'Lainnya')?.id ?? '');
    return v.pipe(
        v.object({
            name: text('Nama lengkap'),
            birth_date: v.pipe(
                date('Tanggal lahir'),
                v.check((value) => value <= fromLocalDate(new Date()), 'Tanggal lahir tidak boleh di masa depan.'),
                v.check(
                    (value) => !startDate || value <= startDate.slice(0, 10),
                    'Tanggal lahir tidak boleh setelah tanggal mulai bekerja.',
                ),
            ),
            gender: v.picklist(['male', 'female'], 'Jenis kelamin wajib dipilih.'),
            religion: v.picklist(
                options.religions.map((option) => String(option.id)),
                'Agama wajib dipilih.',
            ),
            phone: phone('Nomor HP/WA'),
            email: v.union([
                v.literal(''),
                v.pipe(
                    v.string(),
                    v.trim(),
                    v.email('Email pegawai tidak valid.'),
                    v.maxLength(255, 'Email pegawai maksimal 255 karakter.'),
                ),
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
            photo: v.nullable(
                v.pipe(
                    v.file('Pilih berkas foto.'),
                    v.mimeType(['image/webp'], 'Foto hasil crop harus WebP.'),
                    v.maxSize(5 * 1024 * 1024, 'Foto maksimal 5 MB.'),
                ),
            ),
            photo_removed: v.boolean(),
            sync_account_email: v.boolean(),
            _method: v.literal('patch'),
        }),
        v.forward(
            v.partialCheck(
                [['emergency_relationship'], ['emergency_relationship_other']],
                (data) => data.emergency_relationship !== other || data.emergency_relationship_other !== '',
                'Hubungan lainnya wajib diisi.',
            ),
            ['emergency_relationship_other'],
        ),
        v.transform((data) => ({
            ...data,
            emergency_relationship_other:
                data.emergency_relationship === other ? data.emergency_relationship_other : '',
        })),
    );
}

export function profileInitialValues(record: ProfileRecord) {
    return {
        name: record.name,
        birth_date: record.birth_date.slice(0, 10),
        gender: record.gender as 'male' | 'female',
        religion: String(record.religion),
        phone: record.phone,
        email: record.email ?? '',
        address: record.address,
        emergency_name: record.emergency_name,
        emergency_relationship: String(record.emergency_relationship),
        emergency_relationship_other: record.emergency_relationship_other ?? '',
        emergency_phone: record.emergency_phone,
        emergency_address: record.emergency_address,
        photo: null as File | null,
        photo_removed: false,
        sync_account_email: false,
        _method: 'patch' as const,
    };
}
