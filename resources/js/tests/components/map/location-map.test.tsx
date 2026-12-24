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

    it('renders coordinate inputs and paste action without credentials', () => {
        const html = renderToStaticMarkup(<LocationMap mode="edit" value={null} onChange={() => {}} />);
        expect(html).toContain('Memuat peta');
        expect(html).not.toContain('Kunci peta');
        expect(html).not.toContain('Pilih titik</');
        expect(html).toContain('aria-label="Hapus titik"');
        expect(html).toContain('Tempel dari Google Maps');
        expect(html).toContain('Lintang');
        expect(html).toContain('Bujur');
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
    it('retains coordinate fields while the map tab is inactive', () => {
        const html = renderToStaticMarkup(
            <LocationMap mode="edit" active={false} value={{ latitude: -1, longitude: 120 }} onChange={() => {}} />,
        );
        expect(html).toContain('value="-1"');
        expect(html).toContain('value="120"');
        expect(html).not.toContain('Memuat peta');
    });

    it('keeps valid coordinates outside map coverage available for saving', () => {
        const html = renderToStaticMarkup(
            <LocationMap mode="edit" value={{ latitude: 89, longitude: 120 }} onChange={() => {}} />,
        );
        expect(html).toContain('value="89"');
        expect(html).toContain('Nilai koordinat tetap dapat disimpan.');
        expect(html).not.toContain('Titik lokasi tidak valid.');
    });
});
