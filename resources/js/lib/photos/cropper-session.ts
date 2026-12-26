import Cropper, { type CropperHandle } from 'cropperjs';
import {
    centerCrop,
    changePhotoAspect,
    cropDisplayScale,
    fitCrop,
    initialPhotoState,
    isCropInsideImage,
    keyboardResizeOffsets,
    MAX_PHOTO_ZOOM,
    MIN_PHOTO_ZOOM,
    moveCropInsideImage,
    outputDimensions,
    resizeCropInsideImage,
    transformPhotoState,
    type CropRect,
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
<cropper-grid covered></cropper-grid>
<cropper-handle action="move" plain></cropper-handle>
<cropper-handle action="nw-resize"></cropper-handle>
<cropper-handle action="ne-resize"></cropper-handle>
<cropper-handle action="sw-resize"></cropper-handle>
<cropper-handle action="se-resize"></cropper-handle>
</cropper-selection></cropper-canvas>`;

type CropAction = {
    action: string;
    scale?: number;
    centerX?: number;
    centerY?: number;
    relatedEvent?: PointerEvent;
};

export class PhotoCropperSession {
    private cropper: Cropper;
    private image;
    private canvas;
    private selection;
    private shade;
    private observer: ResizeObserver;
    private abort = new AbortController();
    private drawing = false;
    private destroyed = false;
    private loaded = false;
    private scale = 1;
    private source = { width: 1, height: 1 };
    private current: CropState;
    private sourceElement: HTMLImageElement;
    private offset = { x: 0, y: 0 };
    private action = '';
    private interacting = false;
    private keyboardChanging = false;
    private pointer: { x: number; y: number } | null = null;
    private changeFrame = 0;
    private panFrame = 0;
    private wheelTimer: ReturnType<typeof setTimeout> | null = null;
    readonly ready: Promise<Size>;

    constructor(
        container: HTMLElement,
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
        this.sourceElement.alt = 'Foto yang dipotong';
        this.sourceElement.src = url;
        container.append(this.sourceElement);
        this.cropper = new Cropper(this.sourceElement, { container, template });
        this.image = this.cropper.getCropperImage()!;
        this.canvas = this.cropper.getCropperCanvas()!;
        this.selection = this.cropper.getCropperSelection()!;
        this.shade = this.canvas.querySelector<HTMLElement>('cropper-shade')!;
        this.canvas.style.cssText = 'display:block;width:100%;height:100%;background:var(--background);';
        this.canvas.setAttribute('aria-label', 'Area pemotongan foto');
        this.selection.style.cssText = 'position:absolute;box-sizing:border-box;border:1.5px solid var(--foreground);';
        this.selection.tabIndex = 0;
        this.selection.setAttribute('role', 'group');
        this.selection.setAttribute('aria-label', 'Seleksi crop. Gunakan tombol panah untuk menggeser.');
        this.selection.$addStyles(
            ':host{position:absolute;box-sizing:border-box}:host(:focus-visible){outline:2px solid var(--foreground);outline-offset:3px}',
        );
        if (output.shape === 'circle') {
            this.selection.setAttribute('data-shape', 'circle');
            this.selection.$addStyles(
                ':host::after{content:"";position:absolute;inset:0;border:1px solid var(--background);outline:1px solid var(--foreground);border-radius:50%;pointer-events:none;box-sizing:border-box}',
            );
        }
        this.shade.style.outlineColor = 'color-mix(in srgb, var(--foreground) 35%, transparent)';
        this.selection
            .querySelector('cropper-grid')
            ?.setAttribute('theme-color', 'color-mix(in srgb, var(--foreground) 22%, transparent)');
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
                'width:1.25rem;height:1.25rem;border:1px solid var(--background);border-radius:50%;background:var(--foreground);';
            if (direction.includes('w')) handle.style.left = '-.625rem';
            else handle.style.right = '-.625rem';
            if (direction.includes('n')) handle.style.top = '-.625rem';
            else handle.style.bottom = '-.625rem';
            handle.tabIndex = 0;
            handle.setAttribute('role', 'button');
            handle.setAttribute('aria-label', `Ubah sudut ${labels[direction]}. Gunakan tombol panah.`);
            handle.$addStyles(
                ':host{width:1.25rem;height:1.25rem;border:1px solid var(--background);border-radius:50%;background:var(--foreground);transform:translate(0,0)}:host([action$="-resize"])::after{content:"";position:absolute;inset:-.75rem;width:auto;height:auto;transform:none;background:transparent}:host(:focus-visible){outline:2px solid var(--foreground);outline-offset:3px}',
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
                event.preventDefault();
                if (!this.interacting && !this.keyboardChanging) return;
                const detail = (event as CustomEvent<CropRect>).detail;
                const rect = {
                    x: (detail.x - this.canvas.clientWidth / 2 - this.offset.x) / this.scale,
                    y: (detail.y - this.canvas.clientHeight / 2 - this.offset.y) / this.scale,
                    width: detail.width / this.scale,
                    height: detail.height / this.scale,
                };
                if (rect.width <= 0 || rect.height <= 0) return;
                const next =
                    this.action === 'select'
                        ? fitCrop(rect, this.source, this.current)
                        : Math.abs(rect.width - this.current.rect.width) < 1e-6 &&
                            Math.abs(rect.height - this.current.rect.height) < 1e-6
                          ? moveCropInsideImage(rect, this.source, this.current)
                          : resizeCropInsideImage(this.current.rect, rect, this.source, this.current);
                this.setRect(next);
            },
            { ...options, capture: true },
        );
        this.canvas.addEventListener(
            'actionstart',
            (event) => {
                this.commitPending();
                this.action = (event as CustomEvent<CropAction>).detail.action;
                this.interacting = true;
            },
            { ...options, capture: true },
        );
        this.canvas.addEventListener(
            'action',
            (event) => {
                const detail = (event as CustomEvent<CropAction>).detail;
                this.action = detail.action;
                if (['scale', 'transform', 'rotate'].includes(detail.action)) {
                    event.preventDefault();
                    if (detail.scale) {
                        const bounds = this.canvas.getBoundingClientRect();
                        this.zoomAt(this.current.zoom * (1 + detail.scale), {
                            x:
                                (detail.centerX ??
                                    detail.relatedEvent?.pageX ??
                                    bounds.left + window.scrollX + bounds.width / 2) -
                                window.scrollX -
                                bounds.left,
                            y:
                                (detail.centerY ??
                                    detail.relatedEvent?.pageY ??
                                    bounds.top + window.scrollY + bounds.height / 2) -
                                window.scrollY -
                                bounds.top,
                        });
                    }
                } else if (detail.action === 'move' && detail.relatedEvent) {
                    const bounds = this.canvas.getBoundingClientRect();
                    this.pointer = {
                        x: detail.relatedEvent.clientX - bounds.left,
                        y: detail.relatedEvent.clientY - bounds.top,
                    };
                    this.startPan();
                }
            },
            { ...options, capture: true },
        );
        this.canvas.addEventListener(
            'wheel',
            (event) => {
                if (!this.loaded || this.canvas.disabled) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                const bounds = this.canvas.getBoundingClientRect();
                const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1);
                this.zoomAt(this.current.zoom * Math.exp(-delta * 0.002), {
                    x: event.clientX - bounds.left,
                    y: event.clientY - bounds.top,
                });
                if (this.wheelTimer) clearTimeout(this.wheelTimer);
                this.wheelTimer = setTimeout(() => this.commitPending(), 200);
            },
            { ...options, capture: true, passive: false },
        );
        this.canvas.addEventListener(
            'actionend',
            () => {
                this.interacting = false;
                this.pointer = null;
                cancelAnimationFrame(this.panFrame);
                this.panFrame = 0;
                this.flush();
                this.onCommit();
            },
            options,
        );
        this.canvas.addEventListener('keydown', (event) => this.keydown(event), options);
        this.canvas.addEventListener(
            'keyup',
            (event) => {
                if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
                    this.flush();
                    this.onCommit();
                }
            },
            options,
        );
        this.canvas.addEventListener(
            'focusout',
            () => {
                this.flush();
                this.onCommit();
            },
            options,
        );
        this.observer = new ResizeObserver(() => {
            if (this.loaded && !this.canvas.disabled) this.render(true, true);
        });
        this.observer.observe(container);
        this.ready = this.image.$ready().then((image) => {
            if (this.destroyed) throw new Error('Editor ditutup.');
            this.source = { width: image.naturalWidth, height: image.naturalHeight };
            this.loaded = true;
            if (!state) this.current = initialPhotoState(this.source, output);
            if (output.locked || output.ratioOnly)
                this.current = changePhotoAspect(this.current, this.source, output.width / output.height);
            this.current = transformPhotoState(this.current, this.source, {});
            this.render(true, true);
            this.onChange(this.current);
            return this.source;
        });
    }

    get state() {
        return this.current;
    }

    update(state: CropState) {
        if (this.canvas.disabled) return;
        this.commitPending();
        this.current = transformPhotoState(state, this.source, {});
        this.render(true, true);
        this.notify();
    }

    setAspect(aspect: number | null) {
        if (this.canvas.disabled) return;
        this.commitPending();
        this.update(changePhotoAspect(this.current, this.source, aspect));
        this.flush();
        this.onCommit();
    }

    center(axis: 'horizontal' | 'vertical') {
        if (this.canvas.disabled) return;
        this.commitPending();
        this.setRect(centerCrop(this.current.rect, this.source, this.current, axis));
        this.render(false, true);
        this.flush();
        this.onCommit();
    }

    flush() {
        cancelAnimationFrame(this.changeFrame);
        this.changeFrame = 0;
        if (!this.destroyed) this.onChange(this.current);
    }

    commitPending() {
        if (!this.wheelTimer) return;
        clearTimeout(this.wheelTimer);
        this.wheelTimer = null;
        this.flush();
        this.onCommit();
    }

    private notify() {
        if (!this.changeFrame) this.changeFrame = requestAnimationFrame(() => this.flush());
    }

    private setRect(rect: CropRect) {
        this.current = { ...this.current, rect, preferredRect: rect };
        this.render();
        this.notify();
    }

    private zoomAt(value: number, point: { x: number; y: number }) {
        const zoom = Math.max(MIN_PHOTO_ZOOM, Math.min(MAX_PHOTO_ZOOM, value));
        const ratio = zoom / this.current.zoom;
        this.offset = {
            x: point.x - this.canvas.clientWidth / 2 - (point.x - this.canvas.clientWidth / 2 - this.offset.x) * ratio,
            y:
                point.y -
                this.canvas.clientHeight / 2 -
                (point.y - this.canvas.clientHeight / 2 - this.offset.y) * ratio,
        };
        this.current = transformPhotoState(this.current, this.source, { zoom });
        this.render(false, true);
        this.notify();
    }

    private panLimits() {
        const radians = (this.current.angle * Math.PI) / 180;
        const width =
            (Math.abs(Math.cos(radians)) * this.source.width + Math.abs(Math.sin(radians)) * this.source.height) *
            this.scale *
            this.current.zoom;
        const height =
            (Math.abs(Math.sin(radians)) * this.source.width + Math.abs(Math.cos(radians)) * this.source.height) *
            this.scale *
            this.current.zoom;
        return {
            x: Math.max(0, (width - this.canvas.clientWidth) / 2 + 16),
            y: Math.max(0, (height - this.canvas.clientHeight) / 2 + 16),
        };
    }

    private startPan() {
        if (this.panFrame) return;
        const pan = () => {
            this.panFrame = 0;
            if (!this.interacting || this.action !== 'move' || !this.pointer || this.canvas.disabled) return;
            const edgeSpeed = (point: number, length: number) =>
                point < 32
                    ? Math.max(-12, (point - 32) / 3)
                    : point > length - 32
                      ? Math.min(12, (point - length + 32) / 3)
                      : 0;
            const limits = this.panLimits();
            const x = Math.max(
                -limits.x,
                Math.min(limits.x, this.offset.x - edgeSpeed(this.pointer.x, this.canvas.clientWidth)),
            );
            const y = Math.max(
                -limits.y,
                Math.min(limits.y, this.offset.y - edgeSpeed(this.pointer.y, this.canvas.clientHeight)),
            );
            if (x === this.offset.x && y === this.offset.y) return;
            const rect = moveCropInsideImage(
                {
                    ...this.current.rect,
                    x: this.current.rect.x + (this.offset.x - x) / this.scale,
                    y: this.current.rect.y + (this.offset.y - y) / this.scale,
                },
                this.source,
                this.current,
            );
            this.offset = { x, y };
            this.setRect(rect);
            this.panFrame = requestAnimationFrame(pan);
        };
        this.panFrame = requestAnimationFrame(pan);
    }

    private render(recalculate = false, reveal = false) {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;
        if (!width || !height) return;
        const { angle, zoom, flipped, aspect, rect } = this.current;
        const rad = (angle * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        if (recalculate) this.scale = cropDisplayScale(this.source, this.current, { width, height });
        if (reveal) {
            const keepVisible = (offset: number, start: number, length: number, viewport: number) => {
                if (length * this.scale > viewport - 32) return -(start + length / 2) * this.scale;
                return Math.max(
                    16 - viewport / 2 - start * this.scale,
                    Math.min(viewport / 2 - 16 - (start + length) * this.scale, offset),
                );
            };
            this.offset.x = keepVisible(this.offset.x, rect.x, rect.width, width);
            this.offset.y = keepVisible(this.offset.y, rect.y, rect.height, height);
        }
        const limits = this.panLimits();
        this.offset.x = Math.max(-limits.x, Math.min(limits.x, this.offset.x));
        this.offset.y = Math.max(-limits.y, Math.min(limits.y, this.offset.y));
        const size = this.scale * zoom;
        this.drawing = true;
        try {
            this.image.$setTransform(
                cos * size * (flipped ? -1 : 1),
                sin * size * (flipped ? -1 : 1),
                -sin * size,
                cos * size,
                (width - this.source.width) / 2 + this.offset.x,
                (height - this.source.height) / 2 + this.offset.y,
            );
            this.selection.aspectRatio = aspect ?? NaN;
            this.selection.$change(
                width / 2 + this.offset.x + rect.x * this.scale,
                height / 2 + this.offset.y + rect.y * this.scale,
                rect.width * this.scale,
                rect.height * this.scale,
                aspect ?? NaN,
            );
            this.shade.style.clipPath = `polygon(${[
                [-this.source.width / 2, -this.source.height / 2],
                [this.source.width / 2, -this.source.height / 2],
                [this.source.width / 2, this.source.height / 2],
                [-this.source.width / 2, this.source.height / 2],
            ]
                .map(
                    ([x = 0, y = 0]) =>
                        `${(cos * x - sin * y) * size - rect.x * this.scale}px ${(sin * x + cos * y) * size - rect.y * this.scale}px`,
                )
                .join(',')})`;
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
        this.action = handle?.action ?? 'move';
        this.keyboardChanging = true;
        try {
            if (handle?.action.includes('resize')) {
                const offset = keyboardResizeOffsets(handle.action, x, y, this.current.aspect);
                this.selection.$resize(handle.action, offset.x, offset.y, this.current.aspect ?? NaN);
            } else this.selection.$move(x, y);
        } finally {
            this.keyboardChanging = false;
        }
        this.render(false, true);
    }

    async export(output: PhotoOutput, filename: string): Promise<PhotoResult> {
        this.commitPending();
        this.flush();
        if (!isCropInsideImage(this.current.rect, this.source, this.current))
            throw new Error('Seleksi crop berada di luar gambar.');
        if (this.canvas.disabled) throw new Error('Foto sedang diproses.');
        const state = structuredClone(this.current);
        const size = outputDimensions(
            output,
            state.aspect ?? state.rect.width / state.rect.height,
            state.aspect !== null,
        );
        this.canvas.disabled = true;
        try {
            const source = await this.image.$ready();
            const canvas = document.createElement('canvas');
            canvas.width = size.width;
            canvas.height = size.height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Browser tidak dapat memproses foto.');
            context.imageSmoothingQuality = 'high';
            context.scale(size.width / state.rect.width, size.height / state.rect.height);
            context.translate(-state.rect.x, -state.rect.y);
            context.rotate((state.angle * Math.PI) / 180);
            context.scale(state.zoom * (state.flipped ? -1 : 1), state.zoom);
            context.drawImage(source, -this.source.width / 2, -this.source.height / 2);
            const mime = output.mime ?? 'image/webp';
            const encode = (quality: number) =>
                new Promise<Blob>((resolve, reject) =>
                    canvas.toBlob(
                        (value) =>
                            value?.type === mime
                                ? resolve(value)
                                : reject(new Error('Browser tidak dapat mengekspor format gambar yang dipilih.')),
                        mime,
                        quality,
                    ),
                );
            let blob = await encode(0.9);
            if (output.maxBytes && mime !== 'image/png') {
                for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]) {
                    if (blob.size <= output.maxBytes) break;
                    blob = await encode(quality);
                }
            }
            if (output.maxBytes && blob.size > output.maxBytes)
                throw new Error('Hasil gambar melebihi batas unggah. Kurangi area crop atau pilih gambar lain.');
            return {
                ...size,
                file: new File(
                    [blob],
                    `${filename.replace(/\.[^.]+$/, '')}.${output.extension ?? (mime === 'image/jpeg' ? 'jpg' : mime.replace('image/', ''))}`,
                    {
                        type: mime,
                    },
                ),
                state,
            };
        } finally {
            this.canvas.disabled = false;
            if (!this.destroyed) this.render();
        }
    }

    destroy() {
        this.destroyed = true;
        cancelAnimationFrame(this.changeFrame);
        cancelAnimationFrame(this.panFrame);
        if (this.wheelTimer) clearTimeout(this.wheelTimer);
        this.abort.abort();
        this.observer.disconnect();
        this.cropper.destroy();
        this.sourceElement.remove();
    }
}
