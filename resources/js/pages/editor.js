import formations from '../../data/formations.json';
import { clamp, clampPoint, round2 } from '../engine/geometry.js';
import {
    addScenario,
    addStep,
    applyFormation,
    DEFAULT_GK_COLOR,
    duplicatePlayer,
    duplicateScenario,
    findDrawing,
    formationFromTeam,
    getPlayer,
    LINE_TYPES,
    moveBall,
    movePlayer,
    moveStep,
    removeScenario,
    removeStep,
    setDrawingPinned,
    SHAPE_TYPES,
    teamColor,
    teamMatchesFormation,
    updateDrawing,
    updatePlayer,
    visibleDrawings,
} from '../engine/model.js';
import { Store } from '../engine/store.js';
import { Timeline } from '../engine/timeline.js';
import { BoardRenderer } from '../render/board-renderer.js';
import { download, exportPng, exportSvg, printScenario, slugify } from '../ui/export.js';
import { canvasToBlob, drawLineupCard, lineupPlayers } from '../ui/lineup-card.js';
import { Interaction, TOOLS } from '../ui/interaction.js';
import { renderScenarioList, renderStepChips, setChipProgress } from '../ui/steps.js';

/**
 * Board editor page. Wires the engine (Store, Timeline, Interaction) to the DOM in
 * resources/views/boards/editor.blade.php: the elements are found through data-*
 * attributes and every user string is written with textContent / value.
 */

const PRESETS = formations.presets;
const AUTOSAVE_DELAY = 2500;
const SWATCHES = ['#1f2a44', '#c2412d', '#2f6b45', '#b7791f', '#6b4f9a', '#1f7a8c', '#4b5468', '#8a5a3b', '#d9822b', '#111827'];

const TOOL_HINTS = {
    select: 'Drag players, the ball or drawings. Select a drawing to edit its points.',
    player: 'Click the pitch to add a home player. Drag existing players to move them.',
    opponent: 'Click the pitch to add an opponent. Drag existing players to move them.',
    pass: 'Drag to draw a pass. Start or end on a player to snap to them.',
    run: 'Drag to draw a player run. Start on a player to snap to them.',
    ball: 'Drag to draw a ball carry (dribble).',
    defline: 'Drag to draw a defensive line.',
    pressline: 'Drag to draw a pressing line. The arrows point to the left of the drag direction.',
    draw: 'Draw freehand on the pitch.',
    zone: 'Drag to draw a zone.',
    delete: 'Click a player or drawing to delete it.',
};

const DRAWING_NAMES = {
    pass: 'Pass',
    run: 'Player run',
    ball: 'Ball carry',
    defline: 'Defensive line',
    pressline: 'Pressing line',
    freehand: 'Freehand drawing',
    rect: 'Rectangle zone',
    ellipse: 'Ellipse zone',
    polygon: 'Polygon zone',
};

const TOOL_KEYS = { v: 'select', p: 'player', o: 'opponent', a: 'pass', r: 'run', b: 'ball', l: 'defline', k: 'pressline', f: 'draw', z: 'zone', x: 'delete' };

// ------------------------------------------------------------------------------ setup

const root = document.getElementById('editor');
const config = JSON.parse(document.getElementById('editor-config').textContent);
const csrf = document.querySelector('meta[name="csrf-token"]').content;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const svgEl = document.getElementById('board-svg');
const stepList = document.getElementById('timeline-steps');
const store = new Store(config.document);
const renderer = new BoardRenderer(svgEl, { interactive: true });
let customFormations = config.customFormations ?? [];
let share = config.share ?? { enabled: false, url: null };
let formationTeam = 'home';
let preview = null;
let lastSelectionKey = null;

const timeline = new Timeline({
    getScenario: () => store.scenario,
    onFrame: (frame, tl) => {
        if (tl.playing) {
            store.ui.frame = frame;
            scheduleRender();
        } else {
            store.setUi({ frame: null, playing: false, stepIndex: tl.stepIndex });
        }
    },
    onState: (tl) => {
        store.ui.playing = tl.playing;
        scheduleRender();
    },
});

const interaction = new Interaction({
    store,
    toPoint,
    targetOf,
    onPreview: (value) => {
        preview = value;
        scheduleRender();
    },
    beforeEdit: stopPlayback,
});

/** Convert a pointer event to a normalized board point. */
function toPoint(event) {
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return { x: 50, y: 50 };
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    return clampPoint(renderer.projection.fromView(pt));
}

/** The board element under the pointer (works while the pointer is captured). */
function targetOf(event) {
    const under = document.elementFromPoint(event.clientX, event.clientY) ?? event.target;
    const el = under?.closest?.('[data-kind]');
    if (!el || !svgEl.contains(el)) return null;
    return { kind: el.dataset.kind, id: el.dataset.id, index: el.dataset.index };
}

/** Editing always happens on a whole step: stop the animation first. */
function stopPlayback() {
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest('[data-bind]')) {
        document.activeElement.blur();
    }
    store.endGesture();
    pausePlayback();
}

/** Pause and snap back to a whole step (edits always apply to one step). */
function pausePlayback() {
    if (timeline.playing || !Number.isInteger(timeline.position)) {
        timeline.pause();
        timeline.seek(store.ui.stepIndex);
    }
}

function goToStep(index) {
    interaction.cancel();
    timeline.pause();
    timeline.seek(index);
}

// ------------------------------------------------------------------------------ rendering

let renderQueued = false;
function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
        renderQueued = false;
        render();
    });
}

