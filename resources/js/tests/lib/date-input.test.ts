import { describe, expect, it } from 'vite-plus/test';
import {
    dateInputValue,
    formatDisplayDate,
    fromLocalDate,
    maskDateInput,
    parseIsoDate,
    toLocalDate,
} from '@/lib/date-input';

describe('date-only input', () => {
    it.each(['2024-02-29', '2000-02-29', '2026-12-05', '0001-01-01'])(
        'preserves %s through local calendar dates',
        (iso) => {
            expect(fromLocalDate(toLocalDate(iso)!)).toBe(iso);
            expect(dateInputValue(formatDisplayDate(iso))).toBe(iso);
        },
    );
    it.each(['2023-02-29', '1900-02-29', '2024-04-31', '0000-01-01'])('rejects impossible date %s', (value) => {
        expect(parseIsoDate(value)).toBeNull();
    });
    it('keeps partial and invalid dates available for correction', () => {
        expect(maskDateInput('29022024')).toBe('29-02-2024');
        expect(dateInputValue('29-02-2024')).toBe('2024-02-29');
        expect(dateInputValue('31-02-2024')).toBe('31-02-2024');
        expect(dateInputValue('12-0')).toBe('12-0');
        expect(maskDateInput('12', '12-')).toBe('1');
        expect(maskDateInput('2026-12-05')).toBe('05-12-2026');
    });
});
