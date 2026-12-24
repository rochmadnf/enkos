<?php

namespace App\Http\Controllers;

use App\Http\Requests\ApproveCustomerReplacementRequest;
use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaleOptionsRequest;
use App\Http\Requests\SaveCounterSaleRequest;
use App\Http\Requests\SaveCustomerReplacementRequest;
use App\Http\Requests\SaveSalePaymentRequest;
use App\Http\Requests\SaveSaleReturnRequest;
use App\Models\MasterData\CustomerReplacement;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Sale;
use App\Support\SaveCounterSale;
use App\Support\SaveCustomerReplacement;
use App\Support\SaveSalePayment;
use App\Support\SaveSaleReturn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SaleController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'page', 'per_page']);
        $query = Sale::withFinancialTotals()->where('channel', 'counter')->with('partner')->orderByDesc('delivered_at')->orderByDesc('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where(fn ($q) => $q->where('uuid', 'like', '%'.$keyword.'%')->orWhereHas('partner', fn ($p) => $p->where('name', 'like', '%'.$keyword.'%')));
        }

        return inertia('counter-sales/index', ['resources' => JsonResource::collection($query->paginate($filters['per_page'] ?? 15)->appends($filters)->through(fn ($sale) => ['id' => $sale->uuid, 'number' => 'KS-'.str_pad((string) $sale->id, 6, '0', STR_PAD_LEFT), 'partner' => $sale->partner?->name ?? 'Pembeli ecer', 'date' => $sale->delivered_at->format('Y-m-d'), 'total' => (string) $sale->netTotal(), 'status' => $sale->paymentStatus()])), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('counter-sales/form', ['submissionId' => (string) Str::uuid()]);
    }

    public function store(SaveCounterSaleRequest $request, SaveCounterSale $save): RedirectResponse
    {
        $sale = $save->save($request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Penjualan, stok dan pembayaran berhasil dicatat.']);

        return to_route('counter-sales.show', $sale);
    }

    public function quote(SaveCounterSaleRequest $request): JsonResponse
    {
        $data = $request->validated();
        if ($data['price_tier'] === 'base' && ! Partner::where('uuid', $data['partner_id'] ?? '')->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['partner_id' => 'Harga pangkalan hanya untuk Mitra aktif.']);
        }
        $products = Product::with('activePrice')->whereIn('uuid', array_column($data['lines'], 'product_id'))->get()->keyBy('uuid');
        $total = 0;
        foreach ($data['lines'] as $index => $line) {
            $price = $products->get($line['product_id'])?->activePrice;
            if (! $price) {
                throw ValidationException::withMessages(['lines.'.$index.'.product_id' => 'Produk harus memiliki harga jual aktif.']);
            }
            $total += $line['quantity'] * $price->{($line['kind'] === 'refill' ? 'refill_' : 'full_').$data['price_tier']};
        }
        if ($total < 1 || $total > 999999999999) {
            throw ValidationException::withMessages(['lines' => 'Total tagihan di luar batas nominal yang didukung.']);
        }

        return response()->json(['total' => (string) $total])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, Sale $sale): Response
    {
        $sale->load(['partner', 'location', 'lines.allocations.batch']);
        $prices = $request->user()->can('sales.prices.view');
        $payments = DB::table('cash_movements')->whereNull('cash_movements.superseded_at')->join('cash_accounts', 'cash_accounts.id', '=', 'cash_movements.cash_account_id')->join('users', 'users.id', '=', 'cash_movements.created_by')->where('sale_id', $sale->id)->orderBy('cash_movements.id')->get(['cash_movements.id', 'cash_movements.sale_return_id', 'cash_accounts.id as account_id', 'cash_accounts.name as account', 'amount', 'method', 'occurred_date', 'users.name as actor'])->groupBy(fn ($row) => $row->sale_return_id ? 'refund:'.$row->sale_return_id.':'.$row->account_id.':'.$row->method : 'payment:'.$row->id)->map(fn ($rows) => ['id' => $rows->first()->id, 'account' => $rows->first()->account, 'amount' => (int) $rows->sum('amount'), 'method' => $rows->first()->method, 'occurred_date' => $rows->first()->occurred_date, 'actor' => $rows->first()->actor])->values();
        $replacements = CustomerReplacement::whereHas('line', fn ($q) => $q->where('sale_id', $sale->id))->with(['line', 'location'])->orderByDesc('id')->get()->map(fn ($r) => ['id' => $r->uuid, 'product' => $r->line->product_name, 'quantity' => $r->quantity, 'location' => $r->location->name, 'date' => $r->replacement_date->format('Y-m-d'), 'approved_at' => $r->approved_at?->toIso8601String(), 'note' => $r->note]);
        $returns = $sale->returns()->with('author')->orderByDesc('id')->get()->map(fn ($r) => ['id' => $r->uuid, 'date' => $r->return_date->format('Y-m-d'), 'reason' => $r->reason, 'total' => (string) $r->total, 'refund' => (string) $r->refund, ...($request->user()->can('sales.returns.approve') ? ['before' => $r->before_payload, 'after' => $r->after_payload, 'actor' => $r->author->name, 'created_at' => $r->created_at->toIso8601String()] : [])]);

        return inertia('counter-sales/show', ['record' => ['id' => $sale->uuid, 'number' => ($sale->channel === 'counter' ? 'KS-' : 'PG-').str_pad((string) $sale->id, 6, '0', STR_PAD_LEFT), 'channel' => $sale->channel, 'partner' => $sale->partner?->name ?? 'Pembeli ecer', 'location' => $sale->location ? ['id' => $sale->location->uuid, 'label' => $sale->location->name] : null, 'date' => $sale->delivered_at->format('Y-m-d'), 'due_date' => $sale->due_date?->format('Y-m-d'), 'total' => (string) $sale->total, 'net_total' => (string) $sale->netTotal(), 'received' => (string) $sale->received(), 'status' => $sale->paymentStatus(), 'note' => $sale->note, 'price_tier' => $sale->price_tier, 'lines' => $sale->lines->map(fn ($line) => ['id' => $line->uuid, 'product' => $line->product_name, 'size' => $line->size, 'kind' => $line->kind, 'quantity' => $line->quantity, 'returned' => $line->returned, 'replaced' => $line->replaced, 'batches' => $line->allocations->map(fn ($a) => ['code' => $a->batch->code, 'quantity' => $a->quantity, 'returned' => $a->returned, 'replaced' => $a->replaced, 'purpose' => $a->purpose]), ...($prices || $request->user()->can('sales.returns.approve') ? ['unit_price' => (string) $line->unit_price] : [])]), 'payments' => $payments, 'replacements' => $replacements, 'returns' => $returns], 'paymentSubmissionId' => (string) Str::uuid(), 'replacementSubmissionId' => (string) Str::uuid(), 'returnSubmissionId' => (string) Str::uuid()]);
    }

    public function pay(SaveSalePaymentRequest $request, Sale $sale, SaveSalePayment $save): RedirectResponse
    {
        $save->save($sale, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pembayaran dan penerimaan kas/rekening berhasil dicatat.']);

        return back();
    }

    public function returnSale(SaveSaleReturnRequest $request, Sale $sale, SaveSaleReturn $save): RedirectResponse
    {
        $save->save($sale, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Retur, penyesuaian tagihan dan pengembalian uang disahkan.']);

        return back();
    }

    public function replace(SaveCustomerReplacementRequest $request, Sale $sale, SaveCustomerReplacement $save): RedirectResponse
    {
        $save->save($sale, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Penggantian dicatat; menunggu pengesahan owner dan penerimaan tabung Bocor.']);

        return back();
    }

    public function approveReplacement(ApproveCustomerReplacementRequest $request, Sale $sale, CustomerReplacement $replacement, SaveCustomerReplacement $save): RedirectResponse
    {
        $save->approve($sale, $replacement, $request->user(), (int) $request->validated('damaged_received'));
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Penggantian Bocor gratis disahkan.']);

        return back();
    }

    public function options(SaleOptionsRequest $request): JsonResponse
    {
        $kind = $request->validated('kind');
        $query = match ($kind) {
            'products' => Product::query(),
            'locations' => Location::where('type', '!=', 'truck'),
            'partners' => Partner::where('is_active', true),
        };
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where('name', 'like', '%'.$keyword.'%');
        }

        return JsonResource::collection($query->orderBy('name')->orderBy('id')->paginate(15)->through(fn ($row) => ['id' => $row->uuid, 'label' => $row->name]))->response();
    }
}
