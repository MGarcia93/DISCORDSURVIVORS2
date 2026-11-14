import Phaser from 'phaser';
import fixture from '../data/prototype/console.json';
import { loadContent, previewTurns } from '../src/index.js';
import { createBattle, performBattleAction } from '../src/presentation/battleSession.js';
import type { BattleCommand, BattleView } from '../src/presentation/battleSession.js';
import { BattleScene } from './BattleScene.js';
import './style.css';

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing UI element: ${id}`);
  return node as T;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag); result.textContent = text; result.className = className; return result;
}

function mount(): void {
  const rawSeed = new URLSearchParams(location.search).get('seed') ?? '1';
  if (!/^[0-9]+$/.test(rawSeed)) throw new Error('Seed must be a positive uint32 integer');
  const loaded = loadContent(JSON.stringify(fixture));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const initial = createBattle(loaded.value, 'test-4v2', Number(rawSeed));
  if (!initial.ok) throw new Error(initial.error.message);
  let view: BattleView = initial.value;
  let selectedAbility: string | null = null;
  let rescueMode = false;
  let selectedTarget: string | null = null;
  let revision = 0;
  let busy = false;
  const log = element<HTMLOListElement>('battle-log');
  const scene = new BattleScene((id) => chooseTarget(id));
  const game = new Phaser.Game({
    type: Phaser.CANVAS, parent: 'stage', width: 1100, height: 360, scene: [scene], banner: false,
    audio: { noAudio: true }, render: { pixelArt: true, antialias: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
  window.addEventListener('pagehide', () => game.destroy(true), { once: true });
  element('new-battle').addEventListener('click', () => location.reload());
  element('seed-label').textContent = `Seed ${rawSeed}`;

  function record(events: readonly string[]): void {
    for (const event of events) log.append(node('li', event));
    log.scrollTop = log.scrollHeight;
  }
  function eligibleTarget(id: string): boolean {
    const actor = view.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
    if (!actor || view.phase !== 'player') return false;
    return rescueMode ? actor.side === 'ally' && actor.status === 'downed' : actor.status === 'alive';
  }
  function chooseTarget(id: string): void {
    if (busy || !eligibleTarget(id)) return;
    selectedTarget = id; render();
  }
  function button(label: string, callback: () => void, disabled = false): HTMLButtonElement {
    const result = node('button', label);
    result.type = 'button'; result.disabled = disabled;
    const version = revision;
    result.addEventListener('click', (event) => {
      if (!busy && version === revision && event.detail <= 1) callback();
    });
    return result;
  }
  function act(command: BattleCommand): void {
    if (busy || view.phase !== 'player') return;
    busy = true;
    try {
      const result = performBattleAction(view, command);
      if (!result.ok) element('message').textContent = `${result.error.code}: ${result.error.message}`;
      else {
        view = result.value; selectedAbility = null; selectedTarget = null; rescueMode = false;
        element('message').textContent = view.error ?? '';
        record(view.events);
      }
      render();
    } finally { busy = false; }
  }
  function render(): void {
    const focused = document.activeElement?.id;
    revision++;
    const { snapshot } = view;
    const owner = snapshot.combat.encounter.combatants.find((actor) => actor.id === snapshot.combat.turn?.actorId);
    element('turn-label').textContent = view.phase === 'player' ? `Turn: ${owner?.id}` : view.phase === 'finished' ? 'Battle finished' : 'Battle blocked';
    element('outcome').textContent = view.outcome === 'victory' ? 'Victory' : view.outcome === 'defeat' ? 'Defeat' : 'Battle in progress';
    element('message').textContent = view.error ?? element('message').textContent;
    const forecast = element('timeline'); forecast.replaceChildren();
    if (view.phase === 'player') {
      const next = previewTurns(snapshot.combat.timeline);
      if (next.ok) for (const [index, turn] of next.value.entries()) {
        const item = node('li'); item.append(node('small', String(index + 1)), node('span', turn.actorId));
        item.title = `Virtual time ${turn.time.toFixed(2)}`; forecast.append(item);
      }
    }
    const targets = element('targets'); targets.replaceChildren();
    for (const actor of snapshot.combat.encounter.combatants) {
      const definition = snapshot.content.actors.find((entry) => entry.id === actor.actorId)!;
      const card = button('', () => chooseTarget(actor.id), !eligibleTarget(actor.id));
      card.id = `target-${actor.id}`; card.className = `target ${actor.side}`;
      card.setAttribute('aria-label', `Target ${actor.id}, ${definition.name}, ${actor.hp} of ${actor.maxHp} HP, ${actor.status}`);
      card.setAttribute('aria-pressed', String(selectedTarget === actor.id));
      if (actor.id === owner?.id && view.phase === 'player') card.classList.add('active');
      const bar = node('progress'); bar.max = actor.maxHp; bar.value = actor.hp;
      bar.dataset.testid = `hp-${actor.id}`; bar.setAttribute('aria-label', `${actor.id} health`);
      const conditions = snapshot.combat.conditions.filter((entry) => entry.actorId === actor.id)
        .map((entry) => `${entry.type} (${entry.turns})`).join(', ');
      card.append(node('strong', actor.id), node('small', definition.name), bar,
        node('span', `${actor.hp} / ${actor.maxHp} HP`), node('small', conditions || actor.status));
      targets.append(card);
    }
    const abilities = element('abilities'); abilities.replaceChildren();
    for (const id of owner?.abilityIds ?? []) {
      const ability = snapshot.content.abilities.find((entry) => entry.id === id)!;
      const uses = snapshot.uses.find((entry) => entry.actorId === owner?.id && entry.abilityId === id);
      const action = button('', () => { selectedAbility = id; rescueMode = false; selectedTarget = null; element('message').textContent = ''; render(); },
        view.phase !== 'player' || uses?.remaining === 0 || !uses);
      action.id = `ability-${id}`; action.className = 'ability'; action.setAttribute('aria-pressed', String(selectedAbility === id));
      const effects = ability.effects.map((effect) => `${effect.amount} ${effect.type === 'damage' ? 'damage' : 'healing'}`).join(' + ');
      const states = ability.onHit?.map((condition) => `${condition.type} ${condition.turns} turns on hit`).join(', ');
      action.append(node('strong', ability.name), node('small', `${effects} · ${uses?.remaining === null ? 'unlimited' : `${uses?.remaining ?? 0} uses`}${states ? ` · ${states}` : ''}`));
      abilities.append(action);
    }
    const selected = snapshot.content.abilities.find((ability) => ability.id === selectedAbility);
    const label = rescueMode ? 'Rescue selected ally' : selected ? `Use ${selected.name}` : 'Choose an ability';
    const confirm = button(label, () => {
      if (!selectedTarget || (!selectedAbility && !rescueMode)) return;
      act(rescueMode ? { type: 'rescue', targetId: selectedTarget }
        : { type: 'ability', abilityId: selectedAbility!, targetId: selectedTarget });
    }, view.phase !== 'player' || !selectedTarget || (!selectedAbility && !rescueMode));
    confirm.id = 'confirm-action'; confirm.className = 'confirm';
    const rescue = button('Rescue ally', () => { rescueMode = true; selectedAbility = null; selectedTarget = null; render(); }, view.phase !== 'player');
    rescue.setAttribute('aria-pressed', String(rescueMode)); rescue.className = 'secondary';
    const pass = button('Pass turn', () => act({ type: 'pass' }), view.phase !== 'player'); pass.className = 'secondary';
    element('commands').replaceChildren(confirm, rescue, pass);
    element('target-summary').textContent = selectedTarget ? `Selected target: ${selectedTarget}` : 'No target selected';
    scene.present(view, selectedTarget);
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }
  record(view.events); render();
}

try { mount(); }
catch (error) {
  element('message').textContent = error instanceof Error ? error.message : String(error);
  element('turn-label').textContent = 'Unable to start battle';
}
