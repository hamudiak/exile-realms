import './style.css';
import { GameEngine } from './game/engine';
import { GameUI } from './game/ui';

const gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const overlayCanvas = document.getElementById('overlay-canvas') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;

const engine = new GameEngine(gameCanvas, overlayCanvas, minimapCanvas);
new GameUI(engine);
