import { quadPoint, quadTangent } from '../engine/geometry.js';
import { fmt, paperInk, svg } from './svg.js';

/**
 * SVG rendering for tactical drawings. Arrowheads are real polygons (not <marker>s)
 * so exported PNG/SVG files look identical in every viewer.
 *
 * Visual language:
 *   pass      solid line + arrow           run      dashed line + arrow
 *   ball      wavy line + arrow (carry)    defline  thick line with end bars
 *   pressline dashed line with press arrows
 *   freehand  smoothed stroke              rect / ellipse / polygon  zones
 */

const STROKE_SCALE = 0.15;
const SELECT_COLOR = '#f6dc72';

export function strokeWidth(drawing) {
    return drawing.width * STROKE_SCALE;
}

function dashArray(drawing) {
    const w = drawing.width;
    return `${fmt(1.1 + w * 0.25)} ${fmt(0.75 + w * 0.12)}`;
}

function toViewPoints(drawing, proj) {
    return {
        pts: drawing.points.map(proj.toView),
        curve: drawing.curve ? proj.toView(drawing.curve) : null,
    };
}

/** Path data for straight or curved two-point lines. */
function linePath(p0, p1, c) {
    return c
        ? `M ${fmt(p0.x)} ${fmt(p0.y)} Q ${fmt(c.x)} ${fmt(c.y)} ${fmt(p1.x)} ${fmt(p1.y)}`
        : `M ${fmt(p0.x)} ${fmt(p0.y)} L ${fmt(p1.x)} ${fmt(p1.y)}`;
}

function arrowHead(tip, dir, size, color) {
    const len = Math.hypot(dir.x, dir.y) || 1;
    const ux = dir.x / len;
    const uy = dir.y / len;
    const back = { x: tip.x - ux * size, y: tip.y - uy * size };
    const half = size * 0.55;
    const a = { x: back.x - uy * half, y: back.y + ux * half };
    const b = { x: back.x + uy * half, y: back.y - ux * half };
    return svg('polygon', {
        points: `${fmt(tip.x)},${fmt(tip.y)} ${fmt(a.x)},${fmt(a.y)} ${fmt(b.x)},${fmt(b.y)}`,
        fill: color,
        stroke: color,
        'stroke-width': 0.08,
        'stroke-linejoin': 'round',
    });
}

/** Sample a straight or quadratic segment into points. */
function samplePath(p0, p1, c, count) {
    const ctrl = c ?? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    const out = [];
    for (let i = 0; i <= count; i++) out.push(quadPoint(p0, ctrl, p1, i / count));
    return out;
}

function pathLength(points) {
    let len = 0;
    for (let i = 1; i < points.length; i++) len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    return len;
}

