import { cn } from 'cn';
import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function RulerRangeInput({
    label,
    value,
    min,
    max,
    step,
    format,
    disabled,
    onChange,
    onCommit,
    className,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    format: (value: number) => string;
    disabled: boolean;
    onChange: (value: number) => void;
    onCommit: () => void;
    className?: string;
}) {
    const id = useId();
    return (
        <div
            className={cn(
                'relative mx-auto h-16 w-full max-w-96 rounded-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground',
                className,
            )}
        >
            <Label htmlFor={id} className="sr-only">
                {label}
            </Label>
            <svg
                viewBox="0 0 400 64"
                className="h-full w-full overflow-hidden text-muted-foreground"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id={`${id}-fade`}>
                        <stop offset="0" stopColor="var(--background)" />
                        <stop offset="0.15" stopColor="var(--background)" stopOpacity="0" />
                        <stop offset="0.85" stopColor="var(--background)" stopOpacity="0" />
                        <stop offset="1" stopColor="var(--background)" />
                    </linearGradient>
                </defs>
                <g transform={`translate(${-((value - min) / (max - min)) * 80} 0)`}>
                    {Array.from({ length: 61 }, (_, i) => (
                        <circle key={i} cx={i * 10 - 40} cy="38" r={i % 5 === 0 ? 2 : 0.75} fill="currentColor" />
                    ))}
                </g>
                <rect width="400" height="64" fill={`url(#${id}-fade)`} />
                <path d="M200 4 V22" stroke="currentColor" />
            </svg>
            <output
                htmlFor={id}
                className="pointer-events-none absolute top-7 left-1/2 -translate-x-1/2 bg-background px-3 type-body-sm tabular-nums"
            >
                {format(value)}
            </output>
            <Input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={disabled}
                aria-valuetext={format(value)}
                className="absolute inset-0 h-full w-full cursor-ew-resize p-0 opacity-0 disabled:cursor-default disabled:opacity-0"
                onChange={(event) => onChange(Number(event.target.value))}
                onPointerUp={onCommit}
                onPointerCancel={onCommit}
                onKeyUp={onCommit}
                onBlur={onCommit}
            />
        </div>
    );
}
