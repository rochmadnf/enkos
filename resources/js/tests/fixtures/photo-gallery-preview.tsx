import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as v from 'valibot';
import { PhotoGallery } from '@/components/photos/photo-gallery';
import { PHOTO_PRESETS } from '@/lib/photos/editor';
import { createGalleryCountSchema, galleryChanges, type GalleryValue } from '@/lib/photos/gallery';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import '@/../css/app.css';

function Preview() {
    const [value, setValue] = useState<GalleryValue>({ photos: [], primaryKey: null, removedIds: [] });
    const [max, setMax] = useState(3);
    const [min, setMin] = useState(0);
    const [disabled, setDisabled] = useState(false);
    const [error, setError] = useState('');
    return (
        <TooltipProvider>
            <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-8">
                <h1 className="type-display-lg">Pratinjau carousel foto</h1>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="type-caption">
                        Minimal
                        <Input
                            aria-label="Minimal"
                            type="number"
                            min={0}
                            max={max}
                            value={min}
                            onChange={(event) => setMin(Number(event.target.value))}
                        />
                    </label>
                    <label className="type-caption">
                        Maksimal
                        <Input
                            aria-label="Maksimal"
                            type="number"
                            min={1}
                            max={10}
                            value={max}
                            onChange={(event) => setMax(Number(event.target.value))}
                        />
                    </label>
                </div>
                <PhotoGallery
                    id="gallery"
                    label="Foto Lokasi"
                    value={value}
                    output={PHOTO_PRESETS.location}
                    limits={{ min, max }}
                    disabled={disabled}
                    error={error}
                    onChange={(next) => {
                        setValue(next);
                        setError('');
                    }}
                />
                <div className="flex flex-wrap gap-3">
                    <Button
                        type="button"
                        onClick={() => {
                            const result = v.safeParse(createGalleryCountSchema({ min, max }), value.photos.length);
                            setError(result.success ? '' : result.issues[0].message);
                        }}
                    >
                        Validasi jumlah foto
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setDisabled(!disabled)}>
                        Ubah status disabled
                    </Button>
                </div>
                <pre aria-label="Kontrak galeri" className="overflow-x-auto type-caption-sm">
                    {JSON.stringify(
                        galleryChanges(value),
                        (key, item) => (key === 'file' ? { name: item.name, type: item.type, size: item.size } : item),
                        2,
                    )}
                </pre>
            </main>
        </TooltipProvider>
    );
}
createRoot(document.getElementById('root')!).render(<Preview />);
