import { describe, expect, it } from 'vite-plus/test';
import { CredentialIdentitySchema } from '@/schemas/credentials';
import { validate } from '@/lib/validation';

describe('credential identity validation', () => {
    it('accepts account identity without requiring user-management fields', () => {
        expect(
            validate(CredentialIdentitySchema, {
                username: ' siti_01 ',
                email: ' siti@example.test ',
                role_id: 'ignored',
            }),
        ).toEqual({
            success: true,
            data: { username: 'siti_01', email: 'siti@example.test' },
        });
    });
});
