<?php

namespace App\Http\Controllers;

use Illuminate\Http\Response;

class DeliveryOfflineController extends Controller
{
    public function shell(): Response
    {
        return response()->view('delivery-offline')->header('X-Enkos-Offline-Shell', '1')->header('Cache-Control', 'no-store');
    }

    public function worker(): Response
    {
        $manifestPath = public_path('build/manifest.json');
        abort_unless(is_file($manifestPath), 503, 'Persiapan offline belum tersedia. Coba lagi saat terhubung.');
        $manifest = json_decode(file_get_contents($manifestPath), true, flags: JSON_THROW_ON_ERROR);
        $files = [];
        $visited = [];
        $collect = function (string $key) use (&$collect, &$files, &$visited, $manifest): void {
            if (isset($visited[$key])) {
                return;
            }
            $visited[$key] = true;
            $chunk = $manifest[$key] ?? null;
            abort_unless($chunk, 503);
            foreach ([$chunk['file'], ...($chunk['css'] ?? []), ...($chunk['assets'] ?? [])] as $file) {
                $files[] = '/build/'.$file;
            }
            foreach ($chunk['imports'] ?? [] as $import) {
                $collect($import);
            }
        };
        $collect('resources/js/delivery-offline-app.tsx');
        $collect('resources/css/app.css');
        foreach ($manifest as $entry) {
            if (preg_match('/\.(woff2?|ttf)$/', $entry['file'])) {
                $files[] = '/build/'.$entry['file'];
            }
        }
        $config = ['cache' => 'enkos-delivery-shell-'.substr(hash_file('sha256', $manifestPath), 0, 16), 'shell' => route('driver.offline', absolute: false), 'tasks' => route('driver.index', absolute: false), 'assets' => array_values(array_unique($files))];

        return response('const ENKOS = '.json_encode($config, JSON_THROW_ON_ERROR).";\n".file_get_contents(resource_path('js/delivery-worker.js')), 200, ['Content-Type' => 'application/javascript', 'Cache-Control' => 'no-cache', 'Service-Worker-Allowed' => '/']);
    }
}
