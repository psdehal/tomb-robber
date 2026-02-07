import { Game } from './game/Game.js';

const game = new Game();

function loop() {
  requestAnimationFrame(loop);
  game.update();
}

loop();
