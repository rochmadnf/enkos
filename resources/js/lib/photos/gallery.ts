import * as v from 'valibot';
import { createPhotoFileSchema, type PhotoResult, type PhotoOutput } from '@/lib/photos/editor';

export type PhotoLimits = { min: number; max: number };
export type GalleryPhoto = { key: string; storedId?: string; url?: string; result?: PhotoResult };
export type GalleryValue = { photos: GalleryPhoto[]; primaryKey: string | null; removedIds: string[] };

export function addGalleryPhoto(value: GalleryValue, photo: GalleryPhoto): GalleryValue {
    return { ...value, photos: [...value.photos, photo], primaryKey: value.primaryKey ?? photo.key };
}

export function changeGalleryPhoto(value: GalleryValue, key: string, result: PhotoResult): GalleryValue {
    return { ...value, photos: value.photos.map((photo) => (photo.key === key ? { ...photo, result } : photo)) };
}

export function removeGalleryPhoto(value: GalleryValue, key: string): GalleryValue {
    const removed = value.photos.find((photo) => photo.key === key);
    const photos = value.photos.filter((photo) => photo.key !== key);
    return {
        photos,
        primaryKey: value.primaryKey === key ? (photos[0]?.key ?? null) : value.primaryKey,
        removedIds: removed?.storedId ? [...new Set([...value.removedIds, removed.storedId])] : value.removedIds,
    };
}

export function galleryChanges(value: GalleryValue) {
    return {
        retainedIds: value.photos.filter((p) => p.storedId && !p.result).map((p) => p.storedId!),
        replaced: value.photos
            .filter((p) => p.storedId && p.result)
            .map((p) => ({ id: p.storedId!, file: p.result!.file })),
        added: value.photos.filter((p) => !p.storedId && p.result).map((p) => ({ key: p.key, file: p.result!.file })),
        removedIds: value.removedIds,
        primary: value.photos.find((p) => p.key === value.primaryKey)?.storedId
            ? { id: value.photos.find((p) => p.key === value.primaryKey)!.storedId! }
            : value.primaryKey
              ? { key: value.primaryKey }
              : null,
    };
}

export function createGalleryCountSchema(limits: PhotoLimits, label = 'Foto') {
    return v.pipe(
        v.number(`${label} harus memiliki jumlah yang valid.`),
        v.integer(`${label} harus memiliki jumlah bulat.`),
        v.minValue(limits.min, `${label} minimal ${limits.min} foto.`),
        v.maxValue(limits.max, `${label} maksimal ${limits.max} foto. Sesuaikan jumlah foto sebelum menyimpan.`),
    );
}

export function validateGallerySelection(
    files: File[],
    count: number,
    limits: PhotoLimits,
    output?: PhotoOutput,
): string | null {
    const remaining = Math.max(0, limits.max - count);
    if (files.length > remaining)
        return `Slot tersisa ${remaining} foto. Pilih ulang berkas sesuai slot yang tersedia.`;
    for (const file of files) {
        const result = v.safeParse(createPhotoFileSchema(output?.maxBytes, 'Foto', output?.extensions), file);
        if (!result.success) return `${file.name}: ${result.issues[0].message}`;
    }
    return null;
}
