import * as v from 'valibot';
import { DIMENSION_MODES, IMAGE_EXTENSIONS, type UploadPolicy } from '@/lib/upload-policy';

const number = (label: string, min: number, max: number) =>
    v.pipe(
        v.union([v.number(), v.pipe(v.string(), v.nonEmpty(`${label} wajib diisi.`), v.transform(Number))]),
        v.finite(`${label} harus berupa angka.`),
        v.integer(`${label} harus berupa bilangan bulat.`),
        v.minValue(min, `${label} minimal ${min}.`),
        v.maxValue(max, `${label} maksimal ${max}.`),
    );
export function createUploadPolicySchema(policy: UploadPolicy) {
    const general = policy.key === 'general';
    const counts = ['partner', 'location'].includes(policy.key);
    const hasImages = general || policy.supported_extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension));
    const hasDocuments = general || policy.supported_extensions.includes('pdf');
    return v.pipe(
        v.object({
            follow_general: v.boolean('Ikuti batas umum tidak valid.'),
            image_mb: v.union([v.string(), v.number()]),
            document_mb: v.union([v.string(), v.number()]),
            extensions: v.array(v.picklist(policy.supported_extensions, 'Ekstensi tidak diizinkan.')),
            dimension_mode: v.picklist(DIMENSION_MODES, 'Dimensi gambar tidak valid.'),
            width: v.union([v.string(), v.number()]),
            height: v.union([v.string(), v.number()]),
            photo_min: v.union([v.string(), v.number()]),
            photo_max: v.union([v.string(), v.number()]),
        }),
        v.forward(
            v.check((data) => !general || !data.follow_general, 'Batas umum tidak dapat mengikuti dirinya sendiri.'),
            ['follow_general'],
        ),
        v.forward(
            v.check(
                (data) =>
                    (!general && data.follow_general) ||
                    !hasImages ||
                    v.safeParse(number('Gambar maksimal', 1, policy.transport_mb), data.image_mb).success,
                `Gambar maksimal harus berupa MB bulat antara 1 dan ${policy.transport_mb}.`,
            ),
            ['image_mb'],
        ),
        v.forward(
            v.check(
                (data) =>
                    (!general && data.follow_general) ||
                    !hasDocuments ||
                    v.safeParse(number('Berkas maksimal', 1, policy.transport_mb), data.document_mb).success,
                `Berkas maksimal harus berupa MB bulat antara 1 dan ${policy.transport_mb}.`,
            ),
            ['document_mb'],
        ),
        v.forward(
            v.check((data) => general || data.extensions.length > 0, 'Pilih minimal satu ekstensi yang diizinkan.'),
            ['extensions'],
        ),
        v.forward(
            v.check(
                (data) => new Set(data.extensions).size === data.extensions.length,
                'Ekstensi tidak boleh berulang.',
            ),
            ['extensions'],
        ),
        v.forward(
            v.check(
                (data) =>
                    !data.extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension)) ||
                    data.dimension_mode !== 'custom' ||
                    v.safeParse(number('Lebar gambar', 1, 12000), data.width).success,
                'Lebar gambar harus berupa bilangan bulat antara 1 dan 12000.',
            ),
            ['width'],
        ),
        v.forward(
            v.check(
                (data) =>
                    !data.extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension)) ||
                    data.dimension_mode !== 'custom' ||
                    v.safeParse(number('Tinggi gambar', 1, 12000), data.height).success,
                'Tinggi gambar harus berupa bilangan bulat antara 1 dan 12000.',
            ),
            ['height'],
        ),
        v.forward(
            v.check(
                (data) =>
                    data.dimension_mode !== 'custom' ||
                    !data.extensions.some((extension) => IMAGE_EXTENSIONS.includes(extension)) ||
                    Number(data.width) * Number(data.height) <= 25000000,
                'Dimensi gambar maksimal 25 juta piksel total.',
            ),
            ['height'],
        ),
        v.forward(
            v.check(
                (data) =>
                    !counts ||
                    (v.safeParse(number('Minimal jumlah foto', 0, 10), data.photo_min).success &&
                        Number(data.photo_min) <= Number(data.photo_max)),
                'Minimal jumlah foto harus 0–10 dan tidak melebihi maksimal jumlah foto.',
            ),
            ['photo_min'],
        ),
        v.forward(
            v.check(
                (data) => !counts || v.safeParse(number('Maksimal jumlah foto', 1, 10), data.photo_max).success,
                'Maksimal jumlah foto harus berupa bilangan bulat antara 1 dan 10.',
            ),
            ['photo_max'],
        ),
    );
}