store.subscribe((_, reason) => {
    scheduleRender();
    if (reason === 'change' || reason === 'history') queueAutosave();
});

function render() {
    const { doc, scenario, ui } = store;

    // Keep the timeline on the edited step when the document changed under it.
    if (!timeline.playing && timeline.position !== ui.stepIndex && Number.isInteger(timeline.position)) {
        timeline.position = ui.stepIndex;
    }

    const playing = timeline.playing && ui.frame;
    const frame = playing ? ui.frame : null;
    const step = scenario.steps[ui.stepIndex];

    renderer.render({
        pitch: doc.pitch,
        scenario,
        positions: frame ? frame.positions : step.positions,
        ball: frame ? frame.ball : step.ball,
        drawings: visibleDrawings(scenario, frame ? frame.drawingsStep : ui.stepIndex),
        selection: playing ? null : ui.selection,
        ghosts: !playing && ui.stepIndex > 0 ? scenario.steps[ui.stepIndex - 1].positions : null,
        preview: playing ? null : preview,
    });
    svgEl.dataset.tool = ui.tool;

    renderToolbar();
    renderTimeline();
    renderInspector();
    renderScenarioList($('[data-scenario-list]'), doc, { onSelect: selectScenario });
    renderSaveStatus();
}

function renderToolbar() {
    const { ui } = store;
    for (const button of $$('[data-tool]')) {
        if (button.dataset.toolGroup) {
            // A rail button stands for its whole group and remembers the last tool used in it.
            const active = button.dataset.members.split(',').includes(ui.tool);
            if (active) button.dataset.tool = ui.tool;
            button.setAttribute('aria-pressed', String(active));
        } else {
            button.setAttribute('aria-pressed', String(button.dataset.tool === ui.tool));
        }
    }
    for (const bar of $$('[data-tool-options]')) {
        const show = bar.dataset.toolOptions.split(',').includes(ui.tool);
        bar.classList.toggle('hidden', !show);
        bar.classList.toggle('flex', show);
    }

    const picker = $('[data-shape-picker]');
    picker.classList.toggle('hidden', ui.tool !== 'zone');
    picker.classList.toggle('flex', ui.tool === 'zone');
    for (const button of $$('[data-shape]')) button.setAttribute('aria-pressed', String(button.dataset.shape === ui.shape));

    let hint = TOOL_HINTS[ui.tool] ?? '';
    if (ui.tool === 'zone' && ui.shape === 'polygon') {
        hint = interaction.polygon
            ? 'Click to add corners. Click the first point, double-click or press Enter to finish.'
            : 'Click to place the first corner of the polygon.';
    }
    if (ui.stepIndex > 0 && !timeline.playing) hint += ` Movements are recorded in step ${ui.stepIndex + 1}.`;
    $('[data-hint]').textContent = hint;

    $('[data-action="undo"]').disabled = !store.history.canUndo;
    $('[data-action="redo"]').disabled = !store.history.canRedo;
}

function renderTimeline() {
    const { scenario, ui } = store;
    const current = timeline.playing ? timeline.stepIndex : ui.stepIndex;
    renderStepChips(stepList, scenario, {
        current,
        onSelect: goToStep,
        onMove: (from, to) => {
            stopPlayback();
            store.transact(() => moveStep(store.scenario, from, to));
            goToStep(to);
        },
    });
    setChipProgress(stepList, timeline.position);

    $('[data-step-badge]').textContent = `step ${current + 1} of ${scenario.steps.length}`;

    const play = $('[data-action="timeline-toggle"]');
    play.disabled = scenario.steps.length < 2;
    play.setAttribute('aria-label', timeline.playing ? 'Pause' : 'Play');
    play.querySelector('[data-icon-play]').classList.toggle('hidden', timeline.playing);
    play.querySelector('[data-icon-pause]').classList.toggle('hidden', !timeline.playing);
    $('[data-action="step-delete"]').disabled = scenario.steps.length <= 1;
}

// ------------------------------------------------------------------------------ inspector

function context() {
    const { doc, scenario, ui } = store;
    const sel = ui.selection;
    return {
        doc,
        scenario,
        step: scenario.steps[ui.stepIndex],
        stepIndex: ui.stepIndex,
        player: sel?.kind === 'player' ? getPlayer(scenario, sel.id) : null,
        found: sel?.kind === 'drawing' ? findDrawing(scenario, ui.stepIndex, sel.id) : null,
    };
}

/** Recolour a team's players that still wear the old team colour (keepers keep theirs). */
function recolourTeam(doc, team, from, to) {
    for (const scenario of doc.scenarios) {
        for (const p of scenario.players) {
            if (p.team === team && p.role !== 'GK' && p.color.toLowerCase() === from.toLowerCase()) p.color = to;
        }
    }
}

const numberOrNull = (value, min, max) => {
    if (value === '' || value === null) return null;
    const n = Number(value);
    return Number.isFinite(n) ? clamp(Math.round(n), min, max) : undefined;
};

/**
 * Two-way bindings for [data-bind] fields. get() returns the value to display,
 * set() writes a field value into the document.
 */
