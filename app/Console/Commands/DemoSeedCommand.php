<?php

namespace App\Console\Commands;

use Database\Seeders\DemoSeeder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\QueryException;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

#[Signature('demo:seed')]
#[Description('Mengisi data demo operasional tanpa menimpa data yang sudah ada')]
class DemoSeedCommand extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(DemoSeeder $seeder): int
    {
        try {
            $seeder->run();
        } catch (ValidationException $exception) {
            $this->error(collect($exception->errors())->flatten()->implode(' '));

            return self::FAILURE;
        } catch (QueryException $exception) {
            report($exception);
            $this->error('Pengisian demo dibatalkan karena konflik data atau struktur database. Periksa log aplikasi.');

            return self::FAILURE;
        } catch (RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        } catch (Throwable $exception) {
            report($exception);
            $this->error('Pengisian demo dibatalkan. Periksa log aplikasi.');

            return self::FAILURE;
        }

        $this->info('Data demo siap digunakan. Data yang sudah ada dipertahankan.');
        $this->table(['Kelompok data', 'Dibuat', 'Dilewati'], collect($seeder->summary)
            ->map(fn (array $counts, string $group): array => [$group, $counts['created'], $counts['skipped']])->values()->all());
        if ($seeder->credentials !== []) {
            $this->info('Akun baru — kata sandi awal: '.DemoSeeder::PASSWORD);
            $this->table(['Nama pengguna', 'Peran'], $seeder->credentials);
        }

        return self::SUCCESS;
    }
}
