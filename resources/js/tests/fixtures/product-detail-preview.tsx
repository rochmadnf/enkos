import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import Products from '@/pages/products';
import type { PriceRecord } from '@/lib/product-price-history';
import '@/../css/app.css';

const productId = '019b5e44-1234-7123-8123-123456789abc';
const choices = Array.from({ length: 22 }, (_, index) => ({
    id: `019b5e44-1234-7123-8123-${String(index).padStart(12, '0')}`,
    name: `Gudang ${String(index + 1).padStart(2, '0')}`,
}));
const batches = choices.slice(0, 7).map((location, index) => ({
    id: location.id,
    code: `SA-${String(index + 1).padStart(6, '0')}`,
    received_date: '01/12/2026',
    initial: 14,
    remaining: 14,
    stock: [10, 3, 1],
    capital: String(14 * (index % 2 === 0 ? 20000 : 170000)),
    opening_detail:
        index === 2
            ? null
            : {
                  purchase_mode: index % 2 === 0 ? ('refill' as const) : ('new' as const),
                  unit_capital: index % 2 === 0 ? '20000' : '170000',
              },
    location: location.name,
    source: 'Saldo awal',
}));
const priceRecords: PriceRecord[] = [
    ['2026-05-01', 140000, 155000, 440000, 455000],
    ['2026-06-01', 145000, 150000, 440000, 455000],
    ['2026-09-01', 145000, 160000, 450000, 460000],
    ['2026-10-01', 150000, 160000, 450000, 465000],
    ['2026-11-01', 155000, 165000, 460000, 475000],
    ['2026-12-01', 155000, 160000, 460000, 475000],
    ['2026-12-25', 160000, 155000, 460000, 475000],
].map(([date, refillPangkalan, refillEcer, tabungGasPangkalan, tabungGasEcer], index) => ({
    id: index + 1,
    effectiveAt: `${date}T09:00:00+08:00`,
    updatedBy: 'Pencatat contoh',
    refillPangkalan: Number(refillPangkalan),
    refillEcer: Number(refillEcer),
    tabungGasPangkalan: Number(tabungGasPangkalan),
    tabungGasEcer: Number(tabungGasEcer),
}));
const app = {
    name: 'Enkos',
    version: 'preview',
    logo_url: null,
    login_image_url: null,
    password_image_url: null,
    map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
};
const auth = {
    user: {
        id: 1,
        name: 'Owner Contoh',
        username: 'preview',
        email: 'owner@example.test',
        is_active: true,
        must_change_password: false,
    },
    role: 'Owner',
    can: { 'products.view': true, 'products.capital.view': true, 'products.prices.view': true },
};

