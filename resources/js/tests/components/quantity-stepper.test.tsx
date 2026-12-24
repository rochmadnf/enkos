import type { ComponentProps, ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { QuantityStepper } from '@/components/quantity-stepper';
import type { IntegerInputProps } from '@/components/integer-input';
import type { Button } from '@/components/ui/button';

function controls(props: ComponentProps<typeof QuantityStepper>) {
    return QuantityStepper(props).props.children as [
        ReactElement<ComponentProps<typeof Button>>,
        ReactElement<IntegerInputProps>,
        ReactElement<ComponentProps<typeof Button>>,
    ];
}

describe('quantity stepper', () => {
    it.each([
        ['0', '1'],
        ['24', '25'],
        ['', '1'],
    ])('increases %s by one to %s', (value, expected) => {
        const change = vi.fn();
        const [, , increase] = controls({ label: 'Jumlah isi batch 1', value, max: 1000000000, onValueChange: change });

        increase.props.onClick?.({} as never);

        expect(change).toHaveBeenCalledExactlyOnceWith(expected);
    });

    it('decreases the quantity by one without changing manual input behavior', () => {
        const change = vi.fn();
        const [decrease, input] = controls({
            label: 'Jumlah isi batch 1',
            value: '8',
            max: 1000000000,
            onValueChange: change,
        });

        decrease.props.onClick?.({} as never);
        expect(change).toHaveBeenCalledExactlyOnceWith('7');

        change.mockClear();
        input.props.onValueChange('1250');
        expect(change).toHaveBeenCalledExactlyOnceWith('1250');
    });

    it.each([
        ['0', 0],
        ['', 0],
        ['1000000000', 2],
    ] as const)('prevents stepping beyond the boundary at %s', (value, index) => {
        const change = vi.fn();
        const buttons = controls({ label: 'Jumlah isi batch 1', value, max: 1000000000, onValueChange: change });
        const button = buttons[index];

        button.props.onClick?.({} as never);

        expect(button.props.disabled).toBe(true);
        expect(change).not.toHaveBeenCalled();
    });

    it('disables both buttons and the input when the form is unavailable', () => {
        const change = vi.fn();
        const [decrease, input, increase] = controls({
            label: 'Jumlah isi batch 1',
            value: '8',
            max: 1000000000,
            disabled: true,
            onValueChange: change,
        });

        decrease.props.onClick?.({} as never);
        increase.props.onClick?.({} as never);

        expect([decrease.props.disabled, input.props.disabled, increase.props.disabled]).toEqual([true, true, true]);
        expect(change).not.toHaveBeenCalled();
    });

    it('preserves an out-of-range typed value for validation and prevents stepping it', () => {
        const change = vi.fn();
        const [decrease, input, increase] = controls({
            label: 'Jumlah isi batch 1',
            value: '1000000001',
            max: 1000000000,
            onValueChange: change,
        });

        decrease.props.onClick?.({} as never);
        increase.props.onClick?.({} as never);

        expect(input.props.value).toBe('1000000001');
        expect(decrease.props.disabled).toBe(true);
        expect(increase.props.disabled).toBe(true);
        expect(change).not.toHaveBeenCalled();
    });

    it('keeps the input label and validation error associations', () => {
        const html = renderToStaticMarkup(
            <QuantityStepper
                label="Jumlah isi batch 1"
                id="filled"
                name="filled"
                value="8"
                max={1000000000}
                onValueChange={() => {}}
                aria-invalid
                aria-describedby="filled-error"
            />,
        );

        expect(html).toContain('aria-label="Kurangi jumlah isi batch 1"');
        expect(html).toContain('aria-label="Tambah jumlah isi batch 1"');
        expect(html).toContain('id="filled"');
        expect(html).toContain('aria-describedby="filled-error"');
        expect(html).toContain('aria-invalid="true"');
    });
});
