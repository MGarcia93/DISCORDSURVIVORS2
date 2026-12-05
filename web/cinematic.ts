import './style.css';
import './narrative/dialogue.css';
import './cinematic/cinematic.css';
import { cinematic } from './cinematic/play';
import type { PlaybackHandle } from './cinematic/play';

/** Development page for any authored scene, addressed by id. */
const root = document.querySelector<HTMLElement>('#cinematic-root');
const status = document.querySelector<HTMLElement>('#cinematic-status');
const restart = document.querySelector<HTMLButtonElement>('#cinematic-restart');
if (!root || !status || !restart) throw new Error('Cinematic preview host is missing');

const entry = cinematic.resolve(new URLSearchParams(location.search).get('scene'));
const heading = document.querySelector<HTMLElement>('.cinematic-preview-bar p');
if (heading) heading.textContent = entry.label;
document.title = `Discord Survivors 2 — ${entry.label}`;
const back = document.createElement('a');
back.href = '/dev/cinematics.html';
back.textContent = 'Volver al dev';
back.style.cssText = 'margin-left: 12px; color: inherit; opacity: .7; font-size: .8rem;';
document.querySelector('.cinematic-preview-bar')?.append(back);

let screen: PlaybackHandle | null = null;

function start(): void {
  screen?.dispose();
  status!.textContent = '';
  restart!.hidden = true;
  screen = cinematic.play(entry.id, root!, {
    onFinish(result) {
      status!.textContent = result === 'completed' ? 'Escena terminada.'
        : result === 'skipped' ? 'Escena salteada.' : 'La escena falló.';
      restart!.hidden = false;
    },
  });
}

restart.addEventListener('click', start);
start();
