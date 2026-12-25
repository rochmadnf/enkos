import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import type { ComponentProps } from 'react';
import OpeningStock from '@/pages/products/opening-stock';
import '@/../css/app.css';

const location = { id: '019b5e44-1234-7123-8123-123456789abd', name: 'Gudang Utama' };
const params = new URLSearchParams(window.location.search);
const state = params.get('state');
const partner = { id: '019b5e44-1234-7123-8123-123456789abe', name: 'Mitra Aman' };
const details: NonNullable<NonNullable<ComponentProps<typeof OpeningStock>['document']>['entries'][number]['details']> =
    [
        { purchase_mode: 'refill', condition: 'filled', quantity: 10, unit_capital: 20000, total_capital: 200000 },
        { purchase_mode: 'new', condition: 'filled', quantity: 5, unit_capital: 170000, total_capital: 850000 },
        ...(state === 'loans'
            ? [
                  {
                      purchase_mode: 'borrow',
                      condition: 'filled',
                      quantity: 20,
                      unit_capital: null,
                      total_capital: null,
                      partner_id: partner.id,
                      partner,
                  },
                  {
                      purchase_mode: 'lend',
                      condition: 'filled',
                      quantity: 3,
                      unit_capital: null,
                      total_capital: null,
                      partner_id: partner.id,
                      partner,
                  },
              ]
            : []),
    ];
const page: Page = {
    component: 'products/opening-stock',
    url: window.location.pathname + window.location.search,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        app: { name: 'Enkos', version: 'preview', logo_url: null },
        product: { id: '019b5e44-1234-7123-8123-123456789abc', name: 'Bright Gas 12 kg' },
        document:
            state === 'empty'
                ? null
                : {
                      opening_date: '2026-12-25',
                      approved_at: state === 'approved' || state === 'legacy-approved' ? '2026-12-25T00:00:00Z' : null,
                      entries: [
                          {
                              location_id: location.id,
                              location,
                              received_date: '2026-12-01',
                              filled: 15,
                              empty: 0,
                              damaged: 0,
                              filled_capital: 1050000,
                              empty_capital: 0,
                              damaged_capital: 0,
                              details: state?.startsWith('legacy') ? [] : details,
                          },
                      ],
                  },
    },
};
void createInertiaApp({
    id: 'root',
    page,
    resolve: () => OpeningStock,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