/** Wavy line used for ball carries / dribbles. Amplitude tapers off near the arrow. */
function wavyPath(p0, p1, c, width) {
    const rough = samplePath(p0, p1, c, 24);
    const length = pathLength(rough);
    const samples = samplePath(p0, p1, c, Math.max(24, Math.ceil(length / 0.18)));
    const amplitude = 0.38 + width * 0.05;
    const wavelength = 1.9;
    let travelled = 0;
    let d = '';
    for (let i = 0; i < samples.length; i++) {
        const p = samples[i];
        if (i > 0) travelled += Math.hypot(p.x - samples[i - 1].x, p.y - samples[i - 1].y);
        const prev = samples[Math.max(0, i - 1)];
        const next = samples[Math.min(samples.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const tl = Math.hypot(tx, ty) || 1;
        const taper = Math.min(1, (length - travelled) / 2.2, travelled / 0.8);
        const off = Math.sin((travelled / wavelength) * Math.PI * 2) * amplitude * Math.max(0, taper);
        const x = p.x + (-ty / tl) * off;
        const y = p.y + (tx / tl) * off;
        d += `${i === 0 ? 'M' : 'L'} ${fmt(x)} ${fmt(y)} `;
    }
    return d.trim();
}

/** Smooth path through freehand points (quadratic curves through midpoints). */
function smoothPath(points) {
    if (points.length < 3) return `M ${points.map((p) => `${fmt(p.x)} ${fmt(p.y)}`).join(' L ')}`;
    let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
    for (let i = 1; i < points.length - 1; i++) {
        const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
        d += ` Q ${fmt(points[i].x)} ${fmt(points[i].y)} ${fmt(mid.x)} ${fmt(mid.y)}`;
    }
    const last = points[points.length - 1];
    return `${d} L ${fmt(last.x)} ${fmt(last.y)}`;
}

function endTangent(p0, p1, c) {
    return c ? quadTangent(p0, c, p1, 1) : { x: p1.x - p0.x, y: p1.y - p0.y };
}

function shapeBox(pts) {
    const [a, b] = pts;
    return {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(b.x - a.x),
        height: Math.abs(b.y - a.y),
    };
}

function labelText(text, at, color) {
    return svg('text', {
        x: fmt(at.x),
        y: fmt(at.y),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': 1.7,
        'font-weight': 700,
        fill: color,
        stroke: 'rgba(251,248,241,0.92)',
        'stroke-width': 0.45,
        'paint-order': 'stroke',
        'letter-spacing': 0.05,
        text,
    });
}

/**
 * @param drawing  stored drawing (normalized coords)
 * @param proj     projection from createProjection()
 * @param options  { selected, interactive }
 */
export function renderDrawing(drawing, proj, { selected = false, interactive = false } = {}) {
    const g = svg('g', { class: `tb-drawing tb-drawing-${drawing.type}`, 'data-kind': 'drawing', 'data-id': drawing.id });
    const { pts, curve } = toViewPoints(drawing, proj);
    const color = paperInk(drawing.color);
    const sw = strokeWidth(drawing);
    const dash = drawing.dashed ? dashArray(drawing) : null;
    let hitPath = null;

    const line = (d, extra = {}) =>
        svg('path', {
            d,
            fill: 'none',
            stroke: color,
            'stroke-width': fmt(sw),
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            ...extra,
        });

    switch (drawing.type) {
        case 'pass':
        case 'run':
        case 'ball': {
            const p0 = pts[0];
            const p1 = pts[pts.length - 1];
            const head = 1.05 + drawing.width * 0.28;
            const d = drawing.type === 'ball' ? wavyPath(p0, p1, curve, drawing.width) : linePath(p0, p1, curve);
            hitPath = linePath(p0, p1, curve);
            if (selected) g.appendChild(line(hitPath, { stroke: SELECT_COLOR, 'stroke-width': fmt(sw + 0.7), opacity: 0.8 }));
            g.appendChild(line(d, { 'stroke-dasharray': dash, 'stroke-linecap': dash ? 'butt' : 'round' }));
            g.appendChild(arrowHead(p1, endTangent(p0, p1, curve), head, color));
            break;
        }
        case 'defline':
        case 'pressline': {
            const p0 = pts[0];
            const p1 = pts[pts.length - 1];
            hitPath = linePath(p0, p1, curve);
            if (selected) g.appendChild(line(hitPath, { stroke: SELECT_COLOR, 'stroke-width': fmt(sw + 0.7), opacity: 0.8 }));
            g.appendChild(line(hitPath, { 'stroke-dasharray': dash, 'stroke-linecap': dash ? 'butt' : 'round' }));
            const ctrl = curve ?? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
            if (drawing.type === 'defline') {
                for (const t of [0, 1]) {
                    const p = quadPoint(p0, ctrl, p1, t);
                    const tan = quadTangent(p0, ctrl, p1, t);
                    const tl = Math.hypot(tan.x, tan.y) || 1;
                    const n = { x: (-tan.y / tl) * 1.1, y: (tan.x / tl) * 1.1 };
                    g.appendChild(
                        line(`M ${fmt(p.x - n.x)} ${fmt(p.y - n.y)} L ${fmt(p.x + n.x)} ${fmt(p.y + n.y)}`),
                    );
                }
            } else {
                // Press arrows: short arrows perpendicular to the line, on its left side.
                for (const t of [0.2, 0.5, 0.8]) {
                    const p = quadPoint(p0, ctrl, p1, t);
                    const tan = quadTangent(p0, ctrl, p1, t);
                    const tl = Math.hypot(tan.x, tan.y) || 1;
                    const n = { x: tan.y / tl, y: -tan.x / tl };
                    const tip = { x: p.x + n.x * 2.2, y: p.y + n.y * 2.2 };
                    g.appendChild(line(`M ${fmt(p.x)} ${fmt(p.y)} L ${fmt(tip.x)} ${fmt(tip.y)}`, { 'stroke-width': fmt(sw * 0.8) }));
                    g.appendChild(arrowHead(tip, n, 0.9 + drawing.width * 0.15, color));
                }
            }
            break;
        }
        case 'freehand': {
            hitPath = smoothPath(pts);
            if (selected) g.appendChild(line(hitPath, { stroke: SELECT_COLOR, 'stroke-width': fmt(sw + 0.7), opacity: 0.8 }));
            g.appendChild(line(hitPath, { 'stroke-dasharray': dash, 'stroke-linecap': dash ? 'butt' : 'round' }));
            break;
        }
        case 'rect':
        case 'ellipse':
        case 'polygon': {
            const common = {
                fill: color,
                'fill-opacity': drawing.fill,
                stroke: color,
                'stroke-width': fmt(sw),
                'stroke-dasharray': dash,
                'stroke-linejoin': 'round',
            };
            let shape;
            let center;
            if (drawing.type === 'rect') {
                const box = shapeBox(pts);
                shape = svg('rect', { ...mapFmt(box), rx: 0.4, ...common });
                center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
            } else if (drawing.type === 'ellipse') {
                const [c, edge] = pts;
                shape = svg('ellipse', {
                    cx: fmt(c.x),
                    cy: fmt(c.y),
                    rx: fmt(Math.abs(edge.x - c.x)),
                    ry: fmt(Math.abs(edge.y - c.y)),
                    ...common,
                });
                center = c;
            } else {
                shape = svg('polygon', { points: pts.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(' '), ...common });
                center = {
                    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
                    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
                };
            }
            if (selected) {
                const glow = shape.cloneNode();
                glow.setAttribute('fill', 'none');
                glow.setAttribute('stroke', SELECT_COLOR);
                glow.setAttribute('stroke-width', fmt(sw + 0.7));
                glow.setAttribute('opacity', '0.8');
                glow.removeAttribute('stroke-dasharray');
                g.appendChild(glow);
            }
            if (interactive) shape.setAttribute('pointer-events', drawing.fill > 0 ? 'all' : 'visibleStroke');
            g.appendChild(shape);
            if (interactive && drawing.fill === 0) {
                const hit = shape.cloneNode();
                hit.setAttribute('fill', 'none');
                hit.setAttribute('stroke', 'transparent');
                hit.setAttribute('stroke-width', '2');
                hit.setAttribute('pointer-events', 'stroke');
                g.appendChild(hit);
            }
            if (drawing.label) g.appendChild(labelText(drawing.label, center, '#1f2a44'));
            break;
        }
    }

    if (interactive && hitPath) {
        g.appendChild(
            svg('path', {
                d: hitPath,
                fill: 'none',
                stroke: 'transparent',
                'stroke-width': Math.max(2.2, sw + 1.2),
                'pointer-events': 'stroke',
                class: 'tb-hit',
            }),
        );
    }

    return g;
}

function mapFmt(obj) {
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fmt(v)]));
}

/** Editable handles for a selected drawing, in view coordinates. */
export function drawingHandles(drawing, proj) {
    const { pts, curve } = toViewPoints(drawing, proj);
    const handles = [];
    if (['pass', 'run', 'ball', 'defline', 'pressline'].includes(drawing.type)) {
        const p0 = pts[0];
        const p1 = pts[pts.length - 1];
        handles.push({ index: 0, at: p0 }, { index: pts.length - 1, at: p1 });
        const mid = curve ? quadPoint(p0, curve, p1, 0.5) : { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
        handles.push({ index: 'curve', at: mid });
    } else if (drawing.type === 'rect' || drawing.type === 'ellipse' || drawing.type === 'polygon') {
        pts.forEach((p, index) => handles.push({ index, at: p }));
    }
    return handles;
}
