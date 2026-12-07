<x-layouts.base :title="$board->title" :scripts="['resources/js/pages/editor.js']" noindex class="h-dvh overflow-hidden">
@php
    // Five tool groups on the rail; a group with several tools shows them as chips above the pitch.
    $toolGroups = [
        'move' => ['Move', 'select', [['select', 'Select & move', 'V']]],
        'players' => ['Players', 'player', [['player', 'Your team', 'P'], ['opponent', 'Opponent', 'O']]],
        'arrows' => ['Arrows', 'pass', [['pass', 'Pass', 'A'], ['run', 'Run', 'R'], ['ball', 'Dribble', 'B'], ['defline', 'Defence line', 'L'], ['pressline', 'Press line', 'K']]],
        'draw' => ['Draw', 'draw', [['draw', 'Pen', 'F'], ['zone', 'Zone', 'Z']]],
        'erase' => ['Erase', 'delete', [['delete', 'Erase', 'X']]],
    ];
@endphp
<div id="editor" class="flex h-dvh flex-col">
    {{-- ============================================================ Top navigation --}}
    <header class="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3 sm:gap-3 sm:px-5">
        <x-logo compact class="shrink-0 sm:hidden" />
        <x-logo class="hidden shrink-0 sm:flex" />
        <span class="mx-1 hidden h-7 w-px bg-rule md:block"></span>
        <div class="flex min-w-0 flex-1 items-baseline gap-3">
            <label for="board-title" class="sr-only">Board title</label>
            <input id="board-title" data-bind="board.title" maxlength="120" class="h-9 w-full max-w-80 min-w-0 truncate rounded-md border border-transparent bg-transparent px-2 font-display text-[21px] font-medium text-ink transition-colors hover:border-rule focus:border-ink focus:bg-sheet focus:outline-none">
            <span data-save-status class="hidden shrink-0 font-hand text-lg text-graphite md:inline" aria-live="polite"></span>
        </div>

        <div class="flex items-center">
            <button type="button" class="btn-icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo"><x-icon name="undo" class="h-[18px] w-[18px]" /></button>
            <button type="button" class="btn-icon" data-action="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><x-icon name="redo" class="h-[18px] w-[18px]" /></button>
        </div>
        <button type="button" class="btn btn-outline" data-action="share" title="Share a read-only link"><x-icon name="share" class="h-4 w-4" /><span class="hidden sm:inline">Share</span></button>
        <div class="relative" x-data="{ open: false }" @click.outside="open = false" @keydown.escape.window="open = false">
            <button type="button" class="btn btn-primary" @click="open = !open" :aria-expanded="open" aria-haspopup="menu"><x-icon name="export" class="h-4 w-4" /><span class="hidden sm:inline">Export</span></button>
            <div x-cloak x-show="open" x-transition.opacity.duration.100ms role="menu" class="panel absolute right-0 z-50 mt-2 w-72 p-1.5" @click="open = false">
                <button type="button" role="menuitem" data-action="export-lineup" class="flex w-full items-start gap-3 rounded-md bg-marker/30 px-3 py-2.5 text-left hover:bg-marker/50"><x-icon name="formation" class="mt-0.5 h-4 w-4 text-ink" /><span><span class="block text-sm font-semibold text-ink">Line-up card</span><span class="text-xs text-ink-soft">Your XI on one sheet, ready to send</span></span></button>
                <button type="button" role="menuitem" data-action="export-png" class="flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left hover:bg-ink/5"><x-icon name="image" class="mt-0.5 h-4 w-4 text-graphite" /><span><span class="block text-sm font-semibold text-ink">PNG image</span><span class="text-xs text-graphite">Current frame, high resolution</span></span></button>
                <button type="button" role="menuitem" data-action="export-svg" class="flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left hover:bg-ink/5"><x-icon name="code" class="mt-0.5 h-4 w-4 text-graphite" /><span><span class="block text-sm font-semibold text-ink">SVG vector</span><span class="text-xs text-graphite">Scalable, editable in design tools</span></span></button>
                <button type="button" role="menuitem" data-action="export-print" class="flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left hover:bg-ink/5"><x-icon name="printer" class="mt-0.5 h-4 w-4 text-graphite" /><span><span class="block text-sm font-semibold text-ink">Print / PDF</span><span class="text-xs text-graphite">Every step of the scenario, one sheet</span></span></button>
            </div>
        </div>
        <button type="button" class="btn-icon lg:hidden" data-action="toggle-inspector" aria-label="Show settings panel"><x-icon name="sliders" class="h-[18px] w-[18px]" /></button>
        <span class="mx-0.5 hidden h-7 w-px bg-rule sm:block"></span>
        <div class="hidden sm:block"><x-user-menu /></div>
    </header>

    <div class="flex min-h-0 flex-1 flex-col lg:flex-row">
        {{-- ======================================================== Tool rail --}}
        <nav aria-label="Tactical tools" class="order-last flex shrink-0 items-center justify-around gap-1 border-t border-rule bg-paper px-2 py-1.5 lg:order-first lg:w-[92px] lg:flex-col lg:justify-start lg:gap-1.5 lg:border-t-0 lg:border-r lg:px-0 lg:py-5">
            @foreach ($toolGroups as $group => [$label, $default, $members])
                @if ($group === 'erase')
                    <span class="mx-1 hidden h-px w-10 border-t border-dashed border-rule lg:my-1.5 lg:block"></span>
                @endif
                <button type="button" class="tool-btn" data-tool="{{ $default }}" data-tool-group="{{ $group }}" data-members="{{ collect($members)->pluck(0)->join(',') }}" aria-pressed="false"
                    title="{{ collect($members)->map(fn ($t) => $t[1].' ('.$t[2].')')->join(' · ') }}">
                    <x-icon :name="$default" class="h-6 w-6" />
                    <span class="tool-label px-0.5">{{ $label }}</span>
                </button>
            @endforeach
        </nav>

        {{-- ======================================================== Stage --}}
        <section class="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <div class="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 text-xs">
                @foreach ($toolGroups as $group => [$label, $default, $members])
                    @if (count($members) > 1)
                        <div data-tool-options="{{ collect($members)->pluck(0)->join(',') }}" class="hidden items-center gap-1.5" role="group" aria-label="{{ $label }}">
                            @foreach ($members as [$tool, $toolLabel, $key])
                                <button type="button" class="chip" data-tool="{{ $tool }}" aria-pressed="false" title="{{ $toolLabel }} ({{ $key }})">{{ $toolLabel }}</button>
                            @endforeach
                        </div>
                    @endif
                @endforeach
                <div data-shape-picker class="hidden items-center gap-0.5 rounded-full border border-rule bg-sheet p-0.5">
                    @foreach (['rect' => 'Rectangle', 'ellipse' => 'Circle / ellipse', 'polygon' => 'Polygon'] as $shape => $label)
                        <button type="button" data-shape="{{ $shape }}" aria-pressed="false" title="{{ $label }}" aria-label="{{ $label }}" class="flex h-7 w-8 items-center justify-center rounded-full text-graphite hover:text-ink aria-pressed:bg-ink aria-pressed:text-sheet"><x-icon :name="$shape" class="h-4 w-4" /></button>
                    @endforeach
                </div>
                <p class="min-w-0 flex-1 truncate font-hand text-[17px] text-graphite" data-hint></p>
                <span data-step-badge class="shrink-0 font-hand text-lg text-ink"></span>
            </div>

            <div class="relative min-h-0 flex-1 px-3 pb-3 sm:px-6 sm:pb-5" data-stage>
                <div class="panel relative h-full p-2 sm:p-3">
                    <span class="tape -top-3 left-10 hidden -rotate-6 sm:block"></span>
                    <span class="tape -top-3 right-10 hidden rotate-[5deg] sm:block"></span>
                    <svg id="board-svg" class="board-svg mx-auto block h-full w-full" role="img" aria-label="Football pitch"></svg>
                </div>
            </div>

            {{-- ==================================================== Timeline --}}
            <div class="shrink-0 border-t border-rule bg-paper px-3 py-3 sm:px-5" data-timeline>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div class="flex items-center gap-1">
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-restart" title="Restart" aria-label="Restart"><x-icon name="restart" class="h-4 w-4" /></button>
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-prev" title="Previous step (←)" aria-label="Previous step"><x-icon name="prev" class="h-4 w-4" /></button>
                        <button type="button" class="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-sheet transition-colors hover:bg-ink-soft disabled:opacity-35" data-action="timeline-toggle" title="Play / pause (Space)" aria-label="Play">
                            <x-icon name="play" class="h-5 w-5" data-icon-play />
                            <x-icon name="pause" class="hidden h-5 w-5" data-icon-pause />
                        </button>
                        <button type="button" class="btn-icon h-8 w-8" data-action="timeline-next" title="Next step (→)" aria-label="Next step"><x-icon name="next" class="h-4 w-4" /></button>
                    </div>

                    <div class="order-last flex w-full min-w-0 items-center gap-3 lg:order-none lg:w-auto lg:flex-1">
                        <ol id="timeline-steps" class="flex min-w-0 flex-1 gap-3 overflow-x-auto px-1 py-1.5" aria-label="Animation steps"></ol>
                        <button type="button" class="flex h-14 shrink-0 items-center justify-center gap-1.5 rounded-[3px] border-[1.5px] border-dashed border-graphite/60 px-4 text-sm font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink" data-action="step-add" title="Add a step after the current one (N)" aria-label="Add step">
                            <x-icon name="plus" class="h-4 w-4" /> Add step
                        </button>
                    </div>

                    <div class="flex items-center gap-2">
                        <label class="sr-only" for="step-name">Step name</label>
                        <input id="step-name" data-bind="step.name" maxlength="60" placeholder="Name this step" class="input h-8 w-36 text-xs">
                        <label class="flex items-center gap-1 text-xs text-graphite" title="Time to animate into this step">
                            <input data-bind="step.duration" type="number" min="0.2" max="10" step="0.1" class="input h-8 w-16 px-2 text-xs" aria-label="Transition seconds"> s
                        </label>
                        <label class="flex items-center gap-1.5 text-xs text-graphite" title="Playback speed">
                            <span class="sr-only">Speed</span>
                            <select data-bind="ui.speed" class="input h-8 w-[4.5rem] px-2 text-xs">
                                @foreach ([0.25, 0.5, 1, 1.5, 2, 3] as $speed)
                                    <option value="{{ $speed }}" @selected($speed == 1)>{{ $speed }}×</option>
                                @endforeach
                            </select>
                        </label>
                        <button type="button" class="btn-icon h-8 w-8 hover:text-pencil" data-action="step-delete" title="Delete this step" aria-label="Delete step"><x-icon name="trash" class="h-4 w-4" /></button>
                    </div>
                </div>
            </div>
        </section>

        {{-- ======================================================== Inspector --}}
        <aside data-inspector class="fixed inset-y-0 right-0 z-40 flex w-[min(92vw,330px)] translate-x-full flex-col border-l border-rule bg-paper shadow-2xl transition-transform duration-200 lg:static lg:z-auto lg:w-[320px] lg:translate-x-0 lg:shadow-none" aria-label="Inspector">
            <div class="mx-5 flex shrink-0 items-center gap-6 border-b border-rule" role="tablist">
                @foreach (['inspect' => 'Selected', 'board' => 'Board'] as $tab => $label)
                    <button type="button" role="tab" class="tab" data-tab="{{ $tab }}" aria-selected="{{ $tab === 'inspect' ? 'true' : 'false' }}">{{ $label }}</button>
                @endforeach
                <button type="button" class="btn-icon my-1 ml-1 lg:hidden" data-action="toggle-inspector" aria-label="Close panel" style="margin-left:auto"><x-icon name="x" class="h-4 w-4" /></button>
            </div>

            <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5">
                {{-- ---------------------------------------------- Inspect --}}
                <div data-panel="inspect" role="tabpanel">
                    <div data-section="none">
                        <h2 class="font-display text-xl font-medium text-ink">Nothing selected</h2>
                        <p class="mt-1.5 text-sm leading-relaxed text-ink-soft">Click a player, the ball or a drawing to edit it. To record a movement, add a step and drag players to their new spots.</p>
                        <p class="mt-4 font-hand text-lg leading-snug text-ink-soft">Formation, scenarios and pitch settings live under <button type="button" class="underline decoration-marker decoration-4 underline-offset-2" data-show-tab="board">Board</button>.</p>
                        <details class="mt-6 text-xs text-graphite">
                        <summary class="cursor-pointer font-semibold text-ink-soft select-none">Keyboard shortcuts</summary>
                        <dl class="mt-3 space-y-2">
                            @foreach ([['Undo / redo', 'Ctrl Z / Ctrl ⇧ Z'], ['Save', 'Ctrl S'], ['Delete selection', 'Del'], ['Duplicate player', 'Ctrl D'], ['Nudge', 'Arrow keys'], ['Play / pause', 'Space'], ['Previous / next step', '← / →'], ['New step', 'N'], ['Finish polygon', 'Enter / double-click'], ['Cancel', 'Esc']] as [$what, $keys])
                                <div class="flex items-center justify-between gap-3"><dt>{{ $what }}</dt><dd class="kbd">{{ $keys }}</dd></div>
                            @endforeach
                        </dl>
                        </details>
                    </div>

                    <div data-section="player" class="hidden space-y-4">
                        <div class="flex items-center justify-between">
                            <h2 class="font-display text-xl font-medium text-ink">Player</h2>
                            <span class="text-xs text-graphite" data-player-hint></span>
                        </div>
                        <div class="grid grid-cols-[1fr_5rem] gap-3">
                            <div><label class="field-label" for="player-name">Name</label><input id="player-name" data-bind="player.name" maxlength="40" class="input"></div>
                            <div><label class="field-label" for="player-number">Number</label><input id="player-number" data-bind="player.number" type="number" min="0" max="99" class="input"></div>
                        </div>
                        <div class="grid grid-cols-[1fr_1fr] gap-3">
                            <div>
                                <label class="field-label" for="player-team">Team</label>
                                <select id="player-team" data-bind="player.team" class="input"><option value="home">Home</option><option value="away">Opponent</option></select>
                            </div>
                            <div><label class="field-label" for="player-role">Position</label><input id="player-role" data-bind="player.role" maxlength="8" placeholder="e.g. CM" class="input uppercase"></div>
                        </div>
                        <div>
                            <label class="field-label" for="player-color">Marker colour</label>
                            <div class="flex items-center gap-2">
                                <input id="player-color" data-bind="player.color" type="color" class="input-color">
                                <div class="flex flex-wrap gap-1.5" data-swatches="player.color"></div>
                            </div>
                        </div>
                        <div>
                            <span class="field-label">Position on pitch (0–100)</span>
                            <div class="grid grid-cols-2 gap-3">
                                <label class="flex items-center gap-2 text-xs text-graphite">X <input data-bind="player.x" type="number" min="0" max="100" step="0.5" class="input"></label>
                                <label class="flex items-center gap-2 text-xs text-graphite">Y <input data-bind="player.y" type="number" min="0" max="100" step="0.5" class="input"></label>
                            </div>
                            <p class="mt-1.5 text-xs text-graphite">Coordinates are saved for the current step.</p>
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" class="btn btn-outline flex-1" data-action="player-duplicate"><x-icon name="copy" class="h-4 w-4" /> Duplicate</button>
                            <button type="button" class="btn btn-danger flex-1" data-action="selection-delete"><x-icon name="trash" class="h-4 w-4" /> Delete</button>
                        </div>
                    </div>

                    <div data-section="drawing" class="hidden space-y-4">
                        <div class="flex items-center justify-between">
                            <h2 class="font-display text-xl font-medium text-ink" data-drawing-title>Drawing</h2>
                        </div>
                        <div>
                            <label class="field-label" for="drawing-color">Colour</label>
                            <div class="flex items-center gap-2">
                                <input id="drawing-color" data-bind="drawing.color" type="color" class="input-color">
                                <div class="flex flex-wrap gap-1.5" data-swatches="drawing.color"></div>
                            </div>
                        </div>
                        <div>
                            <label class="field-label" for="drawing-width">Line thickness <span data-value="drawing.width" class="text-ink-soft normal-case"></span></label>
                            <input id="drawing-width" data-bind="drawing.width" type="range" min="0.5" max="8" step="0.5" class="range">
                        </div>
                        <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="drawing.dashed" class="checkbox"> Dashed line</label>
                        <div data-when="zone" class="space-y-4">
                            <div>
                                <label class="field-label" for="drawing-fill">Fill opacity <span data-value="drawing.fill" class="text-ink-soft normal-case"></span></label>
                                <input id="drawing-fill" data-bind="drawing.fill" type="range" min="0" max="0.8" step="0.02" class="range">
                            </div>
                            <div><label class="field-label" for="drawing-label">Label</label><input id="drawing-label" data-bind="drawing.label" maxlength="40" placeholder="e.g. Overload zone" class="input"></div>
                        </div>
                        <label class="flex items-start gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="drawing.pinned" class="checkbox mt-0.5"> <span>Show on every step<span class="block text-xs text-graphite">Otherwise it belongs to the current step only.</span></span></label>
                        <div class="flex gap-2 pt-1">
                            <button type="button" data-when="line" class="btn btn-outline flex-1" data-action="drawing-straighten"><x-icon name="straight" class="h-4 w-4" /> Straighten</button>
                            <button type="button" class="btn btn-danger flex-1" data-action="selection-delete"><x-icon name="trash" class="h-4 w-4" /> Delete</button>
                        </div>
                        <p class="text-xs leading-relaxed text-graphite" data-when="line">Drag the end points to reposition, or the middle handle to curve the line.</p>
                    </div>

                    <div data-section="ball" class="hidden space-y-4">
                        <h2 class="font-display text-xl font-medium text-ink">Ball</h2>
                        <div class="grid grid-cols-2 gap-3">
                            <label class="flex items-center gap-2 text-xs text-graphite">X <input data-bind="ball.x" type="number" min="0" max="100" step="0.5" class="input"></label>
                            <label class="flex items-center gap-2 text-xs text-graphite">Y <input data-bind="ball.y" type="number" min="0" max="100" step="0.5" class="input"></label>
                        </div>
                        <p class="text-xs text-graphite">The ball's position is recorded per step and animated like the players.</p>
                        <button type="button" class="btn btn-outline w-full" data-action="selection-delete"><x-icon name="eye" class="h-4 w-4" /> Hide ball</button>
                    </div>
                </div>

                {{-- ---------------------------------------------- Board: formation, scenarios, pitch --}}
                <div data-panel="board" role="tabpanel" class="hidden">
                <section class="space-y-5" aria-label="Formation">
                    <h2 class="font-display text-xl font-medium text-ink">Formation</h2>
                    <div>
                        <span class="field-label">Apply to</span>
                        <div class="grid grid-cols-2 gap-1 rounded-full border border-rule bg-sheet p-1" role="radiogroup">
                            <button type="button" data-formation-team="home" aria-pressed="true" class="h-8 rounded-full text-sm font-semibold text-graphite aria-pressed:bg-ink aria-pressed:text-sheet">Home</button>
                            <button type="button" data-formation-team="away" aria-pressed="false" class="h-8 rounded-full text-sm font-semibold text-graphite aria-pressed:bg-ink aria-pressed:text-sheet">Opponent</button>
                        </div>
                    </div>
                    <div>
                        <span class="field-label">Presets</span>
                        <div class="grid grid-cols-3 gap-2" data-formation-presets></div>
                        <p class="mt-2 text-xs leading-relaxed text-graphite">Positions the team on the current step. Goalkeepers stay in goal and custom names are kept. You'll be asked before custom positions are overwritten.</p>
                    </div>
                    <div class="relative rounded-[3px] border border-dashed border-ink/40 bg-marker/20 p-4">
                        <p class="font-display text-lg font-medium text-ink">Send your line-up</p>
                        <p class="mt-1 text-sm leading-relaxed text-ink-soft">Turns your team on this step into a clean card with the pitch and the XI list, sized for WhatsApp and social posts.</p>
                        <button type="button" class="btn btn-primary mt-3 w-full" data-action="export-lineup"><x-icon name="formation" class="h-4 w-4" /> Create line-up card</button>
                    </div>
                    <div class="border-t border-rule pt-5">
                        <span class="field-label">My formations</span>
                        <ul class="space-y-1.5" data-custom-formations></ul>
                        <form class="mt-3 flex gap-2" data-save-formation>
                            <label for="custom-formation-name" class="sr-only">Formation name</label>
                            <input id="custom-formation-name" name="name" maxlength="40" required placeholder="Name, e.g. 3-2-5 build-up" class="input">
                            <button class="btn btn-outline shrink-0">Save</button>
                        </form>
                        <p class="mt-2 text-xs text-graphite">Saves the selected team's current shape (up to 11 players).</p>
                    </div>
                </section>
                <section class="mt-8 space-y-4 border-t border-rule pt-6" aria-label="Scenarios">
                    <h2 class="font-display text-xl font-medium text-ink">Scenarios</h2>
                    <p class="text-sm leading-relaxed text-graphite">Each scenario has its own players, drawings and animation steps, for example "Build-up", "Pressing trigger", "Set piece".</p>
                    <ul class="space-y-1.5" data-scenario-list></ul>
                    <div>
                        <label class="field-label" for="scenario-title">Rename current</label>
                        <input id="scenario-title" data-bind="scenario.title" maxlength="80" class="input">
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                        <button type="button" class="btn btn-outline px-2" data-action="scenario-add"><x-icon name="plus" class="h-4 w-4" /> New</button>
                        <button type="button" class="btn btn-outline px-2" data-action="scenario-duplicate"><x-icon name="copy" class="h-4 w-4" /> Copy</button>
                        <button type="button" class="btn btn-danger px-2" data-action="scenario-delete"><x-icon name="trash" class="h-4 w-4" /> Delete</button>
                    </div>
                </section>
                <section class="mt-8 space-y-5 border-t border-rule pt-6" aria-label="Pitch and notes">
                    <h2 class="font-display text-xl font-medium text-ink">Pitch &amp; notes</h2>
                    <div><label class="field-label" for="board-description">Notes</label><textarea id="board-description" data-bind="board.description" rows="3" maxlength="2000" class="input" placeholder="Context, opponent, key ideas…"></textarea></div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="field-label" for="pitch-view">Pitch</label>
                            <select id="pitch-view" data-bind="pitch.view" class="input"><option value="full">Full pitch</option><option value="half">Half pitch</option></select>
                        </div>
                        <div>
                            <label class="field-label" for="pitch-orientation">Orientation</label>
                            <select id="pitch-orientation" data-bind="pitch.orientation" class="input"><option value="horizontal">Horizontal</option><option value="vertical">Vertical</option></select>
                        </div>
                    </div>
                    <fieldset class="space-y-2.5">
                        <legend class="field-label">Display</legend>
                        <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="pitch.showNames" class="checkbox"> Player names</label>
                        <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="pitch.showNumbers" class="checkbox"> Shirt numbers</label>
                        <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="pitch.grid" class="checkbox"> Tactical grid</label>
                        <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" data-bind="scenario.showBall" class="checkbox"> Ball</label>
                    </fieldset>
                    <fieldset>
                        <legend class="field-label">Team colours</legend>
                        <div class="grid grid-cols-2 gap-3">
                            <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="color" data-bind="pitch.homeColor" class="input-color"> Home</label>
                            <label class="flex items-center gap-2 text-sm text-ink-soft"><input type="color" data-bind="pitch.awayColor" class="input-color"> Opponent</label>
                        </div>
                        <p class="mt-2 text-xs text-graphite">Changing a team colour recolours that team's players (goalkeepers keep their own colour).</p>
                    </fieldset>
                </section>
                </div>
            </div>
        </aside>
        <div data-inspector-backdrop class="fixed inset-0 z-30 hidden bg-ink/30 lg:hidden"></div>
    </div>
