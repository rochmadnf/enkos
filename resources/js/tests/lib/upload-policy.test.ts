import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import * as v from 'valibot';
import {
    createUploadFileSchema,
    defaultUploadPolicy,
    dimensionsMatch,
    policyAccept,
    policyOutput,
    validateUploadDimensions,
} from '@/lib/upload-policy';
import { PHOTO_PRESETS } from '@/lib/photos/editor';
import { createPartnerSchema } from '@/schemas/partner';

afterEach(() => vi.unstubAllGlobals());

describe('upload policy consumers', () => {
    it('uses the selected format and exact output size in the photo editor', () => {
        const policy = {
            ...defaultUploadPolicy('partner'),
            extensions: ['jpg', 'png'],
            image_mb: 2,
            width: 400,
            height: 300,
        };
        expect(policyAccept(policy)).toBe('.jpg,.png');
        expect(policyOutput(policy, PHOTO_PRESETS.partner)).toMatchObject({
            mime: 'image/png',
            extension: 'png',
            maxBytes: 2097152,
            width: 400,
            height: 300,
            locked: true,
        });
        expect(policyOutput({ ...policy, extensions: ['jpg'] }, PHOTO_PRESETS.partner)).toMatchObject({
            mime: 'image/jpeg',
            extension: 'jpg',
        });
    });
    it('distinguishes free dimensions from an exact resolution and a ratio', () => {
        const policy = { ...defaultUploadPolicy('partner'), dimension_mode: '16:9' };
        expect(dimensionsMatch(policy, 160, 90)).toBe(true);
        expect(dimensionsMatch(policy, 320, 180)).toBe(true);
        expect(dimensionsMatch(policy, 320, 181)).toBe(false);
        expect(dimensionsMatch({ ...policy, dimension_mode: 'free' }, 400, 400)).toBe(true);
        expect(dimensionsMatch({ ...policy, dimension_mode: 'free' }, 6000, 6000)).toBe(false);
        expect(dimensionsMatch(defaultUploadPolicy('employee'), 600, 800)).toBe(true);
        expect(policyOutput(policy, PHOTO_PRESETS.partner)).toMatchObject({ locked: true, ratioOnly: true });
        expect(policyOutput({ ...policy, dimension_mode: 'free' }, PHOTO_PRESETS.partner).locked).toBe(false);
    });
    it('validates the selected file formats and image/document size limits separately', () => {
        const policy = { ...defaultUploadPolicy('finance'), image_mb: 1, document_mb: 2 };
        const schema = createUploadFileSchema(policy);
        expect(v.safeParse(schema, new File(['pdf'], 'bukti.pdf', { type: 'application/pdf' })).success).toBe(true);
        expect(
            v.safeParse(schema, new File([new Uint8Array(1048577)], 'bukti.png', { type: 'image/png' })).success,
        ).toBe(false);
        expect(
            v.safeParse(schema, new File([new Uint8Array(1048577)], 'bukti.pdf', { type: 'application/pdf' })).success,
        ).toBe(true);
        expect(v.safeParse(schema, new File(['x'], 'bukti.webp', { type: 'image/webp' })).success).toBe(false);
        expect(v.safeParse(schema, new File(['x'], 'bukti.svg', { type: 'image/png' })).success).toBe(false);
    });
    it('checks newly edited gallery photos while retaining previously stored photos', () => {
        const policy = { ...defaultUploadPolicy('partner'), extensions: ['png'], width: 400, height: 400 };
        const schema = createPartnerSchema({ min: 0, max: 3 }, Infinity, policy).pipe[0].entries.photos;
        const gallery = {
            photos: [{ key: 'stored', storedId: 'old', url: '/old.webp' }],
            removedIds: [],
            primaryKey: 'stored',
        };
        expect(v.safeParse(schema, gallery).success).toBe(true);
        const result = { width: 400, height: 400, file: new File(['x'], 'new.png', { type: 'image/png' }) };
        expect(v.safeParse(schema, { ...gallery, photos: [{ key: 'new', result }] }).success).toBe(true);
        expect(
            v.safeParse(schema, { ...gallery, photos: [{ key: 'new', result: { ...result, width: 401 } }] }).success,
        ).toBe(false);
    });
    it('decodes finance images and closes the bitmap after checking dimensions', async () => {
        const close = vi.fn();
        vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 400, height: 300, close }));
        const policy = { ...defaultUploadPolicy('finance'), dimension_mode: 'custom', width: 400, height: 300 };
        const file = new File(['x'], 'bukti.png', { type: 'image/png' });
        expect(await validateUploadDimensions(file, policy)).toBeNull();
        expect(await validateUploadDimensions(file, { ...policy, width: 401 })).toContain(
            'Dimensi gambar tidak sesuai',
        );
        expect(close).toHaveBeenCalledTimes(2);
    });
    it('reports unreadable images and skips image decoding for PDFs', async () => {
        const decode = vi.fn().mockRejectedValue(new Error('invalid image'));
        vi.stubGlobal('createImageBitmap', decode);
        expect(
            await validateUploadDimensions(
                new File(['x'], 'bukti.png', { type: 'image/png' }),
                defaultUploadPolicy('finance'),
            ),
        ).toContain('tidak dapat dibaca');
        expect(
            await validateUploadDimensions(
                new File(['x'], 'bukti.pdf', { type: 'application/pdf' }),
                defaultUploadPolicy('finance'),
            ),
        ).toBeNull();
        expect(decode).toHaveBeenCalledTimes(1);
    });
});
