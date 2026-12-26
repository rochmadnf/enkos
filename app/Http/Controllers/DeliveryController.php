<?php

namespace App\Http\Controllers;

use App\Http\Requests\ApproveDeliveryLoanRequest;
use App\Http\Requests\CorrectDeliveryReceiptRequest;
use App\Http\Requests\CorrectDeliveryReportRequest;
use App\Http\Requests\DeliveryListingRequest;
use App\Http\Requests\DeliveryOptionsRequest;
use App\Http\Requests\SaveDeliveryReportRequest;
use App\Http\Requests\SaveDeliveryRequest;
use App\Http\Requests\SaveDeliveryReturnRequest;
use App\Http\Requests\SaveDriverDestinationRequest;
use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryCorrection;
use App\Models\MasterData\DeliveryLine;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\Sale;
use App\Support\CorrectDelivery;
use App\Support\CylinderLoans;
use App\Support\PurchaseDistribution;
use App\Support\SaveDelivery;
use App\Support\SaveDeliveryReport;
use App\Support\SaveDeliveryReturn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryController extends Controller
{
    public function index(DeliveryListingRequest $request): Response
    {
        $filters = $request->validated();
        $query = Delivery::with(['driver', 'truck', 'stops'])->orderByDesc('id');
        if ($keyword = $filters['keyword'] ?? null) {
            $query->where(fn ($q) => $q->where('uuid', 'like', '%'.$keyword.'%')->orWhereHas('stops', fn ($s) => $s->where('name', 'like', '%'.$keyword.'%')));
        }

        return inertia('deliveries/index', ['resources' => JsonResource::collection($query->paginate($filters['per_page'] ?? 5)->withQueryString()->through(fn ($d) => ['id' => $d->uuid, 'driver' => $d->driver->name, 'truck' => $d->truck->name, 'date' => $d->departure_date->format('Y-m-d'), 'stops' => $d->stops->pluck('name')->join(', '), 'status' => $d->returned_at ? 'Selesai' : ($d->departed_at ? 'Perjalanan' : 'Draf')])), 'filters' => $filters]);
    }

    public function create(Request $request): Response
    {
        return inertia('deliveries/form', ['canPlanLoans' => $request->user()->hasRole('Owner'), 'loansBlocked' => $request->user()->hasRole('Owner') && CylinderLoans::missingPrices(), 'record' => null, 'submissionId' => (string) Str::uuid()]);
    }

    public function edit(Request $request, Delivery $delivery): Response
    {
        abort_if($delivery->departed_at || (! $request->user()->hasRole('Owner') && $delivery->stops()->whereHas('lines', fn ($q) => $q->where('kind', 'loan_return'))->exists()), 403);

        return inertia('deliveries/form', ['canPlanLoans' => $request->user()->hasRole('Owner'), 'loansBlocked' => $request->user()->hasRole('Owner') && CylinderLoans::missingPrices(), 'record' => $this->manager($delivery, $request->user()->canAny(['deliveries.recover', 'deliveries.correct']), $request->user()->can('purchases.capital.view'), $request->user()->can('deliveries.prices.view'), $request->user()->hasRole('Owner')), 'submissionId' => $delivery->submission_id]);
    }

    public function store(SaveDeliveryRequest $request, SaveDelivery $save): RedirectResponse
    {
        $delivery = $save->draft(null, $request->user(), $request->validated());

        return to_route('deliveries.show', $delivery);
    }

    public function update(SaveDeliveryRequest $request, Delivery $delivery, SaveDelivery $save): RedirectResponse
    {
        $save->draft($delivery, $request->user(), $request->validated());

        return to_route('deliveries.show', $delivery);
    }

    public function depart(Request $request, Delivery $delivery, SaveDelivery $save): RedirectResponse
    {
        $save->depart($delivery, $request->user());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Keberangkatan pengiriman disahkan.']);

        return back();
    }

    public function show(Request $request, Delivery $delivery, SaveDeliveryReturn $returns): Response
    {
        return inertia('deliveries/show', ['record' => $this->manager($delivery, $request->user()->canAny(['deliveries.recover', 'deliveries.correct']), $request->user()->can('purchases.capital.view'), $request->user()->can('deliveries.prices.view'), $request->user()->hasRole('Owner')), 'remaining' => collect($returns->remaining($delivery))->map(fn ($p) => ['batch_id' => $p['batch']->uuid, 'code' => $p['batch']->code, 'product' => $p['batch']->product_id, 'condition' => $p['condition'], 'quantity' => $p['quantity']])->values()]);
    }

    public function approveLoan(ApproveDeliveryLoanRequest $request, Delivery $delivery, SaveDeliveryReport $save): RedirectResponse
    {
        $save->approve($delivery, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengembalian pinjaman disahkan.']);

        return back();
    }

    public function saveReturn(SaveDeliveryReturnRequest $request, Delivery $delivery, SaveDeliveryReturn $save): RedirectResponse
    {
        $save->save($delivery, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('approve') ? 'Pengembalian disahkan dan tersedia di gudang.' : 'Pengembalian dicatat; menunggu pengesahan owner.']);

        return back();
    }

    public function correctReport(CorrectDeliveryReportRequest $request, Delivery $delivery, CorrectDelivery $correct): RedirectResponse
    {
        $correct->report($delivery, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Koreksi laporan dan jejak audit disimpan. Periksa status pemrosesan tujuan.']);

        return back();
    }

    public function correctReceipt(CorrectDeliveryReceiptRequest $request, Delivery $delivery, CorrectDelivery $correct): RedirectResponse
    {
        $correct->receipt($delivery, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Revisi penerimaan disimpan tanpa mengubah histori batch lama. Laporan konflik diperiksa kembali.']);

        return back();
    }

    public function recover(SaveDeliveryReportRequest $request, Delivery $delivery, SaveDeliveryReport $save): RedirectResponse
    {
        $result = $save->save($delivery, $request->user(), $request->validated(), $request->validated('recovery_reason'));
        Inertia::flash('toast', ['type' => $result['status'] === 'conflict' ? 'error' : 'success', 'message' => $result['message']]);

        return back();
    }

    public function driver(): Response
    {
        return inertia('deliveries/driver');
    }

    public function tasks(Request $request): JsonResponse
    {
        $query = Delivery::whereHas('driver', fn ($q) => $q->where('user_id', $request->user()->id)->where('is_active', true))->whereNotNull('departed_at')->orderByDesc('id');
        $tasks = $query->with(['driver', 'truck', 'stops.lines.product', 'stops.partner', 'stops.report'])->get();

        $loans = DB::table('cylinder_loans')->whereIn('uuid', $tasks->flatMap->stops->flatMap->lines->pluck('loan_uuid')->filter())->get(['uuid', 'loan_date', 'condition'])->keyBy('uuid');

        return response()->json(['user_id' => $request->user()->uuid, 'csrf_token' => csrf_token(), 'tasks' => $tasks->map(fn ($d) => $this->operational($d, $loans))->values(), 'reports' => $tasks->flatMap(fn ($d) => $d->stops->filter(fn ($s) => $s->report)->map(fn ($s) => ['task_id' => $d->uuid, 'stop_id' => $s->uuid, 'submission_id' => $s->report->submission_id, 'payload' => $s->report->payload, 'status' => $s->report->status, 'message' => $s->report->message ?? ($s->report->status === 'accepted' ? 'Laporan sudah diproses server.' : 'Menunggu pengesahan penerimaan Pertamina.')]))])->header('Cache-Control', 'private, no-store');
    }

    public function destination(SaveDriverDestinationRequest $request, Delivery $delivery, PurchaseDistribution $distribution): JsonResponse
    {
        $distribution->destination($delivery, $request->user(), $request->validated());

        return response()->json(['message' => 'Tujuan berhasil diperbarui. Muat tugas sebelum mencatat penyerahan.']);
    }

    public function report(SaveDeliveryReportRequest $request, Delivery $delivery, SaveDeliveryReport $save): JsonResponse
    {
        return response()->json($save->save($delivery, $request->user(), $request->validated()))->header('Cache-Control', 'private, no-store');
    }

    public function sales(DeliveryListingRequest $request): Response
    {
        $query = Sale::withFinancialTotals()
            ->where(fn ($q) => $q->whereNotNull('delivery_report_id')->orWhere('channel', 'loan_return'))
            ->with(['partner', 'lines.allocations.batch', 'report.stop.delivery'])
            ->orderByDesc('delivered_at');
        if ($keyword = $request->validated('keyword')) {
            $query->whereHas('partner', fn ($q) => $q->where('name', 'like', '%'.$keyword.'%'));
        }

        $prices = $request->user()->can('deliveries.prices.view');
        $page = $query->paginate($request->validated('per_page') ?? 5)->withQueryString()->through(fn (Sale $sale) => [
            'id' => $sale->uuid,
            'partner' => $sale->partner->name,
            'delivered_at' => $sale->delivered_at->toIso8601String(),
            'due_date' => $sale->due_date->format('Y-m-d'),
            'total' => (string) $sale->netTotal(),
            'status' => ['unpaid' => 'Belum Dibayar', 'partial' => 'Cicil', 'paid' => 'Lunas'][$sale->paymentStatus()],
            'delivery_id' => $sale->report?->stop->delivery->uuid,
            'loan_return' => $sale->channel === 'loan_return',
            'lines' => $sale->lines->map(fn ($line) => [
                'product' => $line->product_name,
                'quantity' => $line->quantity,
                'kind' => $line->kind,
                'batches' => $line->allocations->where('purpose', 'sale')->map(fn ($a) => ['code' => $a->batch->code, 'quantity' => $a->quantity])->values(),
                ...($prices ? ['unit_price' => (string) $line->unit_price] : []),
            ]),
        ]);

        return inertia('deliveries/sales', ['resources' => JsonResource::collection($page), 'filters' => $request->validated()]);
    }

    public function options(DeliveryOptionsRequest $request): JsonResponse
    {
        $kind = $request->validated('kind');
        abort_if(! $request->user()->canAny(['deliveries.create', 'deliveries.update', 'deliveries.returns.update']) && ! in_array($kind, ['partners', 'products'], true), 403);
        $query = match ($kind) {
            'products' => Product::query(), 'partners' => Partner::where('is_active', true),
            'drivers' => Employee::where('is_active', true)->whereHas('user', fn ($q) => $q->where('is_active', true)),
            'purchases' => Purchase::where('supplier', 'pertamina')->whereNull('received_at')->whereNull('closed_at')->whereNotIn('id', Delivery::whereNotNull('purchase_id')->select('purchase_id')),
            default => Location::when($kind === 'trucks', fn ($q) => $q->where('type', 'truck'))->when($kind === 'warehouses', fn ($q) => $q->where('type', 'warehouse')),
        };
        $column = $kind === 'purchases' ? 'number' : 'name';
        if ($keyword = $request->validated('keyword')) {
            $query->where($column, 'like', '%'.$keyword.'%');
        }
        $page = $query->orderBy('id')->paginate(15);

        return response()->json(['data' => collect($page->items())->map(fn ($r) => ['id' => $r->uuid, 'label' => $kind === 'purchases' ? $r->optionLabel() : $r->name]), 'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage()]])->header('Cache-Control', 'private, no-store');
    }

    /** @return array<string,mixed> */
    private function operational(Delivery $delivery, Collection $loans): array
    {
        $delivery->loadMissing(['driver', 'truck', 'stops.lines.product', 'stops.partner', 'stops.report']);

        return ['id' => $delivery->uuid, 'combined' => (bool) $delivery->purchase_id, 'revision' => $delivery->revision, 'completed' => (bool) $delivery->returned_at, 'number' => 'PG-'.str_pad((string) $delivery->id, 6, '0', STR_PAD_LEFT), 'driver' => $delivery->driver->name, 'truck' => $delivery->truck->name, 'stops' => $delivery->stops->sortBy('position')->map(fn ($s) => ['id' => $s->uuid, 'revision' => $s->revision, 'partner_id' => $s->partner?->uuid, 'due_date' => $s->due_date?->format('Y-m-d'), 'name' => $s->name, 'address' => $s->address ?? '', ...($s->report ? ['report_status' => $s->report->status, 'report_message' => $s->report->message ?? 'Laporan sudah diterima server.'] : []), 'lines' => $s->lines->map(fn ($l) => ['id' => $l->uuid, 'product_id' => $l->product->uuid, 'product' => $l->product->name, 'kind' => $l->kind, 'condition' => $l->condition, 'quantity' => $l->quantity, ...$this->loanInfo($l, $loans->get($l->loan_uuid))])->values()])->values()];
    }

    /** @return array<string,mixed> */
    private function loanInfo(DeliveryLine $line, ?object $loan, bool $owner = false): array
    {
        if ($line->kind !== 'loan_return') {
            return [];
        }

        return [
            'loan_empty' => $line->loan_empty,
            'loan_date' => $loan?->loan_date,
            'loan_condition' => $loan?->condition,
            ...($owner && $loan ? ['loan' => [
                'id' => $loan->uuid, 'name' => '#'.$loan->id.' · '.$loan->loan_date.' · '.($loan->condition === 'filled' ? 'Isi' : 'Kosong'), 'condition' => $loan->condition, 'remaining' => $loan->remaining, 'price' => $loan->price,
            ]] : []),
        ];
    }

    /** @return array<string,mixed> */
    private function manager(Delivery $delivery, bool $reviewConflicts = false, bool $financial = false, bool $prices = false, bool $owner = false): array
    {
        $delivery->load(['purchase', 'origin', 'stops.lines.product.activePrice', 'stops.lines.allocations.batch', 'stops.report.sale']);
        $loans = DB::table('cylinder_loans')->whereIn('uuid', $delivery->stops->flatMap->lines->pluck('loan_uuid')->filter())->get()->keyBy('uuid');
        $conflicts = $reviewConflicts ? DB::table('delivery_report_conflicts')->join('users', 'users.id', '=', 'delivery_report_conflicts.created_by')->whereIn('delivery_report_id', $delivery->stops->pluck('report.id')->filter())->select('delivery_report_id', 'payload', 'delivery_report_conflicts.created_at', 'users.name')->orderBy('delivery_report_conflicts.id')->get()->map(fn ($c) => ['report_id' => $c->delivery_report_id, 'actor' => $c->name, 'recorded_at' => $c->created_at, 'payload' => json_decode($c->payload, true, flags: JSON_THROW_ON_ERROR)])->groupBy('report_id') : collect();
        $corrections = $reviewConflicts ? DeliveryCorrection::with('creator')->where('delivery_id', $delivery->id)->orderByDesc('id')->get()->map(fn ($c) => ['id' => $c->id, 'target' => $c->delivery_report_id ? 'Laporan penyerahan' : 'Penerimaan Pertamina', 'reason' => $c->reason, 'actor' => $c->creator?->name, 'recorded_at' => $c->created_at->toIso8601String(), 'before' => $c->purchase_receipt_entry_id && ! $financial ? array_diff_key($c->before_payload, array_flip(['filled_capital', 'empty_capital', 'damaged_capital'])) : $c->before_payload, 'after' => $c->purchase_receipt_entry_id && ! $financial ? array_diff_key($c->after_payload, array_flip(['filled_capital', 'empty_capital', 'damaged_capital'])) : $c->after_payload]) : collect();
        $receiptEntries = $reviewConflicts && $financial && $delivery->purchase?->received_at ? $delivery->purchase->lines()->with('receipts.corrections', 'product')->get()->flatMap(fn ($line) => $line->receipts->map(fn ($entry) => ['id' => $entry->uuid, 'product' => $line->product->name, 'kind' => $entry->kind, ...$entry->effectiveValues()]))->values() : [];
        $option = fn ($r) => $r ? ['id' => $r->uuid, 'label' => $r instanceof Purchase ? $r->optionLabel() : ($r->name ?? $r->number ?? $r->uuid)] : null;

        return [...$this->operational($delivery, $loans), 'can_plan_loans' => $owner, 'corrections' => $corrections, 'receipt_entries' => $receiptEntries, 'departure_date' => $delivery->departure_date->format('Y-m-d'), 'note' => $delivery->note ?? '', 'purchase' => $option($delivery->purchase), 'origin' => $option($delivery->origin), 'driver_option' => $option($delivery->driver), 'truck_option' => $option($delivery->truck), 'departed' => (bool) $delivery->departed_at, 'returned' => (bool) $delivery->returned_at, 'return_entries' => collect($delivery->return_entries ?? [])->map(function ($entry) use ($option) {
            return [...$entry, 'location' => $option(Location::where('uuid', $entry['location_id'])->first())];
        })->all(), 'stops' => $delivery->stops->map(fn ($s) => ['id' => $s->uuid, 'revision' => $s->revision, 'partner' => $option($s->partner), 'location' => $option($s->location), 'name' => $s->name, 'due_date' => $s->due_date?->format('Y-m-d'), 'conflicts' => $s->report ? ($conflicts->get($s->report->id)?->values()->all() ?? []) : [], 'report' => $s->report ? [...($owner && $s->report->status === 'waiting_owner' ? ['approval_token' => $s->report->approval_token] : []), 'status' => $s->report->status, 'message' => $s->report->message, 'recipient' => $s->report->payload['recipient'], 'note' => $s->report->payload['note'], 'occurred_at' => $s->report->occurred_at->toIso8601String(), 'recovery_reason' => $s->report->recovery_reason, 'lines' => $s->report->payload['lines']] : null, 'lines' => $s->lines->map(fn ($l) => ['id' => $l->uuid, 'product' => $option($l->product), 'kind' => $l->kind, 'condition' => $l->condition, 'quantity' => $l->quantity, ...$this->loanInfo($l, $loans->get($l->loan_uuid), $owner), ...($prices && in_array($l->kind, ['new', 'refill'], true) ? ['unit_price' => $delivery->departed_at ? (string) $l->unit_price : ($l->product->activePrice ? (string) $l->product->activePrice->{$l->kind === 'refill' ? 'refill_base' : 'full_base'} : null)] : []), 'batches' => $l->allocations->map(fn ($a) => ['code' => $a->batch->code, 'quantity' => $a->quantity])->values()])->values()])->values()];
    }
}