const bindings = {
    'board.title': { get: (c) => c.doc.title, set: (c, v) => (c.doc.title = v.slice(0, 120)) },
    'board.description': { get: (c) => c.doc.description ?? '', set: (c, v) => (c.doc.description = v.slice(0, 2000) || null) },

    'pitch.view': { get: (c) => c.doc.pitch.view, set: (c, v) => (c.doc.pitch.view = v) },
    'pitch.orientation': { get: (c) => c.doc.pitch.orientation, set: (c, v) => (c.doc.pitch.orientation = v) },
    'pitch.showNames': { get: (c) => c.doc.pitch.showNames, set: (c, v) => (c.doc.pitch.showNames = v) },
    'pitch.showNumbers': { get: (c) => c.doc.pitch.showNumbers, set: (c, v) => (c.doc.pitch.showNumbers = v) },
    'pitch.grid': { get: (c) => c.doc.pitch.grid, set: (c, v) => (c.doc.pitch.grid = v) },
    'pitch.homeColor': {
        get: (c) => c.doc.pitch.homeColor,
        set: (c, v) => {
            recolourTeam(c.doc, 'home', c.doc.pitch.homeColor, v);
            c.doc.pitch.homeColor = v;
        },
    },
    'pitch.awayColor': {
        get: (c) => c.doc.pitch.awayColor,
        set: (c, v) => {
            recolourTeam(c.doc, 'away', c.doc.pitch.awayColor, v);
            c.doc.pitch.awayColor = v;
        },
    },

    'scenario.title': { get: (c) => c.scenario.title, set: (c, v) => (c.scenario.title = v.slice(0, 80)) },
    'scenario.showBall': {
        get: (c) => c.scenario.showBall,
        set: (c, v) => {
            c.scenario.showBall = v;
            if (!v) return;
            // Give every step a ball position so the ball can be seen and dragged.
            let last = { x: 50, y: 50 };
            for (const step of c.scenario.steps) {
                if (step.ball) last = step.ball;
                else step.ball = { ...last };
            }
        },
    },

    'step.name': { get: (c) => c.step.name, set: (c, v) => (c.step.name = v.slice(0, 60)) },
    'step.duration': {
        get: (c) => String(round2(c.step.duration / 1000)),
        set: (c, v) => {
            const seconds = Number(v);
            if (Number.isFinite(seconds) && seconds > 0) c.step.duration = Math.round(clamp(seconds, 0.2, 10) * 1000);
        },
    },

    'player.name': { get: (c) => c.player?.name, set: (c, v) => updatePlayer(c.scenario, c.player.id, { name: v.slice(0, 40) }) },
    'player.number': {
        get: (c) => (c.player ? (c.player.number ?? '') : undefined),
        set: (c, v) => {
            const number = numberOrNull(v, 0, 99);
            if (number !== undefined) updatePlayer(c.scenario, c.player.id, { number });
        },
    },
    'player.role': {
        get: (c) => c.player?.role,
        set: (c, v) => updatePlayer(c.scenario, c.player.id, { role: v.toUpperCase().slice(0, 8) }),
    },
    'player.color': { get: (c) => c.player?.color, set: (c, v) => updatePlayer(c.scenario, c.player.id, { color: v }) },
    'player.team': {
        get: (c) => c.player?.team,
        set: (c, v) => {
            const player = c.player;
            const patch = { team: v };
            if (player.color === teamColor(c.doc, player.team)) patch.color = teamColor(c.doc, v);
            updatePlayer(c.scenario, player.id, patch);
        },
    },
    'player.x': {
        get: (c) => (c.player ? String(c.step.positions[c.player.id]?.x ?? '') : undefined),
        set: (c, v) => {
            const pos = c.step.positions[c.player.id];
            if (v !== '' && Number.isFinite(Number(v))) movePlayer(c.scenario, c.stepIndex, c.player.id, { x: Number(v), y: pos.y });
        },
    },
    'player.y': {
        get: (c) => (c.player ? String(c.step.positions[c.player.id]?.y ?? '') : undefined),
        set: (c, v) => {
            const pos = c.step.positions[c.player.id];
            if (v !== '' && Number.isFinite(Number(v))) movePlayer(c.scenario, c.stepIndex, c.player.id, { x: pos.x, y: Number(v) });
        },
    },

    'ball.x': {
        get: (c) => (c.step.ball ? String(c.step.ball.x) : ''),
        set: (c, v) => {
            if (v !== '' && Number.isFinite(Number(v))) moveBall(c.scenario, c.stepIndex, { x: Number(v), y: c.step.ball?.y ?? 50 });
        },
    },
    'ball.y': {
        get: (c) => (c.step.ball ? String(c.step.ball.y) : ''),
        set: (c, v) => {
            if (v !== '' && Number.isFinite(Number(v))) moveBall(c.scenario, c.stepIndex, { x: c.step.ball?.x ?? 50, y: Number(v) });
        },
    },

    'drawing.color': { get: (c) => c.found?.drawing.color, set: (c, v) => drawingPatch(c, { color: v }) },
    'drawing.width': { get: (c) => c.found && String(c.found.drawing.width), set: (c, v) => drawingPatch(c, { width: clamp(Number(v), 0.5, 10) }) },
    'drawing.dashed': { get: (c) => c.found?.drawing.dashed, set: (c, v) => drawingPatch(c, { dashed: v }) },
    'drawing.fill': { get: (c) => c.found && String(c.found.drawing.fill), set: (c, v) => drawingPatch(c, { fill: clamp(Number(v), 0, 1) }) },
    'drawing.label': { get: (c) => c.found?.drawing.label, set: (c, v) => drawingPatch(c, { label: v.slice(0, 40) }) },
    'drawing.pinned': {
        get: (c) => c.found?.pinned,
        set: (c, v) => setDrawingPinned(c.scenario, c.stepIndex, c.found.drawing.id, v),
    },
};

