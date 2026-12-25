<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\OpeningStockLoanAllocation;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->syncRoles('Owner');
    $this->actingAs($this->actor);
    $this->product = Product::factory()->create();
    $this->location = Location::factory()->create();
    $this->partner = Partner::factory()->create(['name' => 'Mitra Aman', 'code' => 'MIT-001']);
});

function loanOpeningEntry(Location $location, array $details, string $date = '2026-12-01'): array
{
    return ['location_id' => $location->uuid, 'received_date' => $date, 'details' => $details];
}

function loanOpeningDetail(string $mode, string $condition, int $quantity, ?Partner $partner = null, ?int $capital = null): array
{
    return array_filter([
        'purchase_mode' => $mode, 'condition' => $condition, 'quantity' => $quantity,
        'price' => $mode === 'borrow' ? 24000 : null, 'partner_id' => $partner?->uuid, 'unit_capital' => $capital,
    ], fn (mixed $value): bool => $value !== null);
}

it('requires a positive agreed price for each borrowed opening balance', function (string $condition, ?int $price) {
    $detail = loanOpeningDetail('borrow', $condition, 1, $this->partner);
    $detail['price'] = $price;
    $this->post(route('products.opening-stock.approve', $this->product), [
        'opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [$detail])],
    ])->assertSessionHasErrors(['entries.0.details.0.price']);
    $this->assertDatabaseCount('cylinder_loans', 0);
})->with([['empty', null], ['filled', 0]]);

it('saves a loan draft without stock and restores the partner label', function () {
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [
        loanOpeningDetail('borrow', 'filled', 20, $this->partner),
    ])]];
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertSessionHasNoErrors();
    $this->assertDatabaseHas('opening_stock_details', ['purchase_mode' => 'borrow', 'partner_id' => $this->partner->id, 'unit_capital' => null, 'total_capital' => null]);
    $this->assertDatabaseCount('stock_batches', 0);
    $this->assertDatabaseCount('stock_movements', 0);
    $this->get(route('products.opening-stock.edit', $this->product))->assertInertia(fn (Assert $page) => $page
        ->where('document.entries.0.details.0.partner_id', $this->partner->uuid)
        ->where('document.entries.0.details.0.partner.name', 'Mitra Aman')
        ->where('document.entries.0.details.0.price', 24000)
        ->where('document.entries.0.details.0.unit_capital', null));
    $this->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 0)->where('loanTotals.stock', [0, 0, 0, 0]));
});

it('approves both directions once and retains owned capital at the partner using fifo independent of form order', function () {
    $data = ['opening_date' => '2026-12-25', 'entries' => [
        loanOpeningEntry($this->location, [loanOpeningDetail('lend', 'filled', 10, $this->partner)]),
        loanOpeningEntry($this->location, [loanOpeningDetail('new', 'filled', 95, capital: 200000)], '2026-12-02'),
        loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 20, $this->partner)], '2026-11-01'),
        loanOpeningEntry($this->location, [loanOpeningDetail('new', 'filled', 5, capital: 100000)], '2026-12-01'),
    ]];
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();

    expect((int) StockBalance::sum('quantity'))->toBe(110);
    expect(OpeningStockLoanAllocation::sum('quantity'))->toBe(10);
    expect((int) OpeningStockLoanAllocation::sum('capital'))->toBe(1500000);
    $sources = OpeningStockLoanAllocation::with('batch')->orderBy('id')->get();
    expect($sources->pluck('quantity')->all())->toBe([5, 5]);
    expect($sources->pluck('capital')->all())->toBe([500000, 1000000]);
    expect($sources->every(fn ($allocation) => $allocation->batch->owner_partner_id === null))->toBeTrue();
    $borrowed = $this->product->batches()->where('owner_partner_id', $this->partner->id)->sole();
    $this->assertDatabaseCount('cylinder_loans', 1);
    $this->assertDatabaseHas('cylinder_loans', ['id' => $borrowed->cylinder_loan_id, 'opening_stock_detail_id' => $borrowed->opening_stock_detail_id, 'price' => 24000, 'remaining' => 20]);
    expect($borrowed->filled_capital)->toBe(0);
    $this->assertDatabaseCount('stock_batches', 3);
    $this->assertDatabaseCount('stock_movements', 5);
    $this->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->where('record.stock', [110, 0, 0, 0])
        ->where('loanRows.data.0.stock', [10, 0, 20, 0])
        ->where('loanRows.data.0.capital', '1500000')
        ->where('loanTotals.capital', '1500000'));
    $this->get(route('products.show', [$this->product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page
        ->where('batchRows.data.0.opening_detail.purchase_mode', 'borrow')
        ->where('batchRows.data.0.opening_detail.unit_capital', null)
        ->where('batchRows.data.1.loaned', 5)->where('batchRows.data.1.loan_capital', '500000')
        ->where('batchRows.data.1.location_capital', '0')->where('batchRows.data.2.location_capital', '18000000'));
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertInvalid('opening_date');
});

