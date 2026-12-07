import { PITCH, clampPoint } from './geometry.js';

/**
 * Maps normalized board coordinates to SVG view coordinates (metres) and back.
 *
 * Positions are always stored in full-pitch normalized space, so switching between
 * full / half pitch or horizontal / vertical orientation never changes saved data:
 * only this projection changes.
 *
 *  horizontal: home goal on the left, attacking to the right.
 *  vertical:   home goal at the bottom, attacking upwards.
 *  half:       shows the attacking half (x 50-100).
 */

export const PADDING = 4;

export function createProjection({ view = 'full', orientation = 'horizontal' } = {}) {
    const vertical = orientation === 'vertical';
    const half = view === 'half';
    const L = PITCH.length;
    const W = PITCH.width;

    const toView = ({ x, y }) =>
        vertical
            ? { x: (y / 100) * W, y: ((100 - x) / 100) * L }
            : { x: (x / 100) * L, y: (y / 100) * W };

    const fromView = ({ x, y }) =>
        vertical
            ? { x: 100 - (y / L) * 100, y: (x / W) * 100 }
            : { x: (x / L) * 100, y: (y / W) * 100 };

    let viewBox;
    if (vertical) {
        viewBox = half
            ? [-PADDING, -PADDING, W + PADDING * 2, L / 2 + PADDING * 2]
            : [-PADDING, -PADDING, W + PADDING * 2, L + PADDING * 2];
    } else {
        viewBox = half
            ? [L / 2 - PADDING, -PADDING, L / 2 + PADDING * 2, W + PADDING * 2]
            : [-PADDING, -PADDING, L + PADDING * 2, W + PADDING * 2];
    }

    return {
        view,
        orientation,
        vertical,
        half,
        viewBox,
        /** SVG transform that turns pitch markings drawn horizontally into this orientation. */
        pitchTransform: vertical ? `matrix(0 -1 1 0 0 ${L})` : '',
        toView,
        fromView,
        /** Convert a view point to a clamped normalized point ready to be stored. */
        toBoard: (viewPoint) => clampPoint(fromView(viewPoint)),
    };
}
