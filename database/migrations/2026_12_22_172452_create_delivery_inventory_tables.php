<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->createIfMissing('deliveries', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('purchase_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('origin_id')->nullable()->constrained('locations')->restrictOnDelete();
            $table->foreignId('truck_id')->constrained('locations')->restrictOnDelete();
            $table->foreignId('driver_id')->constrained('employees')->restrictOnDelete();
            $table->unsignedInteger('revision')->default(1);
            $table->date('departure_date');
            $table->text('note')->nullable();
            $table->timestamp('departed_at')->nullable();
            $table->foreignId('departed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('returned_at')->nullable();
            $table->json('return_entries')->nullable();
            $table->foreignId('return_recorded_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('return_recorded_at')->nullable();
            $table->foreignId('returned_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->index(['driver_id', 'departed_at']);
        });
        $this->createIfMissing('delivery_stops', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('delivery_id')->constrained()->restrictOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('name');
            $table->text('address')->nullable();
            $table->date('due_date')->nullable();
            $table->unsignedInteger('position');
            $table->timestamps();
        });
        $this->createIfMissing('delivery_lines', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('delivery_stop_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('kind', 20);
            $table->string('condition', 20)->default('filled');
            $table->unsignedInteger('quantity');
            $table->foreignId('product_price_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('unit_price')->nullable();
            $table->timestamps();
        });
        $this->createIfMissing('delivery_allocations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('delivery_line_id')->constrained()->restrictOnDelete();
            $table->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('consumed')->default(0);
            $table->unsignedInteger('returned')->default(0);
            $table->timestamps();
        });
        $this->createIfMissing('delivery_reports', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('delivery_stop_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedInteger('revision');
            $table->json('payload');
            $table->string('status', 30);
            $table->timestamp('occurred_at');
            $table->timestamp('processed_at')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->text('recovery_reason')->nullable();
            $table->text('message')->nullable();
            $table->timestamps();
        });
        $this->createIfMissing('delivery_report_conflicts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('delivery_report_id')->constrained()->restrictOnDelete();
            $table->uuid('submission_id');
            $table->json('payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();

        });
        if (! Schema::hasIndex('delivery_report_conflicts', ['delivery_report_id', 'submission_id'], 'unique')) {
            Schema::table('delivery_report_conflicts', function (Blueprint $table): void {
                $table->unique(['delivery_report_id', 'submission_id'], 'delivery_conflict_submission_unique');
            });
        }
        foreach (['delivery_report_id' => 'delivery_reports', 'created_by' => 'users'] as $column => $target) {
            if (! collect(Schema::getForeignKeys('delivery_report_conflicts'))->contains(fn ($key) => $key['columns'] === [$column])) {
                Schema::table('delivery_report_conflicts', function (Blueprint $table) use ($column, $target): void {
                    $table->foreign($column)->references('id')->on($target)->restrictOnDelete();
                });
            }
        }
        $this->createIfMissing('sales', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('delivery_report_id')->unique()->constrained()->restrictOnDelete();
            $table->foreignId('partner_id')->constrained()->restrictOnDelete();
            $table->timestamp('delivered_at');
            $table->date('due_date');
            $table->unsignedBigInteger('total');
            $table->string('payment_status', 30)->default('unpaid');
            $table->timestamps();
        });
        $this->createIfMissing('delivery_corrections', function (Blueprint $table): void {
            $table->id();
            $table->uuid('submission_id')->unique();
            $table->foreignId('delivery_id')->constrained()->restrictOnDelete();
            $table->foreignId('delivery_report_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('purchase_receipt_entry_id')->nullable()->constrained()->restrictOnDelete();
            $table->json('before_payload');
            $table->json('after_payload');
            $table->text('reason');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::table('stock_movements', function (Blueprint $table): void {
            if (! Schema::hasColumn('stock_movements', 'delivery_id')) {
                $table->foreignId('delivery_id')->nullable()->constrained()->restrictOnDelete();
            }
        });
        $allocationCapital = collect(Schema::getColumns('purchase_allocations'))->firstWhere('name', 'capital');
        if (! $allocationCapital['nullable']) {
            Schema::table('purchase_allocations', function (Blueprint $table): void {
                $table->unsignedBigInteger('capital')->nullable()->change();
            });
        }
        $capitalColumns = collect(Schema::getColumns('stock_batches'))->keyBy('name');
        Schema::table('stock_batches', function (Blueprint $table) use ($capitalColumns): void {
            if (! Schema::hasColumn('stock_batches', 'delivery_report_id')) {
                $table->foreignId('delivery_report_id')->nullable()->constrained()->restrictOnDelete();
            }
            if (! Schema::hasColumn('stock_batches', 'superseded_at')) {
                $table->timestamp('superseded_at')->nullable();
            }
            foreach (['filled_capital', 'empty_capital', 'damaged_capital'] as $column) {
                if (! $capitalColumns[$column]['nullable']) {
                    $table->unsignedBigInteger($column)->nullable()->change();
                }
            }
        });
    }

    private function createIfMissing(string $name, Closure $columns): void
    {
        if (! Schema::hasTable($name)) {
            Schema::create($name, $columns);
        }
    }

    public function down(): void
    {
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('delivery_report_id');
            $table->dropColumn('superseded_at');
        });
        Schema::table('stock_movements', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('delivery_id');
        });
        foreach (['delivery_corrections', 'sales', 'delivery_report_conflicts', 'delivery_reports', 'delivery_allocations', 'delivery_lines', 'delivery_stops', 'deliveries'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
