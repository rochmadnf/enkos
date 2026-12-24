<?php

namespace App\Support;

use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SaveCounterSale
{
    public function __construct(public SaleInventory $stock, public SaveSalePayment $payments) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data): Sale
    {
        abort_unless($actor->is_active && $actor->can('sales.create'), 403);

        return DB::transaction(function () use ($actor, $data): Sale {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            if ($existing = Sale::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->created_by !== $actor->id || $existing->request_payload != $data) {
                    $this->stock->invalid('sale', 'Identitas penjualan sudah digunakan untuk data berbeda.');
                }

                return $existing;
            }
            $location = $this->stock->location($data['location_id']);
            $partner = empty($data['partner_id']) ? null : Partner::where('uuid', $data['partner_id'])->where('is_active', true)->lockForUpdate()->first();
            if ((! empty($data['partner_id']) && ! $partner) || ($data['price_tier'] === 'base' && ! $partner)) {
                $this->stock->invalid('partner_id', 'Harga pangkalan hanya untuk Mitra aktif.');
            }
            if ($data['sale_date'] > today()->format('Y-m-d')) {
                $this->stock->invalid('sale_date', 'Tanggal penjualan tidak boleh melewati hari ini.');
            }
            $products = Product::whereIn('uuid', array_column($data['lines'], 'product_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            $prices = ProductPrice::latestPerProduct()->whereIn('product_prices.product_id', $products->pluck('id'))->orderBy('product_prices.product_id')->lockForUpdate()->get()->keyBy('product_id');
            $total = 0;
            foreach ($data['lines'] as $i => $row) {
                $product = $products->get($row['product_id']);
                $price = $product ? $prices->get($product->id) : null;
                if (! $price) {
                    $this->stock->invalid('lines.'.$i.'.product_id', 'Produk harus memiliki harga jual aktif.');
                }
                if (($row['kind'] === 'refill' && (int) $row['returned_empty'] !== (int) $row['quantity']) || ($row['kind'] === 'new' && (int) $row['returned_empty'] !== 0)) {
                    $this->stock->invalid('lines.'.$i.'.returned_empty', 'Refill wajib menerima tabung kosong ukuran sama sebanyak barang dijual; tabung + gas tidak menukar tabung.');
                }
                $total += $row['quantity'] * $price->{($row['kind'] === 'refill' ? 'refill_' : 'full_').$data['price_tier']};
            }
            if ($total < 1 || $total > 999999999999) {
                $this->stock->invalid('lines', 'Total tagihan di luar batas nominal yang didukung.');
            }
            if ((int) $data['expected_total'] !== $total) {
                $this->stock->invalid('expected_total', 'Harga aktif berubah atau total belum diperiksa. Periksa ulang total tagihan sebelum menyelesaikan penjualan.');
            }
            $paid = array_sum(array_column($data['payments'], 'amount'));
            if ($paid > $total || ($data['price_tier'] === 'retail' && $paid !== $total)) {
                $this->stock->invalid('payments', 'Ecer wajib dilunasi tepat sesuai total tagihan; pembayaran tidak boleh melebihi tagihan.');
            }
            if ($paid < $total && (empty($data['due_date']) || $data['due_date'] < $data['sale_date'])) {
                $this->stock->invalid('due_date', 'Jatuh tempo wajib diisi sejak tanggal penyerahan untuk tagihan belum lunas.');
            }
            $sale = Sale::create(['channel' => 'counter', 'submission_id' => $data['submission_id'], 'partner_id' => $partner?->id, 'location_id' => $location->id, 'delivered_at' => CarbonImmutable::parse($data['sale_date'])->startOfDay(), 'due_date' => $paid < $total ? $data['due_date'] : null, 'price_tier' => $data['price_tier'], 'note' => $data['note'] ?? '', 'total' => $total, 'created_by' => $actor->id, 'request_payload' => $data]);
            foreach ($data['lines'] as $row) {
                $product = $products[$row['product_id']];
                $price = $prices[$product->id];
                $line = $sale->lines()->create(['product_id' => $product->id, 'product_name' => $product->name, 'size' => $product->size, 'kind' => $row['kind'], 'quantity' => $row['quantity'], 'unit_price' => $price->{($row['kind'] === 'refill' ? 'refill_' : 'full_').$data['price_tier']}, 'product_price_id' => $price->id]);
                $allocations = $this->stock->take($actor, $product->id, $location->id, 'filled', $row['quantity'], $data['sale_date'], ['sale_id' => $sale->id], 'sale:'.$sale->id.':line:'.$line->id);
                foreach ($allocations as $allocation) {
                    $line->allocations()->create(['stock_batch_id' => $allocation['batch_id'], 'quantity' => $allocation['quantity']]);
                }
                $this->stock->unvalued($actor, $product->id, $location->id, 'empty', (int) $row['returned_empty'], $data['sale_date'], ['sale_id' => $sale->id], 'TK-KS-'.$sale->id.'-'.$line->id);
            }
            if ($paid > 0) {
                $this->payments->save($sale, $actor, ['submission_id' => (string) Str::uuid(), 'paid_date' => $data['sale_date'], 'entries' => $data['payments']]);
            }
            $sale->syncPaymentStatus();

            return $sale;
        }, attempts: 3);
    }
}
