import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    AspectRatioIcon,
    RectangleHorizontalIcon,
    RectangleVerticalIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EditorAction } from './editor-action';

const ratios = [
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 3],
    [5, 4],
    [16, 10],
    [16, 9],
];
export function CropRatioMenu({
    aspect,
    disabled,
    onChange,
}: {
    aspect: number | null;
    disabled: boolean;
    onChange: (ratio: number | null) => void;
}) {
    const [portrait, setPortrait] = useState(false);
    const [open, setOpen] = useState(false);
    const options = [
        { label: 'Bebas', value: null },
        ...ratios.map(([w, h]) => ({ label: portrait ? `${h}:${w}` : `${w}:${h}`, value: portrait ? h / w : w / h })),
    ];
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger render={<EditorAction icon={AspectRatioIcon} label="Rasio crop" disabled={disabled} />} />
            <PopoverContent className="w-52 gap-2 p-2" aria-label="Pilihan rasio crop">
                <div className="flex justify-center gap-2 border-b border-border pb-2">
                    <EditorAction
                        icon={RectangleHorizontalIcon}
                        label="Landscape"
                        aria-pressed={!portrait}
                        variant={!portrait ? 'secondary' : 'ghost'}
                        onClick={() => setPortrait(false)}
                    />
                    <EditorAction
                        icon={RectangleVerticalIcon}
                        label="Portrait"
                        aria-pressed={portrait}
                        variant={portrait ? 'secondary' : 'ghost'}
                        onClick={() => setPortrait(true)}
                    />
                </div>
                {options.map((option) => (
                    <Button
                        key={option.label}
                        type="button"
                        variant="ghost"
                        className="justify-start gap-3 hover:bg-accent hover:no-underline"
                        aria-pressed={aspect === option.value}
                        onClick={() => {
                            onChange(option.value);
                            setOpen(false);
                        }}
                    >
                        <span className="flex size-6 items-center justify-center" aria-hidden="true">
                            <span
                                className="inline-block max-h-5 max-w-5 rounded-sm border border-foreground bg-muted"
                                style={{
                                    width: 20 * Math.min(1, option.value ?? 1),
                                    height: 20 / Math.max(1, option.value ?? 1),
                                    borderStyle: option.value === null ? 'dashed' : 'solid',
                                }}
                            />
                        </span>
                        <span className="flex-1 text-left">{option.label}</span>
                        {aspect === option.value && (
                            <HugeiconsIcon icon={Tick02Icon} className="size-4" aria-hidden="true" />
                        )}
                    </Button>
                ))}
            </PopoverContent>
        </Popover>
    );
}
