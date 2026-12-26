import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RulerRangeInput } from '@/components/ui/ruler-range-input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PhotoCropperSession } from '@/lib/photos/cropper-session';
import {
    createHistory,
    initialPhotoState,
    MAX_PHOTO_ZOOM,
    MIN_PHOTO_ZOOM,
    outputDimensions,
    PHOTO_RATIOS,
    pushHistory,
    ratioLabel,
    redoHistory,
    undoHistory,
    type CropState,
    type History,
    type PhotoOutput,
    type PhotoResult,
} from '@/lib/photos/editor';
import '../../../css/photo-editor.css';
import {
    AlignHorizontalCenterIcon,
    AlignVerticalCenterIcon,
    Cancel01Icon,
    CropIcon,
    ImageFlipHorizontalIcon,
    LoaderIcon,
    Redo02Icon,
    ReloadIcon,
    RotateTopLeftIcon,
    Tick02Icon,
    Undo02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { EditorAction } from './editor-action';

export type PhotoEditorProps = {
    source: File;
    output: PhotoOutput;
    initialState?: CropState | undefined;
    queueControls?: ReactNode;
    onConfirm: (result: PhotoResult) => void | Promise<void>;
    onCancel: () => void;
};

export function PhotoEditor(props: PhotoEditorProps) {
    return <PhotoEditorContent {...props} />;
}

function PhotoEditorContent({ source, output, initialState, onConfirm, onCancel, queueControls }: PhotoEditorProps) {
    output = useMemo(
        () => ({
            maxBytes: output.maxBytes,
            extension: output.extension,
            mime: output.mime,
            ratioOnly: output.ratioOnly,
            width: output.width,
            height: output.height,
            locked: output.locked,
            shape: output.shape,
            initialCoverage: output.initialCoverage,
        }),
        [
            output.maxBytes,
            output.width,
            output.height,
            output.locked,
            output.shape,
            output.initialCoverage,
            output.mime,
            output.ratioOnly,
            output.extension,
        ],
    );
    const hostRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<PhotoCropperSession | null>(null);
    const historyRef = useRef<History<CropState> | null>(null);
    const initialRef = useRef<CropState | null>(null);
    const currentRef = useRef<CropState | null>(null);
    const callbacksRef = useRef({ onConfirm, onCancel });
    useEffect(() => {
        callbacksRef.current = { onConfirm, onCancel };
    });
    const [state, setState] = useState<CropState | null>(null);
    const [error, setError] = useState('');
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [orientation, setOrientation] = useState('landscape');
    const [attempt, setAttempt] = useState(0);
    const [, refreshHistory] = useReducer((value: number) => value + 1, 0);
    const pendingRef = useRef(false);
    const commit = () => {
        engineRef.current?.flush();
        if (!currentRef.current || !historyRef.current) return;
        historyRef.current = pushHistory(historyRef.current, currentRef.current);
        refreshHistory();
    };
    useEffect(() => {
        let live = true;
        let session: PhotoCropperSession | null = null;
        const url = URL.createObjectURL(source);
        setReady(false);
        setError('');
        void import('@/lib/photos/cropper-session')
            .then(async ({ PhotoCropperSession }) => {
                if (!live || !hostRef.current) return;
                session = new PhotoCropperSession(
                    hostRef.current,
                    url,
                    output,
                    initialState,
                    (next) => {
                        if (!live) return;
                        currentRef.current = next;
                        setState(next);
                    },
                    commit,
                );
                engineRef.current = session;
                const dimensions = await session.ready;
                if (!live) return;
                initialRef.current = initialPhotoState(dimensions, output);
                historyRef.current = createHistory(session.state);
                setReady(true);
            })
            .catch(() => {
                if (live) {
                    const message = 'Foto tidak dapat dibuka. Pastikan berkas gambar tidak rusak, lalu coba kembali.';
                    setError(message);
                }
            });
        return () => {
            live = false;
            session?.destroy();
            engineRef.current = null;
            URL.revokeObjectURL(url);
        };
    }, [source, output, initialState, attempt]);
    const update = (next: CropState, save = true) => {
        if (!engineRef.current || busy) return;
        engineRef.current.update(next);
        if (save) commit();
    };
    const travel = (direction: 'undo' | 'redo') => {
        engineRef.current?.commitPending();
        if (!historyRef.current) return;
        historyRef.current = direction === 'undo' ? undoHistory(historyRef.current) : redoHistory(historyRef.current);
        engineRef.current?.update(historyRef.current.present);
        engineRef.current?.flush();
        refreshHistory();
    };
    const dimensions = state
        ? outputDimensions(output, state.aspect ?? state.rect.width / state.rect.height, state.aspect !== null)
        : output;
    const disabled = !ready || busy;
    const confirm = async () => {
        if (!engineRef.current || pendingRef.current || !ready) return;
        pendingRef.current = true;
        setBusy(true);
        setError('');
        try {
            const result = await engineRef.current.export(output, source.name);
            if (engineRef.current) await callbacksRef.current.onConfirm(result);
        } catch (reason) {
            const message = reason instanceof Error ? reason.message : 'Foto gagal diproses. Coba kembali.';
            setError(message);
        } finally {
            pendingRef.current = false;
            setBusy(false);
        }
    };
    const resetAction = (
        <EditorAction
            icon={ReloadIcon}
            label="Atur ulang"
            variant="ghost"
            className="photo-editor-icon"
            tooltipClassName="photo-editor-tooltip"
            disabled={disabled}
            onClick={() => {
                if (initialRef.current) update(initialRef.current);
            }}
        />
    );
    const historyActions = (
        <>
            <EditorAction
                icon={Undo02Icon}
                label="Urungkan"
                variant="ghost"
                className="photo-editor-icon"
                tooltipClassName="photo-editor-tooltip"
                disabled={disabled || !historyRef.current?.past.length}
                onClick={() => travel('undo')}
            />
            <EditorAction
                icon={Redo02Icon}
                label="Ulangi"
                variant="ghost"
                className="photo-editor-icon"
                tooltipClassName="photo-editor-tooltip"
                disabled={disabled || !historyRef.current?.future.length}
                onClick={() => travel('redo')}
            />
        </>
    );
    return (
        <Dialog
            open
            disablePointerDismissal
            onOpenChange={(open, details) => {
                if (!open) {
                    if (busy) details.cancel();
                    else onCancel();
                }
            }}
        >
            <DialogContent showCloseButton={false} className="photo-editor">
                <DialogDescription className="sr-only">
                    Geser area crop atau tarik sudutnya. Putar, balik, dan atur skala sebelum menggunakan foto.
                </DialogDescription>
                <header className="photo-editor-header">
                    <div className="flex items-center gap-2">
                        <EditorAction
                            icon={Cancel01Icon}
                            label="Tutup"
                            showLabel
                            labelClassName="inline"
                            variant="ghost"
                            className="photo-editor-close"
                            disabled={busy}
                            onClick={onCancel}
                        />
                        <div className="hidden md:block">{resetAction}</div>
                    </div>
                    <DialogTitle className="photo-editor-title">Atur foto</DialogTitle>
                    <div role="group" aria-label="Riwayat crop" className="photo-editor-history hidden md:flex">
                        {historyActions}
                    </div>
                    <EditorAction
                        icon={busy ? LoaderIcon : Tick02Icon}
                        label={busy ? 'Memproses' : 'Terapkan'}
                        showLabel
                        labelClassName="inline"
                        className="photo-editor-apply"
                        aria-busy={busy}
                        disabled={disabled}
                        onClick={() => void confirm()}
                    />
                </header>
                {queueControls && (
                    <div className="shrink-0 px-4 pb-2" inert={busy}>
                        {queueControls}
                    </div>
                )}
                <div role="group" aria-label="Alat crop" className="photo-editor-toolbar">
                    <div
                        role="group"
                        aria-label="Riwayat crop"
                        className="photo-editor-group photo-editor-mobile-history"
                    >
                        {resetAction}
                        {historyActions}
                    </div>
                    <span className="photo-editor-divider photo-editor-mobile-divider" aria-hidden="true" />
                    <div role="group" aria-label="Transformasi foto" className="photo-editor-group">
                        <EditorAction
                            icon={RotateTopLeftIcon}
                            label="Putar kiri"
                            showLabel
                            variant="ghost"
                            className="photo-editor-tool photo-editor-rotate"
                            tooltipClassName="photo-editor-tooltip"
                            disabled={disabled}
                            onClick={() => {
                                const current = engineRef.current?.state;
                                if (current) update({ ...current, angle: current.angle - 90 });
                            }}
                        />
                        <EditorAction
                            icon={ImageFlipHorizontalIcon}
                            label="Balik horizontal"
                            showLabel
                            variant="ghost"
                            className="photo-editor-tool photo-editor-flip"
                            tooltipClassName="photo-editor-tooltip"
                            disabled={disabled}
                            onClick={() => {
                                const current = engineRef.current?.state;
                                if (current) update({ ...current, flipped: !current.flipped });
                            }}
                        />
                    </div>
                    <div role="group" aria-label="Rasio crop" className="photo-editor-group">
                        <Popover
                            onOpenChange={(open) => {
                                if (open) setOrientation((state?.aspect ?? 1) < 1 ? 'portrait' : 'landscape');
                            }}
                        >
                            <PopoverTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="photo-editor-ratio"
                                        disabled={disabled}
                                    />
                                }
                            >
                                <HugeiconsIcon icon={CropIcon} className="size-5" aria-hidden="true" />
                                {output.locked || output.ratioOnly
                                    ? `Rasio ${ratioLabel(output.width / output.height)} · Terkunci`
                                    : 'Rasio'}
                            </PopoverTrigger>
                            <PopoverContent className="photo-field-popup photo-editor-ratio-menu" collisionPadding={8}>
                                <PopoverTitle>Rasio</PopoverTitle>
                                {output.locked || output.ratioOnly ? (
                                    <p>Rasio {ratioLabel(output.width / output.height)} dikunci oleh Batas Unggah.</p>
                                ) : (
                                    <>
                                        <RadioGroup
                                            aria-label="Orientasi rasio"
                                            value={orientation}
                                            onValueChange={(value) => setOrientation(String(value))}
                                            className="flex gap-4"
                                        >
                                            {['landscape', 'portrait'].map((value) => (
                                                <label key={value} className="flex items-center gap-2">
                                                    <RadioGroupItem value={value} />
                                                    {value === 'landscape' ? 'Lanskap' : 'Potret'}
                                                </label>
                                            ))}
                                        </RadioGroup>
                                        <RadioGroup
                                            aria-label="Pilihan rasio"
                                            value={ratioLabel(state?.aspect ?? null)}
                                            onValueChange={(value) => {
                                                const parts = String(value).split(':').map(Number);
                                                engineRef.current?.setAspect(
                                                    value === 'Bebas' ? null : parts[0]! / parts[1]!,
                                                );
                                            }}
                                        >
                                            {[
                                                null,
                                                ...PHOTO_RATIOS.map(([width, height]) =>
                                                    orientation === 'portrait' ? height / width : width / height,
                                                ),
                                                ...(state?.aspect &&
                                                !PHOTO_RATIOS.some(
                                                    ([w, h]) =>
                                                        Math.abs(
                                                            (orientation === 'portrait' ? h / w : w / h) -
                                                                state.aspect!,
                                                        ) < 1e-8,
                                                )
                                                    ? [state.aspect]
                                                    : []),
                                            ].map((aspect) => (
                                                <label
                                                    key={ratioLabel(aspect)}
                                                    className="flex min-h-8 cursor-pointer items-center gap-3"
                                                >
                                                    <span
                                                        className="flex size-7 items-center justify-center"
                                                        aria-hidden="true"
                                                    >
                                                        <span
                                                            className="block border border-current"
                                                            style={{
                                                                width: aspect === null ? 24 : 24 * Math.min(1, aspect),
                                                                height: aspect === null ? 18 : 24 / Math.max(1, aspect),
                                                                borderStyle: aspect === null ? 'dashed' : 'solid',
                                                            }}
                                                        />
                                                    </span>
                                                    <span className="flex-1">{ratioLabel(aspect)}</span>
                                                    <RadioGroupItem value={ratioLabel(aspect)} />
                                                </label>
                                            ))}
                                        </RadioGroup>
                                    </>
                                )}
                            </PopoverContent>
                        </Popover>
                    </div>
                    <span className="photo-editor-divider" aria-hidden="true" />
                    <div role="group" aria-label="Posisi kotak crop" className="photo-editor-group">
                        <EditorAction
                            icon={AlignHorizontalCenterIcon}
                            label="Tengah horizontal"
                            showLabel
                            variant="ghost"
                            className="photo-editor-tool photo-editor-align"
                            tooltipClassName="photo-editor-tooltip"
                            disabled={disabled || !state || Math.abs(state.rect.x + state.rect.width / 2) < 1e-5}
                            onClick={() => engineRef.current?.center('horizontal')}
                        />
                        <EditorAction
                            icon={AlignVerticalCenterIcon}
                            label="Tengah vertikal"
                            showLabel
                            variant="ghost"
                            className="photo-editor-tool photo-editor-align"
                            tooltipClassName="photo-editor-tooltip"
                            disabled={disabled || !state || Math.abs(state.rect.y + state.rect.height / 2) < 1e-5}
                            onClick={() => engineRef.current?.center('vertical')}
                        />
                    </div>
                </div>
                <div className="photo-editor-stage" aria-busy={!ready || busy}>
                    <div ref={hostRef} className="absolute inset-0" />
                    {!ready && (
                        <div className="photo-editor-loading" role="status">
                            {error ? (
                                <EditorAction
                                    icon={ReloadIcon}
                                    label="Coba buka kembali"
                                    showLabel
                                    labelClassName="inline"
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() => {
                                        setReady(false);
                                        setError('');
                                        setAttempt((value) => value + 1);
                                    }}
                                />
                            ) : (
                                'Memuat foto…'
                            )}
                        </div>
                    )}
                    {ready && <p className="photo-editor-hint">Geser kotak atau tarik sudutnya</p>}
                </div>
                {error && (
                    <p className="photo-editor-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="photo-editor-adjustments" aria-busy={busy}>
                    <Tabs defaultValue="scale" className="photo-editor-tabs">
                        <TabsContent value="rotation">
                            <RulerRangeInput
                                className="photo-editor-ruler"
                                label="Rotasi"
                                min={-45}
                                max={45}
                                step={0.1}
                                value={state?.rotation ?? 0}
                                format={(value) => `${Number(value.toFixed(1))}°`}
                                disabled={disabled}
                                onCommit={commit}
                                onChange={(rotation) => {
                                    const current = engineRef.current?.state;
                                    if (current)
                                        update(
                                            {
                                                ...current,
                                                angle: current.angle - current.rotation + rotation,
                                                rotation,
                                            },
                                            false,
                                        );
                                }}
                            />
                        </TabsContent>
                        <TabsContent value="scale">
                            <RulerRangeInput
                                className="photo-editor-ruler"
                                label="Skala"
                                min={MIN_PHOTO_ZOOM}
                                max={MAX_PHOTO_ZOOM}
                                step={0.01}
                                value={state?.zoom ?? 1}
                                format={(value) => `${Math.round(value * 100)}%`}
                                disabled={disabled}
                                onCommit={commit}
                                onChange={(zoom) => {
                                    const current = engineRef.current?.state;
                                    if (current) update({ ...current, zoom }, false);
                                }}
                            />
                        </TabsContent>
                        <TabsList className="photo-editor-tab-list">
                            <TabsTrigger value="rotation" className="photo-editor-tab">
                                Rotasi
                            </TabsTrigger>
                            <TabsTrigger value="scale" className="photo-editor-tab">
                                Skala
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>
                    <p className="photo-editor-output" role="status">
                        {busy
                            ? 'Memproses foto…'
                            : `Hasil: ${dimensions.width} × ${dimensions.height} · ${(output.mime ?? 'image/webp').replace('image/', '').toUpperCase()}`}
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
