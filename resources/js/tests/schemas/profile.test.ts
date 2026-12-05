import { describe, expect, it } from 'vite-plus/test';
import * as v from 'valibot';
import { createProfileSchema } from '@/schemas/profile';

const options = {
    religions: [{ id: 1, label: 'Islam' }],
    relationships: [
        { id: 1, label: 'Orang tua' },
        { id: 17, label: 'Lainnya' },
    ],
};
const schema = createProfileSchema(options);
const personalData = {
    name: 'Siti Aminah',
    birth_date: '1995-05-12',
    gender: 'female',
    religion: '1',
    phone: '081234567890',
    email: 'siti@example.test',
    address: 'Jalan Merdeka',
    emergency_name: 'Ahmad',
    emergency_relationship: '1',
    emergency_relationship_other: '',
    emergency_phone: '081298765432',
    emergency_address: 'Jalan Damai',
    photo: null,
    photo_removed: false,
    sync_account_email: false,
    _method: 'patch',
};
describe('profile validation', () => {
    it('normalizes personal data and excludes employment and account fields from the payload', () => {
        const result = v.parse(schema, {
            ...personalData,
            job_position_id: 'changed',
            user_id: 'other',
            account_email: 'other@example.test',
        });
        expect(result.phone).toBe('+6281234567890');
        expect(result).not.toHaveProperty('job_position_id');
        expect(result).not.toHaveProperty('user_id');
        expect(result).not.toHaveProperty('account_email');
    });
    it('rejects a birth date later than the saved employment start date', () => {
        const profileSchema = createProfileSchema(options, '1990-01-01');
        const result = v.safeParse(profileSchema, personalData);
        expect(result.success).toBe(false);
        if (!result.success) expect(v.flatten(result.issues).nested).toHaveProperty('birth_date');
    });
    it('allows an empty employee email', () => {
        expect(v.safeParse(schema, { ...personalData, email: '' }).success).toBe(true);
    });
    it('requires the description for another emergency relationship', () => {
        const result = v.safeParse(schema, { ...personalData, emergency_relationship: '17' });
        expect(result.success).toBe(false);
        if (!result.success) expect(v.flatten(result.issues).nested).toHaveProperty('emergency_relationship_other');
    });
    it('clears obsolete other relationship text', () => {
        expect(
            v.parse(schema, { ...personalData, emergency_relationship_other: 'Tetangga' }).emergency_relationship_other,
        ).toBe('');
    });
    it('rejects future birth dates and invalid email or phone', () => {
        for (const invalid of [{ birth_date: '2999-01-01' }, { email: 'invalid' }, { phone: '123' }]) {
            expect(v.safeParse(schema, { ...personalData, ...invalid }).success).toBe(false);
        }
    });
});