it('allows all owned cylinders to be at a partner and leaves zero physical stock', function () {
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [
        loanOpeningDetail('new', 'empty', 3, capital: 100000),
        loanOpeningDetail('lend', 'empty', 3, $this->partner),
    ])]];
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();
    expect((int) StockBalance::sum('quantity'))->toBe(0);
    expect((int) OpeningStockLoanAllocation::sum('capital'))->toBe(300000);
    $this->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->where('loanTotals.stock', [0, 3, 0, 0])->where('loanTotals.capital', '300000'));
});

it('rejects re-lending borrowed stock and borrowing from another condition or location', function (string $source) {
    $other = Location::factory()->create();
    $details = [loanOpeningDetail('lend', 'filled', 2, $this->partner)];
    $entries = [loanOpeningEntry($this->location, $details)];
    if ($source === 'borrowed') {
        $entries[] = loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 10, $this->partner)]);
    } else {
        $entries[] = loanOpeningEntry($source === 'location' ? $other : $this->location, [
            loanOpeningDetail('new', $source === 'condition' ? 'empty' : 'filled', 10, capital: 100000),
        ]);
    }
    $this->post(route('products.opening-stock.approve', $this->product), ['opening_date' => '2026-12-25', 'entries' => $entries])
        ->assertInvalid('entries.0.details.0.quantity');
    $this->assertDatabaseCount('opening_stocks', 0);
    $this->assertDatabaseCount('stock_movements', 0);
})->with(['borrowed', 'condition', 'location']);

it('rejects invalid loan fields and preserves an existing draft', function (array $changes, string $field) {
    $detail = loanOpeningDetail('borrow', 'filled', 4, $this->partner);
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [$detail])]];
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertSessionHasNoErrors();
    $data['entries'][0]['details'][0] = [...$detail, ...$changes];
    $response = $this->post(route('products.opening-stock.approve', $this->product), $data)->assertInvalid('entries.0.details.0.'.$field);
    if (array_key_exists('partner_id', $changes) && $changes['partner_id'] === null) {
        $response->assertSessionHasErrors(['entries.0.details.0.partner_id' => 'Mitra wajib dipilih.']);
    }
    $this->assertDatabaseHas('opening_stock_details', ['purchase_mode' => 'borrow', 'quantity' => 4, 'partner_id' => $this->partner->id]);
    $this->assertDatabaseCount('stock_batches', 0);
})->with([
    'missing partner' => [['partner_id' => null], 'partner_id'],
    'unknown partner' => [['partner_id' => '019b5e44-1234-7123-8123-123456789abc'], 'partner_id'],
    'damaged loan' => [['condition' => 'damaged'], 'condition'],
    'capital injection' => [['unit_capital' => 100], 'unit_capital'],
    'zero capital injection' => [['unit_capital' => 0], 'unit_capital'],
    'fraction quantity' => [['quantity' => '1.5'], 'quantity'],
    'zero quantity' => [['quantity' => 0], 'quantity'],
]);

it('filters and paginates the report while totals cover every matching partner', function () {
    $others = Partner::factory()->count(6)->create();
    $second = Location::factory()->create();
    $details = [loanOpeningDetail('borrow', 'filled', 3, $this->partner)];
    foreach ($others as $partner) {
        $details[] = loanOpeningDetail('borrow', 'empty', 2, $partner);
    }
    $data = ['opening_date' => '2026-12-25', 'entries' => [
        loanOpeningEntry($this->location, $details),
        loanOpeningEntry($second, [loanOpeningDetail('borrow', 'filled', 4, $this->partner)]),
    ]];
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();
    $this->get(route('products.show', [$this->product, 'tab' => 'loans', 'per_page' => 5]))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 5)->where('loanRows.meta.total', 7)->where('loanTotals.stock', [0, 0, 7, 12])
        ->where('loanSummary.borrowed', ['filled' => 7, 'empty' => 12]));
    $this->get(route('products.show', [$this->product, 'tab' => 'loans', 'page' => 2, 'per_page' => 5]))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 2)->where('loanSummary.borrowed', ['filled' => 7, 'empty' => 12]));
    $this->get(route('products.show', [$this->product, 'tab' => 'loans', 'keyword' => 'MIT-001', 'location_id' => $this->location->uuid]))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 1)->where('loanRows.data.0.label', 'Mitra Aman')->where('loanTotals.stock', [0, 0, 3, 0]));
});

