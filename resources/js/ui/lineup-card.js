/**
 * Line-up card: the home team of one step drawn as a shareable 1080 x 1350 image
 * (a portrait size WhatsApp, Instagram and X all show uncropped), in the paper style:
 * a vertical sketched pitch on the left, the XI listed on the right.
 *
 * Drawn on a <canvas> rather than through an SVG image so the page's web fonts are used.
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const PAPER = '#f3eee2';
const SHEET = '#fbf8f1';
const RULE = '#ddd4c1';
const INK = '#1f2a44';
const INK_SOFT = '#4b5468';
const GRAPHITE = '#7a7f89';
const PENCIL = '#c2412d';
const MARKER = 'rgba(246, 220, 114, 0.85)';

const SERIF = "'Newsreader', Georgia, serif";
const SANS = "'Instrument Sans', 'Segoe UI', sans-serif";
const HAND = "'Caveat', 'Segoe Print', cursive";

/**
 * One team's players present on the step, ordered from the goalkeeper forwards. The
 * opponent defends the far goal, so its positions are turned round to attack "up" too.
 */
export function lineupPlayers(scenario, stepIndex, team = 'home') {
    const positions = scenario.steps[stepIndex]?.positions ?? {};
    const facing = (at) => (team === 'away' ? { x: 100 - at.x, y: 100 - at.y } : at);
    return scenario.players
        .filter((p) => p.team === team && positions[p.id])
        .map((p) => ({ ...p, at: facing(positions[p.id]) }))
        .sort((a, b) => (b.role === 'GK') - (a.role === 'GK') || a.at.x - b.at.x || a.at.y - b.at.y);
}

export function playerLabel(player) {
    return player.name?.trim() || player.role || (player.number != null ? `#${player.number}` : 'Player');
}

async function loadFonts() {
    if (!document.fonts?.load) return;
    await Promise.allSettled([
        document.fonts.load(`500 60px ${SERIF}`),
        document.fonts.load(`600 60px ${SERIF}`),
        document.fonts.load(`600 20px ${SANS}`),
        document.fonts.load(`500 20px ${SANS}`),
        document.fonts.load(`700 34px ${HAND}`),
    ]);
}

/** Small deterministic random generator so the same board always draws the same card. */
function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function hashString(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
}

function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
    return `${out.trimEnd()}…`;
}

/**
 * Draw the card. Options: title (board or team name), subtitle (handwritten line,
 * e.g. "vs City · Saturday"), formation label.
 */
