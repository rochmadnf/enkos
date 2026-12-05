import Cropper, { type CropperHandle } from 'cropperjs';
import {
    fitCrop,
    cropDisplayScale,
    keyboardResizeOffsets,
    initialPhotoState,
    isCropInsideImage,
    outputDimensions,
    type CropState,
    type PhotoOutput,
    type PhotoResult,
    type Size,
} from './editor';

const template = `<cropper-canvas>
<cropper-image alt="Foto yang dipotong" rotatable scalable translatable></cropper-image>
<cropper-shade></cropper-shade>
<cropper-handle action="select" plain></cropper-handle>
<cropper-selection movable resizable precise>
<cropper-handle action="move" plain></cropper-handle>
<cropper-handle action="nw-resize"></cropper-handle>
<cropper-handle action="ne-resize"></cropper-handle>
<cropper-handle action="sw-resize"></cropper-handle>
<cropper-handle action="se-resize"></cropper-handle>
</cropper-selection></cropper-canvas>`;

export class PhotoCropperSession {
    private cropper: Cropper;
    private image;
    private canvas;
    private selection;
    private observer: ResizeObserver;
    private abort = new AbortController();
    private drawing = false;
    private destroyed = false;
    private loaded = false;
    private scale = 1;
    private source = { width: 1, height: 1 };
    private current: CropState;
    private sourceElement: HTMLImageElement;
    readonly ready: Promise<Size>;

