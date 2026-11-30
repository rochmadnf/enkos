<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="author" content="Rochmad Nurul Fahmi" />

    @viteReactRefresh

    @vite([ 'resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx" ])
    <x-inertia::head>
        <title>{{ $page['props']['app']['name'] ?? config('app.name', 'App Name') }}</title>
    </x-inertia::head>
</head>

<body>
    <x-inertia::app id="app-root" />
</body>
</html>
