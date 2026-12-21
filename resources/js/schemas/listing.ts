import * as v from 'valibot';

const optionalRecordId = (label: string) =>
    v.union(
        [v.literal(''), v.pipe(v.string(`${label} tidak valid.`), v.uuid(`${label} yang dipilih tidak valid.`))],
        `${label} tidak valid.`,
    );
export const FilterSchema = v.object({
    role_id: optionalRecordId('Peran'),
    status: v.picklist(['', 'active', 'inactive'], 'Status yang dipilih tidak valid.'),
});
const positiveInteger = (label: string) =>
    v.pipe(
        v.union([v.string(), v.number()], `${label} harus berupa bilangan bulat.`),
        v.check((value) => /^[1-9]\d*$/.test(String(value)), `${label} harus berupa bilangan bulat positif.`),
        v.transform(Number),
        v.safeInteger(`${label} harus berupa bilangan bulat yang valid.`),
    );
export const ListingSchema = v.object({
    location_id: v.optional(v.union([v.literal('unassigned'), optionalRecordId('Lokasi penempatan')])),
    type: v.optional(v.picklist(['', 'truck', 'warehouse', 'office'], 'Tipe lokasi tidak valid.')),
    job_position_id: v.optional(optionalRecordId('Jabatan')),
    employment_type: v.optional(v.picklist(['', 'permanent', 'contract', 'daily'], 'Status kepegawaian tidak valid.')),
    keyword: v.optional(
        v.pipe(
            v.string('Pencarian harus berupa teks.'),
            v.trim(),
            v.maxLength(255, 'Pencarian tidak boleh lebih dari 255 karakter.'),
        ),
    ),
    role_id: v.optional(optionalRecordId('Peran')),
    status: v.optional(v.picklist(['', 'active', 'inactive'], 'Status yang dipilih tidak valid.')),
    page: v.optional(positiveInteger('Halaman')),
    per_page: v.optional(
        v.pipe(
            positiveInteger('Jumlah data per halaman'),
            v.check(
                (value) => [5, 10, 15, 20, 50, 100].includes(value),
                'Jumlah data per halaman yang dipilih tidak valid.',
            ),
        ),
    ),
});
