import { AuthLayoutProps } from '@/types/ui';
import { HugeiconsIcon } from '@hugeicons/react';
import { GasPipeIcon } from '@hugeicons/core-free-icons';
import { usePage } from '@inertiajs/react';

export default function AuthLayout({ children, title, description, illustration }: AuthLayoutProps) {
    const { app } = usePage().props;
    return (
        <div className="flex min-h-svh flex-col bg-background p-1 lg:flex-row">
            <main className="flex flex-1 items-center justify-center px-6 py-8 sm:px-10 lg:max-w-xl lg:px-16 lg:py-12">
                <div className="flex w-full max-w-sm flex-col gap-6">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                            <HugeiconsIcon icon={GasPipeIcon} className="size-6" aria-hidden="true" />
                        </div>
                        <span className="type-display-sm text-foreground">{app.name}</span>
                    </div>
                    <header className="flex flex-col gap-2">
                        <h1 className="type-display-xl text-foreground">{title}</h1>
                        <p className="type-body-sm text-muted-foreground">{description}</p>
                    </header>
                    {children}
                </div>
            </main>
            <div className="relative hidden flex-1 overflow-hidden rounded-xl bg-muted lg:block" aria-hidden="true">
                <img
                    src={
                        (illustration === 'login'
                            ? app.login_image_url
                            : illustration === 'password'
                              ? app.password_image_url
                              : null) ?? '/placeholder.svg'
                    }
                    alt=""
                    width={1200}
                    height={1200}
                    fetchPriority="high"
                    className="absolute inset-0 h-full w-full object-cover"
                />
            </div>
        </div>
    );
}