function drawingPatch(c, patch) {
    if (c.found) updateDrawing(c.scenario, c.stepIndex, c.found.drawing.id, patch);
}

function fieldValue(field) {
    return field.type === 'checkbox' ? field.checked : field.value;
}

function writeField(field, value) {
    if (value === undefined || value === null) value = field.type === 'checkbox' ? false : '';
    if (field.type === 'checkbox') field.checked = Boolean(value);
    else if (field.value !== String(value)) field.value = String(value);
}

/** A field commits on 'change' (checkbox, select) or streams on 'input' (text, range, colour). */
const isDiscrete = (field) => field.type === 'checkbox' || field.tagName === 'SELECT';

for (const field of $$('[data-bind]')) {
    const path = field.dataset.bind;

    if (path === 'ui.speed') {
        field.addEventListener('change', () => timeline.setSpeed(field.value));
        continue;
    }

    const binding = bindings[path];
    if (!binding) continue;

    if (isDiscrete(field)) {
        field.addEventListener('change', () => {
            pausePlayback();
            store.transact(() => binding.set(context(), fieldValue(field)));
        });
    } else {
        field.addEventListener('input', () => {
            pausePlayback();
            store.live(() => binding.set(context(), fieldValue(field)));
        });
        field.addEventListener('change', () => {
            if (path === 'board.title' && !store.doc.title.trim()) store.live((doc) => (doc.title = 'Untitled board'));
            store.endGesture();
        });
    }
}

function renderInspector() {
    const c = context();
    const sel = store.ui.selection;

    // Jump to the Inspect tab when something new gets selected.
    const selectionKey = sel ? `${sel.kind}:${sel.id}` : null;
    if (selectionKey && selectionKey !== lastSelectionKey) showTab('inspect');
    lastSelectionKey = selectionKey;

    const section = c.player ? 'player' : c.found ? 'drawing' : sel?.kind === 'ball' ? 'ball' : 'none';
    for (const el of $$('[data-section]')) el.classList.toggle('hidden', el.dataset.section !== section);

    for (const field of $$('[data-bind]')) {
        const binding = bindings[field.dataset.bind];
        if (!binding || (field === document.activeElement && !isDiscrete(field))) continue;
        writeField(field, binding.get(c));
    }

    if (c.player) {
        const team = c.player.team === 'away' ? 'Opponent' : 'Home';
        $('[data-player-hint]').textContent = c.stepIndex > 0 ? `${team} · step ${c.stepIndex + 1}` : team;
    }

    if (c.found) {
        const type = c.found.drawing.type;
        $('[data-drawing-title]').textContent = DRAWING_NAMES[type] ?? 'Drawing';
        for (const el of $$('[data-section="drawing"] [data-when]')) {
            const kind = el.dataset.when;
            const show = kind === 'zone' ? SHAPE_TYPES.includes(type) : kind === 'line' ? LINE_TYPES.includes(type) : true;
            el.classList.toggle('hidden', !show);
        }
        $('[data-value="drawing.width"]').textContent = `(${c.found.drawing.width})`;
        $('[data-value="drawing.fill"]').textContent = `(${Math.round(c.found.drawing.fill * 100)}%)`;
    }

    for (const button of $$('[data-formation-team]')) button.setAttribute('aria-pressed', String(button.dataset.formationTeam === formationTeam));
    renderCustomFormations();
    $('[data-action="scenario-delete"]').disabled = store.doc.scenarios.length <= 1;
}

// Colour swatches next to the colour pickers.
for (const container of $$('[data-swatches]')) {
    const path = container.dataset.swatches;
    for (const colour of SWATCHES) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'h-5 w-5 rounded-full border border-rule transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-ink';
        button.style.background = colour;
        button.title = colour;
        button.setAttribute('aria-label', `Use colour ${colour}`);
        button.addEventListener('click', () => store.transact(() => bindings[path].set(context(), colour)));
        container.append(button);
    }
}

// Tabs and the mobile inspector drawer.
function showTab(name) {
    for (const tab of $$('[data-tab]')) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
    for (const panel of $$('[data-panel]')) panel.classList.toggle('hidden', panel.dataset.panel !== name);
}

for (const tab of $$('[data-tab]')) tab.addEventListener('click', () => showTab(tab.dataset.tab));
for (const link of $$('[data-show-tab]')) link.addEventListener('click', () => showTab(link.dataset.showTab));

function toggleInspector(open) {
    const aside = $('[data-inspector]');
    const show = open ?? aside.classList.contains('translate-x-full');
    aside.classList.toggle('translate-x-full', !show);
    $('[data-inspector-backdrop]').classList.toggle('hidden', !show);
}

$('[data-inspector-backdrop]').addEventListener('click', () => toggleInspector(false));

// ------------------------------------------------------------------------------ formations

