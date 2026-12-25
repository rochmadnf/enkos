import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { TrendingDownIcon, TrendingUpIcon } from '@hugeicons/core-free-icons';
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceLine,
    Tooltip,
    XAxis,
    YAxis,
    usePlotArea,
    useXAxisInverseScale,
} from 'recharts';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    formatPrice,
    formatPriceDate,
    preparePriceChart,
    priceAt,
    priceDelta,
    priceDomain,
    priceSeries,
    togglePriceSeries,
    type PriceKey,
    type PriceRange,
    type PriceRecord,
} from '@/lib/product-price-history';

const chartConfig = Object.fromEntries(
    priceSeries.map((series) => [series.key, { label: series.label, color: series.color }]),
) satisfies ChartConfig;
const ranges = [
    { value: '3', label: '3 bulan' },
    { value: '6', label: '6 bulan' },
    { value: 'all', label: 'Semua' },
] as const;

function PriceChange({ value, previous }: { value: number; previous?: number }) {
    const difference = priceDelta(value, previous);
    if (difference === null) return null;
    const rising = difference > 0;
    return (
        <p
            className={`mt-1 flex flex-wrap items-center justify-end gap-x-1 type-caption-sm ${rising ? 'text-success' : 'text-destructive'}`}
        >
            <span className="inline-flex items-center gap-1">
                <HugeiconsIcon
                    icon={rising ? TrendingUpIcon : TrendingDownIcon}
                    className="size-4"
                    aria-hidden="true"
                />
                {rising ? 'Naik' : 'Turun'}
            </span>
            <span className="whitespace-nowrap tabular-nums">{formatPrice(Math.abs(difference))}</span>
        </p>
    );
}

