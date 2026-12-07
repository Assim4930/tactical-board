import { PITCH } from '../engine/geometry.js';
import { svg } from './svg.js';

const L = PITCH.length;
const W = PITCH.width;
const LINE = 0.24;
const LINE_COLOR = '#5f6573';
export const PAPER = '#fbf8f1';

/**
 * Regulation pitch markings (105 x 68 m), drawn horizontally in metres, sketched in
 * graphite on paper: the lines run through a slight displacement filter so they look hand drawn.
 * The caller applies the orientation transform.
 */
export function renderPitch({ grid = false, transform = '' } = {}) {
    const g = svg('g', { class: 'tb-pitch', transform: transform || null });

    // A sheet of paper; the surround extends past the lines.
    g.appendChild(svg('rect', { x: -6, y: -6, width: L + 12, height: W + 12, fill: PAPER }));
    g.appendChild(roughFilter());

    const lines = svg('g', {
        fill: 'none',
        stroke: LINE_COLOR,
        'stroke-width': LINE,
        'stroke-linecap': 'round',
        filter: 'url(#tb-rough)',
    });

    lines.appendChild(svg('rect', { x: 0, y: 0, width: L, height: W }));
    lines.appendChild(svg('line', { x1: L / 2, y1: 0, x2: L / 2, y2: W }));
    lines.appendChild(svg('circle', { cx: L / 2, cy: W / 2, r: 9.15 }));

    const boxDepth = 16.5;
    const boxWidth = 40.32;
    const goalAreaDepth = 5.5;
    const goalAreaWidth = 18.32;
    const spot = 11;
    const arcDy = Math.sqrt(9.15 ** 2 - (boxDepth - spot) ** 2);

    for (const side of [0, 1]) {
        // x for the goal line on this side, and direction pointing into the pitch.
        const gx = side === 0 ? 0 : L;
        const dir = side === 0 ? 1 : -1;
        const bx = side === 0 ? 0 : L - boxDepth;
        const gax = side === 0 ? 0 : L - goalAreaDepth;

        lines.appendChild(svg('rect', { x: bx, y: (W - boxWidth) / 2, width: boxDepth, height: boxWidth }));
        lines.appendChild(svg('rect', { x: gax, y: (W - goalAreaWidth) / 2, width: goalAreaDepth, height: goalAreaWidth }));

        const arcX = gx + dir * boxDepth;
        lines.appendChild(
            svg('path', {
                d: `M ${arcX} ${W / 2 - arcDy} A 9.15 9.15 0 0 ${side === 0 ? 1 : 0} ${arcX} ${W / 2 + arcDy}`,
            }),
        );

        // Goal: 7.32 m wide, drawn 2 m behind the line with a light net fill.
        lines.appendChild(
            svg('rect', {
                x: side === 0 ? -2 : L,
                y: W / 2 - 3.66,
                width: 2,
                height: 7.32,
                fill: 'rgba(31,42,68,0.06)',
            }),
        );

        // Corner arcs.
        for (const cy of [0, W]) {
            const sweep = (side === 0) === (cy === 0) ? 0 : 1;
            const startY = cy === 0 ? 1 : W - 1;
            lines.appendChild(
                svg('path', { d: `M ${gx} ${startY} A 1 1 0 0 ${sweep} ${gx + dir} ${cy}` }),
            );
        }
    }
    g.appendChild(lines);

    const spots = svg('g', { fill: LINE_COLOR });
    spots.appendChild(svg('circle', { cx: L / 2, cy: W / 2, r: 0.32 }));
    spots.appendChild(svg('circle', { cx: spot, cy: W / 2, r: 0.28 }));
    spots.appendChild(svg('circle', { cx: L - spot, cy: W / 2, r: 0.28 }));
    g.appendChild(spots);

    if (grid) g.appendChild(renderGrid());

    return g;
}

/** Positional-play grid: five vertical lanes and six horizontal zones. */
function renderGrid() {
    const g = svg('g', {
        class: 'tb-grid',
        stroke: 'rgba(95,101,115,0.45)',
        'stroke-width': 0.14,
        'stroke-dasharray': '0.8 0.8',
        fill: 'none',
    });
    for (const y of [13.84, 24.84, 43.16, 54.16]) g.appendChild(svg('line', { x1: 0, y1: y, x2: L, y2: y }));
    for (const x of [16.5, 35, 70, L - 16.5]) g.appendChild(svg('line', { x1: x, y1: 0, x2: x, y2: W }));
    return g;
}

/** Turbulence-driven displacement that gives straight lines a pencil wobble. */
function roughFilter() {
    const filter = svg('filter', { id: 'tb-rough', x: '-2%', y: '-2%', width: '104%', height: '104%' });
    filter.appendChild(svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.32, numOctaves: 2, seed: 7 }));
    filter.appendChild(svg('feDisplacementMap', { in: 'SourceGraphic', scale: 0.32 }));
    return svg('defs', {}, [filter]);
}
