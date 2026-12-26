import { formatExtensions } from '@/lib/upload-policy';
import * as v from 'valibot';

export type Size = { width: number; height: number };
export type CropRect = Size & { x: number; y: number };
export type ImageTransform = { angle: number; zoom: number; flipped: boolean };
export type PhotoOutput = Size & {
    locked: boolean;
    shape?: 'rectangle' | 'circle';
    initialCoverage?: number;
    maxBytes?: number;
    extensions?: string[];
    mime?: string;
    extension?: string;
    ratioOnly?: boolean;
};
export type CropState = ImageTransform & {
    rotation: number;
    aspect: number | null;
    rect: CropRect;
    preferredRect?: CropRect;
};
export type PhotoResult = Size & { file: File; state: CropState };
export type History<T> = { past: T[]; present: T; future: T[] };

export const PHOTO_PRESETS = {
    logo: { width: 800, height: 312, locked: true, initialCoverage: 1 },
    authentication: { width: 1200, height: 900, locked: true },
    employee: { width: 600, height: 800, locked: true },
    location: { width: 1200, height: 900, locked: true },
    partner: { width: 1200, height: 900, locked: true },
    general: { width: 1200, height: 900, locked: false },
} satisfies Record<string, PhotoOutput>;

export const MIN_PHOTO_ZOOM = 0.1;
export const MAX_PHOTO_ZOOM = 3;

export const DEFAULT_PHOTO_MAX_FILE_SIZE = 5 * 1024 * 1024;

