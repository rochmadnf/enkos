import { describe, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import { DatePickerInput } from '@/components/date-picker-input';
import { InputGroupInput } from '@/components/ui/input-group';
import { Calendar } from '@/components/ui/calendar';

vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: (initial: unknown) => [initial, vi.fn()],
}));
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | undefined {
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const element = node as ReactElement<Record<string, unknown> & { children?: ReactNode }>;
    if (element.type === type) return element;
    for (const child of [element.props.children].flat(Infinity)) {
        const match = find(child, type);
        if (match) return match;
    }
}
function controls(value: string, min?: string, max?: string) {
    const change = vi.fn();
    const tree = DatePickerInput({
        id: 'birth',
        name: 'birth',
        value,
        onValueChange: change,
        min,
        max,
        'aria-invalid': true,
        'aria-describedby': 'birth-error',
    });
    return { change, input: find(tree, InputGroupInput)!, calendar: find(tree, Calendar)! };
}
describe('date picker input', () => {
    it.each([
        ['29022024', '2024-02-29'],
        ['31022024', '31-02-2024'],
        ['120', '12-0'],
        ['', ''],
    ])('retains typed %s as %s', (typed, expected) => {
        const { change, input } = controls('');
        const onChange = input.props.onChange as (event: unknown) => void;
        onChange({ currentTarget: { value: typed, selectionStart: typed.length } });
        expect(change).toHaveBeenCalledWith(expected);
        expect(input.props['aria-invalid']).toBe(true);
        expect(input.props['aria-describedby']).toBe('birth-error');
    });
    it('displays ISO dates in Indonesian order and returns calendar dates without timezone conversion', () => {
        const { change, input, calendar } = controls('2024-02-29');
        expect(input.props.value).toBe('29-02-2024');
        (calendar.props.onSelect as (date: Date) => void)(new Date(2024, 1, 29));
        expect(change).toHaveBeenCalledWith('2024-02-29');
    });
    it('disables dates outside inclusive bounds while keeping typed input editable', () => {
        const { input, calendar } = controls('2024-02-29', '2024-02-01', '2024-02-29');
        const disabled = calendar.props.disabled as (date: Date) => boolean;
        expect(disabled(new Date(2024, 0, 31))).toBe(true);
        expect(disabled(new Date(2024, 1, 1))).toBe(false);
        expect(disabled(new Date(2024, 1, 29))).toBe(false);
        expect(disabled(new Date(2024, 2, 1))).toBe(true);
        expect(input.props.disabled).toBe(false);
        expect(calendar.props.captionLayout).toBe('dropdown');
    });
});
