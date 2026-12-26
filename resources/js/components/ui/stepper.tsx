import type { HTMLAttributes, ReactElement } from 'react';
import { Children, createContext, isValidElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';

import { cn } from 'cn';

// Types
type StepperOrientation = 'horizontal' | 'vertical';
type StepState = 'active' | 'completed' | 'inactive' | 'loading';
type StepIndicators = {
    active?: React.ReactNode;
    completed?: React.ReactNode;
    inactive?: React.ReactNode;
    loading?: React.ReactNode;
};

interface StepperContextValue {
    activeStep: number;
    setActiveStep: (step: number) => void;
    stepsCount: number;
    orientation: StepperOrientation;
    /** Adds a trigger to the arrow keys' order; the function it returns takes
     *  it out. */
    registerTrigger: (node: HTMLButtonElement | null) => () => void;
    triggerNodes: HTMLButtonElement[];
    focusNext: (currentIdx: number) => void;
    focusPrev: (currentIdx: number) => void;
    focusFirst: () => void;
    focusLast: () => void;
    indicators: StepIndicators;
}

interface StepItemContextValue {
    step: number;
    state: StepState;
    isDisabled: boolean;
    isLoading: boolean;
}

const StepperContext = createContext<StepperContextValue | undefined>(undefined);
const StepItemContext = createContext<StepItemContextValue | undefined>(undefined);

function useStepper() {
    const ctx = useContext(StepperContext);
    if (!ctx) throw new Error('useStepper must be used within a Stepper');
    return ctx;
}

function useStepItem() {
    const ctx = useContext(StepItemContext);
    if (!ctx) throw new Error('useStepItem must be used within a StepperItem');
    return ctx;
}

interface StepperProps extends HTMLAttributes<HTMLDivElement> {
    defaultValue?: number;
    value?: number;
    onValueChange?: (value: number) => void;
    orientation?: StepperOrientation;
    indicators?: StepIndicators;
}

function Stepper({
    defaultValue = 1,
    value,
    onValueChange,
    orientation = 'horizontal',
    className,
    children,
    indicators = {},
    ...props
}: StepperProps) {
    const [activeStep, setActiveStep] = useState(defaultValue);
    const [triggerNodes, setTriggerNodes] = useState<HTMLButtonElement[]>([]);

    // Register triggers: a trigger that unmounts leaves the arrow keys' order
    const registerTrigger = useCallback((node: HTMLButtonElement | null) => {
        if (!node) return () => {};
        setTriggerNodes((prev) => (prev.includes(node) ? prev : [...prev, node]));
        return () => setTriggerNodes((prev) => prev.filter((n) => n !== node));
    }, []);

    const handleSetActiveStep = useCallback(
        (step: number) => {
            if (value === undefined) {
                setActiveStep(step);
            }
            onValueChange?.(step);
        },
        [value, onValueChange],
    );

    const currentStep = value ?? activeStep;

    // Context value, with the keyboard navigation over the registered triggers
    const contextValue = useMemo<StepperContextValue>(() => {
        const focusTrigger = (idx: number) => triggerNodes[idx]?.focus();
        return {
            activeStep: currentStep,
            setActiveStep: handleSetActiveStep,
            stepsCount: Children.toArray(children).filter(
                (child): child is ReactElement =>
                    isValidElement(child) && (child.type as { displayName?: string }).displayName === 'StepperItem',
            ).length,
            orientation,
            registerTrigger,
            focusNext: (currentIdx) => focusTrigger((currentIdx + 1) % triggerNodes.length),
            focusPrev: (currentIdx) => focusTrigger((currentIdx - 1 + triggerNodes.length) % triggerNodes.length),
            focusFirst: () => focusTrigger(0),
            focusLast: () => focusTrigger(triggerNodes.length - 1),
            triggerNodes,
            indicators,
        };
    }, [currentStep, handleSetActiveStep, children, orientation, registerTrigger, triggerNodes, indicators]);

    return (
        <StepperContext.Provider value={contextValue}>
            <div
                role="group"
                data-slot="stepper"
                className={cn('w-full', className)}
                data-orientation={orientation}
                {...props}
            >
                {children}
            </div>
        </StepperContext.Provider>
    );
}

interface StepperItemProps extends React.HTMLAttributes<HTMLDivElement> {
    step: number;
    completed?: boolean;
    disabled?: boolean;
    loading?: boolean;
}

function StepperItem({
    step,
    completed = false,
    disabled = false,
    loading = false,
    className,
    children,
    ...props
}: StepperItemProps) {
    const { activeStep } = useStepper();

    const state: StepState = completed || step < activeStep ? 'completed' : activeStep === step ? 'active' : 'inactive';

    const isLoading = loading && step === activeStep;

    return (
        <StepItemContext.Provider value={{ step, state, isDisabled: disabled, isLoading }}>
            <div
                data-slot="stepper-item"
                className={cn(
                    'group/step flex items-center justify-center not-last:flex-1 group-data-[orientation=horizontal]/stepper-nav:flex-row group-data-[orientation=vertical]/stepper-nav:flex-col',
                    className,
                )}
                data-state={state}
                {...(isLoading ? { 'data-loading': true } : {})}
                {...props}
            >
                {children}
            </div>
        </StepItemContext.Provider>
    );
}

type StepperTriggerProps = useRender.ComponentProps<'button'>;

function StepperTrigger({ className, children, tabIndex, render, ...props }: StepperTriggerProps) {
    const { state, isLoading } = useStepItem();
    const stepperCtx = useStepper();
    const { setActiveStep, activeStep, registerTrigger, triggerNodes, focusNext, focusPrev, focusFirst, focusLast } =
        stepperCtx;
    const { step, isDisabled } = useStepItem();
    const isSelected = activeStep === step;
    const id = `stepper-tab-${step}`;
    const panelId = `stepper-panel-${step}`;

    // Register this trigger for keyboard navigation. The button is state, so
    // its index is read as it renders and a new one registers in its place.
    const [button, setButton] = useState<HTMLButtonElement | null>(null);
    useEffect(() => (button ? registerTrigger(button) : undefined), [button, registerTrigger]);

    // Find our index among triggers for navigation
    const myIdx = button ? triggerNodes.indexOf(button) : -1;

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        switch (e.key) {
            case 'ArrowRight':
            case 'ArrowDown':
                e.preventDefault();
                if (myIdx !== -1 && focusNext) focusNext(myIdx);
                break;
            case 'ArrowLeft':
            case 'ArrowUp':
                e.preventDefault();
                if (myIdx !== -1 && focusPrev) focusPrev(myIdx);
                break;
            case 'Home':
                e.preventDefault();
                if (focusFirst) focusFirst();
                break;
            case 'End':
                e.preventDefault();
                if (focusLast) focusLast();
                break;
            case 'Enter':
            case ' ':
                e.preventDefault();
                setActiveStep(step);
                break;
        }
    };

    const defaultProps = {
        type: 'button' as const,
        role: 'tab',
        id,
        'aria-selected': isSelected,
        'aria-controls': panelId,
        tabIndex: typeof tabIndex === 'number' ? tabIndex : isSelected ? 0 : -1,
        'data-slot': 'stepper-trigger',
        'data-state': state,
        'data-loading': isLoading,
        className: cn(
            'inline-flex cursor-pointer items-center outline-none focus-visible:z-10 focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:pointer-events-none disabled:opacity-60',
            'gap-2.5 rounded-full',
            className,
        ),
        onClick: () => setActiveStep(step),
        onKeyDown: handleKeyDown,
        disabled: isDisabled,
        children,
    };

    return useRender<Record<string, unknown>, HTMLButtonElement>({
        defaultTagName: 'button',
        render,
        ref: setButton,
        props: mergeProps<'button'>(defaultProps, props),
    });
}

