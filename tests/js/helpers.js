import formations from '../../resources/data/formations.json';
import { applyFormation, createScenario } from '../../resources/js/engine/model.js';
import { Store } from '../../resources/js/engine/store.js';

export const PRESETS = formations.presets;

export function makeDoc({ withTeam = true } = {}) {
    const scenario = createScenario('Test');
    const doc = {
        title: 'Test board',
        description: null,
        formation: '4-3-3',
        pitch: {
            view: 'full',
            orientation: 'horizontal',
            grid: false,
            showNames: true,
            showNumbers: true,
            homeColor: '#2563eb',
            awayColor: '#dc2626',
        },
        activeScenario: scenario.id,
        scenarios: [scenario],
    };
    if (withTeam) applyFormation(scenario, 0, 'home', PRESETS['4-3-3'], { color: '#2563eb' });
    return doc;
}

export function makeStore(options) {
    return new Store(makeDoc(options));
}

export const playerByRole = (scenario, role, team = 'home') =>
    scenario.players.find((p) => p.role === role && p.team === team);
