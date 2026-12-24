import { filterPercentage } from '@/lib/input-filters';
import { useEffect, useId, useRef, useState } from 'react';
import { MinusSignIcon, PlusSignIcon, ArrowShrink01Icon } from '@hugeicons/core-free-icons';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { EditorAction } from './editor-action';
import type { Size } from '@/lib/photos/editor';
import {
    clampViewerPan,
    fitViewerImage,
    parseViewerZoom,
    stepViewerZoom,
    MIN_VIEWER_ZOOM,
    MAX_VIEWER_ZOOM,
    type ViewerPan,
} from '@/lib/photos/viewer';

type View = { natural: Size; viewport: Size; zoom: number; pan: ViewerPan };

export type PhotoViewerProps = { src: string; alt: string; onClose: () => void };

export function PhotoViewer({ src, alt, onClose }: PhotoViewerProps) {
    const errorId = useId();
    const [stageElement, setStageElement] = useState<HTMLDivElement | null>(null);
    const toolbar = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<View>({
        natural: { width: 0, height: 0 },
        viewport: { width: 0, height: 0 },
        zoom: 100,
        pan: { x: 0, y: 0 },
    });
    const [draft, setDraft] = useState('100%');
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState('');
    const [imageFailed, setImageFailed] = useState(false);
    const [dragging, setDragging] = useState(false);
    const drag = useRef<{ pointerId: number; x: number; y: number; pan: ViewerPan } | null>(null);
    const fit = fitViewerImage(view.natural, view.viewport);
    const pan = clampViewerPan(view.pan, fit, view.viewport, view.zoom);
    const ready = fit.width > 0 && fit.height > 0 && !imageFailed;
    const canPan =
        ready &&
        ((fit.width * view.zoom) / 100 > view.viewport.width || (fit.height * view.zoom) / 100 > view.viewport.height);

    useEffect(() => {
        const element = stageElement;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => {
            drag.current = null;
            setDragging(false);
            setView((current) => {
                const viewport = {
                    width: Math.max(0, entry.contentRect.width - 48),
                    height: Math.max(0, entry.contentRect.height - 48),
                };
                return {
                    ...current,
                    viewport,
                    pan: clampViewerPan(current.pan, fitViewerImage(current.natural, viewport), viewport, current.zoom),
                };
            });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [stageElement]);

    const endDrag = () => {
        drag.current = null;
        setDragging(false);
    };
    const zoomTo = (zoom: number) => {
        endDrag();
        setView((current) => ({
            ...current,
            zoom,
            pan: clampViewerPan(current.pan, fitViewerImage(current.natural, current.viewport), current.viewport, zoom),
        }));
        setError('');
    };
    const toolClassName =
        'text-background hover:bg-background/15 hover:text-background hover:no-underline focus-visible:border-background focus-visible:ring-background';

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                showCloseButton={false}
                initialFocus={() => toolbar.current}
                finalFocus={false}
                className="top-0 left-0 h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-none border-0 bg-foreground p-0 text-background md:p-0"
            >
                <DialogTitle className="sr-only">Lihat Layar Penuh</DialogTitle>
                <DialogDescription className="sr-only">
                    Atur zoom antara 10% dan 500%. Geser gambar yang diperbesar. Tekan Escape untuk keluar. Escape pada
                    input zoom membatalkan perubahan.
                </DialogDescription>
                <div
                    ref={setStageElement}
                    data-slot="photo-viewer-stage"
                    className="relative min-h-0 flex-1 overflow-hidden select-none"
                    style={{
                        touchAction: canPan ? 'none' : 'auto',
                        cursor: canPan ? (dragging ? 'grabbing' : 'grab') : undefined,
                    }}
                    onPointerDown={(event) => {
                        if (
                            event.button !== 0 ||
                            !canPan ||
                            !(event.target instanceof Element) ||
                            !event.target.closest('[data-slot="photo-viewer-image"]')
                        )
                            return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, pan };
                        setDragging(true);
                    }}
                    onPointerMove={(event) => {
                        const start = drag.current;
                        if (!start || start.pointerId !== event.pointerId) return;
                        const next = clampViewerPan(
                            { x: start.pan.x + event.clientX - start.x, y: start.pan.y + event.clientY - start.y },
                            fit,
                            view.viewport,
                            view.zoom,
                        );
                        setView((current) => ({ ...current, pan: next }));
                    }}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onLostPointerCapture={endDrag}
                >
                    {!ready && !imageFailed && (
                        <p role="status" className="absolute inset-0 flex items-center justify-center type-body-sm">
                            Memuat gambar…
                        </p>
                    )}
                    {imageFailed && (
                        <p role="alert" className="absolute inset-0 flex items-center justify-center type-body-sm">
                            Gambar gagal dimuat. Tutup dan coba kembali.
                        </p>
                    )}
                    <img
                        data-slot="photo-viewer-image"
                        src={src}
                        alt={alt}
                        draggable={false}
                        className="absolute top-1/2 left-1/2 max-w-none object-contain"
                        style={{
                            width: ready ? (fit.width * view.zoom) / 100 : 1,
                            height: ready ? (fit.height * view.zoom) / 100 : 1,
                            visibility: ready ? 'visible' : 'hidden',
                            transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
                        }}
                        onLoad={(event) => {
                            const image = event.currentTarget;
                            setImageFailed(false);
                            setView((current) => ({
                                ...current,
                                natural: { width: image.naturalWidth, height: image.naturalHeight },
                            }));
                        }}
                        onError={() => setImageFailed(true)}
                    />
                </div>
                {error && (
                    <p
                        id={errorId}
                        role="alert"
                        className="absolute right-4 bottom-20 left-4 text-center type-body-sm text-background"
                    >
                        {error}
                    </p>
                )}
                <div
                    ref={toolbar}
                    role="toolbar"
                    aria-label="Penampil gambar"
                    tabIndex={-1}
                    className="mx-auto flex shrink-0 items-center gap-1 rounded-xl border border-background/20 bg-foreground p-1 outline-none"
                    style={{ marginBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
                >
                    <EditorAction
                        icon={MinusSignIcon}
                        label="Perkecil"
                        className={toolClassName}
                        variant="ghost"
                        disabled={!ready || view.zoom <= MIN_VIEWER_ZOOM}
                        onClick={() => zoomTo(stepViewerZoom(view.zoom, -1))}
                    />
                    <Input
                        aria-label="Persentase zoom"
                        aria-invalid={!!error}
                        aria-describedby={error ? errorId : undefined}
                        inputMode="decimal"
                        filterValue={filterPercentage}
                        disabled={!ready}
                        value={editing ? draft : `${view.zoom}%`}
                        className="w-20 border-transparent bg-transparent px-1 text-center text-background focus-visible:border-background focus-visible:ring-background"
                        onFocus={(event) => {
                            setDraft(`${view.zoom}%`);
                            setEditing(true);
                            event.currentTarget.select();
                        }}
                        onChange={(event) => {
                            setDraft(event.target.value);
                            setError('');
                        }}
                        onBlur={() => {
                            setEditing(false);
                            setDraft(`${view.zoom}%`);
                            setError('');
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                setEditing(false);
                                setDraft(`${view.zoom}%`);
                                setError('');
                                toolbar.current?.focus();
                            }
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                const zoom = parseViewerZoom(draft);
                                if (zoom === null) {
                                    setError('Masukkan zoom antara 10% dan 500%.');
                                    return;
                                }
                                zoomTo(zoom);
                                setDraft(`${zoom}%`);
                            }
                        }}
                    />
                    <EditorAction
                        icon={PlusSignIcon}
                        label="Perbesar"
                        className={toolClassName}
                        variant="ghost"
                        disabled={!ready || view.zoom >= MAX_VIEWER_ZOOM}
                        onClick={() => zoomTo(stepViewerZoom(view.zoom, 1))}
                    />
                    <Separator
                        orientation="vertical"
                        className="mx-1 self-center bg-background/25 data-vertical:h-5 data-vertical:self-center"
                    />
                    <EditorAction
                        icon={ArrowShrink01Icon}
                        label="Keluar Layar Penuh"
                        className={toolClassName}
                        variant="ghost"
                        onClick={onClose}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
