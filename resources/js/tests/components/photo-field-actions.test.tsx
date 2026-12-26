import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { PhotoField, type PhotoFieldProps } from '@/components/photos/photo-field';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { PHOTO_PRESETS } from '@/lib/photos/editor';

const { updateState } = vi.hoisted(() => ({ updateState: vi.fn() }));

vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useId: () => 'photo',
    useEffect: () => {},
    useRef: (current: unknown) => ({ current }),
    useState: (initial: unknown) => [initial, updateState],
}));
vi.mock('usehooks-ts', () => ({ useResizeObserver: () => ({ width: 256 }) }));

function descendants(node: ReactNode): ReactElement<{ children?: ReactNode; onClick?: () => void | Promise<void> }>[] {
    return Children.toArray(node).flatMap((child) => {
        if (!isValidElement<{ children?: ReactNode; onClick?: () => void | Promise<void> }>(child)) return [];
        return [child, ...descendants(child.props.children)];
    });
}

function field(props: Partial<PhotoFieldProps> = {}) {
    return descendants(
        PhotoField({
            label: 'Foto pegawai',
            value: null,
            currentUrl: '/employees/1/photo',
            output: PHOTO_PRESETS.employee,
            onChange: () => {},
            ...props,
        }),
    );
}

describe('photo field menu actions', () => {
    it('groups crop and removal in that order with a separator by default', () => {
        const elements = field();
        const items = elements.filter((element) => element.type === DropdownMenuItem);

        expect(items).toHaveLength(2);
        expect(Children.toArray(items[0].props.children)).toContain('Atur crop');
        expect(Children.toArray(items[1].props.children)).toContain('Hapus ');
        expect(elements.filter((element) => element.type === DropdownMenuSeparator)).toHaveLength(1);
    });

    it('keeps crop without removal or an empty separator when removal is prohibited', () => {
        const elements = field({ allowRemove: false });
        const items = elements.filter((element) => element.type === DropdownMenuItem);

        expect(items).toHaveLength(1);
        expect(Children.toArray(items[0].props.children)).toContain('Atur crop');
        expect(elements.filter((element) => element.type === DropdownMenuSeparator)).toHaveLength(0);
    });

    it('emits the existing null value contract when the remove menu action is selected', async () => {
        const onChange = vi.fn();
        const items = field({ onChange }).filter((element) => element.type === DropdownMenuItem);
        vi.stubGlobal('requestAnimationFrame', vi.fn());

        try {
            await items[1].props.onClick?.();

            expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('reports an asynchronous removal failure without clearing the photo value', async () => {
        const onChange = vi.fn().mockRejectedValue(new Error('Foto gagal dihapus. Coba lagi.'));
        const items = field({ onChange }).filter((element) => element.type === DropdownMenuItem);
        vi.stubGlobal('requestAnimationFrame', vi.fn());
        updateState.mockClear();

        try {
            await items[1].props.onClick?.();

            expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
            expect(updateState).toHaveBeenCalledWith('Foto gagal dihapus. Coba lagi.');
            expect(updateState).toHaveBeenLastCalledWith(false);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
