import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { Button, buttonVariants } from '@/components/ui/button';

describe('button appearance defaults', () => {
    it('defaults warning to solid while preserving an explicit soft appearance', () => {
        expect(buttonVariants({ variant: 'warning' })).toBe(
            buttonVariants({ variant: 'warning', appearance: 'solid' }),
        );
        expect(buttonVariants({ variant: 'warning' })).not.toBe(
            buttonVariants({ variant: 'warning', appearance: 'soft' }),
        );
    });

    it.each(['success', 'info', 'destructive'])('keeps %s soft by default', (variant) => {
        expect(buttonVariants({ variant })).toBe(buttonVariants({ variant, appearance: 'soft' }));
    });

    it.each([undefined, 'soft', 'solid'])('shares the helper default with Button for appearance %s', (appearance) => {
        const html = renderToStaticMarkup(
            <Button variant="warning" appearance={appearance}>
                Ubah
            </Button>,
        );
        const classes = html
            .match(/class="([^"]+)"/)?.[1]
            .replaceAll('&amp;', '&')
            .replaceAll('&#x27;', "'");
        expect(classes).toBe(buttonVariants({ variant: 'warning', appearance }));
        expect(html).not.toContain('appearance=');
    });
});
