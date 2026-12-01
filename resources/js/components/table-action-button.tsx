import type { ComponentProps } from 'react';
import { Link } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export type ActionTone = 'edit' | 'reset' | 'delete' | 'neutral';
const variants: Record<ActionTone, ComponentProps<typeof Button>['variant']> = {
    edit: 'warning',
    reset: 'info',
    delete: 'destructive',
    neutral: 'ghost',
};
export function TableActionButton({
    icon,
    label,
    subject,
    tone = 'neutral',
    href,
    className,
    ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'render'> & {
    icon: ComponentProps<typeof HugeiconsIcon>['icon'];
    label: string;
    subject?: string;
    tone?: ActionTone;
    href?: ComponentProps<typeof Link>['href'];
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        {...props}
                        variant={variants[tone]}
                        appearance="soft"
                        size="icon-sm"
                        render={href ? <Link href={href} /> : undefined}
                        nativeButton={!href}
                    />
                }
                aria-label={subject ? `${label} ${subject}` : label}
                className={cn(
                    'hover:no-underline',
                    tone === 'neutral' && 'hover:bg-secondary active:bg-secondary',
                    className,
                )}
            >
                <HugeiconsIcon icon={icon} className="size-4" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
