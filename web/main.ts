import Phaser from 'phaser';
import fixture from '../data/prototype/console.json';
import { loadContent, previewTurns } from '../src/index.js';
import { createBattle, performBattleAction } from '../src/presentation/battleSession.js';
import type { BattleCommand, BattleView } from '../src/presentation/battleSession.js';
import { BattleScene } from './BattleScene.js';
import { ARENA_WIDTH, ARENA_HEIGHT, actorX } from './layout.js';
import { portraitSource, abilityIcon } from './portraits.js';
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
  const scene = new BattleScene((id) => chooseTarget(id), (canvas) => alignTargetCards(canvas));
  const game = new Phaser.Game({
    type: Phaser.CANVAS, parent: 'stage', width: ARENA_WIDTH, height: ARENA_HEIGHT, scene: [scene], banner: false,
    audio: { noAudio: true }, render: { pixelArt: true, antialias: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
  window.addEventListener('pagehide', () => game.destroy(true), { once: true });
  element('new-battle').addEventListener('click', () => location.reload());

  function record(events: readonly string[]): void {
    for (const event of events) log.append(node('li', event));
    log.scrollTop = log.scrollHeight;
    if (events.length) element('latest-event').textContent = events.at(-1)!;
  }
  function chooseAbility(id: string): void {
    selectedAbility = id; rescueMode = false; selectedTarget = null;
    element('message').textContent = ''; render();
  }
  function alignTargetCards(canvas: HTMLCanvasElement): void {
    if (matchMedia('(max-width: 700px)').matches) return;
    const bounds = canvas.getBoundingClientRect();
    const container = element('targets').getBoundingClientRect();
    for (const actor of view.snapshot.combat.encounter.combatants) {
      const card = document.getElementById(`target-${actor.id}`);
      const x = bounds.left - container.left + bounds.width * actorX(actor.side, actor.position) / ARENA_WIDTH;
      card?.style.setProperty('--actor-x', `${x}px`);
    }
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
    const portraitActor = owner ?? snapshot.combat.encounter.combatants.find((actor) => actor.side === 'ally')!;
    const portraitDefinition = snapshot.content.actors.find((actor) => actor.id === portraitActor.actorId)!;
    element<HTMLImageElement>('active-portrait').src = portraitSource(portraitActor.side);
    element('active-name').textContent = portraitDefinition.name;
    element('active-id').textContent = portraitActor.id;
    element('actor-health').textContent = `${portraitActor.hp} / ${portraitActor.maxHp} HP · ${portraitActor.status}`;
    element('actor-stats').textContent = `ATK ${portraitDefinition.attackBonus ?? '—'} · DEF ${portraitDefinition.defense ?? '—'}`;
    element('turn-label').textContent = view.phase === 'player' ? `Turn: ${owner?.id}` : view.phase === 'finished' ? 'Battle finished' : 'Battle blocked';
    element('outcome').textContent = view.outcome === 'victory' ? 'Victory' : view.outcome === 'defeat' ? 'Defeat' : 'Battle in progress';
    element('message').textContent = view.error ?? element('message').textContent;
    const forecast = element('timeline'); forecast.replaceChildren();
    if (view.phase === 'player') {
      const next = previewTurns(snapshot.combat.timeline);
      if (next.ok) for (const [index, turn] of next.value.entries()) {
        const actor = snapshot.combat.encounter.combatants.find((entry) => entry.id === turn.actorId)!;
        const portrait = node('img'); portrait.src = portraitSource(actor.side); portrait.alt = '';
        const item = node('li'); item.className = actor.side;
        item.append(node('small', String(index + 1)), portrait, node('span', turn.actorId));
        item.title = `Virtual time ${turn.time.toFixed(2)}`; forecast.append(item);
      }
    }
    const targets = element('targets'); targets.replaceChildren();
    for (const actor of snapshot.combat.encounter.combatants) {
      const definition = snapshot.content.actors.find((entry) => entry.id === actor.actorId)!;
      const card = button('', () => chooseTarget(actor.id), !eligibleTarget(actor.id));
      card.id = `target-${actor.id}`; card.className = `target ${actor.side}`;
      card.style.setProperty('--actor-x', `${actorX(actor.side, actor.position) / ARENA_WIDTH * 100}%`);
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
      const action = button('', () => chooseAbility(id),
        view.phase !== 'player' || uses?.remaining === 0 || !uses);
      action.id = `ability-${id}`; action.className = 'ability'; action.setAttribute('aria-pressed', String(selectedAbility === id));
      const effects = ability.effects.map((effect) => `${effect.amount} ${effect.type === 'damage' ? 'damage' : 'healing'}`).join(' + ');
      const states = ability.onHit?.map((condition) => `${condition.type} ${condition.turns} turns on hit`).join(', ');
      const icon = node('img'); icon.src = abilityIcon(ability.effects.every((effect) => effect.type === 'heal')); icon.alt = '';
      action.append(icon, node('strong', ability.name), node('small', `${effects} · ${uses?.remaining === null ? 'unlimited' : `${uses?.remaining ?? 0} uses`}${states ? ` · ${states}` : ''}`));
      abilities.append(action);
    }
    while (abilities.children.length < 4) {
      const empty = node('div', '—', 'empty-ability'); empty.setAttribute('aria-hidden', 'true'); abilities.append(empty);
    }
    const selected = snapshot.content.abilities.find((ability) => ability.id === selectedAbility);
    element('ability-title').textContent = rescueMode ? 'Rescue' : selected?.name ?? (view.phase === 'player' ? 'Choose an ability' : 'Battle finished');
    element('ability-kind').textContent = rescueMode ? 'Recovery action' : selected?.effects.every((effect) => effect.type === 'damage') ? 'Attack' : selected ? 'Ability' : 'Awaiting selection';
    element('ability-description').textContent = rescueMode ? 'Restore a downed ally to 25% HP. Once per rescuer per combat; never revives the dead.'
      : selected ? selected.effects.map((effect) => `${effect.type === 'damage' ? 'Deal' : 'Restore'} ${effect.amount} ${effect.type === 'damage' ? 'damage per hit' : 'HP'}.`).join(' ')
        : view.phase === 'player' ? 'Choose an ability, then select a figure or its health bar. Confirm to act.' : 'This battle is no longer accepting actions.';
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
    const attackId = owner?.abilityIds.find((id) => {
      const ability = snapshot.content.abilities.find((entry) => entry.id === id)!;
      const uses = snapshot.uses.find((entry) => entry.actorId === owner.id && entry.abilityId === id);
      return ability.effects.every((effect) => effect.type === 'damage') && uses !== undefined && uses.remaining !== 0;
    });
    const attack = button('Attack', () => { if (attackId) chooseAbility(attackId); }, view.phase !== 'player' || !attackId);
    attack.setAttribute('aria-pressed', String(!rescueMode && selected?.effects.every((effect) => effect.type === 'damage') === true));
    const skills = button('Abilities', () => { selectedAbility = null; selectedTarget = null; rescueMode = false; render(); }, view.phase !== 'player');
    skills.setAttribute('aria-pressed', String(!rescueMode && selected !== undefined && selected.effects.some((effect) => effect.type !== 'damage')));
    const defend = button('Defend', () => {}, true); defend.title = 'Not implemented in the current combat engine';
    const items = button('Items', () => {}, true); items.title = 'Not implemented in the current combat engine';
    element('action-menu').replaceChildren(attack, skills, defend, items, rescue, pass);
    element('commands').replaceChildren(confirm);
    element('target-summary').textContent = selectedTarget ? `Selected target: ${selectedTarget}` : 'No target selected';
    scene.present(view, selectedTarget);
    alignTargetCards(game.canvas);
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }
  record(view.events); render();
}

try { mount(); }
catch (error) {
  element('message').textContent = error instanceof Error ? error.message : String(error);
  element('turn-label').textContent = 'Unable to start battle';
}
