import { createProjection } from '../engine/projection.js';
import { drawingHandles, renderDrawing } from './drawings.js';
import { PAPER, renderPitch } from './pitch.js';
import { contrastText, fmt, svg } from './svg.js';

export const PLAYER_RADIUS = 1.6;
export const FONT_STACK = "'Instrument Sans', 'Segoe UI', ui-sans-serif, system-ui, sans-serif";
const INK = '#1f2a44';
const MARKER = '#f6dc72';

/**
 * Renders a frame of the board into an <svg>. Stateless apart from caching the pitch
 * layer; call render() with everything that should be visible.
 *
 * frame = {
 *   pitch, scenario, positions, ball, drawings,
 *   selection?, ghosts?, preview?, interactive?
 * }
 */
export class BoardRenderer {
    constructor(svgEl, { interactive = false } = {}) {
        this.svg = svgEl;
        this.interactive = interactive;
        this.pitchKey = null;
        this.projection = createProjection();

        svgEl.setAttribute('font-family', FONT_STACK);
        svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svgEl.innerHTML = '';
        this.layers = {};
        for (const name of ['pitch', 'zones', 'drawings', 'ghosts', 'players', 'ball', 'handles', 'preview']) {
            this.layers[name] = svg('g', { class: `tb-layer-${name}` });
            svgEl.appendChild(this.layers[name]);
        }
        this.layers.handles.setAttribute('class', 'tb-layer-handles');
    }

    setPitch(pitch) {
        const key = `${pitch.view}|${pitch.orientation}|${pitch.grid}`;
        if (key === this.pitchKey) return;
        this.pitchKey = key;
        this.projection = createProjection(pitch);
        const [x, y, w, h] = this.projection.viewBox;
        this.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
        this.layers.pitch.replaceChildren(renderPitch({ grid: pitch.grid, transform: this.projection.pitchTransform }));
    }

    render(frame) {
        const { pitch, scenario, positions, ball, drawings = [], selection = null, ghosts = null, preview = null } = frame;
        this.setPitch(pitch);
        const proj = this.projection;
        const interactive = this.interactive;

        // Drawings: zones under lines so arrows stay readable.
        const zones = [];
        const lines = [];
        for (const d of drawings) {
            const selected = selection?.kind === 'drawing' && selection.id === d.id;
            const el = renderDrawing(d, proj, { selected, interactive });
            (['rect', 'ellipse', 'polygon'].includes(d.type) ? zones : lines).push(el);
        }
        this.layers.zones.replaceChildren(...zones);
        this.layers.drawings.replaceChildren(...lines);

        this.layers.ghosts.replaceChildren(...(ghosts ? this.renderGhosts(scenario, positions, ghosts) : []));

        const players = scenario.players
            .filter((p) => positions[p.id])
            .map((p) => this.renderPlayer(p, proj.toView(positions[p.id]), pitch, selection));
        // Draw the selected player last so it sits on top.
        players.sort((a, b) => (a.dataset.selected === 'true') - (b.dataset.selected === 'true'));
        this.layers.players.replaceChildren(...players);

        this.layers.ball.replaceChildren(
            ...(scenario.showBall && ball ? [this.renderBall(proj.toView(ball), selection?.kind === 'ball')] : []),
        );

        const handles = [];
        if (interactive && selection?.kind === 'drawing') {
            const d = drawings.find((x) => x.id === selection.id);
            if (d) {
                for (const h of drawingHandles(d, proj)) {
                    handles.push(
                        svg('circle', {
                            cx: fmt(h.at.x),
                            cy: fmt(h.at.y),
                            r: h.index === 'curve' ? 0.7 : 0.85,
                            class: 'tb-handle',
                            fill: h.index === 'curve' ? MARKER : PAPER,
                            stroke: INK,
                            'stroke-width': 0.25,
                            'data-kind': 'handle',
                            'data-id': d.id,
                            'data-index': h.index,
                        }),
                    );
                }
            }
        }
        this.layers.handles.replaceChildren(...handles);

        this.layers.preview.replaceChildren(...(preview ? this.renderPreview(preview, proj) : []));
    }

