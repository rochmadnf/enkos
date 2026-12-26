import { usePage } from '@inertiajs/react';
import { defaultUploadPolicy } from '@/lib/upload-policy';

export function useUploadPolicy(key: string) {
    const { upload_policies } = usePage().props;
    return upload_policies?.[key] ?? defaultUploadPolicy(key);
}
