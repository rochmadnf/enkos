<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SavePartnerRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->route('partner') ? 'partners.update' : 'partners.create') ?? false;
    }

    protected function prepareForValidation(): void
    {
        $phone = $this->input('phone');
        if (is_string($phone)) {
            $phone = preg_replace('/[\s()\-]/', '', $phone);
            if (str_starts_with($phone, '08')) {
                $phone = '+62'.substr($phone, 1);
            } elseif (str_starts_with($phone, '628')) {
                $phone = '+'.$phone;
            }
            $this->merge(['phone' => $phone]);
        }
        foreach (['retained_ids', 'removed_ids', 'replaced', 'added'] as $field) {
            if (! $this->has($field)) {
                $this->merge([$field => []]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama Mitra')->required()->min(2)->max(120),
            'contact_name' => FluentRule::string('Nama penanggung jawab/pemilik')->required()->min(2)->max(120),
            'phone' => FluentRule::string('Nomor HP/WA')->required()->regex('/^\+628\d{8,11}$/', message: 'Nomor HP/WA harus nomor seluler Indonesia dengan panjang lokal 10–13 digit.'),
            'address' => FluentRule::string('Alamat')->required()->max(2000),
            'is_active' => FluentRule::boolean('Status Mitra')->required(),
            'latitude' => FluentRule::numeric('Garis lintang')->nullable()->requiredWith('longitude')->between(-90, 90),
            'longitude' => FluentRule::numeric('Garis bujur')->nullable()->requiredWith('latitude')->between(-180, 180),
            'retained_ids' => FluentRule::array(label: 'Foto dipertahankan')->present()->max(10),
            'retained_ids.*' => FluentRule::uuid('Foto dipertahankan')->required()->distinct(),
            'removed_ids' => FluentRule::array(label: 'Foto dihapus')->present()->max(10),
            'removed_ids.*' => FluentRule::uuid('Foto dihapus')->required()->distinct(),
            'replaced' => FluentRule::array(label: 'Foto diganti')->present()->max(10),
            'replaced.*' => FluentRule::array(label: 'Foto diganti')->required(),
            'replaced.*.id' => FluentRule::uuid('Foto diganti')->required()->distinct(),
            'replaced.*.file' => FluentRule::image('Foto pengganti')->required()->mimes('webp')->max(5120)->width(1200)->height(900),
            'added' => FluentRule::array(label: 'Foto baru')->present()->max(10),
            'added.*' => FluentRule::array(label: 'Foto baru')->required(),
            'added.*.key' => FluentRule::string('Identitas foto baru')->required()->max(100)->distinct(),
            'added.*.file' => FluentRule::image('Foto baru')->required()->mimes('webp')->max(5120)->width(1200)->height(900),
            'primary' => FluentRule::array(label: 'Foto utama')->nullable(),
            'primary.id' => FluentRule::uuid('Foto utama tersimpan')->nullable(),
            'primary.key' => FluentRule::string('Foto utama baru')->nullable()->max(100),
        ];
    }
}
