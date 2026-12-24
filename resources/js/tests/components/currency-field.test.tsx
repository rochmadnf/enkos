import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { CurrencyField } from '@/components/currency-field';
import { CurrencyInput } from '@/components/currency-input';

describe('rupiah fields', () => {
    it.each([
        ['1500000', 'Rp 1.500.000'],
        ['0', 'Rp 0'],
        ['', ''],
        ['999999999999', 'Rp 999.999.999.999'],
    ])('displays raw %s as %s without changing its value', (value, formatted) => {
        const html = renderToStaticMarkup(
            <CurrencyField id="price" name="price" label="Harga" value={value} onValueChange={() => {}} />,
        );

        expect(html).toContain(`value="${formatted}"`);
        expect(html).toContain('inputMode="numeric"');
        expect(html).toContain('for="price"');
        expect(html).toContain('name="price"');
    });

    it('retains instructions, validation messages and disabled state', () => {
        const html = renderToStaticMarkup(
            <CurrencyField
                id="price"
                label="Harga"
                value=""
                onValueChange={() => {}}
                description="Harga per tabung."
                error="Harga wajib diisi."
                aria-describedby="extra-help"
                required
                disabled
            />,
        );

        expect(html).toContain('aria-describedby="extra-help price-help price-error"');
        expect(html).toContain('aria-invalid="true"');
        expect(html).toContain('id="price-error"');
        expect(html).toContain('Harga wajib diisi.');
        expect(html).toContain('disabled=""');
        expect(html).toContain('required=""');
    });

    it('displays an allowed negative opening balance with a keyboard that can enter a minus sign', () => {
        const html = renderToStaticMarkup(
            <CurrencyInput value="-1500000" allowNegativeValue onValueChange={() => {}} />,
        );

        expect(html).toContain('value="-Rp 1.500.000"');
        expect(html).toContain('inputMode="text"');
    });
});
