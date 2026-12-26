import { describe, expect, it } from 'vite-plus/test';
import {
    centerCrop,
    changePhotoAspect,
    initialPhotoState,
    isCropInsideImage,
    moveCropInsideImage,
    outputDimensions,
    ratioLabel,
    resizeCropInsideImage,
    transformPhotoState,
} from '@/lib/photos/editor';

const image = { width: 1600, height: 900 };
const transform = { angle: 0, zoom: 1, flipped: false };

describe('crop transformations matching the reference editor', () => {
    it.each([0, 23, 45, 90, -135])('clamps a dragged crop at angle %s without changing its size', (angle) => {
        const next = { ...transform, angle };
        const crop = moveCropInsideImage({ x: 3000, y: -3000, width: 200, height: 150 }, image, next);

        expect(crop.width).toBe(200);
        expect(crop.height).toBe(150);
        expect(isCropInsideImage(crop, image, next)).toBe(true);
    });

    it('stops a resize at the image edge while preserving the opposite corner', () => {
        const previous = { x: -200, y: -150, width: 400, height: 300 };
        const crop = resizeCropInsideImage(previous, { ...previous, width: 2400, height: 1800 }, image, transform);

        expect(crop.x).toBe(-200);
        expect(crop.y).toBe(-150);
        expect(crop.width / crop.height).toBeCloseTo(4 / 3);
        expect(isCropInsideImage(crop, image, transform)).toBe(true);
    });

    it.each(['horizontal', 'vertical'] as const)('centers a crop on the %s axis inside a rotated image', (axis) => {
        const next = { ...transform, angle: 30 };
        const crop = centerCrop({ x: 100, y: -50, width: 200, height: 100 }, image, next, axis);

        expect(axis === 'horizontal' ? crop.x + crop.width / 2 : crop.y + crop.height / 2).toBeCloseTo(0);
        expect(isCropInsideImage(crop, image, next)).toBe(true);
    });

    it('restores the preferred crop when reversing a temporary rotation', () => {
        const initial = initialPhotoState(image, { width: 1200, height: 900, locked: false });
        const rotated = transformPhotoState(initial, image, { angle: 45 });
        const restored = transformPhotoState(rotated, image, { angle: 0 });

        expect(rotated.rect.width).toBeLessThan(initial.rect.width);
        expect(restored.rect).toEqual(initial.rect);
    });

    it('changes aspect around the existing center and retains a free selection', () => {
        const initial = initialPhotoState(image, { width: 1200, height: 900, locked: false });
        const portrait = changePhotoAspect(initial, image, 3 / 4);
        const free = changePhotoAspect(portrait, image, null);

        expect(portrait.rect.width / portrait.rect.height).toBeCloseTo(3 / 4);
        expect(portrait.rect.x + portrait.rect.width / 2).toBeCloseTo(0);
        expect(isCropInsideImage(portrait.rect, image, portrait)).toBe(true);
        expect(free.aspect).toBeNull();
        expect(free.rect).toEqual(portrait.rect);
    });

    it('clamps scale to the reference range of ten to three hundred percent', () => {
        const initial = initialPhotoState(image, { width: 1200, height: 900, locked: false });

        expect(transformPhotoState(initial, image, { zoom: 0.01 }).zoom).toBe(0.1);
        expect(transformPhotoState(initial, image, { zoom: 10 }).zoom).toBe(3);
    });

    it('exports integer dimensions with an exact selected ratio and honors configured dimensions', () => {
        expect(outputDimensions({ width: 1200, height: 900, locked: false }, 16 / 10)).toEqual({
            width: 1200,
            height: 750,
        });
        expect(outputDimensions({ width: 1200, height: 900, locked: false }, 21 / 9)).toEqual({
            width: 1197,
            height: 513,
        });
        expect(outputDimensions({ width: 600, height: 800, locked: false, ratioOnly: true }, 3 / 4)).toEqual({
            width: 600,
            height: 800,
        });
        expect(ratioLabel(16 / 10)).toBe('16:10');
        expect(ratioLabel(null)).toBe('Bebas');
    });
});
