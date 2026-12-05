import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { PhotoField } from '@/components/photos/photo-field';
import { PHOTO_PRESETS } from '@/lib/photos/editor';

describe('photo field', () => {
    it('renders an accessible empty field without loading a browser-only cropper', () => {
        const html = renderToStaticMarkup(
            <PhotoField
                id="photo"
                label="Foto pegawai"
                value={null}
                output={PHOTO_PRESETS.employee}
                onChange={() => {}}
            />,
        );
        expect(html).toContain('Foto pegawai');
        expect(html).toContain('Pilih foto');
        expect(html).toContain('aria-label="Informasi"');
        expect(html).toContain('class="sr-only" id="photo-help"');
        expect(html).toContain('image/jpeg,image/png,image/webp');
        expect(html).toContain('placeholder.svg');
        expect(html).toContain('Belum ada foto pegawai');
        expect(html).toContain('aria-label="Tampilkan aksi foto pegawai"');
        expect(html).toContain('aria-expanded="false"');
        expect(html).toContain('aria-label="Pilih foto"');
        expect(html).not.toContain('Atur crop');
        expect(html).not.toContain('Hapus foto');
        expect(html).not.toContain('cropper-canvas');
    });
    it('offers replacement, crop, and deletion as labeled icon actions for a selected photo', () => {
        const html = renderToStaticMarkup(
            <PhotoField
                id="photo"
                label="Foto pegawai"
                value={{
                    file: new File(['photo'], 'photo.webp', { type: 'image/webp' }),
                    width: 600,
                    height: 800,
                    state: {
                        angle: 0,
                        rotation: 0,
                        zoom: 1,
                        flipped: false,
                        aspect: 3 / 4,
                        rect: { x: 0, y: 0, width: 600, height: 800 },
                    },
                }}
                output={PHOTO_PRESETS.employee}
                onChange={() => {}}
            />,
        );
        for (const label of ['Ganti foto', 'Atur crop', 'Hapus foto']) expect(html).toContain(`aria-label="${label}"`);
        expect(html).not.toContain('aria-label="Pilih foto"');
    });
    it('associates the caller validation error with the file action', () => {
        const html = renderToStaticMarkup(
            <PhotoField
                id="photo"
                label="Foto pegawai"
                value={null}
                output={PHOTO_PRESETS.employee}
                onChange={() => {}}
                error="Foto wajib diisi."
            />,
        );
        expect(html).toContain('aria-invalid="true"');
        expect(html).toContain('Foto wajib diisi.');
        expect(html).toContain('photo-error');
    });
    it('describes the caller file limit instead of the default', () => {
        const html = renderToStaticMarkup(
            <PhotoField
                label="Foto lokasi"
                value={null}
                output={PHOTO_PRESETS.location}
                onChange={() => {}}
                maxFileSize={8 * 1024 * 1024}
            />,
        );
        expect(html).toContain('Maksimal 8 MB.');
        expect(html).not.toContain('Maksimal 5 MB.');
    });
});

it('renders a persisted photo with replacement crop and delete actions', () => {
    const html = renderToStaticMarkup(
        <PhotoField
            label="Foto pegawai"
            value={null}
            currentUrl="/employees/1/photo"
            output={PHOTO_PRESETS.employee}
            onChange={() => {}}
        />,
    );
    expect(html).toContain('src="/employees/1/photo"');
    for (const label of ['Ganti foto', 'Atur crop', 'Hapus foto']) expect(html).toContain(`aria-label="${label}"`);
});
