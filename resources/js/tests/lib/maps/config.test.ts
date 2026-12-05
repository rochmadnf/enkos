import { describe, expect, it } from 'vite-plus/test';
import { getMapConfiguration, isMapPoint } from '@/lib/maps/config';

describe('location map configuration', () => {
    it('uses the same OSM raster style for both modes without credentials', () => {
        const config = getMapConfiguration();
        expect(config.provider).toBe('osm');
        expect(config.style.sources.osm).toMatchObject({
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
        });
        expect(config.style.sources.osm.attribution).toContain('OpenStreetMap contributors');
        expect(config.style.layers).toContainEqual({ id: 'osm', type: 'raster', source: 'osm' });
    });

    it.each([
        [{ latitude: 0, longitude: 0 }, true],
        [{ latitude: -90, longitude: 180 }, true],
        [{ latitude: 91, longitude: 0 }, false],
        [{ latitude: 0, longitude: -181 }, false],
        [{ latitude: NaN, longitude: 0 }, false],
        [{ latitude: 0, longitude: Infinity }, false],
        [{ latitude: '0', longitude: 0 }, false],
        [null, false],
    ])('validates a geographic point %j', (point, valid) => {
        expect(isMapPoint(point)).toBe(valid);
    });
});
