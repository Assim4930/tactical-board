import { clampPoint, distance, round2 } from './geometry.js';
import { uid, uuid } from './ids.js';

/**
 * Pure operations on the board document. They mutate the object they are given;
 * the Store wraps them in transactions so every change is undoable.
 *
 * Document shape (mirrors App\Support\BoardDocument on the server):
 *   { title, description, formation, pitch, activeScenario, scenarios: [Scenario] }
 *   Scenario: { id, title, showBall, players: [Player], drawings: [Drawing], steps: [Step] }
 *   Player:   { id, team, name, number, color, role }
 *   Step:     { id, name, duration, positions: { [playerId]: {x, y} }, ball: {x, y} | null, drawings: [Drawing] }
 *   Drawing:  { id, type, points: [{x, y}], color, width, dashed, curve, fill, label }
 *
 * Scenario.drawings are "pinned": visible on every step. Step.drawings belong to one step.
 */

export const TEAMS = ['home', 'away'];
export const DEFAULT_GK_COLOR = '#b7791f';
export const LINE_TYPES = ['pass', 'run', 'ball', 'defline', 'pressline'];
export const SHAPE_TYPES = ['rect', 'ellipse', 'polygon'];

export const DRAWING_DEFAULTS = {
    pass: { color: '#1f2a44', width: 2, dashed: false, fill: 0 },
    run: { color: '#1f2a44', width: 2, dashed: true, fill: 0 },
    ball: { color: '#b7791f', width: 2, dashed: false, fill: 0 },
    defline: { color: '#4b5468', width: 3, dashed: false, fill: 0 },
    pressline: { color: '#c2412d', width: 3, dashed: true, fill: 0 },
    freehand: { color: '#1f2a44', width: 2, dashed: false, fill: 0 },
    rect: { color: '#c2412d', width: 1.5, dashed: false, fill: 0.22 },
    ellipse: { color: '#c2412d', width: 1.5, dashed: false, fill: 0.22 },
    polygon: { color: '#2f6b45', width: 1.5, dashed: true, fill: 0.22 },
};

// ----------------------------------------------------------------------------- scenarios

export function createScenario(title = 'New scenario') {
    return {
        id: uuid(),
        title,
        showBall: true,
        players: [],
        drawings: [],
        steps: [createStep('Setup', {}, { x: 50, y: 50 })],
    };
}

export function createStep(name = '', positions = {}, ball = null) {
    return { id: uid('s'), name, duration: 1200, positions, ball, drawings: [] };
}

export function getScenario(doc, id = doc.activeScenario) {
    return doc.scenarios.find((s) => s.id === id) ?? doc.scenarios[0];
}

export function addScenario(doc, title) {
    const scenario = createScenario(title || `Scenario ${doc.scenarios.length + 1}`);
    doc.scenarios.push(scenario);
    doc.activeScenario = scenario.id;
    return scenario;
}

/** Deep copy a scenario with fresh ids for the scenario, its steps and drawings. */
export function duplicateScenario(doc, id) {
    const source = getScenario(doc, id);
    const copy = structuredClone(source);
    copy.id = uuid();
    copy.title = `${source.title} (copy)`.slice(0, 80);
    copy.steps.forEach((step) => {
        step.id = uid('s');
        step.drawings.forEach((d) => (d.id = uid('d')));
    });
    copy.drawings.forEach((d) => (d.id = uid('d')));
    doc.scenarios.splice(doc.scenarios.indexOf(source) + 1, 0, copy);
    doc.activeScenario = copy.id;
    return copy;
}

export function removeScenario(doc, id) {
    if (doc.scenarios.length <= 1) return false;
    const index = doc.scenarios.findIndex((s) => s.id === id);
    if (index === -1) return false;
    doc.scenarios.splice(index, 1);
    if (doc.activeScenario === id) {
        doc.activeScenario = doc.scenarios[Math.max(0, index - 1)].id;
    }
    return true;
}

// ----------------------------------------------------------------------------- players

export function teamColor(doc, team) {
    return team === 'away' ? doc.pitch.awayColor : doc.pitch.homeColor;
}

export function nextNumber(scenario, team) {
    const used = new Set(scenario.players.filter((p) => p.team === team).map((p) => p.number));
    for (let n = 1; n <= 99; n++) if (!used.has(n)) return n;
    return null;
}

/**
 * Add a player. The position is written to every step so the player exists for the
 * whole animation (they simply stand still until moved in a later step).
 */
export function addPlayer(scenario, { team = 'home', point, color, name = '', number, role = '' }) {
    const player = {
        id: uid('p'),
        team,
        name,
        number: number === undefined ? nextNumber(scenario, team) : number,
        color,
        role,
    };
    const position = clampPoint(point);
    scenario.players.push(player);
    for (const step of scenario.steps) step.positions[player.id] = { ...position };
    return player;
}

