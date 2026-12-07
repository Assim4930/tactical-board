import { visibleDrawings } from '../engine/model.js';
import { BoardRenderer } from '../render/board-renderer.js';
import { svg } from '../render/svg.js';

/**
 * Export helpers. Every export renders a clean, non-interactive copy of the board
 * (no selection, handles or ghosts) instead of cloning the live editor SVG.
 */

const PX_PER_METRE = 24;

export function slugify(text) {
    return (
        String(text ?? '')
            .normalize('NFKD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60) || 'board'
    );
}

/** Render one step of a scenario into a standalone <svg> element. */
export function renderStepSvg(doc, scenario, stepIndex, { width = null } = {}) {
    // XMLSerializer adds the SVG namespace declaration itself.
    const el = svg('svg');
    const renderer = new BoardRenderer(el);
    const step = scenario.steps[stepIndex];
    renderer.render({
        pitch: doc.pitch,
        scenario,
        positions: step.positions,
        ball: step.ball,
        drawings: visibleDrawings(scenario, stepIndex),
    });
    const [, , w, h] = renderer.projection.viewBox;
    if (width) {
        el.setAttribute('width', String(Math.round(width)));
        el.setAttribute('height', String(Math.round((width * h) / w)));
    }
    return { el, viewBox: renderer.projection.viewBox };
}

export function svgMarkup(doc, scenario, stepIndex) {
    const { el, viewBox } = renderStepSvg(doc, scenario, stepIndex);
    el.setAttribute('width', String(Math.round(viewBox[2] * PX_PER_METRE)));
    el.setAttribute('height', String(Math.round(viewBox[3] * PX_PER_METRE)));
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(el)}`;
}

export function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSvg(doc, scenario, stepIndex, filename) {
    download(new Blob([svgMarkup(doc, scenario, stepIndex)], { type: 'image/svg+xml' }), `${filename}.svg`);
}

export async function exportPng(doc, scenario, stepIndex, filename, scale = 2, credit = '') {
    const { el, viewBox } = renderStepSvg(doc, scenario, stepIndex);
    const width = Math.round(viewBox[2] * PX_PER_METRE * scale);
    const height = Math.round(viewBox[3] * PX_PER_METRE * scale);
    el.setAttribute('width', String(width));
    el.setAttribute('height', String(height));

    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' }));
    try {
        const image = new Image();
        image.decoding = 'async';
        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error('The board image could not be rendered.'));
            image.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fbf8f1';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        if (credit) drawCredit(ctx, credit, width, height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('The PNG could not be created.');
        download(blob, `${filename}.png`);
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** The author's credit in the bottom-right corner, on a small paper label. */
function drawCredit(ctx, credit, width, height) {
    const size = Math.max(12, Math.round(width * 0.011));
    ctx.font = `600 ${size}px 'Instrument Sans', 'Segoe UI', sans-serif`;
    const text = String(credit).slice(0, 40);
    const padX = size * 0.7;
    const boxW = ctx.measureText(text).width + padX * 2;
    const boxH = size * 1.9;
    const x = width - boxW - size;
    const y = height - boxH - size * 0.45;
    ctx.fillStyle = 'rgba(251, 248, 241, 0.92)';
    ctx.strokeStyle = 'rgba(31, 42, 68, 0.35)';
    ctx.lineWidth = Math.max(1, size * 0.08);
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, boxH / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f2a44';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + padX, y + boxH / 2 + 1);
}

/**
 * Print every step of a scenario on one sheet (the browser's "Save as PDF" turns it
 * into a PDF). The sheet is only visible in print media.
 */
export function printScenario(doc, scenario) {
    document.getElementById('print-sheet')?.remove();

    const sheet = document.createElement('div');
    sheet.id = 'print-sheet';

    const header = document.createElement('header');
    const title = document.createElement('h1');
    title.textContent = doc.title;
    const meta = document.createElement('p');
    meta.textContent = `${scenario.title} · ${scenario.steps.length} ${scenario.steps.length === 1 ? 'step' : 'steps'}`;
    header.append(title, meta);
    if (doc.description) {
        const notes = document.createElement('p');
        notes.className = 'notes';
        notes.textContent = doc.description;
        header.append(notes);
    }
    sheet.append(header);

    const grid = document.createElement('div');
    grid.className = 'steps';
    scenario.steps.forEach((step, index) => {
        const figure = document.createElement('figure');
        const { el } = renderStepSvg(doc, scenario, index);
        el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        const caption = document.createElement('figcaption');
        caption.textContent = `${index + 1}. ${step.name || `Step ${index + 1}`}`;
        figure.append(el, caption);
        grid.append(figure);
    });
    sheet.append(grid);
    document.body.append(sheet);

    const cleanup = () => {
        sheet.remove();
        window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    // Let the browser lay the sheet out before opening the print dialog.
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
}
