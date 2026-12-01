import './style.css';
import './campaign/map.css';
import './narrative/dialogue.css';
import './app/app.css';
import { startApplication } from './app/app.js';
import { createGameViewport } from './gameViewport.js';

const root = document.getElementById('app-screen');
const battle = document.getElementById('battle-view');
if (!root || !battle) throw new Error('Missing application shell elements');
const viewport = createGameViewport([battle, root]);
const application = startApplication(root, battle);
window.addEventListener('pagehide', () => { application.dispose(); viewport.dispose(); }, { once: true });
