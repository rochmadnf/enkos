import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/../css/app.css';
import { LocationMap, type MapPoint } from '@/components/map/location-map';
import { TooltipProvider } from '@/components/ui/tooltip';

function MapPreview() {
    const mode = new URLSearchParams(window.location.search).get('mode') === 'readonly' ? 'readonly' : 'edit';
    const initialCenter = { latitude: -0.9002243578918439, longitude: 119.86096738044694 };
    const [point, setPoint] = useState<MapPoint | null>(null);
    return (
        <TooltipProvider>
            <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-8">
                <header className="flex flex-col gap-2">
                    <h1 className="type-display-lg">Pratinjau komponen peta</h1>
                    <p className="type-body-sm text-muted-foreground">
                        Pratinjau Tahap 0 menggunakan OSM Standard. Titik uji tidak disimpan sebagai data aplikasi.
                    </p>
                </header>
                {mode === 'edit' ? (
                    <LocationMap
                        mode="edit"
                        value={point}
                        onChange={setPoint}
                        initialCenter={initialCenter}
                        initialZoom={17}
                    />
                ) : (
                    <LocationMap mode="readonly" value={point} initialCenter={initialCenter} initialZoom={17} />
                )}
                <output aria-label="Koordinat terpilih" className="rounded-md bg-muted p-4 type-body-sm break-words">
                    {point ? `Lintang: ${point.latitude}; bujur: ${point.longitude}` : 'Belum ada koordinat.'}
                </output>
            </main>
        </TooltipProvider>
    );
}

if (import.meta.env.DEV) {
    createRoot(document.getElementById('map-preview')!).render(<MapPreview />);
}
