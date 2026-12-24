import * as v from 'valibot';
import type { MapPoint } from './config';

export type CoordinateInput = { latitude: string; longitude: string };
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const coordinate = (label: string, limit: number) =>
    v.pipe(
        v.string(),
        v.trim(),
        v.regex(decimal, `${label} harus berupa angka.`),
        v.transform(Number),
        v.finite(`${label} harus berupa angka terbatas.`),
        v.minValue(-limit, `${label} minimal ${-limit}.`),
        v.maxValue(limit, `${label} maksimal ${limit}.`),
    );
export const CoordinateInputSchema = v.object({
    latitude: coordinate('Lintang', 90),
    longitude: coordinate('Bujur', 180),
});
export function coordinateInput(value: MapPoint | null): CoordinateInput {
    return { latitude: value ? String(value.latitude) : '', longitude: value ? String(value.longitude) : '' };
}
export function parseCoordinateInput(value: CoordinateInput, required = false) {
    if (!required && !value.latitude.trim() && !value.longitude.trim()) return { success: true as const, point: null };
    const result = v.safeParse(CoordinateInputSchema, value);
    return result.success
        ? { success: true as const, point: result.output }
        : {
              success: false as const,
              errors: Object.fromEntries(
                  result.issues.map((issue) => [v.getDotPath(issue) ?? 'latitude', issue.message]),
              ),
          };
}
const pasteMessage = 'Masukkan pasangan lintang, bujur yang valid, dengan atau tanpa tanda kurung.';
export const CoordinatePasteSchema = v.object({
    coordinates: v.pipe(
        v.string(),
        v.trim(),
        v.maxLength(200, pasteMessage),
        v.regex(
            /^(?:\(\s*[+-]?\d+(?:\.\d+)?\s*,\s*[+-]?\d+(?:\.\d+)?\s*\)|[+-]?\d+(?:\.\d+)?\s*,\s*[+-]?\d+(?:\.\d+)?)$/,
            pasteMessage,
        ),
        v.transform((value) => {
            const [latitude, longitude] = value.replace(/[()]/g, '').split(',');
            return { latitude: latitude!.trim(), longitude: longitude!.trim() };
        }),
        v.check(
            (value) => v.safeParse(CoordinateInputSchema, value).success,
            'Lintang harus antara -90 dan 90; bujur harus antara -180 dan 180.',
        ),
    ),
});
