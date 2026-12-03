import './cinematic/cinematic.css';
import { openCinematicScreen } from './cinematic/screen';
import { prologueSceneOne } from './cinematic/prologueScene';
import type { CinematicScreen } from './cinematic/screen';

/** Development page for visual approval of the prologue staging only. */
const root = document.querySelector<HTMLElement>('#cinematic-root');
const status = document.querySelector<HTMLElement>('#cinematic-status');
const restart = document.querySelector<HTMLButtonElement>('#cinematic-restart');
if (!root || !status || !restart) throw new Error('Cinematic preview host is missing');

let screen: CinematicScreen | null = null;

function start(): void {
  screen?.dispose();
  status!.textContent = '';
  screen = openCinematicScreen(root!, prologueSceneOne, {
    onFinish(result) {
      status!.textContent = result === 'completed' ? 'Escena terminada.'
        : result === 'skipped' ? 'Escena salteada.' : 'La escena falló.';
      restart!.hidden = false;
    },
  });
}

restart.addEventListener('click', start);
start();
