import { clampPoint, controlFromMidpoint, metresBetween, simplify } from '../engine/geometry.js';
import {
    addDrawing,
    addPlayer,
    createDrawing,
    DEFAULT_GK_COLOR,
    findDrawing,
    getPlayer,
    LINE_TYPES,
    moveBall,
    movePlayer,
    removeDrawing,
    removePlayer,
    teamColor,
    translateDrawing,
} from '../engine/model.js';

export const TOOLS = ['select', 'player', 'opponent', 'pass', 'run', 'ball', 'defline', 'pressline', 'draw', 'zone', 'delete'];

/**
 * Pointer interaction on the pitch: selecting, dragging, adding players, drawing.
 *
 * It needs two adapters, so it can run with fake events in tests:
 *   toPoint(event)  -> normalized board point {x, y}
 *   targetOf(event) -> { kind, id, index } of the element under the pointer, or null
 */
export class Interaction {
    constructor({ store, toPoint, targetOf = defaultTargetOf, onPreview = () => {}, beforeEdit = () => {} }) {
        this.store = store;
        this.toPoint = toPoint;
        this.targetOf = targetOf;
        this.onPreview = onPreview;
        this.beforeEdit = beforeEdit;
        this.active = null;
        this.polygon = null;
        this.preview = null;
    }

    get stepIndex() {
        return this.store.ui.stepIndex;
    }

    setPreview(preview) {
        this.preview = preview;
        this.onPreview(preview);
    }

    cancel() {
        if (this.active && this.active.type !== 'line' && this.active.type !== 'freehand' && this.active.type !== 'shape') {
            this.store.endGesture();
        }
        this.active = null;
        this.polygon = null;
        this.setPreview(null);
    }

    // ------------------------------------------------------------------ pointer down

    pointerDown(event) {
        if (event.button !== undefined && event.button !== 0) return false;
        this.beforeEdit();

        const store = this.store;
        const point = this.toPoint(event);
        const hit = this.targetOf(event);
        const tool = store.ui.tool;
        const scenario = store.scenario;

        if (tool === 'zone' && store.ui.shape === 'polygon') return this.polygonClick(point);

        if (tool === 'delete') {
            if (hit?.kind === 'player') store.transact(() => removePlayer(scenario, hit.id));
            else if (hit?.kind === 'drawing') store.transact(() => removeDrawing(scenario, this.stepIndex, hit.id));
            return true;
        }

        // Grabbing existing objects works with the select tool and the player tools.
        if (tool === 'select' || tool === 'player' || tool === 'opponent') {
            if (hit?.kind === 'player') return this.startPlayerDrag(hit.id, point);
            if (tool === 'select') {
                if (hit?.kind === 'ball') return this.startBallDrag(point);
                if (hit?.kind === 'handle') return this.startHandleDrag(hit, point);
                if (hit?.kind === 'drawing') return this.startDrawingDrag(hit.id, point);
                store.select(null);
                return true;
            }
        }

        if (tool === 'player' || tool === 'opponent') {
            const team = tool === 'player' ? 'home' : 'away';
            const player = store.transact(() =>
                addPlayer(scenario, { team, point, color: teamColor(store.doc, team) }),
            );
            store.select({ kind: 'player', id: player.id });
            return true;
        }

        if (LINE_TYPES.includes(tool)) {
            // Lines that start on a player snap to the player's centre.
            const start = hit?.kind === 'player' ? { ...store.step.positions[hit.id] } : point;
            this.active = { type: 'line', drawingType: tool, start, end: start };
            this.setPreview({ kind: 'drawing', drawing: createDrawing(tool, [start, start]) });
            return true;
        }

        if (tool === 'draw') {
            this.active = { type: 'freehand', points: [point] };
            this.setPreview({ kind: 'drawing', drawing: createDrawing('freehand', [point, point]) });
            return true;
        }

        if (tool === 'zone') {
            const shape = store.ui.shape;
            this.active = { type: 'shape', shape, start: point, end: point };
            this.setPreview({ kind: 'drawing', drawing: createDrawing(shape, [point, point]) });
            return true;
        }

        return false;
    }

    startPlayerDrag(id, point) {
        const pos = this.store.step.positions[id];
        this.store.select({ kind: 'player', id });
        this.store.beginGesture();
        this.active = { type: 'player', id, offset: { x: pos.x - point.x, y: pos.y - point.y } };
        return true;
    }

    startBallDrag(point) {
        const ball = this.store.step.ball ?? point;
        this.store.select({ kind: 'ball', id: 'ball' });
        this.store.beginGesture();
        this.active = { type: 'ball', offset: { x: ball.x - point.x, y: ball.y - point.y } };
        return true;
    }

    startDrawingDrag(id, point) {
        const found = findDrawing(this.store.scenario, this.stepIndex, id);
        if (!found) return false;
        this.store.select({ kind: 'drawing', id });
        this.store.beginGesture();
        this.active = { type: 'drawing', id, start: point, original: structuredClone(found.drawing) };
        return true;
    }

    startHandleDrag(hit) {
        this.store.beginGesture();
        this.active = { type: 'handle', id: hit.id, index: hit.index === 'curve' ? 'curve' : Number(hit.index) };
        return true;
    }

    // ------------------------------------------------------------------ pointer move