it('shows only remaining borrowed quantities after a partial return and counts missing prices globally', function () {
    $day = today()->toDateString();
    $this->post(route('products.opening-stock.approve', $this->product), [
        'opening_date' => $day,
        'entries' => [loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'empty', 5, $this->partner)], $day)],
    ])->assertSessionHasNoErrors();
    $loan = DB::table('cylinder_loans')->sole();
    $this->post(route('cylinder-loans.return'), [
        'submission_id' => (string) Str::uuid(), 'loan_id' => $loan->uuid, 'location_id' => $this->location->uuid,
        'date' => $day, 'filled' => 0, 'empty' => 3,
    ])->assertSessionHasNoErrors();
    $this->get(route('products.index'))->assertInertia(fn (Assert $page) => $page->where('resources.data.0.loans.borrowed', 2));
    $this->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->where('loanActions.missingPrices', 0)->where('loanSummary.borrowed.empty', 2)
        ->where('loanRows.data.0.stock', [0, 0, 0, 2])->where('loanTotals.stock', [0, 0, 0, 2]));

    DB::table('cylinder_loans')->where('id', $loan->id)->update(['price' => null]);
    $this->get(route('products.show', [Product::factory()->create(), 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 0)->where('loanActions.missingPrices', 1));
});

it('protects capital and opening actions but permits the stock report with product view access', function () {
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [
        loanOpeningDetail('borrow', 'filled', 3, $this->partner),
    ])]];
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();
    $viewer = User::factory()->create();
    $viewer->syncRoles([]);
    $viewer->givePermissionTo('products.view');
    $this->flushSession();
    $this->actingAs($viewer)->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertInertia(fn (Assert $page) => $page
        ->has('loanRows.data', 1)->missing('loanRows.data.0.capital')->missing('loanTotals.capital')->missing('loanActions')
        ->where('loanSummary', ['borrowed' => ['filled' => 3, 'empty' => 0], 'lent' => ['filled' => 0, 'empty' => 0]]));
    $this->get(route('products.index'))->assertInertia(fn (Assert $page) => $page
        ->where('resources.data.0.loans', ['borrowed' => 3, 'lent' => 0])->missing('resources.data.0.capital'));
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertForbidden();
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertForbidden();
    $this->get(route('products.opening-stock.partners'))->assertForbidden();
    $this->flushSession();
    $withoutAccess = User::factory()->create();
    $withoutAccess->syncRoles([]);
    $this->actingAs($withoutAccess);
    $this->get(route('products.index'))->assertForbidden();
    $this->get(route('products.show', [$this->product, 'tab' => 'loans']))->assertForbidden();
});

it('searches opening partners without requiring partner master permissions and prevents referenced partner deletion', function () {
    $manager = User::factory()->create();
    $manager->syncRoles([]);
    $manager->givePermissionTo(['products.view', 'products.opening-stock.manage', 'products.capital.view']);
    $this->flushSession();
    $this->actingAs($manager)->getJson(route('products.opening-stock.partners', ['keyword' => 'MIT-001']))
        ->assertOk()->assertJsonPath('data.0.id', $this->partner->uuid)->assertJsonPath('meta.total', 1);
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 3, $this->partner)])]];
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertSessionHasNoErrors();
    $this->partner->update(['is_active' => false]);
    $this->flushSession();
    $this->actingAs($this->actor)->delete(route('partners.destroy', $this->partner))->assertInvalid('partner');
    $this->assertModelExists($this->partner);
});

