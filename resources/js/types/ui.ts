import type { ReactNode, ComponentProps } from 'react';
import type { Link } from '@inertiajs/react';

export type BreadcrumbItem = { title: string; href: ComponentProps<typeof Link>['href']; permission?: string };

export type AppLayoutProps = {
    children: ReactNode;
    title?: string;
    breadcrumbs?: BreadcrumbItem[];
};

export type AuthLayoutProps = {
    children?: ReactNode;
    name?: string;
    title?: string;
    description?: string;
    illustration?: 'login' | 'password';
    centered?: boolean;
};
