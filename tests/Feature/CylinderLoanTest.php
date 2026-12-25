<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->owner = User::factory()->create()->syncRoles('Owner');
    $this->actingAs($this->owner);
    $this->product = Product::factory()->create();
    $this->partner = Partner::factory()->create();
    $this->location = Location::factory()->create();
    $day = today()->toDateString();
    $this->post(route('products.opening-stock.approve', $this->product), [
        'opening_date' => $day, 'entries' => [['location_id' => $this->location->uuid, 'received_date' => $day, 'details' => [
            ['purchase_mode' => 'borrow', 'condition' => 'filled', 'quantity' => 10, 'partner_id' => $this->partner->uuid, 'price' => 145000],
            ['purchase_mode' => 'borrow', 'condition' => 'empty', 'quantity' => 20, 'partner_id' => $this->partner->uuid, 'price' => 150000],
            ['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 15, 'unit_capital' => 300000],
            ['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 4, 'unit_capital' => 100000],
        ]]],
    ])->assertSessionHasNoErrors();
    $this->loan = DB::table('cylinder_loans')->where('condition', 'filled')->firstOrFail();
    $this->other = DB::table('cylinder_loans')->where('condition', 'empty')->firstOrFail();
    $this->data = ['submission_id' => (string) Str::uuid(), 'loan_id' => $this->loan->uuid, 'location_id' => $this->location->uuid, 'date' => $day, 'due_date' => $day, 'filled' => 6, 'empty' => 4];
});

it('settles a mixed return once at the locked rate without making a payment', function () {
    foreach ([1, 2] as $attempt) {
        $this->post(route('cylinder-loans.return'), $this->data)->assertSessionHasNoErrors()->assertRedirect();
    }
    $this->post(route('cylinder-loans.return'), [...$this->data, 'due_date' => today()->addDay()->toDateString()])->assertInvalid('loan_id');
    $this->assertDatabaseHas('cylinder_loans', ['id' => $this->loan->id, 'remaining' => 0]);
    $this->assertDatabaseHas('finance_obligations', ['amount' => 580000, 'partner_id' => $this->partner->id]);
    $this->assertDatabaseCount('finance_obligations', 1);
    $this->assertDatabaseCount('finance_transactions', 0);
    expect(DB::table('stock_balances')->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')->where('cylinder_loan_id', $this->loan->id)->sum('quantity'))->toEqual(0);
    $this->assertDatabaseCount('cylinder_returns', 1);
    expect(DB::table('stock_balances')->sum('quantity'))->toEqual(39);
});

it('invoices only gas on a borrowed empty cylinder and displays it in partner sales', function () {
    $this->post(route('cylinder-loans.return'), [...$this->data, 'loan_id' => $this->other->uuid, 'filled' => 15, 'empty' => 5])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('sales', ['partner_id' => $this->partner->id, 'total' => 2250000]);
    $this->assertDatabaseHas('sale_lines', ['quantity' => 15, 'unit_price' => 150000]);
    $this->assertDatabaseCount('finance_obligations', 0);
    $this->get(route('sales.index'))->assertInertia(fn (Assert $p) => $p->where('resources.data.0.loan_return', true)->where('resources.data.0.lines.0.quantity', 15));
});

it('blocks all returns until the owner locks every missing price', function () {
    DB::table('cylinder_loans')->where('id', $this->other->id)->update(['price' => null]);
    $this->post(route('cylinder-loans.return'), $this->data)->assertSessionHasErrors('loan_id');
    $this->getJson(route('cylinder-loans.options', ['missing' => 1]))->assertJsonPath('data.0.id', $this->other->uuid);
    $price = ['loan_id' => $this->other->uuid, 'price' => 140000];
    $this->post(route('cylinder-loans.price'), $price)->assertSessionHasNoErrors();
    $this->post(route('cylinder-loans.price'), $price)->assertSessionHasErrors('loan_id');
    $this->post(route('cylinder-loans.return'), [...$this->data, 'empty' => 0, 'due_date' => null])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('cylinder_loans', ['id' => $this->loan->id, 'remaining' => 4]);
    $this->assertDatabaseCount('finance_obligations', 0);
    $this->assertDatabaseCount('sales', 0);
});

it('rolls back partial withdrawals and debt if only another loan has stock', function () {
    $this->post(route('cylinder-loans.return'), [...$this->data, 'empty' => 5, 'filled' => 5])->assertSessionHasErrors('empty');
    $this->post(route('cylinder-loans.return'), [...$this->data, 'filled' => 7])->assertSessionHasErrors('filled');
    $this->assertDatabaseCount('finance_obligations', 0);
    $this->assertDatabaseCount('cylinder_returns', 0);
    expect(DB::table('stock_balances')->sum('quantity'))->toEqual(49);
});

it('denies loan management to non owners even with broad permissions', function () {
    $this->owner->syncRoles('Super Admin');
    $this->post(route('cylinder-loans.return'), $this->data)->assertForbidden();
    $this->post(route('cylinder-loans.price'), ['loan_id' => $this->loan->uuid, 'price' => 1])->assertForbidden();
});