it('rolls back incoming stock and asset allocations when an outgoing movement fails', function () {
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [
        loanOpeningDetail('new', 'filled', 10, capital: 100000),
        loanOpeningDetail('lend', 'filled', 3, $this->partner),
    ])]];
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertSessionHasNoErrors();
    $event = 'eloquent.creating: '.StockMovement::class;
    Event::listen($event, function (StockMovement $movement): void {
        if ($movement->type === 'opening_loan_out') {
            throw new RuntimeException('Outgoing movement failed');
        }
    });
    try {
        $this->withoutExceptionHandling();
        expect(fn () => $this->post(route('products.opening-stock.approve', $this->product), $data))->toThrow(RuntimeException::class);
    } finally {
        Event::forget($event);
    }
    $this->assertDatabaseCount('stock_batches', 0);
    $this->assertDatabaseCount('stock_movements', 0);
    $this->assertDatabaseCount('opening_stock_loan_allocations', 0);
    expect($this->product->openingStock()->sole()->approved_at)->toBeNull();
    expect(OpeningStockDetail::count())->toBe(2);
});

it('continues to require purchase capital and disallows a loan partner on a purchase', function (string $mode, bool $withPartner) {
    $detail = loanOpeningDetail($mode, 'filled', 1, $withPartner ? $this->partner : null, $withPartner ? 100000 : null);
    $data = ['opening_date' => '2026-12-25', 'entries' => [loanOpeningEntry($this->location, [$detail])]];

    $response = $this->post(route('products.opening-stock.approve', $this->product), $data);

    $field = $withPartner ? 'partner_id' : 'unit_capital';
    $response->assertInvalid('entries.0.details.0.'.$field);
    if (! $withPartner) {
        $response->assertSessionHasErrors(['entries.0.details.0.unit_capital' => 'Modal per unit wajib diisi.']);
    }
    $this->assertDatabaseCount('opening_stocks', 0);
})->with([['refill', false], ['new', false], ['new', true]]);

it('keeps the product loan summary independent of the active tab and report search', function (string $tab) {
    $second = Location::factory()->create();
    $data = ['opening_date' => '2026-12-25', 'entries' => [
        loanOpeningEntry($this->location, [
            loanOpeningDetail('new', 'filled', 30, capital: 100000),
            loanOpeningDetail('new', 'empty', 10, capital: 100000),
            loanOpeningDetail('borrow', 'filled', 20, $this->partner),
            loanOpeningDetail('borrow', 'empty', 4, $this->partner),
            loanOpeningDetail('lend', 'filled', 5, $this->partner),
            loanOpeningDetail('lend', 'empty', 2, $this->partner),
        ]),
        loanOpeningEntry($second, [loanOpeningDetail('borrow', 'filled', 7, $this->partner)]),
    ]];
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();
    $otherProduct = Product::factory()->create();
    $this->post(route('products.opening-stock.approve', $otherProduct), [
        'opening_date' => '2026-12-25',
        'entries' => [loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 99, $this->partner)])],
    ])->assertSessionHasNoErrors();
    $locationFilter = $tab === 'stock' ? ['location_ids' => [$this->location->uuid]] : ['location_id' => $this->location->uuid];

    $this->get(route('products.show', [$this->product, 'tab' => $tab, 'keyword' => 'no matching partner', ...$locationFilter]))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('loanSummary', ['borrowed' => ['filled' => 20, 'empty' => 4], 'lent' => ['filled' => 5, 'empty' => 2]])
        ->where('record.stock', [45, 12, 0, 0]));
})->with(['stock', 'transit', 'loans', 'batch', 'history']);

it('combines selected locations in the loan summary without counting drafts', function () {
    $second = Location::factory()->create();
    $excluded = Location::factory()->create();
    $data = ['opening_date' => '2026-12-25', 'entries' => [
        loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 3, $this->partner)]),
        loanOpeningEntry($second, [loanOpeningDetail('borrow', 'empty', 4, $this->partner)]),
        loanOpeningEntry($excluded, [loanOpeningDetail('borrow', 'filled', 99, $this->partner)]),
    ]];
    $this->put(route('products.opening-stock.update', $this->product), $data)->assertSessionHasNoErrors();
    $this->get(route('products.show', $this->product))->assertInertia(fn (Assert $page) => $page
        ->where('loanSummary', ['borrowed' => ['filled' => 0, 'empty' => 0], 'lent' => ['filled' => 0, 'empty' => 0]]));
    $this->post(route('products.opening-stock.approve', $this->product), $data)->assertSessionHasNoErrors();

    $this->get(route('products.show', [$this->product, 'location_ids' => [$this->location->uuid, $second->uuid]]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('loanSummary', ['borrowed' => ['filled' => 3, 'empty' => 4], 'lent' => ['filled' => 0, 'empty' => 0]]));
});

