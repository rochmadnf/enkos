import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import type { ComponentProps } from 'react';
import Products from '@/pages/products';
import Purchases from '@/pages/purchases';
import Deliveries from '@/pages/deliveries';
import Finance from '@/pages/finance';
import { TooltipProvider } from '@/components/ui/tooltip';
import '@/../css/app.css';

const params = new URLSearchParams(location.search);
const table = params.get('table') ?? 'products';
const empty = params.has('empty');
const can = !params.has('restricted');
const product = {
    id: '019b5e44-1234-7123-8123-123456789abc',
    name: 'Bright Gas 12 kg',
    size: '12',
    stock: [10, 3, 1, 2] as [number, number, number, number],
    size_locked: true,
    can_delete: false,
};
const meta = {
    current_page: empty ? 1 : 2,
    last_page: empty ? 1 : 2,
    per_page: 5,
    total: empty ? 0 : 7,
    from: empty ? null : 6,
    to: empty ? null : 7,
};
const products = {
    resources: {
        data: empty
            ? []
            : [product, { ...product, id: '019b5e44-1234-7123-8123-123456789abd', name: 'Bright Gas 5,5 kg' }],
        meta,
    },
    filters: { page: 2, per_page: 5 },
    selectedLocation: null,
};
const purchase: ComponentProps<typeof Purchases>['resources']['data'][number] = {
    id: product.id,
    order_date: '2026-12-25',
    departure_date: '2026-12-25',
    classification: { id: 'class', name: 'Kelas', code: 'A' },
    driver: { id: 'driver', name: 'Andi' },
    truck: { id: 'truck', name: 'Truk DA 1234' },
    number: 'PO-001',
    status: 'received',
    note: null,
    receipt_date: '2026-12-25',
    receipt_note: null,
    has_discrepancy: true,
    received_at: null,
    resolved_at: null,
    closed_at: null,
    resolution: null,
    lines: [],
    entries: [],
};
const purchases = {
    resources: { data: empty ? [] : [purchase], meta },
    filters: {},
    classifications: empty
        ? []
        : Array.from({ length: 12 }, (_, index) => ({
              id: `019b5e44-1234-7123-8123-${String(index + 1).padStart(12, '0')}`,
              code: String(index + 1).padStart(3, '0'),
              name: `Klasifikasi ${index + 1}`,
              can_delete: index !== 1,
          })),
};
const deliveries = {
    resources: {
        data: empty
            ? []
            : [
                  {
                      id: product.id,
                      driver: 'Andi',
                      truck: 'Truk DA 1234',
                      date: '25/12/2026',
                      stops: 'Mitra Banjarmasin',
                      status: 'Disiapkan',
                  },
              ],
        meta,
    },
    filters: {},
};
const finance: ComponentProps<typeof Finance> = {
    filters: { start_date: '2026-12-01', end_date: '2026-12-25' },
    resources: {
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 5, total: 0, from: null, to: null },
        links: { first: null, last: null, next: null, prev: null },
    },
    report: {
        accounts: [],
        expenses: [],
        flows: [],
        combined: null,
        incoming: '0',
        outgoing: '0',
        receivables: empty
            ? []
            : Array.from({ length: 17 }, (_, index) => ({
                  id: `sale-${index}`,
                  partner: `Mitra ${index + 1}`,
                  due_date: null,
                  outstanding: '100000',
              })),
        obligations: empty
            ? []
            : Array.from({ length: 17 }, (_, index) => ({
                  id: `debt-${index}`,
                  kind: 'supplier',
                  reference: `UT-${index + 1}`,
                  party: 'Supplier',
                  date: '2026-12-25',
                  due_date: null,
                  amount: '200000',
                  principal: '200000',
                  paid: '100000',
                  outstanding: '100000',
                  status: 'Belum lunas',
              })),
    },
};
const common = {
    errors: {},
    app: {
        name: 'Enkos',
        version: 'preview',
        logo_url: null,
        login_image_url: null,
        password_image_url: null,
        map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
    },
    auth: {
        user: {
            id: 1,
            name: 'Owner Contoh',
            username: 'preview',
            email: 'owner@example.test',
            is_active: true,
            must_change_password: false,
        },
        role: 'Owner',
        can: {
            'products.view': true,
            'purchases.create': can,
            'purchases.classifications.manage': can,
            'deliveries.create': can,
            'sales.view': can,
        },
    },
};
const page: Page = {
    component: table,
    url: location.pathname + location.search,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        ...common,
        ...(table === 'finance'
            ? finance
            : table === 'purchases'
              ? purchases
              : table === 'deliveries'
                ? deliveries
                : products),
    },
};
void createInertiaApp({
    id: 'root',
    page,
    resolve: () =>
        function Preview() {
            if (table === 'finance') return <Finance {...finance} />;
            if (table === 'purchases') return <Purchases {...purchases} />;
            if (table === 'deliveries') return <Deliveries {...deliveries} />;
            return <Products {...products} />;
        },
    setup({ el, App, props }) {
        if (el)
            createRoot(el).render(
                <TooltipProvider>
                    <App {...props} />
                </TooltipProvider>,
            );
    },
});