function previewPage(url: string): Page {
    const params = new URL(url, window.location.origin).searchParams;
    const tab = params.get('tab') ?? 'stock';
    const unapproved = ['empty', 'draft'].includes(params.get('opening') ?? '');
    const cashier = params.get('role') === 'cashier';
    const page = Number(params.get('page') ?? 1);
    const per_page = Number(params.get('per_page') ?? 5);
    const ids = [...params.entries()].filter(([key]) => key.startsWith('location_ids[')).map(([, value]) => value);
    const location_id = params.get('location_id') ?? '';
    const selectedLocations = choices.filter((item) => ids.includes(item.id));
    const selectedLocation = choices.find((item) => item.id === location_id) ?? null;
    const matching = choices
        .slice(0, 7)
        .filter((item) =>
            tab === 'stock' ? !ids.length || ids.includes(item.id) : !location_id || item.id === location_id,
        );
    const rows = unapproved
        ? []
        : tab === 'loans'
          ? matching.map((item, index) => ({
                id: item.id,
                label: `Mitra ${String(index + 1).padStart(2, '0')}`,
                stock: [10, 5, 4, 2],
                ...(!cashier ? { capital: '1500000' } : {}),
            }))
          : tab === 'batch'
            ? batches.filter((item) => !location_id || item.location === selectedLocation?.name)
            : tab === 'history'
              ? batches.map((batch, index) => ({
                    id: index,
                    title: 'Koreksi stok aktual',
                    location: choices[index].name,
                    batch: { id: batch.id, code: batch.code },
                    date: '22 Desember 2026',
                    quantity: index % 3 === 0 ? -3 : index % 3 === 1 ? 0 : 5,
                    condition: ['isi', 'kosong', 'bocor'][index % 3],
                }))
              : matching.map((item) => ({
                    id: item.id,
                    label: tab === 'transit' ? item.name.replace('Gudang', 'Truk') : item.name,
                    stock: tab === 'transit' ? [2, 1, 0] : [10, 3, 1, 3],
                }));
    const collection = {
        data: rows.slice((page - 1) * per_page, page * per_page),
        meta: {
            current_page: page,
            last_page: Math.max(1, Math.ceil(rows.length / per_page)),
            total: rows.length,
            per_page,
            from: rows.length ? (page - 1) * per_page + 1 : null,
            to: rows.length ? Math.min(page * per_page, rows.length) : null,
        },
    };
    const n = unapproved ? 0 : matching.length;
    const keyword = params.get('keyword') ?? '';
    const listProducts = Array.from({ length: 6 }, (_, index) => ({
        id: index === 0 ? productId : choices[index].id,
        name: index === 0 ? 'Bright Gas 12 kg' : `Produk ${index + 1}`,
        size: '12',
        size_locked: index === 0,
        can_delete: index !== 0,
        stock: index === 0 ? (location_id ? [40, 10, 2, 5] : [80, 15, 5, 10]) : [0, 0, 0, 0],
        loans: index === 0 ? { borrowed: location_id ? 12 : 20, lent: location_id ? 6 : 15 } : { borrowed: 0, lent: 0 },
    })).filter((product) => product.name.toLowerCase().includes(keyword.toLowerCase()));
    return {
        component: 'products/index',
        url,
        version: null,
        clearHistory: false,
        encryptHistory: false,
        rescuedProps: [],
        flash: {},
        rememberedState: {},
        props: {
            priceHistory:
                params.get('prices') === 'empty'
                    ? []
                    : params.get('prices') === 'single'
                      ? priceRecords.slice(0, 1)
                      : priceRecords,
            priceHistoryAsOf: '2026-12-25T12:00:00+08:00',
            priceHistoryTimeZone: 'Asia/Makassar',
            errors: {},
            app,
            auth: {
                ...auth,
                can: cashier
                    ? { 'products.view': true }
                    : {
                          ...auth.can,
                          'products.update': true,
                          'products.prices.update': true,
                          'products.opening-stock.manage': true,
                      },
            },
            ...(!cashier ? { openingApproved: !unapproved } : {}),
            filters: { tab, page, per_page, location_id, location_ids: ids },
            selectedLocations,
            selectedLocation,
            record: {
                id: productId,
                name: 'Bright Gas 12 kg',
                size: '12',
                size_locked: true,
                can_delete: false,
                stock: [10 * n, 3 * n, n, 3 * n],
            },
            loanSummary: { borrowed: { filled: 4 * n, empty: 2 * n }, lent: { filled: 10 * n, empty: 5 * n } },
            loanTotals: { stock: [10 * n, 5 * n, 4 * n, 2 * n], ...(!cashier ? { capital: String(1500000 * n) } : {}) },
            totals: tab === 'transit' ? [2 * n, n, 0] : [10 * n, 3 * n, n, 3 * n],
            [tab === 'stock'
                ? 'locationRows'
                : tab === 'transit'
                  ? 'transitRows'
                  : tab === 'loans'
                    ? 'loanRows'
                    : tab === 'batch'
                      ? 'batchRows'
                      : 'movements']: collection,
            ...(params.get('view') === 'list'
                ? {
                      record: undefined,
                      filters: { keyword, page, per_page, location_id },
                      resources: {
                          data: listProducts.slice((page - 1) * per_page, page * per_page),
                          meta: {
                              current_page: page,
                              last_page: Math.max(1, Math.ceil(listProducts.length / per_page)),
                              total: listProducts.length,
                              per_page,
                              from: listProducts.length ? (page - 1) * per_page + 1 : null,
                              to: listProducts.length ? Math.min(page * per_page, listProducts.length) : null,
                          },
                      },
                  }
                : {}),
        },
    } satisfies Page;
}

declare global {
    interface Window {
        productDetailPreview: {
            page: typeof previewPage;
            choices: typeof choices;
            batches: typeof batches;
        };
    }
}
window.productDetailPreview = { page: previewPage, choices, batches };
void createInertiaApp({
    id: 'root',
    page: previewPage(window.location.pathname + window.location.search),
    resolve: () => Products,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
