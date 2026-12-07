import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { PhotoGallery } from '@/components/photos/photo-gallery';
import { PHOTO_PRESETS } from '@/lib/photos/editor';

describe('photo gallery', () => {
    it('renders an empty carousel with an accessible multiple file picker and no navigation', () => {
        const html = renderToStaticMarkup(
            <PhotoGallery
                label="Foto Mitra"
                value={{ photos: [], primaryKey: null, removedIds: [] }}
                output={PHOTO_PRESETS.partner}
                limits={{ min: 0, max: 3 }}
                onChange={() => {}}
            />,
        );
        expect(html).toContain('placeholder.svg');
        expect(html).toContain('multiple');
        expect(html).toContain('Tambah foto');
        expect(html).not.toContain('Foto berikutnya');
    });
    it('renders overlay navigation, the primary choice and a full gallery without accepting additions', () => {
        const html = renderToStaticMarkup(
            <PhotoGallery
                label="Foto Lokasi"
                value={{
                    photos: [
                        { key: 'a', storedId: '1', url: '/a.webp' },
                        { key: 'b', storedId: '2', url: '/b.webp' },
                    ],
                    primaryKey: 'a',
                    removedIds: [],
                }}
                output={PHOTO_PRESETS.location}
                limits={{ min: 0, max: 2 }}
                onChange={() => {}}
            />,
        );
        expect(html).toContain('aria-roledescription="carousel"');
        expect(html).toContain('Foto berikutnya');
        expect(html).toContain('Foto sebelumnya');
        expect(html).toContain('Foto utama');
        expect(html).toContain('Jadikan foto utama');
        expect(html).toContain('Batas foto tercapai');
        expect(html).toContain('inert');
    });
});

it('uses image thumbnails as accessible navigation while keeping primary selection separate', () => {
    const html = renderToStaticMarkup(
        <PhotoGallery
            label="Foto Lokasi"
            value={{
                photos: [
                    { key: 'a', storedId: '1', url: '/a.webp' },
                    { key: 'b', storedId: '2', url: '/b.webp' },
                ],
                primaryKey: 'b',
                removedIds: [],
            }}
            output={PHOTO_PRESETS.location}
            limits={{ min: 0, max: 3 }}
            onChange={() => {}}
        />,
    );
    expect(html).toContain('alt="Thumbnail foto 1"');
    expect(html).toContain('alt="Thumbnail foto 2"');
    expect(html).toContain('aria-label="Tampilkan foto 1"');
    expect(html).toContain('aria-label="Tampilkan foto 2"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Jadikan foto utama');
    expect(html).not.toContain('size-1.5 rounded-full bg-muted-foreground');
});
