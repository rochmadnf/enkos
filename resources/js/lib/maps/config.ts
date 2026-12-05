import type { StyleSpecification } from 'maplibre-gl';
import * as v from 'valibot';

export type MapPoint = { latitude: number; longitude: number };
export type LocationMapMode = 'readonly' | 'edit';

export const MapPointSchema = v.object({
    latitude: v.pipe(v.number(), v.finite(), v.minValue(-90), v.maxValue(90)),
    longitude: v.pipe(v.number(), v.finite(), v.minValue(-180), v.maxValue(180)),
});

export function isMapPoint(value: unknown): value is MapPoint {
    return v.safeParse(MapPointSchema, value).success;
}

export const INDONESIA_CENTER: MapPoint = { latitude: -2.5, longitude: 118 };

export const OSM_STYLE = {
    version: 8,
    sources: {
        osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
        },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
} satisfies StyleSpecification;

export function getMapConfiguration() {
    return { provider: 'osm' as const, style: OSM_STYLE };
}