export async function drawLineupCard({ scenario, stepIndex, team = 'home', title, subtitle = '', formation = '', credit = '', spread = true, date = new Date() }) {
    await loadFonts();
    const players = lineupPlayers(scenario, stepIndex, team);

    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    const rand = seeded(hashString(`${title}|${players.map((p) => p.id).join(',')}`));

    // Desk paper with grain.
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    for (let i = 0; i < 9000; i++) {
        ctx.fillStyle = `rgba(90, 75, 50, ${0.03 + rand() * 0.05})`;
        ctx.fillRect(rand() * CARD_WIDTH, rand() * CARD_HEIGHT, 1.2, 1.2);
    }

    // The sheet, with a soft shadow and two strips of tape.
    const sheet = { x: 48, y: 52, w: CARD_WIDTH - 96, h: CARD_HEIGHT - 104 };
    ctx.save();
    ctx.shadowColor = 'rgba(60, 45, 20, 0.28)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = SHEET;
    ctx.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
    ctx.restore();
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sheet.x + 0.5, sheet.y + 0.5, sheet.w - 1, sheet.h - 1);
    tape(ctx, sheet.x + 90, sheet.y - 8, -5);
    tape(ctx, sheet.x + sheet.w - 210, sheet.y - 8, 4);

    const left = sheet.x + 48;
    const right = sheet.x + sheet.w - 48;

    // Header.
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = GRAPHITE;
    ctx.font = `600 19px ${SANS}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.fillText('STARTING LINE-UP', left, sheet.y + 86);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const dateText = date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    if (credit) {
        ctx.font = `700 28px ${HAND}`;
        ctx.textAlign = 'right';
        ctx.fillText(dateText, right, sheet.y + 88);
        ctx.textAlign = 'left';
    }

    ctx.fillStyle = INK;
    let titleSize = 60;
    ctx.font = `500 ${titleSize}px ${SERIF}`;
    while (titleSize > 42 && ctx.measureText(title || 'Line-up').width > right - left) {
        titleSize -= 2;
        ctx.font = `500 ${titleSize}px ${SERIF}`;
    }
    ctx.fillText(fitText(ctx, title || 'Line-up', right - left), left, sheet.y + 150);

    if (subtitle) {
        ctx.save();
        ctx.translate(left + 4, sheet.y + 200);
        ctx.rotate(-0.012);
        ctx.font = `700 36px ${HAND}`;
        ctx.fillStyle = PENCIL;
        ctx.fillText(fitText(ctx, subtitle, right - left - 20), 0, 0);
        ctx.restore();
    }

    // Vertical pitch, home goal at the bottom.
    const pitch = { x: left, y: sheet.y + 240, w: 520 };
    pitch.h = Math.round((pitch.w * 105) / 68);
    drawPitch(ctx, pitch, rand);

    const along = spread ? spreadAlongPitch(players) : (x) => x;
    const toCard = (at) => ({ x: pitch.x + (at.y / 100) * pitch.w, y: pitch.y + (1 - along(at.x) / 100) * pitch.h });
    for (const player of players) drawMarker(ctx, player, toCard(player.at), pitch.y + pitch.h);

    if (!players.length) {
        ctx.font = `700 34px ${HAND}`;
        ctx.fillStyle = GRAPHITE;
        ctx.textAlign = 'center';
        ctx.fillText('add your players first', pitch.x + pitch.w / 2, pitch.y + pitch.h / 2);
        ctx.textAlign = 'left';
    }

    // The XI, written as a list.
    const listX = pitch.x + pitch.w + 52;
    const listW = right - listX;
    // Formation, big and highlighted, heads the list.
    const formationText = formation || 'Custom';
    let formationSize = 76;
    ctx.font = `600 ${formationSize}px ${SERIF}`;
    while (formationSize > 40 && ctx.measureText(formationText).width > listW) {
        formationSize -= 4;
        ctx.font = `600 ${formationSize}px ${SERIF}`;
    }
    const formationWidth = Math.min(ctx.measureText(formationText).width, listW);
    ctx.fillStyle = MARKER;
    ctx.fillRect(listX - 6, pitch.y + 52, formationWidth + 12, formationSize * 0.3);
    ctx.fillStyle = INK;
    ctx.fillText(fitText(ctx, formationText, listW), listX, pitch.y + 62);

    ctx.font = `600 16px ${SANS}`;
    ctx.fillStyle = GRAPHITE;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText(players.length > 11 ? 'THE SQUAD' : 'THE XI', listX, pitch.y + 104);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const rowsTop = pitch.y + 122;
    const rowH = Math.min(66, Math.floor((pitch.y + pitch.h - rowsTop) / Math.max(players.length, 1)));
    players.forEach((player, i) => {
        const y = rowsTop + i * rowH;
        const cy = y + rowH / 2;
        const r = Math.min(18, rowH * 0.3);
        ctx.beginPath();
        ctx.arc(listX + r, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = player.color || INK;
        ctx.fill();
        ctx.fillStyle = textOn(player.color);
        ctx.font = `600 ${Math.round(r * 0.95)}px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(player.number ?? '', listX + r, cy + 1);
        ctx.textAlign = 'left';

        const textX = listX + r * 2 + 14;
        const role = player.role && player.role.toLowerCase() !== playerLabel(player).toLowerCase() ? player.role : '';
        ctx.font = `600 ${Math.min(22, Math.round(rowH * 0.34))}px ${SANS}`;
        ctx.fillStyle = INK;
        const roleWidth = role ? 52 : 0;
        ctx.fillText(fitText(ctx, playerLabel(player), listW - (textX - listX) - roleWidth), textX, cy + 1);
        if (role) {
            ctx.font = `500 15px ${SANS}`;
            ctx.fillStyle = GRAPHITE;
            ctx.textAlign = 'right';
            ctx.fillText(role, right, cy + 1);
            ctx.textAlign = 'left';
        }
        ctx.textBaseline = 'alphabetic';

        if (i < players.length - 1) {
            ctx.strokeStyle = RULE;
            ctx.lineWidth = 1.2;
            ctx.setLineDash([5, 6]);
            ctx.beginPath();
            ctx.moveTo(listX, y + rowH);
            ctx.lineTo(right, y + rowH);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    });

    // Footer.
    const footY = sheet.y + sheet.h - 56;
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, footY - 34);
    ctx.lineTo(right, footY - 34);
    ctx.stroke();
    drawLogoMark(ctx, left, footY - 18);
    ctx.font = `600 24px ${SERIF}`;
    ctx.fillStyle = INK;
    ctx.fillText('Tactical Board', left + 40, footY + 4);
    ctx.textAlign = 'right';
    if (credit) {
        // The author's credit, underlined with the highlighter.
        ctx.font = `600 28px ${SANS}`;
        const text = fitText(ctx, credit, (right - left) / 2);
        const width = ctx.measureText(text).width;
        ctx.fillStyle = MARKER;
        ctx.fillRect(right - width - 6, footY - 6, width + 12, 14);
        ctx.fillStyle = INK;
        ctx.fillText(text, right, footY + 4);
    } else {
        ctx.font = `700 30px ${HAND}`;
        ctx.fillStyle = GRAPHITE;
        ctx.fillText(dateText, right, footY + 4);
    }
    ctx.textAlign = 'left';

    return canvas;
}

/**
 * A formation usually sits in one half (x 5-46). For the card, stretch it along the pitch
 * so the back line to the front line fill the whole sheet, keeping every player's order
 * and spacing in proportion. Widths (y) are untouched.
 */
