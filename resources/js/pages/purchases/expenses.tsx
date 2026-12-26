import * as v from 'valibot';
import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { PurchaseExpenseSchema } from '@/schemas/purchase-workflow';
import { FieldError } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { store } from '@/routes/purchases/expenses';
import { show as financeShow } from '@/routes/finance';
import { ExpenseEditor } from './expense-editor';
import { Confirmation, money, formatDate } from './components';
import type { PurchaseRecord } from './types';
const ExpenseSubmissionSchema = v.object({
    expenses: v.pipe(
        v.array(PurchaseExpenseSchema),
        v.minLength(1, 'Tambahkan minimal satu pengeluaran.'),
        v.maxLength(100, 'Maksimal 100 pengeluaran.'),
    ),
});
export function PurchaseExpenses({ record }: { record: PurchaseRecord }) {
    const { auth } = usePage().props;
    const { form, submit } = useValibotForm(ExpenseSubmissionSchema, { expenses: [] });
    const [confirm, setConfirm] = useState(false),
        [failure, setFailure] = useState('');
    const rows = record.expenses ?? [];
    const total = rows
        .filter((row) => row.transaction_id && !row.voided)
        .reduce((sum, row) => sum + Number(row.amount), 0);
    return (
        <div className="flex flex-col gap-4">
            <p className="type-title-md">Total pengeluaran disahkan {money(total)}</p>
            {!rows.length && <p className="type-body-sm text-muted-foreground">Belum ada pengeluaran tambahan.</p>}
            {rows.map((row) => (
                <Frame stacked key={row.id}>
                    <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                        <FrameTitle>{row.category.name}</FrameTitle>
                        <Badge variant={row.voided ? 'destructive' : row.transaction_id ? 'success' : 'secondary'}>
                            {row.voided ? 'Dibatalkan' : row.transaction_id ? 'Disahkan' : 'Rencana biaya'}
                        </Badge>
                    </FrameHeader>
                    <FramePanel className="flex flex-col gap-2">
                        <p className="type-body-sm">
                            {formatDate(row.occurred_date)} · {row.account.name} ·{' '}
                            {row.method === 'cash' ? 'Tunai' : 'Transfer'}
                        </p>
                        <p className="type-title-md">{money(row.amount)}</p>
                        <p className="type-body-sm break-words">{row.note}</p>
                        {row.transaction_id && auth.can['finance.view'] && (
                            <Button
                                variant="outline"
                                className="self-start"
                                nativeButton={false}
                                render={<Link href={financeShow(row.transaction_id)} />}
                            >
                                Lihat pencatatan Keuangan
                            </Button>
                        )}
                    </FramePanel>
                </Frame>
            ))}
            {record.status === 'draft' ? (
                <p className="type-body-sm text-muted-foreground">
                    Rencana biaya belum mengurangi kas. Ubah draf untuk memperbarui biaya, lalu sahkan pembelian.
                </p>
            ) : (
                auth.can['finance.expenses.create'] &&
                auth.can['finance.view'] && (
                    <form
                        noValidate
                        aria-busy={form.processing}
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            setConfirm(true);
                        }}
                    >
                        <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                            <h3 className="type-title-md">Catat biaya susulan</h3>
                            <ExpenseEditor
                                value={form.data.expenses}
                                onChange={(expenses) => form.setData('expenses', expenses)}
                                errors={form.errors}
                            />
                            {failure && (
                                <p role="alert" className="type-body-sm text-destructive">
                                    {failure}
                                </p>
                            )}
                            {form.errors.expenses && <FieldError>{form.errors.expenses}</FieldError>}
                            <Button type="submit" disabled={form.processing} className="self-start">
                                Sahkan pengeluaran
                            </Button>
                        </fieldset>
                        <Confirmation
                            open={confirm}
                            title="Sahkan pengeluaran tambahan?"
                            description="Kas berkurang sesuai pengeluaran yang dicatat. Status pembelian tetap."
                            busy={form.processing}
                            onClose={() => setConfirm(false)}
                            onConfirm={() => {
                                setFailure('');
                                submit('post', store.url(record.id), {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        form.reset();
                                        setConfirm(false);
                                    },
                                    onError: () => setConfirm(false),
                                    onNetworkError: () => {
                                        setConfirm(false);
                                        setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                                        return false;
                                    },
                                });
                            }}
                        />
                    </form>
                )
            )}
        </div>
    );
}
