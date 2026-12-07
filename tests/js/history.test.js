import { describe, expect, it } from 'vitest';
import { addPlayer, movePlayer } from '../../resources/js/engine/model.js';
import { makeStore, playerByRole } from './helpers.js';

describe('undo / redo', () => {
    it('undoes and redoes a transaction', () => {
        const store = makeStore();
        const count = store.scenario.players.length;
        store.transact(() => addPlayer(store.scenario, { team: 'away', point: { x: 70, y: 50 }, color: '#dc2626' }));
        expect(store.scenario.players).toHaveLength(count + 1);
        expect(store.undo()).toBe(true);
        expect(store.scenario.players).toHaveLength(count);
        expect(store.redo()).toBe(true);
        expect(store.scenario.players).toHaveLength(count + 1);
    });

    it('records a whole drag gesture as a single undo entry', () => {
        const store = makeStore();
        const st = playerByRole(store.scenario, 'ST');
        store.beginGesture();
        for (let x = 49; x <= 60; x++) store.live(() => movePlayer(store.scenario, 0, st.id, { x, y: 50 }));
        store.endGesture();
        expect(store.history.past).toHaveLength(1);
        store.undo();
        expect(store.step.positions[st.id]).toEqual({ x: 48, y: 50 });
    });

    it('does not record no-op changes and clears redo on a new change', () => {
        const store = makeStore();
        store.transact(() => {});
        expect(store.history.canUndo).toBe(false);

        const st = playerByRole(store.scenario, 'ST');
        store.transact(() => movePlayer(store.scenario, 0, st.id, { x: 60, y: 50 }));
        store.undo();
        expect(store.history.canRedo).toBe(true);
        store.transact(() => movePlayer(store.scenario, 0, st.id, { x: 61, y: 50 }));
        expect(store.history.canRedo).toBe(false);
    });

    it('tracks unsaved changes against the last save', () => {
        const store = makeStore();
        expect(store.dirty).toBe(false);
        store.transact((doc) => (doc.title = 'Changed'));
        expect(store.dirty).toBe(true);
        store.markSaved();
        expect(store.dirty).toBe(false);
        store.undo();
        expect(store.dirty).toBe(true);
    });

    it('clears a selection that undo made invalid', () => {
        const store = makeStore();
        const p = store.transact(() => addPlayer(store.scenario, { team: 'home', point: { x: 30, y: 30 }, color: '#000000' }));
        store.select({ kind: 'player', id: p.id });
        store.undo();
        expect(store.ui.selection).toBeNull();
    });
});
