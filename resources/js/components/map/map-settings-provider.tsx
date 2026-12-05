import { createContext, useContext } from 'react';
import type { MapSettings } from '@/lib/maps/initial-viewport';

export const MapSettingsContext = createContext<MapSettings | undefined>(undefined);

export function useMapSettings() {
    return useContext(MapSettingsContext);
}
