import { describe, expect, it } from 'vitest';
import {
    addDrawing,
    addPlayer,
    addStep,
    applyFormation,
    createDrawing,
    duplicatePlayer,
    duplicateScenario,
    findDrawing,
    formationFromTeam,
    movePlayer,
    removePlayer,
    removeStep,
    setDrawingPinned,
    teamMatchesFormation,
    translateDrawing,
    visibleDrawings,
} from '../../resources/js/engine/model.js';
import { makeDoc, playerByRole, PRESETS } from './helpers.js';

describe('players', () => {
    it('applies a preset formation with eleven numbered players and a goalkeeper in goal', () => {
        const doc = makeDoc();
        const scenario = doc.scenarios[0];
        expect(scenario.players).toHaveLength(11);
        const gk = playerByRole(scenario, 'GK');
        expect(scenario.steps[0].positions[gk.id]).toEqual({ x: 5, y: 50 });
        expect(new Set(scenario.players.map((p) => p.number)).size).toBe(11);
    });

    it('writes a new player into every step', () => {
        const scenario = makeDoc().scenarios[0];
        addStep(scenario, 0);
        addStep(scenario, 1);
        const p = addPlayer(scenario, { team: 'away', point: { x: 60, y: 40 }, color: '#dc2626' });
        for (const step of scenario.steps) expect(step.positions[p.id]).toEqual({ x: 60, y: 40 });
        expect(p.number).toBe(1);
    });

    it('moves a player only in the given step and clamps to the pitch', () => {
        const scenario = makeDoc().scenarios[0];
        addStep(scenario, 0);
        const st = playerByRole(scenario, 'ST');
        movePlayer(scenario, 1, st.id, { x: 130, y: 45.678 });
        expect(scenario.steps[1].positions[st.id]).toEqual({ x: 100, y: 45.68 });
        expect(scenario.steps[0].positions[st.id]).toEqual({ x: 48, y: 50 });
    });

    it('removes a player from the roster and from every step', () => {
        const scenario = makeDoc().scenarios[0];
        addStep(scenario, 0);
        const lb = playerByRole(scenario, 'LB');
        removePlayer(scenario, lb.id);
        expect(scenario.players.find((p) => p.id === lb.id)).toBeUndefined();
        for (const step of scenario.steps) expect(step.positions[lb.id]).toBeUndefined();
    });

    it('duplicates a player with an offset in every step', () => {
        const scenario = makeDoc().scenarios[0];
        const cm = playerByRole(scenario, 'LCM');
        const copy = duplicatePlayer(scenario, cm.id, 0);
        expect(copy.name).toBe(cm.name);
        expect(scenario.steps[0].positions[copy.id]).toEqual({ x: 40, y: 34 });
    });
});

describe('formations', () => {
    it('keeps the goalkeeper and custom names when switching formation', () => {
        const scenario = makeDoc().scenarios[0];
        const gk = playerByRole(scenario, 'GK');
        const st = playerByRole(scenario, 'ST');
        st.name = 'Haaland-ish';
        applyFormation(scenario, 0, 'home', PRESETS['4-4-2'], { color: '#2563eb' });
        expect(scenario.players).toHaveLength(11);
        expect(scenario.steps[0].positions[gk.id]).toEqual({ x: 5, y: 50 });
        expect(st.name).toBe('Haaland-ish');
        // Default names follow the new roles.
        expect(scenario.players.filter((p) => p.name === 'LM')).toHaveLength(1);
    });

    it('detects whether applying a formation would overwrite custom positions', () => {
        const scenario = makeDoc().scenarios[0];
        expect(teamMatchesFormation(scenario, 0, 'home', PRESETS['4-3-3'])).toBe(true);
        expect(teamMatchesFormation(scenario, 0, 'away', PRESETS['4-3-3'])).toBe(true); // no away players yet
        movePlayer(scenario, 0, playerByRole(scenario, 'RB').id, { x: 40, y: 90 });
        expect(teamMatchesFormation(scenario, 0, 'home', PRESETS['4-3-3'])).toBe(false);
    });

    it('mirrors formations for the away team and reads them back normalized', () => {
        const scenario = makeDoc().scenarios[0];
        applyFormation(scenario, 0, 'away', PRESETS['5-3-2'], { color: '#dc2626' });
        const gk = playerByRole(scenario, 'GK', 'away');
        expect(scenario.steps[0].positions[gk.id]).toEqual({ x: 95, y: 50 });
        const slots = formationFromTeam(scenario, 0, 'away');
        expect(slots.find((s) => s.role === 'GK')).toMatchObject({ x: 5, y: 50 });
    });
});

describe('steps and drawings', () => {
    it('adds a step that starts from the previous positions and can be removed', () => {
        const scenario = makeDoc().scenarios[0];
        const index = addStep(scenario, 0);
        expect(index).toBe(1);
        expect(scenario.steps[1].positions).toEqual(scenario.steps[0].positions);
        expect(scenario.steps[1].positions).not.toBe(scenario.steps[0].positions);
        expect(removeStep(scenario, 1)).toBe(true);
        expect(removeStep(scenario, 0)).toBe(false); // the last step cannot be removed
    });

    it('keeps step drawings on their step and pinned drawings on every step', () => {
        const scenario = makeDoc().scenarios[0];
        addStep(scenario, 0);
        const pass = addDrawing(scenario, 0, createDrawing('pass', [{ x: 10, y: 10 }, { x: 20, y: 20 }]));
        expect(visibleDrawings(scenario, 0)).toContain(pass);
        expect(visibleDrawings(scenario, 1)).not.toContain(pass);
        setDrawingPinned(scenario, 0, pass.id, true);
        expect(visibleDrawings(scenario, 1)).toContain(pass);
        expect(findDrawing(scenario, 1, pass.id).pinned).toBe(true);
    });

    it('translates drawings without leaving the pitch', () => {
        const d = createDrawing('rect', [{ x: 80, y: 80 }, { x: 95, y: 90 }]);
        translateDrawing(d, 20, -5);
        expect(d.points).toEqual([{ x: 85, y: 75 }, { x: 100, y: 85 }]);
    });

    it('duplicates a scenario with fresh ids', () => {
        const doc = makeDoc();
        const copy = duplicateScenario(doc, doc.scenarios[0].id);
        expect(doc.scenarios).toHaveLength(2);
        expect(copy.id).not.toBe(doc.scenarios[0].id);
        expect(copy.steps[0].id).not.toBe(doc.scenarios[0].steps[0].id);
        expect(doc.activeScenario).toBe(copy.id);
    });
});
