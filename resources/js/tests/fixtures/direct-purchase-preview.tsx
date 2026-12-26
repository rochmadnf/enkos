import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import { createRoot } from 'react-dom/client';
import Purchases from '@/pages/purchases/index';
import PurchaseForm from '@/pages/purchases/form';
import PurchaseShow from '@/pages/purchases/show';
import { alex, luminus } from './direct-purchases';
import '@/../css/app.css';
const params = new URLSearchParams(window.location.search);
const financial = !params.has('limited');
const source = params.has('luminus') ? luminus : alex;
const count = Number(params.get('items') ?? 1);
const cards = params.has('cards') && params.has('pertamina');
const id = (suffix: string) => `019b5e44-1234-7123-8123-123456789a${suffix}`;
const record = {
    ...source,
    ...(cards
        ? {
              departure_date: source.order_date,
              classification: { id: id('11'), name: 'Surat pembelian', code: 'SP' },
              driver: { id: id('12'), name: 'Budi' },
              truck: { id: id('13'), name: 'Truk pengangkutan' },
          }
        : {}),
    expenses: [],
    distribution: [],
    distribution_actual: [],
    supplier: params.has('pertamina') ? ('pertamina' as const) : source.supplier,
    receiver_name: params.has('legacy') ? null : source.receiver_name,
    supplier_name: params.has('long')
        ? 'Nama penjual yang sangat panjang untuk memeriksa pembungkusan teks pada layar sempit'
        : source.supplier_name,
    lines: Array.from({ length: count }, (_, i) => ({
        ...source.lines[0],
        id: `line-${i}`,
        ...(cards
            ? {
                  product: { id: id(i < 2 ? '21' : '22'), name: i < 2 ? 'Bright Gas 12 kg' : 'Bright Gas 5,5 kg' },
                  origin: { id: id('23'), name: 'Gudang utama' },
                  empty: i === 1 ? 5 : 20,
                  damaged: i === 1 ? 0 : 2,
                  added: i === 1 ? 0 : 1,
                  refill_unit_capital: params.has('legacy') ? null : '150000',
                  new_unit_capital: params.has('legacy') ? null : '500000',
                  capital: i === 1 ? '750000' : '3500000',
              }
            : {}),
    })),
};
const resources = {
    data: [
        record,
        luminus,
        { ...alex, id: '019b5e44-1234-7123-8123-123456789a04', supplier: 'pertamina' as const, supplier_name: null },
    ],
    meta: { current_page: 1, last_page: 1, per_page: 5, from: 1, to: 3, total: 3 },
};
const page = {
    component: params.has('show') ? 'purchases/show' : params.has('form') ? 'purchases/form' : 'purchases/index',
    url: window.location.pathname + window.location.search,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        flash: {},
        resources,
        filters: Object.fromEntries(
            ['keyword', 'status', 'period', 'page', 'per_page']
                .filter((key) => params.has(key))
                .map((key) => [key, params.get(key)]),
        ),
        classifications: [],
        detail: params.has('detail') ? record : null,
        record: params.has('show') ? record : { ...record, status: 'draft' as const },
        submissionId: '019b5e44-1234-7123-8123-123456789a09',
        app: { name: 'Enkos', version: 'preview' },
        auth: {
            user: { id: 'preview', name: 'Pratinjau' },
            role: 'Owner',
            can: {
                'purchases.capital.view': financial,
                'finance.view': financial,
                'finance.expenses.create': financial,
                'purchases.update': true,
                'purchases.create': true,
                'purchases.approve': true,
            },
        },
    },
} as unknown as Page;
Object.assign(window, { purchasePreviewPage: page, purchasePreviewRecords: [record, luminus] });
void createInertiaApp({
    id: 'root',
    page,
    resolve: (name) =>
        name === 'purchases/show' ? PurchaseShow : name === 'purchases/form' ? PurchaseForm : Purchases,
    setup({ el, App, props }) {
        if (el)
            createRoot(el).render(
                <main className="mx-auto max-w-5xl p-4 md:p-8">
                    <App {...props} />
                </main>,
            );
    },
});
