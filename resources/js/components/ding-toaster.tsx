import { Toaster, toast } from '@yusufceng1z/ding-react';
import { useEffect, useRef } from 'react';
import { router } from '@inertiajs/react';
import type { FlashData } from '@inertiajs/core';
import {
    Alert02Icon,
    CancelCircleIcon,
    CheckmarkCircle02Icon,
    InformationCircleIcon,
} from '@hugeicons/core-free-icons';

export { toast };

export function DingToaster({ initialToast }: { initialToast?: FlashData['toast'] }) {
    const shownInitial = useRef(false);
    const layer = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const paths = (icon: typeof CheckmarkCircle02Icon) => icon.map(([, attributes]) => String(attributes.d));
        toast.configure({
            sound: false,
            held: 'list',
            icons: {
                success: paths(CheckmarkCircle02Icon),
                error: paths(CancelCircleIcon),
                warning: paths(Alert02Icon),
                info: [String(CheckmarkCircle02Icon[0][1].d), ...paths(InformationCircleIcon.slice(1))],
            },
        });
        if (layer.current && 'showPopover' in layer.current) layer.current.showPopover();
        function show(message: FlashData['toast']) {
            if (!message) return;
            toast[message.type](message.message, { duration: message.type === 'success' ? 5000 : 0 });
        }
        if (!shownInitial.current) {
            shownInitial.current = true;
            show(initialToast);
        }
        const offFlash = router.on('flash', (event) => show(event.detail.flash.toast));
        const offError = router.on('error', (event) => {
            // Modal failures remain beside the action because outside live regions are inert.
            if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
            const messages = Object.entries(event.detail.errors);
            const actionError = messages.find(([key]) => key === 'role' || key === 'role_id');
            const hasField = actionError && document.getElementById(actionError[0]);
            const message = actionError && !hasField ? String(actionError[1]) : 'Periksa kembali isian formulir.';
            toast.error(message, { duration: 0 });
        });
        const offNetwork = router.on('networkError', () => {
            if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
            toast.error('Koneksi gagal. Periksa jaringan Anda lalu coba kembali.', { duration: 0 });
        });
        return () => {
            offFlash();
            offError();
            offNetwork();
        };
    }, [initialToast]);
    return (
        <div ref={layer} popover="manual" className="ding-layer">
            <Toaster
                position="top-center"
                theme="light"
                labels={{ region: 'Notifikasi', dismiss: 'Tutup notifikasi' }}
            />
        </div>
    );
}
