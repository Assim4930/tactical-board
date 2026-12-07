import { getScenario, visibleDrawings } from '../engine/model.js';
import { Timeline } from '../engine/timeline.js';
import { BoardRenderer } from '../render/board-renderer.js';
import { renderScenarioList, renderStepChips, setChipProgress } from '../ui/steps.js';

/**
 * Public read-only viewer: pick a scenario, step through it or play the animation.
 * Nothing here can change or save the board.
 */
const root = document.getElementById('viewer');
const config = JSON.parse(document.getElementById('viewer-config').textContent);
const doc = config.document;

const renderer = new BoardRenderer(document.getElementById('viewer-svg'));
const stepList = document.getElementById('timeline-steps');
const scenarioList = root.querySelector('[data-scenario-list]');
const playButton = root.querySelector('[data-action="timeline-toggle"]');

const timeline = new Timeline({
    getScenario: () => getScenario(doc),
    onFrame: () => render(),
    onState: () => render(),
});

function render() {
    const scenario = getScenario(doc);
    const frame = timeline.frame();

    renderer.render({
        pitch: doc.pitch,
        scenario,
        positions: frame.positions,
        ball: frame.ball,
        drawings: visibleDrawings(scenario, frame.drawingsStep),
    });

    const index = timeline.stepIndex;
    const step = scenario.steps[index];
    renderStepChips(stepList, scenario, { current: index, onSelect: goToStep });
    setChipProgress(stepList, timeline.position);
    renderScenarioList(scenarioList, doc, { onSelect: selectScenario });

    root.querySelector('[data-step-badge]').textContent = `Step ${index + 1} / ${scenario.steps.length}`;
    root.querySelector('[data-step-caption]').textContent = [scenario.title, step?.name].filter(Boolean).join(' · ');

    playButton.disabled = scenario.steps.length < 2;
    playButton.setAttribute('aria-label', timeline.playing ? 'Pause' : 'Play');
    playButton.querySelector('[data-icon-play]').classList.toggle('hidden', timeline.playing);
    playButton.querySelector('[data-icon-pause]').classList.toggle('hidden', !timeline.playing);
}

function goToStep(index) {
    timeline.pause();
    timeline.seek(index);
}

function selectScenario(id) {
    timeline.pause();
    doc.activeScenario = id;
    timeline.seek(0);
}

const actions = {
    'timeline-toggle': () => timeline.toggle(),
    'timeline-restart': () => timeline.restart(),
    'timeline-prev': () => timeline.previous(),
    'timeline-next': () => timeline.next(),
};

root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (button && actions[button.dataset.action]) actions[button.dataset.action]();
});

root.querySelector('[data-speed]').addEventListener('change', (event) => timeline.setSpeed(event.target.value));

document.addEventListener('keydown', (event) => {
    if (event.target.closest('input, select, textarea') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === ' ') {
        event.preventDefault();
        timeline.toggle();
    } else if (event.key === 'ArrowRight') {
        timeline.next();
    } else if (event.key === 'ArrowLeft') {
        timeline.previous();
    }
});

render();
