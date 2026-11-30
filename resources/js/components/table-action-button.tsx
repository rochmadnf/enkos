import type { ComponentProps } from 'react';
import { Link } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export type ActionTone = 'edit' | 'reset' | 'delete' | 'neutral';
const tones: Record<ActionTone, string> = {
    edit: 'bg-warning/10 text-warning hover:bg-warning/15 active:bg-warning/15',
    reset: 'bg-info/10 text-info hover:bg-info/15 active:bg-info/15',
    delete: 'bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/15',
    neutral: 'text-foreground hover:bg-secondary active:bg-secondary',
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
                        variant="ghost"
                        size="icon-sm"
                        render={href ? <Link href={href} /> : undefined}
                        nativeButton={!href}
                    />
                }
                aria-label={subject ? `${label} ${subject}` : label}
                className={cn('hover:no-underline', tones[tone], className)}
            >
                <HugeiconsIcon icon={icon} className="size-4" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
