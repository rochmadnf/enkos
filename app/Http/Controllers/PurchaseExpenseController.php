<?php

namespace App\Http\Controllers;

use App\Http\Requests\SavePurchaseExpenseRequest;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseExpense;
use App\Support\PurchaseExpenses;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class PurchaseExpenseController extends Controller
{
    public function store(SavePurchaseExpenseRequest $request, Purchase $purchase, PurchaseExpenses $expenses): RedirectResponse
    {
        DB::transaction(function () use ($request, $purchase, $expenses): void {
            $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if (! $purchase->departed_at && ! $purchase->closed_at) {
                throw ValidationException::withMessages(['expenses' => 'Sahkan pembelian sebelum mencatat biaya susulan.']);
            }
            foreach ($request->validated('expenses', []) as $row) {
                $existing = PurchaseExpense::where('uuid', $row['id'])->lockForUpdate()->first();
                if ($existing) {
                    if ($existing->purchase_id !== $purchase->id || $existing->payload != $row) {
                        throw ValidationException::withMessages(['expenses' => 'Identitas pengeluaran sudah digunakan untuk data berbeda.']);
                    }

                    continue;
                }
                PurchaseExpense::create(['uuid' => $row['id'], 'purchase_id' => $purchase->id, 'payload' => $row, 'created_by' => $request->user()->id]);
            }
            $expenses->post($purchase, $request->user());
        }, attempts: 3);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengeluaran tambahan disahkan dan kas diperbarui.']);

        return back();
    }
}
