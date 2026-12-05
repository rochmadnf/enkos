import type { InferOutput } from 'valibot';
import { ListingSchema } from '@/schemas/listing';
import { validate } from '@/lib/validation';

export type OptionQuery = { keyword: string; page: number };
export type OptionRoute = (query: InferOutput<typeof ListingSchema>) => string;
export type OptionPage<T> = { data: T[]; current_page: number; last_page: number };

export async function loadRemoteOptions<T>(
    route: OptionRoute,
    query: OptionQuery,
    signal?: AbortSignal,
): Promise<OptionPage<T>> {
    const parsed = validate(ListingSchema, query);
    if (!parsed.success) throw new Error(Object.values(parsed.errors)[0]);
    const response = await fetch(route(parsed.data), { signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Daftar pilihan gagal dimuat. Silakan coba lagi.');
    const result: { data: T[]; meta: { current_page: number; last_page: number } } = await response.json();
    return { data: result.data, current_page: result.meta.current_page, last_page: result.meta.last_page };
}
