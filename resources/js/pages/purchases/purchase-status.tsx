import { Badge } from '@/components/ui/badge';
import { statuses } from './components';
import type { PurchaseRecord } from './types';

export function PurchaseStatus({ record }: { record: PurchaseRecord }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Badge variant={record.status === 'closed' ? 'success-solid' : 'secondary'}>
                {record.receipt_date && !record.received_at ? 'Menunggu pengesahan' : statuses[record.status]}
            </Badge>
            {record.has_discrepancy && !record.resolved_at && (
                <Badge variant="outline" className="border-warning bg-warning/10">
                    Selisih
                </Badge>
            )}
        </div>
    );
}
