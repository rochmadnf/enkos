import { describe, expect, it } from 'vite-plus/test';
import * as v from 'valibot';
import { ApplicationPhotoSettingsSchema } from '@/schemas/application-settings';
const values = { partner_photo_min: 0, partner_photo_max: 3, location_photo_min: 0, location_photo_max: 3 };
describe('photo settings', () => {
    it('converts input strings and accepts inclusive boundaries', () => {
        expect(
            v.parse(ApplicationPhotoSettingsSchema, {
                ...values,
                partner_photo_min: '10',
                partner_photo_max: '10',
                location_photo_max: '1',
            }),
        ).toEqual({ ...values, partner_photo_min: 10, partner_photo_max: 10, location_photo_max: 1 });
    });
    it.each([
        ['partner_photo_min', -1],
        ['partner_photo_min', 4],
        ['partner_photo_max', 0],
        ['partner_photo_max', 11],
        ['location_photo_min', 1.5],
        ['location_photo_max', ''],
        ['location_photo_max', Infinity],
        ['partner_photo_max', 'abc'],
    ])('rejects invalid %s: %s', (field, value) => {
        const result = v.safeParse(ApplicationPhotoSettingsSchema, { ...values, [field]: value });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.issues[0].path?.[0].key).toBe(field);
    });
});
