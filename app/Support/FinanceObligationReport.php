<?php

namespace App\Support;

use App\Models\MasterData\Sale;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class FinanceObligationReport
{
    public function documents(string $asOf): Builder
    {
        $transactions = DB::table('finance_transactions')->whereNull('voided_at')->whereDate('occurred_date', '<=', $asOf)
            ->selectRaw("finance_obligation_id, SUM(CASE WHEN kind = 'loan_principal' THEN amount ELSE 0 END) as disbursed, SUM(CASE WHEN kind = 'settlement' THEN amount ELSE 0 END) as paid")
            ->groupBy('finance_obligation_id');
        $obligations = DB::table('finance_obligations as o')
            ->leftJoin('partners as p', 'p.id', '=', 'o.partner_id')
            ->leftJoin('finance_parties as f', 'f.id', '=', 'o.finance_party_id')
            ->leftJoinSub($transactions, 't', 't.finance_obligation_id', '=', 'o.id')
            ->whereDate('o.document_date', '<=', $asOf)
            ->selectRaw("o.uuid as id, NULL as sale_number, NULL as sale_channel, COALESCE(p.uuid, f.uuid) as party_id, COALESCE(p.name, f.name) as party, o.kind, o.reference, DATE(o.document_date) as date, DATE(o.due_date) as due_date, o.amount, CASE WHEN o.is_opening = 1 OR o.kind IN ('supplier', 'receivable') THEN o.amount ELSE COALESCE(t.disbursed, 0) END as principal, COALESCE(t.paid, 0) as paid, CASE WHEN o.kind IN ('loan_given', 'loan_received') AND o.is_opening = 0 THEN 1 ELSE 0 END as can_disburse");
        $sales = Sale::query()->select('sales.*')
            ->addSelect(['returned_total' => DB::table('sale_returns')->selectRaw('COALESCE(SUM(total), 0)')->whereColumn('sale_id', 'sales.id')->whereDate('return_date', '<=', $asOf),
                'received_total' => DB::table('cash_movements')->whereNull('superseded_at')->selectRaw('COALESCE(SUM(amount), 0)')->whereColumn('sale_id', 'sales.id')->whereDate('occurred_date', '<=', $asOf)])
            ->whereNotNull('partner_id')->whereDate('delivered_at', '<=', $asOf);
        $saleDocuments = DB::query()->fromSub($sales->toBase(), 's')->join('partners as p', 'p.id', '=', 's.partner_id')
            ->selectRaw("s.uuid as id, s.id as sale_number, s.channel as sale_channel, p.uuid as party_id, p.name as party, 'sales_receivable' as kind, s.uuid as reference, DATE(s.delivered_at) as date, DATE(s.due_date) as due_date, s.total as amount, CAST(s.total AS SIGNED) - CAST(s.returned_total AS SIGNED) as principal, s.received_total as paid, 0 as can_disburse");
        $documents = DB::query()->fromSub($obligations->unionAll($saleDocuments), 'documents')
            ->selectRaw('documents.*, CASE WHEN principal > paid THEN principal - paid ELSE 0 END as outstanding');

        return DB::query()->fromSub($documents, 'balances')->selectRaw("balances.*, CASE WHEN can_disburse = 1 AND principal = 0 THEN 'undisbursed' WHEN outstanding = 0 THEN 'settled' WHEN paid > 0 THEN 'partial' ELSE 'unpaid' END as status");
    }

    /** @param array<string,mixed> $filters */
    public function filtered(string $asOf, array $filters): Builder
    {
        $query = DB::query()->fromSub($this->documents($asOf), 'filtered');
        if ($kind = $filters['kind'] ?? null) {
            $query->where('kind', $kind);
        }
        if ($party = $filters['party'] ?? null) {
            $query->where('party_id', $party);
        }
        $keyword = $filters['keyword'] ?? null;
        if ($keyword !== null && $keyword !== '') {
            $query->where(function (Builder $query) use ($keyword): void {
                $query->where('party', 'like', '%'.$keyword.'%')->orWhere('reference', 'like', '%'.$keyword.'%');
                if (preg_match('/^(KS|PG)-0*([0-9]+)$/i', $keyword, $reference) === 1) {
                    $query->orWhere(function (Builder $query) use ($reference): void {
                        $query->where('sale_number', (int) $reference[2]);
                        if (strtoupper($reference[1]) === 'KS') {
                            $query->where('sale_channel', 'counter');
                        } else {
                            $query->where('sale_channel', '!=', 'counter');
                        }
                    });
                }
            });
        }
        $status = $filters['status'] ?? 'outstanding';
        if ($status === 'outstanding') {
            $query->where(fn (Builder $query) => $query->where('outstanding', '>', 0)->orWhere('status', 'undisbursed'));
        } elseif ($status === 'settled') {
            $query->where('status', 'settled');
        }

        return $query;
    }

    /** @return array{receivable:string,debt:string,document_count:int,amount:string,principal:string,paid:string,outstanding:string} */
    public function summary(Builder $query): array
    {
        $totals = (clone $query)->selectRaw("COUNT(*) as document_count, COALESCE(SUM(CASE WHEN kind IN ('sales_receivable', 'receivable', 'loan_given') THEN outstanding ELSE 0 END), 0) as receivable, COALESCE(SUM(CASE WHEN kind IN ('supplier', 'loan_received') THEN outstanding ELSE 0 END), 0) as debt, COALESCE(SUM(amount), 0) as amount, COALESCE(SUM(principal), 0) as principal, COALESCE(SUM(paid), 0) as paid, COALESCE(SUM(outstanding), 0) as outstanding")->first();

        return ['receivable' => (string) $totals->receivable, 'debt' => (string) $totals->debt, 'document_count' => (int) $totals->document_count, 'amount' => (string) $totals->amount, 'principal' => (string) $totals->principal, 'paid' => (string) $totals->paid, 'outstanding' => (string) $totals->outstanding];
    }

    public function groups(Builder $query): Builder
    {
        return (clone $query)->selectRaw('party_id, party, kind, COUNT(*) as document_count, SUM(outstanding) as outstanding, MIN(CASE WHEN outstanding > 0 OR status = ? THEN due_date ELSE NULL END) as due_date', ['undisbursed'])
            ->groupBy('party_id', 'party', 'kind')->orderBy('party')->orderBy('party_id')->orderBy('kind');
    }
}
