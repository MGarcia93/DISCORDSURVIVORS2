import type { RunResources } from '../../src/integration/campaignBattle.js';
import type { AppScreen } from '../app/shell.js';

/** Presentation only: opening and leaving never recover resources. */
export function openRestScreen(root: HTMLElement, options: {
  readonly resources: RunResources;
  readonly confirm: () => Promise<{ readonly ok: boolean; readonly message?: string }>;
  readonly cancel: () => void;
}): AppScreen {
  const lifetime = new AbortController();
  const section = document.createElement('section');
  section.className = 'app-result';
  section.dataset.testid = 'rest-screen';
  const heading = document.createElement('h1');
  heading.textContent = 'Stage rest';
  const detail = document.createElement('p');
  detail.textContent = 'Confirm to fully restore the health and ability uses of surviving sheets, then continue. Dead sheets remain dead.';
  const list = document.createElement('ul');
  for (const sheet of options.resources) {
    const row = document.createElement('li');
    row.textContent = sheet.status === 'dead' ? `${sheet.sheetId}: dead — no recovery`
      : `${sheet.sheetId}: ${sheet.hp}/${sheet.maxHp} → ${sheet.maxHp}/${sheet.maxHp} HP; all limited uses restored`;
    list.append(row);
  }
  const confirm = document.createElement('button');
  confirm.type = 'button';
  confirm.textContent = 'Rest and continue';
  confirm.dataset.testid = 'rest-confirm';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Return to menu without resting';
  cancel.dataset.testid = 'rest-cancel';
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  let pending = false;
  confirm.addEventListener('click', async () => {
    if (pending || lifetime.signal.aborted) return;
    pending = true;
    confirm.disabled = true;
    cancel.disabled = true;
    try {
      const result = await options.confirm();
      if (!lifetime.signal.aborted && !result.ok) message.textContent = result.message ?? 'Rest could not be confirmed';
    } catch (error) {
      if (!lifetime.signal.aborted) message.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      if (!lifetime.signal.aborted) { pending = false; confirm.disabled = false; cancel.disabled = false; }
    }
  }, { signal: lifetime.signal });
  cancel.addEventListener('click', () => { if (!pending) options.cancel(); }, { signal: lifetime.signal });
  section.append(heading, detail, list, confirm, cancel, message);
  root.replaceChildren(section);
  return { dispose() { lifetime.abort(); section.remove(); } };
}
