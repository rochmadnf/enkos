import { describe, expect, it } from 'vite-plus/test';
import {
    initialCrop,
    initialPhotoState,
    PHOTO_PRESETS,
    isCropInsideImage,
    fitCrop,
    outputDimensions,
    createHistory,
    pushHistory,
    undoHistory,
    redoHistory,
    photoFileSchema,
    createPhotoFileSchema,
    photoFileSizeLabel,
} from '@/lib/photos/editor';
import * as v from 'valibot';

const image = { width: 1600, height: 900 };
const transform = { angle: 0, zoom: 1, flipped: false };

it('names the branding field when rejecting an invalid source image', () => {
    const result = v.safeParse(
        createPhotoFileSchema(5 * 1024 * 1024, 'Logo aplikasi'),
        new File(['svg'], 'logo.svg', { type: 'image/svg+xml' }),
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.issues[0].message).toBe('Logo aplikasi harus berupa JPEG, PNG, atau WebP.');
});

describe('photo crop boundaries', () => {
    it('starts with the requested ratio inside the source image', () => {
        const crop = initialCrop(image, 3 / 4);
        expect(crop.width / crop.height).toBeCloseTo(3 / 4);
        expect(isCropInsideImage(crop, image, transform)).toBe(true);
    });
    it('rejects empty, non-finite and out-of-bounds selections', () => {
        for (const crop of [
            { x: 0, y: 0, width: 0, height: 10 },
            { x: NaN, y: 0, width: 10, height: 10 },
            { x: 700, y: 0, width: 200, height: 200 },
        ])
            expect(isCropInsideImage(crop, image, transform)).toBe(false);
    });
    it('checks the rotated polygon rather than its bounding rectangle', () => {
        expect(
            isCropInsideImage(
                { x: 500, y: -400, width: 200, height: 200 },
                { width: 1000, height: 1000 },
                { ...transform, angle: 45 },
            ),
        ).toBe(false);
    });
    it.each([0, 23, 45, 90, -135, 270])('keeps all corners inside after rotation %s', (angle) => {
        const next = { angle, zoom: 1, flipped: true };
        const crop = fitCrop({ x: 400, y: -300, width: 800, height: 600 }, image, next);
        expect(crop.width / crop.height).toBeCloseTo(4 / 3);
        expect(isCropInsideImage(crop, image, next)).toBe(true);
    });
    it('fits a selection when zoom decreases', () => {
        const crop = fitCrop({ x: -1000, y: -500, width: 2000, height: 1000 }, image, transform);
        expect(isCropInsideImage(crop, image, transform)).toBe(true);
    });
});

describe('photo output', () => {
    it('keeps business dimensions exact and generic ratios unstretched', () => {
        expect(outputDimensions({ width: 600, height: 800, locked: true }, 3 / 4)).toEqual({ width: 600, height: 800 });
        expect(outputDimensions({ width: 1200, height: 900, locked: false }, 16 / 9)).toEqual({
            width: 1200,
            height: 675,
        });
        expect(outputDimensions({ width: 1200, height: 900, locked: false }, 3 / 4)).toEqual({
            width: 675,
            height: 900,
        });
    });
    it('accepts supported files at 5 MB and rejects unsupported or larger files', () => {
        expect(
            v.safeParse(
                photoFileSchema,
                new File([new Uint8Array(5 * 1024 * 1024)], 'photo.webp', { type: 'image/webp' }),
            ).success,
        ).toBe(true);
        expect(v.safeParse(photoFileSchema, new File(['gif'], 'photo.gif', { type: 'image/gif' })).success).toBe(false);
        expect(
            v.safeParse(
                photoFileSchema,
                new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'photo.jpg', { type: 'image/jpeg' }),
            ).success,
        ).toBe(false);
    });
});

describe('crop history', () => {
    it('supports undo, redo, reset and a fresh branch after undo', () => {
        let history = createHistory({ zoom: 1 });
        history = pushHistory(history, { zoom: 2 });
        history = pushHistory(history, { zoom: 3 });
        history = undoHistory(history);
        expect(history.present.zoom).toBe(2);
        expect(redoHistory(history).present.zoom).toBe(3);
        history = pushHistory(history, { zoom: 1 });
        expect(history.future).toHaveLength(0);
        expect(undoHistory(history).present.zoom).toBe(2);
    });
    it('ignores unchanged interactions', () => {
        const history = createHistory({ zoom: 1 });
        expect(pushHistory(history, { zoom: 1 })).toEqual(history);
    });
});