const presetContainer = $('[data-formation-presets]');
for (const name of Object.keys(PRESETS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline font-display text-base';
    button.textContent = name;
    button.addEventListener('click', () => applySlots(name, PRESETS[name]));
    presetContainer.append(button);
}

for (const button of $$('[data-formation-team]')) {
    button.addEventListener('click', () => {
        formationTeam = button.dataset.formationTeam;
        scheduleRender();
    });
}

/** The team stands exactly in a known shape, so nothing custom would be lost. */
function teamIsUntouched(team) {
    const { scenario, ui } = store;
    const shapes = [...Object.values(PRESETS), ...customFormations.map((f) => f.positions)];
    return shapes.some((slots) => teamMatchesFormation(scenario, ui.stepIndex, team, slots));
}

function applySlots(name, slots) {
    stopPlayback();
    const team = formationTeam;
    const label = team === 'away' ? 'opponent' : 'home team';
    if (!teamIsUntouched(team) && !confirm(`Move the ${label} into ${name} on this step? Custom positions on this step will be overwritten.`)) {
        return;
    }
    store.transact((doc) => {
        applyFormation(store.scenario, store.ui.stepIndex, team, slots, { color: teamColor(doc, team), gkColor: DEFAULT_GK_COLOR });
        if (team === 'home') doc.formation = name.slice(0, 40);
    });
    toast(`${team === 'away' ? 'Opponent' : 'Home team'} set to ${name}.`);
}

function renderCustomFormations() {
    const list = $('[data-custom-formations]');
    const key = JSON.stringify(customFormations.map((f) => [f.id, f.name]));
    if (list.dataset.key === key) return;
    list.dataset.key = key;

    if (!customFormations.length) {
        const empty = document.createElement('li');
        empty.className = 'text-sm text-graphite';
        empty.textContent = 'No saved formations yet.';
        list.replaceChildren(empty);
        return;
    }

    list.replaceChildren(
        ...customFormations.map((formation) => {
            const li = document.createElement('li');
            li.className = 'flex items-center gap-1.5';
            const apply = document.createElement('button');
            apply.type = 'button';
            apply.className = 'flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-rule bg-sheet px-3 py-2 text-left text-sm font-semibold text-ink-soft transition-colors hover:border-ink-soft hover:text-ink';
            const name = document.createElement('span');
            name.className = 'truncate';
            name.textContent = formation.name;
            const count = document.createElement('span');
            count.className = 'shrink-0 text-xs font-normal text-graphite';
            count.textContent = `${formation.positions.length} players`;
            apply.append(name, count);
            apply.addEventListener('click', () => applySlots(formation.name, formation.positions));

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn-icon h-9 w-9 shrink-0 hover:text-pencil';
            remove.setAttribute('aria-label', `Delete formation ${formation.name}`);
            remove.innerHTML = '<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>';
            remove.addEventListener('click', () => deleteFormation(formation));

            li.append(apply, remove);
            return li;
        }),
    );
}

$('[data-save-formation]').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    const positions = formationFromTeam(store.scenario, store.ui.stepIndex, formationTeam);
    if (!name) return;
    if (!positions.length) {
        toast(`Add some ${formationTeam === 'away' ? 'opponents' : 'home players'} first.`);
        return;
    }
    try {
        const data = await request(config.urls.formations, { method: 'POST', body: { name, positions } });
        customFormations = [...customFormations.filter((f) => f.id !== data.formation.id), data.formation].sort((a, b) =>
            a.name.localeCompare(b.name),
        );
        form.reset();
        scheduleRender();
        toast(`Saved formation "${data.formation.name}".`);
    } catch (error) {
        toast(error.message);
    }
});

async function deleteFormation(formation) {
    if (!confirm(`Delete the formation "${formation.name}"?`)) return;
    try {
        await request(`${config.urls.formationsBase}/${encodeURIComponent(formation.id)}`, { method: 'DELETE' });
        customFormations = customFormations.filter((f) => f.id !== formation.id);
        scheduleRender();
    } catch (error) {
        toast(error.message);
    }
}

// ------------------------------------------------------------------------------ scenarios

function selectScenario(id) {
    if (id === store.doc.activeScenario) return;
    interaction.cancel();
    timeline.pause();
    store.endGesture();
    store.doc.activeScenario = id;
    timeline.position = 0;
    store.setUi({ stepIndex: 0, selection: null, frame: null });
    queueAutosave();
}

// ------------------------------------------------------------------------------ saving

let saving = null;
let saveAgain = false;
let saveError = null;
let autosaveTimer = null;

function queueAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
        if (store.dirty) save({ quiet: true });
    }, AUTOSAVE_DELAY);
}

async function request(url, { method = 'GET', body } = {}) {
    let response;
    try {
        response = await fetch(url, {
            method,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrf,
                'X-Requested-With': 'XMLHttpRequest',
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            credentials: 'same-origin',
        });
    } catch {
        throw new Error('You appear to be offline. Changes will be saved when the connection is back.');
    }

    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    if (response.status === 419 || response.status === 401) throw new Error('Your session expired. Reload the page to continue.');
    if (response.status === 429) throw new Error('Too many requests. Wait a moment and try again.');
    if (response.status === 413) throw new Error('This board is too large to save.');
    const first = data.errors ? Object.values(data.errors).flat()[0] : null;
    throw new Error(first ?? data.message ?? `Request failed (${response.status}).`);
}

async function save({ quiet = false } = {}) {
    clearTimeout(autosaveTimer);
    if (saving) {
        saveAgain = true;
        return saving;
    }
    store.endGesture();
    const snapshot = store.snapshot();
    if (!quiet && snapshot === store.savedSnapshot) {
        toast('Everything is saved.');
        return;
    }

    saving = (async () => {
        renderSaveStatus();
        try {
            await request(config.urls.save, { method: 'PUT', body: JSON.parse(snapshot) });
            store.savedSnapshot = snapshot;
            saveError = null;
            if (!quiet) toast('Board saved.');
        } catch (error) {
            saveError = error.message;
            toast(error.message);
        } finally {
            saving = null;
            scheduleRender();
        }
        if (saveAgain) {
            saveAgain = false;
            if (store.dirty) await save({ quiet: true });
        }
    })();
    return saving;
}

