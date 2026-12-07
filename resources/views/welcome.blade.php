<x-layouts.base>
    <div class="relative min-h-dvh overflow-hidden">
        <header class="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
            <x-logo />
            <div class="flex items-center gap-2">
                <a href="{{ route('login') }}" class="btn btn-ghost">Sign in</a>
                <a href="{{ route('register') }}" class="btn btn-primary">Get started</a>
            </div>
        </header>

        <main class="mx-auto grid max-w-7xl items-center gap-14 px-5 pt-10 pb-24 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
            <div class="max-w-xl">
                <p class="eyebrow">Football tactics, on paper</p>
                <h1 class="mt-5 font-display text-5xl leading-[1.02] font-medium tracking-tight text-ink sm:text-6xl">Your game plan, <span class="highlight">on one sheet.</span></h1>
                <p class="mt-6 text-lg leading-relaxed text-ink-soft">Set a formation, drag players into position, draw passes, runs and pressing lines, then record each phase as a step and watch it play back.</p>
                <div class="mt-9 flex flex-wrap items-center gap-3">
                    <a href="{{ route('register') }}" class="btn btn-primary h-12 px-6 text-base">Create a free board</a>
                    <a href="{{ route('login') }}" class="btn btn-outline h-12 px-6 text-base">I have an account</a>
                </div>
                <dl class="mt-16 grid max-w-lg grid-cols-3 gap-6 border-t border-rule pt-8">
                    <div><dt class="eyebrow">Formations</dt><dd class="mt-1.5 font-display text-2xl font-medium text-ink">6 + yours</dd></div>
                    <div><dt class="eyebrow">Animation</dt><dd class="mt-1.5 font-display text-2xl font-medium text-ink">Step by step</dd></div>
                    <div><dt class="eyebrow">Share</dt><dd class="mt-1.5 font-display text-2xl font-medium text-ink">Line-up cards</dd></div>
                </dl>
            </div>

            <div class="relative mx-auto w-full max-w-md lg:max-w-none">
                <div class="panel relative rotate-[1.5deg] p-5 sm:p-7">
                    <span class="tape -top-3 left-10 -rotate-6"></span>
                    <span class="tape -top-3 right-10 rotate-[5deg]"></span>
                    <div class="mx-auto aspect-[80/117] max-h-[70vh]">
                        @include('partials.hero-pitch')
                    </div>
                </div>
                <p class="absolute -bottom-6 -left-2 -rotate-3 bg-[#fdf1a8] px-4 py-2 font-hand text-2xl leading-tight text-[#5a4a12] shadow-[0_6px_14px_-8px_rgb(60_45_20/0.5)] sm:-left-8">draw it, move it,<br>play it back.</p>
            </div>
        </main>
    </div>
</x-layouts.base>
