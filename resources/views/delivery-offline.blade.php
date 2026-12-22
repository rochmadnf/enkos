<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Tugas supir — Enkos</title>
    {{ Vite::useHotFile(storage_path('framework/delivery-offline-unused.hot'))->withEntryPoints(['resources/css/app.css', 'resources/js/delivery-offline-app.tsx']) }}
</head>
<body><div id="driver-offline-root"></div></body>
</html>
