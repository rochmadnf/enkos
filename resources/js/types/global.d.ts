import type { Auth } from '@/types/auth';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        flashDataType: { toast?: { type: 'success' | 'error'; message: string } };

        sharedPageProps: {
            app: {
                name: string;
                version: string;
            };
            auth: Auth;
            [key: string]: unknown;
        };
    }
}
