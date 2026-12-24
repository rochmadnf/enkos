import type { ClipboardEvent, ComponentProps, ReactElement } from 'react';
import CurrencyInputPrimitive from 'react-currency-input-field';
import { describe, expect, it, vi } from 'vite-plus/test';
import { CurrencyInput } from '@/components/currency-input';

const { setPasteError } = vi.hoisted(() => ({ setPasteError: vi.fn() }));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useId: () => 'currency',
    useState: (initial: unknown) => [initial, setPasteError],
}));

function control(allowNegativeValue = false) {
    const change = vi.fn();
    const tree = CurrencyInput({ value: '1500000', onValueChange: change, allowNegativeValue });
    const input = tree.props.children[0] as ReactElement<ComponentProps<typeof CurrencyInputPrimitive>>;
    return { change, props: input.props };
}

describe('currency input value contract', () => {
    it.each(['1500000', '0', '-250000', undefined])('emits raw %s and preserves empty input', (raw) => {
        const { change, props } = control(true);

        props.onValueChange?.(raw);

        expect(change).toHaveBeenCalledWith(raw ?? '');
        expect(setPasteError).toHaveBeenLastCalledWith('');
    });

    it.each([
        ['1500000', false],
        ['1.500.000', false],
        ['Rp 1.500.000', false],
        ['Rp\u00a01.500.000', false],
        ['-Rp 1.500.000', true],
        ['-1500000', true],
        ['12abc34', false],
        ['Rp 12abc34', false],
        ['1k', false],
        ['harga 1500', false],
        ['abc', false],
    ])('accepts integer rupiah paste %s', (text, allowNegative) => {
        const { props, change } = control(allowNegative);
        const preventDefault = vi.fn();

        props.onPaste?.({
            clipboardData: { getData: () => text },
            preventDefault,
        } as unknown as ClipboardEvent<HTMLInputElement>);

        expect(preventDefault).not.toHaveBeenCalled();
        expect(change).not.toHaveBeenCalled();
        expect(setPasteError).toHaveBeenLastCalledWith('');
    });

    it.each(['1.500.000,50', '1500,5', '1500.50', '1.5', '1.50.000'])(
        'rejects ambiguous or fractional paste %s without changing the previous amount',
        (text) => {
            const { props, change } = control();
            const preventDefault = vi.fn();

            props.onPaste?.({
                clipboardData: { getData: () => text },
                preventDefault,
            } as unknown as ClipboardEvent<HTMLInputElement>);

            expect(preventDefault).toHaveBeenCalledOnce();
            expect(change).not.toHaveBeenCalled();
            expect(setPasteError).toHaveBeenLastCalledWith('Masukkan nominal rupiah bulat tanpa desimal.');
        },
    );

    it('rejects a negative paste when the field only accepts positive amounts', () => {
        const { props } = control();
        const preventDefault = vi.fn();

        props.onPaste?.({
            clipboardData: { getData: () => '-1500' },
            preventDefault,
        } as unknown as ClipboardEvent<HTMLInputElement>);

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(setPasteError).toHaveBeenLastCalledWith('Nominal tidak boleh negatif.');
    });
});
