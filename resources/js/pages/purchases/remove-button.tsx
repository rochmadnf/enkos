import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function RemoveButton({
    label,
    onClick,
    variant = 'ghost',
    className,
    iconClassName,
}: {
    label: string;
    onClick: () => void;
    variant?: 'ghost' | 'destructive';
    className?: string;
    iconClassName?: string;
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant={variant}
                        appearance="solid"
                        size="icon-sm"
                        className={className}
                        aria-label={label}
                        onClick={onClick}
                    />
                }
            >
                <HugeiconsIcon
                    icon={Delete02Icon}
                    className={cn(variant === 'ghost' && 'text-destructive', iconClassName)}
                    aria-hidden="true"
                />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
