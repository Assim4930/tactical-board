import { History } from './history.js';
import { getScenario } from './model.js';

/**
 * Holds the board document plus transient UI state and notifies subscribers.
 *
 *  - transact(fn):        one atomic, undoable change.
 *  - beginGesture/live/endGesture: a continuous change (drag, typing) that becomes
 *    a single undo entry when it ends.
 *
 * UI state (tool, selection, current step) is not part of history.
 */
export class Store {
    constructor(doc, { historyLimit = 100 } = {}) {
        this.doc = doc;
        this.history = new History(historyLimit);
        this.listeners = new Set();
        this.gesture = null;
        this.savedSnapshot = this.snapshot();
        this.ui = {
            tool: 'select',
            shape: 'rect',
            selection: null, // { kind: 'player' | 'drawing' | 'ball', id }
            stepIndex: 0,
            playing: false,
            frame: null, // interpolated frame while the timeline plays
        };
    }

    // ----------------------------------------------------------------- state access

    get scenario() {
        return getScenario(this.doc);
    }

    get step() {
        return this.scenario.steps[this.ui.stepIndex];
    }

    get dirty() {
        return this.snapshot() !== this.savedSnapshot;
    }

    snapshot() {
        return JSON.stringify(this.doc);
    }

    markSaved(doc) {
        if (doc) this.doc = doc;
        this.savedSnapshot = this.snapshot();
        this.emit('saved');
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    emit(reason = 'change') {
        for (const listener of this.listeners) listener(this, reason);
    }

    // ----------------------------------------------------------------- mutations

    transact(fn) {
        if (this.gesture !== null) this.endGesture();
        const before = this.snapshot();
        const result = fn(this.doc, this);
        if (this.snapshot() !== before) this.history.push(before);
        this.normalizeUi();
        this.emit('change');
        return result;
    }

    beginGesture() {
        if (this.gesture === null) this.gesture = this.snapshot();
    }

    live(fn) {
        if (this.gesture === null) this.beginGesture();
        const result = fn(this.doc, this);
        this.emit('live');
        return result;
    }

    endGesture() {
        if (this.gesture === null) return;
        const before = this.gesture;
        this.gesture = null;
        if (this.snapshot() !== before) this.history.push(before);
        this.normalizeUi();
        this.emit('change');
    }

    undo() {
        this.endGesture();
        const previous = this.history.undo(this.snapshot());
        if (previous === null) return false;
        this.doc = JSON.parse(previous);
        this.normalizeUi();
        this.emit('history');
        return true;
    }

    redo() {
        this.endGesture();
        const next = this.history.redo(this.snapshot());
        if (next === null) return false;
        this.doc = JSON.parse(next);
        this.normalizeUi();
        this.emit('history');
        return true;
    }

    // ----------------------------------------------------------------- UI state

    setUi(patch) {
        Object.assign(this.ui, patch);
        this.normalizeUi();
        this.emit('ui');
    }

    select(selection) {
        this.setUi({ selection });
    }

    /** Keep UI state consistent after the document changed (e.g. undo removed a step). */
    normalizeUi() {
        const scenario = this.scenario;
        if (!this.doc.scenarios.some((s) => s.id === this.doc.activeScenario)) {
            this.doc.activeScenario = scenario.id;
        }
        const last = scenario.steps.length - 1;
        if (this.ui.stepIndex > last) this.ui.stepIndex = last;
        if (this.ui.stepIndex < 0) this.ui.stepIndex = 0;

        const sel = this.ui.selection;
        if (sel?.kind === 'player' && !scenario.players.some((p) => p.id === sel.id)) this.ui.selection = null;
        if (sel?.kind === 'drawing') {
            const step = scenario.steps[this.ui.stepIndex];
            const exists = [...scenario.drawings, ...step.drawings].some((d) => d.id === sel.id);
            if (!exists) this.ui.selection = null;
        }
        if (sel?.kind === 'ball' && !scenario.showBall) this.ui.selection = null;
    }
}
