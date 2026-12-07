import { easeInOutCubic, lerpPoint } from './geometry.js';

/**
 * Interpolation between recorded steps. Nothing here is random: every frame is
 * derived from the positions saved in two consecutive steps.
 */

export function interpolatePositions(from, to, t, ease = easeInOutCubic) {
    const k = ease(Math.min(1, Math.max(0, t)));
    const out = {};
    for (const id of Object.keys(to)) {
        const a = from[id] ?? to[id];
        out[id] = lerpPoint(a, to[id], k);
    }
    return out;
}

export function interpolateBall(from, to, t, ease = easeInOutCubic) {
    if (!from && !to) return null;
    if (!from) return t >= 1 ? to : null;
    if (!to) return t >= 1 ? null : from;
    return lerpPoint(from, to, ease(Math.min(1, Math.max(0, t))));
}

/**
 * Frame at a fractional timeline position. `position` 2.25 means a quarter of the
 * way from step 2 to step 3. The drawings of the step being left stay visible
 * during the transition: they describe the movement being animated.
 */
export function frameAt(scenario, position) {
    const last = scenario.steps.length - 1;
    const clamped = Math.min(last, Math.max(0, position));
    const index = Math.floor(clamped);
    const t = clamped - index;
    const from = scenario.steps[index];

    if (index >= last || t === 0) {
        return { stepIndex: index, t: 0, positions: { ...from.positions }, ball: from.ball, drawingsStep: index };
    }

    const to = scenario.steps[index + 1];
    return {
        stepIndex: index,
        t,
        positions: interpolatePositions(from.positions, to.positions, t),
        ball: interpolateBall(from.ball, to.ball, t),
        drawingsStep: index,
    };
}
