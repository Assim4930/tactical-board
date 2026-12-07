@props(['title' => null, 'heading', 'subheading' => null])
<x-layouts.base :title="$title" class="min-h-full">
    <div class="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
        <aside class="relative hidden flex-col justify-between overflow-hidden border-r border-rule p-10 lg:flex">
            <x-logo />
            <div class="panel relative mx-auto w-full max-w-sm -rotate-1 p-5">
                <span class="tape -top-3 left-1/2 -ml-10 rotate-2"></span>
                <div class="aspect-[80/117]">
                    @include('partials.hero-pitch')
                </div>
            </div>
            <blockquote class="max-w-md">
                <p class="font-display text-3xl leading-tight font-medium text-ink">Draw it. Move it. Play it back.</p>
                <p class="mt-3 text-ink-soft">Build formations, record phases of play step by step and send your line-up to the squad.</p>
            </blockquote>
        </aside>

        <main class="flex items-center justify-center px-5 py-12">
            <div class="panel w-full max-w-sm px-7 py-9">
                <div class="mb-8 lg:hidden"><x-logo /></div>
                <h1 class="font-display text-4xl font-medium tracking-tight text-ink">{{ $heading }}</h1>
                @if ($subheading)
                    <p class="mt-2 font-hand text-xl text-ink-soft">{{ $subheading }}</p>
                @endif
                <div class="mt-8">{{ $slot }}</div>
            </div>
        </main>
    </div>
</x-layouts.base>
