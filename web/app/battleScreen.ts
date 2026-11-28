import Phaser from 'phaser';
import { previewTurns } from '../../src/index.js';
import type { ConditionResult } from '../../src/index.js';
import type { BattleCommand, BattleView } from '../../src/presentation/battleSession.js';
import { BattleScene } from '../BattleScene.js';
import { ARENA_WIDTH, ARENA_HEIGHT, FLOOR_Y, actorX, stageTransform } from '../layout.js';
import { portraitSource, abilityIcon } from '../portraits.js';
import { actionIcon, gemIcon } from '../icons.js';

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing UI element: ${id}`);
  return node as T;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag); result.textContent = text; result.className = className; return result;
}

export interface BattleScreenInput {
  readonly initial: BattleView;
  readonly submit: (command: BattleCommand) => ConditionResult<BattleView> | Promise<ConditionResult<BattleView>>;
  readonly newBattle?: () => void;
}
/** One owned presentation lifetime; disposal never submits a domain command. */
export function openBattleScreen(input: BattleScreenInput) {
  let view = input.initial;
  let disposed = false;
  let generation = 0;
  const lifetime = new AbortController();
  let controls = new AbortController();
  const frames = new Set<number>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const floaters = new Set<HTMLElement>();
  let selectedAbility: string | null = null;
  let rescueMode = false;
  let selectedTarget: string | null = null;
  let revision = 0;
  let busy = false;
  let lastOwnerId: string | null = null;
  const log = element<HTMLOListElement>('battle-log');
  const scene = new BattleScene((id) => chooseTarget(id), (canvas) => alignTargetCards(canvas));
  const game = new Phaser.Game({
    type: Phaser.CANVAS, parent: 'stage', width: ARENA_WIDTH, height: ARENA_HEIGHT, scene: [scene], banner: false,
    audio: { noAudio: true }, render: { pixelArt: true, antialias: false },
    scale: { mode: Phaser.Scale.RESIZE },
  });
  window.addEventListener('pagehide', dispose, { once: true, signal: lifetime.signal });
  element('new-battle').addEventListener('click', () => { if (!disposed) input.newBattle?.(); }, { signal: lifetime.signal });

  function dispose(): void {
    if (disposed) return;
    disposed = true; generation++; revision++;
    lifetime.abort(); controls.abort();
    for (const frame of frames) cancelAnimationFrame(frame);
    for (const timer of timers) clearTimeout(timer);
    frames.clear(); timers.clear();
    for (const mark of floaters) mark.remove();
    floaters.clear();
    scene.disposePresentation();
    game.canvas?.remove();
    game.destroy(true);
  }

  function definitionOf(actorId: string) {
    return view.snapshot.content.actors.find((actor) => actor.id === actorId)!;
  }
  function variantOf(actor: { side: 'ally' | 'enemy'; position: number }): number {
    return actor.position % (actor.side === 'ally' ? 4 : 2);
  }
  function record(events: readonly string[]): void {
    for (const event of events) log.append(node('li', event));
    log.scrollTop = log.scrollHeight;
    if (events.length) element('latest-event').textContent = events.at(-1)!;
  }
  interface Feedback { deltas: readonly { actorId: string; delta: number }[]; misses: readonly string[]; turnChanged: boolean; }
  function floatOn(actorId: string, text: string, kind: 'damage' | 'heal' | 'miss'): void {
    const card = document.getElementById(`target-${actorId}`);
    const layer = element('floaters');
    if (!card) return;
    const cardBox = card.getBoundingClientRect();
    const layerBox = layer.getBoundingClientRect();
    const mark = node('span', text, `floater ${kind}`);
    mark.style.left = `${cardBox.left - layerBox.left + cardBox.width / 2}px`;
    mark.style.top = `${cardBox.top - layerBox.top - 44}px`;
    layer.append(mark);
    floaters.add(mark);
    mark.addEventListener('animationend', () => { mark.remove(); floaters.delete(mark); }, { once: true, signal: lifetime.signal });
  }
  function animateCarousel(): void {
    const items = Array.from(element('timeline').children) as HTMLElement[];
    if (items.length < 2) return;
    const step = items[0]!.offsetWidth + 7;
    for (const item of items) item.style.transform = `translateX(${step}px)`;
    void element('timeline').offsetWidth;
    const at = generation;
    const frame = requestAnimationFrame(() => {
      frames.delete(frame);
      if (!disposed && at === generation) for (const item of items) item.style.transform = '';
    });
    frames.add(frame);
  }
  function animatePortrait(ownerId: string | null): void {
    if (ownerId === lastOwnerId) return;
    lastOwnerId = ownerId;
    const frame = element('active-portrait').closest('.portrait-frame');
    if (!frame) return;
    frame.classList.remove('swap');
    void (frame as HTMLElement).offsetWidth;
    frame.classList.add('swap');
  }
  function chooseAbility(id: string): void {
    if (disposed) return;
    selectedAbility = id; rescueMode = false; selectedTarget = null;
    element('message').textContent = ''; render();
  }
  /** Anchors every health card to its figure using the same cover fit the canvas paints with. */
  function alignTargetCards(canvas: HTMLCanvasElement): void {
    if (disposed) return;
    const bounds = canvas.getBoundingClientRect();
    const container = element('targets').getBoundingClientRect();
    const compact = matchMedia('(max-width: 700px)').matches;
    const transform = stageTransform(bounds.width, bounds.height);
    for (const actor of view.snapshot.combat.encounter.combatants) {
      const card = document.getElementById(`target-${actor.id}`);
      if (!card) continue;
      if (compact || bounds.width < 40) {
        card.style.removeProperty('--actor-x'); card.style.removeProperty('--actor-y');
        continue;
      }
      card.style.setProperty('--actor-x', `${bounds.left - container.left + transform.offsetX + actorX(actor.side, actor.position) * transform.zoom}px`);
      card.style.setProperty('--actor-y', `${bounds.top - container.top + transform.offsetY + FLOOR_Y * transform.zoom + 8 * transform.zoom}px`);
    }
  }
  function eligibleTarget(id: string): boolean {
    const actor = view.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
    const owner = view.snapshot.combat.encounter.combatants.find((entry) => entry.id === view.snapshot.combat.turn?.actorId);
    if (!actor || !owner || view.phase !== 'player') return false;
    if (rescueMode) return actor.side === 'ally' && actor.status === 'downed';
    if (!selectedAbility || actor.status !== 'alive') return false;
    const policy = view.snapshot.content.abilities.find((ability) => ability.id === selectedAbility)?.target ?? 'any';
    if (policy === 'self') return actor.id === owner.id;
    if (policy === 'ally') return actor.side === owner.side;
    if (policy === 'enemy') return actor.side !== owner.side;
    return true;
  }
  function chooseTarget(id: string): void {
    if (disposed || busy || !eligibleTarget(id)) return;
    selectedTarget = id; render();
  }
  function button(label: string, callback: () => void, disabled = false, icon?: string): HTMLButtonElement {
    const result = node('button', label);
    result.type = 'button'; result.disabled = disabled;
    if (icon) {
      const mark = node('img'); mark.src = icon; mark.alt = ''; mark.className = 'action-icon';
      result.prepend(mark);
    }
    const version = revision;
    result.addEventListener('click', (event) => {
      if (!disposed && !busy && version === revision && event.detail <= 1) callback();
    }, { signal: controls.signal });
    return result;
  }
  async function act(command: BattleCommand): Promise<void> {
    if (disposed || busy || view.phase !== 'player') return;
    busy = true;
    const at = generation;
    try {
      const beforeHp = new Map(view.snapshot.combat.encounter.combatants.map((actor) => [actor.id, actor.hp]));
      const beforeActor = view.snapshot.combat.turn?.actorId ?? null;
      const pending = input.submit(command);
      const result = pending instanceof Promise ? await pending : pending;
      if (disposed || generation !== at) return;
      let feedback: Feedback | undefined;
      if (!result.ok) element('message').textContent = `${result.error.code}: ${result.error.message}`;
      else {
        view = result.value; selectedAbility = null; selectedTarget = null; rescueMode = false;
        element('message').textContent = view.error ?? '';
        record(view.events);
        const deltas = view.snapshot.combat.encounter.combatants
          .map((actor) => ({ actorId: actor.id, delta: actor.hp - (beforeHp.get(actor.id) ?? actor.hp) }))
          .filter((entry) => entry.delta !== 0);
        const misses = view.events
          .map((event) => /on ([\w-]+): .*\bmiss\b/.exec(event)?.[1])
          .filter((id): id is string => typeof id === 'string');
        feedback = { deltas, misses, turnChanged: (view.snapshot.combat.turn?.actorId ?? null) !== beforeActor };
      }
      render(feedback);
    } catch (error) {
      if (!disposed && generation === at) element('message').textContent = error instanceof Error ? error.message : String(error);
    } finally { if (generation === at) busy = false; }
  }
  function renderActive(owner: (typeof view.snapshot.combat.encounter.combatants)[number] | undefined): void {
    const actor = owner ?? view.snapshot.combat.encounter.combatants.find((entry) => entry.side === 'ally')!;
    const definition = definitionOf(actor.actorId);
    element<HTMLImageElement>('active-portrait').src = portraitSource(actor.side, variantOf(actor));
    element('active-name').textContent = definition.name;
    element('active-id').textContent = `${actor.id} · ${actor.side === 'ally' ? 'ally' : 'enemy'}`;
    element('actor-health').textContent = `${actor.hp} / ${actor.maxHp} HP`;
    element('actor-vital').style.width = `${(actor.hp / actor.maxHp) * 100}%`;
    element('actor-vital').parentElement?.classList.toggle('is-enemy', actor.side === 'enemy');
    element('stat-atk').textContent = `ATK +${definition.attackBonus ?? 0}`;
    element('stat-def').textContent = `DEF ${definition.defense ?? '—'}`;
    element('stat-spd').textContent = `SPD ${definition.speed}`;
    const conditions = view.snapshot.combat.conditions.filter((entry) => entry.actorId === actor.id);
    element('actor-stats').textContent = conditions.length
      ? conditions.map((entry) => `${entry.type} · ${entry.turns} turn${entry.turns === 1 ? '' : 's'}`).join('  ')
      : `Status: ${actor.status}`;
  }
  function render(feedback?: Feedback): void {
    if (disposed) return;
    controls.abort(); controls = new AbortController();
    const focused = document.activeElement?.id;
    revision++;
    const { snapshot } = view;
    const owner = snapshot.combat.encounter.combatants.find((actor) => actor.id === snapshot.combat.turn?.actorId);
    renderActive(owner);
    animatePortrait(owner?.id ?? null);
    element('turn-label').textContent = view.phase === 'player' ? `Turn: ${owner?.id}` : view.phase === 'finished' ? 'Battle finished' : 'Battle blocked';
    element('outcome').textContent = view.outcome === 'victory' ? 'Victory' : view.outcome === 'defeat' ? 'Defeat' : 'Battle in progress';
    element('message').textContent = view.error ?? element('message').textContent;
    const forecast = element('timeline'); forecast.replaceChildren();
    if (view.phase === 'player') {
      const next = previewTurns(snapshot.combat.timeline);
      const active = snapshot.combat.turn;
      const slots = next.ok
        ? (active ? [{ actorId: active.actorId, time: snapshot.combat.timeline.time }, ...next.value.slice(0, 9)] : next.value.slice(0, 10))
        : [];
      for (const [index, turn] of slots.entries()) {
        const actor = snapshot.combat.encounter.combatants.find((entry) => entry.id === turn.actorId)!;
        const portrait = node('img'); portrait.src = portraitSource(actor.side, variantOf(actor)); portrait.alt = '';
        const item = node('li'); item.className = index === 0 ? `${actor.side} current` : actor.side;
        item.append(portrait, node('span', turn.actorId));
        item.title = `${turn.actorId} · speed ${definitionOf(actor.actorId).speed} · virtual time ${turn.time.toFixed(2)}`;
        forecast.append(item);
      }
    }
    const targets = element('targets'); targets.replaceChildren();
    for (const actor of snapshot.combat.encounter.combatants) {
      const definition = definitionOf(actor.actorId);
      const card = button('', () => chooseTarget(actor.id), !eligibleTarget(actor.id));
      card.id = `target-${actor.id}`; card.className = `target ${actor.side}`;
      card.setAttribute('aria-label', `Target ${actor.id}, ${definition.name}, ${actor.hp} of ${actor.maxHp} HP, ${actor.status}`);
      card.setAttribute('aria-pressed', String(selectedTarget === actor.id));
      if (actor.id === owner?.id && view.phase === 'player') card.classList.add('active');
      const bar = node('progress'); bar.max = actor.maxHp; bar.value = actor.hp;
      bar.dataset.testid = `hp-${actor.id}`; bar.setAttribute('aria-label', `${actor.id} health`);
      const conditions = snapshot.combat.conditions.filter((entry) => entry.actorId === actor.id)
        .map((entry) => `${entry.type} (${entry.turns})`).join(', ');
      const vitality = node('span', '', 'target-vital');
      const meter = node('span', '', 'meter');
      meter.append(bar, node('span', `${actor.hp} / ${actor.maxHp}`, 'hp-readout'));
      vitality.append(meter);
      if (conditions) card.append(node('small', conditions, 'conditions afflicted'));
      else if (actor.status !== 'alive') card.append(node('small', actor.status, 'conditions'));
      card.append(vitality);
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
      const badge = node('b', uses?.remaining === null ? '∞' : String(uses?.remaining ?? 0), 'uses-badge');
      action.append(icon, node('strong', ability.name), badge,
        node('small', `${effects}${states ? ` · ${states}` : ''}`, 'ability-effects'));
      if (ability.uses !== undefined) {
        const pips = node('span', '', 'pips');
        for (let pip = 0; pip < ability.uses; pip++) {
          const dot = node('i', '', 'pip');
          if ((uses?.remaining ?? 0) > pip) dot.classList.add('filled');
          pips.append(dot);
        }
        action.append(pips);
      }
      abilities.append(action);
    }
    while (abilities.children.length < 4) {
      const empty = node('div', '—', 'empty-ability'); empty.setAttribute('aria-hidden', 'true'); abilities.append(empty);
    }
    const selected = snapshot.content.abilities.find((ability) => ability.id === selectedAbility);
    element('ability-title').textContent = rescueMode ? 'Rescue' : selected?.name ?? (view.phase === 'player' ? 'Choose an ability' : 'Battle finished');
    const usage = selected ? (selected.uses === undefined ? 'cantrip' : `${selected.uses} uses`) : '';
    element('ability-kind').textContent = rescueMode ? 'Recovery action'
      : selected ? `${selected.effects.every((effect) => effect.type === 'damage') ? 'Attack' : 'Ability'} · ${usage}`
        : 'Awaiting selection';
    element<HTMLImageElement>('ability-icon').src = rescueMode ? actionIcon('rescue')
      : selected ? abilityIcon(selected.effects.every((effect) => effect.type === 'heal')) : gemIcon();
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
    const rescue = button('Rescue ally', () => { rescueMode = true; selectedAbility = null; selectedTarget = null; render(); }, view.phase !== 'player', actionIcon('rescue'));
    rescue.setAttribute('aria-pressed', String(rescueMode)); rescue.className = 'secondary';
    const pass = button('Pass turn', () => act({ type: 'pass' }), view.phase !== 'player', actionIcon('pass')); pass.className = 'secondary';
    const attackId = owner?.abilityIds.find((id) => {
      const ability = snapshot.content.abilities.find((entry) => entry.id === id)!;
      const uses = snapshot.uses.find((entry) => entry.actorId === owner.id && entry.abilityId === id);
      return ability.effects.every((effect) => effect.type === 'damage') && uses !== undefined && uses.remaining !== 0;
    });
    const attack = button('Attack', () => { if (attackId) chooseAbility(attackId); }, view.phase !== 'player' || !attackId, actionIcon('attack'));
    attack.setAttribute('aria-pressed', String(!rescueMode && selected?.effects.every((effect) => effect.type === 'damage') === true));
    const skills = button('Abilities', () => { selectedAbility = null; selectedTarget = null; rescueMode = false; render(); }, view.phase !== 'player', actionIcon('ability'));
    skills.setAttribute('aria-pressed', String(!rescueMode && selected !== undefined && selected.effects.some((effect) => effect.type !== 'damage')));
    const defend = button('Defend', () => {}, true, actionIcon('defend')); defend.title = 'Not implemented in the current combat engine';
    const items = button('Items', () => {}, true, actionIcon('items')); items.title = 'Not implemented in the current combat engine';
    element('action-list').replaceChildren(attack, skills, defend, items, rescue, pass);
    element('commands').replaceChildren(confirm);
    element('target-summary').textContent = selectedTarget ? `Selected target: ${selectedTarget}` : 'No target selected';
    scene.present(view, selectedTarget);
    alignTargetCards(game.canvas);
    if (feedback) {
      if (feedback.turnChanged) {
        const at = revision;
        const timer = setTimeout(() => { timers.delete(timer); if (!disposed && revision === at) animateCarousel(); }, 180);
        timers.add(timer);
      }
      for (const entry of feedback.deltas) {
        const card = document.getElementById(`target-${entry.actorId}`);
        card?.classList.remove('hit');
        if (card) { void card.offsetWidth; card.classList.add('hit'); }
        floatOn(entry.actorId, entry.delta > 0 ? `+${entry.delta}` : String(entry.delta), entry.delta > 0 ? 'heal' : 'damage');
        scene.react(entry.actorId, entry.delta > 0 ? 'heal' : 'hit');
      }
      for (const actorId of feedback.misses) {
        if (feedback.deltas.some((entry) => entry.actorId === actorId)) continue;
        floatOn(actorId, 'Miss', 'miss');
        scene.react(actorId, 'miss');
      }
    }
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }
  log.replaceChildren(); element('floaters').replaceChildren();
  element('latest-event').textContent = ''; element('message').textContent = '';
  record(view.events); render();
  return { dispose, present(next: BattleView): void {
    if (disposed) return;
    generation++; busy = false; view = next;
    selectedAbility = null; selectedTarget = null; rescueMode = false;
    record(view.events); render();
  } };
}
