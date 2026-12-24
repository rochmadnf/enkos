import { describe, expect, it } from 'vite-plus/test';
import { coordinateInput, CoordinatePasteSchema, parseCoordinateInput } from '@/lib/maps/coordinates';
import { validate } from '@/lib/validation';

describe('manual map coordinates', () => {
    it('keeps an optional empty pair empty and rejects an empty required pair', () => {
        expect(parseCoordinateInput({ latitude: '', longitude: ' ' })).toEqual({ success: true, point: null });
        expect(parseCoordinateInput({ latitude: '', longitude: '' }, true).success).toBe(false);
        expect(coordinateInput(null)).toEqual({ latitude: '', longitude: '' });
    });
    it('accepts zero, boundary values, and decimal precision', () => {
        expect(parseCoordinateInput({ latitude: '0', longitude: '0' })).toEqual({
            success: true,
            point: { latitude: 0, longitude: 0 },
        });
        expect(parseCoordinateInput({ latitude: '-90', longitude: '180' }).success).toBe(true);
        expect(parseCoordinateInput({ latitude: '-0.9002243578918439', longitude: '119.86096738044694' })).toEqual({
            success: true,
            point: { latitude: -0.9002243578918439, longitude: 119.86096738044694 },
        });
    });
    it.each([
        ['-', '119'],
        ['1', ''],
        ['', '119'],
        ['91', '0'],
        ['0', '-181'],
        ['Infinity', '0'],
        ['0x10', '0'],
        ['NaN', '0'],
    ])('rejects incomplete or invalid drafts (%s, %s)', (latitude, longitude) => {
        const result = parseCoordinateInput({ latitude, longitude });
        expect(result.success).toBe(false);
        if (!result.success) expect(Object.values(result.errors).join(' ')).toMatch(/Lintang|Bujur/);
    });
});
describe('pasted Google Maps coordinates', () => {
    it.each(['(-0.904854, 119.854120)', '-0.904854, 119.854120', ' ( -0.904854 , 119.854120 ) '])(
        'accepts the supported pair %s',
        (coordinates) => {
            expect(validate(CoordinatePasteSchema, { coordinates })).toEqual({
                success: true,
                data: { coordinates: { latitude: '-0.904854', longitude: '119.854120' } },
            });
        },
    );
    it.each(['https://maps.google.com/?q=0,0', '(0, 0', '0, 0)', '91, 0', '0, 181', '', '0, 0, 0'])(
        'rejects malformed pairs and URLs: %s',
        (coordinates) => {
            const result = validate(CoordinatePasteSchema, { coordinates });
            expect(result.success).toBe(false);
            if (!result.success) expect(result.errors.coordinates).toBeTruthy();
        },
    );
});
