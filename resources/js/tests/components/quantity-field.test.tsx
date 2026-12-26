import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vite-plus/test';
import { QuantityField } from '@/components/quantity-field';
import { Button } from '@/components/ui/button';

it('passes the label action and preserves both stock and validation descriptions', () => {
    const html = renderToStaticMarkup(
        <QuantityField
            id="quantity"
            label="Jumlah"
            value="51"
            onValueChange={vi.fn()}
            labelAction={<Button type="button">Ambil semua</Button>}
            aria-describedby="quantity-stock"
            error="Jumlah melebihi stok."
        />,
    );
    expect(html).toContain('Ambil semua');
    expect(html).toContain('type="button"');
    expect(html).toContain('for="quantity"');
    expect(html).toContain('aria-describedby="quantity-stock quantity-error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('Jumlah melebihi stok.');
});