    constructor(
        private container: HTMLElement,
        url: string,
        output: PhotoOutput,
        state: CropState | undefined,
        private onChange: (state: CropState) => void,
        private onCommit: () => void,
    ) {
        this.current = state ?? {
            angle: 0,
            rotation: 0,
            zoom: 1,
            flipped: false,
            aspect: output.locked ? output.width / output.height : null,
            rect: { x: 0, y: 0, width: 1, height: 1 },
        };
        this.sourceElement = new Image();
        this.sourceElement.src = url;
        container.append(this.sourceElement);
        this.cropper = new Cropper(this.sourceElement, { container, template });
        this.image = this.cropper.getCropperImage()!;
        this.canvas = this.cropper.getCropperCanvas()!;
        this.selection = this.cropper.getCropperSelection()!;
        this.canvas.style.cssText = 'display:block;width:100%;height:100%;background:var(--muted);';
        this.canvas.setAttribute('aria-label', 'Area pemotongan foto');
        this.selection.style.cssText =
            'position:absolute;box-sizing:border-box;border:1px solid var(--foreground);outline:1px solid var(--background);outline-offset:-1px;';
        this.selection.tabIndex = 0;
        this.selection.setAttribute('role', 'group');
        this.selection.setAttribute('aria-label', 'Seleksi crop. Gunakan tombol panah untuk menggeser.');
        this.selection.$addStyles(
            ':host{position:absolute;outline:1px solid var(--background);outline-offset:-1px;border:1px solid var(--foreground);box-sizing:border-box}:host(:focus-visible){outline:2px solid var(--foreground);outline-offset:3px}',
        );
        if (output.shape === 'circle') {
            this.selection.setAttribute('data-shape', 'circle');
            this.selection.$addStyles(
                ':host::after{content:"";position:absolute;inset:0;border:1px solid var(--background);outline:1px solid var(--foreground);border-radius:50%;pointer-events:none;box-sizing:border-box}',
            );
        }
        this.canvas
            .querySelector('cropper-shade')
            ?.setAttribute('theme-color', 'color-mix(in srgb, var(--foreground) 55%, transparent)');
        const labels: Record<string, string> = {
            nw: 'kiri atas',
            ne: 'kanan atas',
            sw: 'kiri bawah',
            se: 'kanan bawah',
        };
        this.selection.querySelectorAll<CropperHandle>('cropper-handle').forEach((handle) => {
            if (handle.action === 'move') return;
            const direction = handle.action.slice(0, 2);
            handle.style.cssText =
                'width:1.25rem;height:1.25rem;border:1px solid var(--foreground);border-radius:50%;background:var(--background);';
            if (direction.includes('w')) handle.style.left = '-.625rem';
            else handle.style.right = '-.625rem';
            if (direction.includes('n')) handle.style.top = '-.625rem';
            else handle.style.bottom = '-.625rem';
            handle.tabIndex = 0;
            handle.setAttribute('role', 'button');
            handle.setAttribute('aria-label', `Ubah sudut ${labels[direction]}. Gunakan tombol panah.`);
            handle.$addStyles(
                ':host{width:1.25rem;height:1.25rem;border:1px solid var(--foreground);border-radius:50%;background:var(--background);transform:translate(0,0)}:host([action$="-resize"])::after{content:"";position:absolute;inset:-.75rem;width:auto;height:auto;transform:none;background:transparent}:host(:focus-visible){outline:2px solid var(--foreground);outline-offset:3px}',
            );
        });
        const options = { signal: this.abort.signal };
        this.image.addEventListener(
            'transform',
            (event) => {
                if (!this.drawing) event.preventDefault();
            },
            options,
        );
        this.selection.addEventListener(
            'change',
            (event) => {
                if (this.drawing) return;
                const detail = (event as CustomEvent<{ x: number; y: number; width: number; height: number }>).detail;
                const rect = {
                    x: (detail.x - this.canvas.clientWidth / 2) / this.scale,
                    y: (detail.y - this.canvas.clientHeight / 2) / this.scale,
                    width: detail.width / this.scale,
                    height: detail.height / this.scale,
                };
                if (
                    detail.width < 16 ||
                    detail.height < 16 ||
                    detail.x < 0 ||
                    detail.y < 0 ||
                    detail.x + detail.width > this.canvas.clientWidth ||
                    detail.y + detail.height > this.canvas.clientHeight ||
                    !isCropInsideImage(rect, this.source, this.current)
                ) {
                    event.preventDefault();
                    return;
                }
                this.current = { ...this.current, rect };
                this.onChange(this.current);
            },
            options,
        );
        this.canvas.addEventListener('actionend', () => this.onCommit(), options);
        this.canvas.addEventListener('keydown', (event) => this.keydown(event), options);
        this.canvas.addEventListener(
            'keyup',
            (event) => {
                if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) this.onCommit();
            },
            options,
        );
        this.canvas.addEventListener('focusout', () => this.onCommit(), options);
        this.observer = new ResizeObserver(() => {
            if (this.loaded && !this.canvas.disabled) this.render();
        });
        this.observer.observe(container);
        this.ready = this.image.$ready().then((image) => {
            if (this.destroyed) throw new Error('Editor ditutup.');
            this.source = { width: image.naturalWidth, height: image.naturalHeight };
            this.loaded = true;
            if (!state) this.current = initialPhotoState(this.source, output);
            this.render();
            this.onChange(this.current);
            return this.source;
        });
    }

    get state() {
        return this.current;
    }

    update(state: CropState) {
        if (this.canvas.disabled) return;
        const fitted = fitCrop(state.rect, this.source, state);
        this.current = { ...state, rect: isCropInsideImage(state.rect, this.source, state) ? state.rect : fitted };
        this.render();
        this.onChange(this.current);
    }

    private render() {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;
        if (!width || !height) return;
        const { angle, zoom, flipped, aspect, rect } = this.current;
        const rad = (angle * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        this.scale = cropDisplayScale(this.source, this.current, { width, height });
        const size = this.scale * zoom;
        this.drawing = true;
        try {
            this.image.$setTransform(
                cos * size * (flipped ? -1 : 1),
                sin * size * (flipped ? -1 : 1),
                -sin * size,
                cos * size,
                (width - this.source.width) / 2,
                (height - this.source.height) / 2,
            );
            this.selection.aspectRatio = aspect ?? NaN;
            this.selection.$change(
                width / 2 + rect.x * this.scale,
                height / 2 + rect.y * this.scale,
                rect.width * this.scale,
                rect.height * this.scale,
                aspect ?? NaN,
            );
        } finally {
            this.drawing = false;
        }
    }

    private keydown(event: KeyboardEvent) {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        if (this.canvas.disabled) return;
        const handle = (event.target as HTMLElement).closest<CropperHandle>('cropper-handle');
        const amount = event.shiftKey ? 10 : 1;
        const x = event.key === 'ArrowLeft' ? -amount : event.key === 'ArrowRight' ? amount : 0;
        const y = event.key === 'ArrowUp' ? -amount : event.key === 'ArrowDown' ? amount : 0;
        if (handle?.action.includes('resize')) {
            const offset = keyboardResizeOffsets(handle.action, x, y, this.current.aspect);
            this.selection.$resize(handle.action, offset.x, offset.y, this.current.aspect ?? NaN);
        } else this.selection.$move(x, y);
    }

    async export(output: PhotoOutput, filename: string): Promise<PhotoResult> {
        if (!isCropInsideImage(this.current.rect, this.source, this.current))
            throw new Error('Seleksi crop berada di luar gambar.');
        if (this.canvas.disabled) throw new Error('Foto sedang diproses.');
        const state = structuredClone(this.current);
        const size = outputDimensions(output, state.rect.width / state.rect.height);
        this.canvas.disabled = true;
        try {
            const cropped = await this.selection.$toCanvas({ width: size.width, height: size.height });
            // Canvas dimensions are integers; resize once to enforce the exact output contract.
            const canvas = document.createElement('canvas');
            canvas.width = size.width;
            canvas.height = size.height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Browser tidak dapat memproses foto.');
            context.imageSmoothingQuality = 'high';
            context.drawImage(cropped, 0, 0, size.width, size.height);
            const blob = await new Promise<Blob>((resolve, reject) =>
                canvas.toBlob(
                    (value) =>
                        value?.type === 'image/webp'
                            ? resolve(value)
                            : reject(new Error('Browser tidak dapat mengekspor WebP.')),
                    'image/webp',
                    0.9,
                ),
            );
            return {
                ...size,
                file: new File([blob], `${filename.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' }),
                state,
            };
        } finally {
            this.canvas.disabled = false;
            if (!this.destroyed) this.render();
        }
    }

    destroy() {
        this.destroyed = true;
        this.abort.abort();
        this.observer.disconnect();
        this.cropper.destroy();
        this.sourceElement.remove();
    }
}
