import * as v from 'valibot';
import { normalizeIndonesianPhone } from '@/schemas/employee';
import { createGalleryCountSchema, type PhotoLimits, type GalleryPhoto } from '@/lib/photos/gallery';
const text = (label: string, max = 255) =>
    v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty(`${label} wajib diisi.`),
        v.maxLength(max, `${label} maksimal ${max} karakter.`),
    );
export const PartnerFilterSchema = v.object({
    status: v.picklist(['', 'active', 'inactive'], 'Status Mitra tidak valid.'),
});
const latitude = v.pipe(
    v.number('Garis lintang tidak valid.'),
    v.finite('Garis lintang tidak valid.'),
    v.minValue(-90, 'Garis lintang minimal -90.'),
    v.maxValue(90, 'Garis lintang maksimal 90.'),
);
const longitude = v.pipe(
    v.number('Garis bujur tidak valid.'),
    v.finite('Garis bujur tidak valid.'),
    v.minValue(-180, 'Garis bujur minimal -180.'),
    v.maxValue(180, 'Garis bujur maksimal 180.'),
);
export function createPartnerSchema(limits: PhotoLimits, maxUploadBytes = Infinity) {
    return v.pipe(
        v.object({
            name: v.pipe(text('Nama Mitra', 120), v.minLength(2, 'Nama Mitra minimal 2 karakter.')),
            contact_name: v.pipe(
                text('Nama penanggung jawab/pemilik', 120),
                v.minLength(2, 'Nama penanggung jawab/pemilik minimal 2 karakter.'),
            ),
            phone: v.pipe(
                v.string(),
                v.transform(normalizeIndonesianPhone),
                v.regex(
                    /^\+628\d{8,11}$/,
                    'Nomor HP/WA harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.',
                ),
            ),
            is_active: v.boolean('Status Mitra tidak valid.'),
            address: text('Alamat', 2000),
            latitude: v.nullable(latitude),
            longitude: v.nullable(longitude),
            photos: v.pipe(
                v.object({
                    photos: v.array(v.custom<GalleryPhoto>((p) => !!p && typeof p === 'object' && 'key' in p)),
                    primaryKey: v.nullable(v.string()),
                    removedIds: v.array(v.string()),
                }),
                v.check(
                    (value) => v.safeParse(createGalleryCountSchema(limits, 'Foto Mitra'), value.photos.length).success,
                    `Foto Mitra harus berjumlah ${limits.min}–${limits.max}. Sesuaikan jumlah foto sebelum menyimpan.`,
                ),
                v.check(
                    (value) =>
                        value.photos.every(
                            (p) =>
                                !p.result ||
                                (p.result.file.type === 'image/webp' &&
                                    p.result.file.size <= 5 * 1024 * 1024 &&
                                    p.result.width === 1200 &&
                                    p.result.height === 900),
                        ),
                    'Foto Mitra harus WebP 1200 × 900 dan maksimal 5 MB.',
                ),
                v.check(
                    (value) =>
                        value.photos.reduce((sum, photo) => sum + (photo.result?.file.size ?? 0), 0) <= maxUploadBytes,
                    'Total ukuran foto melebihi batas unggahan server. Perkecil berkas lalu coba lagi; foto Anda tetap tersimpan di form.',
                ),
            ),
            _method: v.picklist(['post', 'put']),
        }),
        v.forward(
            v.check(
                (d) => (d.latitude === null) === (d.longitude === null),
                'Titik lokasi harus memiliki garis lintang dan bujur lengkap.',
            ),
            ['latitude'],
        ),
    );
}
