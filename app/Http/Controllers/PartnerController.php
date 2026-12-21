<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\PartnerListingRequest;
use App\Http\Requests\PartnerReverseGeocodeRequest;
use App\Http\Requests\SavePartnerRequest;
use App\Http\Resources\PartnerResource;
use App\Models\ApplicationSetting;
use App\Models\MasterData\Partner;
use App\Models\MasterData\PartnerPhoto;
use App\Support\Access;
use App\Support\DeleteMasterData;
use App\Support\ReverseGeocode;
use App\Support\SavePartner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PartnerController extends Controller
{
    public function index(PartnerListingRequest $request): Response
    {
        $filters = $request->validated();
        $query = Partner::query()->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where(function ($query) use ($keyword): void {
                foreach (['code', 'name', 'contact_name', 'phone', 'address'] as $field) {
                    $query->orWhere($field, 'like', "%{$keyword}%");
                }
            });
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }

        return inertia('partners/index', [
            'resources' => PartnerResource::collection($query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)),
            'filters' => $filters,
        ]);
    }

    public function create(): Response
    {
        return $this->form();
    }

    public function edit(Partner $partner): Response
    {
        return $this->form($partner);
    }

    private function form(?Partner $partner = null): Response
    {
        return inertia('partners/form', [
            'record' => $partner ? new PartnerResource($partner->load('photos')) : null,
            'photoLimits' => ApplicationSetting::current()->photoLimits()['partner'],
            'maxUploadBytes' => ini_parse_quantity(ini_get('post_max_size')) > 0 ? max(0, ini_parse_quantity(ini_get('post_max_size')) - 65536) : null,
        ]);
    }

    public function show(Partner $partner): Response
    {
        return inertia('partners/show', ['record' => new PartnerResource($partner->load('photos'))]);
    }

    public function store(SavePartnerRequest $request, SavePartner $save): RedirectResponse
    {
        $partner = $save->handle($request);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Mitra berhasil ditambahkan.']);

        return $request->user()->can('partners.view') ? to_route('partners.show', $partner) : to_route(Access::landingRoute($request->user()));
    }

    public function update(SavePartnerRequest $request, Partner $partner, SavePartner $save): RedirectResponse
    {
        $save->handle($request, $partner);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Mitra berhasil diperbarui.']);

        return $request->user()->can('partners.view') ? to_route('partners.show', $partner) : to_route(Access::landingRoute($request->user()));
    }

    public function destroy(Request $request, Partner $partner, DeleteMasterData $delete): RedirectResponse
    {
        $delete->partner($partner);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Mitra berhasil dihapus.']);

        return to_route($request->user()->can('partners.view') ? 'partners.index' : Access::landingRoute($request->user()));
    }

    public function photo(Partner $partner, PartnerPhoto $photo): StreamedResponse
    {
        abort_unless($photo->partner_id === $partner->id && Storage::disk('local')->exists($photo->path), 404);

        return Storage::disk('local')->response($photo->path, null, [
            'Content-Type' => 'image/webp', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function reverseGeocode(PartnerReverseGeocodeRequest $request, ReverseGeocode $lookup): JsonResponse
    {
        return $lookup->handle((float) $request->validated('latitude'), (float) $request->validated('longitude'));
    }
}
