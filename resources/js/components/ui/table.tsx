import type { ComponentProps } from 'react';
import { cn } from 'cn';
export function Table({ className, ...props }: ComponentProps<'table'>) {
    return <table className={cn('w-full caption-bottom type-body-sm', className)} {...props} />;
}
export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
    return (
        <thead
            className={cn(
                'border-b border-border-strong bg-primary text-primary-foreground [&_tr:hover]:bg-primary',
                className,
            )}
            {...props}
        />
    );
}
export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
    return <tbody className={cn('divide-y divide-border', className)} {...props} />;
}
export function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
    return <tfoot className={cn('border-t border-border-strong bg-secondary type-caption', className)} {...props} />;
}
export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
    return <tr className={cn('hover:bg-accent', className)} {...props} />;
}
export function TableHead({ className, ...props }: ComponentProps<'th'>) {
    return <th scope="col" className={cn('px-3 py-3 text-left type-title-md text-inherit', className)} {...props} />;
}
export function TableCell({ className, ...props }: ComponentProps<'td'>) {
    return <td className={cn('px-3 py-3', className)} {...props} />;
}