export function photoFileSizeLabel(bytes: number): string {
    const unit = bytes >= 1024 * 1024 ? 'MB' : bytes >= 1024 ? 'KB' : 'B';
    const divisor = unit === 'MB' ? 1024 * 1024 : unit === 'KB' ? 1024 : 1;
    return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(bytes / divisor)} ${unit}`;
}

export function createPhotoFileSchema(
    maxFileSize = DEFAULT_PHOTO_MAX_FILE_SIZE,
    label = 'Foto',
    extensions = ['jpg', 'jpeg', 'png', 'webp'],
) {
    if (!Number.isSafeInteger(maxFileSize) || maxFileSize <= 0) {
        throw new RangeError('Batas ukuran foto harus berupa bilangan bulat positif dalam byte.');
    }
    return v.pipe(
        v.file(`Pilih berkas ${label.toLocaleLowerCase('id')}.`),
        v.mimeType(
            [
                ...new Set(
                    extensions.map((extension): `${string}/${string}` =>
                        extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : `image/${extension}`,
                    ),
                ),
            ],
            `${label} harus berupa ${formatExtensions(extensions)}.`,
        ),
        v.maxSize(maxFileSize, `Ukuran ${label.toLocaleLowerCase('id')} maksimal ${photoFileSizeLabel(maxFileSize)}.`),
    );
}

export const photoFileSchema = createPhotoFileSchema();

export function initialCrop(image: Size, aspect: number, coverage = 0.8): CropRect {
    const width = Math.min(image.width, image.height * aspect) * coverage;
    const height = width / aspect;
    return { x: -width / 2, y: -height / 2, width, height };
}

function sourcePoint(x: number, y: number, transform: ImageTransform) {
    const radians = (transform.angle * Math.PI) / 180;
    return {
        x: (Math.cos(radians) * x + Math.sin(radians) * y) / transform.zoom,
        y: (-Math.sin(radians) * x + Math.cos(radians) * y) / transform.zoom,
    };
}

export function isCropInsideImage(rect: CropRect, image: Size, transform: ImageTransform): boolean {
    if (
        ![rect.x, rect.y, rect.width, rect.height, transform.angle, transform.zoom].every(Number.isFinite) ||
        rect.width <= 0 ||
        rect.height <= 0 ||
        transform.zoom <= 0
    )
        return false;
    return [rect.x, rect.x + rect.width].every((x) =>
        [rect.y, rect.y + rect.height].every((y) => {
            const point = sourcePoint(x, y, transform);
            return Math.abs(point.x) <= image.width / 2 + 0.00001 && Math.abs(point.y) <= image.height / 2 + 0.00001;
        }),
    );
}

function cropCenterBounds(rect: Size, image: Size, transform: ImageTransform) {
    const angle = (transform.angle * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
        cos,
        sin,
        x: Math.max(
            0,
            image.width / 2 - (Math.abs(cos) * rect.width + Math.abs(sin) * rect.height) / (2 * transform.zoom),
        ),
        y: Math.max(
            0,
            image.height / 2 - (Math.abs(sin) * rect.width + Math.abs(cos) * rect.height) / (2 * transform.zoom),
        ),
    };
}

export function moveCropInsideImage(rect: CropRect, image: Size, transform: ImageTransform): CropRect {
    const bounds = cropCenterBounds(rect, image, transform);
    const center = sourcePoint(rect.x + rect.width / 2, rect.y + rect.height / 2, transform);
    const x = Math.max(-bounds.x, Math.min(bounds.x, center.x));
    const y = Math.max(-bounds.y, Math.min(bounds.y, center.y));
    return {
        ...rect,
        x: (bounds.cos * x - bounds.sin * y) * transform.zoom - rect.width / 2,
        y: (bounds.sin * x + bounds.cos * y) * transform.zoom - rect.height / 2,
    };
}

export function fitCrop(rect: CropRect, image: Size, transform: ImageTransform): CropRect {
    if (isCropInsideImage(rect, image, transform)) return rect;
    const angle = (transform.angle * Math.PI) / 180;
    const width = Math.abs(Math.cos(angle)) * rect.width + Math.abs(Math.sin(angle)) * rect.height;
    const height = Math.abs(Math.sin(angle)) * rect.width + Math.abs(Math.cos(angle)) * rect.height;
    const factor = Math.min(1, (image.width * transform.zoom) / width, (image.height * transform.zoom) / height);
    const safeFactor = factor < 1 ? factor * (1 - 1e-8) : 1;
    return moveCropInsideImage(
        {
            x: rect.x + (rect.width * (1 - safeFactor)) / 2,
            y: rect.y + (rect.height * (1 - safeFactor)) / 2,
            width: rect.width * safeFactor,
            height: rect.height * safeFactor,
        },
        image,
        transform,
    );
}

export function resizeCropInsideImage(
    previous: CropRect,
    next: CropRect,
    image: Size,
    transform: ImageTransform,
): CropRect {
    const valid = (rect: CropRect) =>
        rect.width >= transform.zoom && rect.height >= transform.zoom && isCropInsideImage(rect, image, transform);
    if (valid(next)) return next;
    let low = 0;
    let high = 1;
    const interpolate = (amount: number): CropRect => ({
        x: previous.x + (next.x - previous.x) * amount,
        y: previous.y + (next.y - previous.y) * amount,
        width: previous.width + (next.width - previous.width) * amount,
        height: previous.height + (next.height - previous.height) * amount,
    });
    for (let index = 0; index < 40; index++) {
        const middle = (low + high) / 2;
        if (valid(interpolate(middle))) low = middle;
        else high = middle;
    }
    return interpolate(low);
}

export function centerCrop(
    rect: CropRect,
    image: Size,
    transform: ImageTransform,
    axis: 'horizontal' | 'vertical',
): CropRect {
    const bounds = cropCenterBounds(rect, image, transform);
    const horizontal = axis === 'horizontal';
    const xCoefficient = Math.abs(horizontal ? bounds.sin : bounds.cos);
    const yCoefficient = Math.abs(horizontal ? bounds.cos : bounds.sin);
    const limit = Math.min(
        xCoefficient > 1e-10 ? (bounds.x * transform.zoom) / xCoefficient : Infinity,
        yCoefficient > 1e-10 ? (bounds.y * transform.zoom) / yCoefficient : Infinity,
    );
    const coordinate = horizontal ? rect.y + rect.height / 2 : rect.x + rect.width / 2;
    const center = Math.max(-limit, Math.min(limit, coordinate));
    return { ...rect, x: (horizontal ? 0 : center) - rect.width / 2, y: (horizontal ? center : 0) - rect.height / 2 };
}

export function transformPhotoState(
    state: CropState,
    image: Size,
    transform: Partial<ImageTransform & { rotation: number }>,
): CropState {
    const next = { ...state, ...transform };
    next.zoom = Math.max(MIN_PHOTO_ZOOM, Math.min(MAX_PHOTO_ZOOM, next.zoom));
    const preferredRect = state.preferredRect ?? state.rect;
    return { ...next, preferredRect, rect: fitCrop(preferredRect, image, next) };
}

export const PHOTO_RATIOS = [
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 3],
    [5, 4],
    [16, 10],
    [16, 9],
] as const;

export function ratioLabel(aspect: number | null): string {
    if (aspect === null) return 'Bebas';
    if (Math.abs(aspect - 1.6) < 1e-8) return '16:10';
    if (Math.abs(aspect - 0.625) < 1e-8) return '10:16';
    const [width, height] = ratioUnits(aspect);
    return `${width}:${height}`;
}

function ratioUnits(aspect: number): [number, number] {
    for (let height = 1; height <= 10000; height++) {
        const width = Math.round(aspect * height);
        if (width > 0 && Math.abs(width / height - aspect) < 1e-8) return [width, height];
    }
    return [Math.max(1, Math.round(aspect * 10000)), 10000];
}

export function changePhotoAspect(state: CropState, image: Size, aspect: number | null): CropState {
    if (aspect === null) return { ...state, aspect, preferredRect: state.rect };
    const width = Math.sqrt(state.rect.width * state.rect.height * aspect);
    const height = width / aspect;
    const rect = fitCrop(
        {
            x: state.rect.x + (state.rect.width - width) / 2,
            y: state.rect.y + (state.rect.height - height) / 2,
            width,
            height,
        },
        image,
        state,
    );
    return { ...state, aspect, rect, preferredRect: rect };
}

export function outputDimensions(output: PhotoOutput, aspect: number, exactRatio = true): Size {
    if (output.locked || output.ratioOnly) return { width: output.width, height: output.height };
    if (!exactRatio) {
        const width = Math.min(output.width, output.height * aspect);
        return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(width / aspect)) };
    }
    const [unitWidth, unitHeight] = ratioUnits(aspect);
    const scale = Math.max(1, Math.floor(Math.min(output.width / unitWidth, output.height / unitHeight)));
    return { width: unitWidth * scale, height: unitHeight * scale };
}

export function createHistory<T>(present: T): History<T> {
    return { past: [], present, future: [] };
}
export function pushHistory<T>(history: History<T>, present: T): History<T> {
    if (JSON.stringify(history.present) === JSON.stringify(present)) return history;
    return { past: [...history.past, history.present].slice(-100), present, future: [] };
}
export function undoHistory<T>(history: History<T>): History<T> {
    if (!history.past.length) return history;
    return {
        past: history.past.slice(0, -1),
        present: history.past.at(-1)!,
        future: [history.present, ...history.future],
    };
}
export function redoHistory<T>(history: History<T>): History<T> {
    if (!history.future.length) return history;
    return { past: [...history.past, history.present], present: history.future[0]!, future: history.future.slice(1) };
}

export function initialPhotoState(image: Size, output: PhotoOutput): CropState {
    const aspect = output.locked || output.ratioOnly ? output.width / output.height : null;
    return {
        angle: 0,
        rotation: 0,
        zoom: 1,
        flipped: false,
        aspect,
        rect: initialCrop(image, aspect ?? image.width / image.height, output.initialCoverage),
    };
}

export function cropDisplayScale(image: Size, state: ImageTransform & { rect: CropRect }, viewport: Size): number {
    const angle = (state.angle * Math.PI) / 180;
    const boundsWidth = Math.abs(Math.cos(angle)) * image.width + Math.abs(Math.sin(angle)) * image.height;
    const boundsHeight = Math.abs(Math.sin(angle)) * image.width + Math.abs(Math.cos(angle)) * image.height;
    return Math.min(Math.max(1, viewport.width - 32) / boundsWidth, Math.max(1, viewport.height - 32) / boundsHeight);
}

export function keyboardResizeOffsets(action: string, x: number, y: number, aspect: number | null) {
    if (aspect && x === 0 && y !== 0) x = y * aspect * (action.startsWith('ne') || action.startsWith('sw') ? -1 : 1);
    return { x, y };
}
