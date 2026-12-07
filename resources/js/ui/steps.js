/**
 * DOM helpers shared by the editor and the read-only viewer: timeline step chips and
 * the scenario list. All user text goes through textContent, never innerHTML.
 */

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const seconds = (ms) => `${(ms / 1000).toFixed(1).replace(/\.0$/, '')}s`;

/**
 * Render the step chips of a scenario.
 *
 * Chips are only rebuilt when the steps or the current step change; call
 * setChipProgress() on every animation frame to move the progress bars.
 */
export function renderStepChips(list, scenario, { current, onSelect, onMove = null }) {
    const key = JSON.stringify([current, scenario.id, scenario.steps.map((s) => [s.id, s.name, s.duration])]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;

    const chips = scenario.steps.map((step, index) => {
        const li = el('li', 'shrink-0');
        const button = el('button', 'step-chip');
        button.type = 'button';
        button.dataset.index = String(index);
        button.setAttribute('aria-current', index === current ? 'true' : 'false');
        button.setAttribute('aria-label', `Step ${index + 1}${step.name ? `: ${step.name}` : ''}`);

        const top = el('span', 'flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-graphite uppercase');
        top.append(el('span', '', `Step ${index + 1}`));
        if (index > 0) top.append(el('span', 'font-mono normal-case tracking-normal', seconds(step.duration)));
        button.append(top, el('span', 'mt-0.5 truncate text-sm font-semibold text-ink', step.name || '—'));

        const progress = el('span', 'progress');
        progress.style.transform = 'scaleX(0)';
        button.append(progress);
        button.addEventListener('click', () => onSelect(index));

        if (onMove) {
            button.draggable = true;
            button.addEventListener('dragstart', (event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/x-step', String(index));
            });
            button.addEventListener('dragover', (event) => {
                if (!event.dataTransfer.types.includes('text/x-step')) return;
                event.preventDefault();
                button.classList.add('border-ink');
            });
            button.addEventListener('dragleave', () => button.classList.remove('border-ink'));
            button.addEventListener('drop', (event) => {
                event.preventDefault();
                button.classList.remove('border-ink');
                const from = Number(event.dataTransfer.getData('text/x-step'));
                if (Number.isInteger(from) && from !== index) onMove(from, index);
            });
        }

        li.append(button);
        return li;
    });

    list.replaceChildren(...chips);
    list.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** While playing, fill the bar of the step being animated into. */
export function setChipProgress(list, position) {
    const into = Math.floor(position) + 1;
    const t = position - Math.floor(position);
    list.querySelectorAll('.step-chip').forEach((chip, index) => {
        chip.querySelector('.progress').style.transform = `scaleX(${index === into ? t : 0})`;
    });
}

/** List of scenarios with the active one highlighted. */
export function renderScenarioList(list, doc, { onSelect }) {
    const key = JSON.stringify([doc.activeScenario, doc.scenarios.map((s) => [s.id, s.title, s.steps.length, s.players.length])]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;

    list.replaceChildren(
        ...doc.scenarios.map((scenario) => {
            const active = scenario.id === doc.activeScenario;
            const li = el('li');
            const button = el(
                'button',
                `flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active ? 'border-ink bg-marker/45' : 'border-rule bg-sheet hover:border-ink-soft'
                }`,
            );
            button.type = 'button';
            button.setAttribute('aria-current', active ? 'true' : 'false');
            const steps = scenario.steps.length;
            button.append(
                el('span', `min-w-0 truncate text-sm font-semibold ${active ? 'text-ink' : 'text-ink-soft'}`, scenario.title),
                el('span', 'shrink-0 text-xs text-graphite', `${steps} ${steps === 1 ? 'step' : 'steps'}`),
            );
            button.addEventListener('click', () => onSelect(scenario.id));
            li.append(button);
            return li;
        }),
    );
}
