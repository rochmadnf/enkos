import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PhotoField } from '@/components/photos/photo-field';
import { PHOTO_PRESETS, type PhotoResult } from '@/lib/photos/editor';
import { Card, CardContent } from '@/components/ui/card';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PhotoButtonExample } from '@/tests/fixtures/photo-button-example';
import '../../../css/app.css';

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
                <PhotoButtonExample />
            </main>
        </TooltipProvider>
    );
}
createRoot(document.getElementById('root')!).render(<Preview />);