it('lists loan quantities separately for each product using only approved balances and the selected location', function (bool $filtered, int $borrowed, array $stock) {
    $this->product->update(['name' => 'Produk A']);
    $secondLocation = Location::factory()->create();
    $this->post(route('products.opening-stock.approve', $this->product), [
        'opening_date' => '2026-12-25',
        'entries' => [
            loanOpeningEntry($this->location, [
                loanOpeningDetail('new', 'filled', 100, capital: 100000),
                loanOpeningDetail('new', 'empty', 20, capital: 100000),
                loanOpeningDetail('borrow', 'filled', 16, $this->partner),
                loanOpeningDetail('borrow', 'empty', 4, $this->partner),
                loanOpeningDetail('lend', 'filled', 10, $this->partner),
                loanOpeningDetail('lend', 'empty', 5, $this->partner),
            ]),
            loanOpeningEntry($secondLocation, [
                loanOpeningDetail('borrow', 'filled', 7, $this->partner),
                loanOpeningDetail('borrow', 'empty', 3, $this->partner),
            ]),
        ],
    ])->assertSessionHasNoErrors();
    $otherProduct = Product::factory()->create(['name' => 'Produk B']);
    $this->post(route('products.opening-stock.approve', $otherProduct), [
        'opening_date' => '2026-12-25',
        'entries' => [loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 3, $this->partner)])],
    ])->assertSessionHasNoErrors();
    $draftProduct = Product::factory()->create(['name' => 'Produk C']);
    $this->put(route('products.opening-stock.update', $draftProduct), [
        'opening_date' => '2026-12-25',
        'entries' => [loanOpeningEntry($this->location, [loanOpeningDetail('borrow', 'filled', 99, $this->partner)])],
    ])->assertSessionHasNoErrors();
    Product::factory()->create(['name' => 'Produk D']);

    $this->get(route('products.index', $filtered ? ['location_id' => $this->location->uuid] : []))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('resources.data', 4)
        ->where('resources.data.0.id', $this->product->uuid)
        ->where('resources.data.0.loans', ['borrowed' => $borrowed, 'lent' => 15])
        ->where('resources.data.0.stock', $stock)
        ->where('resources.data.1.id', $otherProduct->uuid)
        ->where('resources.data.1.loans', ['borrowed' => 3, 'lent' => 0])
        ->where('resources.data.2.id', $draftProduct->uuid)
        ->where('resources.data.2.loans', ['borrowed' => 0, 'lent' => 0])
        ->where('resources.data.3.loans', ['borrowed' => 0, 'lent' => 0]));
})->with([
    'all locations' => [false, 30, [113, 22, 0, 0]],
    'selected location' => [true, 20, [106, 19, 0, 0]],
]);

it('retains each product loan balance through list pagination and product search', function () {
    $this->product->update(['name' => 'Produk Z']);
    Product::factory()->count(5)->sequence(fn ($sequence) => ['name' => sprintf('Produk %02d', $sequence->index)])->create();
    $this->post(route('products.opening-stock.approve', $this->product), [
        'opening_date' => '2026-12-25',
        'entries' => [loanOpeningEntry($this->location, [
            loanOpeningDetail('borrow', 'filled', 3, $this->partner),
            loanOpeningDetail('borrow', 'empty', 2, $this->partner),
        ])],
    ])->assertSessionHasNoErrors();

    $this->get(route('products.index'))->assertInertia(fn (Assert $page) => $page
        ->has('resources.data', 5)->where('resources.meta.total', 6)
        ->where('resources.data.0.loans', ['borrowed' => 0, 'lent' => 0]));
    $this->get(route('products.index', ['page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('resources.data', 1)->where('resources.data.0.id', $this->product->uuid)
        ->where('resources.data.0.loans', ['borrowed' => 5, 'lent' => 0]));
    $this->get(route('products.index', ['keyword' => 'Produk Z']))->assertInertia(fn (Assert $page) => $page
        ->has('resources.data', 1)->where('resources.data.0.id', $this->product->uuid)
        ->where('resources.data.0.loans', ['borrowed' => 5, 'lent' => 0]));
});