function StepperIndicator({ children, className }: React.ComponentProps<'div'>) {
    const { state, isLoading } = useStepItem();
    const { indicators } = useStepper();

    return (
        <div
            data-slot="stepper-indicator"
            data-state={state}
            className={cn(
                'relative flex size-6 shrink-0 items-center justify-center overflow-hidden border-background bg-accent text-accent-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=completed]:bg-primary data-[state=completed]:text-primary-foreground',
                'rounded-full type-caption-sm',
                className,
            )}
        >
            <div className="absolute">
                {indicators &&
                ((isLoading && indicators.loading) ||
                    (state === 'completed' && indicators.completed) ||
                    (state === 'active' && indicators.active) ||
                    (state === 'inactive' && indicators.inactive))
                    ? (isLoading && indicators.loading) ||
                      (state === 'completed' && indicators.completed) ||
                      (state === 'active' && indicators.active) ||
                      (state === 'inactive' && indicators.inactive)
                    : children}
            </div>
        </div>
    );
}

function StepperSeparator({ className }: React.ComponentProps<'div'>) {
    const { state } = useStepItem();

    return (
        <div
            data-slot="stepper-separator"
            data-state={state}
            className={cn(
                'm-0.5 rounded-sm bg-muted group-data-[orientation=horizontal]/stepper-nav:h-0.5 group-data-[orientation=horizontal]/stepper-nav:flex-1 group-data-[orientation=vertical]/stepper-nav:h-12 group-data-[orientation=vertical]/stepper-nav:w-0.5',
                className,
            )}
        />
    );
}

