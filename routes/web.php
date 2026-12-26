<?php

use App\Http\Controllers\AccessUnavailableController;
use App\Http\Controllers\ApplicationSettingController;
use App\Http\Controllers\CashAccountController;
use App\Http\Controllers\CredentialController;
use App\Http\Controllers\CylinderLoanController;
use App\Http\Controllers\DeliveryController;
use App\Http\Controllers\DeliveryOfflineController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\FinanceController;
use App\Http\Controllers\JobPositionController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\OpeningStockController;
use App\Http\Controllers\PartnerController;
use App\Http\Controllers\PartnerPaymentController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\PurchaseExpenseController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\StockAdjustmentController;
use App\Http\Controllers\UploadPolicyController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Middleware\PermissionMiddleware;

Route::get('/driver/offline', [DeliveryOfflineController::class, 'shell'])->name('driver.offline');
Route::get('/delivery-worker.js', [DeliveryOfflineController::class, 'worker'])->name('driver.worker');

Route::middleware(['auth', 'auth.session'])->group(function (): void {
    Route::get('/settings/application', [ApplicationSettingController::class, 'edit'])->name('settings.application.edit')->can('settings.view');
    Route::patch('/settings/application/upload-policies/{policy}', [UploadPolicyController::class, 'update'])->name('settings.upload-policies.update')->can('settings.update');
    Route::post('/settings/application', [ApplicationSettingController::class, 'update'])->name('settings.application.update')->can('settings.update');
    Route::get('/access-unavailable', AccessUnavailableController::class)->name('access.unavailable');
    Route::get('/', fn () => inertia('dashboard'))->name('dashboard')->can('dashboard.view');

    Route::post('/driver/tasks/{delivery}/destinations', [DeliveryController::class, 'destination'])->name('driver.destinations.store')->can('deliveries.tasks');
    Route::get('/driver/tasks', [DeliveryController::class, 'driver'])->name('driver.index')->can('deliveries.tasks');
    Route::get('/driver/tasks/data', [DeliveryController::class, 'tasks'])->name('driver.data')->can('deliveries.tasks');
    Route::post('/driver/tasks/{delivery}/reports', [DeliveryController::class, 'report'])->name('driver.reports')->can('deliveries.tasks');
    Route::middleware(['can:sales.view', 'can:sales.payments.create'])->group(function (): void {
        Route::get('/partner-payments/create', [PartnerPaymentController::class, 'create'])->name('partner-payments.create');
        Route::get('/partner-payments/partners', [PartnerPaymentController::class, 'partners'])->name('partner-payments.partners');
        Route::get('/partner-payments/options', [PartnerPaymentController::class, 'options'])->name('partner-payments.options');
        Route::post('/partner-payments', [PartnerPaymentController::class, 'store'])->name('partner-payments.store');
    });
    Route::get('/payment-corrections/{payment:uuid}', [PartnerPaymentController::class, 'edit'])->name('partner-payments.edit')->middleware(['can:finance.view', 'can:finance.correct']);
    Route::post('/payment-corrections/{payment:uuid}', [PartnerPaymentController::class, 'correct'])->name('partner-payments.correct')->middleware(['can:finance.view', 'can:finance.correct']);
    Route::get('/finance', [FinanceController::class, 'index'])->name('finance.index')->can('finance.view');
    Route::get('/finance/documents', [FinanceController::class, 'documents'])->name('finance.documents')->can('finance.view');
    Route::post('/finance/void', [FinanceController::class, 'void'])->name('finance.void')->middleware(['can:finance.view', 'can:finance.correct']);
    Route::get('/finance/create', [FinanceController::class, 'create'])->name('finance.create')->can('finance.view');
    Route::get('/finance/options', [FinanceController::class, 'options'])->name('finance.options')->can('finance.view');
    Route::post('/finance', [FinanceController::class, 'store'])->name('finance.store')->can('finance.view');
    Route::get('/finance/transactions/{transaction}', [FinanceController::class, 'show'])->name('finance.show')->can('finance.view');
    Route::get('/finance/obligations/{obligation}', [FinanceController::class, 'obligation'])->name('finance.obligation')->can('finance.view');
    Route::get('/finance/evidence/{kind}/{uuid}', [FinanceController::class, 'evidence'])->name('finance.evidence')->can('finance.view');
    Route::get('/sales', [DeliveryController::class, 'sales'])->name('sales.index')->can('sales.view');
    Route::middleware('can:stock.correct')->group(function (): void {
        Route::get('/stock-adjustments/balance', [StockAdjustmentController::class, 'balance'])->name('stock-adjustments.balance');
        Route::get('/stock-adjustments', [StockAdjustmentController::class, 'index'])->name('stock-adjustments.index');
        Route::get('/stock-adjustments/create', [StockAdjustmentController::class, 'create'])->name('stock-adjustments.create');
        Route::post('/stock-adjustments', [StockAdjustmentController::class, 'store'])->name('stock-adjustments.store');
    });
    Route::get('/counter-sales/options', [SaleController::class, 'options'])->name('counter-sales.options');
    Route::get('/counter-sales', [SaleController::class, 'index'])->name('counter-sales.index')->can('sales.view');
    Route::get('/counter-sales/create', [SaleController::class, 'create'])->name('counter-sales.create')->middleware(['can:sales.view', 'can:sales.create']);
    Route::post('/counter-sales/quote', [SaleController::class, 'quote'])->name('counter-sales.quote')->can('sales.view');
    Route::post('/counter-sales', [SaleController::class, 'store'])->name('counter-sales.store')->can('sales.view');
    Route::get('/counter-sales/{sale}', [SaleController::class, 'show'])->name('counter-sales.show')->can('sales.view');
    Route::post('/counter-sales/{sale}/payments', [SaleController::class, 'pay'])->name('counter-sales.payments')->can('sales.view');
    Route::post('/counter-sales/{sale}/returns', [SaleController::class, 'returnSale'])->name('counter-sales.returns')->can('sales.view');
    Route::post('/counter-sales/{sale}/replacements', [SaleController::class, 'replace'])->name('counter-sales.replacements')->can('sales.view');
    Route::post('/counter-sales/{sale}/replacements/{replacement}/approve', [SaleController::class, 'approveReplacement'])->name('counter-sales.replacements.approve')->can('sales.view');
    Route::get('/cash-accounts/options', [CashAccountController::class, 'options'])->name('cash-accounts.options')->can('sales.payments.create');
    Route::get('/cash-accounts/refunds', [CashAccountController::class, 'refunds'])->name('cash-accounts.refunds')->can('sales.returns.approve');
    Route::middleware('can:cash-accounts.manage')->group(function (): void {
        Route::get('/cash-accounts/users', [CashAccountController::class, 'users'])->name('cash-accounts.users');
        Route::get('/cash-accounts', [CashAccountController::class, 'index'])->name('cash-accounts.index');
        Route::get('/cash-accounts/create', [CashAccountController::class, 'create'])->name('cash-accounts.create');
        Route::post('/cash-accounts', [CashAccountController::class, 'store'])->name('cash-accounts.store');
        Route::get('/cash-accounts/{cash_account}/edit', [CashAccountController::class, 'edit'])->name('cash-accounts.edit');
        Route::put('/cash-accounts/{cash_account}', [CashAccountController::class, 'update'])->name('cash-accounts.update');
    });
    Route::get('/deliveries/options', [DeliveryController::class, 'options'])->name('deliveries.options');
    Route::middleware('can:deliveries.view')->group(function (): void {
        Route::get('/deliveries', [DeliveryController::class, 'index'])->name('deliveries.index');
        Route::get('/deliveries/create', [DeliveryController::class, 'create'])->name('deliveries.create')->can('deliveries.create');
        Route::post('/deliveries', [DeliveryController::class, 'store'])->name('deliveries.store');
        Route::get('/deliveries/{delivery}', [DeliveryController::class, 'show'])->name('deliveries.show');
        Route::get('/deliveries/{delivery}/edit', [DeliveryController::class, 'edit'])->name('deliveries.edit')->can('deliveries.update');
        Route::put('/deliveries/{delivery}', [DeliveryController::class, 'update'])->name('deliveries.update');
        Route::post('/deliveries/{delivery}/corrections/report', [DeliveryController::class, 'correctReport'])->name('deliveries.corrections.report');
        Route::post('/deliveries/{delivery}/corrections/receipt', [DeliveryController::class, 'correctReceipt'])->name('deliveries.corrections.receipt');
        Route::post('/deliveries/{delivery}/depart', [DeliveryController::class, 'depart'])->name('deliveries.depart')->can('deliveries.approve');
        Route::post('/deliveries/{delivery}/loan-approval', [DeliveryController::class, 'approveLoan'])->name('deliveries.approveLoan');
        Route::post('/deliveries/{delivery}/recovery', [DeliveryController::class, 'recover'])->name('deliveries.recover');
        Route::put('/deliveries/{delivery}/return', [DeliveryController::class, 'saveReturn'])->name('deliveries.return');
    });

    Route::middleware('can:purchases.view')->group(function (): void {
        Route::get('/purchases/options', [PurchaseController::class, 'options'])->name('purchases.options');
        Route::get('/purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::get('/purchases/create', [PurchaseController::class, 'create'])->name('purchases.create')->can('purchases.create');
        Route::post('/purchases', [PurchaseController::class, 'store'])->name('purchases.store');
        Route::post('/purchases/classifications', [PurchaseController::class, 'saveClassification'])->name('purchases.classifications.store');
        Route::put('/purchases/classifications/{classification}', [PurchaseController::class, 'saveClassification'])->name('purchases.classifications.update');
        Route::delete('/purchases/classifications/{classification}', [PurchaseController::class, 'destroyClassification'])->name('purchases.classifications.destroy')->can('purchases.classifications.manage');
        Route::get('/purchases/{purchase}', [PurchaseController::class, 'show'])->name('purchases.show');
        Route::get('/purchases/{purchase}/edit', [PurchaseController::class, 'edit'])->name('purchases.edit')->can('purchases.update');
        Route::put('/purchases/{purchase}', [PurchaseController::class, 'update'])->name('purchases.update');
        Route::post('/purchases/{purchase}/expenses', [PurchaseExpenseController::class, 'store'])->name('purchases.expenses.store');
        Route::post('/purchases/{purchase}/depart', [PurchaseController::class, 'depart'])->name('purchases.depart')->middleware(['can:purchases.approve', 'can:purchases.capital.view']);
        Route::get('/purchases/{purchase}/receipt', [PurchaseController::class, 'receipt'])->name('purchases.receipt')->can('purchases.receipts.update');
        Route::put('/purchases/{purchase}/receipt', [PurchaseController::class, 'saveReceipt'])->name('purchases.receipt.update');
        Route::post('/purchases/{purchase}/resolution', [PurchaseController::class, 'resolve'])->name('purchases.resolve');
        Route::post('/purchases/{purchase}/close', [PurchaseController::class, 'close'])->name('purchases.close')->can('purchases.close');
        Route::get('/purchases/{purchase}/print', [PurchaseController::class, 'print'])->name('purchases.print');
    });

    Route::get('/cylinder-loans/options', [CylinderLoanController::class, 'options'])->name('cylinder-loans.options');
    Route::post('/cylinder-loans/price', [CylinderLoanController::class, 'price'])->name('cylinder-loans.price');
    Route::post('/cylinder-loans/return', [CylinderLoanController::class, 'settle'])->name('cylinder-loans.return');

    Route::get('/products/locations', [ProductController::class, 'locations'])->name('products.locations')->can('products.view');
    Route::get('/products', [ProductController::class, 'index'])->name('products.index')->can('products.view');
    Route::post('/products', [ProductController::class, 'store'])->name('products.store')->middleware(['can:products.view', 'can:products.create']);
    Route::get('/products/{product}/batches/{batch}', [ProductController::class, 'batch'])->name('products.batches.show')->can('products.view');
    Route::get('/products/{product}', [ProductController::class, 'show'])->name('products.show')->can('products.view');
    Route::delete('/products/{product}', [ProductController::class, 'destroy'])->name('products.destroy')->middleware(['can:products.view', 'can:products.delete']);
    Route::put('/products/{product}', [ProductController::class, 'update'])->name('products.update')->middleware(['can:products.view', 'can:products.update']);
    Route::put('/products/{product}/prices', [ProductController::class, 'prices'])->name('products.prices.update')->middleware(['can:products.view', 'can:products.prices.view', 'can:products.prices.update']);
    Route::middleware(['can:products.view', 'can:products.opening-stock.manage', 'can:products.capital.view'])->group(function (): void {
        Route::get('/products/opening-stock/partners', [OpeningStockController::class, 'partners'])->name('products.opening-stock.partners');
        Route::get('/products/{product}/opening-stock', [OpeningStockController::class, 'edit'])->name('products.opening-stock.edit');
        Route::put('/products/{product}/opening-stock', [OpeningStockController::class, 'update'])->name('products.opening-stock.update');
        Route::post('/products/{product}/opening-stock/approve', [OpeningStockController::class, 'approve'])->name('products.opening-stock.approve');
    });
    Route::get('/credentials', [CredentialController::class, 'edit'])->name('credentials.edit');
    Route::patch('/credentials/identity', [CredentialController::class, 'updateIdentity'])->name('credentials.identity.update');
    Route::put('/credentials/password', [CredentialController::class, 'updatePassword'])->name('credentials.password.update')->middleware('throttle:6,1');
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::get('/profile/photo', [ProfileController::class, 'photo'])->name('profile.photo');
    Route::get('/change-password', [PasswordController::class, 'edit'])->name('password.change');
    Route::put('/change-password', [PasswordController::class, 'update'])->name('password.update')->middleware('throttle:6,1');
    foreach (['users' => UserController::class, 'roles' => RoleController::class] as $prefix => $controller) {
        Route::get($prefix, [$controller, 'index'])->name("{$prefix}.index")->can("{$prefix}.view");
        Route::get("{$prefix}/create", [$controller, 'create'])->name("{$prefix}.create")->can("{$prefix}.create");
        Route::post($prefix, [$controller, 'store'])->name("{$prefix}.store")->can("{$prefix}.create");
        $parameter = $prefix === 'users' ? 'user' : 'role';
        Route::get("{$prefix}/{{$parameter}}/edit", [$controller, 'edit'])->name("{$prefix}.edit")->can("{$prefix}.update");
        Route::put("{$prefix}/{{$parameter}}", [$controller, 'update'])->name("{$prefix}.update")->can("{$prefix}.update");
        Route::delete("{$prefix}/{{$parameter}}", [$controller, 'destroy'])->name("{$prefix}.destroy")->can("{$prefix}.delete");
    }
    Route::patch('/users/{user}/status', [UserController::class, 'updateStatus'])->name('users.status.update')->can('users.update');
    Route::get('/partners/reverse-geocode', [PartnerController::class, 'reverseGeocode'])->name('partners.reverse-geocode')->middleware(PermissionMiddleware::class.':partners.create|partners.update')->middleware('throttle:60,1');
    Route::get('/partners/{partner}/photos/{photo}', [PartnerController::class, 'photo'])->name('partners.photos')->middleware(PermissionMiddleware::class.':partners.view|partners.update');
    Route::resource('partners', PartnerController::class)->middlewareFor(['index', 'show'], 'can:partners.view')->middlewareFor(['create', 'store'], 'can:partners.create')->middlewareFor(['edit', 'update'], 'can:partners.update')->middlewareFor(['destroy'], 'can:partners.delete');
    Route::get('/locations/managers', [LocationController::class, 'managers'])->name('locations.managers')->middleware(PermissionMiddleware::class.':locations.create|locations.update');
    Route::get('/locations/reverse-geocode', [LocationController::class, 'reverseGeocode'])->name('locations.reverse-geocode')->middleware(PermissionMiddleware::class.':locations.create|locations.update')->middleware('throttle:60,1');
    Route::get('/employees/locations', [LocationController::class, 'options'])->name('employees.locations')->middleware(PermissionMiddleware::class.':employees.view|employees.create|employees.update');
    Route::get('/locations/{location}/photos/{photo}', [LocationController::class, 'photo'])->name('locations.photos')->middleware(PermissionMiddleware::class.':locations.view|locations.update');
    Route::resource('locations', LocationController::class)->middlewareFor(['index', 'show'], 'can:locations.view')->middlewareFor(['create', 'store'], 'can:locations.create')->middlewareFor(['edit', 'update'], 'can:locations.update')->middlewareFor(['destroy'], 'can:locations.delete');
    Route::get('/employees/accounts', [EmployeeController::class, 'accounts'])->name('employees.accounts')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/positions', [EmployeeController::class, 'positions'])->name('employees.positions')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/filter-positions', [EmployeeController::class, 'filterPositions'])->name('employees.filter-positions')->can('employees.view');
    Route::get('/employees/roles', [EmployeeController::class, 'roles'])->name('employees.roles')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/{employee}/photo', [EmployeeController::class, 'photo'])->name('employees.photo')->middleware(PermissionMiddleware::class.':employees.view|employees.update');
    Route::resource('employees', EmployeeController::class)->middlewareFor(['index', 'show'], 'can:employees.view')->middlewareFor(['create', 'store'], 'can:employees.create')->middlewareFor(['edit', 'update'], 'can:employees.update')->middlewareFor(['destroy'], 'can:employees.delete');
    Route::get('/job-positions/{job_position}/employees', [JobPositionController::class, 'employees'])->name('job-positions.employees')->can('employees.view');
    Route::resource('job-positions', JobPositionController::class)->except('show')->middlewareFor(['index'], 'can:job-positions.view')->middlewareFor(['create', 'store'], 'can:job-positions.create')->middlewareFor(['edit', 'update'], 'can:job-positions.update')->middlewareFor(['destroy'], 'can:job-positions.delete');
    Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword'])->name('users.reset-password')->can('users.reset-password')->middleware('throttle:6,1');
});
require __DIR__.'/auth.php';
