<?php

namespace App\Http\Requests;

use App\Support\UploadPolicies;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class UpdateUploadPolicyRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('settings.update') ?? false;
    }

    public function rules(): array
    {
        $key = $this->route('policy');
        abort_unless(isset(UploadPolicies::registry()[$key]), 404);
        $definition = UploadPolicies::registry()[$key];
        $general = $key === 'general';
        $independent = $general || ! $this->boolean('follow_general');
        $images = $general || array_intersect($definition['supported_extensions'], UploadPolicies::IMAGES) !== [];
        $documents = $general || in_array('pdf', $definition['supported_extensions'], true);
        $dimensions = ! $general && array_intersect(array_filter((array) $this->input('extensions', []), is_string(...)), UploadPolicies::IMAGES) !== [];
        $custom = $dimensions && $this->input('dimension_mode') === 'custom';
        $counts = in_array($key, ['partner', 'location'], true);
        $capacity = UploadPolicies::transportMb();

        return [
            'follow_general' => FluentRule::boolean('Ikuti batas umum')->required()->when($general, fn ($rule) => $rule->declined()),
            'image_mb' => FluentRule::integer('Gambar maksimal')->excludeIf(! $images || ! $independent)->required()->min(1)->max($capacity, message: "Batas unggah tidak boleh melebihi kapasitas server {$capacity} MB."),
            'document_mb' => FluentRule::integer('Berkas maksimal')->excludeIf(! $documents || ! $independent)->required()->min(1)->max($capacity, message: "Batas unggah tidak boleh melebihi kapasitas server {$capacity} MB."),
            'extensions' => FluentRule::array(label: 'Ekstensi yang diizinkan')->excludeIf($general)->required()->min(1, message: 'Pilih minimal satu ekstensi yang diizinkan.')->each(FluentRule::string('Ekstensi yang diizinkan')->required()->distinct()->in($definition['supported_extensions'])),
            'dimension_mode' => FluentRule::string('Dimensi gambar')->excludeIf(! $dimensions)->required()->in(UploadPolicies::MODES),
            'width' => FluentRule::integer('Lebar gambar')->excludeIf(! $custom)->required()->between(1, 12000),
            'height' => FluentRule::integer('Tinggi gambar')->excludeIf(! $custom)->required()->between(1, 12000),
            'photo_min' => FluentRule::integer('Minimal jumlah foto')->excludeIf(! $counts)->required()->between(0, 10)->lessThanOrEqualTo('photo_max', message: 'Minimal jumlah foto tidak boleh melebihi maksimal jumlah foto.'),
            'photo_max' => FluentRule::integer('Maksimal jumlah foto')->excludeIf(! $counts)->required()->between(1, 10),
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isEmpty() && $this->input('dimension_mode') === 'custom' && array_intersect((array) $this->input('extensions', []), UploadPolicies::IMAGES) !== [] && $this->integer('width') * $this->integer('height') > 25000000) {
                $validator->errors()->add('height', 'Dimensi gambar maksimal 25 juta piksel total.');
            }
        }];
    }
}
