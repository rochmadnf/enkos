import * as v from 'valibot';

export type Size = { width: number; height: number };
export type CropRect = Size & { x: number; y: number };
export type ImageTransform = { angle: number; zoom: number; flipped: boolean };
export type PhotoOutput = Size & { locked: boolean; shape?: 'rectangle' | 'circle'; initialCoverage?: number };
export type CropState = ImageTransform & { rotation: number; aspect: number | null; rect: CropRect };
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

export const DEFAULT_PHOTO_MAX_FILE_SIZE = 5 * 1024 * 1024;

export function photoFileSizeLabel(bytes: number): string {
    const unit = bytes >= 1024 * 1024 ? 'MB' : bytes >= 1024 ? 'KB' : 'B';
    const divisor = unit === 'MB' ? 1024 * 1024 : unit === 'KB' ? 1024 : 1;
    return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(bytes / divisor)} ${unit}`;
}

export function createPhotoFileSchema(maxFileSize = DEFAULT_PHOTO_MAX_FILE_SIZE, label = 'Foto') {
    if (!Number.isSafeInteger(maxFileSize) || maxFileSize <= 0) {
        throw new RangeError('Batas ukuran foto harus berupa bilangan bulat positif dalam byte.');
    }
    return v.pipe(
        v.file(`Pilih berkas ${label.toLocaleLowerCase('id')}.`),
        v.mimeType(['image/jpeg', 'image/png', 'image/webp'], `${label} harus berupa JPEG, PNG, atau WebP.`),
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

export function fitCrop(rect: CropRect, image: Size, transform: ImageTransform): CropRect {
    let centerX = rect.x + rect.width / 2;
    let centerY = rect.y + rect.height / 2;
    const point = sourcePoint(centerX, centerY, transform);
    if (Math.abs(point.x) >= image.width / 2 || Math.abs(point.y) >= image.height / 2) {
        centerX = 0;
        centerY = 0;
    }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 48; i++) {
        const factor = (low + high) / 2;
        const candidate = {
            x: centerX - (rect.width * factor) / 2,
            y: centerY - (rect.height * factor) / 2,
            width: rect.width * factor,
            height: rect.height * factor,
        };
        if (isCropInsideImage(candidate, image, transform)) low = factor;
        else high = factor;
    }
    // Leave a subpixel margin so browser rounding cannot expose pixels outside the image.
    const factor = low * 0.999999;
    return {
        x: centerX - (rect.width * factor) / 2,
        y: centerY - (rect.height * factor) / 2,
        width: rect.width * factor,
        height: rect.height * factor,
    };
}

export function outputDimensions(output: PhotoOutput, aspect: number): Size {
    if (output.locked) return { width: output.width, height: output.height };
    const width = Math.min(output.width, output.height * aspect);
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(width / aspect)) };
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
    return { past: [...history.past, history.present], present: history.future[0], future: history.future.slice(1) };
}

export function initialPhotoState(image: Size, output: PhotoOutput): CropState {
    const aspect = output.locked ? output.width / output.height : null;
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
    const width = Math.max(boundsWidth, Math.abs(state.rect.x) * 2, Math.abs(state.rect.x + state.rect.width) * 2);
    const height = Math.max(boundsHeight, Math.abs(state.rect.y) * 2, Math.abs(state.rect.y + state.rect.height) * 2);
    return Math.min(Math.max(1, viewport.width - 32) / width, Math.max(1, viewport.height - 32) / height);
}

export function keyboardResizeOffsets(action: string, x: number, y: number, aspect: number | null) {
    if (aspect && x === 0 && y !== 0) x = y * aspect * (action.startsWith('ne') || action.startsWith('sw') ? -1 : 1);
    return { x, y };
}
