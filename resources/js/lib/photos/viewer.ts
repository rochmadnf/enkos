import * as v from 'valibot';
import { validate } from '@/lib/validation';
import type { Size } from './editor';

export type ViewerPan = { x: number; y: number };
export const MIN_VIEWER_ZOOM = 10;
export const MAX_VIEWER_ZOOM = 500;

const zoomSchema = v.object({
    zoom: v.pipe(
        v.string(),
        v.trim(),
        v.regex(/^\d+(?:\.\d+)?%?$/, 'Masukkan zoom antara 10% dan 500%.'),
        v.transform((value) => Number(value.replace('%', ''))),
        v.minValue(MIN_VIEWER_ZOOM, 'Zoom minimal 10%.'),
        v.maxValue(MAX_VIEWER_ZOOM, 'Zoom maksimal 500%.'),
    ),
});

export function parseViewerZoom(value: string): number | null {
    const result = validate(zoomSchema, { zoom: value });
    return result.success ? result.data.zoom : null;
}

export function stepViewerZoom(value: number, direction: 1 | -1): number {
    return Math.max(MIN_VIEWER_ZOOM, Math.min(MAX_VIEWER_ZOOM, value + direction * 50));
}

export function fitViewerImage(image: Size, available: Size): Size {
    if (
        ![image.width, image.height, available.width, available.height].every(
            (value) => Number.isFinite(value) && value > 0,
        )
    ) {
        return { width: 0, height: 0 };
    }
    const scale = Math.min(available.width / image.width, available.height / image.height);
    return { width: image.width * scale, height: image.height * scale };
}

export function clampViewerPan(pan: ViewerPan, fit: Size, viewport: Size, zoom: number): ViewerPan {
    const bound = (value: number, size: number, available: number) => {
        const maximum = Math.max(0, ((size * zoom) / 100 - available) / 2);
        return Number.isFinite(value) && Number.isFinite(maximum) && maximum > 0
            ? Math.max(-maximum, Math.min(maximum, value))
            : 0;
    };
    return { x: bound(pan.x, fit.width, viewport.width), y: bound(pan.y, fit.height, viewport.height) };
}