</div>

{{-- ============================================================ Share dialog --}}
<dialog class="modal" data-share-dialog aria-labelledby="share-title">
    <div class="p-6">
        <div class="flex items-start justify-between gap-4">
            <div>
                <h2 id="share-title" class="font-display text-2xl font-medium tracking-tight text-ink">Share board</h2>
                <p class="mt-1 text-sm text-graphite">Anyone with the link can view the board and play its animations. They can't edit it, and they never see your account details.</p>
            </div>
            <button type="button" class="btn-icon -mt-1 -mr-2 shrink-0" data-action="share-close" aria-label="Close"><x-icon name="x" class="h-4 w-4" /></button>
        </div>
        <div class="mt-6 flex items-center justify-between gap-4 rounded-lg border border-rule bg-sheet px-4 py-3">
            <div>
                <p class="text-sm font-semibold text-ink">Public read-only link</p>
                <p class="text-xs text-graphite" data-share-state></p>
            </div>
            <button type="button" role="switch" aria-checked="false" data-action="share-toggle" class="relative h-6 w-11 shrink-0 rounded-full bg-ink/10 transition-colors aria-checked:bg-ink">
                <span class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform" data-share-knob></span>
                <span class="sr-only">Toggle public link</span>
            </button>
        </div>
        <div class="mt-4 hidden" data-share-link-row>
            <label for="share-url" class="field-label">Link</label>
            <div class="flex gap-2">
                <input id="share-url" readonly class="input font-mono text-xs" data-share-url>
                <button type="button" class="btn btn-primary shrink-0" data-action="share-copy"><x-icon name="copy" class="h-4 w-4" /> Copy</button>
            </div>
            <p class="mt-2 text-xs text-graphite">Visitors see the last saved version. Turning sharing off kills this link for good. Turning it on again creates a new one.</p>
        </div>
    </div>
