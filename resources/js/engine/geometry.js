/**
 * Geometry primitives shared by the engine. Pure functions, no DOM.
 *
 * Board coordinates are normalized: x 0-100 along the pitch length (home goal at 0),
 * y 0-100 across the width (top touchline at 0). Real pitch size is 105 x 68 metres.
 */

export const PITCH = Object.freeze({ length: 105, width: 68 });

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const round2 = (value) => Math.round(value * 100) / 100;

/** Clamp a point to the pitch and round it to the precision we persist. */
export const clampPoint = ({ x, y }) => ({
    x: round2(clamp(x, 0, 100)),
    y: round2(clamp(y, 0, 100)),
});

export const lerp = (a, b, t) => a + (b - a) * t;

export const lerpPoint = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Distance in metres between two normalized points. */
export const metresBetween = (a, b) =>
    Math.hypot(((b.x - a.x) / 100) * PITCH.length, ((b.y - a.y) / 100) * PITCH.width);

export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** Point on a quadratic bezier at parameter t. */
export const quadPoint = (p0, c, p1, t) => {
    const u = 1 - t;
    return {
        x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
        y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
    };
};

/** Tangent (derivative) of a quadratic bezier at parameter t. */
export const quadTangent = (p0, c, p1, t) => ({
    x: 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x),
    y: 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y),
});

/** The control point that makes a quadratic bezier pass through `mid` at t = 0.5. */
export const controlFromMidpoint = (p0, p1, mid) => ({
    x: 2 * mid.x - (p0.x + p1.x) / 2,
    y: 2 * mid.y - (p0.y + p1.y) / 2,
});

export const midpointOfCurve = (p0, c, p1) => quadPoint(p0, c, p1, 0.5);

/** Douglas-Peucker style simplification used for freehand strokes. */
export function simplify(points, tolerance = 0.35) {
    if (points.length <= 2) return points.slice();

    const sqTol = tolerance * tolerance;
    const segDistSq = (p, a, b) => {
        let x = a.x;
        let y = a.y;
        let dx = b.x - x;
        let dy = b.y - y;
        if (dx !== 0 || dy !== 0) {
            const t = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy);
            if (t > 1) {
                x = b.x;
                y = b.y;
            } else if (t > 0) {
                x += dx * t;
                y += dy * t;
            }
        }
        dx = p.x - x;
        dy = p.y - y;
        return dx * dx + dy * dy;
    };

    const keep = new Array(points.length).fill(false);
    keep[0] = keep[points.length - 1] = true;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
        const [first, last] = stack.pop();
        let maxDist = 0;
        let index = -1;
        for (let i = first + 1; i < last; i++) {
            const d = segDistSq(points[i], points[first], points[last]);
            if (d > maxDist) {
                maxDist = d;
                index = i;
            }
        }
        if (maxDist > sqTol) {
            keep[index] = true;
            stack.push([first, index], [index, last]);
        }
    }
    return points.filter((_, i) => keep[i]);
}
