import { IconTile } from '@/components/ui/icon-tile';
import { useId } from 'react';
import { cn } from 'cn';
import borrowed from '@/components/illustrations/product-stats/borrowed.svg?raw';
import capital from '@/components/illustrations/product-stats/capital.svg?raw';
import damaged from '@/components/illustrations/product-stats/damaged.svg?raw';
import empty from '@/components/illustrations/product-stats/empty.svg?raw';
import filled from '@/components/illustrations/product-stats/filled.svg?raw';
import lent from '@/components/illustrations/product-stats/lent.svg?raw';
import transit from '@/components/illustrations/product-stats/transit.svg?raw';

const artwork = Object.fromEntries(
    Object.entries({ filled, empty, damaged, transit, borrowed, lent, capital }).map(([kind, source]) => [
        kind,
        source.replace(/^<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, ''),
    ]),
);

export type ProductStatIllustrationKind = 'filled' | 'empty' | 'damaged' | 'transit' | 'borrowed' | 'lent' | 'capital';

export function ProductStatIllustration({
    kind,
    className,
}: {
    kind: ProductStatIllustrationKind;
    className?: string;
}) {
    const id = useId();

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 128 128"
            width="32"
            height="32"
            className={cn('pointer-events-none size-8 shrink-0', className)}
            aria-hidden="true"
            focusable="false"
            data-product-stat={kind}
            dangerouslySetInnerHTML={{ __html: artwork[kind].replaceAll('product-stat-', `${id}-`) }}
        />
    );
}

const illustrationBackgrounds = {
    filled: 'bg-primary/15',
    empty: 'bg-foreground/10',
    damaged: 'bg-destructive/15',
    transit: 'bg-info/15',
    borrowed: 'bg-success/15',
    lent: 'bg-luxe/10',
    capital: 'bg-warning/20',
} satisfies Record<ProductStatIllustrationKind, string>;

export function StockIllustration({
    kind,
    size = 'default',
}: {
    kind: ProductStatIllustrationKind;
    size?: 'default' | 'lg';
}) {
    return (
        <IconTile
            className={cn(
                'border-0',
                size === 'lg' ? 'size-16 rounded-xl [&_svg]:size-12' : 'rounded [&_svg]:size-8',
                illustrationBackgrounds[kind],
            )}
            aria-hidden="true"
        >
            <ProductStatIllustration kind={kind} />
        </IconTile>
    );
}
