import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { defaultUploadPolicy } from '@/lib/upload-policy';
import { createUploadPolicySchema } from '@/schemas/upload-policy';

const policy = { ...defaultUploadPolicy('partner'), transport_mb: 20 };
const values = {
    follow_general: false,
    image_mb: '5',
    document_mb: '10',
    extensions: ['webp'],
    dimension_mode: 'custom',
    width: '1200',
    height: '900',
    photo_min: '0',
    photo_max: '3',
};
const schema = createUploadPolicySchema(policy);

describe('upload policy settings validation', () => {
    it('accepts number input strings and inclusive photo boundaries', () => {
        expect(validate(schema, { ...values, photo_min: '10', photo_max: '10' }).success).toBe(true);
    });
    it.each([
        [{ image_mb: '' }, 'image_mb'],
        [{ image_mb: '1.5' }, 'image_mb'],
        [{ image_mb: '21' }, 'image_mb'],
        [{ extensions: [] }, 'extensions'],
        [{ extensions: ['svg'] }, 'extensions.0'],
        [{ extensions: ['png', 'png'] }, 'extensions'],
        [{ dimension_mode: '2:7' }, 'dimension_mode'],
        [{ width: '' }, 'width'],
        [{ height: '-1' }, 'height'],
        [{ width: '6000', height: '6000' }, 'height'],
        [{ photo_min: '4' }, 'photo_min'],
        [{ photo_max: '11' }, 'photo_max'],
    ])('rejects invalid settings %j on %s', (changes, field) => {
        const result = validate(schema, { ...values, ...changes });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors[field]).toBeTruthy();
    });
    it('ignores inherited sizes and custom dimensions that are no longer active', () => {
        expect(
            validate(schema, {
                ...values,
                follow_general: true,
                image_mb: '',
                dimension_mode: '1:1',
                width: '',
                height: '',
            }).success,
        ).toBe(true);
    });
    it('requires general sizes and prevents general from inheriting itself', () => {
        const general = createUploadPolicySchema({ ...defaultUploadPolicy('general'), transport_mb: 20 });
        expect(validate(general, { ...values, extensions: [], document_mb: '21' }).success).toBe(false);
        expect(validate(general, { ...values, extensions: [], follow_general: true }).success).toBe(false);
        expect(validate(general, { ...values, extensions: [] }).success).toBe(true);
    });
    it('permits PDF-only policies without requiring image dimensions', () => {
        expect(
            validate(createUploadPolicySchema(defaultUploadPolicy('finance')), {
                ...values,
                extensions: ['pdf'],
                width: '',
                height: '',
            }).success,
        ).toBe(true);
    });
});
