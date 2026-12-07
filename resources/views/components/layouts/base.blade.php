@props(['title' => null, 'scripts' => [], 'noindex' => false])
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="h-full">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#f3eee2">
    @if ($noindex)<meta name="robots" content="noindex, nofollow">@endif
    <title>{{ isset($title) ? $title.' · Tactical Board' : 'Tactical Board' }}</title>
    <link rel="icon" href="data:image/svg+xml,{{ rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#fbf8f1"/><rect x="4" y="4" width="24" height="24" rx="2" fill="none" stroke="#1f2a44" stroke-width="2.4"/><path d="M16 4v24" stroke="#1f2a44" stroke-width="2.4"/><circle cx="16" cy="16" r="4.6" fill="none" stroke="#1f2a44" stroke-width="2.4"/></svg>') }}">
    @fonts
    @vite(array_merge(['resources/css/app.css', 'resources/js/app.js'], $scripts ?? []))
</head>
<body {{ $attributes->merge(['class' => 'min-h-full']) }}>
    {{ $slot }}
</body>
</html>
