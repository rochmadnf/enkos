import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipArrow, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function EditorAction({
    icon,
    label,
    showLabel = false,
    labelClassName,
    tooltipClassName,
    ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
    icon: ComponentProps<typeof HugeiconsIcon>['icon'];
    label: string;
    showLabel?: boolean;
    labelClassName?: string;
    tooltipClassName?: string;
}) {
    const text = useRef<HTMLSpanElement>(null);
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        if (!text.current) return;
        const element = text.current;
        const update = () => setVisible(showLabel && element.getBoundingClientRect().width > 1);
        const observer = new ResizeObserver(update);
        observer.observe(element);
        update();
        return () => observer.disconnect();
    }, [showLabel]);
    return (
        <Tooltip disabled={visible}>
            <TooltipTrigger
                render={<Button type="button" variant="secondary" size={showLabel ? 'default' : 'icon'} {...props} />}
                aria-label={label}
            >
                <HugeiconsIcon icon={icon} className="size-5" aria-hidden="true" />
                <span ref={text} className={showLabel ? cn('hidden md:inline', labelClassName) : 'sr-only'}>
                    {label}
                </span>
            </TooltipTrigger>
            <TooltipContent className={cn('photo-tooltip', tooltipClassName)}>
                {label}
                <TooltipArrow />
            </TooltipContent>
        </Tooltip>
    );
}
