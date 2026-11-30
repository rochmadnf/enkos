import { Head, usePage } from '@inertiajs/react';
import type { ComponentProps } from 'react';

export function AppHead({ title, ...props }: ComponentProps<typeof Head>) {
    const { app } = usePage().props;
    return <Head {...props} title={title ? `${title} | ${app.name}` : app.name} />;
}
