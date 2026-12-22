<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveStockAdjustmentRequest;
use App\Http\Requests\StockAdjustmentBalanceRequest;
use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockAdjustment;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\User;
use App\Support\SaleInventory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StockAdjustmentController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $query = StockAdjustment::with(['product', 'location', 'author'])->orderByDesc('id');
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where(fn ($q) => $q->where('reason', 'like', '%'.$keyword.'%')->orWhereHas('product', fn ($p) => $p->where('name', 'like', '%'.$keyword.'%')));
        }

        return inertia('stock-adjustments/index', ['resources' => JsonResource::collection($query->paginate($request->validated('per_page') ?? 15)->withQueryString()->through(fn ($row) => ['id' => $row->uuid, 'product' => $row->product->name, 'location' => $row->location->name, 'reason' => $row->reason, 'before' => $row->before_payload, 'after' => $row->after_payload, 'actor' => $row->author->name, 'date' => $row->created_at->format('d/m/Y H:i:s')])), 'filters' => $request->safe()->only(['keyword', 'page', 'per_page'])]);
    }

    public function create(): Response
    {
        return inertia('stock-adjustments/form', ['submissionId' => (string) Str::uuid()]);
    }

    public function balance(StockAdjustmentBalanceRequest $request): JsonResponse
    {
        $product = Product::where('uuid', $request->validated('product_id'))->firstOrFail();
        $location = Location::where('uuid', $request->validated('location_id'))->where('type', '!=', 'truck')->firstOrFail();

        return response()->json($this->counts($product->id, $location->id))->header('Cache-Control', 'private, no-store');
    }

    public function store(SaveStockAdjustmentRequest $request, SaleInventory $stock): RedirectResponse
    {
        $data = $request->validated();
        DB::transaction(function () use ($request, $stock, $data): void {
            $actor = $request->user();
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            if ($existing = StockAdjustment::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->created_by !== $actor->id || $existing->request_payload != $data) {
                    $stock->invalid('adjustment', 'Identitas koreksi sudah digunakan untuk data berbeda.');
                }

                return;
            }
            $location = $stock->location($data['location_id']);
            $product = Product::where('uuid', $data['product_id'])->lockForUpdate()->firstOrFail();
            StockBalance::where('location_id', $location->id)->where('whereabouts', 'location')->whereHas('batch', fn ($q) => $q->where('product_id', $product->id))->orderBy('id')->lockForUpdate()->get();
            $before = $this->counts($product->id, $location->id);
            $after = [];
            foreach ($before as $condition => $quantity) {
                if ($quantity !== (int) $data['expected_'.$condition]) {
                    $stock->invalid('adjustment', 'Stok berubah sejak diperiksa. Muat ulang catatan stok dan cocokkan lagi hasil hitung fisik.');
                }
                $after[$condition] = (int) $data[$condition];
            }
            if ($before === $after) {
                $stock->invalid('adjustment', 'Jumlah aktual sama dengan catatan stok; tidak ada koreksi yang perlu disahkan.');
            }
            $adjustment = StockAdjustment::create(['submission_id' => $data['submission_id'], 'product_id' => $product->id, 'location_id' => $location->id, 'reason' => $data['reason'], 'request_payload' => $data, 'before_payload' => $before, 'after_payload' => $after, 'created_by' => $actor->id]);
            foreach ($before as $condition => $quantity) {
                $difference = $after[$condition] - $quantity;
                $key = 'ADJ-'.$adjustment->id.'-'.$condition;
                if ($difference < 0) {
                    $stock->take($actor, $product->id, $location->id, $condition, -$difference, today()->format('Y-m-d'), ['stock_adjustment_id' => $adjustment->id], $key.':out');
                } elseif ($difference > 0) {
                    $stock->unvalued($actor, $product->id, $location->id, $condition, $difference, today()->format('Y-m-d'), ['stock_adjustment_id' => $adjustment->id], $key);
                }
            }
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Koreksi stok aktual dan jejak audit disahkan. Tambahan stok dicatat belum dinilai.']);

        return to_route('stock-adjustments.index');
    }

    /** @return array{filled:int,empty:int,damaged:int} */
    private function counts(int $product, int $location): array
    {
        $rows = StockBalance::where('location_id', $location)->where('whereabouts', 'location')->whereHas('batch', fn ($q) => $q->where('product_id', $product))->select('condition')->selectRaw('SUM(quantity) as quantity')->groupBy('condition')->pluck('quantity', 'condition');

        return ['filled' => (int) ($rows['filled'] ?? 0), 'empty' => (int) ($rows['empty'] ?? 0), 'damaged' => (int) ($rows['damaged'] ?? 0)];
    }
}
