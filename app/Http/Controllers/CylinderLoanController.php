<?php

namespace App\Http\Controllers;

use App\Http\Requests\CylinderLoanRequest;
use App\Support\CylinderLoans;
use App\Support\PurchaseStock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class CylinderLoanController extends Controller
{
    public function options(CylinderLoanRequest $request): JsonResponse
    {
        $data = $request->validated();
        $owner = $request->user()->hasRole('Owner');
        $loans = DB::table('cylinder_loans as l')
            ->join('partners as m', 'm.id', '=', 'l.partner_id')
            ->join('products as p', 'p.id', '=', 'l.product_id')
            ->leftJoin('purchases as o', 'o.id', '=', 'l.purchase_id')
            ->where('l.remaining', '>', 0)
            ->where(function ($query) use ($data, $owner): void {
                $query->where('l.active', true);
                if ($owner && isset($data['purchase_id'])) {
                    $query->orWhere('o.uuid', $data['purchase_id']);
                }
            });
        if (isset($data['departure_date'], $data['product_id'], $data['location_id'])) {
            $eligible = PurchaseStock::loans($data['product_id'], $data['location_id'], $data['departure_date'])->select('l.id');
            $loans->whereIn('l.id', $eligible);
        }
        if ($request->boolean('missing')) {
            $loans->whereNull('l.price');
        }
        foreach (['partner_id' => 'm.uuid', 'product_id' => 'p.uuid'] as $field => $column) {
            if (isset($data[$field])) {
                $loans->where($column, $data[$field]);
            }
        }
        if (isset($data['location_id'])) {
            $loans->whereExists(fn ($q) => $q->from('stock_balances as b')->join('stock_batches as s', 's.id', '=', 'b.stock_batch_id')->join('locations as t', 't.id', '=', 'b.location_id')
                ->whereColumn('s.cylinder_loan_id', 'l.id')->where('t.uuid', $data['location_id'])->where('b.whereabouts', 'location')->where('b.condition', $data['condition'] ?? 'empty')->where('b.quantity', '>', 0));
        }
        $keyword = $data['keyword'] ?? $data['q'] ?? $data['search'] ?? '';
        if ($keyword !== '') {
            $loans->where(fn ($q) => $q->where('m.name', 'like', "%$keyword%")->orWhere('p.name', 'like', "%$keyword%")->orWhere('l.loan_date', 'like', "%$keyword%")->orWhere('l.id', 'like', "%$keyword%"));
        }
        $page = $loans->select('l.*', 'p.name as product', 'm.name as partner')->orderBy('l.loan_date')->orderBy('l.id')->paginate(15)->through(function ($row) use ($owner): array {
            $condition = $row->condition === 'filled' ? 'Isi' : 'Kosong';
            $source = $row->active ? ($row->purchase_id ? 'Pembelian' : 'Saldo awal') : 'Belum berangkat';

            return ['id' => $row->uuid, 'name' => "#{$row->id} · {$row->partner} · {$row->product} · {$row->loan_date} · $source · $condition · Sisa {$row->remaining}", 'condition' => $row->condition, 'remaining' => (int) $row->remaining, 'price' => $owner ? $row->price : null, 'loan_date' => $row->loan_date];
        });

        return response()->json($page->toArray() + ['meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()]])->header('Cache-Control', 'private, no-store');
    }

    public function price(CylinderLoanRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request): void {
            $loan = DB::table('cylinder_loans')->where('uuid', $request->validated('loan_id'))->where('active', true)->whereNull('price')->lockForUpdate()->first();
            if (! $loan || ! $loan->opening_stock_detail_id) {
                throw ValidationException::withMessages(['loan_id' => 'Harga pinjaman sudah terkunci.']);
            }
            $values = ['price' => $request->integer('price'), 'updated_at' => now()];
            DB::table('cylinder_loans')->where('id', $loan->id)->update($values);
            DB::table('opening_stock_details')->where('id', $loan->opening_stock_detail_id)->update($values);
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Harga kesepakatan dikunci.']);

        return back();
    }

    public function settle(CylinderLoanRequest $request): RedirectResponse
    {
        $data = $request->validated();
        DB::transaction(function () use ($data, $request): void {
            $location = DB::table('locations')->where('uuid', $data['location_id'])->lockForUpdate()->firstOrFail();
            CylinderLoans::settle($data['loan_id'], $location->id, (int) $data['filled'], (int) $data['empty'], $data['date'], $data['due_date'] ?? null, $request->user()->id, 'direct:'.$data['submission_id']);
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengembalian tabung berhasil disahkan.']);

        return back();
    }
}
