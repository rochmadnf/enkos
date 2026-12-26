<?php

namespace App\Http\Controllers;

use App\Http\Requests\CorrectSalePaymentRequest;
use App\Http\Requests\ListingRequest;
use App\Http\Requests\PartnerInvoiceOptionsRequest;
use App\Http\Requests\SavePartnerPaymentRequest;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Support\CorrectSalePayment;
use App\Support\SaveSalePayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PartnerPaymentController extends Controller
{
    public function create(): Response
    {
        return inertia('partner-payments/form', ['submissionId' => (string) Str::uuid()]);
    }

    public function partners(ListingRequest $request): JsonResponse
    {
        $query = Partner::query();
        if ($keyword = $request->validated('keyword')) {
            $query->where('name', 'like', '%'.$keyword.'%');
        }

        return JsonResource::collection($query->orderBy('name')->orderBy('id')->paginate(15)->through(fn ($partner) => ['id' => $partner->uuid, 'label' => $partner->name]))->response()->header('Cache-Control', 'private, no-store');
    }

    public function options(PartnerInvoiceOptionsRequest $request): JsonResponse
    {
        $query = Sale::withFinancialTotals()->whereHas('partner', fn ($q) => $q->where('uuid', $request->validated('partner_id')));
        if ($keyword = $request->validated('keyword')) {
            $number = preg_replace('/^(KS|PG)-0*/i', '', $keyword);
            $query->where(fn ($q) => $q->where('uuid', 'like', '%'.$keyword.'%')->when(ctype_digit($number), fn ($q) => $q->orWhere('id', (int) $number)));
        }

        return JsonResource::collection(DB::query()->fromSub($query->toBase(), 'invoice_options')->whereRaw('total - returned_total - received_total > 0')->orderBy('delivered_at')->orderBy('id')->paginate(15)->through(fn ($sale) => ['id' => $sale->uuid, 'label' => ($sale->channel === 'counter' ? 'KS-' : 'PG-').str_pad((string) $sale->id, 6, '0', STR_PAD_LEFT).' • '.Carbon::parse($sale->delivered_at)->format('d/m/Y'), 'outstanding' => (int) $sale->total - (int) $sale->returned_total - (int) $sale->received_total]))->response()->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, SalePayment $payment): Response
    {
        $actor = $request->user();
        abort_unless($actor?->is_active && ($actor->can('finance.view') || ($payment->created_by === $actor->id && $actor->can('sales.payments.create'))), 403);

        $movements = DB::table('cash_movements')->whereNull('superseded_at')
            ->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->select('id'))->orderBy('id')->get();
        $accounts = DB::table('cash_accounts')->whereIn('id', $movements->pluck('cash_account_id'))->pluck('name', 'id');
        $sales = Sale::withFinancialTotals()->with('partner')->whereIn('id', $movements->pluck('sale_id'))->get()->keyBy('id');
        $entries = $movements->groupBy('sale_payment_entry_id')->map(fn ($rows) => [
            'account' => $accounts[$rows->first()->cash_account_id],
            'method' => $rows->first()->method,
            'amount' => (int) $rows->sum('amount'),
        ])->values();
        $allocations = $movements->groupBy('sale_id')->map(function ($rows, $id) use ($sales): array {
            $sale = $sales[$id];
            $amount = (int) $rows->sum('amount');
            $after = max(0, $sale->netTotal() - $sale->received());
            // Historical balances are only inferred when no later event or correction can change them.
            $reliable = ! $sale->returns()->exists() && ! DB::table('cash_movements')->where('sale_id', $id)
                ->where(fn ($query) => $query->whereNotNull('superseded_at')->orWhere('id', '>', $rows->max('id')))->exists();

            return ['id' => $sale->uuid, 'channel' => $sale->channel, 'number' => ($sale->channel === 'counter' ? 'KS-' : 'PG-').str_pad((string) $sale->id, 6, '0', STR_PAD_LEFT),
                'amount' => $amount, 'before' => $reliable ? $after + $amount : null, 'after' => $reliable ? $after : null];
        })->values();

        return inertia('partner-payments/show', ['record' => [
            'id' => $payment->uuid, 'number' => 'PM-'.str_pad((string) $payment->id, 6, '0', STR_PAD_LEFT),
            'partner' => Partner::whereKey($payment->partner_id)->value('name') ?? $sales->first()?->partner?->name ?? 'Pembeli ecer',
            'author' => DB::table('users')->where('id', $payment->created_by)->value('name'),
            'paid_date' => $payment->paid_date->format('Y-m-d'), 'created_at' => $payment->created_at->toIso8601String(),
            'status' => $payment->voided_at ? 'Dibatalkan' : 'Disahkan', 'voided_at' => $payment->voided_at,
            'entries' => $entries, 'allocations' => $allocations, 'total' => (int) $movements->sum('amount'),
            'can_view_sales' => $actor->can('sales.view'), 'can_correct' => $actor->can('finance.view') && $actor->can('finance.correct'),
        ]]);
    }

    public function edit(SalePayment $payment): Response
    {
        $movements = DB::table('cash_movements')->whereNull('superseded_at')->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->select('id'))->get();
        if ($payment->voided_at) {
            $last = DB::table('finance_corrections')->where('sale_payment_id', $payment->id)->orderByDesc('id')->first();
            $ids = collect(json_decode($last->before_payload, true)['movements'] ?? [])->pluck('id');
            $movements = DB::table('cash_movements')->whereIn('id', $ids)->get();
        }
        $sales = Sale::whereIn('id', $movements->pluck('sale_id'))->with('partner')->get()->keyBy('id');
        $accounts = DB::table('cash_accounts')->get()->keyBy('id');
        $partner = $sales->first()?->partner;
        $entries = $movements->groupBy('sale_payment_entry_id')->map(fn ($rows) => ['account_id' => $accounts[$rows->first()->cash_account_id]->uuid, 'account_label' => $accounts[$rows->first()->cash_account_id]->name, 'method' => $rows->first()->method, 'amount' => (string) $rows->sum('amount')])->values();
        $allocations = $movements->groupBy('sale_id')->map(fn ($rows, $id) => ['sale_id' => $sales[$id]->uuid, 'sale_label' => 'Tagihan '.$sales[$id]->uuid, 'amount' => (string) $rows->sum('amount')])->values();
        $audit = DB::table('finance_corrections')->join('users', 'users.id', '=', 'finance_corrections.created_by')->where('sale_payment_id', $payment->id)->orderByDesc('finance_corrections.id')->get(['reason', 'users.name as actor', 'finance_corrections.created_at', 'before_payload', 'after_payload'])->map(function ($row) use ($accounts): array {
            $lines = fn (string $json) => collect(json_decode($json, true)['movements'] ?? [])->map(fn ($movement) => ['account' => $accounts[$movement['cash_account_id']]->name, 'date' => $movement['occurred_date'], 'method' => $movement['method'], 'amount' => (string) $movement['amount'], 'sale_id' => $movement['sale_id']]);

            return ['reason' => $row->reason, 'actor' => $row->actor, 'created_at' => $row->created_at, 'before' => $lines($row->before_payload), 'after' => $lines($row->after_payload)];
        });

        return inertia('partner-payments/correction', ['record' => ['id' => $payment->uuid, 'revision' => $payment->revision, 'voided_at' => $payment->voided_at, 'partner_id' => $partner?->uuid, 'partner' => $partner?->name ?? 'Pembeli ecer', 'paid_date' => $payment->paid_date->format('Y-m-d'), 'entries' => $entries, 'allocations' => $allocations], 'submissionId' => (string) Str::uuid(), 'audit' => $audit]);
    }

    public function correct(CorrectSalePaymentRequest $request, SalePayment $payment, CorrectSalePayment $save): RedirectResponse
    {
        $save->save($payment, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Koreksi pembayaran disahkan dengan histori; tidak ada refund uang baru.']);

        return to_route('partner-payments.edit', $payment->uuid);
    }

    public function store(SavePartnerPaymentRequest $request, SaveSalePayment $save): RedirectResponse
    {
        $payment = $save->savePartner($request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Penerimaan dan alokasi tagihan Mitra berhasil dicatat.']);

        return to_route('partner-payments.show', $payment->uuid);
    }
}
