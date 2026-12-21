import * as v from 'valibot';
import { createGalleryCountSchema, type PhotoLimits, type GalleryPhoto } from '@/lib/photos/gallery';
const text = (label: string, max = 255) =>
    v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty(`${label} wajib diisi.`),
        v.maxLength(max, `${label} maksimal ${max} karakter.`),
    );
export const LocationTypeSchema = v.picklist(['truck', 'warehouse', 'office'], 'Tipe lokasi wajib dipilih.');
export const LocationFilterSchema = v.object({
    type: v.picklist(['', 'truck', 'warehouse', 'office'], 'Tipe lokasi tidak valid.'),
});
const latitude = v.pipe(
    v.number('Garis lintang tidak valid.'),
    v.minValue(-90, 'Garis lintang minimal -90.'),
    v.maxValue(90, 'Garis lintang maksimal 90.'),
);
const longitude = v.pipe(
    v.number('Garis bujur tidak valid.'),
    v.minValue(-180, 'Garis bujur minimal -180.'),
    v.maxValue(180, 'Garis bujur maksimal 180.'),
);
export const ReverseGeocodeSchema = v.object({ latitude, longitude });
export function createLocationSchema(limits: PhotoLimits, maxUploadBytes = Infinity) {
    return v.pipe(
        v.object({
            name: text('Nama lokasi'),
            type: LocationTypeSchema,
            manager_id: v.pipe(text('Penanggung jawab'), v.uuid('Penanggung jawab tidak valid.')),
            address: text('Alamat lokasi', 2000),
            latitude: v.nullable(latitude),
            longitude: v.nullable(longitude),
            photos: v.pipe(
                v.object({
                    photos: v.array(v.custom<GalleryPhoto>((p) => !!p && typeof p === 'object' && 'key' in p)),
                    primaryKey: v.nullable(v.string()),
                    removedIds: v.array(v.string()),
                }),
                v.check(
                    (value) =>
                        v.safeParse(createGalleryCountSchema(limits, 'Foto lokasi'), value.photos.length).success,
                    `Foto lokasi harus berjumlah ${limits.min}–${limits.max}. Sesuaikan jumlah foto sebelum menyimpan.`,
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
                    'Foto lokasi harus WebP 1200 × 900 dan maksimal 5 MB.',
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
