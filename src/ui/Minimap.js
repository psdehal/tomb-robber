import { CONFIG } from '../config.js';

export class Minimap {
  constructor() {
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.visible = false;
  }

  show() {
    this.canvas.style.display = 'block';
    this.visible = true;
  }

  hide() {
    this.canvas.style.display = 'none';
    this.visible = false;
  }

  update(dungeon, player, testMode) {
    if (!this.visible) return;

    const ctx = this.ctx;
    const C = CONFIG.MINIMAP_CELL;
    const W = dungeon.grid[0] ? dungeon.grid[0].length : CONFIG.GRID_W;
    const H = dungeon.grid.length;

    // resize canvas to fit
    const cw = W * C + 8;
    const ch = H * C + 8;
    this.canvas.width = cw;
    this.canvas.height = ch;
    this.canvas.style.width = cw + 'px';
    this.canvas.style.height = ch + 'px';

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#1a0f00';
    ctx.fillRect(0, 0, cw, ch);

    const fragments = player.mapFragments;

    for (let gy = 0; gy < H; gy++) {
      for (let gx = 0; gx < W; gx++) {
        const room = dungeon.grid[gy] && dungeon.grid[gy][gx];
        if (!room) continue;

        // Show room if explored or if player has enough map fragments
        const revealed = room.explored || fragments >= 2;
        const partialReveal = fragments >= 1 && !room.explored;

        if (!revealed && !partialReveal) continue;

        const x = 4 + gx * C;
        const y = 4 + gy * C;

        // room fill color
        if (room.explored) {
          switch (room.type) {
            case 'entrance': ctx.fillStyle = '#4488cc'; break;
            case 'boss':     ctx.fillStyle = '#cc3333'; break;
            case 'miniboss': ctx.fillStyle = '#cc6633'; break;
            case 'loot':     ctx.fillStyle = '#ccaa33'; break;
            case 'trap':     ctx.fillStyle = '#aa5533'; break;
            default:         ctx.fillStyle = '#887755'; break;
          }
        } else {
          ctx.fillStyle = '#44332266';
        }

        ctx.fillRect(x + 1, y + 1, C - 2, C - 2);

        // doors
        ctx.fillStyle = room.explored ? '#554422' : '#33221166';
        if (room.doors.north) ctx.fillRect(x + C / 2 - 2, y - 1, 4, 3);
        if (room.doors.south) ctx.fillRect(x + C / 2 - 2, y + C - 2, 4, 3);
        if (room.doors.east)  ctx.fillRect(x + C - 2, y + C / 2 - 2, 3, 4);
        if (room.doors.west)  ctx.fillRect(x - 1, y + C / 2 - 2, 3, 4);

        // icons for explored rooms
        if (room.explored) {
          ctx.font = '8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fff';
          const cx = x + C / 2;
          const cy = y + C / 2;
          switch (room.type) {
            case 'loot':     ctx.fillText('$', cx, cy); break;
            case 'trap':     ctx.fillText('!', cx, cy); break;
            case 'miniboss': ctx.fillText('M', cx, cy); break;
            case 'boss':     ctx.fillText('B', cx, cy); break;
            case 'entrance': ctx.fillText('E', cx, cy); break;
          }
        }
      }
    }

    // test mode — boss room indicator (pulsing red border)
    if (testMode) {
      const pulse = Math.sin(Date.now() * 0.005) * 0.5 + 0.5;
      const alpha = (0.5 + pulse * 0.5).toFixed(2);
      ctx.strokeStyle = `rgba(255, 50, 50, ${alpha})`;
      ctx.lineWidth = 2;
      for (let gy = 0; gy < H; gy++) {
        for (let gx = 0; gx < W; gx++) {
          const room = dungeon.grid[gy] && dungeon.grid[gy][gx];
          if (!room) continue;
          if (room.type === 'boss' || room.type === 'sobek_boss') {
            const x = 4 + gx * C;
            const y = 4 + gy * C;
            ctx.strokeRect(x, y, C, C);
          }
        }
      }
    }

    // player dot
    const pgx = Math.round(player.mesh.position.x / CONFIG.ROOM_SIZE);
    const pgy = Math.round(player.mesh.position.z / CONFIG.ROOM_SIZE);
    const px = 4 + pgx * C + C / 2;
    const py = 4 + pgy * C + C / 2;
    ctx.fillStyle = '#44ff44';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
