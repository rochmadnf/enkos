import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import * as v from 'valibot';
import { useValibotForm } from '@/hooks/use-valibot-form';

const { form, events } = vi.hoisted(() => ({
    form: {
        data: { name: '' },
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
});

describe('revealing invalid form fields', () => {
    it('delegates client errors to the reveal handler and prevents the request', () => {
        const onValidationError = vi.fn(() => events.push('reveal'));
        const { submit } = useValibotForm(schema, form.data, { onValidationError });

        expect(submit('post', '/settings/application')).toBe(false);
        expect(onValidationError).toHaveBeenCalledWith({ name: 'Nama aplikasi wajib diisi.' });
        expect(events).toEqual(['reveal']);
        expect(form.post).not.toHaveBeenCalled();
    });

    it('delegates server errors to the reveal handler and preserves the submit error callback', () => {
        form.data.name = 'Enkos';
        const onError = vi.fn();
        const onValidationError = vi.fn(() => events.push('reveal'));
        const { submit } = useValibotForm(schema, form.data, { onValidationError });

        expect(submit('post', '/settings/application', { onError })).toBe(true);
        expect(onValidationError).not.toHaveBeenCalled();
        const errors = { name: 'Nama aplikasi tidak valid.' };
        form.post.mock.calls[0][1].onError(errors);

        expect(onValidationError).toHaveBeenCalledWith(errors);
        expect(events).toEqual(['reveal']);
        expect(onError).toHaveBeenCalledWith(errors);
    });

    it('keeps existing forms working without a reveal callback', () => {
        const { submit } = useValibotForm(schema, form.data);
        expect(submit('post', '/settings/application')).toBe(false);
        expect(events).toEqual(['focus']);
    });
});
