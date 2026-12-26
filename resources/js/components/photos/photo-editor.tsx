import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
    Cancel01Icon,
    ImageFlipHorizontalIcon,
    Redo03Icon,
    ReloadIcon,
    RotateTopLeftIcon,
    Tick02Icon,
    Undo03Icon,
} from '@hugeicons/core-free-icons';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    createHistory,
    fitCrop,
    initialPhotoState,
    outputDimensions,
    pushHistory,
    redoHistory,
    undoHistory,
    type CropState,
    type History,
    type PhotoOutput,
    type PhotoResult,
    type Size,
} from '@/lib/photos/editor';
import type { PhotoCropperSession } from '@/lib/photos/cropper-session';
import { EditorAction } from './editor-action';
import { RulerRangeInput } from '@/components/ui/ruler-range-input';
import { CropRatioMenu } from './crop-ratio-menu';

export type PhotoEditorProps = {
    source: File;
    output: PhotoOutput;
    initialState?: CropState;
    queueControls?: ReactNode;
    onConfirm: (result: PhotoResult) => void;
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
        [output.width, output.height, output.locked, output.shape, output.initialCoverage, output.maxBytes, output.extension, output.mime, output.ratioOnly],
    );
    const host = useRef<HTMLDivElement>(null);
    const engine = useRef<PhotoCropperSession | null>(null);
    const history = useRef<History<CropState> | null>(null);
    const initial = useRef<CropState | null>(null);
    const current = useRef<CropState | null>(null);
    const callbacks = useRef({ onConfirm, onCancel });
    useEffect(() => {
        callbacks.current = { onConfirm, onCancel };
    });
    const [state, setState] = useState<CropState | null>(null);
    const [size, setSize] = useState<Size | null>(null);
    const [error, setError] = useState('');
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [, refreshHistory] = useState(0);
    const pending = useRef(false);
    const commit = () => {
        if (!current.current || !history.current) return;
        history.current = pushHistory(history.current, current.current);
        refreshHistory((value) => value + 1);
    };
    useEffect(() => {
        let live = true;
        let session: PhotoCropperSession | null = null;
        const url = URL.createObjectURL(source);
        setReady(false);
        setError('');
        void import('@/lib/photos/cropper-session')
            .then(async ({ PhotoCropperSession }) => {
                if (!live || !host.current) return;
                session = new PhotoCropperSession(
                    host.current,
                    url,
                    output,
                    initialState,
                    (next) => {
                        if (!live) return;
                        current.current = next;
                        setState(next);
                    },
                    commit,
                );
                engine.current = session;
                const dimensions = await session.ready;
                if (!live) return;
                initial.current = initialPhotoState(dimensions, output);
                history.current = createHistory(session.state);
                setSize(dimensions);
                setReady(true);
            })
            .catch(() => {
                if (live) setError('Foto tidak dapat dibuka. Pastikan berkas gambar tidak rusak, lalu coba kembali.');
            });
        return () => {
            live = false;
            session?.destroy();
            engine.current = null;
            URL.revokeObjectURL(url);
        };
    }, [source, output, initialState, attempt]);
    const update = (next: CropState, save = true) => {
        if (!engine.current || busy) return;
        engine.current.update(next);
        if (save) commit();
    };
    const travel = (direction: 'undo' | 'redo') => {
        if (!history.current) return;
        history.current = direction === 'undo' ? undoHistory(history.current) : redoHistory(history.current);
        engine.current?.update(history.current.present);
        refreshHistory((value) => value + 1);
    };
    const dimensions = state ? outputDimensions(output, state.rect.width / state.rect.height) : output;
    const disabled = !ready || busy;
    const confirm = async () => {
        if (!engine.current || pending.current || !ready) return;
        pending.current = true;
        setBusy(true);
        setError('');
        try {
            const result = await engine.current.export(output, source.name);
            if (engine.current) callbacks.current.onConfirm(result);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Foto gagal diproses. Coba kembali.');
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };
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
            <DialogContent
                showCloseButton={false}
                className="h-dvh max-h-dvh w-full max-w-none gap-3 overflow-hidden rounded-none p-4 max-md:pt-[max(1rem,env(safe-area-inset-top))] max-md:pb-[max(1rem,env(safe-area-inset-bottom))] md:h-[min(90dvh,56rem)] md:max-h-[calc(100dvh-2rem)] md:w-[calc(100%-4rem)] md:max-w-6xl md:rounded-xl md:p-5"
            >
                <DialogTitle>Atur foto</DialogTitle>
                <DialogDescription>
                    Geser area crop atau tarik sudutnya. Putar, balik, dan atur skala sebelum menggunakan foto.
                </DialogDescription>
                {queueControls && (
                    <div inert={busy} className="shrink-0">
                        {queueControls}
                    </div>
                )}
                <div className="mt-4 grid shrink-0 grid-cols-[1fr_auto] items-center gap-2 md:grid-cols-[auto_1fr_auto]">
                    <div>
                        <EditorAction icon={Cancel01Icon} label="Tutup editor" disabled={busy} onClick={onCancel} />
                    </div>
                    <div
                        role="group"
                        aria-label="Alat crop"
                        className="col-span-2 row-start-2 flex flex-wrap items-center justify-center gap-2 md:col-span-1 md:col-start-2 md:row-start-1"
                    >
                        <EditorAction
                            icon={ReloadIcon}
                            label="Reset"
                            disabled={disabled}
                            onClick={() => {
                                if (initial.current) update(initial.current);
                            }}
                        />
                        <EditorAction
                            icon={Undo03Icon}
                            label="Undo"
                            disabled={disabled || !history.current?.past.length}
                            onClick={() => travel('undo')}
                        />
                        <EditorAction
                            icon={Redo03Icon}
                            label="Redo"
                            disabled={disabled || !history.current?.future.length}
                            onClick={() => travel('redo')}
                        />
                        <EditorAction
                            icon={RotateTopLeftIcon}
                            label="Putar kiri"
                            disabled={disabled}
                            onClick={() => {
                                if (state) update({ ...state, angle: state.angle - 90 });
                            }}
                        />
                        <EditorAction
                            icon={ImageFlipHorizontalIcon}
                            label="Balik horizontal"
                            disabled={disabled}
                            onClick={() => {
                                if (state) update({ ...state, flipped: !state.flipped });
                            }}
                        />
                        {!output.locked && (
                            <CropRatioMenu
                                aspect={state?.aspect ?? null}
                                disabled={disabled}
                                onChange={(aspect) => {
                                    if (!state || !size) return;
                                    const ratio = aspect ?? state.rect.width / state.rect.height;
                                    const width = Math.sqrt(state.rect.width * state.rect.height * ratio);
                                    const rect = { ...state.rect, width, height: width / ratio };
                                    update({ ...state, aspect, rect: fitCrop(rect, size, state) });
                                }}
                            />
                        )}
                    </div>
                    <EditorAction
                        className="col-start-2 row-start-1 md:col-start-3"
                        icon={Tick02Icon}
                        label={busy ? 'Memproses foto' : 'Terapkan'}
                        variant="default"
                        disabled={disabled}
                        onClick={() => void confirm()}
                    />
                </div>
                <div
                    className="relative min-h-24 flex-1 overflow-hidden rounded-md border border-border bg-muted"
                    aria-busy={!ready || busy}
                >
                    <div ref={host} className="absolute inset-0" />
                    {!ready && (
                        <div
                            className="absolute inset-0 flex items-center justify-center bg-muted p-4 text-center type-body-sm"
                            role="status"
                        >
                            {error ? (
                                <EditorAction
                                    icon={ReloadIcon}
                                    label="Coba buka kembali"
                                    showLabel
                                    variant="outline"
                                    onClick={() => setAttempt((value) => value + 1)}
                                />
                            ) : (
                                'Memuat foto…'
                            )}
                        </div>
                    )}
                </div>
                <div className="shrink-0 space-y-2 text-center" aria-busy={busy}>
                    {error && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <Tabs defaultValue="rotation" className="gap-1">
                        <TabsContent value="rotation">
                            <RulerRangeInput
                                label="Rotasi"
                                min={-45}
                                max={45}
                                step={0.1}
                                value={state?.rotation ?? 0}
                                format={(value) => `${Number(value.toFixed(1))}°`}
                                disabled={disabled}
                                onCommit={commit}
                                onChange={(rotation) => {
                                    if (state)
                                        update(
                                            { ...state, angle: state.angle - state.rotation + rotation, rotation },
                                            false,
                                        );
                                }}
                            />
                        </TabsContent>
                        <TabsContent value="scale">
                            <RulerRangeInput
                                label="Skala"
                                min={1}
                                max={3}
                                step={0.01}
                                value={state?.zoom ?? 1}
                                format={(value) => `${Math.round(value * 100)}%`}
                                disabled={disabled}
                                onCommit={commit}
                                onChange={(zoom) => {
                                    if (state) update({ ...state, zoom }, false);
                                }}
                            />
                        </TabsContent>
                        <TabsList className="justify-center gap-2 border-0">
                            <TabsTrigger
                                value="rotation"
                                className="rounded-full data-active:bg-secondary data-active:after:border-0"
                            >
                                Rotasi
                            </TabsTrigger>
                            <TabsTrigger
                                value="scale"
                                className="rounded-full data-active:bg-secondary data-active:after:border-0"
                            >
                                Skala
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>
                    <p className="type-caption-sm text-muted-foreground" role="status">
                        {busy ? 'Memproses foto…' : `Hasil: ${dimensions.width} × ${dimensions.height} · WebP`}
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
