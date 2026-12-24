import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { IntegerInput } from '@/components/integer-input';
import { QuantityField } from '@/components/quantity-field';
import { filterCurrency } from '@/lib/input-filters';

describe('integer input', () => {
    it.each([
        ['', ''],
        ['0', '0'],
        ['000', '0'],
        ['08000', '8.000'],
        ['8000', '8.000'],
        ['900719925474099312345', '900.719.925.474.099.312.345'],
    ])('displays raw %s as %s without losing digits', (value, display) => {
        const html = renderToStaticMarkup(<IntegerInput value={value} onValueChange={() => {}} />);

        expect(html).toContain(`value="${display}"`);
    });

    it.each([
        ['08000', '8000'],
        ['8.000', '8000'],
        ['abc08x000', '8000'],
        ['0.008.000', '8000'],
        ['000', '0'],
        ['', ''],
        ['900719925474099312345', '900719925474099312345'],
    ])('cleans %s to raw %s before formatting', (raw, expected) => {
        const input = IntegerInput({ value: '0', onValueChange: vi.fn() });

        expect(input.props.transformRawValue?.(raw)).toBe(expected);
    });

    it.each([
        [undefined, ''],
        ['0', '0'],
        ['08', '8'],
        ['080', '80'],
        ['0800', '800'],
        ['08000', '8000'],
    ])('emits raw %s as %s', (raw, expected) => {
        const change = vi.fn();
        const input = IntegerInput({ value: '0', onValueChange: change });

        input.props.onValueChange?.(raw);

        expect(change).toHaveBeenCalledExactlyOnceWith(expected);
    });

    it('normalizes signed rupiah without changing its prefix or precision', () => {
        const input = IntegerInput({
            value: '-08000',
            onValueChange: vi.fn(),
            prefix: 'Rp ',
            allowNegativeValue: true,
            transformRawValue: filterCurrency,
        });

        expect(input.props.transformRawValue?.('-Rp 0008.000')).toBe('-8000');
        expect(renderToStaticMarkup(input)).toContain('value="-Rp 8.000"');
    });

    it('preserves field labels, error associations and disabled state', () => {
        const html = renderToStaticMarkup(
            <QuantityField
                id="quantity"
                name="quantity"
                label="Jumlah barang"
                description="Jumlah tabung diterima."
                error="Jumlah barang wajib diisi."
                value="8000"
                onValueChange={() => {}}
                disabled
                required
            />,
        );

        expect(html).toContain('for="quantity"');
        expect(html).toContain('name="quantity"');
        expect(html).toContain('aria-describedby="quantity-help quantity-error"');
        expect(html).toContain('aria-invalid="true"');
        expect(html).toContain('disabled=""');
        expect(html).toContain('Jumlah barang wajib diisi.');
    });
});
