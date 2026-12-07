import { describe, expect, it } from 'vitest';
import { clampPoint, controlFromMidpoint, quadPoint, simplify } from '../../resources/js/engine/geometry.js';
import { createProjection } from '../../resources/js/engine/projection.js';

describe('projection', () => {
    const cases = [
        ['full', 'horizontal'],
        ['full', 'vertical'],
        ['half', 'horizontal'],
        ['half', 'vertical'],
    ];

    it.each(cases)('round-trips normalized coordinates (%s / %s)', (view, orientation) => {
        const proj = createProjection({ view, orientation });
        for (const p of [{ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 37.5, y: 12.25 }, { x: 88, y: 64 }]) {
            const back = proj.fromView(proj.toView(p));
            expect(back.x).toBeCloseTo(p.x, 6);
            expect(back.y).toBeCloseTo(p.y, 6);
        }
    });

    it('maps the horizontal pitch to metres', () => {
        const proj = createProjection({ orientation: 'horizontal' });
        expect(proj.toView({ x: 50, y: 50 })).toEqual({ x: 52.5, y: 34 });
        expect(proj.toView({ x: 100, y: 0 })).toEqual({ x: 105, y: 0 });
    });

    it('puts the home goal at the bottom in vertical orientation', () => {
        const proj = createProjection({ orientation: 'vertical' });
        expect(proj.toView({ x: 0, y: 50 })).toEqual({ x: 34, y: 105 });
        expect(proj.toView({ x: 100, y: 50 })).toEqual({ x: 34, y: 0 });
    });

    it('half view crops the view box to the attacking half only', () => {
        const full = createProjection({ view: 'full' });
        const half = createProjection({ view: 'half' });
        expect(half.viewBox[2]).toBeLessThan(full.viewBox[2]);
        expect(half.viewBox[0]).toBe(52.5 - 4); // halfway line (metres) minus padding
        // ...but the coordinate mapping is identical, so saved positions are unaffected.
        expect(half.toView({ x: 70, y: 20 })).toEqual(full.toView({ x: 70, y: 20 }));
    });

    it('toBoard clamps to the pitch and rounds to two decimals', () => {
        const proj = createProjection();
        expect(proj.toBoard({ x: -10, y: 200 })).toEqual({ x: 0, y: 100 });
        expect(proj.toBoard({ x: 52.5, y: 34 })).toEqual({ x: 50, y: 50 });
        expect(clampPoint({ x: 12.3456, y: 5.4321 })).toEqual({ x: 12.35, y: 5.43 });
    });
});

describe('geometry', () => {
    it('builds a curve control point that passes through the dragged midpoint', () => {
        const p0 = { x: 10, y: 10 };
        const p1 = { x: 30, y: 10 };
        const mid = { x: 20, y: 20 };
        const c = controlFromMidpoint(p0, p1, mid);
        const at = quadPoint(p0, c, p1, 0.5);
        expect(at.x).toBeCloseTo(20);
        expect(at.y).toBeCloseTo(20);
    });

    it('simplifies a straight freehand stroke to its end points', () => {
        const pts = Array.from({ length: 20 }, (_, i) => ({ x: i, y: i }));
        expect(simplify(pts)).toEqual([pts[0], pts[19]]);
    });
});
