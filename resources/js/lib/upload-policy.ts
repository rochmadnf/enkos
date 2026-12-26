import * as v from 'valibot';
import type { PhotoOutput, PhotoResult } from '@/lib/photos/editor';

export type UploadPolicy = {
    key: string;
    label: string;
    follow_general: boolean;
    image_mb: number;
    document_mb: number;
    extensions: string[];
    supported_extensions: string[];
    dimension_mode: string;
    width: number | null;
    height: number | null;
    transport_mb: number;
    photo_min?: number;
    photo_max?: number;
};
export type UploadPolicies = Record<string, UploadPolicy>;
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
export const DIMENSION_MODES = ['free', 'custom', '1:1', '3:4', '4:3', '4:6', '6:4', '9:16', '16:9', '21:9'] as const;
export const extensionMime = (extension: string): `${string}/${string}` =>
    extension === 'pdf'
        ? 'application/pdf'
        : extension === 'jpg' || extension === 'jpeg'
          ? 'image/jpeg'
          : `image/${extension}`;

export function defaultUploadPolicy(key: string): UploadPolicy {
    const [width, height] = key === 'employee' ? [600, 800] : key === 'logo' ? [800, 312] : [1200, 900];
    const branding = ['logo', 'login_image', 'password_image'].includes(key);
    return {
        key,
        label: key === 'finance' ? 'Bukti' : 'Foto',
        follow_general: false,
        image_mb: key === 'finance' ? 10 : 5,
        document_mb: 10,
        extensions:
            key === 'general'
                ? []
                : key === 'finance'
                  ? ['pdf', 'jpg', 'jpeg', 'png']
                  : branding
                    ? IMAGE_EXTENSIONS
                    : ['webp'],
        supported_extensions:
            key === 'general' ? [] : key === 'finance' ? ['pdf', 'jpg', 'jpeg', 'png'] : IMAGE_EXTENSIONS,
        dimension_mode: key === 'finance' || key === 'general' ? 'free' : 'custom',
        width,
        height,
        transport_mb: Number.MAX_SAFE_INTEGER,
    };
}

export function formatExtensions(extensions: string[]) {
    const labels = [
        ...new Set(
            extensions.map((extension) =>
                extension === 'jpg' || extension === 'jpeg'
                    ? 'JPEG'
                    : extension === 'webp'
                      ? 'WebP'
                      : extension.toUpperCase(),
            ),
        ),
    ];
    return labels.length > 1
        ? `${labels.slice(0, -1).join(', ')}${labels.length > 2 ? ',' : ''} atau ${labels.at(-1)}`
        : (labels[0] ?? '');
}
export const policyAccept = (policy: UploadPolicy) => policy.extensions.map((extension) => `.${extension}`).join(',');
export function policyDescription(policy: UploadPolicy) {
    const images = policy.extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension));
    const documents = policy.extensions.some((extension) => !IMAGE_EXTENSIONS.includes(extension));
    return `${policy.extensions.map((extension) => extension.toUpperCase()).join(', ')}. ${images ? `Gambar maksimal ${policy.image_mb} MB. ` : ''}${documents ? `Berkas maksimal ${policy.document_mb} MB. ` : ''}${images && policy.dimension_mode === 'custom' ? `Hasil ${policy.width} × ${policy.height} piksel.` : images && policy.dimension_mode !== 'free' ? `Rasio ${policy.dimension_mode}.` : ''}`;
}
export function dimensionsMatch(policy: UploadPolicy, width: number, height: number) {
    if (width < 1 || height < 1 || width > 12000 || height > 12000 || width * height > 25000000) return false;
    if (policy.dimension_mode === 'free') return true;
    if (policy.dimension_mode === 'custom') return width === policy.width && height === policy.height;
    const [horizontal, vertical] = policy.dimension_mode.split(':').map(Number);
    return width * vertical === height * horizontal;
}
export function createUploadFileSchema(policy: UploadPolicy, label = policy.label) {
    return v.pipe(
        v.file(`${label} harus berupa berkas.`),
        v.mimeType(
            [...new Set(policy.extensions.map(extensionMime))],
            `${label} harus berformat ${formatExtensions(policy.extensions)}.`,
        ),
        v.check(
            (file) => policy.extensions.includes(file.name.split('.').pop()?.toLowerCase() ?? ''),
            `${label}: ekstensi berkas tidak diizinkan.`,
        ),
        v.check(
            (file) => file.size <= (file.type.startsWith('image/') ? policy.image_mb : policy.document_mb) * 1048576,
            (issue) =>
                `${label} berukuran maksimal ${issue.input.type.startsWith('image/') ? policy.image_mb : policy.document_mb} MB.`,
        ),
    );
}
export function validPhotoResult(policy: UploadPolicy, result: PhotoResult) {
    return (
        v.safeParse(createUploadFileSchema(policy), result.file).success &&
        dimensionsMatch(policy, result.width, result.height)
    );
}
export function policyOutput(policy: UploadPolicy, fallback: PhotoOutput): PhotoOutput {
    const extension = ['webp', 'png', 'jpeg', 'jpg'].find((format) => policy.extensions.includes(format)) ?? 'webp';
    const base = {
        ...fallback,
        maxBytes: policy.image_mb * 1048576,
        extensions: policy.extensions.filter((format) => IMAGE_EXTENSIONS.includes(format)),
        mime: extensionMime(extension),
        extension,
    };
    if (policy.dimension_mode === 'custom')
        return { ...base, width: policy.width!, height: policy.height!, locked: true };
    if (policy.dimension_mode !== 'free') {
        const [horizontal, vertical] = policy.dimension_mode.split(':').map(Number);
        const scale = Math.max(1, Math.floor(Math.min(fallback.width / horizontal, fallback.height / vertical)));
        return { ...base, width: horizontal * scale, height: vertical * scale, locked: true, ratioOnly: true };
    }
    return { ...base, locked: false };
}

export async function validateUploadDimensions(file: File, policy: UploadPolicy): Promise<string | null> {
    if (!file.type.startsWith('image/')) return null;
    try {
        const bitmap = await createImageBitmap(file);
        const valid = dimensionsMatch(policy, bitmap.width, bitmap.height);
        bitmap.close();
        return valid ? null : `Dimensi gambar tidak sesuai. ${policyDescription(policy)}`;
    } catch {
        return 'Berkas gambar tidak dapat dibaca. Pilih gambar lain.';
    }
}
