/**
 * Chibi fighters and add-on weapons drawn to match the character sheets.
 * Loaded in the browser before game.js. Exposes window.Fighters.
 */
(function attachFighters() {
  const PALETTES = {
    "cobra:emerald": { skin: "#4fae3a", skinDark: "#2f7a2c", hood: "#3c9634", belly: "#e6dc8a", gold: "#f0c14a", eye: "#fde047" },
    "orc:forest": {
      skin: "#7dae3a",
      skinDark: "#4e7a24",
      hair: "#24160f",
      fur: "#6d4330",
      furDark: "#3e2618",
      bone: "#f0ddb0",
      metal: "#e1b23a",
      eye: "#1a120c",
      wrap: "#5a3824",
      extra: "#c8e07a",
    },
    "orc:frost": {
      skin: "#8eb4e0",
      skinDark: "#5d7eab",
      hair: "#f4f7fb",
      fur: "#d7e6f4",
      furDark: "#8eabca",
      bone: "#f7fbff",
      metal: "#e2b84a",
      eye: "#163e86",
      wrap: "#3d5168",
      extra: "#7fd4ff",
    },
    "asura:royal": {
      skin: "#d4924a",
      skinDark: "#8d5a28",
      hair: "#1a120e",
      cloth: "#6a32a4",
      clothDark: "#3c1868",
      gold: "#f0c14a",
      gem: "#e4333a",
      eye: "#f2c94c",
      trim: "#ffe08a",
      flame: null,
    },
    "asura:inferno": {
      skin: "#6e3838",
      skinDark: "#3a1c1c",
      hair: "#14080c",
      cloth: "#1a1014",
      clothDark: "#0c080a",
      gold: "#c42828",
      gem: "#ff3a22",
      eye: "#ff3a22",
      trim: "#ff5a32",
      flame: "#ff3a18",
    },
    "minotaur:hide": {
      fur: "#8d552c",
      furDark: "#5c3418",
      hair: "#4a2c16",
      horn: "#f4e7c8",
      nose: "#e6a828",
      cloth: "#6b3a28",
      belt: "#c4a05a",
      buckle: "#e6b423",
      eye: "#1a120c",
      accent: "#c45a3a",
    },
    "minotaur:corrupt": {
      fur: "#3a3a42",
      furDark: "#1c1c22",
      hair: "#141418",
      horn: "#f4efe6",
      nose: "#e0a020",
      cloth: "#8a1830",
      belt: "#2a2a30",
      buckle: "#eceff4",
      eye: "#ff2a2a",
      accent: "#ff3a3a",
    },
    "minotaur:frost": {
      fur: "#d5e6f4",
      furDark: "#7f9db8",
      hair: "#4d6d90",
      horn: "#f7f4ee",
      nose: "#e0a020",
      cloth: "#c5d8ea",
      belt: "#3a4558",
      buckle: "#e7f2fb",
      eye: "#1a6ad4",
      accent: "#7fd4ff",
    },
  };

  const WEAPON_INK = {
    forest: { wood: "#6b4226", woodDark: "#3e2616", metal: "#cfd3da", spike: "#f4efe4", accent: "#e1b23a", gem: "#e1b23a" },
    frost: { wood: "#6a543c", woodDark: "#3d3428", metal: "#e7f3fb", spike: "#ffffff", accent: "#7fd4ff", gem: "#7fd4ff" },
    royal: { wood: "#4a2868", woodDark: "#2a143c", metal: "#f0c14a", spike: "#fff1c2", accent: "#7a3cff", gem: "#e4333a" },
    inferno: { wood: "#2a1214", woodDark: "#14080a", metal: "#3a3a42", spike: "#ff5a32", accent: "#ff2a18", gem: "#ff3a22" },
    hide: { wood: "#6b4226", woodDark: "#3e2616", metal: "#d5dbe3", spike: "#f6f7f8", accent: "#c45a3a", gem: "#e23b3b" },
    corrupt: { wood: "#3a2428", woodDark: "#1a1014", metal: "#4a4a52", spike: "#ff4a4a", accent: "#ff2a2a", gem: "#ff1e1e" },
  };

  const spriteCache = new Map();

  function paletteFor(body, color) {
    return PALETTES[`${body}:${color}`] || PALETTES["orc:forest"];
  }

  function inkFor(color) {
    return WEAPON_INK[color] || WEAPON_INK.forest;
  }

  function px(g, x, y, w, h, color) {
    if (!color) return;
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** World units per art pixel; matches the game's half-resolution pixel buffer. */
  const ART_PX = 2;
  /** Shared on-screen height for every fighter; matches PLAYER_DRAW_H in game.js. */
  const FIGHTER_DRAW_H = 72;
  /** Weapons stay shorter than the shortest fighter, Funus at 60. */
  const WEAPON_MAX_DRAW = 52;
  const OUTLINE = [24, 20, 30];

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    return a.map((v, i) => Math.round(v + (b[i] - v) * t));
  }

  /**
   * Rasterizes rounded shapes onto a coarse grid with hard edges, so silhouettes
   * curve while every cell stays a crisp square pixel.
   */
  function pixelArt(w, h, ox = 0, oy = 0) {
    const cells = new Array(w * h).fill(null);

    function fill(color, inside, flat) {
      const base = rgb(color);
      const light = mix(base, [255, 250, 235], 0.28);
      const dark = mix(base, [30, 16, 40], 0.3);
      const at = (x, y) => inside(x + 0.5 - ox, y + 0.5 - oy);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (!at(x, y)) continue;
          let c = base;
          if (!flat) {
            if (!at(x, y + 1) || !at(x - 1, y + 1)) c = dark;
            else if (!at(x, y - 1) || !at(x + 1, y - 1)) c = light;
          }
          cells[y * w + x] = c;
        }
      }
    }

    const api = {
      /** Ellipse centered at (cx, cy). */
      oval(cx, cy, rx, ry, color, flat) {
        fill(color, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, flat);
        return api;
      },
      /** Rounded box with corner radius r. */
      box(x0, y0, bw, bh, r, color, flat) {
        fill(
          color,
          (x, y) => {
            if (x < x0 || x > x0 + bw || y < y0 || y > y0 + bh) return false;
            const dx = Math.max(x0 + r - x, 0, x - (x0 + bw - r));
            const dy = Math.max(y0 + r - y, 0, y - (y0 + bh - r));
            return dx * dx + dy * dy <= r * r;
          },
          flat
        );
        return api;
      },
      /** Tapered stroke from (x1, y1) radius r1 to (x2, y2) radius r2. */
      limb(x1, y1, x2, y2, r1, r2, color, flat) {
        const vx = x2 - x1;
        const vy = y2 - y1;
        const len2 = vx * vx + vy * vy || 1;
        fill(
          color,
          (x, y) => {
            const t = Math.max(0, Math.min(1, ((x - x1) * vx + (y - y1) * vy) / len2));
            const r = r1 + (r2 - r1) * t;
            return (x - x1 - vx * t) ** 2 + (y - y1 - vy * t) ** 2 <= r * r;
          },
          flat
        );
        return api;
      },
      poly(points, color, flat) {
        fill(
          color,
          (x, y) => {
            let hit = false;
            for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
              const [xi, yi] = points[i];
              const [xj, yj] = points[j];
              if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
            }
            return hit;
          },
          flat
        );
        return api;
      },
      dot(x, y, color, dw = 1, dh = 1) {
        const c = rgb(color);
        for (let j = 0; j < dh; j += 1) {
          for (let i = 0; i < dw; i += 1) {
            const cx = Math.floor(x) + i + ox;
            const cy = Math.floor(y) + j + oy;
            if (cx >= 0 && cy >= 0 && cx < w && cy < h) cells[cy * w + cx] = c;
          }
        }
        return api;
      },
      toCanvas() {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const g = canvas.getContext("2d");
        const img = g.createImageData(w, h);
        const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x] : null);
        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            let c = get(x, y);
            if (!c) {
              const near = get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1);
              if (near) c = mix(OUTLINE, near, 0.15);
            }
            if (c) img.data.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
          }
        }
        g.putImageData(img, 0, 0);
        return canvas;
      },
    };
    return api;
  }

  // Fighters face right on a 32 x 38 grid, feet near y = 36.

  /** Walk cycle: left foot up, both down, right foot up, both down. */
  const WALK_CYCLE = [
    { back: 1, front: 0 },
    { back: 0, front: 0 },
    { back: 0, front: 1 },
    { back: 0, front: 0 },
  ];
  const STAND = { back: 0, front: 0, still: true };

  /** Foot and arm offsets in art pixels for one side of the current pose. */
  function step(pose, side) {
    if (pose.still) return { dx: 0, dy: 0, arm: 0, lift: 0 };
    const up = pose[side];
    const other = pose[side === "back" ? "front" : "back"];
    return { dx: up * 1.5, dy: -up * 3.5, arm: other * 2 - up, lift: -other * 2 };
  }

  function drawOrc(a, pal, pose = STAND) {
    const L = step(pose, "back");
    const R = step(pose, "front");
    const frost = pal.hair === "#f4f7fb";
    a.limb(12, 28, 11 + L.dx, 34 + L.dy, 2.8, 2.6, pal.skinDark);
    a.box(8 + L.dx, 32 + L.dy, 7, 5, 2, pal.wrap);
    a.limb(20, 28, 21 + R.dx, 34 + R.dy, 2.8, 2.6, pal.skin);
    a.box(18 + R.dx, 32 + R.dy, 7, 5, 2, pal.wrap);
    a.limb(9, 20, 7 + L.arm, 26 + L.lift, 3, 2.6, pal.skinDark);
    a.oval(7 + L.arm, 27 + L.lift, 2.8, 2.6, pal.skinDark);
    a.oval(16, 23, 8.5, 7, pal.skin);
    a.poly([[8, 26], [24, 26], [24, 30], [21, 32], [18, 30], [16, 32], [13, 30], [11, 32], [8, 30]], pal.fur);
    a.box(8, 25, 16, 2, 0, pal.furDark, true);
    a.oval(17, 26, 2.4, 2.2, pal.bone);
    a.dot(16, 26, pal.furDark).dot(18, 26, pal.furDark);
    a.oval(16, 18, 10, 3, pal.fur);
    a.limb(10, 18, 8, 14, 1.6, 0.5, pal.bone);
    a.limb(23, 20, 25 + R.arm, 26 + R.lift, 3, 2.6, pal.skin);
    a.box(22 + R.arm / 2, 23 + R.lift / 2, 6, 2, 0, pal.wrap, true);
    a.oval(25.5 + R.arm, 27 + R.lift, 3, 2.8, pal.skin);
    a.poly([[10, 9], [5, 8], [10, 14]], pal.skin);
    a.box(9, 5, 16, 14, 5, pal.skin);
    a.box(11, 13, 15, 6, 3, pal.skin);
    a.oval(16, 5.5, 7, 2.5, pal.hair);
    a.limb(15, 5, 12, 2.5, 2.4, 1.2, pal.hair);
    a.limb(12, 2.8, 8, 6, 1.4, 0.6, pal.hair);
    a.dot(13, 9, pal.hair, 4).dot(20, 9, pal.hair, 4);
    a.dot(14, 10, "#f4f7ea", 3, 2).dot(20, 10, "#f4f7ea", 3, 2);
    a.dot(16, 10, pal.eye, 1, 2).dot(22, 10, pal.eye, 1, 2);
    a.dot(18, 12, pal.skinDark, 2);
    a.dot(14, 15, "#3a1a18", 9);
    a.dot(14, 13, pal.bone).dot(14, 14, pal.bone, 2).dot(14, 15, pal.bone, 2);
    a.dot(23, 13, pal.bone).dot(22, 14, pal.bone, 2).dot(22, 15, pal.bone, 2);
    a.dot(8, 12, pal.metal, 1, 2);
    if (frost) a.dot(11, 21, pal.extra, 2).dot(12, 22, pal.extra).dot(20, 21, pal.extra, 2);
    else a.dot(13, 22, pal.skinDark, 3).dot(18, 22, pal.skinDark, 3);
  }

  function drawAsura(a, pal, pose = STAND) {
    const L = step(pose, "back");
    const R = step(pose, "front");
    if (pal.flame) {
      a.limb(7, 33, 4, 24, 2.6, 0.5, pal.flame, true);
      a.limb(25, 33, 28, 24, 2.6, 0.5, pal.flame, true);
      a.limb(7, 34, 6, 29, 1.4, 0.5, "#ffb020", true);
      a.limb(25, 34, 26, 29, 1.4, 0.5, "#ffb020", true);
    }
    a.limb(12, 21, 6, 18, 1.6, 1.4, pal.skinDark);
    a.limb(6, 18, 3, 15, 1.4, 1.6, pal.skinDark);
    a.limb(12, 24, 6, 25, 1.6, 1.4, pal.skinDark);
    a.limb(6, 25, 3, 22, 1.4, 1.6, pal.skinDark);
    a.limb(20, 21, 26, 18, 1.6, 1.4, pal.skin);
    a.limb(26, 18, 29, 15, 1.4, 1.6, pal.skin);
    a.limb(20, 24, 26, 25, 1.6, 1.4, pal.skin);
    a.limb(26, 25, 29, 22, 1.4, 1.6, pal.skin);
    a.dot(4, 16, pal.gold, 1, 2).dot(4, 23, pal.gold, 1, 2).dot(27, 16, pal.gold, 1, 2).dot(27, 23, pal.gold, 1, 2);
    const ldx = L.dx * 0.75;
    const rdx = R.dx * 0.75;
    a.limb(13, 31, 13 + ldx, 35 + L.dy * 0.7, 2, 1.8, pal.skinDark);
    a.box(11 + ldx, 35 + L.dy * 0.7, 5, 2, 0, pal.gold);
    a.limb(19, 31, 19 + rdx, 35 + R.dy * 0.7, 2, 1.8, pal.skin);
    a.box(17 + rdx, 35 + R.dy * 0.7, 5, 2, 0, pal.gold);
    a.poly([[10, 19], [22, 19], [20, 28], [12, 28]], pal.skin);
    a.oval(16, 21, 6.5, 3, pal.skin);
    a.dot(16, 22, pal.skinDark, 1, 4);
    const hem = pose.still ? 0 : 2.5;
    a.poly([[11, 27], [21, 27], [23, 33 - hem], [16, 34 - hem], [9, 33 - hem]], pal.cloth);
    a.poly([[15, 28], [18, 28], [18, 34 - hem], [16.5, 35 - hem], [15, 34 - hem]], pal.clothDark);
    a.box(11, 26, 10, 2, 0, pal.gold);
    a.dot(16, 26, pal.gem, 2, 2);
    a.dot(12, 19, pal.gold, 2).dot(14, 20, pal.gold, 5).dot(19, 19, pal.gold, 2);
    a.limb(11, 21, 9 + L.arm, 26 + L.lift, 1.7, 1.5, pal.skinDark);
    a.limb(21, 21, 23 + R.arm, 26 + R.lift, 1.7, 1.5, pal.skin);
    a.oval(9 + L.arm, 27.5 + L.lift, 1.8, 1.8, pal.skinDark);
    a.oval(23 + R.arm, 27.5 + R.lift, 1.8, 1.8, pal.skin);
    a.dot(8 + L.arm, 25 + L.lift, pal.gold, 3).dot(21 + R.arm, 25, pal.gold, 3);
    a.box(10, 7, 13, 12, 5, pal.skin);
    a.poly([[10, 13], [13, 16], [21, 16], [23, 13], [23, 16], [18, 21], [16, 21], [10, 16]], pal.hair);
    a.dot(15, 16, pal.skinDark, 4);
    a.dot(13, 12, "#fff6d8", 3, 2).dot(19, 12, "#fff6d8", 3, 2);
        a.dot(15, 12, pal.eye, 1, 2).dot(21, 12, pal.eye, 1, 2);
    a.dot(13, 11, pal.hair, 3).dot(19, 11, pal.hair, 3);
    a.poly([[10, 10], [10, 5], [13, 7], [16.5, 1], [20, 7], [23, 5], [23, 10]], pal.gold);
    a.dot(16, 6, pal.gem, 2, 3);
    a.dot(10, 9, pal.trim, 13);
  }

  function drawMinotaur(a, pal, pose = STAND) {
    const L = step(pose, "back");
    const R = step(pose, "front");
    a.limb(9, 27, 4, 30, 1.2, 0.8, pal.furDark);
    a.oval(4, 31, 1.8, 2, pal.hair);
    a.limb(12, 29, 11 + L.dx, 34 + L.dy, 3, 2.5, pal.furDark);
    a.box(8 + L.dx, 34 + L.dy, 7, 3, 1, pal.hair);
    a.limb(20, 29, 21 + R.dx, 34 + R.dy, 3, 2.5, pal.fur);
    a.box(18 + R.dx, 34 + R.dy, 7, 3, 1, pal.hair);
    a.limb(8, 21, 6 + L.arm, 27 + L.lift, 3.2, 2.8, pal.furDark);
    a.oval(16, 23, 9, 7, pal.fur);
    a.poly([[9, 27], [23, 27], [22, 31], [18, 33], [14, 33], [10, 31]], pal.cloth);
    a.box(8, 26, 16, 2, 0, pal.belt, true);
    a.box(15, 25, 4, 4, 1, pal.buckle);
    a.limb(24, 21, 26 + R.arm, 27 + R.lift, 3.2, 2.8, pal.fur);
    a.box(23 + R.arm / 2, 25 + R.lift / 2, 6, 2, 0, pal.belt, true);
    a.oval(26 + R.arm, 28.5 + R.lift, 3, 2.6, pal.fur);
    const tip = pal.accent === "#ff3a3a" ? pal.accent : pal.horn;
    a.limb(11, 10, 6, 9, 2.4, 2, pal.horn);
    a.limb(6, 9, 4, 5, 2, 1.3, pal.horn);
    a.limb(4, 5, 5, 2.5, 1.3, 0.5, tip);
    a.limb(22, 10, 26, 9, 2.4, 2, pal.horn);
    a.limb(26, 9, 28, 5, 2, 1.3, pal.horn);
    a.limb(28, 5, 27, 2.5, 1.3, 0.5, tip);
    a.box(9, 6, 15, 14, 6, pal.fur);
    a.oval(16, 6.5, 6, 2.6, pal.hair);
    a.limb(15, 7, 16, 10, 2, 0.5, pal.hair);
    a.dot(12, 11, "#f7f3ea", 3, 2).dot(20, 11, "#f7f3ea", 3, 2);
    a.dot(14, 11, pal.eye, 1, 2).dot(22, 11, pal.eye, 1, 2);
    a.dot(12, 10, pal.hair, 3).dot(20, 10, pal.hair, 3);
    a.oval(18, 16.5, 6, 3.6, pal.accent === "#7fd4ff" ? "#9fb8d4" : pal.fur === "#3a3a42" ? "#6a6470" : "#c48a5a");
    a.dot(15, 15, "#1a120c", 2).dot(20, 15, "#1a120c", 2);
    a.dot(16, 17, pal.nose).dot(20, 17, pal.nose).dot(16, 18, pal.nose, 5);
    if (pal.accent !== "#c45a3a") a.dot(11, 21, pal.accent, 2).dot(12, 22, pal.accent, 2).dot(20, 22, pal.accent, 2);
    else a.dot(12, 23, pal.furDark, 3).dot(18, 23, pal.furDark, 3);
  }

  function drawCobra(a, pal, pose = STAND) {
    const L = step(pose, "back");
    const R = step(pose, "front");
    const sway = L.dx - R.dx;
    // Tail trailing behind, then the coiled base.
    a.limb(12, 33, 5, 34, 3, 2.2, pal.skinDark);
    a.limb(5, 34, 1 + sway, 30 - Math.abs(sway), 2.2, 1, pal.skinDark);
    a.limb(1 + sway, 30 - Math.abs(sway), 2 + sway, 27 - Math.abs(sway), 1, 0.5, pal.skinDark);
    a.limb(11, 21, 8 + L.arm, 26 + L.lift, 2.4, 2, pal.skinDark);
    a.oval(8 + L.arm, 27 + L.lift, 2.4, 2.3, pal.skinDark);
    a.limb(16, 20, 17, 27, 5.5, 4.5, pal.skin);
    a.limb(17, 27, 14 - sway, 32, 4.5, 4.5, pal.skin);
    a.limb(18, 20, 18.5, 27, 2.6, 2.2, pal.belly);
    a.limb(18.5, 27, 16 - sway, 32, 2.2, 2, pal.belly);
    for (let y = 21; y < 31; y += 3) a.dot(17, y, "#b8a85a", 3);
    a.box(7 - sway, 31, 19, 6, 3, pal.skin);
    a.dot(10 - sway, 33, pal.skinDark, 2, 2).dot(16 - sway, 33, pal.skinDark, 2, 2).dot(21 - sway, 33, pal.skinDark, 2, 2);
    a.box(11.5, 26, 10, 2, 0, pal.gold);
    a.limb(21, 21, 25 + R.arm, 25 + R.lift, 2.5, 2.1, pal.skin);
    a.oval(25.5 + R.arm, 26 + R.lift, 2.6, 2.5, pal.skin);
    // Hood.
    a.poly([[16, 2], [24, 4], [29, 10], [27, 16], [20, 21], [12, 21], [5, 16], [3, 10], [8, 4]], pal.hood);
    a.oval(8, 12, 2.2, 3.2, pal.belly, true);
    a.oval(8, 12, 1, 1.6, "#7a2a1a", true);
    a.oval(26, 11, 1.6, 2.6, pal.belly, true);
    // Head.
    a.oval(17, 10, 7.5, 7, pal.skin);
    a.box(13, 11, 13, 7, 3, pal.skin);
    a.box(14, 16, 10, 2, 1, pal.belly, true);
    a.dot(14, 15, "#3a1a18", 11);
    a.dot(16, 16, "#ffffff", 1, 3).dot(23, 16, "#ffffff", 1, 3);
    a.dot(25, 15, "#ef4444", 5).dot(30, 14, "#ef4444", 2).dot(30, 16, "#ef4444", 2);
    a.dot(13, 9, pal.eye, 4, 3).dot(20, 9, pal.eye, 4, 3);
    a.dot(15, 9, "#1a120c", 1, 3).dot(22, 9, "#1a120c", 1, 3);
    a.dot(12, 7, "#1d4a1c", 2).dot(14, 8, "#1d4a1c", 3).dot(20, 8, "#1d4a1c", 3).dot(23, 7, "#1d4a1c", 2);
    a.dot(17, 4, pal.gold, 2, 3).dot(16, 5, pal.gold, 4);
  }

  const DRAWERS = { cobra: drawCobra, orc: drawOrc, asura: drawAsura, minotaur: drawMinotaur };

  const WALK_FRAME_MS = 120;
  /** Extra side margin so swinging limbs are never clipped. */
  const FIGHTER_PAD = 3;

  function fighterSprite(body, color, frame = -1) {
    const key = `${body}:${color}:${frame}`;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const art = pixelArt(32 + FIGHTER_PAD * 2, 38, FIGHTER_PAD, 0);
    (DRAWERS[body] || drawOrc)(art, paletteFor(body, color), frame < 0 ? STAND : WALK_CYCLE[frame]);
    const canvas = art.toCanvas();
    spriteCache.set(key, canvas);
    return canvas;
  }

  function isAddonCharacter(id) {
    const parsed = window.AddonCatalog && AddonCatalog.parseCharacterId(id);
    return !!(parsed && DRAWERS[parsed.body] && PALETTES[id]);
  }

  function snap(v) {
    return Math.round(v / ART_PX) * ART_PX;
  }

  function drawWorldFighter(ctx, p, characterId, pose) {
    const parsed = AddonCatalog.parseCharacterId(characterId);
    if (!parsed) return;
    const frame = pose.moving ? Math.floor((pose.now || 0) / WALK_FRAME_MS) % WALK_CYCLE.length : -1;
    const sprite = fighterSprite(parsed.body, parsed.color, frame);
    const fac = pose.facing || p.facing || 1;
    const bob = frame >= 0 && frame % 2 === 0 ? -ART_PX : 0;
    const lean = pose.attackPose ? 4 : 0;
    const bodyW = 26;
    const bodyH = 34;
    // Every frame uses the standing frame's scale so the body doesn't pulse.
    const b = spriteBounds(fighterSprite(parsed.body, parsed.color));
    const scale = FIGHTER_DRAW_H / b.h;
    const left = -(b.x + b.w / 2) * scale;
    const footX = p.x + bodyW / 2 + pose.freezeVibeX - (pose.recoil ? 4 * fac : 0) + fac * lean;
    const footY = pose.baseY + bodyH + pose.freezeVibeY + bob;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(snap(footX), snap(footY));
    ctx.scale(fac, 1);
    ctx.drawImage(sprite, 0, b.y, sprite.width, b.h, left, -FIGHTER_DRAW_H, sprite.width * scale, FIGHTER_DRAW_H);
    ctx.restore();
  }

  // Weapons point toward +x with the grip at the origin.

  function handle(a, len, ink, r = 1.1) {
    a.limb(-2, 0, len, 0, r, r, ink.wood);
    a.dot(-1, -1, ink.woodDark, 1, 2).dot(2, -1, ink.woodDark, 1, 2);
  }

  function spikes(a, cx, cy, r, count, color) {
    for (let i = 0; i < count; i += 1) {
      const t = (i / count) * Math.PI * 2 + 0.4;
      a.limb(cx + Math.cos(t) * (r - 1), cy + Math.sin(t) * (r - 1), cx + Math.cos(t) * (r + 2.5), cy + Math.sin(t) * (r + 2.5), 1.3, 0.4, color);
    }
  }

  function bowShape(a, ink, limbColor) {
    for (const s of [-1, 1]) {
      a.limb(5, 0, 4.5, s * 5, 1.5, 1.3, limbColor);
      a.limb(4.5, s * 5, 2.5, s * 9, 1.3, 1, limbColor);
      a.limb(2.5, s * 9, 0, s * 11, 1, 0.7, limbColor);
      a.dot(3, s < 0 ? -7 : 6, ink.gem, 2);
    }
    a.box(3.5, -2, 3, 4, 0, ink.gem);
  }

  function arrowShape(a, ink, dx = 0) {
    a.limb(dx - 8, 0, dx + 5, 0, 0.8, 0.8, "#e8c48a", true);
    a.poly([[dx - 10, -3], [dx - 7, -3], [dx - 5, 0], [dx - 7, 3], [dx - 10, 3], [dx - 8.5, 0]], ink.accent);
    a.poly([[dx + 4, -3], [dx + 11, 0], [dx + 4, 3], [dx + 5.5, 0]], ink.spike);
    a.dot(dx + 4, -1, ink.gem, 2, 2);
  }

  function brightLimb(ink, color) {
    return color === "inferno" || color === "corrupt" ? ink.spike : ink.metal;
  }

  const WEAPON_DRAWERS = {
    club(a, ink) {
      spikes(a, 13.5, 0, 4.5, 6, ink.spike);
      a.limb(-2, 0, 11, 0, 1.2, 4, ink.wood);
      a.oval(13, 0, 5.5, 5, ink.wood);
      a.box(9, -4, 2, 8, 0, ink.woodDark, true);
      a.dot(12, -1, ink.spike).dot(15, 1, ink.spike);
    },
    "stone-axe"(a, ink) {
      handle(a, 19, ink);
      a.poly([[11, -2], [10, -8], [14, -10], [19, -9], [21, -4], [20, 3], [17, 6], [12, 4]], ink.metal);
      a.limb(19.5, -7, 20, 1, 0.8, 0.8, ink.spike, true);
      a.box(12, -3, 5, 5, 1, ink.woodDark);
      a.dot(13, -2, ink.accent).dot(15, 0, ink.accent);
    },
    flail(a, ink, lag) {
      handle(a, 7, ink);
      a.oval(8, 0, 1.6, 1.6, ink.metal);
      for (let i = 1; i <= 3; i += 1) a.oval(8 + i * 2.4, i * (0.6 + lag), 0.9, 0.9, ink.metal, true);
      const cy = 3 + lag * 4;
      spikes(a, 19, cy, 3.5, 6, ink.spike);
      a.oval(19, cy, 4, 4, ink.woodDark);
      a.dot(18, Math.round(cy) - 2, ink.metal, 2);
    },
    scimitar(a, ink) {
      a.limb(-2, 0, 3, 0, 1.2, 1.2, ink.accent);
      a.poly([[4, -1.5], [10, -1.5], [16, -3], [21, -6], [25, -10], [25, -5], [22, 0], [16, 3], [10, 2.5], [4, 1.5]], ink.metal);
      a.limb(12, 1.8, 18, 1.2, 0.6, 0.6, ink.spike, true);
      a.limb(4, -3.5, 4, 3.5, 1.1, 1.1, ink.gem);
      a.oval(-3, 0, 1.5, 1.5, ink.metal);
    },
    bow(a, ink, _lag, color) {
      bowShape(a, ink, brightLimb(ink, color));
      arrowShape(a, ink, 9);
      a.dot(0, -10, "#f4efe4", 1, 20);
    },
    "sun-mace"(a, ink) {
      handle(a, 11, ink);
      spikes(a, 15, 0, 4.5, 8, ink.spike);
      a.oval(15, 0, 5, 5, ink.metal);
      a.oval(15, 0, 2.4, 2.4, ink.gem);
    },
    "double-axe"(a, ink) {
      handle(a, 20, ink);
      for (const s of [-1, 1]) {
        a.poly([[13, s], [12, s * 4], [8, s * 7], [11, s * 9.5], [14.5, s * 10.5], [18, s * 9.5], [21, s * 7], [17, s * 4], [16, s]], ink.metal);
        a.limb(11.5, s * 8.6, 14.5, s * 9.4, 0.6, 0.6, ink.spike, true);
        a.limb(14.5, s * 9.4, 17.5, s * 8.6, 0.6, 0.6, ink.spike, true);
      }
      a.box(12, -2, 5, 4, 1, ink.accent);
      a.poly([[20, -1.5], [24, 0], [20, 1.5]], ink.metal);
    },
    "bull-mace"(a, ink) {
      handle(a, 10, ink);
      a.limb(13, -3, 12, -7, 1.6, 1.1, ink.spike);
      a.limb(12, -7, 15, -9, 1.1, 0.4, ink.spike);
      a.limb(13, 3, 12, 7, 1.6, 1.1, ink.spike);
      a.limb(12, 7, 15, 9, 1.1, 0.4, ink.spike);
      a.limb(18, 0, 22, 0, 1.5, 0.4, ink.spike);
      a.oval(14.5, 0, 5, 4.8, ink.metal);
      a.dot(16, -2, ink.gem).dot(16, 1, ink.gem);
    },
    broadsword(a, ink) {
      a.limb(-3, 0, 3, 0, 1.1, 1.1, ink.wood);
      a.oval(-4, 0, 1.6, 1.6, ink.metal);
      a.poly([[5, -2.5], [19, -2.5], [24, 0], [19, 2.5], [5, 2.5]], ink.spike);
      a.dot(6, 0, ink.accent, 11);
      a.limb(4.5, -4.5, 4.5, 4.5, 1.2, 1.2, ink.metal);
    },
    snake(a, _ink, lag) {
      const green = "#5fae22";
      const dark = "#2f6b1a";
      const wave = (x) => Math.sin(x / 3.2 + lag * 3) * 2.6 * Math.min(1, Math.max(0, (x + 4) / 8));
      for (let x = -5; x < 20; x += 2) {
        const r = 0.8 + Math.min(1.4, (x + 5) / 8);
        a.limb(x, wave(x), x + 2, wave(x + 2), r, r + 0.1, (x + 5) % 6 === 0 ? dark : green);
      }
      const hy = wave(20);
      a.limb(27, hy + 1, 31, hy + 1, 0.6, 0.5, "#ef4444", true);
      a.limb(30.5, hy + 1, 32, hy - 0.5, 0.5, 0.4, "#ef4444", true);
      a.limb(30.5, hy + 1, 32, hy + 2.5, 0.5, 0.4, "#ef4444", true);
      a.oval(23, hy, 5, 3.6, "#84cc16");
      a.limb(22, hy + 2.4, 27, hy + 1.6, 0.7, 0.5, "#d9f99d", true);
      a.dot(23, Math.round(hy) - 2, "#dc2626", 2, 2);
      a.dot(26, Math.round(hy) + 2, "#ffffff", 1, 2);
    },
    spear(a, ink) {
      handle(a, 20, ink, 1);
      a.limb(18, 0, 16, 3, 1, 0.6, ink.accent);
      a.poly([[19, -1], [22, -3.5], [30, 0], [22, 3.5], [19, 1]], ink.metal);
      a.dot(22, 0, ink.spike, 5);
      a.box(18, -1.5, 2, 3, 0, ink.accent);
    },
  };

  const WEAPON_OX = 8;
  const WEAPON_OY = 16;

  function cachedArt(key, w, h, ox, oy, draw) {
    if (!spriteCache.has(key)) {
      const art = pixelArt(w, h, ox, oy);
      draw(art);
      spriteCache.set(key, art.toCanvas());
    }
    return spriteCache.get(key);
  }

  function weaponSprite(weaponId, color, swingT) {
    const draw = WEAPON_DRAWERS[weaponId];
    if (!draw) return null;
    const lag = weaponId === "flail" || weaponId === "snake" ? Math.round(Math.sin((swingT == null ? 0.4 : swingT) * Math.PI) * 2) / 2 : 0;
    return cachedArt(`w:${weaponId}:${color}:${lag}`, 42, 32, WEAPON_OX, WEAPON_OY, (a) => draw(a, inkFor(color), lag, color));
  }

  function spriteBounds(sprite) {
    if (sprite.bounds) return sprite.bounds;
    const { width, height } = sprite;
    const data = sprite.getContext("2d").getImageData(0, 0, width, height).data;
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (!data[(y * width + x) * 4 + 3]) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    sprite.bounds = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    return sprite.bounds;
  }

  function fitSprite(canvas, sprite, fill = 1) {
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const b = spriteBounds(sprite);
    const scale = Math.min((canvas.width - 8) / b.w, (canvas.height - 8) / b.h) * fill;
    const dw = b.w * scale;
    const dh = b.h * scale;
    g.drawImage(sprite, b.x, b.y, b.w, b.h, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh);
  }

  function paintFighterPreview(canvas, body, color) {
    fitSprite(canvas, fighterSprite(body, color));
  }

  function paintWeaponPreview(canvas, weaponId, color) {
    const sprite = weaponSprite(weaponId, color, 0.35);
    if (!sprite) return;
    // Keep relative sizes visible in previews: small weapons fill less of the tile.
    const size = AddonCatalog.weaponStatsForAddon(weaponId)?.size || 1;
    fitSprite(canvas, sprite, 0.6 + ((size - 1) / 0.55) * 0.4);
  }

  /** Arrow centered on the origin, pointing toward +x. `glow` tints charged shots. */
  function drawWorldArrow(ctx, color, glow) {
    const sprite = cachedArt(`arrow:${color}`, 26, 10, 12, 5, (a) => arrowShape(a, inkFor(color)));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (glow) {
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(sprite, -12 * ART_PX, -5 * ART_PX, 26 * ART_PX, 10 * ART_PX);
    ctx.restore();
  }

  /**
   * Upright bow facing +x. Pass a `charge` from 0 to 1 to draw it back with an
   * arrow nocked, or null for the empty bow after release.
   */
  function drawWorldBow(ctx, color, charge, glow) {
    const ink = inkFor(color);
    const sprite = cachedArt(`bow:${color}`, 12, 28, 3, 14, (a) => bowShape(a, ink, brightLimb(ink, color)));
    const drawn = charge != null;
    const pull = drawn ? 6 + charge * 14 : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.strokeStyle = "#f4efe4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(-pull, 0);
    ctx.lineTo(0, 21);
    ctx.stroke();
    ctx.drawImage(sprite, -3 * ART_PX, -14 * ART_PX, 12 * ART_PX, 28 * ART_PX);
    if (drawn) {
      ctx.translate(18 - pull, 0);
      drawWorldArrow(ctx, color, glow);
    }
    ctx.restore();
  }

  function drawWorldWeapon(ctx, weaponId, color, swingT) {
    const sprite = weaponSprite(weaponId, color, swingT);
    if (!sprite) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const size = AddonCatalog.weaponStatsForAddon(weaponId)?.size || 1;
    const bounds = spriteBounds(sprite);
    const raw = ART_PX * size;
    const longest = Math.max(bounds.w, bounds.h) * raw;
    const unit = longest > WEAPON_MAX_DRAW ? raw * (WEAPON_MAX_DRAW / longest) : raw;
    ctx.drawImage(sprite, -WEAPON_OX * unit, -WEAPON_OY * unit, sprite.width * unit, sprite.height * unit);
    ctx.restore();
  }

  window.Fighters = {
    isAddonCharacter,
    drawWorldFighter,
    drawWorldWeapon,
    drawWorldBow,
    drawWorldArrow,
    paintFighterPreview,
    paintWeaponPreview,
    paletteFor,
  };
})();