function renderSaveStatus() {
    const el = $('[data-save-status]');
    let colour = 'text-graphite';
    let text = '✓ all changes saved';
    if (saving) {
        colour = 'text-graphite animate-pulse';
        text = 'saving…';
    } else if (saveError && store.dirty) {
        colour = 'text-pencil';
        text = 'not saved!';
    } else if (store.dirty) {
        colour = 'text-ink-soft';
        text = 'unsaved changes';
    }
    if (el.dataset.text === text) return;
    el.dataset.text = text;
    el.className = el.className.replace(/text-(graphite|pencil|ink-soft)|animate-pulse/g, '').trim() + ' ' + colour;
    el.textContent = text;
    el.title = saveError && store.dirty ? saveError : '';
}

window.addEventListener('beforeunload', (event) => {
    if (store.dirty || saving) {
        event.preventDefault();
        event.returnValue = '';
    }
});

// Creating a new board from the editor saves this one first.
$('[data-new-board]')?.addEventListener('submit', async (event) => {
    if (!store.dirty) return;
    event.preventDefault();
    await save({ quiet: true });
    if (!store.dirty) event.target.submit();
});

// ------------------------------------------------------------------------------ sharing

const shareDialog = $('[data-share-dialog]');

function renderShare() {
    const toggle = shareDialog.querySelector('[data-action="share-toggle"]');
    toggle.setAttribute('aria-checked', String(share.enabled));
    shareDialog.querySelector('[data-share-knob]').style.transform = share.enabled ? 'translateX(20px)' : '';
    shareDialog.querySelector('[data-share-state]').textContent = share.enabled ? 'On: anyone with the link can view' : 'Off: only you can see this board';
    shareDialog.querySelector('[data-share-link-row]').classList.toggle('hidden', !share.enabled);
    shareDialog.querySelector('[data-share-url]').value = share.url ?? '';
}

async function toggleShare() {
    const turningOff = share.enabled;
    if (turningOff && !confirm('Turn off the public link? Anyone using it will lose access, and a new link is created if you share again.')) return;
    try {
        if (!turningOff && store.dirty) await save({ quiet: true });
        share = await request(config.urls.share, { method: turningOff ? 'DELETE' : 'POST' });
        renderShare();
        toast(turningOff ? 'Public link turned off.' : 'Public link created.');
    } catch (error) {
        toast(error.message);
    }
}

async function copyShareLink() {
    const input = shareDialog.querySelector('[data-share-url]');
    try {
        await navigator.clipboard.writeText(input.value);
    } catch {
        input.select();
        document.execCommand('copy');
    }
    toast('Link copied.');
}

// ------------------------------------------------------------------------------ export

function exportName() {
    const { doc, scenario, ui } = store;
    const parts = [doc.title];
    if (doc.scenarios.length > 1) parts.push(scenario.title);
    if (scenario.steps.length > 1) parts.push(`step-${ui.stepIndex + 1}`);
    return slugify(parts.join(' '));
}

async function runExport(kind) {
    stopPlayback();
    const { doc, scenario, ui } = store;
    try {
        if (kind === 'png') await exportPng(doc, scenario, ui.stepIndex, exportName(), 2, currentCredit());
        else if (kind === 'svg') exportSvg(doc, scenario, ui.stepIndex, exportName());
        else printScenario(doc, scenario);
    } catch (error) {
        toast(error.message || 'Export failed.');
    }
}

// ------------------------------------------------------------------------------ line-up card

const lineupDialog = $('[data-lineup-dialog]');
const lineupFields = Object.fromEntries($$('[data-lineup-field]').map((input) => [input.dataset.lineupField, input]));
let lineupCanvas = null;
let lineupTimer = null;
let lineupRun = 0;
let lineupTeam = 'home';
// Formation typed for each team, so switching teams keeps what was written.
const lineupFormations = { home: '', away: '' };

function lineupOptions() {
    return {
        scenario: store.scenario,
        stepIndex: store.ui.stepIndex,
        team: lineupTeam,
        title: lineupFields.title.value.trim(),
        subtitle: lineupFields.subtitle.value.trim(),
        formation: lineupFields.formation.value.trim(),
        credit: currentCredit(),
        spread: $('[data-lineup-spread]').checked,
    };
}

// Credit on shared images: the site default (APP_CREDIT), unless changed in this browser.
const CREDIT_KEY = 'tactical-board.credit';
function currentCredit() {
    const saved = localStorage.getItem(CREDIT_KEY);
    return (saved ?? config.credit ?? '').trim();
}
lineupFields.credit.value = currentCredit();
lineupFields.credit.addEventListener('input', () => localStorage.setItem(CREDIT_KEY, lineupFields.credit.value.trim()));

async function renderLineupPreview() {
    const run = ++lineupRun;
    const canvas = await drawLineupCard(lineupOptions());
    if (run !== lineupRun) return;
    lineupCanvas = canvas;
    $('[data-lineup-preview]').src = canvas.toDataURL('image/png');
}

function openLineupCard() {
    stopPlayback();
    const hasHome = lineupPlayers(store.scenario, store.ui.stepIndex, 'home').length > 0;
    const hasAway = lineupPlayers(store.scenario, store.ui.stepIndex, 'away').length > 0;
    if (!hasHome && !hasAway) {
        toast('Add players to your team first.');
        return;
    }
    if (!hasHome) lineupTeam = 'away';
    for (const button of $$('[data-lineup-team]')) {
        button.disabled = button.dataset.lineupTeam === 'home' ? !hasHome : !hasAway;
        button.setAttribute('aria-pressed', String(button.dataset.lineupTeam === lineupTeam));
    }
    lineupFormations.home = store.doc.formation ?? '';
    lineupFields.title.value ||= store.doc.title;
    lineupFields.subtitle.value ||= store.scenario.title;
    lineupFields.formation.value = lineupFormations[lineupTeam];
    lineupDialog.showModal();
    renderLineupPreview().catch((error) => toast(error.message || 'The line-up card could not be drawn.'));
}