describe('initial editor state', () => {
    it('resets an unrestricted portrait photo to its source ratio', async () => {
        const { initialPhotoState } = await import('@/lib/photos/editor');
        const state = initialPhotoState({ width: 600, height: 1000 }, { width: 1200, height: 900, locked: false });
        expect(state.rect.width / state.rect.height).toBeCloseTo(0.6);
        expect(state.aspect).toBeNull();
        expect(state).toMatchObject({ angle: 0, rotation: 0, zoom: 1, flipped: false });
    });
});

describe('keyboard resize offsets', () => {
    it.each([
        ['nw-resize', 4 / 3],
        ['ne-resize', -4 / 3],
        ['sw-resize', -4 / 3],
        ['se-resize', 4 / 3],
    ])('translates vertical input for %s', async (action, expected) => {
        const { keyboardResizeOffsets } = await import('@/lib/photos/editor');
        expect(keyboardResizeOffsets(String(action), 0, 1, 4 / 3).x).toBeCloseTo(Number(expected));
    });
});

describe('responsive crop display', () => {
    it('keeps the source display scale stable while the crop moves without modifying its composition', async () => {
        const { cropDisplayScale } = await import('@/lib/photos/editor');
        const state = { angle: 0, zoom: 3, flipped: false, rect: { x: -800, y: -1200, width: 1600, height: 2400 } };
        const before = JSON.stringify(state);
        const scale = cropDisplayScale({ width: 600, height: 800 }, state, { width: 600, height: 300 });
        expect(800 * scale).toBeLessThanOrEqual(300 - 32);
        expect(600 * scale).toBeLessThanOrEqual(600 - 32);
        expect(
            cropDisplayScale(
                { width: 600, height: 800 },
                { ...state, rect: { x: 0, y: 0, width: 200, height: 100 } },
                { width: 600, height: 300 },
            ),
        ).toBe(scale);
        expect(JSON.stringify(state)).toBe(before);
    });
});

describe('configurable photo file limit', () => {
    it.each([1024, 2.5 * 1024 * 1024, 8 * 1024 * 1024])('uses the configured boundary of %s bytes', (limit) => {
        const schema = createPhotoFileSchema(limit);
        expect(v.safeParse(schema, new File([new Uint8Array(limit)], 'photo.png', { type: 'image/png' })).success).toBe(
            true,
        );
        const result = v.safeParse(schema, new File([new Uint8Array(limit + 1)], 'photo.png', { type: 'image/png' }));
        expect(result.success).toBe(false);
        if (!result.success)
            expect(result.issues[0].message).toBe(`Ukuran foto maksimal ${photoFileSizeLabel(limit)}.`);
    });
    it('formats byte limits consistently for help and validation', () => {
        expect(photoFileSizeLabel(5 * 1024 * 1024)).toBe('5 MB');
        expect(photoFileSizeLabel(2.5 * 1024 * 1024)).toBe('2,5 MB');
        expect(photoFileSizeLabel(1024)).toBe('1 KB');
    });
    it.each([0, -1, NaN, Infinity, 1.5])('rejects an invalid limit of %s', (limit) => {
        expect(() => createPhotoFileSchema(limit)).toThrow(RangeError);
    });
});

it('selects the entire company logo without trimming its lettering', () => {
    const state = initialPhotoState({ width: 800, height: 312 }, PHOTO_PRESETS.logo);
    expect(state.rect).toEqual({ x: -400, y: -156, width: 800, height: 312 });
    expect(outputDimensions(PHOTO_PRESETS.logo, 800 / 312)).toEqual({ width: 800, height: 312 });
    expect(isCropInsideImage(state.rect, { width: 800, height: 312 }, state)).toBe(true);
});

it('fits the largest logo crop inside a taller source', () => {
    const state = initialPhotoState({ width: 800, height: 800 }, PHOTO_PRESETS.logo);
    expect(state.rect).toEqual({ x: -400, y: -156, width: 800, height: 312 });
});

it('keeps the existing employee initial crop coverage', () => {
    const state = initialPhotoState({ width: 600, height: 800 }, PHOTO_PRESETS.employee);
    expect(state.rect).toEqual({ x: -240, y: -320, width: 480, height: 640 });
});
