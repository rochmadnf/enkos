<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;

class ReverseGeocode
{
    private const float MAX_STREET_DISTANCE_METERS = 50.0;

    public function handle(float $latitude, float $longitude): JsonResponse
    {
        $failure = fn () => response()->json(['message' => 'Alamat dari peta belum dapat diperoleh. Isi alamat secara manual atau coba lagi.'], 503);
        $key = config('services.geoapify.key');
        if (! $key) {
            return $failure();
        }
        try {
            $response = Http::connectTimeout(3)->timeout(8)->get('https://api.geoapify.com/v1/geocode/reverse', ['lat' => $latitude, 'lon' => $longitude, 'format' => 'json', 'lang' => 'id', 'type' => 'street', 'limit' => 1, 'apiKey' => $key]);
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
