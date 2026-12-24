import type { ChangeEvent, ClipboardEvent } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { Input } from '@/components/ui/input';
import { filterDigits } from '@/lib/input-filters';

describe('filtered inputs', () => {
    it('passes cleaned values to both target and currentTarget before the form handler runs', () => {
        const control = { value: '12abc34', selectionStart: 5, selectionEnd: 5, setSelectionRange: vi.fn() };
        const received: string[] = [];
        const input = Input({
            filterValue: filterDigits,
            onChange: (event) => received.push(event.target.value, event.currentTarget.value),
        });

        input.props.onChange({ target: control, currentTarget: control } as unknown as ChangeEvent<HTMLInputElement>);

        expect(received).toEqual(['1234', '1234']);
        expect(control.setSelectionRange).toHaveBeenCalledWith(2, 2);
    });

    it.each(['', '0', '0012'])('preserves editable numeric value %s', (value) => {
        const control = { value, selectionStart: value.length, selectionEnd: value.length };
        const onChange = vi.fn();
        const input = Input({ filterValue: filterDigits, onChange });
        const event = { target: control, currentTarget: control } as unknown as ChangeEvent<HTMLInputElement>;

        input.props.onChange(event);

        expect(control.value).toBe(value);
        expect(onChange).toHaveBeenCalledWith(event);
    });

    it('leaves unrestricted text inputs and their handlers unchanged', () => {
        const control = { value: 'Produk abc 12' };
        const onChange = vi.fn();
        const input = Input({ onChange });
        const event = { target: control, currentTarget: control } as unknown as ChangeEvent<HTMLInputElement>;

        input.props.onChange(event);

        expect(control.value).toBe('Produk abc 12');
        expect(onChange).toHaveBeenCalledWith(event);
    });

    it.each([{ readOnly: true }, { disabled: true }])('does not rewrite paste for unavailable inputs %s', (props) => {
        const clipboardData = { getData: vi.fn() };
        const input = Input({ filterValue: filterDigits, ...props });

        input.props.onPaste({ clipboardData } as unknown as ClipboardEvent<HTMLInputElement>);

        expect(clipboardData.getData).not.toHaveBeenCalled();
    });

    it('honors a caller that already prevented the paste', () => {
        const clipboardData = { getData: vi.fn() };
        const input = Input({ filterValue: filterDigits, onPaste: (event) => event.preventDefault() });
        const event = {
            clipboardData,
            defaultPrevented: false,
            preventDefault() {
                this.defaultPrevented = true;
            },
        };

        input.props.onPaste(event as unknown as ClipboardEvent<HTMLInputElement>);

        expect(clipboardData.getData).not.toHaveBeenCalled();
    });

    it.each([
        [5, 5, '1234567890', 5],
        [3, 6, '12397890', 4],
    ])('keeps text outside the selection when cleaning a paste at %s–%s', (start, end, expected, caret) => {
        const control = {
            value: '1234567890',
            selectionStart: start,
            selectionEnd: end,
            setSelectionRange: vi.fn(),
            dispatchEvent: vi.fn(),
            ownerDocument: { defaultView: { HTMLInputElement: { prototype: {} }, Event } },
        };
        Object.defineProperty(control.ownerDocument.defaultView.HTMLInputElement.prototype, 'value', {
            set(value: string) {
                control.value = value;
            },
        });
        const input = Input({ filterValue: filterDigits, maxLength: 10 });
        const preventDefault = vi.fn();

        input.props.onPaste({
            currentTarget: control,
            clipboardData: { getData: () => 'abc9def' },
            preventDefault,
        } as unknown as ClipboardEvent<HTMLInputElement>);

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(control.value).toBe(expected);
        expect(control.setSelectionRange).toHaveBeenCalledWith(caret, caret);
        expect(control.dispatchEvent.mock.calls[0][0].type).toBe('input');
    });
});
