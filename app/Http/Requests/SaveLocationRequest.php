<?php

namespace App\Http\Requests;

use App\Models\MasterData\Location;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveLocationRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->route('location') ? 'locations.update' : 'locations.create') ?? false;
    }

    protected function prepareForValidation(): void
    {
        foreach (['retained_ids', 'removed_ids', 'replaced', 'added'] as $field) {
            if (! $this->has($field)) {
                $this->merge([$field => []]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama lokasi')->required()->max(255)->unique('locations', 'name', fn ($r) => $r->where('type', $this->input('type'))->ignore($this->route('location')?->id)),
            'type' => FluentRule::string('Tipe lokasi')->required()->in(array_keys(Location::TYPES)),
            'manager_id' => FluentRule::uuid('Penanggung jawab')->required()->exists('employees', 'uuid'),
            'address' => FluentRule::string('Alamat lokasi')->required()->max(2000),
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
