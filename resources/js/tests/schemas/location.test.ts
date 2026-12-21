import { describe, it, expect } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { createLocationSchema, ReverseGeocodeSchema } from '@/schemas/location';
import { EmployeeFilterSchema } from '@/schemas/employee';
const id = '019b5e44-1234-7123-8123-123456789abc';
const data = {
    name: 'Gudang',
    type: 'warehouse',
    manager_id: id,
    address: 'Palu',
    latitude: null,
    longitude: null,
    photos: { photos: [], primaryKey: null, removedIds: [] },
    _method: 'post',
};
describe('location form', () => {
    it('accepts no point and rejects partial or out of range points', () => {
        expect(validate(createLocationSchema({ min: 0, max: 3 }), data).success).toBe(true);
        expect(validate(createLocationSchema({ min: 0, max: 3 }), { ...data, latitude: 1 }).success).toBe(false);
        expect(validate(ReverseGeocodeSchema, { latitude: 91, longitude: 0 }).success).toBe(false);
        expect(validate(ReverseGeocodeSchema, { latitude: 0, longitude: 0 }).success).toBe(true);
    });
    it('checks required fields and current photo limits before submission', () => {
        expect(validate(createLocationSchema({ min: 1, max: 3 }), data).success).toBe(false);
        expect(
            validate(createLocationSchema({ min: 0, max: 3 }), { ...data, name: ' ', manager_id: 'bad' }).success,
        ).toBe(false);
    });
    it('supports unassigned placement filters and rejects arbitrary identifiers', () => {
        expect(
            validate(EmployeeFilterSchema, {
                status: '',
                job_position_id: '',
                employment_type: '',
                location_id: 'unassigned',
            }).success,
        ).toBe(true);
        expect(
            validate(EmployeeFilterSchema, { status: '', job_position_id: '', employment_type: '', location_id: 'bad' })
                .success,
        ).toBe(false);
    });
});
it('rejects a gallery payload above the server upload budget without clearing its photos', () => {
    const file = new File([new Uint8Array(1024)], 'photo.webp', { type: 'image/webp' });
    const photo = {
        key: 'one',
        result: {
            file,
            width: 1200,
            height: 900,
            state: {
                angle: 0,
                zoom: 1,
                flipped: false,
                rotation: 0,
                aspect: 4 / 3,
                rect: { x: 0, y: 0, width: 1200, height: 900 },
            },
        },
    };
    const input = { ...data, photos: { photos: [photo], primaryKey: 'one', removedIds: [] } };
    expect(validate(createLocationSchema({ min: 0, max: 3 }, 512), input).success).toBe(false);
    expect(input.photos.photos).toHaveLength(1);
});
