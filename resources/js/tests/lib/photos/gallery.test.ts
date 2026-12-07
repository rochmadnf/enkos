import { describe, expect, it } from 'vite-plus/test';
import * as v from 'valibot';
import {
    addGalleryPhoto,
    changeGalleryPhoto,
    removeGalleryPhoto,
    galleryChanges,
    createGalleryCountSchema,
    validateGallerySelection,
    type GalleryValue,
} from '@/lib/photos/gallery';
import { initialPhotoState, PHOTO_PRESETS, type PhotoResult } from '@/lib/photos/editor';

const result: PhotoResult = {
    file: new File(['webp'], 'photo.webp', { type: 'image/webp' }),
    width: 1200,
    height: 900,
    state: initialPhotoState({ width: 1200, height: 900 }, PHOTO_PRESETS.partner),
};
const existing = (): GalleryValue => ({
    photos: [
        { key: 'a', storedId: 'server-a', url: '/a' },
        { key: 'b', storedId: 'server-b', url: '/b' },
    ],
    primaryKey: 'b',
    removedIds: [],
});

describe('gallery state and integration contract', () => {
    it('adds photos with stable keys and chooses the first primary only when empty', () => {
        const first = addGalleryPhoto({ photos: [], primaryKey: null, removedIds: [] }, { key: 'first', result });
        expect(first.primaryKey).toBe('first');
        expect(addGalleryPhoto(first, { key: 'next', result }).primaryKey).toBe('first');
        expect(addGalleryPhoto(existing(), { key: 'c', result }).photos.map((p) => p.key)).toEqual(['a', 'b', 'c']);
    });
    it('replaces a photo while retaining its identity and primary status', () => {
        const next = changeGalleryPhoto(existing(), 'b', result);
        expect(next.photos).toHaveLength(2);
        expect(next.primaryKey).toBe('b');
        expect(galleryChanges(next).replaced).toEqual([{ id: 'server-b', file: result.file }]);
        expect(galleryChanges(next).retainedIds).toEqual(['server-a']);
    });
    it('removes a stored primary and chooses the first survivor without changing survivor identity', () => {
        const next = removeGalleryPhoto(existing(), 'b');
        expect(next.photos[0]).toEqual(existing().photos[0]);
        expect(next.primaryKey).toBe('a');
        expect(next.removedIds).toEqual(['server-b']);
        expect(removeGalleryPhoto(next, 'a').primaryKey).toBeNull();
    });
    it('does not send local identifiers as stored deletions', () => {
        const next = addGalleryPhoto(existing(), { key: 'local', result });
        expect(galleryChanges(next).added).toEqual([{ key: 'local', file: result.file }]);
        expect(removeGalleryPhoto(next, 'local').removedIds).toEqual([]);
    });
    it('validates latest limits without silently removing existing photos', () => {
        expect(v.safeParse(createGalleryCountSchema({ min: 0, max: 1 }), 2).success).toBe(false);
        expect(v.safeParse(createGalleryCountSchema({ min: 1, max: 3 }), 0).success).toBe(false);
        expect(v.safeParse(createGalleryCountSchema({ min: 0, max: 3 }), 0).success).toBe(true);
        expect(existing().photos).toHaveLength(2);
    });
    it('rejects the whole selected batch when it exceeds remaining capacity or contains an invalid file', () => {
        expect(validateGallerySelection([result.file, result.file], 2, { min: 0, max: 3 })).toContain('1');
        expect(
            validateGallerySelection([result.file, new File(['svg'], 'bad.svg', { type: 'image/svg+xml' })], 0, {
                min: 0,
                max: 3,
            }),
        ).toContain('bad.svg');
        expect(
            validateGallerySelection(
                [new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })],
                0,
                { min: 0, max: 3 },
            ),
        ).toContain('large.png');
        expect(validateGallerySelection([result.file], 0, { min: 0, max: 3 })).toBeNull();
    });
});
