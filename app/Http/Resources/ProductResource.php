<?php

namespace App\Http\Resources;

use App\Models\MasterData\ProductPrice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $data = ['id' => $this->uuid, 'name' => $this->name, 'size' => $this->size, 'stock' => [(int) $this->filled_quantity, (int) $this->empty_quantity, (int) $this->damaged_quantity, (int) $this->transit_quantity], 'can_delete' => ! (bool) $this->batches_exists && ! (bool) $this->approved_opening_exists && ! (bool) $this->purchase_lines_exists && ! (bool) $this->delivery_lines_exists, 'size_locked' => (bool) $this->opening_stock_exists || (bool) $this->batches_exists || (bool) $this->purchase_lines_exists || (bool) $this->delivery_lines_exists];
        $data['loans'] = $this->whenHas('borrowed_quantity', fn (): array => [
            'borrowed' => (int) $this->borrowed_quantity,
            'lent' => (int) $this->lent_quantity,
        ]);
        if ($request->user()->can('products.prices.view') && $this->relationLoaded('activePrice')) {
            $data['prices'] = $this->activePrice?->only(ProductPrice::FIELDS);
        }

        return $data;
    }
}