</dialog>

{{-- ============================================================ Line-up card dialog --}}
<dialog class="modal w-[min(94vw,52rem)]!" data-lineup-dialog aria-labelledby="lineup-title">
    <div class="grid gap-6 p-6 md:grid-cols-[1fr_16rem]">
        <div class="flex items-center justify-center rounded-[3px] bg-paper-deep p-3">
            <img data-lineup-preview alt="Preview of the line-up card" class="max-h-[62vh] w-auto shadow-[0_10px_26px_-14px_rgb(60_45_20/0.6)]">
        </div>
        <div class="flex flex-col">
            <div class="flex items-start justify-between gap-3">
                <h2 id="lineup-title" class="font-display text-2xl font-medium tracking-tight text-ink">Line-up card</h2>
                <button type="button" class="btn-icon -mt-1 -mr-2 shrink-0" data-action="lineup-close" aria-label="Close"><x-icon name="x" class="h-4 w-4" /></button>
            </div>
            <p class="mt-1 text-sm leading-relaxed text-ink-soft">Your team as it stands on the current step. Names come from each player; click a player on the pitch to rename them.</p>
            <div class="mt-5 space-y-4">
                <div>
                    <span class="field-label">Team</span>
                    <div class="grid grid-cols-2 gap-1 rounded-full border border-rule bg-sheet p-1" role="radiogroup">
                        <button type="button" data-lineup-team="home" aria-pressed="true" class="h-8 rounded-full text-sm font-semibold text-graphite aria-pressed:bg-ink aria-pressed:text-sheet">Home</button>
                        <button type="button" data-lineup-team="away" aria-pressed="false" class="h-8 rounded-full text-sm font-semibold text-graphite aria-pressed:bg-ink aria-pressed:text-sheet">Opponent</button>
                    </div>
                </div>
                <div><label class="field-label" for="lineup-name">Title</label><input id="lineup-name" data-lineup-field="title" maxlength="60" class="input" placeholder="Team or match name"></div>
                <div><label class="field-label" for="lineup-subtitle">Handwritten note</label><input id="lineup-subtitle" data-lineup-field="subtitle" maxlength="60" class="input" placeholder="e.g. vs Rivals FC · Saturday 4pm"></div>
                <div><label class="field-label" for="lineup-credit">Credit</label><input id="lineup-credit" data-lineup-field="credit" maxlength="40" class="input" placeholder="@yourhandle"><p class="mt-1 text-xs text-graphite">Printed on the card and on PNG exports.</p></div>
                <div><label class="field-label" for="lineup-formation">Formation</label><input id="lineup-formation" data-lineup-field="formation" maxlength="20" class="input" placeholder="4-3-3"></div>
                <label class="flex items-start gap-2 text-sm text-ink-soft"><input type="checkbox" data-lineup-spread checked class="checkbox mt-0.5"> <span>Spread over the full pitch<span class="block text-xs text-graphite">Off: players stay exactly where they are on the board.</span></span></label>
            </div>
            <div class="mt-auto space-y-2 pt-6">
                <button type="button" class="btn btn-primary w-full" data-action="lineup-share" hidden><x-icon name="share" class="h-4 w-4" /> Send…</button>
                <button type="button" class="btn btn-outline w-full" data-action="lineup-download"><x-icon name="image" class="h-4 w-4" /> Download image</button>
                <button type="button" class="btn btn-ghost w-full" data-action="lineup-copy" hidden><x-icon name="copy" class="h-4 w-4" /> Copy image</button>
            </div>
        </div>
    </div>
</dialog>

<div data-toast class="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-sheet opacity-0 shadow-2xl transition-opacity duration-200 lg:bottom-28" role="status" aria-live="polite"></div>

@php
    // Built here because @json splits its arguments on commas.
    $editorConfig = [
        'document' => $document,
        'customFormations' => $customFormations,
        'share' => $share,
        'credit' => config('app.credit'),
        'urls' => [
            'save' => route('boards.update', $board),
            'share' => route('boards.share', $board),
            'formations' => route('formations.store'),
            'formationsBase' => url('/formations'),
        ],
    ];
@endphp
<script type="application/json" id="editor-config">@json($editorConfig, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES)</script>
</x-layouts.base>
