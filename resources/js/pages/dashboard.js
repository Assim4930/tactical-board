import { BoardRenderer } from '../render/board-renderer.js';

/**
 * Dashboard thumbnails: the first step of each board's active scenario, drawn with
 * the same renderer as the editor. Thumbnails are always horizontal so they fill
 * the card.
 */
for (const svgEl of document.querySelectorAll('svg.board-thumb[data-preview]')) {
    try {
        const { pitch, scenario } = JSON.parse(svgEl.dataset.preview);
        if (!scenario?.steps?.length) continue;
        const step = scenario.steps[0];
        new BoardRenderer(svgEl).render({
            pitch: { ...pitch, orientation: 'horizontal' },
            scenario,
            positions: step.positions ?? {},
            ball: step.ball,
            drawings: [...(scenario.drawings ?? []), ...(step.drawings ?? [])],
        });
        svgEl.setAttribute('aria-hidden', 'true');
    } catch (error) {
        console.error('Could not render board preview', error);
    }
}
