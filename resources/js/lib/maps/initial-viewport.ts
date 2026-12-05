import type { MapViewport } from '@/components/ui/map';
import { INDONESIA_CENTER, isMapPoint, type MapPoint } from '@/lib/maps/config';

export type MapSettings = { center: MapPoint; zoom: number };

export function initialMapViewport(
    value: MapPoint | null,
    initialCenter?: MapPoint,
    initialZoom?: number,
    settings?: MapSettings,
): MapViewport {
    const center = isMapPoint(value)
        ? value
        : isMapPoint(initialCenter)
          ? initialCenter
          : (settings?.center ?? INDONESIA_CENTER);
    return {
        center: [center.longitude, center.latitude],
        zoom:
            initialZoom !== undefined && Number.isFinite(initialZoom)
                ? Math.max(0, Math.min(19, initialZoom))
                : isMapPoint(value)
                  ? 14
                  : (settings?.zoom ?? 4),
        bearing: 0,
        pitch: 0,
    };
}
