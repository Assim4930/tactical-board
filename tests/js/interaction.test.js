import { describe, expect, it } from 'vitest';
import { addStep } from '../../resources/js/engine/model.js';
import { Interaction } from '../../resources/js/ui/interaction.js';
import { makeStore, playerByRole } from './helpers.js';

/**
 * Fake pointer events: `at` is the normalized board point under the pointer and
 * `hit` the element under it ({ kind, id }) or null.
 */
const ev = (at, hit = null) => ({ button: 0, at, hit });

function setup(options) {
    const store = makeStore(options);
    const interaction = new Interaction({
        store,
        toPoint: (e) => e.at,
        targetOf: (e) => e.hit,
    });
    return { store, interaction };
}

describe('player dragging', () => {
    it('drags a player and persists normalized coordinates in the current step only', () => {
        const { store, interaction } = setup();
        addStep(store.scenario, 0);
        store.setUi({ stepIndex: 1 });
        const st = playerByRole(store.scenario, 'ST');
        const hit = { kind: 'player', id: st.id };

        // Grab slightly off-centre: the marker must not jump to the pointer.
        interaction.pointerDown(ev({ x: 49, y: 51 }, hit));
        interaction.pointerMove(ev({ x: 60, y: 41 }, hit));
        interaction.pointerMove(ev({ x: 71, y: 31 }, hit));
        interaction.pointerUp(ev({ x: 71, y: 31 }));

        expect(store.ui.selection).toEqual({ kind: 'player', id: st.id });
        expect(store.scenario.steps[1].positions[st.id]).toEqual({ x: 70, y: 30 });
        expect(store.scenario.steps[0].positions[st.id]).toEqual({ x: 48, y: 50 });
        expect(store.history.past).toHaveLength(1);

        // Coordinates survive a JSON round trip (what the server stores).
        const saved = JSON.parse(JSON.stringify(store.doc));
        expect(saved.scenarios[0].steps[1].positions[st.id]).toEqual({ x: 70, y: 30 });

        store.undo();
        expect(store.scenario.steps[1].positions[st.id]).toEqual({ x: 48, y: 50 });
    });

    it('clamps dragged players to the pitch', () => {
        const { store, interaction } = setup();
        const gk = playerByRole(store.scenario, 'GK');
        interaction.pointerDown(ev({ x: 5, y: 50 }, { kind: 'player', id: gk.id }));
        interaction.pointerMove(ev({ x: -40, y: 140 }));
        interaction.pointerUp();
        expect(store.step.positions[gk.id]).toEqual({ x: 0, y: 100 });
    });

    it('adds home and opponent players by clicking the pitch', () => {
        const { store, interaction } = setup({ withTeam: false });
        store.setUi({ tool: 'player' });
        interaction.pointerDown(ev({ x: 30, y: 30 }));
        store.setUi({ tool: 'opponent' });
        interaction.pointerDown(ev({ x: 70, y: 70 }));
        const [home, away] = store.scenario.players;
        expect(home).toMatchObject({ team: 'home', color: '#2563eb', number: 1 });
        expect(away).toMatchObject({ team: 'away', color: '#dc2626', number: 1 });
        expect(store.step.positions[away.id]).toEqual({ x: 70, y: 70 });
    });
});

describe('drawing tools', () => {
    it('draws a pass arrow that snaps to the players it connects', () => {
        const { store, interaction } = setup();
        const lw = playerByRole(store.scenario, 'LW');
        const st = playerByRole(store.scenario, 'ST');
        store.setUi({ tool: 'pass' });
        interaction.pointerDown(ev({ x: 45, y: 16 }, { kind: 'player', id: lw.id }));
        interaction.pointerMove(ev({ x: 47, y: 49 }, { kind: 'player', id: st.id }));
        interaction.pointerUp();

        const [pass] = store.step.drawings;
        expect(pass.type).toBe('pass');
        expect(pass.points).toEqual([{ x: 46, y: 15 }, { x: 48, y: 50 }]);
        expect(store.ui.selection).toEqual({ kind: 'drawing', id: pass.id });
    });

    it('ignores accidental clicks with a line tool', () => {
        const { store, interaction } = setup();
        store.setUi({ tool: 'run' });
        interaction.pointerDown(ev({ x: 50, y: 50 }));
        interaction.pointerUp();
        expect(store.step.drawings).toHaveLength(0);
    });

    it('builds a polygon zone point by point and closes it on the first point', () => {
        const { store, interaction } = setup();
        store.setUi({ tool: 'zone', shape: 'polygon' });
        interaction.pointerDown(ev({ x: 60, y: 20 }));
        interaction.pointerDown(ev({ x: 80, y: 20 }));
        interaction.pointerDown(ev({ x: 80, y: 60 }));
        interaction.pointerDown(ev({ x: 60.5, y: 20.5 }));
        const [zone] = store.step.drawings;
        expect(zone.type).toBe('polygon');
        expect(zone.points).toHaveLength(3);
    });

    it('moves a selected drawing and edits its curve handle', () => {
        const { store, interaction } = setup();
        store.setUi({ tool: 'run' });
        interaction.pointerDown(ev({ x: 20, y: 20 }));
        interaction.pointerMove(ev({ x: 40, y: 20 }));
        interaction.pointerUp();
        const run = store.step.drawings[0];

        store.setUi({ tool: 'select' });
        interaction.pointerDown(ev({ x: 30, y: 20 }, { kind: 'drawing', id: run.id }));
        interaction.pointerMove(ev({ x: 30, y: 30 }));
        interaction.pointerUp();
        expect(store.step.drawings[0].points).toEqual([{ x: 20, y: 30 }, { x: 40, y: 30 }]);

        interaction.pointerDown(ev({ x: 30, y: 30 }, { kind: 'handle', id: run.id, index: 'curve' }));
        interaction.pointerMove(ev({ x: 30, y: 40 }));
        interaction.pointerUp();
        expect(store.step.drawings[0].curve).toEqual({ x: 30, y: 50 });
    });

    it('deletes players and drawings with the delete tool', () => {
        const { store, interaction } = setup();
        const rb = playerByRole(store.scenario, 'RB');
        store.setUi({ tool: 'delete' });
        interaction.pointerDown(ev({ x: 21, y: 86 }, { kind: 'player', id: rb.id }));
        expect(store.scenario.players.find((p) => p.id === rb.id)).toBeUndefined();
        store.undo();
        expect(store.scenario.players.find((p) => p.id === rb.id)).toBeDefined();
    });
});