export function getPlayer(scenario, id) {
    return scenario.players.find((p) => p.id === id) ?? null;
}

export function updatePlayer(scenario, id, patch) {
    const player = getPlayer(scenario, id);
    if (!player) return null;
    const allowed = ['name', 'number', 'color', 'team', 'role'];
    for (const key of allowed) if (key in patch) player[key] = patch[key];
    return player;
}

export function removePlayer(scenario, id) {
    const index = scenario.players.findIndex((p) => p.id === id);
    if (index === -1) return false;
    scenario.players.splice(index, 1);
    for (const step of scenario.steps) delete step.positions[id];
    return true;
}

export function duplicatePlayer(scenario, id, stepIndex) {
    const source = getPlayer(scenario, id);
    if (!source) return null;
    const pos = scenario.steps[stepIndex].positions[id];
    const copy = addPlayer(scenario, {
        team: source.team,
        point: { x: pos.x + 3, y: pos.y + 3 },
        color: source.color,
        name: source.name,
        role: source.role,
    });
    // Give the copy the same offset in every step so it follows the same path.
    for (const step of scenario.steps) {
        const p = step.positions[id];
        step.positions[copy.id] = clampPoint({ x: p.x + 3, y: p.y + 3 });
    }
    return copy;
}

/**
 * Move a player in one step. Only that step changes: this is how movements are
 * "recorded": each step stores its own snapshot of positions.
 */
export function movePlayer(scenario, stepIndex, id, point) {
    const step = scenario.steps[stepIndex];
    if (!step || !(id in step.positions)) return null;
    step.positions[id] = clampPoint(point);
    return step.positions[id];
}

export function moveBall(scenario, stepIndex, point) {
    const step = scenario.steps[stepIndex];
    if (!step) return null;
    step.ball = clampPoint(point);
    return step.ball;
}

// ----------------------------------------------------------------------------- steps

/** Insert a new step after `afterIndex`, starting from that step's positions. */
export function addStep(scenario, afterIndex) {
    const base = scenario.steps[afterIndex] ?? scenario.steps[scenario.steps.length - 1];
    const step = createStep(
        `Step ${scenario.steps.length + 1}`,
        structuredClone(base.positions),
        base.ball ? { ...base.ball } : null,
    );
    step.duration = base.duration;
    scenario.steps.splice(afterIndex + 1, 0, step);
    return afterIndex + 1;
}

export function removeStep(scenario, index) {
    if (scenario.steps.length <= 1 || !scenario.steps[index]) return false;
    scenario.steps.splice(index, 1);
    return true;
}

export function moveStep(scenario, from, to) {
    if (!scenario.steps[from] || to < 0 || to >= scenario.steps.length) return false;
    const [step] = scenario.steps.splice(from, 1);
    scenario.steps.splice(to, 0, step);
    return true;
}

// ----------------------------------------------------------------------------- drawings

export function createDrawing(type, points, overrides = {}) {
    return {
        id: uid('d'),
        type,
        points: points.map(clampPoint),
        ...DRAWING_DEFAULTS[type],
        curve: null,
        label: '',
        ...overrides,
    };
}

export function addDrawing(scenario, stepIndex, drawing, { pinned = false } = {}) {
    (pinned ? scenario.drawings : scenario.steps[stepIndex].drawings).push(drawing);
    return drawing;
}

/** Find a drawing in the current step or among the pinned drawings. */
export function findDrawing(scenario, stepIndex, id) {
    const step = scenario.steps[stepIndex];
    let index = step?.drawings.findIndex((d) => d.id === id) ?? -1;
    if (index !== -1) return { drawing: step.drawings[index], list: step.drawings, index, pinned: false };
    index = scenario.drawings.findIndex((d) => d.id === id);
    if (index !== -1) return { drawing: scenario.drawings[index], list: scenario.drawings, index, pinned: true };
    return null;
}

export function removeDrawing(scenario, stepIndex, id) {
    const found = findDrawing(scenario, stepIndex, id);
    if (!found) return false;
    found.list.splice(found.index, 1);
    return true;
}

export function updateDrawing(scenario, stepIndex, id, patch) {
    const found = findDrawing(scenario, stepIndex, id);
    if (!found) return null;
    const allowed = ['color', 'width', 'dashed', 'fill', 'label', 'points', 'curve'];
    for (const key of allowed) if (key in patch) found.drawing[key] = patch[key];
    return found.drawing;
}

/** Move a drawing between the pinned layer and the current step. */
export function setDrawingPinned(scenario, stepIndex, id, pinned) {
    const found = findDrawing(scenario, stepIndex, id);
    if (!found || found.pinned === pinned) return false;
    found.list.splice(found.index, 1);
    (pinned ? scenario.drawings : scenario.steps[stepIndex].drawings).push(found.drawing);
    return true;
}

