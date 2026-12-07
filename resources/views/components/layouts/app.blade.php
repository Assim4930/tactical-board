@props(['title' => null, 'scripts' => []])
<x-layouts.base :title="$title" :scripts="$scripts">
    <header class="sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur-md">
        <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <div class="flex items-center gap-8">
                <x-logo />
                <nav class="hidden items-center gap-6 sm:flex">
                    <a href="{{ route('boards.index') }}" @class(['px-1 py-1 text-sm font-medium transition-colors', 'highlight text-ink' => request()->routeIs('boards.*'), 'text-graphite hover:text-ink' => ! request()->routeIs('boards.*')])>My boards</a>
                    <a href="{{ route('profile.edit') }}" @class(['px-1 py-1 text-sm font-medium transition-colors', 'highlight text-ink' => request()->routeIs('profile.*'), 'text-graphite hover:text-ink' => ! request()->routeIs('profile.*')])>Profile</a>
                </nav>
            </div>
            <x-user-menu />
        </div>
    </header>

    @if (session('status'))
        <div class="mx-auto max-w-7xl px-4 pt-5 sm:px-6" x-data="{ show: true }" x-show="show" x-init="setTimeout(() => show = false, 5000)" x-transition.opacity>
            <div class="flex items-center gap-2.5 rounded-full border border-ink/20 bg-marker/50 px-4 py-2.5 text-sm font-medium text-ink" role="status">
                <x-icon name="check" class="h-4 w-4" /> {{ session('status') }}
            </div>
        </div>
    @endif

    <main class="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
        {{ $slot }}
    </main>
</x-layouts.base>
