import { describe, expect, it } from 'vite-plus/test';
import {
    filterDigits,
    filterDecimal,
    filterPositiveDecimal,
    filterSignedDecimal,
    filterPhone,
    filterDate,
    filterPercentage,
    filterCurrency,
} from '@/lib/input-filters';

describe('numeric input filters', () => {
    it.each([
        ['12abc34', '1234'],
        ['00012 tabung', '00012'],
        ['abc', ''],
        ['', ''],
        ['999999999999999999999', '999999999999999999999'],
    ])('keeps digits from %s without numeric coercion', (value, expected) => {
        expect(filterDigits(value)).toBe(expected);
    });

    it('preserves the separators supported by each decimal field', () => {
        expect(filterDecimal('ukuran 5,5 kg')).toBe('5,5');
        expect(filterDecimal('12.5kg')).toBe('12.5');
        expect(filterSignedDecimal('-2.5abc')).toBe('-2.5');
        expect(filterPositiveDecimal('17.25zoom')).toBe('17.25');
        expect(filterPercentage('125.5persen%')).toBe('125.5%');
    });

    it('preserves phone leading zeroes, country codes and supported formatting', () => {
        expect(filterPhone('HP +62 (812) 3456-7890abc')).toBe(' +62 (812) 3456-7890');
        expect(filterPhone('08abc1234')).toBe('081234');
    });

    it('retains the date mask and ISO separators', () => {
        expect(filterDate('24ab-12cd-2026ef')).toBe('24-12-2026');
        expect(filterDate('2026-12-24')).toBe('2026-12-24');
    });

    it.each([
        ['Rp 12abc34', '1234'],
        ['-Rp 1.500.000', '-1.500.000'],
        ['Rp -1500', '-1500'],
        ['1k', '1'],
        ['Rp 1.500.000,50', '1.500.000,50'],
        ['abc', ''],
    ])('cleans currency %s while retaining punctuation for integer validation', (value, expected) => {
        expect(filterCurrency(value)).toBe(expected);
    });
});