    pointerMove(event) {
        const point = this.toPoint(event);
        const store = this.store;

        if (this.polygon) {
            this.setPreview({ kind: 'polygon', points: this.polygon.points, cursor: point, color: '#2f6b45' });
        }

        const a = this.active;
        if (!a) return false;
        const scenario = store.scenario;

        switch (a.type) {
            case 'player':
                store.live(() => movePlayer(scenario, this.stepIndex, a.id, { x: point.x + a.offset.x, y: point.y + a.offset.y }));
                return true;
            case 'ball':
                store.live(() => moveBall(scenario, this.stepIndex, { x: point.x + a.offset.x, y: point.y + a.offset.y }));
                return true;
            case 'drawing':
                store.live(() => {
                    const found = findDrawing(scenario, this.stepIndex, a.id);
                    if (found) translateDrawing(found.drawing, point.x - a.start.x, point.y - a.start.y, a.original);
                });
                return true;
            case 'handle':
                store.live(() => {
                    const found = findDrawing(scenario, this.stepIndex, a.id);
                    if (!found) return;
                    const d = found.drawing;
                    if (a.index === 'curve') {
                        const p0 = d.points[0];
                        const p1 = d.points[d.points.length - 1];
                        d.curve = clampPoint(controlFromMidpoint(p0, p1, point));
                    } else {
                        d.points[a.index] = clampPoint(point);
                    }
                });
                return true;
            case 'line': {
                const hit = this.targetOf(event);
                a.end = hit?.kind === 'player' && store.step.positions[hit.id] ? { ...store.step.positions[hit.id] } : point;
                this.setPreview({ kind: 'drawing', drawing: createDrawing(a.drawingType, [a.start, a.end]) });
                return true;
            }
            case 'freehand': {
                const last = a.points[a.points.length - 1];
                if (metresBetween(last, point) >= 0.35) a.points.push(point);
                this.setPreview({ kind: 'drawing', drawing: createDrawing('freehand', a.points.length > 1 ? a.points : [last, point]) });
                return true;
            }
            case 'shape':
                a.end = point;
                this.setPreview({ kind: 'drawing', drawing: createDrawing(a.shape, [a.start, a.end]) });
                return true;
        }
        return false;
    }

    // ------------------------------------------------------------------ pointer up

    pointerUp() {
        const a = this.active;
        this.active = null;
        if (!a) return false;
        const store = this.store;
        const scenario = store.scenario;

        switch (a.type) {
            case 'player':
            case 'ball':
            case 'drawing':
            case 'handle':
                store.endGesture();
                return true;
            case 'line':
                this.setPreview(null);
                if (metresBetween(a.start, a.end) < 1.5) return false;
                return this.commitDrawing(createDrawing(a.drawingType, [a.start, a.end]));
            case 'freehand': {
                this.setPreview(null);
                const points = simplify(a.points, 0.25);
                let length = 0;
                for (let i = 1; i < points.length; i++) length += metresBetween(points[i - 1], points[i]);
                if (points.length < 2 || length < 1) return false;
                return this.commitDrawing(createDrawing('freehand', points.slice(0, 400)));
            }
            case 'shape':
                this.setPreview(null);
                if (metresBetween(a.start, a.end) < 1.5) return false;
                return this.commitDrawing(createDrawing(a.shape, [a.start, a.end]));
        }
        return false;
    }

    commitDrawing(drawing) {
        const store = this.store;
        store.transact(() => addDrawing(store.scenario, this.stepIndex, drawing));
        store.select({ kind: 'drawing', id: drawing.id });
        return true;
    }

    // ------------------------------------------------------------------ polygons

    polygonClick(point) {
        if (!this.polygon) {
            this.polygon = { points: [point] };
        } else {
            const first = this.polygon.points[0];
            const last = this.polygon.points[this.polygon.points.length - 1];
            if (this.polygon.points.length >= 3 && metresBetween(first, point) < 1.6) return this.finishPolygon();
            if (metresBetween(last, point) > 0.3) this.polygon.points.push(point);
        }
        this.setPreview({ kind: 'polygon', points: this.polygon.points, cursor: point, color: '#2f6b45' });
        return true;
    }

    finishPolygon() {
        const polygon = this.polygon;
        this.polygon = null;
        this.setPreview(null);
        if (!polygon || polygon.points.length < 3) return false;
        return this.commitDrawing(createDrawing('polygon', polygon.points.slice(0, 400)));
    }

    // ------------------------------------------------------------------ helpers for keyboard / panels

    deleteSelection() {
        const store = this.store;
        const sel = store.ui.selection;
        if (!sel) return false;
        if (sel.kind === 'player') store.transact(() => removePlayer(store.scenario, sel.id));
        else if (sel.kind === 'drawing') store.transact(() => removeDrawing(store.scenario, this.stepIndex, sel.id));
        else if (sel.kind === 'ball') store.transact(() => (store.scenario.showBall = false));
        return true;
    }

    /** Nudge the selected player or ball with the arrow keys. */
    nudge(dx, dy) {
        const store = this.store;
        const sel = store.ui.selection;
        if (!sel) return false;
        store.transact(() => {
            if (sel.kind === 'player' && getPlayer(store.scenario, sel.id)) {
                const p = store.step.positions[sel.id];
                movePlayer(store.scenario, this.stepIndex, sel.id, { x: p.x + dx, y: p.y + dy });
            } else if (sel.kind === 'ball' && store.step.ball) {
                moveBall(store.scenario, this.stepIndex, { x: store.step.ball.x + dx, y: store.step.ball.y + dy });
            }
        });
        return true;
    }
}

export { DEFAULT_GK_COLOR };

function defaultTargetOf(event) {
    const el = event.target?.closest?.('[data-kind]');
    if (!el) return null;
    return { kind: el.dataset.kind, id: el.dataset.id, index: el.dataset.index };
}
