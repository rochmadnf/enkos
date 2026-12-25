import { QuantityField } from '@/components/quantity-field';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import { CurrencyField } from '@/components/currency-field';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field';
import Products from '@/pages/products';
import OpeningStock from '@/pages/products/opening-stock';
import FinanceForm from '@/pages/finance/form';
import PurchaseForm from '@/pages/purchases/form';
import { ReportEditor } from '@/pages/deliveries/report-editor';
import type { OfflineDeliveryTask } from '@/lib/delivery-offline';
import ApplicationSettings from '@/pages/settings/application';
import { filterDecimal, filterSignedDecimal, filterPhone, filterPercentage } from '@/lib/input-filters';
import { Payments, type PaymentInput } from '@/pages/counter-sales/components';
import '@/../css/app.css';

const id = '019b5e44-1234-7123-8123-123456789abc';
const product = {
    id,
    name: 'Produk contoh',
    size: '12',
    stock: [0, 0, 0, 0] as [number, number, number, number],
    size_locked: false,
    can_delete: false,
    prices: { refill_base: '1500000', refill_retail: '1650000', full_base: '2000000', full_retail: '2100000' },
};
const view = new URLSearchParams(window.location.search).get('view');
const task: OfflineDeliveryTask = {
    id,
    revision: 1,
    number: 'Kirim contoh',
    driver: 'Supir contoh',
    truck: 'Truk contoh',
    stops: [
        {
            id,
            name: 'Tujuan contoh',
            address: 'Alamat contoh',
            lines: [{ id, product: 'Produk contoh', kind: 'refill', quantity: 8000 }],
        },
    ],
};

function InputExample() {
    const [amount, setAmount] = useState('1500000');
    const [balance, setBalance] = useState('-250000');
    const [quantity, setQuantity] = useState('0');
    const [size, setSize] = useState('5,5');
    const [latitude, setLatitude] = useState('-2.5');
    const [phone, setPhone] = useState('081234567890');
    const [zoom, setZoom] = useState('125%');
    const [disabled, setDisabled] = useState(false);
    const [error, setError] = useState('');
    const [payments, setPayments] = useState<PaymentInput[]>([
        { account_id: id, account_label: 'Kas contoh', method: 'cash' as const, amount: '125000' },
    ]);
    return (
        <section className="flex flex-col gap-4">
            <h1 className="type-display-sm">Pratinjau input nominal</h1>
            <div className="grid gap-4 sm:grid-cols-2">
                <CurrencyField
                    id="amount"
                    name="amount"
                    label="Harga"
                    value={amount}
                    onValueChange={setAmount}
                    disabled={disabled}
                    error={error}
                    description="Harga per tabung."
                    required
                />
                <CurrencyField
                    id="balance"
                    label="Saldo awal"
                    value={balance}
                    onValueChange={setBalance}
                    allowNegativeValue
                />
                <QuantityField id="quantity" label="Jumlah tabung" value={quantity} onValueChange={setQuantity} />
                <FormField
                    id="size"
                    label="Ukuran tabung"
                    value={size}
                    inputMode="decimal"
                    maxLength={10}
                    filterValue={filterDecimal}
                    onChange={(event) => setSize(event.target.value)}
                />
                <FormField
                    id="latitude"
                    label="Lintang"
                    value={latitude}
                    inputMode="decimal"
                    filterValue={filterSignedDecimal}
                    onChange={(event) => setLatitude(event.target.value)}
                />
                <FormField
                    id="phone"
                    label="Nomor telepon"
                    value={phone}
                    type="tel"
                    filterValue={filterPhone}
                    onChange={(event) => setPhone(event.target.value)}
                />
                <FormField
                    id="zoom"
                    label="Persentase zoom"
                    value={zoom}
                    inputMode="decimal"
                    filterValue={filterPercentage}
                    onChange={(event) => setZoom(event.target.value)}
                />
            </div>
            <div className="flex flex-wrap gap-4">
                <Button onClick={() => setAmount('2750000')}>Isi nilai otomatis</Button>
                <Button
                    onClick={() => {
                        setAmount('');
                        setError('Harga wajib diisi.');
                    }}
                >
                    Tampilkan validasi
                </Button>
                <Button onClick={() => setDisabled(!disabled)}>Ubah status pemrosesan</Button>
            </div>
            <output id="raw" className="type-body-sm break-all">
                {JSON.stringify({ amount, balance, payments, quantity, size, latitude, phone, zoom })}
            </output>
            <Payments value={payments} onChange={setPayments} prefix="payments" errors={{}} disabled={disabled} />
        </section>
    );
}

function Preview() {
    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 md:p-5">
            {view === 'product' ? (
                <Products record={product} filters={{}} selectedLocation={null} />
            ) : view === 'opening' ? (
                <OpeningStock
                    product={product}
                    document={{
                        opening_date: '2026-12-24',
                        approved_at: null,
                        entries: [
                            {
                                location_id: id,
                                location: { id, name: 'Gudang contoh' },
                                received_date: '2026-12-23',
                                filled: 10,
                                empty: 0,
                                damaged: 0,
                                filled_capital: 1500000,
                                empty_capital: 0,
                                damaged_capital: 0,
                            },
                        ],
                    }}
                />
            ) : view === 'finance' ? (
                <FinanceForm submissionId={id} record={null} audit={[]} openings={[]} openingVersions={{}} />
            ) : view === 'purchase' ? (
                <PurchaseForm submissionId={id} record={null} />
            ) : view === 'report' ? (
                <ReportEditor
                    task={task}
                    stop={task.stops[0]}
                    onClose={() => {}}
                    onSave={(input) => {
                        const output = document.getElementById('payload');
                        if (output) output.textContent = JSON.stringify(input);
                        return Promise.resolve();
                    }}
                />
            ) : view === 'settings' ? (
                <ApplicationSettings
                    settings={{
                        name: 'Contoh',
                        logo_url: null,
                        login_image_url: null,
                        password_image_url: null,
                        map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
                    }}
                />
            ) : (
                <InputExample />
            )}
            <output id="payload" className="type-body-sm break-all" aria-label="Payload pengujian" />
        </main>
    );
}

router.on('before', (event) => {
    const output = document.getElementById('payload');
    if (output) output.textContent = JSON.stringify(event.detail.visit.data);
    if (!new URLSearchParams(window.location.search).has('requests')) return false;
});

void createInertiaApp({
    id: 'root',
    page: {
        component: 'tests/currency',
        url: window.location.pathname + window.location.search,
        version: null,
        clearHistory: false,
        encryptHistory: false,
        rescuedProps: [],
        flash: {},
        rememberedState: {},
        props: {
            errors: {},
            app: {
                name: 'Enkos',
                version: 'test',
                logo_url: null,
                login_image_url: null,
                password_image_url: null,
                map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
            },
            auth: {
                user: {
                    id: 1,
                    name: 'Owner contoh',
                    username: 'preview',
                    email: 'owner@example.test',
                    is_active: true,
                    must_change_password: false,
                },
                role: 'Owner',
                can: Object.fromEntries(
                    [
                        'products.view',
                        'products.update',
                        'products.prices.view',
                        'products.prices.update',
                        'products.opening-stock.manage',
                        'products.capital.view',
                        'purchases.capital.view',
                        'purchases.approve',
                        'finance.openings.manage',
                        'finance.expenses.create',
                        'finance.transfers.create',
                        'settings.update',
                    ].map((permission) => [permission, true]),
                ),
            },
        },
    } satisfies Page,
    resolve: () => Preview,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
