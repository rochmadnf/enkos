import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { useForm } from '@inertiajs/react';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { UserSchema } from '@/schemas/user';

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
let result;
function Fixture() {
    result = useValibotForm(UserSchema, {});
    return null;
}
function mount(data) {
    const form = {
        data,
        processing: false,
        errors: {},
        setError: vi.fn(),
        clearErrors: vi.fn(),
        transform: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        setData: vi.fn(),
    };
    useForm.mockReturnValue(form);
    renderToStaticMarkup(<Fixture />);
    return form;
}
beforeEach(() => vi.clearAllMocks());
describe('validated requests', () => {
    it('blocks invalid requests while preserving entered values', () => {
        const data = { name: 'Draft', username: 'short', email: 'invalid', role_id: '', is_active: true };
        const form = mount(data);
        expect(result.submit('post', '/test')).toBe(false);
        expect(form.post).not.toHaveBeenCalled();
        expect(form.setData).not.toHaveBeenCalled();
        expect(form.data).toEqual(data);
        expect(form.setError.mock.calls[0][0].username).toBe('Nama pengguna minimal 6 karakter.');
    });
    it('submits normalized data and retains server error callbacks', () => {
        const form = mount({
            name: ' Draft ',
            username: 'draft_01',
            email: 'draft@example.test',
            role_id: '01900000-0000-7000-8000-000000000002',
            is_active: true,
        });
        const onError = vi.fn();
        expect(result.submit('put', '/test', { onError })).toBe(true);
        expect(form.transform.mock.calls[0][0]().name).toBe('Draft');
        expect(form.put).toHaveBeenCalledOnce();
        form.put.mock.calls[0][1].onError({ email: 'Alamat surel telah digunakan.' });
        expect(onError).toHaveBeenCalledWith({ email: 'Alamat surel telah digunakan.' });
        expect(form.setData).not.toHaveBeenCalled();
    });
    it('does not double submit while processing', () => {
        const form = mount({});
        form.processing = true;
        expect(result.submit('post', '/test')).toBe(false);
        expect(form.post).not.toHaveBeenCalled();
    });
    it('clears an edited field error', () => {
        const form = mount({ name: 'Draft' });
        form.errors.name = 'Nama wajib diisi.';
        result.bind('name').onChange({ target: { value: 'Updated' } });
        expect(form.setData).toHaveBeenCalledWith('name', 'Updated');
        expect(form.clearErrors).toHaveBeenCalledWith('name');
    });
});
