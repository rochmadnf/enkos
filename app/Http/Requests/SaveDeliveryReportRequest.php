<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveDeliveryReportRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->routeIs('deliveries.recover') ? 'deliveries.recover' : 'deliveries.tasks') ?? false;
    }

    public function rules(): array
    {
        return ['stop_revision' => FluentRule::integer('Versi tujuan')->sometimes()->min(1),

            'submission_id' => FluentRule::uuid('Identitas laporan')->required(),
            'task_id' => FluentRule::uuid('Tugas')->required(),
            'stop_id' => FluentRule::uuid('Tujuan')->required(),
            'revision' => FluentRule::integer('Versi tugas')->required()->min(1),
            'occurred_at' => FluentRule::string('Waktu penyerahan')->required()->date()->regex('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/D'),
            'recipient' => FluentRule::string('Nama penerima')->required()->max(150),
            'note' => FluentRule::string('Catatan penyerahan')->nullable()->max(2000),
            'recovery_reason' => FluentRule::string('Alasan pemulihan')->requiredIf($this->routeIs('deliveries.recover'))->prohibitedIf(! $this->routeIs('deliveries.recover'))->max(2000),
            'lines' => FluentRule::array(label: 'Rincian penyerahan')->required()->min(1)->max(100),
            'lines.*.line_id' => FluentRule::uuid('Rincian tujuan')->required()->distinct(),
            'lines.*.loan_empty' => FluentRule::integer('Pengembalian kosong')->min(0)->max(1000000),
            'lines.*.received' => FluentRule::integer('Jumlah diterima')->required()->min(0)->max(1000000),
            'lines.*.returned_empty' => FluentRule::integer('Tabung kosong kembali')->required()->min(0)->max(1000000),
        ];
    }
}
