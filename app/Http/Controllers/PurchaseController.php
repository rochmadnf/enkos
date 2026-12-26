<?php

namespace App\Http\Controllers;

use App\Http\Requests\PurchaseListingRequest;
use App\Http\Requests\ResolvePurchaseRequest;
use App\Http\Requests\SaveLetterClassificationRequest;
use App\Http\Requests\SavePurchaseReceiptRequest;
use App\Http\Requests\SavePurchaseRequest;
use App\Models\MasterData\Delivery;
use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\Seller;
use App\Support\PurchaseDistribution;
use App\Support\PurchaseExpenses;
use App\Support\PurchaseStock;
use App\Support\SavePurchase;
use App\Support\SavePurchaseReceipt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PurchaseController extends Controller
{
    public function index(PurchaseListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'status', 'start_date', 'end_date', 'seller_id', 'page', 'per_page']);
        $query = Purchase::with(['driver', 'truck', 'classification', 'destination', 'seller'])->orderByDesc('order_date')->orderByDesc('id');
        if ($keyword = $filters['keyword'] ?? null) {
            $query->where(fn ($q) => $q->where('number', 'like', '%'.$keyword.'%')->orWhere('supplier_name', 'like', '%'.$keyword.'%'));
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('status', $status);
        }
        if ($start = $filters['start_date'] ?? null) {
            $query->whereBetween('order_date', [$start, $filters['end_date'].' 23:59:59']);
        }
        $seller = $filters['seller_id'] ?? null;
        $selectedSeller = $seller === 'pertamina' ? ['id' => 'pertamina', 'name' => 'Pertamina'] : null;
        if ($seller === 'pertamina') {
            $query->where('supplier', 'pertamina');
        } elseif ($seller) {
            $selected = Seller::where('uuid', $seller)->firstOrFail();
            $query->where('seller_id', $selected->id);
            $selectedSeller = ['id' => $selected->uuid, 'name' => $selected->name];
        }

        return inertia('purchases/index', ['detail' => $request->filled('detail') ? (function () use ($request): ?array {
            if (! $id = $request->validated('detail')) {
                return null;
            }
            $purchase = Purchase::where('uuid', $id)->where('supplier', 'direct')->firstOrFail();

            return $this->detailed($purchase, $request);
        }) : null, 'resources' => JsonResource::collection($query->paginate($filters['per_page'] ?? 5)->appends($filters)->through(fn ($p) => $this->record($p, $request))), 'filters' => $filters, 'selectedSeller' => $selectedSeller, 'classifications' => $request->user()->can('purchases.classifications.manage') ? LetterClassification::withExists('purchases')->addSelect(['has_sequence' => DB::table('letter_sequences')->selectRaw('1')->whereColumn('letter_sequences.letter_classification_id', 'letter_classifications.id')->limit(1)])->orderBy('code')->get()->map(fn ($c) => ['id' => $c->uuid, 'code' => $c->code, 'name' => $c->name, 'can_delete' => ! $c->purchases_exists && ! $c->has_sequence]) : []]);
    }

    public function create(): Response
    {
        return inertia('purchases/form', ['record' => null, 'submissionId' => (string) Str::uuid()]);
    }

    public function edit(Request $request, Purchase $purchase): Response|RedirectResponse
    {
        if ($purchase->departed_at || $purchase->closed_at) {
            return $purchase->supplier === 'direct' ? to_route('purchases.index', ['detail' => $purchase->uuid]) : to_route('purchases.show', $purchase);
        }

        return inertia('purchases/form', ['record' => $this->detailed($purchase, $request), 'submissionId' => $purchase->submission_id]);
    }

    public function show(Request $request, Purchase $purchase): Response|RedirectResponse
    {
        if ($purchase->supplier === 'direct') {
            return to_route('purchases.index', ['detail' => $purchase->uuid]);
        }

        return inertia('purchases/show', ['record' => $this->detailed($purchase, $request)]);
    }

    public function store(SavePurchaseRequest $request, SavePurchase $save): RedirectResponse
    {
        $purchase = DB::transaction(function () use ($request, $save): Purchase {
            $p = $save->draft(null, $request->user(), $request->validated());
            if ($request->boolean('approve')) {
                $save->depart($p, $request->user());
            }

            return $p;
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('approve') ? $this->approvalMessage($purchase->refresh()) : 'Draf pembelian berhasil disimpan.']);

        return $purchase->supplier === 'direct' ? to_route('purchases.index', ['detail' => $purchase->uuid]) : to_route('purchases.show', $purchase);
    }

    public function update(SavePurchaseRequest $request, Purchase $purchase, SavePurchase $save): RedirectResponse
    {
        DB::transaction(function () use ($request, $purchase, $save): void {
            $save->draft($purchase, $request->user(), $request->validated());
            if ($request->boolean('approve')) {
                $save->depart($purchase, $request->user());
            }
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('approve') ? $this->approvalMessage($purchase->refresh()) : 'Draf pembelian berhasil disimpan.']);

        return $purchase->supplier === 'direct' ? to_route('purchases.index', ['detail' => $purchase->uuid]) : to_route('purchases.show', $purchase);
    }

    public function depart(Request $request, Purchase $purchase, SavePurchase $save): RedirectResponse
    {
        $save->depart($purchase, $request->user());
        Inertia::flash('toast', ['type' => 'success', 'message' => $this->approvalMessage($purchase)]);

        return $purchase->supplier === 'direct' ? to_route('purchases.index', ['detail' => $purchase->uuid]) : to_route('purchases.show', $purchase);
    }

    private function approvalMessage(Purchase $purchase): string
    {
        return $purchase->supplier === 'direct' ? 'Pembelian disahkan dan stok diterima.' : 'Keberangkatan berhasil disahkan.';
    }

    public function receipt(Request $request, Purchase $purchase): Response
    {
        abort_if(! $purchase->departed_at || $purchase->received_at, 403);

        return inertia('purchases/receipt', ['record' => $this->detailed($purchase, $request)]);
    }

    public function saveReceipt(SavePurchaseReceiptRequest $request, Purchase $purchase, SavePurchaseReceipt $save): RedirectResponse
    {
        $save->save($purchase, $request->user(), $request->validated(), $request->boolean('approve'));
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('approve') ? 'Penerimaan aktual berhasil disahkan.' : 'Draf penerimaan berhasil disimpan.']);

        return to_route('purchases.show', [$purchase, 'tab' => 'receipt']);
    }

    public function resolve(ResolvePurchaseRequest $request, Purchase $purchase): RedirectResponse
    {
        DB::transaction(function () use ($request, $purchase): void {
            $p = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if (! $p->received_at || ! $p->has_discrepancy || $p->closed_at) {
                throw ValidationException::withMessages(['resolution' => 'Tindak lanjut hanya dapat dicatat untuk penerimaan berselisih yang sudah disahkan dan belum ditutup.']);
            }
            $p->forceFill(['resolution' => $request->validated('resolution'), 'resolved_at' => now(), 'resolved_by' => $request->user()->id])->save();
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Keputusan tindak lanjut berhasil disimpan.']);

        return back();
    }

    public function close(Request $request, Purchase $purchase): RedirectResponse
    {
        DB::transaction(function () use ($request, $purchase): void {
            $p = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if ($p->closed_at) {
                return;
            }
            if (! $p->received_at || ($p->has_discrepancy && ! $p->resolved_at) || Delivery::where('purchase_id', $p->id)->whereNull('returned_at')->exists()) {
                throw ValidationException::withMessages(['purchase' => 'Sahkan penerimaan dan selesaikan tindak lanjut selisih sebelum menutup perjalanan.']);
            }
            $p->forceFill(['status' => 'closed', 'closed_at' => now(), 'closed_by' => $request->user()->id])->save();
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Perjalanan berhasil ditutup.']);

        return back();
    }

    public function print(Request $request, Purchase $purchase): Response
    {
        abort_unless($purchase->departed_at, 403);

        return inertia('purchases/print', ['record' => $this->detailed($purchase, $request, false)]);
    }

    public function saveClassification(SaveLetterClassificationRequest $request, ?LetterClassification $classification = null): RedirectResponse
    {
        DB::transaction(function () use ($request, $classification): void {
            if (! $classification) {
                LetterClassification::create($request->validated());

                return;
            }
            $classification = LetterClassification::whereKey($classification->id)->lockForUpdate()->firstOrFail();
            if ($classification->code !== $request->validated('code') && $classification->purchases()->exists()) {
                throw ValidationException::withMessages(['code' => 'Kode klasifikasi yang sudah digunakan tidak dapat diubah.']);
            }
            $classification->update($request->validated());
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Klasifikasi surat berhasil disimpan.']);

        return back();
    }

    public function destroyClassification(LetterClassification $classification): RedirectResponse
    {
        DB::transaction(function () use ($classification): void {
            $classification = LetterClassification::whereKey($classification->id)->lockForUpdate()->firstOrFail();
            if ($classification->purchases()->exists() || DB::table('letter_sequences')->where('letter_classification_id', $classification->id)->exists()) {
                throw ValidationException::withMessages(['classification' => 'Klasifikasi surat yang sudah digunakan tidak dapat dihapus.']);
            }
            $classification->delete();
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Klasifikasi surat berhasil dihapus.']);

        return back();
    }

    public function options(PurchaseListingRequest $request): AnonymousResourceCollection|JsonResponse
    {
        $kind = $request->validated('kind') ?? 'products';
        if (in_array($kind, ['sellers', 'seller_filters'], true)) {
            $keyword = Seller::normalizeName($request->validated('keyword') ?? '');
            $sellers = Seller::query();
            if ($keyword !== '') {
                $escaped = str_replace(['=', '%', '_'], ['==', '=%', '=_'], $keyword);
                $sellers->whereRaw("normalized_name LIKE ? ESCAPE '='", [$escaped.'%']);
            }
            if ($kind === 'seller_filters') {
                $choices = $sellers->select(['uuid as id', 'name', 'normalized_name'])->toBase();
                if (str_starts_with('pertamina', $keyword)) {
                    $choices->unionAll(DB::query()->selectRaw('? as id, ? as name, ? as normalized_name', ['pertamina', 'Pertamina', 'pertamina']));
                }
                $page = DB::query()->fromSub($choices, 'seller_options')->orderBy('normalized_name')->orderBy('id')->paginate(20);

                return JsonResource::collection($page->through(fn ($seller): array => ['id' => $seller->id, 'name' => $seller->name]));
            }

            return JsonResource::collection($sellers->orderBy('normalized_name')->paginate(20)
                ->through(fn (Seller $seller): array => ['id' => $seller->uuid, 'name' => $seller->name]));
        }
        if ($kind === 'availability') {
            $product = Product::where('uuid', $request->validated('product_id'))->firstOrFail();
            $location = Location::where('uuid', $request->validated('location_id'))->firstOrFail();

            return response()->json(['data' => [['id' => $product->uuid, 'name' => $product->name, ...PurchaseStock::available($product->id, $location->id, $request->validated('departure_date'))]]])->header('Cache-Control', 'private, no-store');
        }
        if ($kind === 'loan_partners') {
            $loans = PurchaseStock::loans($request->validated('product_id'), $request->validated('location_id'), $request->validated('departure_date'));
            if ($keyword = $request->validated('keyword')) {
                $loans->where('m.name', 'like', '%'.$keyword.'%');
            }

            return JsonResource::collection($loans->select('m.uuid as id', 'm.name')->distinct()->orderBy('m.name')->orderBy('m.uuid')->paginate(20)->through(fn ($partner): array => ['id' => $partner->id, 'name' => $partner->name]));
        }
        $query = match ($kind) {
            'partners' => Partner::where('is_active', true), 'products' => Product::query(), 'drivers' => Employee::purchaseDrivers(), 'receivers' => Employee::where('is_active', true), 'trucks' => Location::where('type', 'truck'), 'classifications' => LetterClassification::query(), default => Location::query()
        };
        if ($keyword = $request->validated('keyword')) {
            $query->where(function ($q) use ($kind, $keyword): void {
                $q->where('name', 'like', '%'.$keyword.'%');
                if ($kind === 'classifications') {
                    $q->orWhere('code', 'like', '%'.$keyword.'%');
                }
            });
        }
        $page = $query->orderBy('name')->orderBy('id')->paginate(20);
        $costs = $kind === 'products' && $request->user()->can('purchases.capital.view') ? $this->costs($page->pluck('id')->all()) : [];

        return JsonResource::collection($page->through(fn ($r) => ['id' => $r->uuid, 'name' => $kind === 'classifications' ? $r->code.' · '.$r->name : $r->name, ...($kind === 'products' && $request->user()->can('purchases.capital.view') ? ['costs' => $costs[$r->id] ?? []] : [])]));
    }

    /** @return array<string,mixed> */
    private function detailed(Purchase $p, Request $request, bool $financial = true): array
    {
        $p->load(['classification', 'driver', 'truck', 'destination', 'lines.product', 'lines.origin', 'lines.allocations.batch', 'lines.receipts.location', 'lines.receipts.corrections']);

        return $this->record($p, $request, $financial);
    }

    /** @return array<string,mixed> */
    private function record(Purchase $p, Request $request, bool $financial = true): array
    {
        $can = $financial && $request->user()->can('purchases.capital.view');
        $option = fn ($r) => $r ? ['id' => $r->uuid, 'name' => $r->name] : null;
        $data = ['seller' => $p->seller ? ['id' => $p->seller->uuid, 'name' => $p->seller->name] : null, 'supplier' => $p->supplier, 'supplier_name' => $p->supplier_name, 'receiver_name' => $p->receiver_name, 'destination' => $p->destination ? [...$option($p->destination), 'type' => $p->destination->type] : null, 'id' => $p->uuid, 'order_date' => $p->order_date->format('Y-m-d'), 'departure_date' => $p->departure_date?->format('Y-m-d'), 'classification' => ! $p->classification ? null : ['id' => $p->classification->uuid, 'name' => $p->classification->code.' · '.$p->classification->name, 'code' => $p->classification->code], 'driver' => $option($p->driver), 'truck' => $option($p->truck), 'number' => $p->number, 'status' => $p->status, 'note' => $p->note, 'receipt_date' => $p->receipt_date?->format('Y-m-d'), 'receipt_note' => $p->receipt_note, 'has_discrepancy' => $p->has_discrepancy, 'received_at' => $p->received_at?->toIso8601String(), 'resolved_at' => $p->resolved_at?->toIso8601String(), 'closed_at' => $p->closed_at?->toIso8601String(), 'resolution' => $p->resolution];
        if ($p->relationLoaded('lines')) {
            $costs = $can ? $this->costs($p->lines->pluck('product_id')->all()) : [];
            $loans = DB::table('cylinder_loans as l')->join('partners as m', 'm.id', '=', 'l.partner_id')
                ->whereIn('l.id', $p->lines->pluck('cylinder_loan_id')->filter())
                ->select('l.*', 'm.name as partner', 'm.uuid as partner_uuid')->get()->keyBy('id');
            $showPrice = $financial && $request->user()->hasRole('Owner');
            $data['lines'] = $p->lines->map(fn ($l) => [
                'source' => $l->source,
                ...($can && $p->supplier !== 'direct' ? ['unit_capital_pending' => (bool) $l->unit_capital_pending, 'refill_unit_capital' => $l->refill_unit_capital === null ? null : (string) $l->refill_unit_capital, 'new_unit_capital' => $l->new_unit_capital === null ? null : (string) $l->new_unit_capital] : []),
                ...($l->cylinder_loan_id ? [
                    'partner' => ['id' => $loans[$l->cylinder_loan_id]->partner_uuid, 'name' => $loans[$l->cylinder_loan_id]->partner],
                    'loan' => ['id' => $loans[$l->cylinder_loan_id]->uuid, 'name' => '#'.$l->cylinder_loan_id.' · '.$loans[$l->cylinder_loan_id]->partner.' · '.$loans[$l->cylinder_loan_id]->loan_date],
                    ...($showPrice ? ['price' => $loans[$l->cylinder_loan_id]->price] : []),
                ] : []),
                ...($can && $p->supplier === 'direct' ? ['empty_capital' => (string) ($l->empty_capital ?? 0), 'filled_capital' => (string) ($l->filled_capital ?? 0)] : []),
                'id' => $l->uuid, 'product' => [...$option($l->product), ...($can ? ['costs' => $costs[$l->product_id] ?? []] : [])], 'origin' => $option($l->origin), 'empty' => $l->empty, 'damaged' => $l->damaged, 'added' => $l->added, ...($can ? ['capital' => (string) $l->capital] : []), 'allocations' => $l->allocations->map(fn ($a) => ['batch' => $a->batch->code, 'quantity' => $a->quantity, 'condition' => $a->condition])]);
            $data['entries'] = $p->lines->flatMap(fn ($l) => $l->receipts->map(fn ($r) => ['id' => $r->uuid, 'line_id' => $l->uuid, 'kind' => $r->kind, 'location' => $option($r->location), ...array_intersect_key($r->effectiveValues(), array_flip(['filled', 'empty', 'damaged'])), ...($can ? array_map(fn ($v) => (string) $v, array_intersect_key($r->effectiveValues(), array_flip(['filled_capital', 'empty_capital', 'damaged_capital']))) : [])]))->values();
        }

        if ($p->relationLoaded('lines') && $financial) {
            $data['distribution'] = $p->distribution_plan ?? [];
            if (! $request->user()->hasRole('Owner')) {
                foreach ($data['distribution'] as &$stop) {
                    foreach ($stop['lines'] as &$line) {
                        if (isset($line['loan'])) {
                            $line['loan']['price'] = null;
                        }
                    }
                    unset($line);
                }
                unset($stop);
            }
            $data['distribution_actual'] = app(PurchaseDistribution::class)->records($p);
            if ($request->user()->canAny(['finance.view', 'finance.expenses.create'])) {
                $p->load('expenses.transaction');
                $data['expenses'] = app(PurchaseExpenses::class)->records($p);
            }
        }

        return $data;
    }

    /** @param list<int> $products @return array<int,array<string,array<string,int>>> */
    private function costs(array $products): array
    {
        $rows = PurchaseReceiptEntry::query()->with('corrections')->join('purchase_lines', 'purchase_lines.id', '=', 'purchase_receipt_entries.purchase_line_id')->join('purchases', 'purchases.id', '=', 'purchase_lines.purchase_id')->whereIn('purchase_lines.product_id', $products)->whereNotNull('purchases.received_at')->whereIn('kind', ['refill', 'new'])->orderByDesc('purchases.receipt_date')->orderByDesc('purchase_receipt_entries.id')->select('purchase_receipt_entries.*', 'purchase_lines.product_id')->get();
        $result = [];
        foreach ($rows as $r) {
            $values = $r->effectiveValues();
            foreach (['filled', 'empty', 'damaged'] as $c) {
                if ($values[$c] > 0 && ! isset($result[$r->product_id][$r->kind.'_'.$c])) {
                    $result[$r->product_id][$r->kind.'_'.$c] = ['total' => (int) $values[$c.'_capital'], 'quantity' => (int) $values[$c]];
                }
            }
        }

        return $result;
    }
}
