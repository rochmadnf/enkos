import { expect, it } from 'vite-plus/test';
import { terbilangRupiah } from '@/lib/terbilang';

it.each([
    [0, 'Nol'],
    [1, 'Satu'],
    [10, 'Sepuluh'],
    [11, 'Sebelas'],
    [15, 'Lima belas'],
    [20, 'Dua puluh'],
    [100, 'Seratus'],
    [125, 'Seratus dua puluh lima'],
    [1_000, 'Seribu'],
    [1_500, 'Seribu lima ratus'],
    [10_000, 'Sepuluh ribu'],
    [100_000, 'Seratus ribu'],
    [1_000_000, 'Satu juta'],
    [1_050_000, 'Satu juta lima puluh ribu'],
    [15_500_000, 'Lima belas juta lima ratus ribu'],
    [125_750_000, 'Seratus dua puluh lima juta tujuh ratus lima puluh ribu'],
    [1_000_000_000, 'Satu miliar'],
    [1_000_000_001, 'Satu miliar satu'],
    [1_000_000_000_000, 'Satu triliun'],
    [
        299_999_999_999_700,
        'Dua ratus sembilan puluh sembilan triliun sembilan ratus sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu tujuh ratus',
    ],
    [1_000_000_000_001_011, 'Satu kuadriliun seribu sebelas'],
] as const)('spells %i in Indonesian rupiah', (amount, words) => {
    expect(terbilangRupiah(amount)).toBe(`${words} rupiah`);
});

it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('omits invalid amount %s', (amount) => {
    expect(terbilangRupiah(amount)).toBe('');
});
