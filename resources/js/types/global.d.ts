import type { Auth } from '@/types/auth';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        flashDataType: { toast?: { type: 'success' | 'error'; message: string } };

        sharedPageProps: {
            app: {
                name: string;
                version: string;
                login_image_url: string | null;
                password_image_url: string | null;
            };
            auth: Auth;
            [key: string]: unknown;
        };
    }
}