function StepperTitle({ children, className }: React.ComponentProps<'h3'>) {
    const { state } = useStepItem();

    return (
        <h3
            data-slot="stepper-title"
            data-state={state}
            className={cn('type-body-sm leading-none font-medium', className)}
        >
            {children}
        </h3>
    );
}

function StepperDescription({ children, className }: React.ComponentProps<'div'>) {
    const { state } = useStepItem();

    return (
        <div
            data-slot="stepper-description"
            data-state={state}
            className={cn('type-body-sm text-muted-foreground', className)}
        >
            {children}
        </div>
    );
}

function StepperNav({ children, className }: React.ComponentProps<'nav'>) {
    const { activeStep, orientation } = useStepper();

    return (
        <nav
            role="tablist"
            aria-label="Tahap pengisian"
            aria-orientation={orientation}
            data-slot="stepper-nav"
            data-state={activeStep}
            data-orientation={orientation}
            className={cn(
                'group/stepper-nav inline-flex data-[orientation=horizontal]:w-full data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col',
                className,
            )}
        >
            {children}
        </nav>
    );
}

function StepperPanel({ children, className }: React.ComponentProps<'div'>) {
    const { activeStep } = useStepper();

    return (
        <div data-slot="stepper-panel" data-state={activeStep} className={cn('w-full', className)}>
            {children}
        </div>
    );
}

interface StepperContentProps extends React.ComponentProps<'div'> {
    value: number;
    forceMount?: boolean;
}

function StepperContent({ value, forceMount, children, className }: StepperContentProps) {
    const { activeStep } = useStepper();
    const isActive = value === activeStep;

    if (!forceMount && !isActive) {
        return null;
    }

    return (
        <div
            id={`stepper-panel-${value}`}
            role="tabpanel"
            aria-labelledby={`stepper-tab-${value}`}
            data-slot="stepper-content"
            data-state={activeStep}
            className={cn('w-full', className, !isActive && forceMount && 'hidden')}
            hidden={!isActive && forceMount}
        >
            {children}
        </div>
    );
}

export {
    useStepper,
    useStepItem,
    Stepper,
    StepperItem,
    StepperTrigger,
    StepperIndicator,
    StepperSeparator,
    StepperTitle,
    StepperDescription,
    StepperPanel,
    StepperContent,
    StepperNav,
    type StepperProps,
    type StepperItemProps,
    type StepperTriggerProps,
    type StepperContentProps,
};
