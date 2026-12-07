import { describe, expect, it } from 'vitest';
import { addStep, moveBall, movePlayer } from '../../resources/js/engine/model.js';
import { frameAt, interpolatePositions } from '../../resources/js/engine/interpolation.js';
import { Timeline } from '../../resources/js/engine/timeline.js';
import { makeDoc, playerByRole } from './helpers.js';

/** A 3-step scenario: the striker runs 48 -> 68 -> 88 along y = 50. */
function scenarioWithRun() {
    const scenario = makeDoc().scenarios[0];
    const st = playerByRole(scenario, 'ST');
    addStep(scenario, 0);
    addStep(scenario, 1);
    movePlayer(scenario, 1, st.id, { x: 68, y: 50 });
    movePlayer(scenario, 2, st.id, { x: 88, y: 50 });
    moveBall(scenario, 2, { x: 90, y: 50 });
    scenario.steps.forEach((s) => (s.duration = 1000));
    return { scenario, st };
}

function fakeClock() {
    let time = 0;
    let queued = null;
    return {
        now: () => time,
        schedule: (cb) => ((queued = cb), 1),
        cancel: () => (queued = null),
        /** Advance the clock and run the pending animation frame. */
        tick(ms) {
            time += ms;
            const cb = queued;
            queued = null;
            cb?.();
        },
    };
}

describe('interpolation', () => {
    it('interpolates saved coordinates, not random ones', () => {
        const from = { a: { x: 0, y: 0 } };
        const to = { a: { x: 10, y: 20 } };
        expect(interpolatePositions(from, to, 0).a).toEqual({ x: 0, y: 0 });
        expect(interpolatePositions(from, to, 0.5).a).toEqual({ x: 5, y: 10 }); // ease is symmetric
        expect(interpolatePositions(from, to, 1).a).toEqual({ x: 10, y: 20 });
        const quarter = interpolatePositions(from, to, 0.25).a;
        expect(quarter.x).toBeGreaterThan(0);
        expect(quarter.x).toBeLessThan(2.5); // eased in
    });

    it('computes frames at fractional timeline positions', () => {
        const { scenario, st } = scenarioWithRun();
        expect(frameAt(scenario, 0).positions[st.id]).toEqual({ x: 48, y: 50 });
        expect(frameAt(scenario, 0.5).positions[st.id].x).toBeCloseTo(58);
        expect(frameAt(scenario, 1.5).positions[st.id].x).toBeCloseTo(78);
        expect(frameAt(scenario, 2).positions[st.id]).toEqual({ x: 88, y: 50 });
        expect(frameAt(scenario, 99).stepIndex).toBe(2);
        // The ball is interpolated too.
        expect(frameAt(scenario, 1.5).ball.x).toBeCloseTo(70);
    });
});

describe('timeline playback', () => {
    it('plays through every step and stops at the end', () => {
        const { scenario, st } = scenarioWithRun();
        const clock = fakeClock();
        const frames = [];
        const tl = new Timeline({ getScenario: () => scenario, onFrame: (f) => frames.push(f), ...clock });

        tl.play();
        expect(tl.playing).toBe(true);
        clock.tick(500);
        expect(tl.position).toBeCloseTo(0.5);
        expect(frames.at(-1).positions[st.id].x).toBeCloseTo(58);
        clock.tick(1000);
        expect(tl.position).toBeCloseTo(1.5);
        clock.tick(5000);
        expect(tl.position).toBe(2);
        expect(tl.playing).toBe(false);
        expect(frames.at(-1).positions[st.id]).toEqual({ x: 88, y: 50 });
    });

    it('respects playback speed', () => {
        const { scenario } = scenarioWithRun();
        const clock = fakeClock();
        const tl = new Timeline({ getScenario: () => scenario, ...clock });
        tl.setSpeed(2);
        tl.play();
        clock.tick(500);
        expect(tl.position).toBeCloseTo(1);
        expect(tl.totalDuration()).toBe(1000);
    });

    it('pauses, steps forward/back and restarts', () => {
        const { scenario } = scenarioWithRun();
        const clock = fakeClock();
        const tl = new Timeline({ getScenario: () => scenario, ...clock });
        tl.play();
        clock.tick(700);
        tl.pause();
        clock.tick(700);
        expect(tl.position).toBeCloseTo(0.7);

        tl.previous();
        expect(tl.position).toBe(0);
        tl.next();
        tl.next();
        expect(tl.position).toBe(2);
        tl.next();
        expect(tl.position).toBe(2);
        tl.previous();
        expect(tl.position).toBe(1);

        tl.restart();
        expect(tl.position).toBe(0);
        expect(tl.playing).toBe(true);
    });

    it('replays from the start when play is pressed at the end', () => {
        const { scenario } = scenarioWithRun();
        const clock = fakeClock();
        const tl = new Timeline({ getScenario: () => scenario, ...clock });
        tl.seek(2);
        tl.play();
        expect(tl.position).toBe(0);
        expect(tl.playing).toBe(true);
    });

    it('does not play a single-step scenario', () => {
        const scenario = makeDoc().scenarios[0];
        const tl = new Timeline({ getScenario: () => scenario, ...fakeClock() });
        tl.play();
        expect(tl.playing).toBe(false);
    });
});
