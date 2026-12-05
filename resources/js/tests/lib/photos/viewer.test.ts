import { describe, expect, it } from 'vite-plus/test';
import { fitViewerImage, clampViewerPan, parseViewerZoom, stepViewerZoom } from '@/lib/photos/viewer';

describe('fullscreen photo viewer', () => {
    it('fits both portrait and landscape images without changing their aspect ratio', () => {
        expect(fitViewerImage({ width: 1600, height: 900 }, { width: 800, height: 600 })).toEqual({
            width: 800,
            height: 450,
        });
        expect(fitViewerImage({ width: 600, height: 800 }, { width: 800, height: 600 })).toEqual({
            width: 450,
            height: 600,
        });
    });
    it('waits for usable image and viewport dimensions', () => {
        expect(fitViewerImage({ width: 0, height: 900 }, { width: 800, height: 600 })).toEqual({ width: 0, height: 0 });
        expect(fitViewerImage({ width: 900, height: 900 }, { width: NaN, height: 600 })).toEqual({
            width: 0,
            height: 0,
        });
    });
    it('bounds dragging to the enlarged image and recenters axes that fit', () => {
        const fit = { width: 800, height: 450 };
        const viewport = { width: 800, height: 600 };
        expect(clampViewerPan({ x: 1000, y: -1000 }, fit, viewport, 200)).toEqual({ x: 400, y: -150 });
        expect(clampViewerPan({ x: 50, y: 50 }, fit, viewport, 100)).toEqual({ x: 0, y: 0 });
        expect(clampViewerPan({ x: NaN, y: Infinity }, fit, viewport, 200)).toEqual({ x: 0, y: 0 });
    });
    it('reclamps pan after viewport or zoom changes', () => {
        expect(
            clampViewerPan({ x: 400, y: -150 }, { width: 400, height: 225 }, { width: 400, height: 600 }, 150),
        ).toEqual({ x: 100, y: 0 });
    });
    it.each([
        ['10', 10],
        ['500%', 500],
        [' 125.5% ', 125.5],
    ])('accepts zoom %s', (text, value) => {
        expect(parseViewerZoom(text)).toBe(value);
    });
    it.each(['', '9', '501%', '-10', 'Infinity', 'NaN', '100abc', '50%%', '1e2'])('rejects zoom %s', (text) => {
        expect(parseViewerZoom(text)).toBeNull();
    });
    it('steps by 50 points without exceeding either limit', () => {
        expect(stepViewerZoom(100, 1)).toBe(150);
        expect(stepViewerZoom(100, -1)).toBe(50);
        expect(stepViewerZoom(50, -1)).toBe(10);
        expect(stepViewerZoom(475, 1)).toBe(500);
    });
});
