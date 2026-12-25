import { useId, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import { cn } from 'cn';

export type ChartConfig = Record<string, { label?: ReactNode; color?: string }>;

function ChartContainer({
    id,
    className,
    children,
    config,
    style,
    initialDimension = { width: 320, height: 200 },
    ...props
}: ComponentProps<'div'> & {
    config: ChartConfig;
    children: ComponentProps<typeof ResponsiveContainer>['children'];
    initialDimension?: { width: number; height: number };
}) {
    const uniqueId = useId();
    const colors = Object.fromEntries(Object.entries(config).map(([key, value]) => [`--color-${key}`, value.color]));
    return (
        <div
            data-slot="chart"
            data-chart={`chart-${id ?? uniqueId.replace(/:/g, '')}`}
            className={cn(
                'flex aspect-video min-w-0 justify-center type-caption-sm [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-surface]:outline-none',
                className,
            )}
            style={{ ...colors, ...style } as CSSProperties}
            {...props}
        >
            <ResponsiveContainer initialDimension={initialDimension}>{children}</ResponsiveContainer>
        </div>
    );
}

export { ChartContainer };
