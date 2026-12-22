import { expect, it } from 'vite-plus/test';
import { deliveryTimestamp } from '@/lib/delivery-time';
it('retains original seconds and milliseconds when only report quantities are corrected', () => {
    const actual = new Date(2026, 11, 22, 14, 30, 42, 789).toISOString();
    expect(deliveryTimestamp('2026-12-22T14:30', actual)).toBe(actual);
});
it('uses the explicitly corrected actual time when the owner changes it', () => {
    const actual = new Date(2026, 11, 22, 14, 30, 42, 789).toISOString();
    expect(deliveryTimestamp('2026-12-22T14:31', actual)).toBe(new Date(2026, 11, 22, 14, 31).toISOString());
});
it('records a new driver report from the local time entered on the device', () => {
    expect(deliveryTimestamp('2026-12-22T14:30')).toBe(new Date(2026, 11, 22, 14, 30).toISOString());
});