    renderPlayer(player, at, pitch, selection) {
        const selected = selection?.kind === 'player' && selection.id === player.id;
        const g = svg('g', {
            class: 'tb-player',
            transform: `translate(${fmt(at.x)} ${fmt(at.y)})`,
            'data-kind': 'player',
            'data-id': player.id,
            'data-selected': selected ? 'true' : 'false',
        });
        // Selection is a yellow highlighter blot behind the marker.
        if (selected) g.appendChild(svg('circle', { r: PLAYER_RADIUS + 1.05, fill: MARKER, opacity: 0.8 }));

        // Your team is a solid ink dot; opponents are drawn as open rings in their colour.
        const ring = player.team === 'away';
        g.appendChild(svg('circle', { cx: 0.1, cy: 0.22, r: PLAYER_RADIUS, fill: 'rgba(60,45,20,0.16)' }));
        g.appendChild(
            ring
                ? svg('circle', { r: PLAYER_RADIUS - 0.17, fill: PAPER, stroke: player.color, 'stroke-width': 0.34 })
                : svg('circle', { r: PLAYER_RADIUS, fill: player.color, stroke: PAPER, 'stroke-width': 0.2 }),
        );

        if (pitch.showNumbers && player.number !== null && player.number !== undefined) {
            g.appendChild(
                svg('text', {
                    y: 0.05,
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    'font-size': 1.5,
                    'font-weight': 700,
                    fill: ring ? player.color : contrastText(player.color),
                    text: player.number,
                }),
            );
        }
        if (pitch.showNames && player.name) {
            g.appendChild(
                svg('text', {
                    y: PLAYER_RADIUS + 1.45,
                    'text-anchor': 'middle',
                    'font-size': 1.25,
                    'font-weight': 600,
                    fill: INK,
                    stroke: 'rgba(251,248,241,0.92)',
                    'stroke-width': 0.5,
                    'paint-order': 'stroke',
                    'stroke-linejoin': 'round',
                    text: player.name,
                }),
            );
        }
        return g;
    }

    renderBall(at, selected) {
        const g = svg('g', { class: 'tb-ball', transform: `translate(${fmt(at.x)} ${fmt(at.y)})`, 'data-kind': 'ball' });
        if (selected) g.appendChild(svg('circle', { r: 1.45, fill: MARKER, opacity: 0.8 }));
        g.appendChild(svg('circle', { cx: 0.08, cy: 0.16, r: 0.75, fill: 'rgba(60,45,20,0.2)' }));
        g.appendChild(svg('circle', { r: 0.75, fill: '#ffffff', stroke: INK, 'stroke-width': 0.16 }));
        g.appendChild(svg('circle', { r: 0.27, fill: INK }));
        // Generous invisible hit area so the small ball is easy to grab.
        if (this.interactive) g.appendChild(svg('circle', { r: 1.6, fill: 'transparent' }));
        return g;
    }

    /** Faded markers at the previous step's positions with a trail to the current one. */
    renderGhosts(scenario, positions, ghosts) {
        const out = [];
        const proj = this.projection;
        for (const player of scenario.players) {
            const from = ghosts[player.id];
            const to = positions[player.id];
            if (!from || !to || (Math.abs(from.x - to.x) < 0.3 && Math.abs(from.y - to.y) < 0.3)) continue;
            const a = proj.toView(from);
            const b = proj.toView(to);
            out.push(
                svg('line', {
                    x1: fmt(a.x),
                    y1: fmt(a.y),
                    x2: fmt(b.x),
                    y2: fmt(b.y),
                    stroke: 'rgba(31,42,68,0.45)',
                    'stroke-width': 0.16,
                    'stroke-dasharray': '0.35 0.45',
                }),
                svg('circle', {
                    cx: fmt(a.x),
                    cy: fmt(a.y),
                    r: PLAYER_RADIUS,
                    fill: player.color,
                    'fill-opacity': 0.22,
                    stroke: 'rgba(31,42,68,0.45)',
                    'stroke-width': 0.14,
                    'stroke-dasharray': '0.4 0.3',
                }),
            );
        }
        return out;
    }

    renderPreview(preview, proj) {
        if (preview.kind === 'drawing') return [renderDrawing(preview.drawing, proj, {})];
        if (preview.kind === 'polygon') {
            const pts = preview.points.map(proj.toView);
            const cursor = preview.cursor ? proj.toView(preview.cursor) : null;
            const all = cursor ? [...pts, cursor] : pts;
            const out = [
                svg('polyline', {
                    points: all.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(' '),
                    fill: preview.color,
                    'fill-opacity': 0.15,
                    stroke: preview.color,
                    'stroke-width': 0.22,
                    'stroke-dasharray': '0.6 0.4',
                }),
            ];
            pts.forEach((p, i) =>
                out.push(
                    svg('circle', {
                        cx: fmt(p.x),
                        cy: fmt(p.y),
                        r: i === 0 ? 0.9 : 0.5,
                        fill: i === 0 ? MARKER : PAPER,
                        stroke: INK,
                        'stroke-width': 0.12,
                    }),
                ),
            );
            return out;
        }
        return [];
    }
}

/** Build the frame object for a scenario at a given step (no interpolation). */
export function staticFrame(doc, scenario, stepIndex = 0) {
    const step = scenario.steps[stepIndex] ?? scenario.steps[0];
    return {
        pitch: doc.pitch,
        scenario,
        positions: step.positions,
        ball: step.ball,
        drawings: [...scenario.drawings, ...step.drawings],
    };
}
