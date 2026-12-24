import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import * as v from 'valibot';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { ProductPriceSchema } from '@/schemas/product';

const { form, events } = vi.hoisted(() => ({
    form: {
        data: { name: '' } as Record<string, string>,
        errors: {} as Record<string, string>,
        setData: vi.fn(),
        processing: false,
        setError: vi.fn(),
        clearErrors: vi.fn(),
        transform: vi.fn(),
        post: vi.fn(),
    },
    events: [] as string[],
}));

vi.mock('@inertiajs/react', () => ({ useForm: () => form }));
vi.mock('@/lib/validation', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/validation')>()),
    focusFirstError: () => events.push('focus'),
}));

const schema = v.object({ name: v.pipe(v.string(), v.nonEmpty('Nama aplikasi wajib diisi.')) });

beforeEach(() => {
    vi.clearAllMocks();
    events.length = 0;
    form.data = { name: '' };
    form.errors = {};
});

describe('binding raw input values', () => {
    it('updates only the raw value and clears that field error', () => {
        form.data = { refill_base: '100000' };
        form.errors = { refill_base: 'Harga wajib diisi.', refill_retail: 'Harga wajib diisi.' };
        const { bindValue } = useValibotForm(ProductPriceSchema, {
            refill_base: '100000',
            refill_retail: '',
            full_base: '',
            full_retail: '',
        });
        const binding = bindValue('refill_base');

        binding.onValueChange('1500000');

        expect(binding).toMatchObject({
            id: 'refill_base',
            name: 'refill_base',
            value: '100000',
            'aria-invalid': true,
        });
        expect(form.setData).toHaveBeenCalledWith('refill_base', '1500000');
        expect(form.clearErrors).toHaveBeenCalledWith('refill_base');
    });

    it('keeps formatted text out of the validated submission and retains empty values for required validation', () => {
        const prices = {
            refill_base: '1500000',
            refill_retail: '1600000',
            full_base: '2000000',
            full_retail: '2100000',
        };
        form.data = prices;
        const { submit, bindValue } = useValibotForm(ProductPriceSchema, prices);

        expect(submit('post', '/products/prices')).toBe(true);
        expect(form.transform.mock.calls[0][0]()).toEqual(prices);
        bindValue('refill_base').onValueChange('');
        expect(form.setData).toHaveBeenCalledWith('refill_base', '');

        form.data = { ...prices, refill_base: '' };
        form.post.mockClear();
        expect(submit('post', '/products/prices')).toBe(false);
        expect(form.post).not.toHaveBeenCalled();
        expect(form.data.refill_base).toBe('');
    });
});

describe('revealing invalid form fields', () => {
    it('delegates client errors to the reveal handler and prevents the request', () => {
        const onValidationError = vi.fn(() => events.push('reveal'));
        const { submit } = useValibotForm(schema, { name: form.data.name }, { onValidationError });

        expect(submit('post', '/settings/application')).toBe(false);
        expect(onValidationError).toHaveBeenCalledWith({ name: 'Nama aplikasi wajib diisi.' });
        expect(events).toEqual(['reveal']);
        expect(form.post).not.toHaveBeenCalled();
    });

    it('delegates server errors to the reveal handler and preserves the submit error callback', () => {
        form.data.name = 'Enkos';
        const onError = vi.fn();
        const onValidationError = vi.fn(() => events.push('reveal'));
        const { submit } = useValibotForm(schema, { name: form.data.name }, { onValidationError });

        expect(submit('post', '/settings/application', { onError })).toBe(true);
        expect(onValidationError).not.toHaveBeenCalled();
        const errors = { name: 'Nama aplikasi tidak valid.' };
        form.post.mock.calls[0][1].onError(errors);

        expect(onValidationError).toHaveBeenCalledWith(errors);
        expect(events).toEqual(['reveal']);
        expect(onError).toHaveBeenCalledWith(errors);
    });

    it('keeps existing forms working without a reveal callback', () => {
        const { submit } = useValibotForm(schema, { name: form.data.name });
        expect(submit('post', '/settings/application')).toBe(false);
        expect(events).toEqual(['focus']);
    });
});
