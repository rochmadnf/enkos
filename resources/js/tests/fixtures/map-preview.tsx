import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/../css/app.css';
import { LocationMap, type LocationMapHandle, type MapPoint } from '@/components/map/location-map';
import { Button } from '@/components/ui/button';
import { MapSettingsContext } from '@/components/map/map-settings-provider';
import { TooltipProvider } from '@/components/ui/tooltip';

function MapPreview() {
    const mode = new URLSearchParams(window.location.search).get('mode') === 'readonly' ? 'readonly' : 'edit';
    const initialCenter = { latitude: -0.9002243578918439, longitude: 119.86096738044694 };
    const [point, setPoint] = useState<MapPoint | null>(mode === 'readonly' ? initialCenter : null);
    const mapInput = useRef<LocationMapHandle>(null);
    const [zoom, setZoom] = useState(17);
    const [valid, setValid] = useState<boolean | null>(null);
    return (
        <TooltipProvider>
            <MapSettingsContext value={{ center: { latitude: -0.91, longitude: 119.88 }, zoom: 13 }}>
                <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-8">
                    <header className="flex flex-col gap-2">
                        <h1 className="type-display-lg">Pratinjau komponen peta</h1>
                        <p className="type-body-sm text-muted-foreground">
                            Pratinjau peta menggunakan OpenStreetMap. Titik uji tidak disimpan sebagai data aplikasi.
                        </p>
                    </header>
                    <form
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();
                            setValid(mapInput.current?.validate() ?? true);
                        }}
                        className="flex flex-col gap-4"
                    >
                        {mode === 'edit' ? (
                            <LocationMap
                                ref={mapInput}
                                mode="edit"
                                value={point}
                                onChange={setPoint}
                                onZoomChange={setZoom}
                                initialCenter={initialCenter}
                                initialZoom={17}
                            />
                        ) : (
                            <LocationMap mode="readonly" value={point} initialCenter={initialCenter} initialZoom={17} />
                        )}
                        {mode === 'edit' && (
                            <Button type="submit" variant="outline" className="self-start">
                                Periksa isian
                            </Button>
                        )}
                        <output aria-label="Validitas isian">
                            {valid === null ? '' : valid ? 'Valid' : 'Tidak valid'}
                        </output>
                    </form>
                    <output aria-label="Zoom terpilih">{zoom}</output>
                    <output
                        aria-label="Koordinat terpilih"
                        className="rounded-md bg-muted p-4 type-body-sm break-words"
                    >
                        {point ? `Lintang: ${point.latitude}; bujur: ${point.longitude}` : 'Belum ada koordinat.'}
                    </output>
                </main>
            </MapSettingsContext>
        </TooltipProvider>
    );
}

if (import.meta.env.DEV) {
    createRoot(document.getElementById('map-preview')!).render(<MapPreview />);
}
