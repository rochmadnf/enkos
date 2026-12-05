import { useEffect, useRef, type ComponentProps } from 'react';
import { DayPicker, type DayButtonProps } from 'react-day-picker';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';

function CalendarDayButton({ day, modifiers, className, ...props }: DayButtonProps) {
    const ref = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);
    return (
        <Button
            ref={ref}
            type="button"
            variant="secondary"
            size="icon"
            data-day={day.date.getDate()}
            className={cn(
                'size-10 rounded-full border-transparent bg-transparent type-body-sm hover:bg-accent max-md:size-11 pointer-coarse:size-11',
                modifiers.selected && 'bg-foreground text-background hover:bg-foreground',
                className,
            )}
            {...props}
        />
    );
}

export function Calendar({ className, classNames, components, ...props }: ComponentProps<typeof DayPicker>) {
    return (
        <DayPicker
            className={cn('w-fit p-4 type-body-sm max-sm:px-0', className)}
            classNames={{
                months: 'relative flex flex-col gap-4',
                month: 'flex flex-col gap-4',
                month_caption: 'flex min-h-11 items-center justify-center',
                dropdowns: 'flex min-w-0 items-center justify-center gap-2',
                dropdown_root: 'relative min-h-11 rounded-md focus-within:ring-1 focus-within:ring-foreground',
                dropdown: 'absolute inset-0 cursor-pointer opacity-0',
                caption_label: 'flex min-h-11 items-center gap-1 rounded-md border border-input px-3 py-2 type-caption',
                nav: 'flex justify-between gap-2',
                month_grid: 'w-full border-collapse',
                weekday: 'pb-2 type-caption-sm text-muted-foreground',
                day: 'p-0 text-center',
                today: '[&_button]:border-foreground',
                outside: 'text-muted-foreground',
                disabled: 'opacity-50',
                hidden: 'invisible',
                ...classNames,
            }}
            components={{
                DayButton: CalendarDayButton,
                PreviousMonthButton: ({ children, ...buttonProps }) => (
                    <Button type="button" variant="secondary" size="icon" {...buttonProps}>
                        {children}
                    </Button>
                ),
                NextMonthButton: ({ children, ...buttonProps }) => (
                    <Button type="button" variant="secondary" size="icon" {...buttonProps}>
                        {children}
                    </Button>
                ),
                Chevron: ({ orientation }) => (
                    <HugeiconsIcon
                        icon={
                            orientation === 'left'
                                ? ArrowLeft01Icon
                                : orientation === 'right'
                                  ? ArrowRight01Icon
                                  : ArrowDown01Icon
                        }
                        className="size-4"
                        aria-hidden="true"
                    />
                ),
                ...components,
            }}
            {...props}
        />
    );
}
