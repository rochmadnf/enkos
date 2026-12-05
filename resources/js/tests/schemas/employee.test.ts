import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { createEmployeeSchema, EmployeeFilterSchema, normalizeIndonesianPhone } from '@/schemas/employee';

const options = {
    religions: [{ id: 1, label: 'Islam' }],
    relationships: [
        { id: 1, label: 'Suami' },
        { id: 17, label: 'Lainnya' },
    ],
};
const data = {
    name: 'Ani',
    gender: 'female',
    religion: '1',
    birth_date: '1995-01-01',
    email: '',
    phone: '0812-3456-7890',
    address: 'Alamat',
    emergency_name: 'Budi',
    emergency_relationship: '1',
    emergency_relationship_other: '',
    emergency_phone: '6281234567891',
    emergency_address: 'Alamat',
    job_position_id: '019b5e44-1234-7123-8123-123456789abc',
    employment_type: 'permanent',
    is_active: true,
    start_date: '2020-01-01',
    has_left: false,
    end_date: '',
    account_mode: 'existing',
    user_id: '019b5e44-1234-7123-8123-123456789abc',
    account_username: '',
    account_email: '',
    account_role_id: '',
    account_is_active: true,
    copy_account_email: false,
    confirm_deactivation: false,
    confirm_account_change: false,
    photo: null,
    photo_removed: false,
    _method: 'post',
};
describe('employee form', () => {
    it('accepts UUID position filters and rejects numeric record identifiers', () => {
        const filters = { status: '', employment_type: '', job_position_id: data.job_position_id };
        expect(validate(EmployeeFilterSchema, filters).success).toBe(true);
        expect(validate(EmployeeFilterSchema, { ...filters, job_position_id: '' }).success).toBe(true);
        for (const job_position_id of ['1', 1, 'invalid']) {
            expect(validate(EmployeeFilterSchema, { ...filters, job_position_id }).success).toBe(false);
        }
    });
    it('reports personal validation errors in the displayed field order for focus', () => {
        const result = validate(createEmployeeSchema(options), {
            ...data,
            birth_date: '31-02-2024',
            gender: '',
            religion: '',
            phone: '',
            email: 'invalid',
        });
        expect(result.success).toBe(false);
        if (!result.success)
            expect(Object.keys(result.errors).slice(0, 5)).toEqual([
                'birth_date',
                'gender',
                'religion',
                'phone',
                'email',
            ]);
    });
    it.each(['0812-3456-7890', '+62 (812) 3456 7890', '6281234567890'])('normalizes %s', (value) =>
        expect(normalizeIndonesianPhone(value)).toBe('+6281234567890'),
    );
    it('validates a complete employee and normalizes the phone', () => {
        const result = validate(createEmployeeSchema(options), data);
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.phone).toBe('+6281234567890');
    });
    it.each([
        ['job_position_id', '1'],
        ['user_id', '1'],
        ['account_role_id', '1'],
        ['phone', '081234567'],
        ['phone', '08123abc456789'],
        ['religion', '99'],
        ['emergency_relationship', '99'],
        ['birth_date', '2099-01-01'],
    ])('rejects invalid %s', (key, value) => {
        const result = validate(createEmployeeSchema(options), { ...data, [key]: value });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[key]).toBeTruthy();
    });
    it('requires end date and a description for other relationships', () => {
        const result = validate(createEmployeeSchema(options), {
            ...data,
            has_left: true,
            emergency_relationship: '17',
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.errors.end_date).toBeTruthy();
            expect(result.errors.emergency_relationship_other).toBeTruthy();
        }
    });
    it('validates account creation only in new-account mode', () => {
        expect(validate(createEmployeeSchema(options), { ...data, account_mode: 'new' }).success).toBe(false);
        expect(
            validate(createEmployeeSchema(options), {
                ...data,
                account_mode: 'new',
                user_id: '',
                account_username: 'ani_baru',
                account_email: 'ani@example.test',
                account_role_id: '019b5e44-1234-7123-8123-123456789abc',
            }).success,
        ).toBe(true);
    });
});