/** Translate a drawing; the whole shape is shifted back inside the pitch if needed. */
export function translateDrawing(drawing, dx, dy, original = drawing) {
    const pts = [...original.points, ...(original.curve ? [original.curve] : [])];
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    dx = Math.min(100 - maxX, Math.max(-minX, dx));
    dy = Math.min(100 - maxY, Math.max(-minY, dy));
    const shift = (p) => ({ x: round2(p.x + dx), y: round2(p.y + dy) });
    drawing.points = original.points.map(shift);
    drawing.curve = original.curve ? shift(original.curve) : null;
    return drawing;
}

/** All drawings visible on a step: pinned first, then the step's own. */
export function visibleDrawings(scenario, stepIndex) {
    return [...scenario.drawings, ...(scenario.steps[stepIndex]?.drawings ?? [])];
}

// ----------------------------------------------------------------------------- formations

/** Formation slots are defined for the home side; the away side is rotated 180°. */
export function slotPoint(slot, team) {
    return team === 'away' ? { x: 100 - slot.x, y: 100 - slot.y } : { x: slot.x, y: slot.y };
}

/**
 * True when the team already stands exactly in `slots` (or has no players), i.e.
 * applying the formation would not discard custom positioning.
 */
export function teamMatchesFormation(scenario, stepIndex, team, slots, tolerance = 0.5) {
    const players = scenario.players.filter((p) => p.team === team);
    if (players.length === 0) return true;
    const positions = scenario.steps[stepIndex].positions;
    const targets = slots.map((s) => slotPoint(s, team));
    return players.every((p) => targets.some((t) => distance(positions[p.id], t) <= tolerance));
}

/**
 * Position a team in a formation on the given step.
 *  - players whose role matches a slot keep that slot (the GK stays in goal);
 *  - if nobody is marked GK, the player nearest their own goal takes the GK slot;
 *  - other players fill the remaining slots in order; missing players are created;
 *  - extra players beyond the formation keep their position.
 */
export function applyFormation(scenario, stepIndex, team, slots, { color, gkColor = DEFAULT_GK_COLOR } = {}) {
    const step = scenario.steps[stepIndex];
    const remaining = scenario.players.filter((p) => p.team === team);
    const freeSlots = slots.map((slot, i) => ({ ...slot, i }));
    const assignment = new Map();

    const take = (player, slot) => {
        assignment.set(slot.i, player);
        remaining.splice(remaining.indexOf(player), 1);
        freeSlots.splice(freeSlots.indexOf(slot), 1);
    };

    for (const slot of [...freeSlots]) {
        const match = remaining.find((p) => p.role && p.role === slot.role);
        if (match) take(match, slot);
    }

    const gkSlot = freeSlots.find((s) => s.role === 'GK');
    if (gkSlot && remaining.length) {
        const ownGoal = team === 'away' ? 100 : 0;
        const nearest = [...remaining].sort(
            (a, b) => Math.abs(step.positions[a.id].x - ownGoal) - Math.abs(step.positions[b.id].x - ownGoal),
        )[0];
        take(nearest, gkSlot);
    }

    for (const slot of [...freeSlots]) {
        if (!remaining.length) break;
        take(remaining[0], slot);
    }

    const created = [];
    for (const slot of slots.map((s, i) => ({ ...s, i }))) {
        const point = slotPoint(slot, team);
        let player = assignment.get(slot.i);
        if (!player) {
            const taken = new Set(scenario.players.filter((p) => p.team === team).map((p) => p.number));
            player = addPlayer(scenario, {
                team,
                point,
                color: slot.role === 'GK' ? gkColor : color,
                name: slot.role,
                role: slot.role,
                number: slot.number != null && !taken.has(slot.number) ? slot.number : nextNumber(scenario, team),
            });
            created.push(player);
        } else {
            // Keep custom names; refresh names that were just the old role label.
            if (!player.name || player.name === player.role) player.name = slot.role;
            player.role = slot.role;
        }
        step.positions[player.id] = clampPoint(point);
    }

    return { created };
}

/** Read a team's current shape as formation slots (normalized to the home side). */
export function formationFromTeam(scenario, stepIndex, team) {
    const positions = scenario.steps[stepIndex].positions;
    return scenario.players
        .filter((p) => p.team === team)
        .slice(0, 11)
        .map((p) => {
            const pos = positions[p.id];
            const home = team === 'away' ? { x: 100 - pos.x, y: 100 - pos.y } : pos;
            return { role: p.role || '', number: p.number, x: round2(home.x), y: round2(home.y) };
        });
}
