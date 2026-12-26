import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import type { ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import Form from '@/pages/partner-payments/form';
import Show from '@/pages/partner-payments/show';
import '@/../css/app.css';
const id = '12345678-1234-4234-8234-123456789012';
const detail = new URLSearchParams(window.location.search).has('show');
const page = {
    component: detail ? 'partner-payments/show' : 'partner-payments/form',
    url: window.location.pathname,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        submissionId: id,
        app: { name: 'Enkos', version: 'preview' },
        auth: { user: { id, name: 'Pratinjau' }, can: {} },
        record: {
            id,
            number: 'PM-000026',
            partner: 'Toko Sinar Jaya',
            author: 'Admin Keuangan',
            paid_date: '2026-12-26',
            created_at: '2026-12-26T12:00:00Z',
            status: 'Disahkan',
            voided_at: null,
            total: 1000000,
            entries: [{ account: 'BCA Operasional', method: 'transfer', amount: 1000000 }],
            allocations: [
                { id, number: 'PG-000124', channel: 'delivery', amount: 600000, before: 1200000, after: 600000 },
                {
                    id: '12345678-1234-4234-8234-123456789013',
                    number: 'PG-000131',
                    channel: 'delivery',
                    amount: 400000,
                    before: 800000,
                    after: 400000,
                },
            ],
            can_view_sales: true,
            can_correct: true,
        },
    },
} as unknown as Page;
void createInertiaApp({
    id: 'root',
    page,
    resolve: (name) =>
        name.endsWith('/show')
            ? (props: ComponentProps<typeof Show>) => <Show {...props} />
            : (props: ComponentProps<typeof Form>) => <Form {...props} />,
    setup({ el, App, props }) {
        if (el)
            createRoot(el).render(
                <main className="mx-auto max-w-5xl p-4 md:p-8">
                    <App {...props} />
                </main>,
            );
    },
});