$('[data-lineup-spread]').addEventListener('change', () => renderLineupPreview().catch(() => {}));

for (const button of $$('[data-lineup-team]')) {
    button.addEventListener('click', () => {
        lineupFormations[lineupTeam] = lineupFields.formation.value;
        lineupTeam = button.dataset.lineupTeam;
        for (const b of $$('[data-lineup-team]')) b.setAttribute('aria-pressed', String(b === button));
        lineupFields.formation.value = lineupFormations[lineupTeam];
        renderLineupPreview().catch(() => {});
    });
}
lineupFields.formation.addEventListener('input', () => (lineupFormations[lineupTeam] = lineupFields.formation.value));

for (const input of Object.values(lineupFields)) {
    input.addEventListener('input', () => {
        clearTimeout(lineupTimer);
        lineupTimer = setTimeout(() => renderLineupPreview().catch(() => {}), 200);
    });
}

async function lineupFile() {
    if (!lineupCanvas) await renderLineupPreview();
    const blob = await canvasToBlob(lineupCanvas);
    return new File([blob], `${slugify(lineupFields.title.value || store.doc.title)}-line-up.png`, { type: 'image/png' });
}

// Offer "Send…" where the device can share files (phones, most desktop browsers), and
// "Copy image" where the clipboard takes images.
const probe = typeof File === 'function' ? new File([''], 'probe.png', { type: 'image/png' }) : null;
$('[data-action="lineup-share"]').hidden = !(probe && navigator.canShare?.({ files: [probe] }));
$('[data-action="lineup-copy"]').hidden = !(window.ClipboardItem && navigator.clipboard?.write);

async function shareLineup() {
    try {
        const file = await lineupFile();
        await navigator.share({ files: [file], title: lineupFields.title.value || store.doc.title });
    } catch (error) {
        if (error?.name !== 'AbortError') toast(error.message || 'Sharing failed.');
    }
}

async function downloadLineup() {
    try {
        const file = await lineupFile();
        download(file, file.name);
        toast('Line-up card saved.');
    } catch (error) {
        toast(error.message || 'Download failed.');
    }
}

async function copyLineup() {
    try {
        const file = await lineupFile();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        toast('Image copied. Paste it into any chat.');
    } catch (error) {
        toast(error.message || 'Copy failed.');
    }
}

// ------------------------------------------------------------------------------ toast

let toastTimer = null;
function toast(message) {
    const el = $('[data-toast]');
    el.textContent = message;
    el.classList.remove('opacity-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('opacity-0'), 2600);
}

// ------------------------------------------------------------------------------ actions

function setTool(tool) {
    if (!TOOLS.includes(tool)) return;
    interaction.cancel();
    stopPlayback();
    store.setUi({ tool });
}

function addStepAfterCurrent() {
    stopPlayback();
    if (store.scenario.steps.length >= 60) {
        toast('A scenario can have at most 60 steps.');
        return;
    }
    const index = store.transact(() => addStep(store.scenario, store.ui.stepIndex));
    goToStep(index);
    toast(`Step ${index + 1} added. Drag players to record their movement.`);
}

function duplicateSelectedPlayer() {
    const sel = store.ui.selection;
    if (sel?.kind !== 'player') return;
    stopPlayback();
    const copy = store.transact(() => duplicatePlayer(store.scenario, sel.id, store.ui.stepIndex));
    if (copy) store.select({ kind: 'player', id: copy.id });
}

const actions = {
    undo: () => store.undo() || toast('Nothing to undo.'),
    redo: () => store.redo() || toast('Nothing to redo.'),
    save: () => save(),
    share: () => {
        renderShare();
        shareDialog.showModal();
    },
    'share-close': () => shareDialog.close(),
    'share-toggle': toggleShare,
    'share-copy': copyShareLink,
    'export-png': () => runExport('png'),
    'export-svg': () => runExport('svg'),
    'export-print': () => runExport('print'),
    'export-lineup': openLineupCard,
    'lineup-close': () => lineupDialog.close(),
    'lineup-share': shareLineup,
    'lineup-download': downloadLineup,
    'lineup-copy': copyLineup,
    'toggle-inspector': () => toggleInspector(),

    'timeline-toggle': () => {
        interaction.cancel();
        store.endGesture();
        timeline.toggle();
    },
    'timeline-restart': () => {
        interaction.cancel();
        store.endGesture();
        timeline.restart();
    },
    'timeline-prev': () => goToStep(Math.max(0, store.ui.stepIndex - 1)),
    'timeline-next': () => goToStep(Math.min(store.scenario.steps.length - 1, store.ui.stepIndex + 1)),
    'step-add': addStepAfterCurrent,
    'step-delete': () => {
        stopPlayback();
        const index = store.ui.stepIndex;
        if (store.transact(() => removeStep(store.scenario, index))) goToStep(Math.max(0, index - 1));
    },

    'player-duplicate': duplicateSelectedPlayer,
    'selection-delete': () => {
        stopPlayback();
        interaction.deleteSelection();
    },
    'drawing-straighten': () => {
        const sel = store.ui.selection;
        if (sel?.kind === 'drawing') store.transact(() => updateDrawing(store.scenario, store.ui.stepIndex, sel.id, { curve: null }));
    },

    'scenario-add': () => {
        stopPlayback();
        if (store.doc.scenarios.length >= 20) return toast('A board can have at most 20 scenarios.');
        store.transact((doc) => addScenario(doc));
        timeline.position = 0;
        store.setUi({ stepIndex: 0, selection: null });
    },
    'scenario-duplicate': () => {
        stopPlayback();
        if (store.doc.scenarios.length >= 20) return toast('A board can have at most 20 scenarios.');
        store.transact((doc) => duplicateScenario(doc, doc.activeScenario));
        timeline.position = 0;
        store.setUi({ stepIndex: 0, selection: null });
    },
    'scenario-delete': () => {
        if (store.doc.scenarios.length <= 1) return;
        if (!confirm(`Delete the scenario "${store.scenario.title}" with all its steps? You can undo this.`)) return;
        stopPlayback();
        store.transact((doc) => removeScenario(doc, doc.activeScenario));
        timeline.position = 0;
        store.setUi({ stepIndex: 0, selection: null });
    },
};

document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (button && !button.disabled && actions[button.dataset.action]) actions[button.dataset.action]();

    const tool = event.target.closest('[data-tool]');
    if (tool) setTool(tool.dataset.tool);

    const shape = event.target.closest('[data-shape]');
    if (shape) {
        interaction.cancel();
        store.setUi({ shape: shape.dataset.shape });
    }
});

