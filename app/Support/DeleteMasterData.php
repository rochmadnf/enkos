<?php

namespace App\Support;

use App\Models\MasterData\CustomerReplacement;
use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryLine;
use App\Models\MasterData\DeliveryStop;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\OpeningStockEntry;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseLine;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\Sale;
use App\Models\MasterData\StockAdjustment;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class DeleteMasterData
{
    public function employee(User $actor, Employee $employee): void
    {
        DB::transaction(function () use ($actor, $employee): void {
            Access::lockUsers();
            $employee = Employee::whereKey($employee->id)->lockForUpdate()->firstOrFail();
            $user = User::findOrFail($employee->user_id);
            Access::protect($actor, $user);
            if ($actor->is($user)) {
                throw ValidationException::withMessages(['employee' => 'Anda tidak dapat menghapus data Pegawai yang terhubung ke akun sendiri.']);
            }
            Access::protectLast($user);
            if ($employee->is_active) {
                throw ValidationException::withMessages(['employee' => 'Nonaktifkan pegawai terlebih dahulu sebelum menghapusnya.']);
            }
            if (Purchase::where('driver_id', $employee->id)->exists() || Delivery::where('driver_id', $employee->id)->exists()) {
                throw ValidationException::withMessages(['employee' => 'Pegawai sudah digunakan sebagai supir pada dokumen pembelian.']);
            }
            if ($employee->managedLocation()->exists()) {
                throw ValidationException::withMessages(['employee' => 'Pegawai masih menjadi penanggung jawab Lokasi. Ganti penanggung jawab melalui menu Lokasi terlebih dahulu.']);
            }
            foreach (['finance_transactions', 'finance_obligations', 'finance_corrections', 'cash_openings'] as $table) {
                if (DB::table($table)->where('created_by', $user->id)->exists()) {
                    throw ValidationException::withMessages(['employee' => 'Akun pegawai memiliki histori keuangan. Nonaktifkan pegawai untuk menghentikan akses.']);
                }
            }
            $path = $employee->photo_path;
            $user->update(['is_active' => false]);
            Access::revokeSessions($user);
            $employee->delete();
            $this->removePhotosAfterCommit($path ? [$path] : []);
        });
    }

    public function product(Product $product): void
    {
        DB::transaction(function () use ($product): void {
            $product = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            $opening = $product->openingStock()->lockForUpdate()->first();
            if ($product->batches()->exists() || $opening?->approved_at || PurchaseLine::where('product_id', $product->id)->exists() || DeliveryLine::where('product_id', $product->id)->exists()) {
                throw ValidationException::withMessages(['product' => 'Produk sudah memiliki histori stok atau transaksi dan tidak dapat dihapus, meskipun stoknya nol.']);
            }
            $product->prices()->delete();
            $opening?->delete();
            $product->delete();
        }, attempts: 3);
    }

    public function location(Location $location): void
    {
        DB::transaction(function () use ($location): void {
            Access::lockUsers();
            $location = Location::whereKey($location->id)->lockForUpdate()->firstOrFail();
            if (Sale::where('location_id', $location->id)->exists() || CustomerReplacement::where('location_id', $location->id)->exists() || StockAdjustment::where('location_id', $location->id)->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi sudah digunakan pada penjualan, penggantian atau koreksi stok.']);
            }
            if (Purchase::where('truck_id', $location->id)->exists() || PurchaseLine::where('origin_id', $location->id)->exists() || PurchaseReceiptEntry::where('location_id', $location->id)->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi masih digunakan pada dokumen pembelian.']);
            }
            if (Delivery::where('truck_id', $location->id)->orWhere('origin_id', $location->id)->exists() || DeliveryStop::where('location_id', $location->id)->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi sudah digunakan pada dokumen pengiriman.']);
            }
            if ($location->employees()->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi masih memiliki penempatan pegawai. Pindahkan seluruh penempatan pegawai terlebih dahulu.']);
            }
            if (OpeningStockEntry::where('location_id', $location->id)->exists() || StockBalance::where('location_id', $location->id)->exists()) {
                throw ValidationException::withMessages(['location' => 'Lokasi masih digunakan dalam saldo awal atau catatan stok dan tidak dapat dihapus.']);
            }
            $this->deleteGalleryRecord($location);
        });
    }

    public function partner(Partner $partner): void
    {
        DB::transaction(function () use ($partner): void {
            $partner = Partner::whereKey($partner->id)->lockForUpdate()->firstOrFail();
            if ($partner->is_active) {
                throw ValidationException::withMessages(['partner' => 'Nonaktifkan Mitra terlebih dahulu sebelum menghapusnya.']);
            }
            if (OpeningStockDetail::where('partner_id', $partner->id)->exists()) {
                throw ValidationException::withMessages(['partner' => 'Mitra sudah digunakan dalam saldo awal pinjaman tabung dan tidak dapat dihapus.']);
            }
            if (DB::table('finance_obligations')->where('partner_id', $partner->id)->exists() || DeliveryStop::where('partner_id', $partner->id)->exists() || Sale::where('partner_id', $partner->id)->exists()) {
                throw ValidationException::withMessages(['partner' => 'Mitra sudah digunakan pada dokumen pengiriman atau tagihan.']);
            }
            $this->deleteGalleryRecord($partner);
        });
    }

    private function deleteGalleryRecord(Location|Partner $record): void
    {
        $paths = $record->photos()->lockForUpdate()->pluck('path')->all();
        $record->update(['primary_photo_id' => null]);
        $record->photos()->delete();
        $record->delete();
        $this->removePhotosAfterCommit($paths);
    }

    /** @param list<string> $paths */
    private function removePhotosAfterCommit(array $paths): void
    {
        if ($paths !== []) {
            DB::afterCommit(fn () => Storage::disk('local')->delete($paths));
        }
    }
}
