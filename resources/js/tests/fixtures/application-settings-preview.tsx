import { defaultUploadPolicy } from '@/lib/upload-policy';
import { createInertiaApp, setLayoutProps } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import { createRoot } from 'react-dom/client';
import ApplicationSettings from '@/pages/settings/application';
import AppLayout from '@/pages/layouts/app-layout';
import AuthLayout from '@/pages/layouts/auth-layout';
import placeholderUrl from '@public/placeholder.svg?url';
import '@/../css/app.css';

const params = new URLSearchParams(window.location.search);
const logoUrl = params.get('logo');
const map = { center: { latitude: -0.9083555, longitude: 119.8862063 }, zoom: 17 };
const page = {
    component: 'settings/application',
    url: window.location.pathname + window.location.search,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        upload_policies: Object.fromEntries(
            Object.entries({
                general: 'Batas umum',
                partner: 'Foto Mitra',
                location: 'Foto Lokasi',
                employee: 'Foto Pegawai dan Profil',
                logo: 'Logo aplikasi',
                login_image: 'Gambar halaman masuk',
                password_image: 'Gambar halaman ganti kata sandi',
                finance: 'Bukti Keuangan',
            }).map(([key, label]) => [
                key,
                { ...defaultUploadPolicy(key), label, transport_mb: 512, photo_min: 0, photo_max: 3 },
            ]),
        ),
        settings: {
            name: 'Aplikasi Pratinjau',
            initial_password: '',
            logo_url: logoUrl,
            login_image_url: params.get('login_image') ?? (params.has('auth') ? placeholderUrl : null),
            password_image_url: params.get('password_image'),
            map,
        },
        app: {
            name: 'Aplikasi Pratinjau',
            version: 'preview',
            logo_url: logoUrl,
            login_image_url: params.get('login_image') ?? (params.has('auth') ? placeholderUrl : null),
            password_image_url: params.get('password_image'),
            map,
        },
        auth: {
            user: {
                id: 1,
                name: 'Pratinjau',
                username: 'preview',
                email: 'preview@example.test',
                is_active: true,
                must_change_password: false,
            },
            role: 'Admin',
            can: { 'settings.view': true, 'settings.update': !params.has('reader') },
        },
    },
} satisfies Page;

function AuthenticationPreviewLayout(props: Parameters<typeof AuthLayout>[0]) {
    return <AuthLayout {...props} illustration="login" />;
}

function AuthenticationPreview() {
    setLayoutProps({ title: 'Masuk', description: 'Masuk ke aplikasi untuk melanjutkan.', illustration: 'login' });
    return <p className="type-body-sm">Pratinjau formulir masuk.</p>;
}

void createInertiaApp({
    id: 'root',
    page,
    resolve: () =>
        params.has('auth')
            ? AuthenticationPreview
            : (props: Parameters<typeof ApplicationSettings>[0]) => <ApplicationSettings {...props} />,
    layout: () => (params.has('auth') ? AuthenticationPreviewLayout : AppLayout),
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
