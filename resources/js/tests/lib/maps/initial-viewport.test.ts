import { describe, expect, it } from 'vite-plus/test';
import { initialMapViewport } from '@/lib/maps/initial-viewport';

const globalSettings = { center: { latitude: 10, longitude: 20 }, zoom: 6.5 };
describe('initial map viewport', () => {
    it('uses the Indonesia fallback without a provider', () => {
        expect(initialMapViewport(null)).toEqual({ center: [118, -2.5], zoom: 4, bearing: 0, pitch: 0 });
    });
    it('uses global defaults for an empty map without selecting a location', () => {
        expect(initialMapViewport(null, undefined, undefined, globalSettings)).toMatchObject({
            center: [20, 10],
            zoom: 6.5,
        });
    });
    it('uses saved zero coordinates and zoom 14 ahead of global defaults', () => {
        expect(
            initialMapViewport(
                { latitude: 0, longitude: 0 },
                { latitude: 30, longitude: 40 },
                undefined,
                globalSettings,
            ),
        ).toMatchObject({ center: [0, 0], zoom: 14 });
    });
    it('uses an explicit center and fractional zoom before global defaults', () => {
        expect(initialMapViewport(null, { latitude: 30, longitude: 40 }, 0, globalSettings)).toMatchObject({
            center: [40, 30],
            zoom: 0,
        });
    });
    it('uses explicit zoom even with a saved point', () => {
        expect(initialMapViewport({ latitude: 1, longitude: 2 }, undefined, 8.75, globalSettings).zoom).toBe(8.75);
    });
    it('falls back from invalid explicit values', () => {
        expect(initialMapViewport(null, { latitude: NaN, longitude: 0 }, Infinity, globalSettings)).toMatchObject({
            center: [20, 10],
            zoom: 6.5,
        });
    });
});
