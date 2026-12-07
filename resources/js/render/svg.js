export const SVG_NS = 'http://www.w3.org/2000/svg';

/** Create an SVG element. Text is only ever set through textContent (never HTML). */
export function svg(tag, attrs = {}, children = []) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'text') el.textContent = String(value);
        else el.setAttribute(key, String(value));
    }
    for (const child of children) if (child) el.appendChild(child);
    return el;
}

export const fmt = (n) => Math.round(n * 1000) / 1000;

/** Black or white text depending on the background colour's luminance. */
export function contrastText(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
    if (!m) return '#fbf8f1';
    const n = parseInt(m[1], 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance > 0.42 ? '#0b1220' : '#fbf8f1';
}

/**
 * Colours chosen for the old dark green pitch (white, pale grey, bright yellow) disappear
 * on paper. Draw them in ink instead; every other colour is kept as the user picked it.
 */
const LEGACY_LIGHT = { '#ffffff': '#1f2a44', '#e2e8f0': '#4b5468', '#facc15': '#b7791f', '#22d3ee': '#1f7a8c' };

export function paperInk(hex) {
    const key = String(hex ?? '').toLowerCase();
    if (LEGACY_LIGHT[key]) return LEGACY_LIGHT[key];
    return contrastText(key) === '#0b1220' && luminance(key) > 0.75 ? '#1f2a44' : hex;
}

function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
