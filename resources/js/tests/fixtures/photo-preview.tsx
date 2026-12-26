import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PhotoField, type PhotoFieldProps } from '@/components/photos/photo-field';
import { PHOTO_PRESETS, type PhotoResult } from '@/lib/photos/editor';
import { Card, CardContent } from '@/components/ui/card';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PhotoButtonExample } from '@/tests/fixtures/photo-button-example';
import placeholderUrl from '@public/placeholder.svg?url';
import '../../../css/app.css';

function PhotoVariant({
    currentUrl,
    confirmationEndpoint,
    ...props
}: Omit<PhotoFieldProps, 'value' | 'onChange'> & { confirmationEndpoint?: string }) {
    const [value, setValue] = useState<PhotoResult | null>(null);
    const [storedUrl, setStoredUrl] = useState(currentUrl);
    return (
        <PhotoField
            {...props}
            currentUrl={storedUrl}
            value={value}
            onChange={async (next) => {
                if (confirmationEndpoint) {
                    const response = await fetch(confirmationEndpoint, { method: 'POST' });
                    if (!response.ok) throw new Error('Foto gagal disimpan. Coba lagi.');
                }
                setValue(next);
                setStoredUrl(null);
            }}
        />
    );
}

function Preview() {
    const [employee, setEmployee] = useState<PhotoResult | null>(null);
    const [location, setLocation] = useState<PhotoResult | null>(null);
    const [general, setGeneral] = useState<PhotoResult | null>(null);
    return (
        <TooltipProvider>
            <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
                <header className="space-y-2">
                    <h1 className="type-display-lg">Pratinjau komponen foto</h1>
                    <p className="type-body-sm text-muted-foreground">
                        Tahap 0B · Foto diproses di browser. Pilih gambar untuk mencoba editor.
                    </p>
                </header>
                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardContent>
                            <PhotoField
                                label="Foto pegawai"
                                value={employee}
                                output={PHOTO_PRESETS.employee}
                                onChange={setEmployee}
                            />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent>
                            <PhotoField
                                label="Foto mitra / lokasi"
                                value={location}
                                output={PHOTO_PRESETS.location}
                                onChange={setLocation}
                            />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent>
                            <PhotoField
                                label="Foto dengan rasio umum"
                                value={general}
                                output={PHOTO_PRESETS.general}
                                onChange={setGeneral}
                            />
                        </CardContent>
                    </Card>
                </div>
                <section aria-label="Variasi PhotoField" className="grid gap-4 md:grid-cols-3">
                    <PhotoVariant
                        label="Foto konfirmasi asinkron"
                        currentUrl={placeholderUrl}
                        output={PHOTO_PRESETS.location}
                        confirmationEndpoint="/__photo_confirmation"
                    />
                    <PhotoVariant
                        label="Foto hanya lihat"
                        currentUrl={placeholderUrl}
                        output={PHOTO_PRESETS.location}
                        readOnly
                    />
                    <PhotoVariant
                        label="Foto tanpa hapus"
                        currentUrl={placeholderUrl}
                        output={PHOTO_PRESETS.location}
                        allowRemove={false}
                    />
                    <PhotoVariant
                        label="Foto bulat"
                        currentUrl={placeholderUrl}
                        output={{ width: 500, height: 500, locked: true, shape: 'circle' }}
                    />
                    <div className="w-32">
                        <PhotoVariant label="Foto sempit" currentUrl={placeholderUrl} output={PHOTO_PRESETS.location} />
                    </div>
                    <PhotoVariant label="Foto batas kecil" output={PHOTO_PRESETS.employee} maxFileSize={200} />
                    <PhotoVariant
                        label="Foto gagal dimuat"
                        currentUrl="/foto-tidak-tersedia.webp"
                        output={PHOTO_PRESETS.location}
                    />
                    <PhotoVariant
                        label="Foto dinonaktifkan"
                        currentUrl={placeholderUrl}
                        output={PHOTO_PRESETS.location}
                        disabled
                    />
                </section>
                <PhotoButtonExample />
            </main>
        </TooltipProvider>
    );
}
createRoot(document.getElementById('root')!).render(<Preview />);
