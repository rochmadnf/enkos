import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { LocationMap } from '@/components/map/location-map';

describe('location map server rendering', () => {
    it('renders an accessible loading placeholder without accessing WebGL or the browser', () => {
        const html = renderToStaticMarkup(<LocationMap mode="readonly" value={null} />);
        expect(html).toContain('Memuat peta');
        expect(html).toContain('Titik lokasi belum dipilih.');
        expect(html).not.toContain('Pilih titik</');
        expect(html).not.toContain('Hapus titik</');
    });

    it('renders edit mode without credentials or custom selection actions', () => {
        const html = renderToStaticMarkup(<LocationMap mode="edit" value={null} onChange={() => {}} />);
        expect(html).toContain('Memuat peta');
        expect(html).not.toContain('Kunci peta');
        expect(html).not.toContain('Pilih titik</');
        expect(html).not.toContain('Hapus titik</');
        expect(html).not.toContain('Geser peta, lalu pilih');
    });

    it('reports invalid incoming points instead of initializing a map', () => {
        const html = renderToStaticMarkup(<LocationMap mode="readonly" value={{ latitude: 100, longitude: 0 }} />);
        expect(html).toContain('Titik lokasi tidak valid.');
    });

    it('accepts zero coordinates and associates a caller validation error with the map', () => {
        const html = renderToStaticMarkup(
            <LocationMap mode="readonly" value={{ latitude: 0, longitude: 0 }} error="Pilih titik lokasi." />,
        );
        expect(html).not.toContain('Titik lokasi tidak valid.');
        expect(html).toContain('aria-describedby=');
        expect(html).toContain('Pilih titik lokasi.');
    });
});
