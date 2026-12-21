<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\LocationListingRequest;
use App\Http\Requests\ReverseGeocodeRequest;
use App\Http\Requests\SaveLocationRequest;
use App\Http\Resources\LocationResource;
use App\Models\ApplicationSetting;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\LocationPhoto;
use App\Support\SaveLocation;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LocationController extends Controller
{
    private const float MAX_STREET_DISTANCE_METERS = 50.0;

    public function index(LocationListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'type', 'page', 'per_page']);
        $query = Location::with('manager')->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$keyword}%")->orWhere('address', 'like', "%{$keyword}%")->orWhereHas('manager', fn ($m) => $m->where('name', 'like', "%{$keyword}%")));
        }
        if ($type = $filters['type'] ?? null) {
            $query->where('type', $type);
        }

        return inertia('locations/index', ['resources' => LocationResource::collection($query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)), 'filters' => $filters, 'types' => Location::TYPES]);
    }

    public function create(): Response
    {
        return $this->form();
    }

    public function edit(Location $location): Response
    {
        return $this->form($location);
    }

    private function form(?Location $location = null): Response
    {
        return inertia('locations/form', ['record' => $location ? new LocationResource($location->load('manager', 'photos')) : null, 'types' => Location::TYPES, 'photoLimits' => ApplicationSetting::current()->photoLimits()['location'], 'maxUploadBytes' => ini_parse_quantity(ini_get('post_max_size')) > 0 ? max(0, ini_parse_quantity(ini_get('post_max_size')) - 65536) : null]);
    }

    public function store(SaveLocationRequest $request, SaveLocation $save): RedirectResponse
    {
        $save->handle($request);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Lokasi berhasil ditambahkan.']);

        return to_route('locations.index');
    }

    public function update(SaveLocationRequest $request, Location $location, SaveLocation $save): RedirectResponse
    {
        $save->handle($request, $location);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Lokasi berhasil diperbarui.']);

        return to_route('locations.index');
    }

    public function managers(LocationListingRequest $request): AnonymousResourceCollection
    {
        $current = $request->validated('location_id');
        if ($current) {
            abort_unless($request->user()->can('locations.update'), 403);
        }
        $query = Employee::where('is_active', true)->where(fn ($q) => $q->whereDoesntHave('managedLocation')->when($current, fn ($q) => $q->orWhereHas('managedLocation', fn ($l) => $l->where('uuid', $current))));
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where('name', 'like', "%{$keyword}%");
        }

        return JsonResource::collection($query->orderBy('name')->orderBy('id')->paginate(20, ['uuid', 'name'])->through(fn ($e) => ['id' => $e->uuid, 'name' => $e->name]));
    }

    public function options(ListingRequest $request): AnonymousResourceCollection
    {
        $query = Location::query();
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where('name', 'like', "%{$keyword}%");
        }

        return JsonResource::collection($query->orderBy('name')->orderBy('id')->paginate(20, ['uuid', 'name'])->through(fn ($l) => ['id' => $l->uuid, 'name' => $l->name]));
    }

    public function photo(Location $location, LocationPhoto $photo): StreamedResponse
    {
        abort_unless($photo->location_id === $location->id && Storage::disk('local')->exists($photo->path), 404);

        return Storage::disk('local')->response($photo->path, null, ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function reverseGeocode(ReverseGeocodeRequest $request): JsonResponse
    {
        $failure = fn () => response()->json(['message' => 'Alamat dari peta belum dapat diperoleh. Isi alamat secara manual atau coba lagi.'], 503);
        $key = config('services.geoapify.key');
        if (! $key) {
            return $failure();
        }
        try {
            $response = Http::connectTimeout(3)->timeout(8)->get('https://api.geoapify.com/v1/geocode/reverse', ['lat' => $request->validated('latitude'), 'lon' => $request->validated('longitude'), 'format' => 'json', 'lang' => 'id', 'type' => 'street', 'limit' => 1, 'apiKey' => $key]);
            $address = $response->json('results.0.formatted');
            $street = $response->json('results.0.street');
            $distance = $response->json('results.0.distance');
            if (! $response->successful()
                || $response->json('results.0.result_type') !== 'street'
                || ! is_string($street) || trim($street) === ''
                || (! is_int($distance) && ! is_float($distance))
                || ! is_finite((float) $distance) || $distance < 0 || $distance > self::MAX_STREET_DISTANCE_METERS
                || ! is_string($address) || trim($address) === '' || mb_strlen($address) > 2000) {
                return $failure();
            }

            return response()->json(['address' => $address]);
        } catch (ConnectionException $e) {
            return $failure();
        }
    }
}