export function spreadAlongPitch(players, { from = 6, to = 78 } = {}) {
    const xs = players.map((p) => p.at.x);
    const min = Math.min(...xs);
    const max = Math.max(...xs);
    if (!players.length || max - min < 5) return (x) => x;
    return (x) => from + ((x - min) / (max - min)) * (to - from);
}

function textOn(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
    if (!m) return SHEET;
    const n = parseInt(m[1], 16);
    const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.6 ? INK : SHEET;
}

function tape(ctx, x, y, degrees) {
    ctx.save();
    ctx.translate(x + 60, y + 15);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.fillStyle = 'rgba(232, 222, 196, 0.85)';
    ctx.fillRect(-60, -15, 120, 30);
    ctx.restore();
}

function drawLogoMark(ctx, x, y) {
    ctx.save();
    ctx.translate(x + 14, y + 14);
    ctx.rotate(-0.05);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 13);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

/** A line drawn twice with a little wobble, like a pencil going over it. */
function sketchPath(ctx, points, rand, { close = false } = {}) {
    for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        points.forEach(([x, y], i) => {
            const jx = (rand() - 0.5) * 1.6;
            const jy = (rand() - 0.5) * 1.6;
            if (i === 0) ctx.moveTo(x + jx, y + jy);
            else ctx.lineTo(x + jx, y + jy);
        });
        if (close) ctx.closePath();
        ctx.globalAlpha = pass === 0 ? 0.95 : 0.35;
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

/** Points along a straight segment, so the wobble shows along long lines. */
function segment(x1, y1, x2, y2, step = 26) {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step));
    return Array.from({ length: n + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
}

function rect(x, y, w, h) {
    return [...segment(x, y, x + w, y), ...segment(x + w, y, x + w, y + h).slice(1), ...segment(x + w, y + h, x, y + h).slice(1), ...segment(x, y + h, x, y).slice(1)];
}

function arc(cx, cy, r, from, to, steps = 28) {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / steps;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
}

function drawPitch(ctx, { x, y, w, h }, rand) {
    const m = w / 68; // pixels per metre
    ctx.strokeStyle = '#5f6573';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    sketchPath(ctx, rect(x, y, w, h), rand);
    sketchPath(ctx, segment(x, y + h / 2, x + w, y + h / 2), rand);
    sketchPath(ctx, arc(x + w / 2, y + h / 2, 9.15 * m, 0, Math.PI * 2, 40), rand);

    const boxW = 40.32 * m;
    const boxD = 16.5 * m;
    const sixW = 18.32 * m;
    const sixD = 5.5 * m;
    const arcDy = Math.sqrt(9.15 ** 2 - 5.5 ** 2);
    const arcAngle = Math.atan2(5.5, arcDy);
    for (const top of [true, false]) {
        const gy = top ? y : y + h;
        const dir = top ? 1 : -1;
        sketchPath(ctx, rect(x + (w - boxW) / 2, top ? gy : gy - boxD, boxW, boxD), rand);
        sketchPath(ctx, rect(x + (w - sixW) / 2, top ? gy : gy - sixD, sixW, sixD), rand);
        const spotY = gy + dir * 11 * m;
        // Penalty arc: the part of the 9.15 m circle around the spot outside the box.
        const start = top ? Math.PI / 2 - (Math.PI / 2 - arcAngle) : -Math.PI / 2 - (Math.PI / 2 - arcAngle);
        const span = Math.PI - 2 * arcAngle;
        sketchPath(ctx, arc(x + w / 2, spotY, 9.15 * m, start, start + span, 18), rand);
        ctx.fillStyle = '#5f6573';
        ctx.beginPath();
        ctx.arc(x + w / 2, spotY, 3, 0, Math.PI * 2);
        ctx.fill();
        // Goal.
        sketchPath(ctx, rect(x + w / 2 - 3.66 * m, top ? gy - 2 * m : gy, 7.32 * m, 2 * m), rand);
    }
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
}

function drawMarker(ctx, player, { x, y }, bottom = Infinity) {
    const r = 25;
    ctx.save();
    ctx.fillStyle = 'rgba(60, 45, 20, 0.18)';
    ctx.beginPath();
    ctx.arc(x + 1.5, y + 3.5, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.color || INK;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SHEET;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textOn(player.color);
    ctx.font = `600 23px ${SANS}`;
    ctx.fillText(player.number ?? '', x, y + 1);

    const label = playerLabel(player);
    ctx.font = `600 18px ${SANS}`;
    const text = fitText(ctx, label, 128);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(251, 248, 241, 0.95)';
    ctx.lineJoin = 'round';
    const labelY = y > bottom - 70 ? y - r - 15 : y + r + 17;
    ctx.strokeText(text, x, labelY);
    ctx.fillStyle = INK;
    ctx.fillText(text, x, labelY);
    ctx.restore();
}

export function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The line-up card could not be created.'))), 'image/png');
    });
}
