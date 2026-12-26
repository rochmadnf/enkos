import * as v from 'valibot';
import { UserSchema } from '@/schemas/user';

export const CredentialIdentitySchema = v.pick(UserSchema, ['username', 'email']);
