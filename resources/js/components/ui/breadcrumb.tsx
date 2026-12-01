import type { ComponentProps } from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';

function Breadcrumb({ className, ...props }: ComponentProps<'nav'>) {
    return <nav aria-label="Jejak navigasi" data-slot="breadcrumb" className={cn(className)} {...props} />;
}

function BreadcrumbList({ className, ...props }: ComponentProps<'ol'>) {
    return (
        <ol
            data-slot="breadcrumb-list"
            className={cn(
                'flex flex-wrap items-center gap-1.5 type-body-sm text-muted-foreground sm:gap-2.5',
                className,
            )}
            {...props}
        />
    );
}

function BreadcrumbItem({ className, ...props }: ComponentProps<'li'>) {
    return <li data-slot="breadcrumb-item" className={cn('inline-flex items-center gap-1.5', className)} {...props} />;
}

function BreadcrumbLink({ className, render, ...props }: useRender.ComponentProps<'a'>) {
    return useRender({
        defaultTagName: 'a',
        props: mergeProps<'a'>(
            {
                className: cn(
                    'rounded-md border border-transparent outline-none hover:text-foreground hover:underline focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground',
                    className,
                ),
            },
            props,
        ),
        render,
        state: { slot: 'breadcrumb-link' },
    });
}

function BreadcrumbPage({ className, ...props }: ComponentProps<'span'>) {
    return (
        <span
            data-slot="breadcrumb-page"
            aria-current="page"
            className={cn('type-caption text-foreground', className)}
            {...props}
        />
    );
}

function BreadcrumbSeparator({ children, className, ...props }: ComponentProps<'li'>) {
    return (
        <li
            data-slot="breadcrumb-separator"
            role="presentation"
            aria-hidden="true"
            className={cn('shrink-0 [&>svg]:size-3.5', className)}
            {...props}
        >
            {children ?? <HugeiconsIcon icon={ArrowRight01Icon} aria-hidden="true" />}
        </li>
    );
}

export { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator };
