<x-layouts.base :title="$title" :scripts="['resources/js/pages/viewer.js']" noindex class="min-h-dvh lg:h-dvh lg:overflow-hidden">
<div id="viewer" class="flex min-h-dvh flex-col lg:h-dvh">
    <header class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-rule bg-paper px-3 sm:px-5">
        <div class="flex min-w-0 items-center gap-3">
            <x-logo compact class="shrink-0" />
            <span class="h-6 w-px shrink-0 bg-rule"></span>
            <div class="min-w-0">
                <h1 class="truncate font-display text-lg font-medium text-ink">{{ $title }}</h1>
                <p class="text-[11px] font-semibold tracking-wider text-graphite uppercase">Read-only board</p>
            </div>
        </div>
        @guest
            <a href="{{ route('register') }}" class="btn btn-primary shrink-0"><x-icon name="plus" class="h-4 w-4" /><span class="hidden sm:inline">Make your own board</span><span class="sm:hidden">Sign up</span></a>
        @else
            <a href="{{ route('boards.index') }}" class="btn btn-outline shrink-0"><x-icon name="grid" class="h-4 w-4" /> My boards</a>
        @endguest
    </header>

    <div class="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section class="flex min-h-0 min-w-0 flex-1 flex-col">
            <div class="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-rule px-3 text-xs">
                <p class="truncate text-graphite" data-step-caption></p>
                <span data-step-badge class="shrink-0 font-hand text-lg text-ink"></span>
            </div>

            <div class="relative h-[62vh] p-2 sm:p-4 lg:h-auto lg:min-h-0 lg:flex-1">
                <div class="panel relative h-full p-2 sm:p-3">
                    <span class="tape -top-3 left-10 hidden -rotate-6 sm:block"></span>
                    <svg id="viewer-svg" class="board-svg mx-auto block h-full w-full" role="img" aria-label="Football pitch"></svg>
                </div>
            </div>

            <div class="shrink-0 border-t border-rule bg-paper px-2 py-2 sm:px-3">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div class="flex items-center gap-0.5 rounded-lg border border-rule bg-sheet p-0.5">
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-restart" title="Restart" aria-label="Restart"><x-icon name="restart" class="h-4 w-4" /></button>
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-prev" title="Previous step (←)" aria-label="Previous step"><x-icon name="prev" class="h-4 w-4" /></button>
                        <button type="button" class="flex h-8 w-10 items-center justify-center rounded-md bg-ink text-sheet transition-colors hover:bg-ink-soft disabled:opacity-40" data-action="timeline-toggle" title="Play / pause (Space)" aria-label="Play">
                            <x-icon name="play" class="h-4 w-4" data-icon-play />
                            <x-icon name="pause" class="hidden h-4 w-4" data-icon-pause />
                        </button>
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-next" title="Next step (→)" aria-label="Next step"><x-icon name="next" class="h-4 w-4" /></button>
                    </div>
                    <label class="flex items-center gap-1.5 text-xs text-graphite">
                        <span class="sr-only sm:not-sr-only">Speed</span>
                        <select data-speed class="input h-8 w-[4.5rem] px-2 text-xs">
                            @foreach ([0.25, 0.5, 1, 1.5, 2, 3] as $speed)
                                <option value="{{ $speed }}" @selected($speed == 1)>{{ $speed }}×</option>
                            @endforeach
                        </select>
                    </label>
                    <ol id="timeline-steps" class="order-last flex w-full min-w-0 gap-2 overflow-x-auto py-0.5 lg:order-none lg:w-auto lg:flex-1" aria-label="Animation steps"></ol>
                </div>
            </div>
        </section>

        <aside class="shrink-0 border-t border-rule bg-paper p-4 lg:w-[300px] lg:overflow-y-auto lg:border-t-0 lg:border-l" aria-label="Board details">
            @if ($description)
                <h2 class="field-label">Notes</h2>
                <p class="text-sm leading-relaxed whitespace-pre-line text-ink-soft">{{ $description }}</p>
            @endif
            <h2 @class(['field-label', 'mt-6' => $description])>Scenarios</h2>
            <ul class="space-y-1.5" data-scenario-list></ul>
            <p class="mt-6 text-xs leading-relaxed text-graphite">You are looking at the last saved version of this board. Press play to watch each step animate into the next.</p>
        </aside>
    </div>
</div>

@php($viewerConfig = ['document' => $document])
<script type="application/json" id="viewer-config">@json($viewerConfig, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES)</script>
</x-layouts.base>
