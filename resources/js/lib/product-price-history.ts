export type PriceRecord = {
    id: number;
    effectiveAt: string;
    updatedBy: string;
    refillPangkalan: number;
    refillEcer: number;
    tabungGasPangkalan: number;
    tabungGasEcer: number;
};

export const priceSeries = [
    { key: 'refillPangkalan', label: 'Refill pangkalan', color: 'var(--info)', dash: undefined },
    { key: 'refillEcer', label: 'Refill ecer', color: 'var(--success)', dash: '6 3' },
    { key: 'tabungGasPangkalan', label: 'Tabung + Gas pangkalan', color: 'var(--primary)', dash: '2 3' },
    { key: 'tabungGasEcer', label: 'Tabung + Gas ecer', color: 'var(--luxe)', dash: '8 3 2 3' },
] as const;
export type PriceKey = (typeof priceSeries)[number]['key'];
export type PriceRange = '3' | '6' | 'all';
export type PricePoint = PriceRecord & { timestamp: number };

export const formatPrice = (value: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
        .format(value)
        .replace(/\s/g, '');

export function formatPriceDate(value: number | string, timeZone: string, short = false): string {
    return new Intl.DateTimeFormat('id-ID', {
        timeZone,
        day: 'numeric',
        month: short ? 'short' : 'long',
        ...(short ? {} : { year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }),
    }).format(new Date(value));
}

export function priceDelta(value: number, previous?: number): number | null {
    return previous === undefined || value === previous ? null : value - previous;
}

export function priceTimeline(records: PriceRecord[]): PricePoint[] {
    const result: PricePoint[] = [];
    for (const record of [...records].sort(
        (a, b) => Date.parse(a.effectiveAt) - Date.parse(b.effectiveAt) || a.id - b.id,
    )) {
        const point = { ...record, timestamp: Date.parse(record.effectiveAt) };
        if (result.at(-1)?.timestamp === point.timestamp) result[result.length - 1] = point;
        else result.push(point);
    }
    return result;
}

export function priceAt(points: PricePoint[], timestamp: number): PricePoint | undefined {
    let low = 0;
    let high = points.length;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (points[middle].timestamp <= timestamp) low = middle + 1;
        else high = middle;
    }
    return points[low - 1];
}

function zonedParts(timestamp: number, timeZone: string): Record<string, number> {
    return Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hourCycle: 'h23',
        })
            .formatToParts(timestamp)
            .filter((part) => part.type !== 'literal')
            .map((part) => [part.type, Number(part.value)]),
    );
}

function monthsBefore(timestamp: number, months: number, timeZone: string): number {
    const parts = zonedParts(timestamp, timeZone);
    const target = new Date(Date.UTC(parts.year, parts.month - 1 - months, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    const wallTime = Date.UTC(
        target.getUTCFullYear(),
        target.getUTCMonth(),
        Math.min(parts.day, lastDay),
        parts.hour,
        parts.minute,
        parts.second,
    );
    let instant = wallTime;
    for (let attempt = 0; attempt < 2; attempt++) {
        const zone = zonedParts(instant, timeZone);
        const offset = Date.UTC(zone.year, zone.month - 1, zone.day, zone.hour, zone.minute, zone.second) - instant;
        instant = wallTime - offset;
    }
    return instant;
}

export function preparePriceChart(records: PriceRecord[], range: PriceRange, asOf: string, timeZone: string) {
    const timestamp = Date.parse(asOf);
    const timeline = priceTimeline(records).filter((point) => point.timestamp <= timestamp);
    const start =
        range === 'all' ? (timeline[0]?.timestamp ?? timestamp) : monthsBefore(timestamp, Number(range), timeZone);
    const end = Math.max(timestamp, start + 1);
    const anchor = priceAt(timeline, start);
    const points = timeline.filter((point) => point.timestamp > start && point.timestamp <= end);
    if (anchor) points.unshift({ ...anchor, timestamp: start });
    const last = points.at(-1);
    if (last && last.timestamp < end) points.push({ ...last, timestamp: end });
    return { points, timeline, start, end };
}

export function togglePriceSeries(visible: PriceKey[], key: PriceKey): PriceKey[] {
    if (!visible.includes(key)) return [...visible, key];
    return visible.filter((item) => item !== key);
}

export function priceDomain(points: PricePoint[], visible: PriceKey[]): [number, number] {
    let minimum = Infinity;
    let maximum = -Infinity;
    for (const point of points) {
        for (const key of visible) {
            minimum = Math.min(minimum, point[key]);
            maximum = Math.max(maximum, point[key]);
        }
    }
    if (!Number.isFinite(minimum)) return [0, 1000];
    const padding = Math.max((maximum - minimum) * 0.1, maximum * 0.02, 1000);
    return [Math.max(0, minimum - padding), maximum + padding];
}
