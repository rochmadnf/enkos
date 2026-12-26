import type { UploadPolicies } from '@/lib/upload-policy';
import type { Auth } from '@/types/auth';
import type { MapSettings } from '@/lib/maps/initial-viewport';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        flashDataType: { toast?: { type: 'success' | 'error'; message: string } };

        sharedPageProps: {
            app: {
                name: string;
                version: string;
                map: MapSettings;
                logo_url: string | null;
                login_image_url: string | null;
                password_image_url: string | null;
            };
            auth: Auth;
            upload_policies?: UploadPolicies | null;
            [key: string]: unknown;
        };
    }
}
