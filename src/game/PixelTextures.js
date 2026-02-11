import * as THREE from 'three';

const _cache = {};

function _createCanvas(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  // fill white base
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 16, 16);
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function _gray(ctx, v) {
  return `rgb(${v},${v},${v})`;
}

function _px(ctx, x, y, v) {
  ctx.fillStyle = _gray(ctx, v);
  ctx.fillRect(x, y, 1, 1);
}

const _generators = {
  stone(ctx) {
    // brick mortar lines + noise
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const noise = 240 + Math.floor(Math.random() * 16);
        _px(ctx, x, y, noise);
      }
    }
    // horizontal mortar rows
    for (const row of [0, 5, 10, 15]) {
      for (let x = 0; x < 16; x++) _px(ctx, x, row, 200 + Math.floor(Math.random() * 15));
    }
    // vertical mortar — offset by row section
    for (let x = 0; x < 16; x += 4) {
      for (let y = 1; y < 5; y++) _px(ctx, x, y, 205 + Math.floor(Math.random() * 15));
    }
    for (let x = 2; x < 16; x += 4) {
      for (let y = 6; y < 10; y++) _px(ctx, x, y, 205 + Math.floor(Math.random() * 15));
    }
    for (let x = 0; x < 16; x += 4) {
      for (let y = 11; y < 15; y++) _px(ctx, x, y, 205 + Math.floor(Math.random() * 15));
    }
  },

  metal(ctx) {
    // base with subtle noise
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 245 + Math.floor(Math.random() * 11));
      }
    }
    // horizontal scratch lines
    for (const row of [3, 7, 11]) {
      for (let x = 0; x < 16; x++) {
        if (Math.random() > 0.3) _px(ctx, x, row, 220 + Math.floor(Math.random() * 15));
      }
    }
    // rivet dots
    for (const [rx, ry] of [[2,2],[13,2],[2,13],[13,13],[7,7],[8,8]]) {
      _px(ctx, rx, ry, 200);
    }
    // subtle hash marks
    for (let i = 0; i < 8; i++) {
      const hx = Math.floor(Math.random() * 16);
      const hy = Math.floor(Math.random() * 16);
      _px(ctx, hx, hy, 225 + Math.floor(Math.random() * 10));
    }
  },

  bone(ctx) {
    // base aged surface
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 245 + Math.floor(Math.random() * 11));
      }
    }
    // thin crack lines at angles
    for (let i = 0; i < 3; i++) {
      let cx = Math.floor(Math.random() * 12);
      let cy = Math.floor(Math.random() * 12);
      for (let s = 0; s < 5; s++) {
        _px(ctx, cx & 15, cy & 15, 210 + Math.floor(Math.random() * 15));
        cx += Math.random() > 0.5 ? 1 : 0;
        cy += 1;
      }
    }
    // aged spots
    for (let i = 0; i < 10; i++) {
      _px(ctx, Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 220 + Math.floor(Math.random() * 11));
    }
  },

  wood(ctx) {
    // base wood tone
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 242 + Math.floor(Math.random() * 14));
      }
    }
    // vertical grain lines every 3-4px
    for (let x = 0; x < 16; x += 3 + (x % 2)) {
      for (let y = 0; y < 16; y++) {
        _px(ctx, x, y, 220 + Math.floor(Math.random() * 15));
      }
    }
    // knot circles
    for (const [kx, ky] of [[5, 8], [12, 4]]) {
      _px(ctx, kx, ky, 210);
      _px(ctx, kx+1, ky, 215);
      _px(ctx, kx, ky+1, 215);
      _px(ctx, kx-1, ky, 218);
    }
  },

  fabric(ctx) {
    // alternating row weave (checkerboard-like)
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = ((x + y) % 2 === 0) ? 240 : 255;
        _px(ctx, x, y, v);
      }
    }
  },

  gold(ctx) {
    // base gold shine
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 245 + Math.floor(Math.random() * 11));
      }
    }
    // diagonal sparkle pattern
    for (let i = 0; i < 16; i++) {
      _px(ctx, i, i, 255);
      _px(ctx, 15 - i, i, 255);
    }
    // engrave lines
    for (let x = 0; x < 16; x += 5) {
      for (let y = 0; y < 16; y++) {
        _px(ctx, x, y, 225 + Math.floor(Math.random() * 10));
      }
    }
  },

  sand(ctx) {
    // random pixel scatter
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 235 + Math.floor(Math.random() * 21));
      }
    }
  },

  scales(ctx) {
    // diamond/hex scale edges
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        // create diamond pattern
        const cx = (x % 4) - 2;
        const cy = (y % 4) - 2;
        const shifted = (Math.floor(y / 4) % 2) * 2;
        const sx = ((x + shifted) % 4) - 2;
        const onEdge = Math.abs(sx) + Math.abs(cy) >= 2;
        _px(ctx, x, y, onEdge ? (210 + Math.floor(Math.random() * 11)) : 255);
      }
    }
  },

  dark(ctx) {
    // very subtle variation
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 245 + Math.floor(Math.random() * 11));
      }
    }
    // wear marks
    for (let i = 0; i < 6; i++) {
      _px(ctx, Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 235);
    }
  },

  glow(ctx) {
    // mostly bright with sparkle dots
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, 250 + Math.floor(Math.random() * 6));
      }
    }
    // sparkle dots
    for (let i = 0; i < 8; i++) {
      _px(ctx, Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 255);
    }
  },

  wrap(ctx) {
    // horizontal stripe bands with cross-hatch
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        // horizontal bands every 3 rows
        const band = (y % 3 === 0) ? 225 : 250;
        // cross-hatch on alternating columns
        const hatch = (x % 4 === 0 && y % 3 !== 0) ? -10 : 0;
        _px(ctx, x, y, band + hatch + Math.floor(Math.random() * 6));
      }
    }
  },

  default(ctx) {
    // subtle dithering (checkerboard 248/255)
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        _px(ctx, x, y, ((x + y) % 2 === 0) ? 248 : 255);
      }
    }
  },
};

export function getPixelTexture(type) {
  if (_cache[type]) return _cache[type];
  const gen = _generators[type] || _generators['default'];
  const tex = _createCanvas(gen);
  _cache[type] = tex;
  return tex;
}

export function pixelMat(color, type, opts) {
  return new THREE.MeshLambertMaterial({
    color,
    map: getPixelTexture(type || 'default'),
    flatShading: true,
    ...opts,
  });
}
