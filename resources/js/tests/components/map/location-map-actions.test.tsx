import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ReactNode } from 'react';
import { LocationMap, type LocationMapProps } from '@/components/map/location-map';
import { MapSettingsContext } from '@/components/map/map-settings-provider';

const state = vi.hoisted(() => ({
    actions: new Map<string, () => void>(),
    drafts: [] as {
        data: Record<string, string>;
        setData: ReturnType<typeof vi.fn>;
        clearErrors: ReturnType<typeof vi.fn>;
    }[],
}));
vi.mock('@/components/ui/button', () => ({
    Button: (props: Record<string, unknown>) => {
        if (typeof props['aria-label'] === 'string')
            state.actions.set(props['aria-label'], props.onClick as () => void);
        return <button>{props.children as ReactNode}</button>;
    },
}));
vi.mock('@/components/ui/tooltip', async () => {
    const { cloneElement } = await import('react');
    return {
        Tooltip: ({ children }: { children: ReactNode }) => children,
        TooltipContent: () => null,
        TooltipTrigger: ({ render, children, ...props }: { render: React.ReactElement; children: ReactNode }) =>
            cloneElement(render, props, children),
    };
});
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: (_schema: unknown, data: Record<string, string>) => {
        const form = { data, errors: {}, setData: vi.fn(), clearErrors: vi.fn(), setError: vi.fn() };
        state.drafts.push(form);
        return { form };
    },
}));
const defaults = { center: { latitude: -0.91, longitude: 119.88 }, zoom: 8.75 };
function renderMap(extra: Partial<LocationMapProps> = {}, withDefaults = true) {
    const onChange = vi.fn();
    const onZoomChange = vi.fn();
    const props = {
        mode: 'edit' as const,
        value: { latitude: 1, longitude: 2 },
        onChange,
        onZoomChange,
        initialCenter: { latitude: 3, longitude: 4 },
        initialZoom: 17,
        ...extra,
    } as LocationMapProps;
    renderToStaticMarkup(
        <MapSettingsContext value={withDefaults ? defaults : undefined}>
            <LocationMap {...props} />
        </MapSettingsContext>,
    );
    return { onChange, onZoomChange };
}
beforeEach(() => {
    state.actions.clear();
    state.drafts = [];
});
it('resets to saved application coordinates and zoom instead of the record or initial camera', () => {
    const { onChange, onZoomChange } = renderMap();
    state.drafts[0]!.data = { latitude: '-', longitude: '' };
    state.actions.get('Reset titik')!();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(defaults.center);
    expect(onZoomChange).toHaveBeenCalledExactlyOnceWith(8.75);
    expect(state.drafts[0]!.setData).toHaveBeenCalledWith({ latitude: '-0.91', longitude: '119.88' });
    expect(state.drafts[0]!.clearErrors).toHaveBeenCalledOnce();
});
it('provides an atomic reset callback for the settings form', () => {
    const onReset = vi.fn();
    const { onChange, onZoomChange } = renderMap({ onReset });
    state.actions.get('Reset titik')!();
    expect(onReset).toHaveBeenCalledExactlyOnceWith(defaults);
    expect(onChange).not.toHaveBeenCalled();
    expect(onZoomChange).not.toHaveBeenCalled();
});
it('uses the Indonesia fallback when no application defaults are available', () => {
    const { onChange, onZoomChange } = renderMap({}, false);
    state.actions.get('Reset titik')!();
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ latitude: -2.5, longitude: 118 });
    expect(onZoomChange).toHaveBeenCalledExactlyOnceWith(4);
});
it('clears the inputs without filling the default point', () => {
    const { onChange, onZoomChange } = renderMap();
    state.actions.get('Hapus titik')!();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(onZoomChange).not.toHaveBeenCalled();
    expect(state.drafts[0]!.setData).toHaveBeenCalledWith({ latitude: '', longitude: '' });
});
it('blocks reset and clear while disabled', () => {
    const { onChange, onZoomChange } = renderMap({ disabled: true });
    state.actions.get('Reset titik')!();
    state.actions.get('Hapus titik')!();
    expect(onChange).not.toHaveBeenCalled();
    expect(onZoomChange).not.toHaveBeenCalled();
});
it('offers no point mutations in readonly mode and no clear action for required settings', () => {
    renderMap({ mode: 'readonly' });
    expect(state.actions.has('Reset titik')).toBe(false);
    expect(state.actions.has('Hapus titik')).toBe(false);
    state.actions.clear();
    renderMap({ clearable: false, required: true });
    expect(state.actions.has('Reset titik')).toBe(true);
    expect(state.actions.has('Hapus titik')).toBe(false);
});
