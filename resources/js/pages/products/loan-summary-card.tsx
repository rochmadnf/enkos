import { StockIllustration } from '@/components/product-stat-illustration';
import { Cylinder01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Card, CardContent } from '@/components/ui/card';

type Props = {
    label: string;
    illustration?: 'borrowed' | 'lent';
    balance: { filled: number; empty: number };
};

const quantity = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function LoanSummaryCard({ label, balance, illustration }: Props) {
    const total = balance.filled + balance.empty;
    const filledPercentage = total > 0 ? (balance.filled / total) * 100 : 0;

    return (
        <Card role="group" aria-label={label} className="min-w-0">
            <CardContent className="@container gap-3">
                <div className="flex min-h-10 items-start justify-between gap-2 @max-[8rem]:flex-col">
                    <p className="min-w-0 type-body-sm wrap-break-word text-muted-foreground">{label}</p>
                    {illustration ? (
                        <StockIllustration kind={illustration} />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                        >
                            <HugeiconsIcon icon={Cylinder01Icon} className="size-5" />
                        </span>
                    )}
                </div>
                <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 pb-1">
                    <span
                        className={`min-w-0 type-display-lg break-all tabular-nums ${total === 0 ? 'text-muted-foreground' : 'text-foreground'}`}
                    >
                        {quantity(total)}
                    </span>
                    <span className="type-body-sm text-muted-foreground">tabung</span>
                </p>
                <div
                    role="meter"
                    aria-label="Proporsi tabung isi"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(filledPercentage * 10) / 10}
                    aria-valuetext={`${quantity(balance.filled)} isi dari ${quantity(total)} tabung`}
                    className={`h-1 overflow-hidden rounded-full ${total === 0 ? 'bg-muted' : 'bg-muted-soft'}`}
                >
                    {balance.filled > 0 && (
                        <span className="block h-full bg-success" style={{ width: `${filledPercentage}%` }} />
                    )}
                </div>
                <dl className="flex justify-between gap-2 type-caption-sm">
                    {[
                        { name: 'Isi', count: balance.filled, color: 'bg-success' },
                        { name: 'Kosong', count: balance.empty, color: 'bg-muted-soft' },
                    ].map(({ name, count, color }) => (
                        <div key={name} className="flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-1">
                            <dt className="flex items-center gap-1 text-muted-foreground">
                                <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${color}`} />
                                {name}
                            </dt>
                            <dd className="min-w-0 break-all text-foreground tabular-nums">
                                <strong>{quantity(count)}</strong>
                            </dd>
                        </div>
                    ))}
                </dl>
            </CardContent>
        </Card>
    );
}
