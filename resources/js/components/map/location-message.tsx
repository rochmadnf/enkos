import { useTimeout } from 'usehooks-ts';

export type LocationFeedback = { text: string; success: boolean; request: number };

export function LocationMessage({ message, onDismiss }: { message: LocationFeedback; onDismiss: () => void }) {
    useTimeout(onDismiss, message.success ? 5000 : null);
    return (
        <p
            role="status"
            className="absolute bottom-10 left-3 z-10 max-w-56 rounded-md border border-border bg-background p-3 type-body-sm"
        >
            {message.text}
        </p>
    );
}
