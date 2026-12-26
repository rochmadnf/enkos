<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseExpense;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use SanderMuller\FluentValidation\FluentRule;

class PurchaseExpenses
{
    /** @return array<string, mixed> */
    public static function rules(string $prefix = 'expenses'): array
    {
        return [
            $prefix => FluentRule::array(label: 'Pengeluaran tambahan')->sometimes()->list()->max(100),
            "$prefix.*.id" => FluentRule::uuid('Identitas pengeluaran')->required()->distinct(),
            "$prefix.*.account_id" => FluentRule::uuid('Akun kas')->required()->exists('cash_accounts', 'uuid'),
            "$prefix.*.category_id" => FluentRule::uuid('Kategori biaya')->required()->exists('expense_categories', 'uuid'),
            "$prefix.*.occurred_date" => FluentRule::date('Tanggal pengeluaran')->required()->format('Y-m-d')->beforeOrEqual('today'),
            "$prefix.*.method" => FluentRule::string('Metode pembayaran')->required()->in(['cash', 'transfer']),
            "$prefix.*.amount" => FluentRule::integer('Nominal pengeluaran')->required()->min(1)->max(999999999999),
            "$prefix.*.note" => FluentRule::string('Keterangan pengeluaran')->required()->max(2000),
        ];
    }

    /** @param list<array<string, mixed>> $rows */
    public function draft(Purchase $purchase, User $actor, array $rows): void
    {
        if (! $actor->can('finance.expenses.create')) {
            abort_unless($rows === [], 403);

            return;
        }
        $ids = [];
        foreach ($rows as $i => $row) {
            $ids[] = $row['id'];
            $expense = PurchaseExpense::where('uuid', $row['id'])->lockForUpdate()->first();
            if ($expense && ($expense->purchase_id !== $purchase->id || $expense->finance_transaction_id)) {
                throw ValidationException::withMessages(["expenses.$i.amount" => 'Pengeluaran sudah disahkan atau identitas digunakan pada pembelian lain.']);
            }
            PurchaseExpense::updateOrCreate(['uuid' => $row['id']], ['purchase_id' => $purchase->id, 'payload' => $row, 'created_by' => $expense?->created_by ?? $actor->id]);
        }
        $purchase->expenses()->whereNull('finance_transaction_id')->whereNotIn('uuid', $ids)->delete();
    }

    public function post(Purchase $purchase, User $actor): void
    {
        foreach ($purchase->expenses()->whereNull('finance_transaction_id')->orderBy('id')->lockForUpdate()->get() as $expense) {
            $row = $expense->payload;
            try {
                app(SaveFinance::class)->save($actor, [
                    'operation' => 'transaction', 'kind' => 'expense', 'submission_id' => $expense->uuid,
                    'purchase_id' => $purchase->uuid, 'account_id' => $row['account_id'], 'category_id' => $row['category_id'],
                    'occurred_date' => $row['occurred_date'], 'method' => $row['method'], 'amount' => (int) $row['amount'],
                    'fee' => 0, 'note' => $row['note'],
                ]);
            } catch (ValidationException $exception) {
                throw ValidationException::withMessages(['expenses' => collect($exception->errors())->flatten()->first()]);
            }
            $expense->update(['finance_transaction_id' => FinanceTransaction::where('submission_id', $expense->uuid)->sole()->id]);
        }
    }

    /** @return list<array<string, mixed>> */
    public function records(Purchase $purchase): array
    {
        $accounts = CashAccount::whereIn('uuid', $purchase->expenses->map(fn ($e) => $e->payload['account_id']))->orWhereIn('id', $purchase->expenses->map(fn ($e) => $e->transaction?->cash_account_id)->filter())->get()->keyBy('uuid');
        $categories = DB::table('expense_categories')->whereIn('uuid', $purchase->expenses->map(fn ($e) => $e->payload['category_id']))->orWhereIn('id', $purchase->expenses->map(fn ($e) => $e->transaction?->expense_category_id)->filter())->get()->keyBy('uuid');

        return $purchase->expenses->map(function (PurchaseExpense $expense) use ($accounts, $categories): array {
            $row = $expense->payload;
            $transaction = $expense->transaction;

            $account = $transaction ? $accounts->firstWhere('id', $transaction->cash_account_id) : $accounts->get($row['account_id']);
            $category = $transaction ? $categories->firstWhere('id', $transaction->expense_category_id) : $categories->get($row['category_id']);

            return [...$row,
                'method' => $transaction?->method ?? $row['method'],
                'amount' => (string) ($transaction?->amount ?? $row['amount']),
                'occurred_date' => $transaction?->occurred_date->format('Y-m-d') ?? $row['occurred_date'],
                'note' => $transaction?->note ?? $row['note'],
                'account' => ['id' => $account?->uuid ?? $row['account_id'], 'name' => $account?->name ?? 'Akun tidak tersedia'],
                'category' => ['id' => $category?->uuid ?? $row['category_id'], 'name' => $category?->name ?? 'Kategori tidak tersedia'],
                'transaction_id' => $transaction?->uuid, 'voided' => (bool) $transaction?->voided_at,
            ];
        })->all();
    }
}
