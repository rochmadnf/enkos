import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { UploadPolicyForms } from '@/pages/settings/upload-policy-form';
import { defaultUploadPolicy } from '@/lib/upload-policy';

const state = vi.hoisted(() => ({ processing: false, errors: {} as Record<string, string> }));
vi.mock('@inertiajs/react', () => ({
    useForm: (data: Record<string, unknown>) => ({ data, errors: state.errors, processing: state.processing }),
}));

beforeEach(() => {
    state.processing = false;
    state.errors = {};
});
const policies = Object.fromEntries(
    Object.entries({
        general: 'Batas umum',
        partner: 'Foto Mitra',
        location: 'Foto Lokasi',
        employee: 'Foto Pegawai dan Profil',
        logo: 'Logo aplikasi',
        login_image: 'Gambar halaman masuk',
        password_image: 'Gambar halaman ganti kata sandi',
        finance: 'Bukti Keuangan',
    }).map(([key, label]) => [key, { ...defaultUploadPolicy(key), label, photo_min: 0, photo_max: 3 }]),
);

describe('upload policy settings forms', () => {
    it('renders selected extensions as removable chips in a labelled multiple combobox', () => {
        const html = renderToStaticMarkup(
            <UploadPolicyForms
                policies={{ ...policies, partner: { ...policies.partner, extensions: ['png', 'webp'] } }}
                canUpdate
            />,
        );
        const partner = html.slice(
            html.indexOf('aria-label="Batas unggah Foto Mitra"'),
            html.indexOf('aria-label="Batas unggah Foto Lokasi"'),
        );

        expect(partner).toContain('for="upload-partner-extensions"');
        expect(partner.match(/<input[^>]*id="upload-partner-extensions"[^>]*>/)?.[0]).toContain('role="combobox"');
        expect(partner).toContain('aria-label="Hapus PNG"');
        expect(partner).toContain('aria-label="Hapus WEBP"');
        expect(partner).toContain('aria-label="Buka pilihan ekstensi yang diizinkan"');
        expect(partner).not.toContain('id="upload-partner-extension-png"');
    });

    it.each(['reader', 'saving'])('disables extension search and chip removal while %s', (mode) => {
        state.processing = mode === 'saving';
        const html = renderToStaticMarkup(<UploadPolicyForms policies={policies} canUpdate={mode !== 'reader'} />);
        const partner = html.slice(
            html.indexOf('aria-label="Batas unggah Foto Mitra"'),
            html.indexOf('aria-label="Batas unggah Foto Lokasi"'),
        );

        expect(partner.match(/<input[^>]*id="upload-partner-extensions"[^>]*>/)?.[0]).toContain('disabled=""');
        expect(partner.match(/<button[^>]*aria-label="Hapus WEBP"[^>]*>/)?.[0]).toContain('disabled=""');
    });

    it('links extension errors to the searchable input', () => {
        state.errors = { extensions: 'Pilih minimal satu ekstensi yang diizinkan.' };
        const html = renderToStaticMarkup(<UploadPolicyForms policies={policies} canUpdate />);
        const partner = html.slice(
            html.indexOf('aria-label="Batas unggah Foto Mitra"'),
            html.indexOf('aria-label="Batas unggah Foto Lokasi"'),
        );
        const input = partner.match(/<input[^>]*id="upload-partner-extensions"[^>]*>/)?.[0];

        expect(input).toContain('aria-invalid="true"');
        expect(input).toContain('aria-describedby="upload-partner-extensions-error"');
        expect(partner).toContain('id="upload-partner-extensions-error"');
        expect(partner).toContain('Pilih minimal satu ekstensi yang diizinkan.');
    });

    it('renders independent labelled forms and groups branding inside application settings', () => {
        const html = renderToStaticMarkup(<UploadPolicyForms policies={policies} canUpdate />);
        expect(html.match(/<form /g)).toHaveLength(8);
        expect(html.match(/type="submit"/g)).toHaveLength(8);
        expect(html).toContain('Pengaturan Aplikasi');
        expect(html).toContain('aria-label="Simpan Foto Mitra"');
        expect(html).toContain('id="upload-partner-photo_min"');
        expect(html).toContain('id="upload-location-photo_max"');
        expect(html).not.toContain('id="upload-employee-photo_min"');
    });
    it('disables all policy inputs and omits save buttons for readers', () => {
        const html = renderToStaticMarkup(<UploadPolicyForms policies={policies} canUpdate={false} />);
        expect(html).not.toContain('type="submit"');
        expect(html).toMatch(/<input[^>]*id="upload-partner-image_mb"[^>]*disabled=""/);
    });
    it('shows inherited sizes and disables the inherited size field', () => {
        const html = renderToStaticMarkup(
            <UploadPolicyForms
                policies={{
                    ...policies,
                    partner: { ...policies.partner, follow_general: true, image_mb: 9 },
                    general: { ...policies.general, image_mb: 2 },
                }}
                canUpdate
            />,
        );
        expect(html).toMatch(/<input[^>]*id="upload-partner-image_mb"[^>]*disabled=""[^>]*value="2"/);
    });
});
