import { describe, expect, it } from 'vite-plus/test';
import * as v from 'valibot';
import { createPartnerSchema, PartnerFilterSchema } from '@/schemas/partner';

const payload = () => ({
    name: 'Mitra Palu',
    contact_name: 'Budi',
    phone: '0812 3456-7890',
    address: 'Jalan Mawar',
    is_active: true,
    latitude: null as number | null,
    longitude: null as number | null,
    photos: { photos: [], primaryKey: null, removedIds: [] },
    _method: 'post' as const,
});
const schema = createPartnerSchema({ min: 0, max: 3 });
describe('partner validation', () => {
    it('normalizes an Indonesian phone and trims names', () => {
        const result = v.parse(schema, { ...payload(), name: '  Mitra Palu  ' });
        expect(result.phone).toBe('+6281234567890');
        expect(result.name).toBe('Mitra Palu');
    });
    it.each([
        { name: 'A' },
        { name: 'a'.repeat(121) },
        { contact_name: 'B' },
        { contact_name: 'b'.repeat(121) },
        { phone: '+12025551234' },
        { address: '' },
        { address: 'a'.repeat(2001) },
        { latitude: 0 },
        { longitude: 0 },
        { latitude: 91, longitude: 0 },
        { latitude: NaN, longitude: 0 },
    ])('rejects invalid data %j', (changes) => {
        expect(v.safeParse(schema, { ...payload(), ...changes }).success).toBe(false);
    });
    it('accepts boundary values and inactive partners', () => {
        expect(
            v.safeParse(schema, {
                ...payload(),
                name: 'AB',
                contact_name: 'c'.repeat(120),
                latitude: -90,
                longitude: 180,
                is_active: false,
            }).success,
        ).toBe(true);
    });
    it('enforces the configured gallery count and processed photo output', () => {
        expect(v.safeParse(createPartnerSchema({ min: 1, max: 3 }), payload()).success).toBe(false);
        const photo = {
            key: 'one',
            result: { file: new File(['x'], 'x.jpg', { type: 'image/jpeg' }), width: 1200, height: 900 },
        };
        expect(
            v.safeParse(schema, { ...payload(), photos: { photos: [photo], primaryKey: 'one', removedIds: [] } })
                .success,
        ).toBe(false);
        const valid = {
            ...photo,
            result: { ...photo.result, file: new File(['x'], 'x.webp', { type: 'image/webp' }) },
        };
        const data = { ...payload(), photos: { photos: [valid], primaryKey: 'one', removedIds: [] } };
        expect(v.safeParse(schema, data).success).toBe(true);
        expect(v.safeParse(createPartnerSchema({ min: 0, max: 3 }, 0), data).success).toBe(false);
    });
    it('only accepts the agreed status filters', () => {
        for (const status of ['', 'active', 'inactive'])
            expect(v.safeParse(PartnerFilterSchema, { status }).success).toBe(true);
        expect(v.safeParse(PartnerFilterSchema, { status: 'deleted' }).success).toBe(false);
    });
});
