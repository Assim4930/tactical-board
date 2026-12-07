@props(['compact' => false])
<a href="{{ auth()->check() ? route('boards.index') : route('home') }}" {{ $attributes->merge(['class' => 'group flex items-center gap-2.5 text-ink']) }}>
    {{-- A pitch sketched in ink, slightly askew like a stamp. --}}
    <span class="relative flex h-8 w-8 -rotate-3 items-center justify-center rounded-[4px] border-[1.8px] border-ink transition-transform group-hover:rotate-0">
        <svg viewBox="0 0 32 32" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M16 2v28"/>
            <circle cx="16" cy="16" r="4.6"/>
        </svg>
    </span>
    @unless ($compact)
        <span class="font-display text-[21px] leading-none font-semibold tracking-tight">Tactical Board</span>
    @endunless
</a>