function PriceTable({ record, previous }: { record: PriceRecord; previous?: PriceRecord }) {
    const rows = [
        { label: 'Refill', keys: ['refillPangkalan', 'refillEcer'] },
        { label: 'Tabung + Gas', keys: ['tabungGasPangkalan', 'tabungGasEcer'] },
    ] as const;
    return (
        <div className="overflow-x-auto">
            <Table>
                <caption className="sr-only">Harga tabung gas dan perubahan dari catatan sebelumnya</caption>
                <TableHeader>
                    <TableRow>
                        <TableHead>
                            <span className="sr-only">Jenis harga</span>
                        </TableHead>
                        <TableHead className="text-right type-caption">Pangkalan</TableHead>
                        <TableHead className="text-right type-caption">Ecer</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow key={row.label}>
                            <TableHead scope="row" className="type-caption">
                                {row.label}
                            </TableHead>
                            {row.keys.map((key) => (
                                <TableCell key={key} className="text-right align-top">
                                    <span className="whitespace-nowrap tabular-nums">{formatPrice(record[key])}</span>
                                    <PriceChange value={record[key]} previous={previous?.[key]} />
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}

type ChartPointer = { x: number; y: number; width: number; height: number };

function PricePointer({
    onInspect,
    onLeave,
}: {
    onInspect: (timestamp: number, pointer: ChartPointer) => void;
    onLeave: () => void;
}) {
    const plot = usePlotArea();
    const inverse = useXAxisInverseScale();
    if (!plot || !inverse) return null;
    const inspect = (event: PointerEvent<SVGRectElement>) => {
        const svg = event.currentTarget.ownerSVGElement;
        const matrix = svg?.getScreenCTM();
        if (!svg || !matrix) return;
        const point = svg.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const local = point.matrixTransform(matrix.inverse());
        const value = inverse(local.x);
        const timestamp = value instanceof Date ? value.getTime() : Number(value);
        if (Number.isFinite(timestamp))
            onInspect(timestamp, {
                x: local.x,
                y: local.y,
                width: svg.clientWidth,
                height: svg.clientHeight,
            });
    };
    return (
        <rect
            {...plot}
            fill="transparent"
            aria-hidden="true"
            style={{ touchAction: 'pan-y' }}
            onPointerMove={inspect}
            onPointerDown={inspect}
            onPointerLeave={onLeave}
            onPointerCancel={onLeave}
        />
    );
}

export function ProductPriceHistory({
    records,
    asOf,
    timeZone,
}: {
    records: PriceRecord[];
    asOf: string;
    timeZone: string;
}) {
    const [mode, setMode] = useState('list');
    const [visibleCount, setVisibleCount] = useState(3);
    const [openRecords, setOpenRecords] = useState<number[]>(records.length ? [records[records.length - 1].id] : []);
    const [range, setRange] = useState<PriceRange>('all');
    const [visibleSeries, setVisibleSeries] = useState<PriceKey[]>(priceSeries.map((series) => series.key));
    const [inspectedTime, setInspectedTime] = useState<number | null>(null);
    const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number } | null>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<HTMLDivElement>(null);
    const instructionsId = useId();
    const detailsId = useId();
    const chart = useMemo(() => preparePriceChart(records, range, asOf, timeZone), [records, range, asOf, timeZone]);
    const time = Math.max(chart.start, Math.min(chart.end, inspectedTime ?? chart.end));
    const selected = priceAt(chart.timeline, time);
    const domain = priceDomain(chart.points, visibleSeries);
    const inspect = (timestamp: number, pointer: ChartPointer) => {
        setInspectedTime(timestamp);
        const width = Math.min(tooltipRef.current?.offsetWidth ?? 256, pointer.width);
        const height = tooltipRef.current?.offsetHeight ?? 160;
        setTooltipPosition({
            x: Math.max(
                0,
                Math.min(
                    pointer.x + width + 16 > pointer.width ? pointer.x - width - 16 : pointer.x + 16,
                    pointer.width - width,
                ),
            ),
            y: Math.max(
                0,
                Math.min(
                    pointer.y + height + 16 > pointer.height ? pointer.y - height - 16 : pointer.y + 16,
                    pointer.height - height,
                ),
            ),
        });
    };
    const inspectWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || !chart.points.length) return;
        event.preventDefault();
        const index = chart.points.findLastIndex((point) => point.timestamp <= time);
        const next =
            event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? chart.points.length - 1
                  : index + (event.key === 'ArrowLeft' ? -1 : 1);
        const timestamp = chart.points[Math.max(0, Math.min(chart.points.length - 1, next))].timestamp;
        const width = chartRef.current?.clientWidth ?? 320;
        inspect(timestamp, {
            x: 64 + ((timestamp - chart.start) / (chart.end - chart.start)) * (width - 76),
            y: 12,
            width,
            height: chartRef.current?.clientHeight ?? 200,
        });
    };

    return (
        <Tabs value={mode} onValueChange={(value) => setMode(String(value))} className="min-w-0 gap-4">
            <TabsList aria-label="Tampilan harga tabung gas">
                <TabsTrigger value="list">Daftar</TabsTrigger>
                <TabsTrigger value="chart">Grafik</TabsTrigger>
            </TabsList>
            <TabsContent value="list">
                {!records.length ? (
                    <p className="py-8 text-center type-body-sm text-muted-foreground">Belum ada data harga</p>
                ) : (
                    <div className="flex flex-col gap-4">
                        <Accordion value={openRecords} onValueChange={setOpenRecords}>
                            {[...records]
                                .reverse()
                                .slice(0, visibleCount)
                                .map((record, index) => (
                                    <AccordionItem key={record.id} value={record.id} className="relative">
                                        {index === 0 && (
                                            <span
                                                data-slot="current-price-indicator"
                                                aria-hidden="true"
                                                className="pointer-events-none absolute top-2 right-2 flex size-2.5"
                                            >
                                                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75 motion-reduce:animate-none" />
                                                <span className="relative inline-flex size-2.5 rounded-full bg-success" />
                                            </span>
                                        )}
                                        <AccordionTrigger>
                                            <span className="flex min-w-0 flex-col gap-1">
                                                <span className="type-title-sm">
                                                    {index === 0 ? 'Harga berlaku' : 'Harga sebelumnya'}
                                                </span>
                                                <span className="type-body-sm text-muted-foreground">
                                                    {formatPriceDate(record.effectiveAt, timeZone)} · {record.updatedBy}
                                                </span>
                                            </span>
                                        </AccordionTrigger>
                                        <AccordionContent className="max-md:px-0">
                                            <PriceTable
                                                record={record}
                                                previous={records[records.length - index - 2]}
                                            />
                                        </AccordionContent>
                                    </AccordionItem>
                                ))}
                        </Accordion>
                        {visibleCount < records.length && (
                            <Button
                                variant="outline"
                                className="self-center"
                                onClick={() => setVisibleCount((count) => count + 3)}
                            >
                                Muat lebih banyak
                            </Button>
                        )}
                    </div>
                )}
            </TabsContent>
            <TabsContent value="chart">
                {mode !== 'chart' ? null : !records.length ? (
                    <p className="py-8 text-center type-body-sm text-muted-foreground">Belum ada data harga</p>
                ) : (
                    <div className="flex min-w-0 flex-col gap-4">
                        <div
                            role="group"
                            aria-label="Rentang waktu grafik"
                            className="flex flex-wrap gap-2 md:self-end"
                        >
                            {ranges.map((item) => (
                                <Button
                                    key={item.value}
                                    variant={range === item.value ? 'secondary' : 'outline'}
                                    aria-pressed={range === item.value}
                                    onClick={() => {
                                        setRange(item.value);
                                        setInspectedTime(null);
                                        setTooltipPosition(null);
                                    }}
                                >
                                    {item.label}
                                </Button>
                            ))}
                        </div>
                        {visibleSeries.length > 0 ? (
                            <>
                                <p id={instructionsId} className="type-body-sm text-muted-foreground">
                                    Arahkan kursor atau sentuh grafik. Gunakan tombol panah kiri dan kanan saat grafik
                                    difokuskan untuk menelusuri harga.
                                </p>
                                <div
                                    ref={chartRef}
                                    tabIndex={0}
                                    role="group"
                                    aria-label="Grafik riwayat harga tabung gas"
                                    aria-describedby={`${instructionsId} ${detailsId}`}
                                    onKeyDown={inspectWithKeyboard}
                                    onBlur={() => setTooltipPosition(null)}
                                    className="min-w-0 rounded-md border border-transparent outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground"
                                >
                                    <ChartContainer
                                        config={chartConfig}
                                        className="aspect-video min-h-64 w-full md:aspect-3/1"
                                    >
                                        <LineChart
                                            accessibilityLayer={false}
                                            data={chart.points}
                                            margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
                                        >
                                            <CartesianGrid
                                                vertical={false}
                                                stroke="var(--border)"
                                                pointerEvents="none"
                                            />
                                            <XAxis
                                                dataKey="timestamp"
                                                type="number"
                                                scale="time"
                                                domain={[chart.start, chart.end]}
                                                allowDataOverflow
                                                tickFormatter={(value: number) =>
                                                    formatPriceDate(value, timeZone, true)
                                                }
                                                minTickGap={32}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                domain={domain}
                                                allowDataOverflow
                                                tickFormatter={(value: number) =>
                                                    `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(value / 1000)} rb`
                                                }
                                                width={64}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            {priceSeries
                                                .filter((series) => visibleSeries.includes(series.key))
                                                .map((series) => (
                                                    <Line
                                                        key={series.key}
                                                        dataKey={series.key}
                                                        name={series.label}
                                                        type="linear"
                                                        stroke={`var(--color-${series.key})`}
                                                        strokeDasharray={series.dash}
                                                        strokeWidth={2}
                                                        dot={false}
                                                        activeDot={false}
                                                        isAnimationActive={false}
                                                        pointerEvents="none"
                                                    />
                                                ))}
                                            <ReferenceLine
                                                x={time}
                                                stroke="var(--foreground)"
                                                strokeDasharray="3 3"
                                                pointerEvents="none"
                                            />
                                            <PricePointer
                                                onInspect={inspect}
                                                onLeave={() => setTooltipPosition(null)}
                                            />
                                            <Tooltip
                                                active={tooltipPosition !== null}
                                                cursor={false}
                                                isAnimationActive={false}
                                                wrapperStyle={{
                                                    maxWidth: '100%',
                                                    pointerEvents: 'none',
                                                    visibility: tooltipPosition ? 'visible' : 'hidden',
                                                    transform: tooltipPosition
                                                        ? `translate(${tooltipPosition.x}px, ${tooltipPosition.y}px)`
                                                        : undefined,
                                                }}
                                                content={() => (
                                                    <div
                                                        ref={tooltipRef}
                                                        className="flex w-64 max-w-full flex-col gap-2 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-float"
                                                        aria-hidden="true"
                                                    >
                                                        <p className="min-h-10 type-caption">
                                                            {formatPriceDate(time, timeZone)}
                                                        </p>
                                                        {selected ? (
                                                            <dl className="flex flex-col gap-2">
                                                                {priceSeries
                                                                    .filter((series) =>
                                                                        visibleSeries.includes(series.key),
                                                                    )
                                                                    .map((series) => (
                                                                        <div
                                                                            key={series.key}
                                                                            className="flex items-baseline justify-between gap-4 type-caption-sm"
                                                                        >
                                                                            <dt>{series.label}</dt>
                                                                            <dd className="shrink-0 type-caption-sm tabular-nums">
                                                                                {formatPrice(selected[series.key])}
                                                                            </dd>
                                                                        </div>
                                                                    ))}
                                                            </dl>
                                                        ) : (
                                                            <p className="type-body-sm text-muted-foreground">
                                                                Belum ada harga yang berlaku pada tanggal ini.
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            />
                                        </LineChart>
                                    </ChartContainer>
                                </div>
                            </>
                        ) : (
                            <div
                                role="status"
                                className="flex min-h-64 items-center justify-center rounded-xl border border-border p-4 text-center type-body-sm text-muted-foreground"
                            >
                                Pilih garis harga yang ingin ditampilkan
                            </div>
                        )}
                        <div role="group" aria-label="Garis harga yang ditampilkan" className="grid grid-cols-2 gap-4">
                            {priceSeries.map((series) => (
                                <Label
                                    key={series.key}
                                    className={`min-h-11 min-w-0 cursor-pointer gap-2 rounded-md border px-3 py-2 type-body-sm hover:bg-accent ${visibleSeries.includes(series.key) ? 'border-transparent bg-secondary' : 'border-border bg-background'}`}
                                >
                                    <svg viewBox="0 0 24 8" className="h-2 w-6 shrink-0" aria-hidden="true">
                                        <line
                                            x1={0}
                                            y1={4}
                                            x2={24}
                                            y2={4}
                                            stroke={series.color}
                                            strokeDasharray={series.dash}
                                            strokeWidth={2}
                                        />
                                    </svg>
                                    <span className="min-w-0 flex-1 type-body-sm wrap-break-word">{series.label}</span>
                                    <Checkbox
                                        checked={visibleSeries.includes(series.key)}
                                        onCheckedChange={() => {
                                            setVisibleSeries((current) => togglePriceSeries(current, series.key));
                                            setInspectedTime(null);
                                            setTooltipPosition(null);
                                        }}
                                        className="rounded-full"
                                        indicator={<span className="size-2 rounded-full bg-current" />}
                                    />
                                </Label>
                            ))}
                        </div>
                        {visibleSeries.length > 0 && (
                            <div id={detailsId} role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                                <p className="type-caption">{formatPriceDate(time, timeZone)}</p>
                                {selected ? (
                                    <dl className="grid gap-4 md:grid-cols-2">
                                        {priceSeries
                                            .filter((series) => visibleSeries.includes(series.key))
                                            .map((series) => (
                                                <div
                                                    key={series.key}
                                                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 type-body-sm"
                                                >
                                                    <dt>{series.label}</dt>
                                                    <dd className="type-caption tabular-nums">
                                                        {formatPrice(selected[series.key])}
                                                    </dd>
                                                </div>
                                            ))}
                                    </dl>
                                ) : (
                                    <p className="type-body-sm text-muted-foreground">
                                        Belum ada harga yang berlaku pada tanggal ini.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </TabsContent>
        </Tabs>
    );
}
