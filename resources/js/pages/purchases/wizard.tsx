import type { ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Tick02Icon, ArrowRight02Icon } from '@hugeicons/core-free-icons';
import { Frame, FrameHeader, FramePanel } from '@/components/ui/frame';
import { IconTile } from '@/components/ui/icon-tile';
import {
    Stepper,
    StepperNav,
    StepperItem,
    StepperTrigger,
    StepperIndicator,
    StepperTitle,
    StepperPanel,
    StepperContent,
} from '@/components/ui/stepper';
import { purchaseSteps } from '@/schemas/purchase-workflow';

function Ring() {
    return (
        <IconTile variant="frame" size="sm" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none" className="size-4 stroke-muted-foreground" strokeWidth="1.6">
                <circle cx="8" cy="8" r="7" pathLength={44} strokeDasharray="3 1" />
            </svg>
        </IconTile>
    );
}
export function PurchaseWizard({
    direct,
    step,
    onStep,
    children,
}: {
    direct: boolean;
    step: number;
    onStep: (step: number) => void;
    children: ReactNode[];
}) {
    const steps = purchaseSteps(direct);
    return (
        <Stepper value={step} onValueChange={onStep} aria-label="Langkah pengisian pembelian" className="@container">
            <Frame stacked>
                <FrameHeader className="bg-muted">
                    <StepperNav>
                        {steps.map((title, index) => (
                            <StepperItem key={title} step={index + 1} className="min-w-0 not-last:flex-auto">
                                <StepperTrigger className="min-h-11 min-w-11 gap-2" aria-label={title}>
                                    <StepperIndicator className="size-8 overflow-visible bg-transparent data-[state=active]:bg-transparent data-[state=completed]:bg-transparent">
                                        {index + 1 < step ? (
                                            <IconTile variant="solid" size="sm" className="bg-success text-background">
                                                <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
                                            </IconTile>
                                        ) : index + 1 === step ? (
                                            <IconTile variant="solid" size="sm">
                                                {index + 1}
                                            </IconTile>
                                        ) : (
                                            <Ring />
                                        )}
                                    </StepperIndicator>
                                    <StepperTitle className="sr-only min-w-0 type-caption @min-4xl:not-sr-only">
                                        {title}
                                    </StepperTitle>
                                </StepperTrigger>
                                {index < steps.length - 1 && (
                                    <span className="hidden flex-1 justify-center px-1 sm:flex">
                                        <HugeiconsIcon
                                            icon={ArrowRight02Icon}
                                            className="size-4 shrink-0 text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                    </span>
                                )}
                            </StepperItem>
                        ))}
                    </StepperNav>
                </FrameHeader>
                <FramePanel>
                    <p className="mb-2 type-caption text-muted-foreground">
                        Langkah {step} dari {steps.length}
                    </p>
                    <h2 tabIndex={-1} id="purchase-step-title" className="mb-4 type-title-md outline-none">
                        {steps[step - 1]}
                    </h2>
                    <StepperPanel>
                        {children.map((child, index) => (
                            <StepperContent
                                forceMount
                                key={index + 1}
                                value={index + 1}
                                className="flex flex-col gap-4"
                            >
                                {child}
                            </StepperContent>
                        ))}
                    </StepperPanel>
                </FramePanel>
            </Frame>
        </Stepper>
    );
}
