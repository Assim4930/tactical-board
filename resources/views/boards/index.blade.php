<x-layouts.app title="Boards" :scripts="['resources/js/pages/dashboard.js']">
    <div x-data="{ creating: {{ $errors->any() ? 'true' : 'false' }} }">
        <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
                <h1 class="font-display text-5xl font-medium tracking-tight text-ink sm:text-6xl">Your boards</h1>
                <p class="mt-3 text-base text-ink-soft">{{ $boards->count() }} {{ Str::plural('board', $boards->count()) }}, private until you share them. @if ($boards->isNotEmpty())<span class="ml-1 font-hand text-xl text-pencil">pick one up where you left it ↓</span>@endif</p>
            </div>
            <button type="button" class="btn btn-primary h-11 px-5 text-[15px]" @click="creating = true; $nextTick(() => $refs.title.focus())">
                <x-icon name="plus" class="h-4 w-4" /> New board
            </button>
        </div>

        @if ($boards->isEmpty())
            <div class="panel relative mt-12 flex flex-col items-center px-6 py-20 text-center">
                <span class="tape -top-3 left-1/2 -ml-10 -rotate-3"></span>
                <span class="flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-ink text-ink"><x-icon name="board" class="h-7 w-7" /></span>
                <h2 class="mt-5 font-display text-2xl font-medium tracking-tight text-ink">Start your first board</h2>
                <p class="mt-2 max-w-sm text-sm text-graphite">Pick a starting formation. You can move every player, draw movements and record steps afterwards.</p>
                <button type="button" class="btn btn-primary mt-6" @click="creating = true; $nextTick(() => $refs.title.focus())"><x-icon name="plus" class="h-4 w-4" /> New board</button>
            </div>
        @else
            <ul class="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                @foreach ($boards as $board)
                    @php($preview = $previews[$board->id])
                    <li @class(['panel group relative p-3 transition-transform duration-200 hover:-translate-y-1 hover:rotate-0', '-rotate-1' => $loop->index % 3 === 0, 'rotate-[0.8deg]' => $loop->index % 3 === 1, '-rotate-[0.5deg]' => $loop->index % 3 === 2])>
                        <span class="tape -top-3 left-1/2 -ml-10 -rotate-3"></span>
                        <a href="{{ route('boards.show', $board) }}" class="block aspect-[105/68] overflow-hidden border border-rule bg-sheet" aria-label="Open {{ $board->title }}">
                            <svg class="board-thumb h-full w-full transition-transform duration-300 group-hover:scale-[1.02]" data-preview="{{ json_encode($preview) }}"></svg>
                        </a>
                        <div class="flex items-start justify-between gap-3 px-1 pt-3.5 pb-1">
                            <div class="min-w-0">
                                <a href="{{ route('boards.show', $board) }}" class="block truncate font-display text-xl font-medium text-ink hover:underline hover:decoration-marker hover:decoration-4 hover:underline-offset-2">{{ $board->title }}</a>
                                <p class="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-graphite">
                                    <span>{{ $board->formation ?? 'Custom' }}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{{ $preview['scenarioCount'] }} {{ Str::plural('scenario', $preview['scenarioCount']) }}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{{ $preview['stepCount'] }} {{ Str::plural('step', $preview['stepCount']) }}</span>
                                    <span aria-hidden="true">·</span>
                                    <time datetime="{{ $board->updated_at->toIso8601String() }}">{{ $board->updated_at->diffForHumans() }}</time>
                                </p>
                                @if ($board->isSharedPublicly())
                                    <span class="absolute top-6 right-6 rotate-[8deg] rounded-md border-2 border-pencil bg-sheet/90 px-2 font-hand text-lg leading-tight text-pencil">shared</span>
                                @endif
                            </div>
                            <div class="relative shrink-0" x-data="{ open: false }" @click.outside="open = false" @keydown.escape="open = false">
                                <button type="button" class="btn-icon" @click="open = !open" aria-label="Board actions for {{ $board->title }}"><x-icon name="menu" class="h-4 w-4" /></button>
                                <div x-cloak x-show="open" x-transition.opacity.duration.100ms class="panel absolute right-0 bottom-full z-20 mb-1 w-44 p-1">
                                    <a href="{{ route('boards.show', $board) }}" class="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm hover:bg-ink/5"><x-icon name="board" class="h-4 w-4" /> Open</a>
                                    <form method="POST" action="{{ route('boards.duplicate', $board) }}">
                                        @csrf
                                        <button class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm hover:bg-ink/5"><x-icon name="copy" class="h-4 w-4" /> Duplicate</button>
                                    </form>
                                    <form method="POST" action="{{ route('boards.destroy', $board) }}" onsubmit="return confirm('Delete this board and all its scenarios? This cannot be undone.')">
                                        @csrf @method('DELETE')
                                        <button class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-pencil hover:bg-pencil/8"><x-icon name="trash" class="h-4 w-4" /> Delete</button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </li>
                @endforeach
                <li>
                    <button type="button" class="flex h-full min-h-64 w-full flex-col items-center justify-center gap-2.5 rounded-[3px] border-[1.5px] border-dashed border-graphite/60 p-6 text-ink-soft transition-colors hover:border-ink hover:bg-sheet/60" @click="creating = true; $nextTick(() => $refs.title.focus())">
                        <span class="flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-ink text-ink"><x-icon name="plus" class="h-5 w-5" /></span>
                        <span class="font-display text-xl font-medium text-ink">Start a blank board</span>
                        <span class="font-hand text-lg">choose a formation in one click</span>
                    </button>
                </li>
            </ul>
        @endif

        {{-- New board modal --}}
        <div x-cloak x-show="creating" x-transition.opacity class="fixed inset-0 z-50 flex items-center justify-center bg-sheet p-4 backdrop-blur-sm" @keydown.escape.window="creating = false">
            <form method="POST" action="{{ route('boards.store') }}" class="panel w-full max-w-md p-6" @click.outside="creating = false" role="dialog" aria-modal="true" aria-labelledby="new-board-title">
                @csrf
                <h2 id="new-board-title" class="font-display text-2xl font-medium tracking-tight text-ink">New board</h2>
                <div class="mt-5">
                    <label for="title" class="field-label">Title</label>
                    <input id="title" name="title" x-ref="title" value="{{ old('title') }}" maxlength="120" placeholder="e.g. Build-up vs high press" class="input">
                    @error('title')<p class="mt-1.5 text-sm text-pencil">{{ $message }}</p>@enderror
                </div>
                <fieldset class="mt-5">
                    <legend class="field-label">Starting formation</legend>
                    <div class="grid grid-cols-3 gap-2">
                        @foreach ($formations as $formation)
                            <label class="cursor-pointer">
                                <input type="radio" name="formation" value="{{ $formation }}" class="peer sr-only" @checked(old('formation', '4-3-3') === $formation)>
                                <span class="flex h-10 items-center justify-center rounded-md border border-rule bg-sheet font-display text-base font-semibold text-ink-soft transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-sheet peer-focus-visible:outline-2 peer-focus-visible:outline-ink hover:border-ink-soft">{{ $formation }}</span>
                            </label>
                        @endforeach
                    </div>
                </fieldset>
                <div class="mt-7 flex justify-end gap-2">
                    <button type="button" class="btn btn-ghost" @click="creating = false">Cancel</button>
                    <button class="btn btn-primary">Create board</button>
                </div>
            </form>
        </div>
    </div>
</x-layouts.app>