// Close the share dialog when clicking its backdrop.
shareDialog.addEventListener('click', (event) => {
    if (event.target === shareDialog) shareDialog.close();
});

// ------------------------------------------------------------------------------ pointer input

svgEl.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (!interaction.pointerDown(event)) return;
    event.preventDefault();
    if (interaction.active) {
        svgEl.setPointerCapture(event.pointerId);
        svgEl.classList.toggle('is-dragging', ['player', 'ball', 'drawing'].includes(interaction.active.type));
    }
});

svgEl.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return;
    if (interaction.active || interaction.polygon) interaction.pointerMove(event);
});

function endPointer(event) {
    if (!event.isPrimary) return;
    interaction.pointerUp(event);
    svgEl.classList.remove('is-dragging');
    if (svgEl.hasPointerCapture(event.pointerId)) svgEl.releasePointerCapture(event.pointerId);
}

svgEl.addEventListener('pointerup', endPointer);
svgEl.addEventListener('pointercancel', (event) => {
    if (interaction.active) interaction.pointerUp(event);
    svgEl.classList.remove('is-dragging');
});

svgEl.addEventListener('dblclick', (event) => {
    if (interaction.polygon) {
        event.preventDefault();
        interaction.finishPolygon();
    } else if (store.ui.tool === 'select' && targetOf(event)?.kind === 'player') {
        // Double-click a player to rename them.
        toggleInspector(true);
        showTab('inspect');
        requestAnimationFrame(() => document.getElementById('player-name')?.select());
    }
});

// ------------------------------------------------------------------------------ keyboard

const isTyping = (target) => target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'));

document.addEventListener('keydown', (event) => {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();

    if (mod && key === 's') {
        event.preventDefault();
        save();
        return;
    }
    if (shareDialog.open || lineupDialog.open) return;

    if (isTyping(event.target)) {
        if (event.key === 'Escape') event.target.blur();
        return;
    }

    if (mod && key === 'z') {
        event.preventDefault();
        event.shiftKey ? actions.redo() : actions.undo();
        return;
    }
    if (mod && key === 'y') {
        event.preventDefault();
        actions.redo();
        return;
    }
    if (mod && key === 'd') {
        event.preventDefault();
        duplicateSelectedPlayer();
        return;
    }
    if (mod || event.altKey) return;

    const sel = store.ui.selection;
    switch (event.key) {
        case 'Delete':
        case 'Backspace':
            event.preventDefault();
            actions['selection-delete']();
            return;
        case 'Escape':
            if (interaction.polygon || interaction.active) interaction.cancel();
            else if (sel) store.select(null);
            else if (store.ui.tool !== 'select') setTool('select');
            toggleInspector(false);
            return;
        case 'Enter':
            if (interaction.polygon) {
                event.preventDefault();
                interaction.finishPolygon();
            }
            return;
        case ' ':
            event.preventDefault();
            actions['timeline-toggle']();
            return;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown': {
            event.preventDefault();
            if (sel?.kind === 'player' || sel?.kind === 'ball') {
                stopPlayback();
                const amount = event.shiftKey ? 2 : 0.5;
                const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
                // Nudge in screen directions, whatever the pitch orientation.
                const vertical = store.doc.pitch.orientation === 'vertical';
                interaction.nudge(vertical ? -dy * amount : dx * amount, vertical ? dx * amount : dy * amount);
            } else if (event.key === 'ArrowLeft') {
                actions['timeline-prev']();
            } else if (event.key === 'ArrowRight') {
                actions['timeline-next']();
            }
            return;
        }
    }

    if (key === 'n') {
        addStepAfterCurrent();
        return;
    }
    if (TOOL_KEYS[key]) setTool(TOOL_KEYS[key]);
});

// Keep the document title in sync with the board title.
store.subscribe(() => {
    const title = `${store.doc.title || 'Untitled board'} · Tactical Board`;
    if (document.title !== title) document.title = title;
});

showTab('inspect');
render();
