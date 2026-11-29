import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { Notification03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

export function AppNotifications() {
    return (
        <Popover>
            <PopoverTrigger
                render={<Button variant="ghost" size="icon" />}
                className="duration-150 hover:bg-secondary hover:no-underline active:bg-secondary aria-expanded:bg-secondary"
                aria-label="Notifikasi"
            >
                <HugeiconsIcon icon={Notification03Icon} className="size-5" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={12}>
                <PopoverTitle>Notifikasi</PopoverTitle>
                <Separator />
                <PopoverDescription className="py-6 text-center">Belum ada notifikasi</PopoverDescription>
            </PopoverContent>
        </Popover>
    );
}
