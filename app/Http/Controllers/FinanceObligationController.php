<?php

namespace App\Http\Controllers;

use App\Http\Requests\ObligationListingRequest;
use App\Support\FinanceObligationReport;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Inertia\Response;

class FinanceObligationController extends Controller
{
    public function index(ObligationListingRequest $request, FinanceObligationReport $report): Response
    {
        $filters = [...$request->safe()->only(['keyword', 'page', 'per_page', 'kind']), 'status' => $request->validated('status') ?? 'outstanding'];
        $asOf = today()->format('Y-m-d');
        $query = $report->filtered($asOf, $filters);
        $groups = $report->groups($query)->paginate($filters['per_page'] ?? 15)->appends($filters)->through(fn ($row): array => [
            'id' => $row->party_id.':'.$row->kind, 'party_id' => $row->party_id, 'party' => $row->party, 'kind' => $row->kind,
            'due_date' => $row->due_date, 'outstanding' => (string) $row->outstanding, 'document_count' => (int) $row->document_count,
        ]);

        return inertia('finance/obligations', ['filters' => $filters, 'asOf' => $asOf, 'summary' => $report->summary($query), 'resources' => JsonResource::collection($groups), 'party' => null]);
    }

    public function show(ObligationListingRequest $request, string $party, FinanceObligationReport $report): Response
    {
        $filters = [...$request->safe()->only(['keyword', 'page', 'per_page', 'kind']), 'party' => $party, 'status' => $request->validated('status') ?? 'outstanding'];
        $partyTable = in_array($filters['kind'], ['sales_receivable', 'receivable'], true) ? 'partners' : 'finance_parties';
        $partyRecord = DB::table($partyTable)->where('uuid', $party)->firstOrFail();
        $asOf = today()->format('Y-m-d');
        $query = $report->filtered($asOf, $filters);
        $rows = (clone $query)->orderByDesc('date')->orderBy('id')->paginate($filters['per_page'] ?? 15)->appends($filters)->through(function ($row): array {
            $result = (array) $row;
            if ($row->kind === 'sales_receivable') {
                $result['reference'] = ($row->sale_channel === 'counter' ? 'KS-' : 'PG-').str_pad((string) $row->sale_number, 6, '0', STR_PAD_LEFT);
            }
            unset($result['sale_number'], $result['sale_channel']);
            foreach (['amount', 'principal', 'paid', 'outstanding'] as $field) {
                $result[$field] = (string) $result[$field];
            }
            $result['can_disburse'] = (bool) $row->can_disburse && (int) $row->principal < (int) $row->amount;

            return $result;
        });

        return inertia('finance/obligation-party', ['filters' => $filters, 'asOf' => $asOf, 'summary' => $report->summary($query), 'resources' => JsonResource::collection($rows), 'party' => ['id' => $party, 'name' => $partyRecord->name, 'kind' => $filters['kind']]]);
    }
}
