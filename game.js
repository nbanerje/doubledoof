/** View (DOM) size — game logic and layout stay in this space. */
const VIEW_W = 1040;
const VIEW_H = 620;
/** Internal pixel buffer — nearest-neighbor scaled to canvas for chunky pixels. */
const GAME_W = 520;
const GAME_H = 310;
const viewCanvas = document.getElementById("gameCanvas");
const gameCanvas = document.createElement("canvas");
gameCanvas.width = GAME_W;
gameCanvas.height = GAME_H;
const ctx = gameCanvas.getContext("2d");
const viewCtx = viewCanvas.getContext("2d");

function beginPixelGameFrame() {
  const shake = screenShakeOffset();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, GAME_W, GAME_H);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(GAME_W / VIEW_W, 0, 0, GAME_H / VIEW_H, 0, 0);
  if (shake.x || shake.y) ctx.translate(shake.x, shake.y);
}

function endPixelGameFrame() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vw = viewCanvas.width || VIEW_W;
  const vh = viewCanvas.height || VIEW_H;
  viewCtx.clearRect(0, 0, vw, vh);
  viewCtx.imageSmoothingEnabled = false;
  viewCtx.drawImage(gameCanvas, 0, 0, GAME_W, GAME_H, 0, 0, vw, vh);
}

function hudStrokeFillText(vc, text, x, y, fillStyle) {
  vc.lineJoin = "round";
  vc.miterLimit = 2;
  vc.lineWidth = 4;
  vc.strokeStyle = "rgba(6,8,16,0.92)";
  vc.strokeText(text, x, y);
  vc.fillStyle = fillStyle;
  vc.fillText(text, x, y);
}

function drawHealthBarHud(vc, x, y, hp, color, label, maxHp = DEFAULT_MAX_HP) {
  const cap = Math.max(1, maxHp);
  const bw = 260;
  const bh = 34;
  vc.save();
  vc.imageSmoothingEnabled = true;
  vc.fillStyle = "rgba(6,8,16,0.88)";
  vc.beginPath();
  vc.roundRect(x - 3, y - 3, bw + 6, bh + 6, 8);
  vc.fill();
  vc.fillStyle = "#141820";
  vc.beginPath();
  vc.roundRect(x, y, bw, bh, 6);
  vc.fill();
  vc.strokeStyle = "rgba(180,195,230,0.55)";
  vc.lineWidth = 2;
  vc.stroke();
  const innerMax = bw - 16;
  const innerW = Math.max(0, (hp / cap) * innerMax);
  vc.fillStyle = color;
  vc.beginPath();
  vc.roundRect(x + 8, y + 8, innerW, bh - 16, 4);
  vc.fill();
  vc.font = HUD_FONT_MAIN;
  vc.textAlign = "left";
  vc.textBaseline = "bottom";
  hudStrokeFillText(vc, `${label}  ${Math.round(hp)} / ${cap}`, x + 10, y + bh - 7, "#f4f7ff");
  vc.restore();
}

function drawOrbAmmoBarHud(vc, x, y, p, color, shortLabel) {
  const ammo = playerOrbAmmoDisplay(p);
  if (ammo === null) return;
  const max = playerAmmoMax(p);
  const bw = 260;
  const bh = 14;
  const padBottom = 22;
  vc.save();
  vc.imageSmoothingEnabled = true;
  vc.fillStyle = "rgba(6,8,16,0.88)";
  vc.beginPath();
  vc.roundRect(x - 3, y - 3, bw + 6, bh + padBottom + 6, 8);
  vc.fill();
  vc.fillStyle = "#161c28";
  vc.beginPath();
  vc.roundRect(x, y, bw, bh, 5);
  vc.fill();
  vc.strokeStyle = ammo <= 0 ? "rgba(200,90,90,0.75)" : "rgba(120,145,200,0.65)";
  vc.lineWidth = 2;
  vc.stroke();
  const inner = bw - 12;
  const cellW = inner / max;
  for (let i = 0; i < max; i += 1) {
    const filled = i < ammo;
    const cx = x + 6 + i * cellW;
    const cw = Math.max(2, cellW - 2);
    vc.fillStyle = filled ? color : "#2a3348";
    vc.beginPath();
    vc.roundRect(cx, y + 4, cw, bh - 8, 3);
    vc.fill();
    if (filled) {
      vc.fillStyle = "rgba(255,255,255,0.28)";
      vc.fillRect(cx, y + 4, cw, 3);
    }
  }
  vc.font = HUD_FONT_SMALL;
  vc.textAlign = "left";
  vc.textBaseline = "top";
  const sub = ammo <= 0 ? "#ffb4b0" : "#dce6ff";
  const wait = ammo > 0 && orbOnCooldown(p) ? `  ·  wait ${((p.orbReadyAt - Date.now()) / 1000).toFixed(1)}s` : "";
  hudStrokeFillText(vc, `${shortLabel} orbs  ${p.infiniteAmmo ? "∞" : `${ammo} / ${max}`}${wait}`, x + 8, y + bh + 6, sub);
  vc.restore();
}

function drawRoundIntermissionHud(vc) {
  if (localState.buffPickActive || localState.crownCeremony) return;
  const now = Date.now();
  let start = 0;
  let end = 0;
  if (mode === "online") {
    start = localState.intermissionStartedAt || 0;
    end = localState.lockUntil || 0;
  } else {
    start = roundIntermissionStartAt;
    end = roundLockUntil;
  }
  if (start <= 0 || end <= start) return;
  // Fighters are released the moment "GO!" appears.
  const going = now >= end;
  if (going && now >= end + 700) return;
  const label = going ? "GO!" : String(Math.max(1, Math.ceil((end - now) / 1000)));
  vc.save();
  vc.imageSmoothingEnabled = true;
  if (!going) {
    vc.fillStyle = "rgba(8,10,20,0.68)";
    vc.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  vc.textAlign = "center";
  vc.textBaseline = "middle";
  vc.font = '800 96px "DM Sans", system-ui, sans-serif';
  vc.lineWidth = 6;
  vc.strokeStyle = "rgba(6,8,18,0.95)";
  vc.strokeText(label, VIEW_W / 2, VIEW_H / 2 - 24);
  vc.fillStyle = "#fde047";
  vc.fillText(label, VIEW_W / 2, VIEW_H / 2 - 24);
  const result = localState.roundResult;
  if (!going && result && Number.isInteger(result.winnerIdx) && Number.isInteger(result.loserIdx)) {
    const winnerName = result.winnerIdx === 0 ? "Blue" : "Red";
    const loserName = result.loserIdx === 0 ? "Blue" : "Red";
    const winnerColor = result.winnerIdx === 0 ? "#7ec8ff" : "#ff9aa3";
    const loserColor = result.loserIdx === 0 ? "#7ec8ff" : "#ff9aa3";
    const boxW = 560;
    const boxH = 126;
    const boxX = VIEW_W / 2 - boxW / 2;
    const boxY = VIEW_H / 2 + 54;
    vc.fillStyle = "rgba(7, 12, 26, 0.84)";
    vc.beginPath();
    vc.roundRect(boxX, boxY, boxW, boxH, 16);
    vc.fill();
    vc.strokeStyle = "rgba(180, 200, 255, 0.42)";
    vc.lineWidth = 2;
    vc.stroke();
    vc.font = '800 28px "DM Sans", system-ui, sans-serif';
    vc.textBaseline = "top";
    hudStrokeFillText(vc, `${winnerName} won the round`, VIEW_W / 2, boxY + 16, winnerColor);
    vc.font = HUD_FONT_MAIN;
    vc.textAlign = "left";
    const leftX = boxX + 34;
    const rightX = boxX + boxW / 2 + 24;
    hudStrokeFillText(
      vc,
      `${winnerName}: ${Math.max(0, Math.round(result.winnerHealth ?? 0))} HP left`,
      leftX,
      boxY + 62,
      winnerColor
    );
    hudStrokeFillText(
      vc,
      `${loserName}: ${Math.max(0, Math.round(result.loserHealth ?? 0))} HP left`,
      rightX,
      boxY + 62,
      loserColor
    );
    hudStrokeFillText(
      vc,
      `${winnerName} wins: ${result.winnerScore ?? 0}/${WINS_TO_END_MATCH}`,
      leftX,
      boxY + 90,
      "#f4f7ff"
    );
    hudStrokeFillText(
      vc,
      `${loserName} wins: ${result.loserScore ?? 0}/${WINS_TO_END_MATCH}`,
      rightX,
      boxY + 90,
      "#f4f7ff"
    );
  }
  vc.restore();
}

function drawHudOnView() {
  if (!overlayEl.classList.contains("hidden")) return;
  const vw = viewCanvas.width || VIEW_W;
  const vh = viewCanvas.height || VIEW_H;
  const vc = viewCtx;
  const shake = screenShakeOffset();
  vc.save();
  vc.setTransform(vw / VIEW_W, 0, 0, vh / VIEW_H, shake.x * (vw / VIEW_W), shake.y * (vh / VIEW_H));
  vc.imageSmoothingEnabled = true;
  const p0 = localState.players[0];
  const p1 = localState.players[1];
  // HP lives on the fighters (vertical bars above heads). Top HUD keeps orbs + match info only.
  drawOrbAmmoBarHud(vc, 18, 12, p0, p0.color, "Blue");
  drawOrbAmmoBarHud(vc, VIEW_W - 278, 12, p1, p1.color, "Red");
  [p0, p1].forEach((p, i) => {
    if (!p.suplex) return;
    const wait = (p.suplexReadyAt || 0) - Date.now();
    vc.font = HUD_FONT_SMALL;
    vc.textAlign = "left";
    vc.textBaseline = "top";
    hudStrokeFillText(vc, `Suplex  ${wait > 0 ? `${(wait / 1000).toFixed(1)}s` : "ready"}`, i ? VIEW_W - 270 : 26, 58, wait > 0 ? "#c8d0e0" : "#fde047");
  });
  // Owned powers and their stacks, along the ground below the fight.
  [p0, p1].forEach((p, i) => {
    const cards = p.cardLoadout || [];
    if (!cards.length) return;
    vc.font = '600 18px "DM Sans", system-ui, sans-serif';
    vc.textBaseline = "middle";
    vc.textAlign = i ? "right" : "left";
    const text = cards
      .map((id) => {
        const n = AddonCatalog.buffStacks(p, id);
        return n > 1 ? `${buffIcon(id)}×${n}` : buffIcon(id);
      })
      .join("  ");
    hudStrokeFillText(vc, text, i ? VIEW_W - 20 : 20, VIEW_H - 30, "#f4f7ff");
  });
  const lvl = currentLevel();
  vc.textAlign = "center";
  vc.textBaseline = "alphabetic";
  vc.font = HUD_FONT_TITLE;
  hudStrokeFillText(
    vc,
    `Match first to ${WINS_TO_END_MATCH}  ·  ${lvl.name}  ·  Round ${localState.round}`,
    VIEW_W / 2,
    28,
    "#f4f7ff"
  );
  vc.font = HUD_FONT_SMALL;
  hudStrokeFillText(
    vc,
    `Wins  Blue ${p0.score} / ${WINS_TO_END_MATCH}  ·  Red ${p1.score} / ${WINS_TO_END_MATCH}`,
    VIEW_W / 2,
    50,
    "rgba(228,235,255,0.95)"
  );
  if (mode === "online" && playerIndex === 0 && myShareName) {
    vc.textAlign = "center";
    vc.font = HUD_FONT_MAIN;
    hudStrokeFillText(vc, `Host code: ${myShareName}`, VIEW_W / 2, 72, "#7ec8ff");
  }
  if (mode === "single") {
    const trend = botAdaptTrend();
    vc.textAlign = "center";
    vc.font = HUD_FONT_SMALL;
    hudStrokeFillText(vc, `${BOT_LEVELS[botLevel].label} bot${trend ? `  ·  ${trend}` : ""}`, VIEW_W / 2, 70, "rgba(228,235,255,0.95)");
  }
  if (onSnakeLevel() && !localState.crownCeremony) {
    const left = Math.ceil((AddonCatalog.SNAKE_DELAY_MS - (localState.snakes?.elapsedMs || 0)) / 1000);
    const alive = !localState.snakes || localState.snakes.list.some((s) => s.state !== "gone");
    if (alive) {
      vc.textAlign = "center";
      vc.textBaseline = "alphabetic";
      vc.font = HUD_FONT_MAIN;
      const text = left > 0 ? `🐍 Snakes drop in ${left}s` : "🐍 Snakes!";
      hudStrokeFillText(vc, text, VIEW_W / 2, 94, left > 10 ? "#bef264" : "#fca5a5");
    }
  }
  if (mode !== "multi") {
    vc.textAlign = "center";
    vc.textBaseline = "middle";
    vc.font = '700 18px "DM Sans", system-ui, sans-serif';
    hudStrokeFillText(vc, `★ Level ${playerLevel}`, VIEW_W / 2, VIEW_H - 30, "#fde047");
    if (localState.crownCeremony?.leveledUp) {
      vc.font = '800 56px "DM Sans", system-ui, sans-serif';
      hudStrokeFillText(vc, `+${LEVELS_PER_MATCH_WIN} Levels!`, VIEW_W / 2, 170, "#fde047");
      vc.font = '700 28px "DM Sans", system-ui, sans-serif';
      hudStrokeFillText(vc, `You are now Level ${playerLevel}`, VIEW_W / 2, 222, "#f4f7ff");
      if (snakeWeaponUnlocked() && playerLevel - LEVELS_PER_MATCH_WIN < AddonCatalog.SNAKE_WEAPON.unlockLevel) {
        hudStrokeFillText(vc, "🐍 Snake weapon unlocked!", VIEW_W / 2, 266, "#bef264");
      }
      const fighterLevel = AddonCatalog.SNAKE_FIGHTER.unlockLevel;
      if (playerLevel >= fighterLevel && playerLevel - LEVELS_PER_MATCH_WIN < fighterLevel) {
        hudStrokeFillText(vc, "🐍 Snake fighter unlocked!", VIEW_W / 2, 266, "#bef264");
      }
    }
  }
  vc.textAlign = "left";
  if (overlayEl.classList.contains("hidden") && !localState.buffPickActive) {
    drawRoundIntermissionHud(vc);
  }
  vc.restore();
}

const arcadeExtraEl = document.getElementById("arcadeExtra");
const FLOOR_Y = 520;
const PLATFORM_RAISE_PX = 40;
/** Axis-aligned body: `p.x` left, `p.y` top; feet sit on `plat.y` / `FLOOR_Y`. */
const PLAYER_BODY_W = 26;
const PLAYER_BODY_H = 34;
/**
 * Draw sprites larger than the hitbox so fighters read as characters, not colored bars.
 * Collision stays on PLAYER_BODY_*; feet still pin to the hitbox bottom.
 */
/** Every fighter except Funus is drawn at this same height. */
const PLAYER_DRAW_H = 72;
const FUNUS_DRAW_H = 60;
function fighterDrawH(characterId) {
  return characterId === "funus" ? FUNUS_DRAW_H : PLAYER_DRAW_H;
}
/** Keeps the wider fighter graphic inside the canvas when walking to either edge. */
const PLAYER_SCREEN_PAD = 28;
function clampPlayerX(x) {
  return clamp(x, PLAYER_SCREEN_PAD, VIEW_W - PLAYER_BODY_W - PLAYER_SCREEN_PAD);
}
const keys = new Set();
const keyTimes = new Map();
const authTokenKey = "bat-duel-token";
const ACCOUNT_AUTH_DISABLED = true;
const MOVE_SPEED = 4;
/** Horizontal velocity eases toward input each frame (reduces jitter / stair-stepping). */
const MOVE_ACCEL = 0.4;
/** Extra braking when input is neutral so fighters fully stop (no residual drift). */
const MOVE_STOP_ACCEL = 0.62;
const MOVE_VX_SNAP = 0.035;

/** HUD is drawn on the view canvas with smoothing (readable UI over pixel game). */
const HUD_FONT_MAIN = '600 15px "DM Sans", system-ui, sans-serif';
const HUD_FONT_SMALL = '500 13px "DM Sans", system-ui, sans-serif';
const HUD_FONT_TITLE = '600 17px "DM Sans", system-ui, sans-serif';
const GRAVITY = 0.7;
const JUMP_VELOCITY = -12.5;
/** No minimum hold before orb appears; shot power scales from first frame of hold. */
const CHARGE_THRESHOLD_MS = 0;
/** Between-round intermission: 3-2-1, then fighters move as soon as GO appears. */
const ROUND_INTERMISSION_MS = 3000;
/** Pause after a knockout so players see the winner get the crown. */
const CROWN_CEREMONY_MS = 2500;
const MAX_CHARGE_MS = 12000;
/** Shorter scale = max charge reached faster */
const CHARGE_SCALE_MS = 3200;
/** Players have unlimited time to pick a buff; only the computer picks on a timer. */
const BUFF_BOT_THINK_MS = 8000;
/** All buffs in the pool; each pick shows 3 different cards chosen at random. */
const BUFF_POOL = [
  "triple",
  "tank",
  "power",
  "infiniteJumps",
  "infiniteAmmo",
  "instantMaxCharge",
  "meleeLong",
  "fireBreath",
  "freeze",
  "suplex",
  "poisonSword",
  "teleport",
  "vampSlash",
  "heavyLanding",
  "secondWind",
  "ricochetOrb",
  "trapSeed",
  "echoSlash",
  ...AddonCatalog.BOW_BUFFS,
  ...AddonCatalog.SNAKE_BUFFS,
];
const BUFF_DEFS = {
  triple: { name: "Burst", desc: "+1 bullet per shot (fires in sequence)", icon: "🔺" },
  tank: { name: "Tank", desc: "+75 max HP for the match", icon: "🛡️" },
  power: { name: "Power", desc: "+35% damage for the match", icon: "⚡" },
  infiniteJumps: { name: "Sky", desc: "Unlimited mid-air jumps", icon: "🪽" },
  infiniteAmmo: { name: "Infinite Ammo", desc: "Unlimited orbs for the match (+3 orb damage per extra stack)", icon: "♾️" },
  instantMaxCharge: { name: "Overcharge", desc: "Shots are always full tier V", icon: "💥" },
  meleeLong: { name: "Duelist", desc: "Melee range and swing 2× longer", icon: "🗡️" },
  fireBreath: {
    name: "Fire Breath",
    desc: "Hold to breathe fire; release shoots a bolt (10 dmg + 5s burn)",
    icon: "🐉",
  },
  freeze: { name: "Freeze", desc: "Orbs root enemies on hit and fire a trailing orb", icon: "❄️" },
  groundPound: { name: "Ground Pound", desc: "Map a key to slam: same ground layer launches + 25% damage", icon: "🪨" },
  suplex: { name: "Suplex", desc: "Map a key to grab a nearby opponent and throw them to the ground for 30 damage and a 1s stun (5s cooldown, +10 damage per stack)", icon: "🤼" },
  poisonSword: { name: "Poison Sword", desc: "Melee/staff hits poison for 5s: green flash + damage over time", icon: "☠️" },
  teleport: { name: "Teleport", desc: "Map a key to teleport to your opponent once per round", icon: "🌀" },
  vampSlash: { name: "Vamp Slash", desc: "Heal for 30% of melee damage dealt (stacks)", icon: "🩸" },
  heavyLanding: { name: "Heavy Landing", desc: "Landing near enemies deals burst damage + pop-up", icon: "🦶" },
  secondWind: { name: "Second Wind", desc: "Below 35% HP: move faster and deal bonus damage", icon: "💨" },
  ricochetOrb: { name: "Ricochet Orb", desc: "Orbs bounce once off walls/platforms (stacks)", icon: "🪃" },
  trapSeed: { name: "Trap Seed", desc: "Melee plants a seed spot; stepping in poisons for 10s (2 dmg/sec)", icon: "🌱" },
  echoSlash: { name: "Echo Slash", desc: "Melee hits add bonus echo damage (stacks)", icon: "👻" },
  multiShot: { name: "Multi-Shot", desc: "Each bow shot fires an extra arrow at 60% damage", icon: "🏹" },
  quickDraw: { name: "Quick Draw", desc: "Bow charges 50% faster", icon: "⏱️" },
  fireArrows: { name: "Fire Arrows", desc: "Arrows set enemies on fire for 5s", icon: "🔥" },
  homingArrows: { name: "Homing Arrows", desc: "Arrows curve toward your opponent and climb over platforms", icon: "🎯" },
  venomSpit: { name: "Venom Spit", desc: "Every Snake swing also spits a glob of venom for 6 damage", icon: "🟢" },
  constrict: { name: "Constrict", desc: "Snake hits pull your opponent in and coil them in place", icon: "🪢" },
  toxicFangs: { name: "Toxic Fangs", desc: "Snake hits poison for 4 damage a second over 3s", icon: "🐍" },
  cobraStrike: { name: "Cobra Strike", desc: "Lunge forward with every Snake swing", icon: "➡️" },
  fungalBloom: { name: "Fungal Bloom", desc: "Damaging poisoned foes spawns toxic bloom spots", icon: "🍄" },
  sporeDash: { name: "Spore Dash", desc: "Jumping grants a short burst of speed", icon: "🏃" },
  thornSkin: { name: "Thorn Skin", desc: "Melee attackers take reflect damage", icon: "🌵" },
  rootPrison: { name: "Root Prison", desc: "First trap trigger each round also roots", icon: "🪢" },
  toxicBurst: { name: "Toxic Burst", desc: "Poison ending pops for bonus damage", icon: "🧪" },
  adrenalBite: { name: "Adrenal Bite", desc: "Taking damage grants a short damage boost", icon: "❤️‍🔥" },
  orbLeech: { name: "Orb Leech", desc: "Orb hits heal you for a small amount", icon: "🧲" },
  chainRot: { name: "Chain Rot", desc: "Poisoned targets are easier to keep poisoned", icon: "🦠" },
  phaseStep: { name: "Phase Step", desc: "Ignore first knockback each round", icon: "👣" },
  gravityWell: { name: "Gravity Well", desc: "Orb hits pull enemies toward impact", icon: "🕳️" },
  overgrowthArmor: { name: "Overgrowth Armor", desc: "Standing still grants damage reduction", icon: "🪵" },
  bloodPact: { name: "Blood Pact", desc: "Melee can consume HP to hit much harder", icon: "🩹" },
  reboundGuard: { name: "Rebound Guard", desc: "Air hits bounce you upward", icon: "⤴️" },
  ambushSeed: { name: "Ambush Seed", desc: "Trap seeds become harder to see", icon: "🥷" },
  echoOrb: { name: "Echo Orb", desc: "Every few orb shots emit a delayed echo orb", icon: "📡" },
  predatorInstinct: { name: "Predator Instinct", desc: "Bonus damage vs low-HP enemies", icon: "🦈" },
  manaBattery: { name: "Mana Battery", desc: "Melee hits refund orb ammo", icon: "🔋" },
  windCut: { name: "Wind Cut", desc: "Melee sends a short-range slash projectile", icon: "🌬️" },
  snapFreeze: { name: "Snap Freeze", desc: "After unfreezing, your next hit roots briefly", icon: "🧊" },
  lastStand: { name: "Last Stand", desc: "Once per round, survive lethal damage at 1 HP", icon: "🛟" },
};

function shuffleInPlace(a) {
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

/** `triple` is always one of the three. Everything else: weight 1; Bottomless (infinite ammo) is rarer. */
const BUFF_POOL_NO_TRIPLE = BUFF_POOL.filter((id) => id !== "triple");
const BUFF_INFINITE_AMMO_RARITY = 0.12;
/** Extra weight for Fire Breath when the loser plays Dragon (still competes with other buffs). */
const BUFF_DRAGON_FIRE_BREATH_PICK_WEIGHT = 8;
function buffPickWeight(id, opts = {}) {
  if (id === "infiniteAmmo") return BUFF_INFINITE_AMMO_RARITY;
  if (opts.dragonLoser && id === "fireBreath") return BUFF_DRAGON_FIRE_BREATH_PICK_WEIGHT;
  return 1;
}

/**
 * Picks 2 distinct buffs from `ids` without replacement, favoring rarer `infiniteAmmo` less often.
 */
function pickWeightedPairWithoutReplacement(ids, weightOpts = {}) {
  if (ids.length < 2) {
    return ids.length === 1 ? [ids[0], ids[0]] : ["tank", "power"];
  }
  let wSum = 0;
  for (const id of ids) wSum += buffPickWeight(id, weightOpts);
  let r = Math.random() * wSum;
  let first = ids[ids.length - 1];
  for (const id of ids) {
    r -= buffPickWeight(id, weightOpts);
    if (r <= 0) {
      first = id;
      break;
    }
  }
  const rest = ids.filter((id) => id !== first);
  wSum = 0;
  for (const id of rest) wSum += buffPickWeight(id, weightOpts);
  r = Math.random() * wSum;
  let second = rest[rest.length - 1];
  for (const id of rest) {
    r -= buffPickWeight(id, weightOpts);
    if (r <= 0) {
      second = id;
      break;
    }
  }
  return [first, second];
}

/**
 * Picks 3 cards: always includes **triple**; the other 2 are weighted (Bottomless is rare).
 * Order is shuffled so the triple card moves between A / W / D. Same-set avoidance vs last intermission.
 */
function pickRandomBuffTriplet(loserIdx) {
  const weightOpts = { dragonLoser: loserIdx != null && isDragonCharacterForPlayer(loserIdx) };
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const [x, y] = pickWeightedPairWithoutReplacement([...BUFF_POOL_NO_TRIPLE], weightOpts);
    const triplet = ["triple", x, y];
    shuffleInPlace(triplet);
    const key = [...triplet].sort().join("|");
    if (!localState.buffLastOfferedKey || key !== localState.buffLastOfferedKey) {
      return { triplet, key };
    }
  }
  const [x, y] = pickWeightedPairWithoutReplacement([...BUFF_POOL_NO_TRIPLE], weightOpts);
  const triplet = ["triple", x, y];
  shuffleInPlace(triplet);
  return { triplet, key: [...triplet].sort().join("|") };
}
const SWING_DURATION_MS = 160;
/** Horizontal push on defender when melee connects */
const MELEE_KNOCKBACK_VX = 50;
const STAFF_DAMAGE = 15;
const STAFF_KNOCKBACK_VX = 70;
const STAFF_COOLDOWN_MS = 800;
const STAFF_RANGE_SCALE = 1.5;
/** Extra reach lasts only for the staff swing, then returns to STAFF_RANGE_SCALE. */
const STAFF_SWING_RANGE_SCALE = 2.25;
const STAFF_SWING_DURATION_MS = 220;
const SWORD_COOLDOWN_MS = 0;
const MIN_MELEE_COOLDOWN_MS = 300;
const STAFF_SWING_FRAMES = 5;
/** Swing arc in facing space: positive points down, negative points up. */
const SWING_ARC_LOW = Math.PI * 0.36;
const SWING_ARC_HIGH = -Math.PI / 2;
/** Fraction of the swing spent moving; the rest holds the final pose before it disappears. */
const SWING_ARC_TRAVEL = 0.85;
/** Heavy chopping and smashing weapons strike downward; lighter ones slash upward. */
const DOWNWARD_SWING_WEAPONS = new Set(["club", "stone-axe", "flail", "sun-mace", "double-axe", "bull-mace"]);
const FIRE_BREATH_RANGE = PLAYER_BODY_W * 1.5;
const FIRE_BREATH_H = 20;
const FIRE_BREATH_TICK_MS = 100;
const FIRE_BREATH_FRAME_COUNT = 26;
const FIRE_BREATH_FRAME_MS = 24;
const FIRE_BREATH_BASE_DAMAGE = 7;
const FIRE_BREATH_SLOW_MULT = 0.25;
const FIRE_BREATH_GROWTH_PER_TICK = 0.12;
/** Caps range/height growth while holding (uncapped was ~7× at max hold). */
const FIRE_BREATH_MAX_SCALE = 2.5;
const FIRE_BREATH_MAX_HOLD_MS = 5000;
const FIRE_BREATH_COOLDOWN_MS = 5000;
const GROUND_POUND_DAMAGE_FRACTION = 0.25;
const GROUND_POUND_LAUNCH_VY = -14;
const GROUND_POUND_LAYER_EPSILON = 2;
const GROUND_POUND_SHAKE_MS = 240;
const GROUND_POUND_SHAKE_AMPLITUDE = 7;
const GROUND_POUND_FREEZE_MS = 3000;
const FROZEN_VIBRATE_PX = 2;
const POISON_DURATION_MS = 5000;
const POISON_TICK_MS = 1000;
const POISON_TICK_DAMAGE = 2;
/** Fire-breath release: fast bolt + burn on hit */
const BURN_DURATION_MS = 5000;
const BURN_TICK_MS = 300;
const BURN_TICK_DAMAGE = 0.5;
const FIRE_BURST_SPEED = 22;
const FIRE_BURST_W = 32;
const FIRE_BURST_H = 12;
const FIRE_BURST_HIT_DAMAGE = 10;
const FIRE_BURST_FRAME_MS = 70;
const DEFAULT_MAX_HP = 100;
/** Max HP gained per Tank card pick (stacks if picked again). */
const TANK_BUFF_HP_PER_PICK = 75;
/** A match ends as soon as one side reaches this many round wins. */
const WINS_TO_END_MATCH = 10;
/** Charged orb damage = `ORB_DAMAGE_MIN + ORB_DAMAGE_RANGE * chargeCurve` (before power buff). */
const ORB_DAMAGE_MIN = 10;
const ORB_DAMAGE_RANGE = 15;
/** Charged shots per fighter per round (each projectile counts; triple uses 3). */
const ORB_AMMO_PER_ROUND = 5;
/** Wait after firing an orb before the next one can be charged. */
const ORB_COOLDOWN_MS = 0;
function orbOnCooldown(p) {
  return Date.now() < (p?.orbReadyAt || 0);
}
/** All orbs refill this long after the last shot. */
const AMMO_RELOAD_IDLE_MS = 10000;
const POWER_BUFF_DAMAGE_MULT = 1.35;
const CARD_LOADOUT_MAX = 8;
const FREEZE_HIT_ROOT_MS = 1600;
const FREEZE_TRAIL_ORB_OFFSET = 26;
const VAMP_SLASH_HEAL_FRAC = 0.3;
const VAMP_SLASH_STACK_BONUS = 0.1;
const HEAVY_LANDING_RANGE = 96;
const HEAVY_LANDING_DAMAGE = 8;
const HEAVY_LANDING_STACK_BONUS = 4;
const HEAVY_LANDING_UPWARD_VY = -8;
const HEAVY_LANDING_SHAKE_MS = 320;
const HEAVY_LANDING_SHAKE_AMPLITUDE = 11;
const SECOND_WIND_HP_THRESHOLD = 0.35;
const SECOND_WIND_SPEED_BONUS = 0.25;
const SECOND_WIND_DAMAGE_BONUS = 0.2;
const SECOND_WIND_STACK_BONUS = 0.1;
const TRAP_SEED_POISON_DURATION_MS = 10000;
const TRAP_SEED_POISON_TICK_MS = 1000;
const TRAP_SEED_POISON_TICK_DAMAGE = 2;
const TRAP_SEED_SPOT_W = 22;
const TRAP_SEED_SPOT_H = 8;
const TRAP_SEED_SPOT_DURATION_MS = 10000;
const ECHO_SLASH_BONUS_FRAC = 0.5;
const ECHO_SLASH_STACK_BONUS_FRAC = 0.15;
const THORN_SKIN_REFLECT = 0.25;
const ADRENAL_BITE_MS = 3000;
const ADRENAL_BITE_BONUS = 0.2;
const ORB_LEECH_HEAL = 2;
const PHASE_STEP_REDUCE_KB = 0;
const GRAVITY_WELL_PULL = 24;
const OVERGROWTH_ARMOR_STILL_MS = 2000;
const OVERGROWTH_ARMOR_DR = 0.25;
const BLOOD_PACT_HP_COST = 10;
const BLOOD_PACT_BONUS = 0.5;
const ECHO_ORB_INTERVAL = 3;
const PREDATOR_INSTINCT_THRESHOLD = 0.3;
const PREDATOR_INSTINCT_BONUS = 0.25;
const MANA_BATTERY_REFUND = 1;
const SNAP_FREEZE_ROOT_MS = 1000;
const TOXIC_BURST_DAMAGE = 8;
const BINDINGS_STORAGE_KEY = "bat-duel-bindings-v1";

const PERCIVAL_IDLE_URL = "./assets/percival-idle.png";
const PERCIVAL_RUN_URLS = [
  "./assets/percival-run-1.png",
  "./assets/percival-run-2.png",
  "./assets/percival-run-3.png",
  "./assets/percival-run-4.png",
];
const PERCIVAL_HIT_URL = "./assets/percival-hit.png";
const GUY2_IDLE_URL = "./assets/guy2-idle.png";
const GUY2_RUN_URLS = [
  "./assets/guy2-run-1.png",
  "./assets/guy2-run-2.png",
  "./assets/guy2-run-3.png",
  "./assets/guy2-run-4.png",
];
const GUY2_HIT_URL = "./assets/guy2-hit.png";
const DRAGON_IDLE_URL = "./assets/dragon-idle.png?v=4";
const DRAGON_RUN_URLS = [
  "./assets/dragon-run-1.png?v=4",
  "./assets/dragon-run-2.png?v=4",
  "./assets/dragon-run-3.png?v=4",
  "./assets/dragon-run-4.png?v=4",
];
const FUNUS_IDLE_URL = "./assets/funus_idle_4.png";
const FUNUS_RUN_URLS = [
  "./assets/funus_run_1.png",
  "./assets/funus_run_2.png",
  "./assets/funus_run_3.png",
];
const STAFF_SLAP_URLS = [
  "./assets/staff-slap-1.png",
  "./assets/staff-slap-2.png",
  "./assets/staff-slap-3.png",
  "./assets/staff-slap-4.png",
  "./assets/staff-slap-5.png",
];
const MELEE_SWORD_URL = "./assets/melee-sword.png";
const FIRE_BREATH_RIGHT_URL = "./assets/fire-breath-right-sheet.png";
const FIRE_BREATH_LEFT_URL = "./assets/fire-breath-left-sheet.png";
const CASTLE_PLATFORM_BG_URL = "./assets/castle-platform-bg.png";
const WATERFALL_BG_URL = "./assets/bg-waterfall.png";
const FOREST_BG_URL = "./assets/bg-forest.png";
const CASTLE_WIDE_BG_URL = "./assets/bg-castle-2.png";
const FIRE_BURST_FRAME_URLS = [
  "./assets/fire-burst-1.png",
  "./assets/fire-burst-2.png",
  "./assets/fire-burst-3.png",
  "./assets/fire-burst-4.png",
];
const percivalIdleImage = new Image();
const meleeSwordImage = new Image();
const fireBreathRightImage = new Image();
const fireBreathLeftImage = new Image();
const castlePlatformBgImage = new Image();
const waterfallBgImage = new Image();
const forestBgImage = new Image();
const castleWideBgImage = new Image();
const percivalHitImage = new Image();
const guy2IdleImage = new Image();
const guy2HitImage = new Image();
const dragonIdleImage = new Image();
const funusIdleImage = new Image();
const percivalRunImages = PERCIVAL_RUN_URLS.map(() => new Image());
const guy2RunImages = GUY2_RUN_URLS.map(() => new Image());
const dragonRunImages = DRAGON_RUN_URLS.map(() => new Image());
const funusRunImages = FUNUS_RUN_URLS.map(() => new Image());
const staffSlapImages = STAFF_SLAP_URLS.map(() => new Image());
const fireBurstFrameImages = FIRE_BURST_FRAME_URLS.map(() => new Image());
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let percivalIdleBlit = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let percivalHitBlit = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let guy2IdleBlit = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let guy2HitBlit = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let dragonIdleBlit = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let funusIdleBlit = null;
/**
 * Four run blits in order: 1 → 2 → 3 → 4 → loop (each file is keyed + cropped to the knight).
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let percivalRun = null;
/**
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let guy2Run = null;
/**
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let dragonRun = null;
/**
 * Three run blits in order: 1 → 2 → 3 → loop.
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let funusRun = null;
/**
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let staffSlap = null;
/** @type {{ canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number } | null} */
let meleeSwordBlit = null;
/**
 * Four burst frames in order: 1 -> 2 -> 3 -> 4 -> loop.
 * @type {{ frames: { canvas: HTMLCanvasElement; cx: number; cy: number; cw: number; ch: number }[] } | null}
 */
let fireBurstAnim = null;

function globalAlphaBbox(d, iw, ih) {
  let minX = iw;
  let minY = ih;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < ih; y += 1) {
    for (let x = 0; x < iw; x += 1) {
      if (d[(y * iw + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX > maxX) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Key plate to canvas: purple out + bottom text strip; returns canvas + imagedata.
 */
function keyPercivalToCanvas(img) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return null;
  const c = document.createElement("canvas");
  c.width = iw;
  c.height = ih;
  const c2 = c.getContext("2d", { willReadFrequently: true });
  if (!c2) return null;
  c2.imageSmoothingEnabled = false;
  c2.drawImage(img, 0, 0);
  const im = c2.getImageData(0, 0, iw, ih);
  const d = im.data;
  const c00 = 0;
  const c10 = (iw - 1) * 4;
  const c01 = (ih - 1) * iw * 4;
  const c11 = ((ih - 1) * iw + (iw - 1)) * 4;
  const ba = (d[c00 + 3] + d[c10 + 3] + d[c01 + 3] + d[c11 + 3]) / 4;
  if (ba < 8) return { canvas: c, d, iw, ih };
  const br = (d[c00] + d[c10] + d[c01] + d[c11]) / 4;
  const bg = (d[c00 + 1] + d[c10 + 1] + d[c01 + 1] + d[c11 + 1]) / 4;
  const bb = (d[c00 + 2] + d[c10 + 2] + d[c01 + 2] + d[c11 + 2]) / 4;
  const thresh = 70 * 70;
  const textBandY = Math.floor(ih * 0.74);
  for (let p = 0; p < d.length; p += 4) {
    const y = (p / 4 / iw) | 0;
    const r = d[p] - br;
    const g = d[p + 1] - bg;
    const b = d[p + 2] - bb;
    if (r * r + g * g + b * b < thresh) {
      d[p + 3] = 0;
    } else if (y >= textBandY && d[p] + d[p + 1] + d[p + 2] > 650) {
      d[p + 3] = 0;
    }
  }
  c2.putImageData(im, 0, 0);
  return { canvas: c, d, iw, ih };
}

/**
 * Staff frames use a strict corner-color key so only the maroon plate gets removed.
 * Remaining pixels are forced opaque to avoid a washed/translucent staff look.
 */
function keyStaffToCanvas(img) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return null;
  const c = document.createElement("canvas");
  c.width = iw;
  c.height = ih;
  const c2 = c.getContext("2d", { willReadFrequently: true });
  if (!c2) return null;
  c2.imageSmoothingEnabled = false;
  c2.drawImage(img, 0, 0);
  const im = c2.getImageData(0, 0, iw, ih);
  const d = im.data;
  const c00 = 0;
  const c10 = (iw - 1) * 4;
  const c01 = (ih - 1) * iw * 4;
  const c11 = ((ih - 1) * iw + (iw - 1)) * 4;
  const ba = (d[c00 + 3] + d[c10 + 3] + d[c01 + 3] + d[c11 + 3]) / 4;
  if (ba < 8) return { canvas: c, d, iw, ih };
  const br = (d[c00] + d[c10] + d[c01] + d[c11]) / 4;
  const bg = (d[c00 + 1] + d[c10 + 1] + d[c01 + 1] + d[c11 + 1]) / 4;
  const bb = (d[c00 + 2] + d[c10 + 2] + d[c01 + 2] + d[c11 + 2]) / 4;
  const bgThresh = 26 * 26;
  for (let p = 0; p < d.length; p += 4) {
    const r = d[p] - br;
    const g = d[p + 1] - bg;
    const b = d[p + 2] - bb;
    if (r * r + g * g + b * b < bgThresh) {
      d[p + 3] = 0;
    } else if (d[p + 3] > 0) {
      d[p + 3] = 255;
    }
  }
  c2.putImageData(im, 0, 0);
  return { canvas: c, d, iw, ih };
}

/** Single idle: tight crop. */
function buildPercivalIdleBlit(img) {
  const k = keyPercivalToCanvas(img);
  if (!k) return null;
  const { canvas, d, iw, ih } = k;
  const bb = globalAlphaBbox(d, iw, ih);
  if (!bb) return null;
  return {
    canvas,
    cx: bb.minX,
    cy: bb.minY,
    cw: bb.maxX - bb.minX + 1,
    ch: bb.maxY - bb.minY + 1,
  };
}

/** Staff frames: maroon keyed out, but sprite pixels stay fully opaque. */
/** Frames that are already transparent skip color keying, even with one stray opaque corner. */
function transparentCharacterBlit(img) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return null;
  const canvas = document.createElement("canvas");
  canvas.width = iw;
  canvas.height = ih;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, iw, ih).data;
  const corners = [0, iw - 1, (ih - 1) * iw, iw * ih - 1];
  if (corners.filter((i) => d[i * 4 + 3] < 8).length < 3) return null;
  const bb = globalAlphaBbox(d, iw, ih);
  if (!bb) return null;
  return { canvas, cx: bb.minX, cy: bb.minY, cw: bb.maxX - bb.minX + 1, ch: bb.maxY - bb.minY + 1 };
}

/** Crops a character frame to its main body, dropping stray specks and leftover labels. */
function buildCharacterBlit(img) {
  const bl = transparentCharacterBlit(img) || buildPercivalIdleBlit(img);
  if (!bl) return null;
  const { cx, cy, cw, ch } = bl;
  const g = bl.canvas.getContext("2d");
  const im = g.getImageData(cx, cy, cw, ch);
  const d = im.data;
  const label = new Int32Array(cw * ch);
  const stack = new Int32Array(cw * ch);
  let best = 0;
  let bestSize = 0;
  let next = 0;
  for (let start = 0; start < cw * ch; start += 1) {
    if (label[start] || d[start * 4 + 3] <= 28) continue;
    next += 1;
    let top = 0;
    let size = 0;
    label[start] = next;
    stack[top++] = start;
    while (top > 0) {
      const i = stack[--top];
      size += 1;
      const x = i % cw;
      const y = (i / cw) | 0;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(ch - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(cw - 1, x + 1); nx += 1) {
          const n = ny * cw + nx;
          if (label[n] || d[n * 4 + 3] <= 28) continue;
          label[n] = next;
          stack[top++] = n;
        }
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = next;
    }
  }
  for (let i = 0; i < cw * ch; i += 1) {
    if (label[i] !== best) d[i * 4 + 3] = 0;
  }
  g.putImageData(im, cx, cy);
  const bb = globalAlphaBbox(d, cw, ch);
  return { canvas: bl.canvas, cx: cx + bb.minX, cy: cy + bb.minY, cw: bb.maxX - bb.minX + 1, ch: bb.maxY - bb.minY + 1 };
}

function buildStaffSlapBlit(img) {
  const k = keyStaffToCanvas(img);
  if (!k) return null;
  const { canvas, d, iw, ih } = k;
  const bb = globalAlphaBbox(d, iw, ih);
  if (!bb) return null;
  return {
    canvas,
    cx: bb.minX,
    cy: bb.minY,
    cw: bb.maxX - bb.minX + 1,
    ch: bb.maxY - bb.minY + 1,
  };
}

function buildFireBurstFrameBlit(img) {
  const k = keyPercivalToCanvas(img);
  if (!k) return null;
  const { canvas, d, iw, ih } = k;
  const bb = globalAlphaBbox(d, iw, ih);
  if (!bb) return null;
  return {
    canvas,
    cx: bb.minX,
    cy: bb.minY,
    cw: bb.maxX - bb.minX + 1,
    ch: bb.maxY - bb.minY + 1,
  };
}

function initPercivalIdleBlit() {
  if (!percivalIdleImage.naturalWidth) return;
  percivalIdleBlit = buildCharacterBlit(percivalIdleImage);
}
percivalIdleImage.onload = initPercivalIdleBlit;
percivalIdleImage.src = PERCIVAL_IDLE_URL;
if (percivalIdleImage.complete) initPercivalIdleBlit();

function initPercivalHitBlit() {
  if (!percivalHitImage.naturalWidth) return;
  percivalHitBlit = buildCharacterBlit(percivalHitImage);
}
percivalHitImage.onload = initPercivalHitBlit;
percivalHitImage.src = PERCIVAL_HIT_URL;
if (percivalHitImage.complete) initPercivalHitBlit();

function initGuy2IdleBlit() {
  if (!guy2IdleImage.naturalWidth) return;
  guy2IdleBlit = buildCharacterBlit(guy2IdleImage);
}
guy2IdleImage.onload = initGuy2IdleBlit;
guy2IdleImage.src = GUY2_IDLE_URL;
if (guy2IdleImage.complete) initGuy2IdleBlit();

function initGuy2HitBlit() {
  if (!guy2HitImage.naturalWidth) return;
  guy2HitBlit = buildCharacterBlit(guy2HitImage);
}
guy2HitImage.onload = initGuy2HitBlit;
guy2HitImage.src = GUY2_HIT_URL;
if (guy2HitImage.complete) initGuy2HitBlit();

function initDragonIdleBlit() {
  if (!dragonIdleImage.naturalWidth) return;
  dragonIdleBlit = buildCharacterBlit(dragonIdleImage);
}
dragonIdleImage.onload = initDragonIdleBlit;
dragonIdleImage.src = DRAGON_IDLE_URL;
if (dragonIdleImage.complete) initDragonIdleBlit();

function initFunusIdleBlit() {
  if (!funusIdleImage.naturalWidth) return;
  funusIdleBlit = buildCharacterBlit(funusIdleImage);
}
funusIdleImage.onload = initFunusIdleBlit;
funusIdleImage.src = FUNUS_IDLE_URL;
if (funusIdleImage.complete) initFunusIdleBlit();

function initMeleeSwordBlit() {
  if (!meleeSwordImage.naturalWidth) return;
  meleeSwordBlit = buildPercivalIdleBlit(meleeSwordImage);
}
meleeSwordImage.onload = initMeleeSwordBlit;
meleeSwordImage.src = MELEE_SWORD_URL;
if (meleeSwordImage.complete) initMeleeSwordBlit();

fireBreathRightImage.src = FIRE_BREATH_RIGHT_URL;
fireBreathLeftImage.src = FIRE_BREATH_LEFT_URL;
castlePlatformBgImage.src = CASTLE_PLATFORM_BG_URL;
waterfallBgImage.src = WATERFALL_BG_URL;
forestBgImage.src = FOREST_BG_URL;
castleWideBgImage.src = CASTLE_WIDE_BG_URL;

function tryInitFireBurstFrames() {
  for (let i = 0; i < fireBurstFrameImages.length; i += 1) {
    const im = fireBurstFrameImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < fireBurstFrameImages.length; i += 1) {
    const b = buildFireBurstFrameBlit(fireBurstFrameImages[i]);
    if (!b) return;
    frames.push(b);
  }
  fireBurstAnim = { frames };
}
for (let i = 0; i < fireBurstFrameImages.length; i += 1) {
  fireBurstFrameImages[i].onload = tryInitFireBurstFrames;
  fireBurstFrameImages[i].src = FIRE_BURST_FRAME_URLS[i];
  if (fireBurstFrameImages[i].complete) tryInitFireBurstFrames();
}

function tryInitGuy2Run() {
  for (let i = 0; i < guy2RunImages.length; i += 1) {
    const im = guy2RunImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < guy2RunImages.length; i += 1) {
    const b = buildCharacterBlit(guy2RunImages[i]);
    if (!b) return;
    frames.push(b);
  }
  guy2Run = { frames };
}
for (let i = 0; i < guy2RunImages.length; i += 1) {
  guy2RunImages[i].onload = tryInitGuy2Run;
  guy2RunImages[i].src = GUY2_RUN_URLS[i];
  if (guy2RunImages[i].complete) tryInitGuy2Run();
}

function tryInitPercivalRun() {
  for (let i = 0; i < percivalRunImages.length; i += 1) {
    const im = percivalRunImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < percivalRunImages.length; i += 1) {
    const b = buildCharacterBlit(percivalRunImages[i]);
    if (!b) return;
    frames.push(b);
  }
  percivalRun = { frames };
}
for (let i = 0; i < percivalRunImages.length; i += 1) {
  percivalRunImages[i].onload = tryInitPercivalRun;
  percivalRunImages[i].src = PERCIVAL_RUN_URLS[i];
  if (percivalRunImages[i].complete) tryInitPercivalRun();
}

function tryInitDragonRun() {
  for (let i = 0; i < dragonRunImages.length; i += 1) {
    const im = dragonRunImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < dragonRunImages.length; i += 1) {
    const b = buildCharacterBlit(dragonRunImages[i]);
    if (!b) return;
    frames.push(b);
  }
  dragonRun = { frames };
}
for (let i = 0; i < dragonRunImages.length; i += 1) {
  dragonRunImages[i].onload = tryInitDragonRun;
  dragonRunImages[i].src = DRAGON_RUN_URLS[i];
  if (dragonRunImages[i].complete) tryInitDragonRun();
}

function tryInitFunusRun() {
  for (let i = 0; i < funusRunImages.length; i += 1) {
    const im = funusRunImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < funusRunImages.length; i += 1) {
    const b = buildCharacterBlit(funusRunImages[i]);
    if (!b) return;
    frames.push(b);
  }
  funusRun = { frames };
}
for (let i = 0; i < funusRunImages.length; i += 1) {
  funusRunImages[i].onload = tryInitFunusRun;
  funusRunImages[i].src = FUNUS_RUN_URLS[i];
  if (funusRunImages[i].complete) tryInitFunusRun();
}

function tryInitStaffSlap() {
  for (let i = 0; i < staffSlapImages.length; i += 1) {
    const im = staffSlapImages[i];
    if (!im.complete || !im.naturalWidth) return;
  }
  const frames = [];
  for (let i = 0; i < staffSlapImages.length; i += 1) {
    const b = buildStaffSlapBlit(staffSlapImages[i]);
    if (!b) return;
    frames.push(b);
  }
  staffSlap = { frames };
}
for (let i = 0; i < staffSlapImages.length; i += 1) {
  staffSlapImages[i].onload = tryInitStaffSlap;
  staffSlapImages[i].src = STAFF_SLAP_URLS[i];
  if (staffSlapImages[i].complete) tryInitStaffSlap();
}

function defaultKeyBindings() {
  return {
    p0: {
      left: "KeyA",
      right: "KeyD",
      jump: "KeyW",
      melee: "Space",
      charge: "KeyS",
      attack: "KeyS",
      fire: "",
      groundPound: "",
      teleport: "",
      suplex: "",
    },
    p1: {
      left: "ArrowLeft",
      right: "ArrowRight",
      jump: "ArrowUp",
      melee: "Comma",
      charge: "ArrowDown",
      attack: "ArrowDown",
      fire: "",
      groundPound: "",
      teleport: "",
      suplex: "",
    },
    online: {
      left: "KeyA",
      right: "KeyD",
      jump: "KeyW",
      melee: "KeyF",
      orb: "KeyS",
      fire: "",
      groundPound: "",
      teleport: "",
      suplex: "",
    },
  };
}

let keyBindings = defaultKeyBindings();

function loadKeyBindings() {
  try {
    const raw = localStorage.getItem(BINDINGS_STORAGE_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    const def = defaultKeyBindings();
    keyBindings = {
      ...def,
      p0: { ...def.p0, ...(o.p0 || {}) },
      p1: { ...def.p1, ...(o.p1 || {}) },
      online: { ...def.online, ...(o.online || {}) },
    };
    if (!keyBindings.p1.melee) keyBindings.p1.melee = def.p1.melee;
    if (!keyBindings.p1.charge) keyBindings.p1.charge = def.p1.charge;
    if (keyBindings.p0.fire == null) keyBindings.p0.fire = def.p0.fire;
    if (keyBindings.p0.groundPound == null) keyBindings.p0.groundPound = def.p0.groundPound;
    if (keyBindings.p0.teleport == null) keyBindings.p0.teleport = def.p0.teleport;
    if (keyBindings.p1.fire == null) keyBindings.p1.fire = def.p1.fire;
    if (keyBindings.p1.groundPound == null) keyBindings.p1.groundPound = def.p1.groundPound;
    if (keyBindings.p1.teleport == null) keyBindings.p1.teleport = def.p1.teleport;
    keyBindings.p0.attack = keyBindings.p0.charge;
    keyBindings.p1.attack = keyBindings.p1.charge;
    if (!keyBindings.online.melee) keyBindings.online.melee = def.online.melee;
    if (!keyBindings.online.orb) keyBindings.online.orb = keyBindings.online.attack || def.online.orb;
    if (keyBindings.online.fire == null) keyBindings.online.fire = def.online.fire;
    if (keyBindings.online.groundPound == null) keyBindings.online.groundPound = def.online.groundPound;
    if (keyBindings.online.teleport == null) keyBindings.online.teleport = def.online.teleport;
  } catch (_) {
    /* ignore */
  }
}

function saveKeyBindings() {
  try {
    localStorage.setItem(BINDINGS_STORAGE_KEY, JSON.stringify(keyBindings));
  } catch (_) {
    /* ignore */
  }
}

/** Player progression, kept on this device. Winning a match against the bot or online earns levels. */
const PLAYER_LEVEL_STORAGE_KEY = "doubledoof-player-level-v1";
const LEVELS_PER_MATCH_WIN = 5;
let playerLevel = 1;

function loadPlayerLevel() {
  try {
    const saved = Number(localStorage.getItem(PLAYER_LEVEL_STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved > playerLevel) playerLevel = saved;
  } catch (_) {
    /* ignore */
  }
}

function snakeWeaponUnlocked() {
  return playerLevel >= AddonCatalog.SNAKE_WEAPON.unlockLevel;
}

function awardMatchWinLevels() {
  loadPlayerLevel();
  playerLevel += LEVELS_PER_MATCH_WIN;
  try {
    localStorage.setItem(PLAYER_LEVEL_STORAGE_KEY, String(playerLevel));
  } catch (_) {
    /* ignore */
  }
}

function bindingCodesFlat() {
  const s = new Set();
  const add = (c) => {
    if (typeof c === "string" && c.length) s.add(c);
  };
  const { p0, p1, online } = keyBindings;
  add(p0.left);
  add(p0.right);
  add(p0.jump);
  add(p0.melee);
  add(p0.charge);
  add(p0.attack);
  add(p0.fire);
  add(p0.groundPound);
  add(p0.teleport);
  add(p0.suplex);
  add(p1.left);
  add(p1.right);
  add(p1.jump);
  add(p1.melee);
  add(p1.charge);
  add(p1.attack);
  add(p1.fire);
  add(p1.groundPound);
  add(p1.teleport);
  add(p1.suplex);
  add(online.left);
  add(online.right);
  add(online.jump);
  add(online.melee);
  add(online.orb);
  add(online.fire);
  add(online.groundPound);
  add(online.teleport);
  add(online.suplex);
  return s;
}

function shouldPreventGameKey(code) {
  return bindingCodesFlat().has(code);
}

function p0FireKey() {
  return keyBindings.p0.charge;
}

function p1FireKey() {
  return keyBindings.p1.charge;
}

function onlineK() {
  return keyBindings.online;
}

let remapState = {
  active: false,
  /** @type {"p0"|"p1"|"online"|""} */
  target: "",
  fields: [],
  i: 0,
  temp: {},
};

function clearArcadeExtra() {
  if (arcadeExtraEl) arcadeExtraEl.innerHTML = "";
}

function formatKeyLabel(code) {
  if (!code) return "?";
  if (code === "Space") return "Space";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Arrow")) return code.replace("Arrow", "");
  return code;
}

function describeBindings(playerIdx, b = defaultBindingsForPlayer(playerIdx)) {
  return `Move <kbd>${formatKeyLabel(b.left)}</kbd> / <kbd>${formatKeyLabel(b.right)}</kbd>, jump <kbd>${formatKeyLabel(b.jump)}</kbd>, melee <kbd>${formatKeyLabel(b.melee)}</kbd>, charge <kbd>${formatKeyLabel(b.charge)}</kbd>`;
}

function describeOnlineBindings(b = defaultKeyBindings().online) {
  return `Move <kbd>${formatKeyLabel(b.left)}</kbd> / <kbd>${formatKeyLabel(b.right)}</kbd>, jump <kbd>${formatKeyLabel(b.jump)}</kbd>, melee <kbd>${formatKeyLabel(b.melee)}</kbd>, orb <kbd>${formatKeyLabel(b.orb)}</kbd>`;
}

function wizardFieldsForPlayer() {
  return [
    { id: "left", label: "Move left" },
    { id: "right", label: "Move right" },
    { id: "jump", label: "Jump" },
    { id: "melee", label: "Melee (sword / bat swing)" },
    { id: "charge", label: "Charge shot (hold for orb, release to fire)" },
  ];
}

function wizardFieldsOnline() {
  return [
    { id: "left", label: "Move left" },
    { id: "right", label: "Move right" },
    { id: "jump", label: "Jump" },
    { id: "melee", label: "Melee attack" },
    { id: "orb", label: "Orb charge/shot" },
  ];
}

function teardownRemapWizard() {
  if (!remapState.active) return;
  remapState.active = false;
  remapState.target = "";
  window.removeEventListener("keydown", onRemapKeydown, true);
}

const REMAP_FIELDS = ["left", "right", "jump", "melee", "charge"];

/** Only Player 2 in local multiplayer must avoid keys, since Player 1 picks first. */
function collectOtherPlayerCodes(target) {
  if (target !== "p1" || mode !== "multi") return new Set();
  return new Set(REMAP_FIELDS.map((f) => keyBindings.p0[f]).filter(Boolean));
}

/** Default layout for a player. Player 2 falls back to free keys if Player 1 took any defaults. */
function defaultBindingsForPlayer(playerIdx) {
  const d = defaultKeyBindings();
  if (playerIdx === 0) return { ...d.p0 };
  const used = collectOtherPlayerCodes("p1");
  const layouts = [
    d.p1,
    d.p0,
    { left: "KeyJ", right: "KeyL", jump: "KeyI", melee: "KeyH", charge: "KeyK" },
  ];
  const layout = layouts.find((l) => REMAP_FIELDS.every((f) => !used.has(l[f]))) || d.p1;
  const next = { ...d.p1 };
  for (const f of REMAP_FIELDS) next[f] = layout[f];
  next.attack = next.charge;
  return next;
}

const CUSTOM_BINDINGS_STORAGE_KEY = "doubledoof-custom-bindings-v1";
let customBindings = {};

function remapFieldsFor(target) {
  return (target === "online" ? wizardFieldsOnline() : wizardFieldsForPlayer()).map((f) => f.id);
}

function rememberCustomBindings(target) {
  customBindings[target] = Object.fromEntries(remapFieldsFor(target).map((f) => [f, keyBindings[target][f]]));
  try {
    localStorage.setItem(CUSTOM_BINDINGS_STORAGE_KEY, JSON.stringify(customBindings));
  } catch (_) {
    /* ignore */
  }
}

/** The player's last custom layout, unless it is the default or clashes with Player 1. */
function savedCustomBindings(target) {
  let layout = customBindings[target];
  if (!layout) {
    try {
      layout = JSON.parse(localStorage.getItem(CUSTOM_BINDINGS_STORAGE_KEY) || "{}")?.[target];
    } catch (_) {
      /* ignore */
    }
  }
  layout = layout || keyBindings[target];
  const fields = remapFieldsFor(target);
  const codes = fields.map((f) => layout[f]);
  const taken = collectOtherPlayerCodes(target);
  if (codes.some((c) => typeof c !== "string" || !c || taken.has(c)) || new Set(codes).size !== codes.length) return null;
  const def = target === "online" ? defaultKeyBindings().online : defaultBindingsForPlayer(target === "p0" ? 0 : 1);
  if (fields.every((f) => layout[f] === def[f])) return null;
  return Object.fromEntries(fields.map((f) => [f, layout[f]]));
}

function addSavedBindingsOption(target, summary) {
  const saved = savedCustomBindings(target);
  if (!saved) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.dataset.action = `bind_saved_${target}`;
  btn.textContent = "Use my saved keys";
  arcadeActionsEl.prepend(btn);
  if (arcadeExtraEl) {
    arcadeExtraEl.innerHTML = `<p class="arcade-bind-summary">Saved: ${summary(saved)}</p><p class="arcade-bind-summary">Default: ${summary()}</p>`;
  }
}

function showRemapPrompt() {
  if (!arcadeExtraEl) return;
  const f = remapState.fields[remapState.i];
  arcadeExtraEl.innerHTML = `<p class="bind-hint">Press a key</p><p><strong>${f.label}</strong></p><p class="bind-muted">Esc — cancel this mapping</p>`;
}

function onRemapKeydown(e) {
  if (!remapState.active) return;
  if (e.repeat) return;
  e.preventDefault();
  e.stopPropagation();
  const backTarget = remapState.target;
  if (e.code === "Escape") {
    teardownRemapWizard();
    if (backTarget === "p0") setArcadeStep("controls_p1");
    else if (backTarget === "p1") setArcadeStep("controls_p2");
    else if (backTarget === "online") setArcadeStep("controls_online");
    return;
  }
  const blocked = new Set([
    "Tab",
    "F5",
    "F11",
    "F12",
    "MetaLeft",
    "MetaRight",
    "ContextMenu",
    "CapsLock",
  ]);
  if (!e.code || blocked.has(e.code)) return;
  const field = remapState.fields[remapState.i];
  const takenByP1 = collectOtherPlayerCodes(remapState.target).has(e.code);
  if (takenByP1 || Object.values(remapState.temp).includes(e.code)) {
    const reason = takenByP1 ? "Player 1 is using that key" : "That key is already used";
    arcadeExtraEl.innerHTML = `<p class="bind-hint">${reason}</p><p><strong>${field.label}</strong></p><p class="bind-muted">Try a different key · Esc to cancel</p>`;
    return;
  }
  remapState.temp[field.id] = e.code;
  remapState.i += 1;
  if (remapState.i >= remapState.fields.length) {
    commitRemap();
    return;
  }
  showRemapPrompt();
}

function commitRemap() {
  const t = remapState.target;
  if (t === "online") {
    keyBindings.online = { ...keyBindings.online, ...remapState.temp };
  } else if (t === "p0") {
    const next = { ...keyBindings.p0, ...remapState.temp };
    next.attack = next.charge;
    keyBindings.p0 = next;
  } else if (t === "p1") {
    const next = { ...keyBindings.p1, ...remapState.temp };
    next.attack = next.charge;
    keyBindings.p1 = next;
  }
  rememberCustomBindings(t);
  saveKeyBindings();
  teardownRemapWizard();
  clearArcadeExtra();
  if (t === "online") {
    continueAfterControls(0);
    return;
  }
  continueAfterControls(t === "p1" ? 1 : 0);
}

function startRemapWizard(playerIdx) {
  teardownRemapWizard();
  remapState.active = true;
  remapState.target = playerIdx === 0 ? "p0" : "p1";
  remapState.fields = wizardFieldsForPlayer();
  remapState.i = 0;
  remapState.temp = {};
  arcadeStep = "remap";
  stepLabelEl.textContent = "Control setup";
  arcadeTitleEl.textContent = playerIdx === 0 ? "Player 1 — set keys" : "Player 2 — set keys";
  arcadeTextEl.textContent = "";
  arcadeActionsEl.innerHTML = "";
  clearArcadeExtra();
  overlayEl.classList.remove("hidden");
  window.addEventListener("keydown", onRemapKeydown, true);
  showRemapPrompt();
}

function startRemapWizardOnline() {
  teardownRemapWizard();
  remapState.active = true;
  remapState.target = "online";
  remapState.fields = wizardFieldsOnline();
  remapState.i = 0;
  remapState.temp = {};
  arcadeStep = "remap";
  stepLabelEl.textContent = "Control setup";
  arcadeTitleEl.textContent = "Your keys (online)";
  arcadeTextEl.textContent = "";
  arcadeActionsEl.innerHTML = "";
  clearArcadeExtra();
  overlayEl.classList.remove("hidden");
  window.addEventListener("keydown", onRemapKeydown, true);
  showRemapPrompt();
}

function resetPlayerBindingsDefault(playerIdx) {
  keyBindings[playerIdx === 0 ? "p0" : "p1"] = defaultBindingsForPlayer(playerIdx);
  saveKeyBindings();
}

function resetOnlineBindingsDefault() {
  const d = defaultKeyBindings();
  keyBindings.online = { ...d.online };
  saveKeyBindings();
}

function renderControlChoiceScreen(playerIdx) {
  const name = playerIdx === 0 ? "Player 1 (Blue)" : "Player 2 (Red)";
  stepLabelEl.textContent = "Control setup";
  arcadeTitleEl.textContent = `${name}`;
  arcadeTextEl.textContent = isTouchDevice
    ? "On phone the on-screen stick and buttons are ready. Swipe if you want to remap keys, or Choose Keep default."
    : "Before the round, choose the default layout or map your own keys. You will be asked to press one key for each action.";
  arcadeActionsEl.innerHTML = "";
  if (arcadeExtraEl) arcadeExtraEl.innerHTML = `<p class="arcade-bind-summary">${describeBindings(playerIdx)}</p>`;

  if (isTouchDevice) {
    arcadeCardEl?.classList.add("arcade-card--carousel");
    arcadeActionsEl.classList.add("arcade-actions--char-pick");
    const keepId = playerIdx === 0 ? "bind0_keep" : "bind1_keep";
    const mapId = playerIdx === 0 ? "bind0_map" : "bind1_map";
    const picker = buildSwipePicker({
      options: [
        { id: keepId, label: "Keep default", enabled: true },
        { id: mapId, label: "Create new mapping", enabled: true },
      ],
      selectedId: keepId,
      ariaLabel: "Control options, swipe sideways",
      chooseAction: keepId,
      chooseLabel: (opt) => `Choose ${opt.label}`,
      buildSlide(opt) {
        const body = document.createElement("div");
        body.className = "swipe-picker-slide-body swipe-picker-slide-body--mode";
        const text = document.createElement("span");
        text.className = "char-tile-label";
        text.textContent = opt.label;
        const desc = document.createElement("span");
        desc.className = "char-slide-desc";
        desc.textContent =
          opt.id === keepId
            ? "Use the built-in joystick and buttons."
            : "Map custom keys (mostly for keyboard play).";
        body.append(text, desc);
        return body;
      },
    });
    const sync = () => {
      const selected = picker.getSelected();
      if (selected) picker.choose.dataset.action = selected.id;
    };
    picker.scroller.addEventListener("scroll", sync, { passive: true });
    sync();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "swipe-picker-back";
    back.dataset.action = playerIdx === 0 ? "bind0_back" : "bind1_back";
    back.textContent = "Back";
    picker.actions.insertBefore(back, picker.choose);
    arcadeActionsEl.appendChild(picker.root);
  } else {
    const keep = document.createElement("button");
    keep.type = "button";
    keep.dataset.action = playerIdx === 0 ? "bind0_keep" : "bind1_keep";
    keep.textContent = "Keep default";
    arcadeActionsEl.appendChild(keep);
    addSavedBindingsOption(`p${playerIdx}`, (b) => describeBindings(playerIdx, b));

    const map = document.createElement("button");
    map.type = "button";
    map.dataset.action = playerIdx === 0 ? "bind0_map" : "bind1_map";
    map.textContent = "Create new mapping";
    arcadeActionsEl.appendChild(map);

    const back = document.createElement("button");
    back.type = "button";
    back.dataset.action = playerIdx === 0 ? "bind0_back" : "bind1_back";
    back.textContent = "Back";
    arcadeActionsEl.appendChild(back);
  }

  overlayEl.classList.remove("hidden");
}

function renderOnlineControlChoice() {
  stepLabelEl.textContent = "Control setup";
  arcadeTitleEl.textContent = "Your keys (online)";
  arcadeTextEl.textContent =
    "Map movement, jump, melee, and orb first. Then pick a power and map its key. These keys apply on blue or red side.";
  arcadeActionsEl.innerHTML = "";
  if (arcadeExtraEl) arcadeExtraEl.innerHTML = `<p class="arcade-bind-summary">${describeOnlineBindings()}</p>`;

  const keep = document.createElement("button");
  keep.type = "button";
  keep.dataset.action = "online_bind_keep";
  keep.textContent = "Keep default";
  arcadeActionsEl.appendChild(keep);
  addSavedBindingsOption("online", (b) => describeOnlineBindings(b));

  const map = document.createElement("button");
  map.type = "button";
  map.dataset.action = "online_bind_map";
  map.textContent = "Create new mapping";
  arcadeActionsEl.appendChild(map);

  const back = document.createElement("button");
  back.type = "button";
  back.dataset.action = "online_bind_back";
  back.textContent = "Back";
  arcadeActionsEl.appendChild(back);

  overlayEl.classList.remove("hidden");
}

function activeLoadoutForPlayer(playerIdx) {
  return mode === "online" ? selectedOnlineLoadout : selectedLoadouts[playerIdx];
}

function playerLabelForSetup(playerIdx) {
  if (mode === "online") return "Your fighter";
  return playerIdx === 0 ? "Player 1 (Blue)" : "Player 2 (Red)";
}

function characterPowerText(opt) {
  if (opt.id === AddonCatalog.SNAKE_FIGHTER.id) {
    const lock = opt.enabled ? "" : `Unlocks at Level ${AddonCatalog.SNAKE_FIGHTER.unlockLevel}. `;
    return `${lock}Cobra fighter with +${AddonCatalog.SNAKE_FIGHTER.bonusHp} max health, or +${AddonCatalog.SNAKE_FIGHTER.snakeBonusHp} with the Snake weapon. Starts every match with two abilities. Uses the sword, staff, or Snake weapon.`;
  }
  if (opt.id === "knight") {
    return "Balanced fighter. Sword is a fast 8-damage swing with no cooldown. Staff hits for 15, knocks harder, reaches farther during a swing, and recovers slower. Comeback cards add the special powers.";
  }
  if (opt.id === "dragon") {
    return "Fire-aligned fighter with the same sword and staff. After a loss, Fire Breath is offered more often, and only Dragon can take it: hold to breathe flame that damages and slows.";
  }
  if (opt.id === "funus") {
    return "Fungal fighter with the same sword and staff. Special powers come from comeback cards — poisons, traps, and blooms — after you lose a round.";
  }
  const pack = (window.AddonCatalog?.ADDON_PACKS || []).find((entry) => entry.id === opt.body);
  const row = (addonLive?.playable || []).find((entry) => entry.id === opt.id);
  const kit = (row?.weapons || [])
    .map((weapon) => {
      if (weapon.id === "bow") return `${weapon.name}: ${bowStatsText(weapon)}`;
      const reach = weapon.rangeScale && weapon.rangeScale !== 1 ? `, ${Number(weapon.rangeScale).toFixed(2)}× reach` : "";
      const cooldown = weapon.cooldownMs ? `, ${weapon.cooldownMs}ms cooldown` : "";
      return `${weapon.name}: ${weapon.damage} damage${cooldown}${reach}`;
    })
    .join(". ");
  return `${pack?.blurb || ""} ${kit}`.trim();
}

function coreCharacterBlit(characterId) {
  if (characterId === "dragon") return dragonIdleBlit;
  if (characterId === "funus") return funusIdleBlit;
  if (characterId === "knight") return percivalIdleBlit;
  return null;
}

function paintCoreCharacterPreview(canvas, characterId) {
  const g = canvas.getContext("2d");
  if (!g) return false;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const bl = coreCharacterBlit(characterId);
  if (!bl) return false;
  const pad = 4;
  const s = Math.min((canvas.width - pad * 2) / bl.cw, (canvas.height - pad * 2) / bl.ch) * (fighterDrawH(characterId) / PLAYER_DRAW_H);
  const dw = bl.cw * s;
  const dh = bl.ch * s;
  g.drawImage(
    bl.canvas,
    bl.cx,
    bl.cy,
    bl.cw,
    bl.ch,
    (canvas.width - dw) / 2,
    canvas.height - dh - 2,
    dw,
    dh
  );
  return true;
}

/** Draws the in-game sword or staff diagonally, tip toward the top right. */
function paintCoreWeaponPreview(canvas, weaponId) {
  const bl = weaponId === "staff" ? staffSlap?.frames?.[0] : meleeSwordBlit;
  if (!bl) return false;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.imageSmoothingEnabled = false;
  // Both sprites point left. A 45 degree tilt needs (w + h) / sqrt(2) of width.
  const length = (canvas.width * (weaponId === "staff" ? 0.86 : 0.72) * Math.SQRT2) / (bl.cw + bl.ch);
  g.save();
  g.translate(canvas.width / 2, canvas.height / 2);
  g.scale(-1, 1);
  g.rotate(Math.PI / 4);
  const w = bl.cw * length;
  const h = bl.ch * length;
  g.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -w / 2, -h / 2, w, h);
  g.restore();
  return true;
}

function appendLoadoutPreview(preview, opt, isCharacter, index) {
  if (isCharacter && opt.body && window.Fighters) {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 112;
    canvas.className = "char-tile-canvas";
    Fighters.paintFighterPreview(canvas, opt.body, opt.color);
    preview.appendChild(canvas);
    return;
  }
  if (isCharacter) {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 112;
    canvas.className = "char-tile-canvas";
    if (paintCoreCharacterPreview(canvas, opt.id)) {
      preview.appendChild(canvas);
      return;
    }
  }
  if (!isCharacter && (opt.id === "sword" || opt.id === "staff")) {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 224;
    canvas.className = "char-tile-canvas";
    if (paintCoreWeaponPreview(canvas, opt.id)) {
      preview.appendChild(canvas);
      return;
    }
    // The art may still be loading; swap it in once it arrives.
    const images = opt.id === "staff" ? staffSlapImages : [meleeSwordImage];
    const retry = () => {
      if (canvas.isConnected || !paintCoreWeaponPreview(canvas, opt.id)) return;
      preview.replaceChildren(canvas);
    };
    for (const img of images) if (!img.complete) img.addEventListener("load", retry, { once: true });
  }
  if (!isCharacter && opt.id !== "sword" && opt.id !== "staff" && window.Fighters) {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 112;
    canvas.className = "char-tile-canvas";
    Fighters.paintWeaponPreview(canvas, opt.id, opt.theme || "forest");
    preview.appendChild(canvas);
    return;
  }
  preview.textContent = opt.enabled
    ? isCharacter
      ? opt.id === "dragon"
        ? "D"
        : opt.id === "funus"
          ? "F"
          : "K"
      : opt.id === "staff"
        ? "T"
        : "S"
    : String(index + 1);
}

/** Portrait phones CSS-rotate `.app` 90deg (CW); map viewport deltas into carousel local-X. */
function isCssRotatedPhoneLayout() {
  if (!isTouchDevice) return false;
  if (document.documentElement.classList.contains("safari-isl-active")) return false;
  return window.matchMedia("(orientation: portrait)").matches && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Finger delta along the carousel's local X axis (positive = visual right).
 * rotate(90deg) CW maps local +X → viewport +Y, so portrait uses dy.
 */
function swipeAxisDelta(dx, dy) {
  return isCssRotatedPhoneLayout() ? dy : dx;
}

/**
 * Horizontal snap carousel with UIScrollView / Core Animation-style paging:
 * finger tracks 1:1 while dragging; on release a flick (velocity) advances a page,
 * otherwise it settles by distance threshold, with an ease-out settle animation.
 * @param {{
 *   options: { id: string, enabled?: boolean }[],
 *   selectedId?: string,
 *   ariaLabel: string,
 *   buildSlide: (opt: any, index: number) => HTMLElement,
 *   chooseLabel?: (opt: any) => string,
 * }} cfg
 */
function buildSwipePicker(cfg) {
  const options = Array.isArray(cfg.options) ? cfg.options : [];
  const wrap = document.createElement("div");
  wrap.className = "swipe-picker";

  const scroller = document.createElement("div");
  scroller.className = "char-carousel swipe-picker-track";
  scroller.tabIndex = 0;
  scroller.setAttribute("role", "listbox");
  scroller.setAttribute("aria-label", cfg.ariaLabel || "Swipe to choose");

  const slides = [];
  let startIndex = 0;
  options.forEach((opt, i) => {
    const slide = document.createElement("div");
    slide.className = "char-slide swipe-picker-slide";
    slide.setAttribute("role", "option");
    slide.dataset.optionId = opt.id;
    if (opt.enabled === false) slide.classList.add("is-disabled");
    if (cfg.selectedId && cfg.selectedId === opt.id) {
      slide.classList.add("selected");
      startIndex = i;
    }
    slide.appendChild(cfg.buildSlide(opt, i));
    scroller.appendChild(slide);
    slides.push(slide);
  });

  const footer = document.createElement("div");
  footer.className = "swipe-picker-footer";
  const meta = document.createElement("div");
  meta.className = "swipe-picker-meta";
  const count = document.createElement("p");
  count.className = "char-carousel-count swipe-picker-count";
  const hint = document.createElement("p");
  hint.className = "swipe-picker-hint";
  hint.textContent = "Swipe or tap arrows";
  meta.append(count, hint);

  const dots = document.createElement("div");
  dots.className = "swipe-picker-dots";
  dots.setAttribute("aria-hidden", "true");
  options.forEach((_, i) => {
    const dot = document.createElement("span");
    dot.className = "swipe-picker-dot";
    if (i === startIndex) dot.classList.add("is-active");
    dots.appendChild(dot);
  });

  const nav = document.createElement("div");
  nav.className = "swipe-picker-nav";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "swipe-picker-arrow";
  prevBtn.setAttribute("aria-label", "Previous");
  prevBtn.textContent = "‹";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "swipe-picker-arrow";
  nextBtn.setAttribute("aria-label", "Next");
  nextBtn.textContent = "›";
  nav.append(prevBtn, nextBtn);

  const choose = document.createElement("button");
  choose.type = "button";
  choose.className = "swipe-picker-choose";
  choose.dataset.action = cfg.chooseAction || "swipe_choose";

  const actions = document.createElement("div");
  actions.className = "swipe-picker-actions";
  actions.appendChild(choose);

  // UIKit-ish paging thresholds (px/ms ≈ UIScrollView flick).
  const FLICK_VELOCITY = 0.45; // px per ms
  const DISTANCE_RATIO = 0.28; // settle to neighbor if dragged this far
  const SETTLE_MIN_MS = 220;
  const SETTLE_MAX_MS = 420;

  const slideWidth = () => Math.max(1, scroller.clientWidth || slides[0]?.offsetWidth || 1);

  let pageIndex = startIndex;
  let animFrame = 0;

  const clampIndex = (i) => Math.min(options.length - 1, Math.max(0, i));

  const currentIndex = () => pageIndex;

  const paint = () => {
    const index = pageIndex;
    const opt = options[index];
    count.textContent = options.length ? `${index + 1} / ${options.length}` : "";
    [...dots.children].forEach((dot, i) => dot.classList.toggle("is-active", i === index));
    slides.forEach((slide, i) => slide.classList.toggle("selected", i === index));
    prevBtn.disabled = index <= 0;
    nextBtn.disabled = index >= options.length - 1;
    if (opt) {
      choose.dataset.optionId = opt.id;
      choose.disabled = opt.enabled === false;
      choose.textContent =
        typeof cfg.chooseLabel === "function" ? cfg.chooseLabel(opt) : `Choose ${opt.label || opt.id}`;
    } else {
      choose.disabled = true;
      choose.textContent = "Choose";
    }
    return index;
  };

  const stopAnim = () => {
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = 0;
    }
  };

  const easeOutCubic = (t) => 1 - (1 - t) ** 3;

  const animateTo = (index, velocityPxPerMs = 0) => {
    if (!options.length) return;
    const i = clampIndex(index);
    pageIndex = i;
    const width = slideWidth();
    const from = scroller.scrollLeft;
    const to = i * width;
    const distance = Math.abs(to - from);
    if (distance < 0.5) {
      scroller.scrollLeft = to;
      paint();
      scroller.dispatchEvent(new Event("scroll"));
      return;
    }
    // Duration shortens with higher flick speed (Core Animation feel).
    const speed = Math.max(Math.abs(velocityPxPerMs), 0.25);
    const duration = Math.min(SETTLE_MAX_MS, Math.max(SETTLE_MIN_MS, distance / speed));
    stopAnim();
    scroller.classList.add("is-settling");
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const k = easeOutCubic(t);
      scroller.scrollLeft = from + (to - from) * k;
      if (t < 1) {
        animFrame = requestAnimationFrame(step);
      } else {
        animFrame = 0;
        scroller.scrollLeft = to;
        scroller.classList.remove("is-settling");
        paint();
      }
    };
    paint();
    animFrame = requestAnimationFrame(step);
    // Listeners that copy the selection must update before the first scroll event.
    scroller.dispatchEvent(new Event("scroll"));
  };

  const goTo = (index, smooth = true) => {
    if (smooth) animateTo(index, 0.55);
    else {
      stopAnim();
      pageIndex = clampIndex(index);
      scroller.scrollLeft = pageIndex * slideWidth();
      paint();
    }
  };

  /** Pick target page from release velocity + drag distance (UIScrollView paging). */
  const targetIndexFromGesture = (startPage, axisDelta, velocity) => {
    const width = slideWidth();
    // Finger-follows content: local +X (visual right) decreases scrollLeft.
    const scrollDelta = -axisDelta;

    // Fast flick: advance one page in the flick direction, even from a short drag.
    if (Math.abs(velocity) >= FLICK_VELOCITY) {
      const flickDir = -Math.sign(velocity);
      if (flickDir < 0) return clampIndex(startPage - 1);
      if (flickDir > 0) return clampIndex(startPage + 1);
    }

    // Slow drag: commit if past distance threshold, else spring back.
    const progress = scrollDelta / width;
    if (progress <= -DISTANCE_RATIO) return clampIndex(startPage - 1);
    if (progress >= DISTANCE_RATIO) return clampIndex(startPage + 1);
    return startPage;
  };

  // Drive paging with window-level pointers (setPointerCapture is flaky on iOS WKWebView /
  // Safari, and lostpointercapture was aborting drags immediately).
  let drag = null;
  const detachDragListeners = () => {
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", onDragEnd);
    window.removeEventListener("pointercancel", onDragEnd);
    window.removeEventListener("touchmove", onDragTouchMove);
    window.removeEventListener("touchend", onDragTouchEnd);
    window.removeEventListener("touchcancel", onDragTouchEnd);
  };

  const applyDragAxis = (axis, clientX, clientY) => {
    if (!drag) return;
    drag.lastX = clientX;
    drag.lastY = clientY;
    drag.axisTotal += axis;
    const now = performance.now();
    drag.samples.push({ t: now, axis: drag.axisTotal });
    while (drag.samples.length > 12 || (drag.samples[0] && now - drag.samples[0].t > 100)) {
      drag.samples.shift();
    }
    // Rubber-band slightly past ends while dragging (UIScrollView feel).
    const width = slideWidth();
    let next = drag.startScroll - drag.axisTotal;
    const min = 0;
    const max = Math.max(0, (options.length - 1) * width);
    if (next < min) next = min + (next - min) * 0.35;
    if (next > max) next = max + (next - max) * 0.35;
    scroller.scrollLeft = next;
  };

  const finishDrag = (ev) => {
    if (!drag) return;
    const active = drag;
    // Velocity from recent samples (last ~80ms), Core Animation style.
    let velocity = 0;
    const samples = active.samples;
    if (samples.length >= 2) {
      const latest = samples[samples.length - 1];
      let earliest = samples[0];
      for (let s = samples.length - 2; s >= 0; s -= 1) {
        if (latest.t - samples[s].t <= 80) earliest = samples[s];
        else break;
      }
      const dt = Math.max(1, latest.t - earliest.t);
      velocity = (latest.axis - earliest.axis) / dt;
    }
    const target = targetIndexFromGesture(active.startPage, active.axisTotal, velocity);
    const moved = Math.abs(active.axisTotal) > 8 || Math.abs(velocity) >= FLICK_VELOCITY;
    drag = null;
    detachDragListeners();
    scroller.classList.remove("is-dragging");
    animateTo(target, velocity);
    if (moved && ev) {
      ev.preventDefault?.();
      ev.stopPropagation?.();
    }
  };

  const onDragMove = (ev) => {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    const dx = ev.clientX - drag.lastX;
    const dy = ev.clientY - drag.lastY;
    applyDragAxis(swipeAxisDelta(dx, dy), ev.clientX, ev.clientY);
    if (Math.abs(drag.axisTotal) > 4) ev.preventDefault();
  };

  const onDragEnd = (ev) => {
    if (!drag || (ev.pointerId != null && ev.pointerId !== drag.pointerId)) return;
    finishDrag(ev);
  };

  // Touch fallback: some iOS builds deliver touch* more reliably than pointer*.
  const onDragTouchMove = (ev) => {
    if (!drag) return;
    // Even when Pointer Events own the drag, block native scroll on iOS touchmove.
    if (drag.pointerId != null) {
      if (Math.abs(drag.axisTotal) > 4) ev.preventDefault();
      return;
    }
    const t = ev.changedTouches?.[0] || ev.touches?.[0];
    if (!t || (drag.touchId != null && t.identifier !== drag.touchId)) return;
    const dx = t.clientX - drag.lastX;
    const dy = t.clientY - drag.lastY;
    applyDragAxis(swipeAxisDelta(dx, dy), t.clientX, t.clientY);
    if (Math.abs(drag.axisTotal) > 4) ev.preventDefault();
  };

  const onDragTouchEnd = (ev) => {
    if (!drag || drag.pointerId != null) return;
    const t = ev.changedTouches?.[0];
    if (t && drag.touchId != null && t.identifier !== drag.touchId) return;
    finishDrag(ev);
  };

  const beginDrag = (clientX, clientY, ids) => {
    stopAnim();
    pageIndex = clampIndex(Math.round(scroller.scrollLeft / slideWidth()));
    drag = {
      pointerId: ids.pointerId,
      touchId: ids.touchId,
      lastX: clientX,
      lastY: clientY,
      startScroll: scroller.scrollLeft,
      startPage: pageIndex,
      axisTotal: 0,
      samples: [{ t: performance.now(), axis: 0 }],
    };
    scroller.classList.add("is-dragging");
    scroller.classList.remove("is-settling");
    window.addEventListener("pointermove", onDragMove, { passive: false });
    window.addEventListener("pointerup", onDragEnd);
    window.addEventListener("pointercancel", onDragEnd);
    window.addEventListener("touchmove", onDragTouchMove, { passive: false });
    window.addEventListener("touchend", onDragTouchEnd);
    window.addEventListener("touchcancel", onDragTouchEnd);
  };

  scroller.addEventListener(
    "pointerdown",
    (ev) => {
      if (ev.button != null && ev.button !== 0) return;
      if (ev.target instanceof Element && ev.target.closest("button,a,input")) return;
      if (drag) return;
      beginDrag(ev.clientX, ev.clientY, { pointerId: ev.pointerId, touchId: null });
    },
    { passive: true }
  );

  scroller.addEventListener(
    "touchstart",
    (ev) => {
      // Only used when Pointer Events did not already start the drag (older iOS / quirks).
      if (drag) return;
      if (ev.target instanceof Element && ev.target.closest("button,a,input")) return;
      const t = ev.changedTouches?.[0];
      if (!t) return;
      beginDrag(t.clientX, t.clientY, { pointerId: null, touchId: t.identifier });
    },
    { passive: true }
  );

  prevBtn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    goTo(currentIndex() - 1, true);
  });
  nextBtn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    goTo(currentIndex() + 1, true);
  });

  scroller.addEventListener(
    "scroll",
    () => {
      if (!drag && !animFrame) {
        pageIndex = clampIndex(Math.round(scroller.scrollLeft / slideWidth()));
        paint();
      }
    },
    { passive: true }
  );

  footer.append(meta, dots, nav, actions);
  wrap.append(scroller, footer);

  requestAnimationFrame(() => {
    goTo(startIndex, false);
  });

  return {
    root: wrap,
    scroller,
    choose,
    actions,
    getSelected() {
      return options[currentIndex()] || null;
    },
  };
}

function renderLoadoutSelectScreen(kind, playerIdx) {
  // Picks up levels earned in another tab.
  loadPlayerLevel();
  const isCharacter = kind === "character";
  const loadout = activeLoadoutForPlayer(playerIdx);
  const options = isCharacter ? currentCharacterOptions() : weaponsForCharacter(loadout.character);
  const action = isCharacter ? "select_character" : "select_weapon";
  const selectedKey = isCharacter ? "character" : "weapon";
  const label = playerLabelForSetup(playerIdx);

  stepLabelEl.textContent = isCharacter ? "Pick character" : "Pick weapon";
  arcadeTitleEl.textContent = isCharacter ? "Pick Character" : "Pick Weapon";
  arcadeTextEl.textContent = isCharacter
    ? `${label}: swipe to browse. Press Choose when you like the fighter.`
    : `${label}: swipe to browse weapons, then Choose.`;
  arcadeActionsEl.innerHTML = "";
  arcadeActionsEl.classList.add("arcade-actions--char-pick");
  arcadeCardEl?.classList.add("arcade-card--carousel");
  arcadeCardEl?.classList.remove("arcade-card--wide");

  const picker = buildSwipePicker({
    options,
    selectedId: loadout[selectedKey],
    ariaLabel: isCharacter ? "Characters, swipe sideways" : "Weapons, swipe sideways",
    chooseAction: action,
    chooseLabel: (opt) => (opt.lockedText || `Choose ${opt.label || opt.id}`),
    buildSlide(opt, i) {
      const body = document.createElement("div");
      body.className = "swipe-picker-slide-body";
      const preview = document.createElement("span");
      preview.className = `char-tile-preview ${
        isCharacter ? "char-tile-preview--character" : "char-tile-preview--weapon"
      }`;
      appendLoadoutPreview(preview, opt, isCharacter, i);
      const copy = document.createElement("span");
      copy.className = "char-slide-copy";
      const text = document.createElement("span");
      text.className = "char-tile-label";
      text.textContent = opt.label;
      copy.appendChild(text);
      if (isCharacter) {
        const desc = document.createElement("span");
        desc.className = "char-slide-desc";
        desc.textContent = characterPowerText(opt);
        copy.appendChild(desc);
      } else {
        const desc = document.createElement("span");
        desc.className = "char-slide-desc";
        const stats = weaponStatsForId(opt.id);
        desc.textContent = stats?.id === "bow"
          ? bowStatsText(stats)
          : stats?.id === "snake"
          ? `${opt.enabled ? "" : `Unlocks at Level ${AddonCatalog.SNAKE_WEAPON.unlockLevel}. `}${stats.bonusOverOpponent} more damage than your opponent's weapon, +${AddonCatalog.SNAKE_WEAPON.bonusHp} max health, ${AddonCatalog.SNAKE_COOLDOWN_UNDER}ms less cooldown than your opponent's weapon, ${stats.rangeScale.toFixed(2)}× reach`
          : stats
          ? `${stats.damage} damage` +
            (stats.cooldownMs ? `, ${stats.cooldownMs}ms cooldown` : "") +
            (stats.id === "staff"
              ? `, ${Number(stats.rangeScale).toFixed(2)}× reach, ${STAFF_SWING_RANGE_SCALE.toFixed(2)}× during a swing`
              : stats.rangeScale && stats.rangeScale !== 1 ? `, ${Number(stats.rangeScale).toFixed(2)}× reach` : "")
          : opt.label;
        copy.appendChild(desc);
      }
      body.append(preview, copy);
      return body;
    },
  });
  picker.choose.dataset.playerIdx = String(playerIdx);

  const back = document.createElement("button");
  back.type = "button";
  back.className = "swipe-picker-back";
  back.dataset.action = "loadout_back";
  back.dataset.kind = kind;
  back.dataset.playerIdx = String(playerIdx);
  back.textContent = "Back";
  picker.actions.insertBefore(back, picker.choose);

  arcadeActionsEl.appendChild(picker.root);

  if (arcadeExtraEl) {
    const charName = currentCharacterOptions().find((o) => o.id === loadout.character)?.label || loadout.character;
    const weaponName = weaponsForCharacter(loadout.character).find((o) => o.id === loadout.weapon)?.label || loadout.weapon;
    arcadeExtraEl.innerHTML = `<p class="arcade-bind-summary">${label}: ${escapeHtml(charName)} + ${escapeHtml(weaponName)}</p>`;
  }
  overlayEl.classList.remove("hidden");
}

function nextStepAfterCharacter(playerIdx) {
  return `weapon_p${playerIdx + 1}`;
}

/** Abilities that need their own key. */
const ABILITY_KEY_BINDS = {
  fireBreath: (...args) => startFireBreathKeyBind(...args),
  groundPound: (...args) => startGroundPoundKeyBind(...args),
  teleport: (...args) => startTeleportKeyBind(...args),
  suplex: (...args) => startTeleportKeyBind(...args, "suplex"),
};

function startingAbilityOptions(loadout) {
  return BUFF_POOL.filter((id) => AddonCatalog.buffAvailable(id, null, loadout.character === "dragon", loadout.weapon));
}

function startingAbilitiesFor(loadout) {
  const pool = startingAbilityOptions(loadout);
  return (loadout.abilities || []).filter((id) => pool.includes(id)).slice(0, AddonCatalog.startingAbilitySlots(loadout.character));
}

/** Three random offers, kept for the rest of this setup so going back doesn't reroll them. */
function startingAbilityOffers(loadout) {
  const pool = startingAbilityOptions(loadout);
  const weapon = loadout.weapon;
  const stale = !loadout.offers || loadout.offersForWeapon !== weapon || !loadout.offers.every((id) => pool.includes(id));
  if (stale) {
    loadout.offers = AddonCatalog.includeWeaponBuff(shuffleInPlace([...pool]).slice(0, 3), pool, weapon);
    loadout.offersForWeapon = weapon;
    loadout.secondOffers = null;
  }
  if (!loadout.pickingSecond) return loadout.offers;
  const first = loadout.abilities[0];
  if (!loadout.secondOffers || loadout.secondOffersFor !== first) {
    const rest = pool.filter((id) => id !== first);
    // Prefer abilities that weren't in the first set.
    const fresh = shuffleInPlace(rest.filter((id) => !loadout.offers.includes(id)));
    const picked = [...fresh, ...rest.filter((id) => loadout.offers.includes(id))].slice(0, 3);
    loadout.secondOffers = AddonCatalog.includeWeaponBuff(picked, rest, weapon);
    loadout.secondOffersFor = first;
  }
  return loadout.secondOffers;
}

function clearStartingAbilityOffers() {
  for (const loadout of [...selectedLoadouts, selectedOnlineLoadout]) {
    loadout.offers = null;
    loadout.abilities = [];
    loadout.pickingSecond = false;
  }
}

function renderStartingAbilityScreen(playerIdx) {
  const loadout = activeLoadoutForPlayer(playerIdx);
  stepLabelEl.textContent = `Pick ability · ${playerLabelForSetup(playerIdx)}`;
  const slots = AddonCatalog.startingAbilitySlots(loadout.character);
  const second = !!loadout.pickingSecond;
  const botNote = mode === "single" ? " If you take one, the bot gets a random one too." : "";
  arcadeTitleEl.textContent = slots > 1 ? `Pick Ability ${second ? 2 : 1} of ${slots}` : "Pick a Starting Ability";
  arcadeTextEl.textContent = second
    ? `You have ${BUFF_DEFS[loadout.abilities[0]].name}. Pick one more.`
    : slots > 1
    ? `The Snake starts the match with two abilities.${botNote}`
    : `Start the match with one ability.${botNote}`;
  arcadeCardEl?.classList.add("arcade-card--wide");
  arcadeActionsEl.innerHTML = "";

  const root = document.createElement("div");
  root.className = "ability-picker";
  const grid = document.createElement("div");
  grid.className = "ability-grid";
  const footer = document.createElement("div");
  footer.className = "ability-footer";

  const makeButton = (text, action) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = text;
    btn.dataset.action = action;
    btn.dataset.playerIdx = String(playerIdx);
    return btn;
  };
  const back = makeButton("Back", "loadout_back");
  back.dataset.kind = "ability";
  const skip = makeButton(second ? "Just one" : "No ability", "select_ability");
  skip.dataset.optionId = "";

  for (const id of startingAbilityOffers(loadout)) {
    const def = BUFF_DEFS[id];
    const tile = makeButton("", "select_ability");
    tile.className = "ability-tile";
    tile.dataset.optionId = id;
    for (const [cls, text] of [["ability-icon", def.icon], ["ability-name", def.name], ["ability-desc", def.desc]]) {
      const part = document.createElement("span");
      part.className = cls;
      part.textContent = text;
      tile.appendChild(part);
    }
    grid.appendChild(tile);
  }
  footer.append(back, skip);
  root.append(grid, footer);
  arcadeActionsEl.appendChild(root);
  overlayEl.classList.remove("hidden");
}

/** Asks for a key when the starting ability needs one, then continues. */
function bindStartingAbilityKey(idx, abilities, online, onDone) {
  const [ability, ...rest] = abilities.filter((id) => ABILITY_KEY_BINDS[id]);
  if (!ability || touchState.enabled) {
    onDone();
    return;
  }
  ABILITY_KEY_BINDS[ability](idx, online, () => bindStartingAbilityKey(idx, rest, online, onDone));
  if (!online && mode === "multi") stepLabelEl.textContent = playerLabelForSetup(idx);
}

function nextStepAfterWeapon(playerIdx) {
  if (touchState.enabled) return `ability_p${playerIdx + 1}`;
  if (mode === "online") return "controls_online";
  return `controls_p${playerIdx + 1}`;
}

/** After movement keys, that player picks a power and maps its key before the next player starts. */
function continueAfterControls(playerIdx) {
  setArcadeStep(`ability_p${playerIdx + 1}`);
}

function continueAfterStartingAbility(playerIdx) {
  const online = mode === "online";
  bindStartingAbilityKey(playerIdx, startingAbilitiesFor(activeLoadoutForPlayer(playerIdx)), online, () => {
    if (mode === "multi" && playerIdx === 0) setArcadeStep("character_p2");
    else if (online) setupSocket();
    else launchLocalRoundFromSetup();
  });
}

function selectedCharacterForRender(idx, p = null) {
  if (p?.character) return p.character;
  if (mode === "online") {
    return idx === playerIndex ? selectedOnlineLoadout.character : localState.players[idx]?.character || "knight";
  }
  return selectedLoadouts[idx]?.character || "knight";
}

function selectedWeaponForPlayer(idx, p = null) {
  if (p?.weapon) return p.weapon;
  if (mode === "online") {
    return idx === playerIndex ? selectedOnlineLoadout.weapon : "sword";
  }
  return selectedLoadouts[idx]?.weapon || "sword";
}

function bowStatsText(stats) {
  return `${stats.damage}–${AddonCatalog.BOW_MAX_DAMAGE} damage, ${stats.cooldownMs}ms cooldown, hold attack up to 5s to charge, shoots across the map`;
}

/** A weapon with no cooldown can swing again as soon as the current swing ends. */
function meleeCooldownMs(weaponStats, cdMult, swingScale = 1) {
  const scaled = Math.round((weaponStats.cooldownMs || 0) * (cdMult || 1));
  if (scaled <= 0) return Math.max(1, Math.round((weaponStats.swingDurationMs || SWING_DURATION_MS) * swingScale));
  // The Snake stays under the opponent's recovery, so its wait can sit below the usual floor.
  if (weaponStats.id === "snake") return Math.max(1, scaled);
  return Math.max(MIN_MELEE_COOLDOWN_MS, scaled);
}

/** Weapon stats with the Snake's cooldown set from the opponent's weapon. */
function combatWeaponStats(idx, p) {
  const stats = weaponStatsForId(selectedWeaponForPlayer(idx, p));
  if (stats.id !== "snake" || !window.AddonCatalog) return stats;
  const oppIdx = idx === 0 ? 1 : 0;
  const opp = localState.players[oppIdx];
  const oppStats = weaponStatsForId(selectedWeaponForPlayer(oppIdx, opp));
  return { ...stats, cooldownMs: AddonCatalog.weaponCooldown(stats, oppStats) };
}

/** Staff reach grows only while that swing is out. */
function staffSwingStats(stats) {
  if (!stats || stats.id !== "staff") return stats;
  return { ...stats, rangeScale: STAFF_SWING_RANGE_SCALE };
}

function weaponStatsForId(id) {
  const addonWeapon = window.AddonCatalog && AddonCatalog.weaponStatsForAddon(id);
  if (addonWeapon) return addonWeapon;
  if (id === "staff") {
    return {
      id: "staff",
      damage: STAFF_DAMAGE,
      knockback: STAFF_KNOCKBACK_VX,
      cooldownMs: STAFF_COOLDOWN_MS,
      swingDurationMs: STAFF_SWING_DURATION_MS,
      rangeScale: STAFF_RANGE_SCALE,
      frames: STAFF_SWING_FRAMES,
    };
  }
  return {
    id: "sword",
    damage: 8,
    knockback: MELEE_KNOCKBACK_VX,
    cooldownMs: SWORD_COOLDOWN_MS,
    swingDurationMs: SWING_DURATION_MS,
    rangeScale: 1,
    frames: 0,
  };
}

function onlineInputPayload(action, controls) {
  const payload = {
    controls,
    weapon: selectedOnlineLoadout.weapon || "sword",
    playerLevel,
    character: selectedOnlineLoadout.character || "knight",
    startingAbility: startingAbilitiesFor(selectedOnlineLoadout)[0] || null,
    startingAbilities: startingAbilitiesFor(selectedOnlineLoadout),
  };
  if (action) payload.action = action;
  return payload;
}

function isDragonCharacterForPlayer(idx, p = null) {
  if (p?.character) return p.character === "dragon";
  if (mode === "online") {
    if (idx === playerIndex) return (selectedOnlineLoadout.character || "knight") === "dragon";
    return (localState.players[idx]?.character || "knight") === "dragon";
  }
  return (selectedLoadouts[idx]?.character || "knight") === "dragon";
}

/** The bot never presses the Fire Breath, Ground Pound, or Teleport keys. */
function botCanUseBuff(id) {
  return !["fireBreath", "groundPound", "teleport"].includes(id);
}

function sanitizeBuffTripletForPlayer(triplet, loserIdx) {
  if (!Array.isArray(triplet)) return triplet;
  const botPicking = mode === "single" && loserIdx === 1;
  const pool = botPicking ? BUFF_POOL.filter(botCanUseBuff) : BUFF_POOL;
  // "fireBreath" is always replaced when the fighter is treated as a non-dragon.
  const offered = botPicking ? triplet.map((id) => (botCanUseBuff(id) ? id : "fireBreath")) : triplet;
  const dragon = !botPicking && isDragonCharacterForPlayer(loserIdx);
  const weapon = hasBow(loserIdx) ? "bow" : selectedWeaponForPlayer(loserIdx, localState.players[loserIdx]);
  return AddonCatalog.replaceUnavailableBuffs(offered, pool, localState.players[loserIdx], dragon, weapon, (id) => buffPickWeight(id, { dragonLoser: dragon }));
}

/** Distinct level layouts; `getLevelForRound` cycles (first-to-5 match length is independent). */
const LEVELS = [
  {
    name: "Neon Wharf",
    bg: "night",
    ground: "#30466f",
    platforms: [
      { x: 140, y: 490, w: 180, h: 14 },
      { x: 420, y: 430, w: 210, h: 14 },
      { x: 760, y: 500, w: 170, h: 14 },
      { x: 620, y: 340, w: 150, h: 14 },
    ],
  },
  {
    name: "Sunrise Deck",
    bg: "sunny",
    ground: "#4a8f6a",
    platforms: [
      { x: 90, y: 485, w: 170, h: 14 },
      { x: 360, y: 415, w: 220, h: 14 },
      { x: 680, y: 495, w: 200, h: 14 },
      { x: 540, y: 330, w: 160, h: 14 },
    ],
  },
  {
    name: "Violet Docks",
    bg: "dusk",
    ground: "#4a3f62",
    platforms: [
      { x: 120, y: 500, w: 200, h: 14 },
      { x: 400, y: 445, w: 180, h: 14 },
      { x: 720, y: 475, w: 175, h: 14 },
      { x: 580, y: 355, w: 155, h: 14 },
    ],
  },
  {
    name: "Solar Yard",
    bg: "sunny",
    ground: "#5a9356",
    platforms: [
      { x: 160, y: 478, w: 150, h: 14 },
      { x: 330, y: 380, w: 240, h: 14 },
      { x: 640, y: 510, w: 190, h: 14 },
      { x: 800, y: 420, w: 130, h: 14 },
    ],
  },
  {
    name: "Storm Pier",
    bg: "storm",
    ground: "#354c5c",
    platforms: [
      { x: 110, y: 492, w: 190, h: 14 },
      { x: 380, y: 438, w: 200, h: 14 },
      { x: 650, y: 488, w: 210, h: 14 },
      { x: 500, y: 320, w: 170, h: 14 },
    ],
  },
  {
    name: "Aurora Span",
    bg: "aurora",
    ground: "#2f4d5c",
    platforms: [
      { x: 130, y: 505, w: 175, h: 14 },
      { x: 410, y: 360, w: 165, h: 14 },
      { x: 610, y: 455, w: 195, h: 14 },
      { x: 780, y: 385, w: 145, h: 14 },
    ],
  },
  {
    name: "Brightline Roof",
    bg: "sunny",
    ground: "#6a9b78",
    platforms: [
      { x: 70, y: 470, w: 160, h: 14 },
      { x: 280, y: 400, w: 260, h: 14 },
      { x: 600, y: 500, w: 180, h: 14 },
      { x: 850, y: 450, w: 120, h: 14 },
    ],
  },
  {
    name: "Midnight Run",
    bg: "night",
    ground: "#2a3a58",
    platforms: [
      { x: 150, y: 488, w: 165, h: 14 },
      { x: 450, y: 425, w: 195, h: 14 },
      { x: 740, y: 498, w: 165, h: 14 },
      { x: 590, y: 348, w: 145, h: 14 },
    ],
  },
  {
    name: "Copper Haze",
    bg: "dusk",
    ground: "#5c4550",
    platforms: [
      { x: 100, y: 495, w: 185, h: 14 },
      { x: 350, y: 430, w: 225, h: 14 },
      { x: 670, y: 465, w: 185, h: 14 },
      { x: 520, y: 365, w: 150, h: 14 },
    ],
  },
  {
    name: "Castle Gate",
    bg: "castle",
    ground: "#495867",
    platforms: [
      { x: 140, y: 500, w: 175, h: 14 },
      { x: 400, y: 395, w: 200, h: 14 },
      { x: 700, y: 505, w: 170, h: 14 },
      { x: 560, y: 335, w: 155, h: 14 },
    ],
  },
  {
    name: "Waterfall Ruins",
    bg: "waterfall",
    ground: "#5c8a6a",
    platforms: [
      { x: 140, y: 500, w: 175, h: 14 },
      { x: 400, y: 395, w: 200, h: 14 },
      { x: 700, y: 505, w: 170, h: 14 },
      { x: 560, y: 335, w: 155, h: 14 },
    ],
  },
  {
    name: "Deepwood Reach",
    bg: "forest",
    ground: "#2c6c5f",
    platforms: [
      { x: 140, y: 500, w: 175, h: 14 },
      { x: 400, y: 395, w: 200, h: 14 },
      { x: 700, y: 505, w: 170, h: 14 },
      { x: 560, y: 335, w: 155, h: 14 },
    ],
  },
  {
    name: "High Keep",
    bg: "castleWide",
    ground: "#6f7a88",
    platforms: [
      { x: 140, y: 500, w: 175, h: 14 },
      { x: 400, y: 395, w: 200, h: 14 },
      { x: 700, y: 505, w: 170, h: 14 },
      { x: 560, y: 335, w: 155, h: 14 },
    ],
  },
  {
    name: "Clear Skies Arena",
    bg: "sunny",
    ground: "#509068",
    platforms: [
      { x: 140, y: 500, w: 175, h: 14 },
      { x: 400, y: 395, w: 200, h: 14 },
      { x: 700, y: 505, w: 170, h: 14 },
      { x: 560, y: 335, w: 155, h: 14 },
    ],
  },
  {
    name: "Twin Spires",
    bg: "night",
    ground: "#314868",
    platforms: [
      { x: 70, y: 355, w: 155, h: 14 },
      { x: 815, y: 355, w: 155, h: 14 },
      { x: 290, y: 475, w: 165, h: 14 },
      { x: 585, y: 475, w: 165, h: 14 },
    ],
  },
  {
    name: "Broken Bridge",
    bg: "dusk",
    ground: "#534860",
    platforms: [
      { x: 50, y: 455, w: 230, h: 14 },
      { x: 760, y: 455, w: 230, h: 14 },
      { x: 390, y: 335, w: 250, h: 14 },
      { x: 420, y: 505, w: 190, h: 14 },
    ],
  },
  {
    name: "Sky Steps",
    bg: "aurora",
    ground: "#345868",
    platforms: [
      { x: 80, y: 490, w: 155, h: 14 },
      { x: 270, y: 430, w: 155, h: 14 },
      { x: 460, y: 370, w: 155, h: 14 },
      { x: 690, y: 310, w: 190, h: 14 },
    ],
  },
  {
    name: "Low Canopy",
    bg: "sunny",
    ground: "#4e8a62",
    platforms: [
      { x: 60, y: 500, w: 145, h: 14 },
      { x: 245, y: 455, w: 145, h: 14 },
      { x: 445, y: 500, w: 145, h: 14 },
      { x: 645, y: 455, w: 145, h: 14 },
      { x: 840, y: 500, w: 135, h: 14 },
    ],
  },
  {
    name: "Watchtower",
    bg: "storm",
    ground: "#3a4e5c",
    platforms: [
      { x: 110, y: 500, w: 175, h: 14 },
      { x: 755, y: 500, w: 175, h: 14 },
      { x: 425, y: 420, w: 190, h: 14 },
      { x: 450, y: 300, w: 140, h: 14 },
    ],
  },
  {
    name: "Split Falls",
    bg: "waterfall",
    ground: "#4e7a62",
    platforms: [
      { x: 90, y: 380, w: 165, h: 14 },
      { x: 330, y: 470, w: 155, h: 14 },
      { x: 555, y: 400, w: 175, h: 14 },
      { x: 800, y: 500, w: 155, h: 14 },
    ],
  },
];

function getLevelForRound(round) {
  return LEVELS[(Math.max(1, round) - 1) % LEVELS.length];
}

function nextLevelIndex(currentIdx) {
  if (LEVELS.length <= 1) return 0;
  const cur = Number.isInteger(currentIdx) ? currentIdx : 0;
  return (cur + 1 + Math.floor(Math.random() * (LEVELS.length - 1))) % LEVELS.length;
}

function currentLevel() {
  if (Number.isInteger(localState.levelIndex)) return LEVELS[localState.levelIndex % LEVELS.length];
  return getLevelForRound(localState.round);
}

function platformsForRound(basePlatforms, round) {
  if (!Array.isArray(basePlatforms) || basePlatforms.length <= 1) return basePlatforms || [];
  const count = basePlatforms.length;
  const shift = ((Math.max(1, round) - 1) % count + count) % count;
  if (shift === 0) return basePlatforms;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const size = basePlatforms[i];
    const slot = basePlatforms[(i + shift) % count];
    out.push({ x: Math.min(slot.x, VIEW_W - size.w), y: slot.y, w: size.w, h: size.h });
  }
  return out;
}

function currentPlatforms() {
  return platformsForRound(currentLevel().platforms, localState.round).map((plat) => ({
    ...plat,
    y: plat.y - PLATFORM_RAISE_PX,
  }));
}

let mode = "single";
/** Konami-style: last digit keys typed (digits only); `2017` → red (P2) gets 1000 max HP in local play. */
let cheatRedDigitBuffer = "";
let cheatRedThousandHp = false;
let cheatBlueMeleeBurstHits = 0;
let cheatBlueMeleeBurstPendingOnlineHits = 0;
const CHEAT_RED_MAX_HP = 1000;
const CHEAT_WIN_HP = 50;
const CHEAT_WIN_GAP_MS = 4000;
/** Letters of "WIN" typed so far. */
let cheatWinBuffer = "";
let cheatWinLastKeyAt = 0;
let cheatWinArmed = false;
/** Bonus health typed before a match, applied when the next one starts. */
let cheatWinPendingHp = 0;
const CHEAT_BLUE_MELEE_BURST_DAMAGE = 1000;
const CHEAT_BLUE_MELEE_BURST_HITS = 5;
let socket = null;
let roomId = null;
let playerIndex = 0;
let arcadeStep = "welcome";
let myShareName = "";
let myLobbyUserId = "";
const CORE_CHARACTER_OPTIONS = [
  { id: "knight", label: "Knight", enabled: true },
  { id: "dragon", label: "Dragon", enabled: true },
  { id: "funus", label: "Funus", enabled: true },
];
const CORE_WEAPON_OPTIONS = [
  { id: "sword", label: "Sword", enabled: true },
  { id: "staff", label: "Staff", enabled: true },
];
let addonLive = null;

function currentCharacterOptions() {
  const extra = (addonLive?.playable || []).map((entry) => ({
    id: entry.id,
    label: entry.label,
    enabled: true,
    body: entry.body,
    color: entry.color,
  }));
  const { id, name, body, color, unlockLevel } = AddonCatalog.SNAKE_FIGHTER;
  const enabled = playerLevel >= unlockLevel;
  return [...CORE_CHARACTER_OPTIONS, ...extra, { id, label: name, body, color, enabled, lockedText: enabled ? "" : `🔒 Level ${unlockLevel}` }];
}

function weaponsForCharacter(characterId) {
  const { id, name, unlockLevel } = AddonCatalog.SNAKE_WEAPON;
  const enabled = snakeWeaponUnlocked();
  const snake = { id, label: name, enabled, lockedText: enabled ? "" : `🔒 Level ${unlockLevel}` };
  return [...baseWeaponsForCharacter(characterId), snake];
}

function baseWeaponsForCharacter(characterId) {
  if (!characterId || !String(characterId).includes(":")) return CORE_WEAPON_OPTIONS;
  const row = (addonLive?.playable || []).find((entry) => entry.id === characterId);
  if (!row) return CORE_WEAPON_OPTIONS;
  return row.weapons.map((weapon) => ({
    id: weapon.id,
    label: weapon.name,
    enabled: true,
    theme: row.color,
  }));
}

function isIosBrowser() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandaloneDisplay() {
  return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}
const selectedLoadouts = [
  { character: "knight", weapon: "sword" },
  { character: "knight", weapon: "sword" },
];
const selectedOnlineLoadout = { character: "knight", weapon: "sword" };
/** @type {{ userId: string, shareName: string, username: string }[]} */
let lobbyRoster = [];
/** @type {{ roomId: string, fromShareName: string, fromUserId: string }[]} */
let pendingInvites = [];
const visualState = [
  {
    recoilUntil: 0,
    attackUntil: 0,
    attackStartAt: 0,
    /** @type {number | undefined} if set, melee swing VFX uses this duration in ms */
    swingDurationMs: undefined,
    /** Melee damage + knockback applied at most once per swing (when blade AABB hits). */
    meleeDealt: false,
    charging: false,
    prevHealth: 100,
    chargeKeyDownAt: 0,
    shootFlashUntil: 0,
    /** @type {number | undefined} last `p.x` for run animation (blue) */
    prevDrawX: undefined,
    dragonRunStartedAt: 0,
    dragonWasRunning: false,
  },
  {
    recoilUntil: 0,
    attackUntil: 0,
    attackStartAt: 0,
    swingDurationMs: undefined,
    meleeDealt: false,
    charging: false,
    prevHealth: 100,
    chargeKeyDownAt: 0,
    shootFlashUntil: 0,
    /** @type {number | undefined} last `p.x` for run animation (red) */
    prevDrawX: undefined,
    dragonRunStartedAt: 0,
    dragonWasRunning: false,
  },
];
let roundLockUntil = 0;
/** Start time of current between-round countdown (local single/multi). */
let roundIntermissionStartAt = 0;

function startLocalRoundCountdown(durationMs = ROUND_INTERMISSION_MS) {
  roundIntermissionStartAt = Date.now();
  roundLockUntil = roundIntermissionStartAt + durationMs;
}

/** Gives each fighter their starting ability. Returns the one the bot received, if any. */
function grantLocalStartingAbilities() {
  const first = startingAbilitiesFor(selectedLoadouts[0]);
  let second = startingAbilitiesFor(selectedLoadouts[1]);
  if (mode === "single") {
    const pool = startingAbilityOptions({ weapon: selectedLoadouts[1].weapon }).filter(botCanUseBuff);
    second = first.length ? [pool[Math.floor(Math.random() * pool.length)]] : [];
  }
  [first, second].forEach((ids, idx) => {
    const p = localState.players[idx];
    p.weaponHp = AddonCatalog.loadoutBonusHp(selectedLoadouts[idx].character, selectedLoadouts[idx].weapon);
    healPlayerToCap(p);
    if (!ids.length) return;
    for (const id of ids) applyOrUpgradeBuffToPlayer(p, idx, id);
    healPlayerToCap(p);
    p.orbAmmo = playerAmmoMax(p);
  });
  return mode === "single" ? second[0] || null : null;
}

function launchLocalRoundFromSetup() {
  // The bot shouldn't inherit a Snake left over from a Local match.
  if (mode === "single" && selectedLoadouts[1].character === AddonCatalog.SNAKE_FIGHTER.id) selectedLoadouts[1].character = "knight";
  if (mode === "single" && selectedLoadouts[1].weapon === "snake") {
    selectedLoadouts[1].weapon = baseWeaponsForCharacter(selectedLoadouts[1].character)[0].id;
  }
  clearCombatBuffsFromPlayers();
  syncRedThousandHpAfterLocalReset();
  localState.players.forEach((p) => {
    ensurePlayerCardLoadout(p);
    healPlayerToCap(p);
    p.orbAmmo = playerAmmoMax(p);
  });
  const botAbility = grantLocalStartingAbilities();
  applyPendingCheatWinHp();
  hideArcadeOverlay();
  startLocalRoundCountdown();
  if (botAbility) showBanner(`Bot starts with ${BUFF_DEFS[botAbility].name}`, 2500);
  else showBanner(`${mode === "single" ? "Single Player" : "Local Multiplayer"} started`);
}
/** Smoothed x for walk animation (online); snaps to `p.x` offline. */
const playerPrevRenderX = [220, 760];
const ONLINE_RENDER_PREV_LERP = 0.42;

function syncPlayerRenderPrev(idx, x) {
  if (mode === "online") {
    const prev = playerPrevRenderX[idx];
    playerPrevRenderX[idx] = prev + (x - prev) * ONLINE_RENDER_PREV_LERP;
  } else {
    playerPrevRenderX[idx] = x;
  }
}
let localState = {
  round: 1,
  levelIndex: 0,
  players: [
    {
      x: 220,
      y: FLOOR_Y - PLAYER_BODY_H,
      vx: 0,
      vy: 0,
      health: 100,
      facing: 1,
      score: 0,
      color: "#2f7dff",
      orbAmmo: ORB_AMMO_PER_ROUND,
      lastShotAt: Date.now(),
      jumpsUsed: 0,
      onGround: true,
      chargeStartAt: 0,
      cardLoadout: [],
    },
    {
      x: 760,
      y: FLOOR_Y - PLAYER_BODY_H,
      vx: 0,
      vy: 0,
      health: 100,
      facing: -1,
      score: 0,
      color: "#e44b4b",
      orbAmmo: ORB_AMMO_PER_ROUND,
      lastShotAt: Date.now(),
      jumpsUsed: 0,
      onGround: true,
      chargeStartAt: 0,
      cardLoadout: [],
    },
  ],
  projectiles: [],
  buffPickActive: false,
  buffPickLoser: 0,
  buffPickInputUnlocked: false,
  buffPickDeadline: 0,
  buffPickOptions: null,
  /** Sorted id triplet for the last intermission; next pick avoids repeating the same set. */
  buffLastOfferedKey: null,
  roundResult: null,
};

const profile = {
  token: ACCOUNT_AUTH_DISABLED ? "" : localStorage.getItem(authTokenKey) || "",
  username: "",
  email: "",
  friends: [],
};

const overlayEl = document.getElementById("arcadeOverlay");
const arcadeCardEl = document.getElementById("arcadeCard");
const stepLabelEl = document.getElementById("arcadeStepLabel");
const arcadeTitleEl = document.getElementById("arcadeTitle");
const arcadeTextEl = document.getElementById("arcadeText");
const arcadeActionsEl = document.getElementById("arcadeActions");
const settingsDrawerEl = document.getElementById("settingsDrawer");
const settingsBackdropEl = document.getElementById("settingsBackdrop");
const touchOverlayEl = document.getElementById("touchOverlay");
const touchJoystickEl = document.getElementById("touchJoystick");
const touchStickEl = document.getElementById("touchStick");
const isTouchDevice =
  window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0;

function isBundledApp() {
  const origin =
    (typeof window.DOUBLEDOOF_SERVER === "string" && window.DOUBLEDOOF_SERVER) ||
    (typeof window.BATDUEL_SERVER === "string" && window.BATDUEL_SERVER) ||
    "";
  return origin.length > 0;
}

function isLandscapeViewport() {
  if (window.matchMedia("(orientation: landscape)").matches) return true;
  if (typeof window.orientation === "number" && Math.abs(window.orientation) === 90) return true;
  const screenOrientation = window.screen?.orientation?.type || "";
  if (String(screenOrientation).startsWith("landscape")) return true;
  return window.innerWidth > window.innerHeight;
}

/** Safari landscape chrome is handled by safariFullscreen.js (Playgama / ISL port). */
function enterImmersivePlay() {
  if (!isTouchDevice || isStandaloneDisplay()) return;
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    if (typeof el.requestFullscreen === "function") {
      const pending = el.requestFullscreen({ navigationUI: "hide" });
      if (pending && typeof pending.catch === "function") pending.catch(() => {});
    }
  } catch {
    /* ignore */
  }
  if (typeof el.webkitRequestFullscreen === "function") {
    try {
      el.webkitRequestFullscreen();
    } catch {
      /* iOS Safari has no reliable Fullscreen API for pages. */
    }
  }
}
document.addEventListener("pointerdown", () => enterImmersivePlay(), { passive: true });

function createTouchPad() {
  return {
    left: false,
    right: false,
    jump: false,
    attack: false,
    orb: false,
    fire: false,
    pound: false,
    warp: false,
    suplex: false,
    prevSuplex: false,
    prevLeft: false,
    prevRight: false,
    prevJump: false,
    prevAttack: false,
    prevOrb: false,
    prevFire: false,
    prevPound: false,
    prevWarp: false,
  };
}
/** Pad 0 = Blue / online local; pad 1 = Red (local multi only). */
const touchPads = [createTouchPad(), createTouchPad()];
const touchState = touchPads[0];
touchState.enabled = isTouchDevice;

/** Screen delta → stick local axes (CSS rotate(90deg) maps visual +X to screen +Y). */
function stickAxesFromClientDelta(dx, dy) {
  if (isCssRotatedPhoneLayout()) return { x: dy, y: -dx };
  return { x: dx, y: dy };
}

function snapshotTouchPad(pad) {
  pad.prevLeft = pad.left;
  pad.prevRight = pad.right;
  pad.prevJump = pad.jump;
  pad.prevAttack = pad.attack;
  pad.prevOrb = pad.orb;
  pad.prevFire = pad.fire;
  pad.prevPound = pad.pound;
  pad.prevWarp = pad.warp;
  pad.prevSuplex = pad.suplex;
}

function clearTouchPad(pad) {
  pad.left = false;
  pad.right = false;
  pad.jump = false;
  pad.attack = false;
  pad.orb = false;
  pad.fire = false;
  pad.pound = false;
  pad.warp = false;
  pad.suplex = false;
  snapshotTouchPad(pad);
}

const screenShakeState = {
  until: 0,
  amplitude: 0,
};

function triggerScreenShake(durationMs = GROUND_POUND_SHAKE_MS, amplitude = GROUND_POUND_SHAKE_AMPLITUDE) {
  const now = performance.now();
  screenShakeState.until = Math.max(screenShakeState.until, now + Math.max(0, durationMs));
  screenShakeState.amplitude = Math.max(screenShakeState.amplitude, Math.max(0, amplitude));
}

function screenShakeOffset() {
  const now = performance.now();
  if (now >= screenShakeState.until || screenShakeState.amplitude <= 0) {
    screenShakeState.amplitude = 0;
    return { x: 0, y: 0 };
  }
  const remaining = Math.max(0, (screenShakeState.until - now) / Math.max(1, GROUND_POUND_SHAKE_MS));
  const amp = screenShakeState.amplitude * remaining;
  const t = now * 0.095;
  return {
    x: Math.sin(t * 1.8) * amp,
    y: Math.cos(t * 2.3) * amp * 0.65,
  };
}

function onlineControlsFromInput() {
  const ok = onlineK();
  return {
    left: keys.has(ok.left) || touchState.left,
    right: keys.has(ok.right) || touchState.right,
    jump: keys.has(ok.jump) || touchState.jump,
  };
}

let touchFitKey = "";
/** Shrinks a column of touch buttons when extra ability buttons would push it off screen. */
function fitTouchButtons() {
  const wrap = touchOverlayEl.closest(".game-wrap") || touchOverlayEl;
  const clusters = [...touchOverlayEl.querySelectorAll(".touch-p0-actions, .touch-p1-actions")];
  const shown = clusters.map((c) => [...c.querySelectorAll(".touch-btn:not(.hidden)")]);
  // clientHeight ignores the CSS rotation used on upright phones.
  const avail = wrap.clientHeight;
  const key = `${avail}|${mode}|${shown.map((list) => list.length).join()}`;
  if (key === touchFitKey) return;
  touchFitKey = key;
  clusters.forEach((cluster, i) => {
    cluster.classList.remove("touch-cluster--fit");
    const list = shown[i];
    const style = getComputedStyle(cluster);
    if (!list.length || style.display !== "flex" || style.flexDirection !== "column" || !avail) return;
    const limit = avail - 12;
    if (cluster.offsetHeight <= limit) return;
    const gap = 5;
    const label = cluster.querySelector(".touch-pad-label");
    const used = gap * (list.length - 1) + (label ? label.offsetHeight + gap + 2 : 0);
    cluster.style.setProperty("--touch-fit-h", `${Math.floor((limit - used) / list.length)}px`);
    cluster.classList.add("touch-cluster--fit");
  });
}

function refreshTouchOverlayVisibility() {
  if (!touchOverlayEl) return;
  const visible =
    touchState.enabled && overlayEl.classList.contains("hidden") && !settingsDrawerEl.classList.contains("open");
  touchOverlayEl.classList.toggle("hidden", !visible);
  const dual = visible && mode === "multi";
  touchOverlayEl.classList.toggle("touch-overlay--multi", dual);
  touchOverlayEl.querySelectorAll(".touch-p2-only").forEach((el) => {
    el.classList.toggle("hidden", !dual);
  });
  const fire0 = touchOverlayEl.querySelector('[data-touch-player="0"][data-touch-action="fire"]');
  const fire1 = touchOverlayEl.querySelector('[data-touch-player="1"][data-touch-action="fire"]');
  const p0 = mode === "online" ? localState.players[playerIndex] : localState.players[0];
  const p1 = localState.players[1];
  if (fire0) fire0.classList.toggle("hidden", !visible || !p0?.fireBreath);
  if (fire1) fire1.classList.toggle("hidden", !dual || !p1?.fireBreath);
  touchOverlayEl.querySelectorAll('[data-touch-action="pound"], [data-touch-action="warp"]').forEach((btn) => {
    const second = btn.getAttribute("data-touch-player") === "1";
    const p = second ? p1 : p0;
    const pound = btn.getAttribute("data-touch-action") === "pound";
    const owned = pound ? p?.groundPound : p?.teleport;
    btn.classList.toggle("hidden", !(second ? dual : visible) || !owned);
    if (!owned) return;
    const uses = (pound ? p.groundPoundUsesLeft : p.teleportUsesLeft) || 0;
    const label = `${pound ? "Pound" : "Warp"} ${uses}`;
    if (btn.textContent !== label) btn.textContent = label;
  });
  touchOverlayEl.querySelectorAll('[data-touch-action="suplex"]').forEach((btn) => {
    const second = btn.getAttribute("data-touch-player") === "1";
    const p = second ? p1 : p0;
    btn.classList.toggle("hidden", !(second ? dual : visible) || !p?.suplex);
    if (!p?.suplex) return;
    const wait = (p.suplexReadyAt || 0) - Date.now();
    const label = wait > 0 ? `Suplex ${Math.ceil(wait / 1000)}` : "Suplex";
    if (btn.textContent !== label) btn.textContent = label;
  });
  if (visible) {
    touchOverlayEl.querySelectorAll('[data-touch-action="attack"]').forEach((btn) => {
      const idx = mode === "online" ? playerIndex : Number(btn.getAttribute("data-touch-player") || "0");
      const label = hasBow(idx) ? "Shoot" : "Melee";
      if (btn.textContent !== label) btn.textContent = label;
    });
    fitTouchButtons();
  } else {
    touchFitKey = "";
  }
}

function showBanner(text, durationMs = 1200) {
  const el = document.getElementById("roundBanner");
  el.textContent = text;
  el.classList.remove("hidden");
  if (showBanner._hideT) {
    clearTimeout(showBanner._hideT);
  }
  showBanner._hideT = setTimeout(() => {
    el.classList.add("hidden");
    showBanner._hideT = null;
  }, durationMs);
}

function setMatchStatus(text) {
  document.getElementById("matchStatus").textContent = text;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function refreshOnlineLobbyIfOpen() {
  if (arcadeStep === "online_lobby" && !roomId) renderOnlineLobby();
}

function renderOnlineLobby() {
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");
  stepLabelEl.textContent = "Online";
  arcadeTitleEl.textContent = "Play online";
  arcadeTextEl.textContent =
    "Choose Host to open one spot. Share your 5-digit code, and your friend can press Join and enter it.";
  arcadeActionsEl.innerHTML = "";

  const host = document.createElement("button");
  host.type = "button";
  host.dataset.action = "lobby_host";
  host.textContent = "Host match (wait for join)";
  arcadeActionsEl.appendChild(host);

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.dataset.action = "cancelOnline";
  cancel.textContent = "Disconnect";
  arcadeActionsEl.appendChild(cancel);

  let extra = `<p class="lobby-share">Your host code: <strong>${escapeHtml(myShareName || "…")}</strong></p>`;
  extra += `<div class="lobby-section"><h3 class="lobby-h3">Join with host code</h3>`;
  extra += `<div class="profile-row"><input id="joinCodeInput" type="text" inputmode="numeric" maxlength="5" placeholder="5-digit host code" />`;
  extra += `<button type="button" class="lobby-accept" data-lobby-action="joinCode">Join</button></div>`;
  extra += `<p class="lobby-empty">Host must click “Host match (wait for join)” first.</p></div>`;
  if (pendingInvites.length) {
    extra += `<div class="lobby-section"><h3 class="lobby-h3">Invites</h3><ul class="lobby-invites">`;
    for (const inv of pendingInvites) {
      extra += `<li class="lobby-invite-row"><span class="lobby-invite-from">${escapeHtml(inv.fromShareName)}</span>`;
      extra += `<button type="button" class="lobby-accept" data-lobby-action="accept" data-room-id="${escapeHtml(inv.roomId)}">Accept</button>`;
      extra += `<button type="button" class="lobby-decline" data-lobby-action="decline" data-room-id="${escapeHtml(inv.roomId)}">Decline</button></li>`;
    }
    extra += `</ul></div>`;
  }
  if (arcadeExtraEl) {
    // Keep a half-typed join code when the lobby refreshes.
    const old = document.getElementById("joinCodeInput");
    const typed = old ? old.value : "";
    const focused = old && document.activeElement === old;
    arcadeExtraEl.innerHTML = extra;
    const input = document.getElementById("joinCodeInput");
    input.value = typed;
    if (focused) {
      input.focus();
      input.setSelectionRange(typed.length, typed.length);
    }
  }
  overlayEl.classList.remove("hidden");
}

/** Local games pause while settings are open. */
let pausedAt = 0;

function localGamePaused() {
  return pausedAt > 0;
}

function pauseLocalGame() {
  if (pausedAt || mode === "online" || !overlayEl.classList.contains("hidden") || localState.buffPickActive) return;
  resetInputState();
  pausedAt = Date.now();
}

function resumeLocalGame() {
  if (!pausedAt) return;
  const since = pausedAt;
  const gap = Date.now() - since;
  pausedAt = 0;
  // Push every running timer forward so nothing expires during the pause.
  const shift = (obj, fields) => {
    if (!obj) return;
    for (const f of fields) if (Number.isFinite(obj[f]) && obj[f] > 0) obj[f] += gap;
  };
  if (roundLockUntil > since) roundLockUntil += gap;
  if (roundIntermissionStartAt > 0) roundIntermissionStartAt += gap;
  localState.players.forEach((p) =>
    shift(p, ["lastShotAt", "orbReadyAt", "suplexReadyAt", "fireStartAt", "fireNextDamageAt", "fireCooldownUntil",
      "freezeRootUntil", "stunUntil", "coilUntil", "coilReadyAt", "poisonUntil", "poisonNextTickAt", "burnUntil", "burnNextTickAt", "chargeStartAt"])
  );
  localState.projectiles.forEach((s) => shift(s, ["spawnedAt", "armedAt", "expiresAt", "dormantUntil", "freezeTriangleUntil"]));
  visualState.forEach((v) => shift(v, ["recoilUntil", "attackUntil", "attackStartAt", "nextMeleeAt", "shootFlashUntil"]));
  shift(localState.crownCeremony, ["startedAt"]);
  shift(localState.suplex, ["startedAt"]);
  shift(bot, ["nextThinkAt", "nextAttackAt", "nextOrbAt", "nextSuplexTryAt", "nextSnakeTryAt", "lastSwingSeen"]);
}

function openSettings() {
  pauseLocalGame();
  settingsDrawerEl.classList.add("open");
  settingsBackdropEl.classList.remove("hidden");
}

function closeSettings() {
  resumeLocalGame();
  settingsDrawerEl.classList.remove("open");
  settingsBackdropEl.classList.add("hidden");
}

function setArcadeStep(step) {
  cancelAbilityKeyBinds();
  if (step === "mode" || step === "difficulty" || (step === "character_p1" && !/^(weapon|ability)_/.test(arcadeStep || ""))) {
    clearStartingAbilityOffers();
  }
  arcadeStep = step;
  teardownRemapWizard();
  clearArcadeExtra();
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");

  if (step === "character_p1" || step === "weapon_p1" || step === "character_p2" || step === "weapon_p2") {
    const playerIdx = step.endsWith("2") ? 1 : 0;
    const kind = step.startsWith("weapon") ? "weapon" : "character";
    const before = JSON.stringify(addonLive?.selection || null);
    renderLoadoutSelectScreen(kind, playerIdx);
    loadAddonConfig().then(() => {
      const after = JSON.stringify(addonLive?.selection || null);
      if (arcadeStep === step && after !== before) renderLoadoutSelectScreen(kind, playerIdx);
    });
    return;
  }
  if (step === "ability_p1" || step === "ability_p2") {
    activeLoadoutForPlayer(step.endsWith("2") ? 1 : 0).pickingSecond = false;
    renderStartingAbilityScreen(step.endsWith("2") ? 1 : 0);
    return;
  }
  if (step === "controls_p1") {
    renderControlChoiceScreen(0);
    return;
  }
  if (step === "controls_p2") {
    renderControlChoiceScreen(1);
    return;
  }
  if (step === "controls_online") {
    renderOnlineControlChoice();
    return;
  }
  if (step === "online_lobby") {
    renderOnlineLobby();
    return;
  }

  const steps = {
    welcome: {
      index: "Step 1 of 3",
      title: "Welcome to DoubleDoof",
      text: "Start a new arcade session and map your keys before the round.",
      actions: [{ id: "next", label: "Start Setup" }],
    },
    mode: {
      index: "Step 2 of 3",
      title: "Choose Game Mode",
      text: "First choose how you want to play. Character and weapon picks come next.",
      actions: [
        { id: "single", label: "1 Player" },
        { id: "multi", label: "Local / Multiplayer" },
        { id: "online", label: "Online" },
      ],
    },
    difficulty: {
      index: "Bot difficulty",
      title: "Choose Your Bot",
      text: "The bot gets tougher when you're winning and eases off when you're losing. It starts fresh every match.",
      actions: Object.entries(BOT_LEVELS).map(([id, lvl]) => ({ id: `bot_${id}`, label: lvl.label, desc: lvl.desc })),
    },
  };
  const view = steps[step];
  if (!view) {
    overlayEl.classList.remove("hidden");
    return;
  }
  stepLabelEl.textContent = view.index;
  arcadeTitleEl.textContent = view.title;
  arcadeTextEl.textContent = view.text;
  arcadeActionsEl.innerHTML = "";
  if (step === "welcome" && isIosBrowser() && !isStandaloneDisplay() && arcadeExtraEl) {
    arcadeExtraEl.innerHTML =
      '<p class="bind-muted">The game stays landscape, even if the phone is upright. On iPhone Safari in landscape, scroll once when prompted so the browser bars tuck away. Add to Home Screen for a true full-screen icon. The joystick and buttons sit beside the fight once the match starts.</p>';
  }
  if (step === "welcome" && arcadeExtraEl) {
    arcadeExtraEl.insertAdjacentHTML(
      "afterbegin",
      `<p class="player-level" style="margin:8px 0;font-weight:700;color:#fde047">★ Level ${playerLevel} · Win ${WINS_TO_END_MATCH} rounds in 1 Player or Online to earn ${LEVELS_PER_MATCH_WIN} levels</p>`
    );
  }
  const useSwipeActions = isTouchDevice && view.actions.length > 1;
  if (useSwipeActions) {
    arcadeCardEl?.classList.add("arcade-card--carousel");
    arcadeActionsEl.classList.add("arcade-actions--char-pick");
    arcadeTextEl.textContent = `${view.text} Swipe, then Choose.`;
    const picker = buildSwipePicker({
      options: view.actions.map((action) => ({
        id: action.id,
        label: action.label,
        desc: action.desc,
        enabled: true,
      })),
      ariaLabel: `${view.title}, swipe sideways`,
      chooseAction: view.actions[0]?.id || "next",
      chooseLabel: (opt) => `Choose ${opt.label}`,
      buildSlide(opt) {
        const body = document.createElement("div");
        body.className = "swipe-picker-slide-body swipe-picker-slide-body--mode";
        const text = document.createElement("span");
        text.className = "char-tile-label";
        text.textContent = opt.label;
        const desc = document.createElement("span");
        desc.className = "char-slide-desc";
        desc.textContent = opt.desc ||
          (opt.id === "single"
            ? "Fight the computer."
            : opt.id === "multi"
              ? "Two players on this phone or keyboard."
              : "Challenge a friend online.");
        body.append(text, desc);
        return body;
      },
    });
    const syncModeAction = () => {
      const selected = picker.getSelected();
      if (selected) picker.choose.dataset.action = selected.id;
    };
    picker.scroller.addEventListener("scroll", syncModeAction, { passive: true });
    syncModeAction();
    arcadeActionsEl.appendChild(picker.root);
  } else {
    view.actions.forEach((action) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.action = action.id;
      btn.textContent = action.label;
      arcadeActionsEl.appendChild(btn);
    });
  }
  overlayEl.classList.remove("hidden");
}

function hideArcadeOverlay() {
  overlayEl.classList.add("hidden");
}

/**
 * Melee: keyed sword (plate points left in source; hilt at origin) + light reach hint.
 * Art is shared for both fighters (P0 / P1 / fallback bodies).
 */
function bowGlow(charge) {
  return charge >= 0.1 ? chargeTierFromDisplayRatio(charge).glow : null;
}

function drawHeldBow(p, idx, baseY, charge, kick = 0) {
  const fac = p.facing || 1;
  const theme = (selectedCharacterForRender(idx, p).split(":")[1]) || "royal";
  ctx.save();
  ctx.translate(Math.floor(p.x + PLAYER_BODY_W * 0.5) + fac * (18 - kick), Math.floor(baseY + 8));
  ctx.scale(fac, 1);
  Fighters.drawWorldBow(ctx, theme, charge, charge != null ? bowGlow(charge) : null);
  ctx.restore();
}

function drawChargingBow(p, idx, baseY, heldMs) {
  const charge = AddonCatalog.bowChargeRatio(heldMs, p);
  drawHeldBow(p, idx, baseY, charge);
  // Charge meter under the health bar.
  const bw = 46;
  const x = Math.round(p.x + PLAYER_BODY_W / 2 - bw / 2);
  const y = Math.round(fighterHealthBarY(baseY, idx) + 11);
  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 18, 0.92)";
  ctx.fillRect(x - 1, y - 1, bw + 2, 6);
  ctx.fillStyle = chargeTierFromDisplayRatio(charge).core;
  ctx.fillRect(x, y, Math.round(bw * charge), 4);
  ctx.restore();
}

/** Thin meter under the health bar that fills back up while an attack recharges. */
function drawAttackCooldown(p, idx, v, baseY, now) {
  const left = (v.nextMeleeAt || 0) - now;
  if (left <= 0 || !v.meleeCooldownMs) return;
  if (mode === "single" && idx === 1) return;
  if (mode === "online" && idx !== playerIndex) return;
  const bw = 46;
  const x = Math.round(p.x + PLAYER_BODY_W / 2 - bw / 2);
  const y = Math.round(fighterHealthBarY(baseY, idx) + 11);
  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 18, 0.92)";
  ctx.fillRect(x - 1, y - 1, bw + 2, 6);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(x, y, Math.round(bw * (1 - left / v.meleeCooldownMs)), 4);
  ctx.restore();
}

function drawMeleeSwingIndicator(p, v, baseY) {
  const now = Date.now();
  if (now >= v.attackUntil) return;
  const swingDur = v.swingDurationMs != null ? v.swingDurationMs : SWING_DURATION_MS;
  const swingT = clamp((now - v.attackStartAt) / Math.max(1, swingDur), 0, 1);
  const fac = p.facing || 1;
  const idx = p.color === "#2f7dff" ? 0 : 1;
  const weapon = selectedWeaponForPlayer(idx, p);
  const hx = Math.floor(p.x + PLAYER_BODY_W * 0.5);
  if (weapon === "bow" && window.Fighters) {
    drawHeldBow(p, idx, baseY, null, Math.round((1 - swingT) * 4));
    return;
  }
  const hy = Math.floor(baseY + 24);
  const weaponStats = staffSwingStats(weaponStatsForId(weapon));
  const reach = AddonCatalog.meleeReach(p, weaponStats);
  const active = swingT > 0.12 && swingT < 0.62;
  const steps = Math.ceil(reach / 3);
  const travel = clamp(swingT / SWING_ARC_TRAVEL, 0, 1);
  const downward = DOWNWARD_SWING_WEAPONS.has(weapon);
  // 0 = low in front of the fighter, 1 = overhead.
  const height = downward ? 1 - travel : travel;
  // Downward strikes stop sooner so big weapon heads land near the floor instead of sinking in.
  const low = downward ? Math.PI * 0.1 : SWING_ARC_LOW;
  const swingAng = low + (SWING_ARC_HIGH - low) * height;
  // The hand moves with the swing so the weapon reaches above the fighter's head.
  const handX = hx + fac * 15;
  const handY = Math.floor(baseY + (downward ? 2 - height * 4 : 12 - height * 14));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (weapon !== "sword" && weapon !== "staff" && window.Fighters) {
    const theme = (selectedCharacterForRender(idx, p).split(":")[1]) || "forest";
    ctx.save();
    ctx.translate(handX, handY);
    ctx.scale(fac, 1);
    ctx.rotate(swingAng);
    if (downward) ctx.scale(1, -1);
    Fighters.drawWorldWeapon(ctx, weapon, theme, swingT);
    ctx.restore();
  } else if (weapon === "staff" && staffSlap?.frames?.length >= STAFF_SWING_FRAMES) {
    // Frame 0 is the straight staff with its tip on the left, so flip it to point forward.
    const bl = staffSlap.frames[0];
    const s = Math.min(48, 64) / Math.max(1, bl.cw);
    const w = bl.cw * s;
    const h = bl.ch * s;
    ctx.save();
    ctx.translate(handX, handY);
    ctx.scale(fac, 1);
    ctx.rotate(swingAng);
    ctx.scale(-1, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, 6 - w, -h * 0.5, w, h);
    ctx.restore();
  } else if (meleeSwordBlit) {
    const bl = meleeSwordBlit;
    const s = Math.max(1.85, 17 / bl.ch) / 13.2;
    const duelistSwordMult =
      p.meleeRangeScale != null && p.meleeRangeScale >= 2 ? 2 : 1;
    let w = bl.cw * s * Math.max(duelistSwordMult, p.meleeRangeScale || 1);
    let h = bl.ch * s * duelistSwordMult;
    // Keep the drawn sword shorter than the fighter, even when Duelist lengthens the swing.
    const swordLongest = Math.max(w, h);
    if (swordLongest > 52) {
      const fit = 52 / swordLongest;
      w *= fit;
      h *= fit;
    }
    ctx.save();
    ctx.translate(handX, handY);
    ctx.scale(fac, 1);
    ctx.rotate(swingAng);
    ctx.scale(-1, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -w, -h * 0.5, w, h);
    ctx.restore();
    for (let i = 1; i < steps; i += 1) {
      const px = hx + fac * i * 3;
      const arc = Math.sin((i / steps) * Math.PI) * 6;
      const py = hy - arc;
      ctx.fillStyle = `rgba(200, 220, 255, ${0.06 + swingT * 0.1})`;
      ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
    }
  } else {
    const pulse = 0.35 + 0.4 * Math.sin(swingT * Math.PI);
    for (let i = 1; i < steps; i += 1) {
      const px = hx + fac * i * 3;
      const arc = Math.sin((i / steps) * Math.PI) * 6;
      const py = hy - arc;
      if (active && i > 3) {
        ctx.fillStyle = `rgba(255, 235, 140, ${pulse * (0.25 + i * 0.028)})`;
      } else {
        ctx.fillStyle = `rgba(190, 210, 255, ${0.1 + swingT * 0.18})`;
      }
      ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
    }
  }
  if (active && weapon !== "staff") {
    const tip = hx + fac * reach;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + swingT * 0.25})`;
    ctx.fillRect(Math.floor(tip), hy - 8, 3, 3);
    ctx.fillRect(Math.floor(tip - fac * 4), hy - 4, 3, 3);
    ctx.fillRect(Math.floor(tip - fac * 8), hy, 3, 3);
  }
  ctx.restore();
}

/** Visible team strip at the top of the body box (P0 blue, P1 red). */
function drawFighterTopColorBand(p, baseY, idx) {
  if (idx !== 0 && idx !== 1) return;
  const bandH = Math.max(4, Math.floor(PLAYER_BODY_H * 0.13));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = idx === 0 ? "rgba(70, 170, 255, 0.7)" : "rgba(255, 110, 120, 0.72)";
  ctx.fillRect(p.x, baseY, PLAYER_BODY_W, bandH);
  ctx.fillStyle = idx === 0 ? "rgba(35, 100, 220, 0.5)" : "rgba(200, 60, 70, 0.5)";
  ctx.fillRect(p.x, baseY, PLAYER_BODY_W, 2);
  ctx.restore();
}

/**
 * Horizontal HP bar just above the drawn sprite head (not the short hitbox top).
 * Top-of-screen HP HUD was removed so health "goes down" onto the fighters.
 * Sprite feet sit at baseY + PLAYER_BODY_H; art is ~PLAYER_DRAW_H tall.
 */
/** One char per 2x2 world pixel. */
const CROWN_ART = [
  ".......o.......",
  "......oyo......",
  ".o....oyo....o.",
  "oyo...oyo...oyo",
  "oyyo.oyyyo.oyyo",
  "oygyoyygyyoygyo",
  "ogggggggggggggo",
  "oyyyyyyyyyyyyyo",
  "ogbgggrrrgggbgo",
  "odddddddddddddo",
  ".ooooooooooooo.",
];
const CROWN_COLORS = { o: "#3b2208", y: "#fff3a0", g: "#f6c21c", d: "#c47f0e", r: "#e8324a", b: "#3aa0ff" };
const CROWN_DROP_MS = 700;
/** Where the crown sits on each head: [forward offset, depth below the sprite top]. */
const CROWN_FIT = {
  knight: [5, 20],
  dragon: [4, 16],
  funus: [0, 8],
  orc: [3, 12],
  asura: [1, 8],
  minotaur: [0, 12],
  cobra: [2, 10],
};
let crownSprite = null;

/** The last round's winner wears the crown until they lose a round. */
function crownHolderIdx() {
  const idx = localState.crownCeremony ? localState.crownCeremony.winnerIdx : localState.roundResult?.winnerIdx;
  return Number.isInteger(idx) ? idx : -1;
}

function crownFitFor(characterId) {
  return CROWN_FIT[characterId.split(":")[0]] || [0, 6];
}

function fighterHealthBarY(baseY, idx) {
  const characterId = selectedCharacterForRender(idx, localState.players[idx]);
  const lift = crownHolderIdx() === idx ? 24 - crownFitFor(characterId)[1] : 0;
  return Math.max(4, baseY + PLAYER_BODY_H - fighterDrawH(characterId) - 18 - lift);
}

function getCrownSprite() {
  if (crownSprite) return crownSprite;
  crownSprite = document.createElement("canvas");
  crownSprite.width = CROWN_ART[0].length;
  crownSprite.height = CROWN_ART.length;
  const c = crownSprite.getContext("2d");
  CROWN_ART.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (!CROWN_COLORS[ch]) return;
      c.fillStyle = CROWN_COLORS[ch];
      c.fillRect(x, y, 1, 1);
    });
  });
  return crownSprite;
}

function drawWinnerCrown(characterId, footX, footY, facing, now) {
  const [forward, depth] = crownFitFor(characterId);
  const sprite = getCrownSprite();
  const w = sprite.width * 2;
  const h = sprite.height * 2;
  const cx = footX + forward * facing;
  let bottom = footY - fighterDrawH(characterId) + depth;
  const ceremony = localState.crownCeremony;
  const t = ceremony ? now - ceremony.startedAt : Infinity;
  if (t < CROWN_DROP_MS) {
    const k = clamp(t / CROWN_DROP_MS, 0, 1);
    // A new crown falls onto the head; a kept crown does a little hop.
    bottom -= ceremony.kept ? Math.sin(k * Math.PI) * 20 : (1 - k * k) * 110;
  }
  const x = Math.round((cx - w / 2) / 2) * 2;
  const y = Math.round((Math.max(h, bottom) - h) / 2) * 2;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, x, y, w, h);
  if (ceremony && t >= CROWN_DROP_MS) {
    const since = t - CROWN_DROP_MS;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + since * 0.002;
      const r = 22 + Math.min(1, since / 400) * 8;
      const sx = Math.round(cx + Math.cos(a) * r);
      const sy = Math.round(y + h / 2 + Math.sin(a) * r * 0.75);
      if ((Math.floor(since / 150) + i) % 3 === 0) continue;
      ctx.fillStyle = i % 2 ? "#ffffff" : "#ffe45c";
      ctx.fillRect(sx - 4, sy - 1, 8, 2);
      ctx.fillRect(sx - 1, sy - 4, 2, 8);
    }
  }
  ctx.restore();
}

function drawFighterHealthBar(p, baseY, idx) {
  if (idx !== 0 && idx !== 1) return;
  const maxHp = Math.max(1, playerMaxHp(p));
  const ratio = clamp((p.health ?? maxHp) / maxHp, 0, 1);
  const bw = 46;
  const bh = 8;
  const x = Math.round(p.x + PLAYER_BODY_W / 2 - bw / 2);
  const y = Math.round(fighterHealthBarY(baseY, idx));
  const fillW = Math.max(0, Math.round(bw * ratio));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "rgba(4, 8, 18, 0.92)";
  ctx.fillRect(x - 2, y - 2, bw + 4, bh + 4);
  ctx.fillStyle = "#1a2233";
  ctx.fillRect(x, y, bw, bh);
  ctx.fillStyle = idx === 0 ? "#46aaff" : "#ff6e78";
  ctx.fillRect(x, y, fillW, bh);
  if (fillW > 1) {
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(x, y, fillW, 2);
  }
  ctx.strokeStyle = "rgba(220, 230, 255, 0.65)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, bw + 1, bh + 1);
  ctx.restore();
}

function dragonRunInputDirection(idx, p, v) {
  if (localState.crownCeremony || AddonCatalog.isStunned(p, Date.now()) || AddonCatalog.isCoiled(p, Date.now())) return 0;
  if (mode === "online") {
    if (idx === playerIndex) {
      const ok = onlineK();
      const left = keys.has(ok.left) || touchState.left;
      const right = keys.has(ok.right) || touchState.right;
      if (left !== right) return left ? -1 : 1;
      if (Math.abs(p.vx || 0) > 0.1) return Math.sign(p.vx);
      return 0;
    }
    return Math.abs(p.vx || 0) > 0.1 ? Math.sign(p.vx) : 0;
  }

  if (idx === 0 || mode === "multi") {
    const b = idx === 0 ? keyBindings.p0 : keyBindings.p1;
    const pad = touchPads[idx] || touchPads[0];
    const left = keys.has(b.left) || pad.left;
    const right = keys.has(b.right) || pad.right;
    if (left !== right) return left ? -1 : 1;
    // Knockback alone shouldn't look like running away.
    return 0;
  }

  // The bot can back away while still facing its opponent.
  return Math.abs(p.vx || 0) > 0.1 ? p.facing || Math.sign(p.vx) : 0;
}

function drawPlayer(p) {
  const idx = p.color === "#2f7dff" ? 0 : 1;
  const v = visualState[idx];
  const now = Date.now();
  if (p.health < v.prevHealth) {
    v.recoilUntil = now + 180;
  }
  v.prevHealth = p.health;
  const recoil = now < v.recoilUntil ? 1 : 0;
  const attackPose = now < v.attackUntil ? 1 : 0;
  const frozen = (p.freezeRootUntil || 0) > now;
  const poisoned = (p.poisonUntil || 0) > now;
  const burning = (p.burnUntil || 0) > now;
  const freezeVibeX = frozen ? Math.round(Math.sin(now * 0.12) * FROZEN_VIBRATE_PX) : 0;
  const freezeVibeY = frozen ? Math.round(Math.cos(now * 0.17) * (FROZEN_VIBRATE_PX * 0.5)) : 0;

  const baseY = p.y !== undefined && p.y !== null ? p.y : FLOOR_Y - PLAYER_BODY_H;
  const px = Math.floor(p.x);
  const py = Math.floor(baseY);
  const characterId = selectedCharacterForRender(idx, p);
  const addonFighter = window.Fighters && Fighters.isAddonCharacter(characterId);

  if (addonFighter) {
    const movingH = dragonRunInputDirection(idx, p, v) !== 0 || Math.abs(p.vx || 0) > 0.1;
    Fighters.drawWorldFighter(ctx, p, characterId, {
      recoil,
      attackPose,
      facing: p.facing || 1,
      freezeVibeX,
      freezeVibeY,
      baseY,
      moving: movingH,
      now,
    });
  } else if (characterId === "dragon" && dragonIdleBlit) {
    const runDir = dragonRunInputDirection(idx, p, v);
    const movingH = runDir !== 0;
    const dragonFacing = movingH ? runDir : p.facing || 1;
    if (movingH && !v.dragonWasRunning) {
      v.dragonRunStartedAt = performance.now();
    } else if (!movingH) {
      v.dragonRunStartedAt = 0;
    }
    v.dragonWasRunning = movingH;
    const useRun = dragonRun != null && dragonRun.frames.length >= 4 && movingH;
    const bl = useRun
      ? (() => {
          const f = dragonRun.frames;
          const elapsed = performance.now() - (v.dragonRunStartedAt || performance.now());
          const fi = Math.floor(elapsed * 0.012) % f.length;
          const fr = f[fi];
          return { canvas: fr.canvas, cx: fr.cx, cy: fr.cy, cw: fr.cw, ch: fr.ch };
        })()
      : dragonIdleBlit;
    const s = PLAYER_DRAW_H / bl.ch;
    const dw = bl.cw * s;
    const dh = bl.ch * s;
    const footX = p.x + PLAYER_BODY_W / 2 - recoil * 4 * (p.facing || 1) + freezeVibeX;
    const footY = baseY + PLAYER_BODY_H + freezeVibeY;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (recoil) {
      ctx.fillStyle = "rgba(255, 60, 60, 0.22)";
      ctx.fillRect(p.x + freezeVibeX, baseY + freezeVibeY, PLAYER_BODY_W, PLAYER_BODY_H);
    }
    ctx.translate(footX, footY);
    ctx.scale(dragonFacing, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -dw / 2, -dh, dw, dh);
    ctx.restore();
  } else if (characterId === "funus" && funusIdleBlit) {
    const runDir = dragonRunInputDirection(idx, p, v);
    const movingH = runDir !== 0;
    const funusFacing = movingH ? runDir : p.facing || 1;
    if (movingH && !v.dragonWasRunning) {
      v.dragonRunStartedAt = performance.now();
    } else if (!movingH) {
      v.dragonRunStartedAt = 0;
    }
    v.dragonWasRunning = movingH;
    const useRun = funusRun != null && funusRun.frames.length >= 3 && movingH;
    const bl = useRun
      ? (() => {
          const f = funusRun.frames;
          const elapsed = performance.now() - (v.dragonRunStartedAt || performance.now());
          const fi = Math.floor(elapsed * 0.012) % f.length;
          const fr = f[fi];
          return { canvas: fr.canvas, cx: fr.cx, cy: fr.cy, cw: fr.cw, ch: fr.ch };
        })()
      : funusIdleBlit;
    const s = FUNUS_DRAW_H / bl.ch;
    const dw = bl.cw * s;
    const dh = bl.ch * s;
    const footX = p.x + PLAYER_BODY_W / 2 - recoil * 4 * (p.facing || 1) + freezeVibeX;
    const footY = baseY + PLAYER_BODY_H + freezeVibeY;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (recoil) {
      ctx.fillStyle = "rgba(255, 60, 60, 0.22)";
      ctx.fillRect(p.x + freezeVibeX, baseY + freezeVibeY, PLAYER_BODY_W, PLAYER_BODY_H);
    }
    ctx.translate(footX, footY);
    ctx.scale(funusFacing, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -dw / 2, -dh, dw, dh);
    ctx.restore();
  } else if (characterId === "knight" && idx === 0 && percivalIdleBlit) {
    const movingH =
      mode === "online"
        ? Math.abs(p.vx || 0) > 0.1
        : Math.abs(p.vx) > 0.1;
    const useHit = recoil > 0 && percivalHitBlit != null;
    const useRun =
      !useHit && percivalRun != null && percivalRun.frames.length >= 4 && movingH;
    const bl = useHit
      ? percivalHitBlit
      : useRun
        ? (() => {
            const f = percivalRun.frames;
            const fi = Math.floor(performance.now() * 0.012) % f.length;
            const fr = f[fi];
            return { canvas: fr.canvas, cx: fr.cx, cy: fr.cy, cw: fr.cw, ch: fr.ch };
          })()
        : percivalIdleBlit;
    const s = PLAYER_DRAW_H / bl.ch;
    const dw = bl.cw * s;
    const dh = bl.ch * s;
    const footX = p.x + PLAYER_BODY_W / 2 - recoil * 4 * (p.facing || 1) + freezeVibeX;
    const footY = baseY + PLAYER_BODY_H + freezeVibeY;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (recoil && !useHit) {
      ctx.fillStyle = "rgba(255, 60, 60, 0.22)";
      ctx.fillRect(p.x + freezeVibeX, baseY + freezeVibeY, PLAYER_BODY_W, PLAYER_BODY_H);
    }
    ctx.translate(footX, footY);
    ctx.scale(p.facing || 1, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -dw / 2, -dh, dw, dh);
    ctx.restore();
  } else if (characterId === "knight" && idx === 1 && guy2IdleBlit) {
    const movingH =
      mode === "online"
        ? Math.abs(p.vx || 0) > 0.1
        : Math.abs(p.vx) > 0.1;
    const useHit = recoil > 0 && guy2HitBlit != null;
    const useRun =
      !useHit && guy2Run != null && guy2Run.frames.length >= 4 && movingH;
    const bl = useHit
      ? guy2HitBlit
      : useRun
        ? (() => {
            const f = guy2Run.frames;
            const fi = Math.floor(performance.now() * 0.012) % f.length;
            const fr = f[fi];
            return { canvas: fr.canvas, cx: fr.cx, cy: fr.cy, cw: fr.cw, ch: fr.ch };
          })()
        : guy2IdleBlit;
    const s = PLAYER_DRAW_H / bl.ch;
    const dw = bl.cw * s;
    const dh = bl.ch * s;
    const footX = p.x + PLAYER_BODY_W / 2 - recoil * 4 * (p.facing || 1) + freezeVibeX;
    const footY = baseY + PLAYER_BODY_H + freezeVibeY;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (recoil && !useHit) {
      ctx.fillStyle = "rgba(255, 60, 60, 0.22)";
      ctx.fillRect(p.x + freezeVibeX, baseY + freezeVibeY, PLAYER_BODY_W, PLAYER_BODY_H);
    }
    ctx.translate(footX, footY);
    ctx.scale(p.facing || 1, 1);
    ctx.drawImage(bl.canvas, bl.cx, bl.cy, bl.cw, bl.ch, -dw / 2, -dh, dw, dh);
    ctx.restore();
  } else {
    // Soft chibi fallback if a sprite sheet has not loaded yet.
    const body = idx === 0 ? "#2f7dff" : "#e44b4b";
    const skin = "#f0c9a0";
    const ox = Math.round(p.x + PLAYER_BODY_W / 2 + freezeVibeX);
    const oy = Math.round(baseY + PLAYER_BODY_H + freezeVibeY);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (recoil) {
      ctx.fillStyle = "rgba(255,60,60,0.28)";
      ctx.fillRect(px + freezeVibeX - 4, py + freezeVibeY - 8, PLAYER_BODY_W + 8, PLAYER_BODY_H + 10);
    }
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(ox - 11, oy - 50, 22, 12);
    ctx.fillRect(ox - 9, oy - 40, 18, 22);
    ctx.fillRect(ox - 12, oy - 28, 8, 18);
    ctx.fillRect(ox + 4, oy - 28, 8, 18);
    ctx.fillRect(ox - 8, oy - 18, 7, 18);
    ctx.fillRect(ox + 1, oy - 18, 7, 18);
    ctx.fillStyle = body;
    ctx.fillRect(ox - 10, oy - 49, 20, 10);
    ctx.fillRect(ox - 8, oy - 39, 16, 20);
    ctx.fillRect(ox - 11, oy - 27, 6, 16);
    ctx.fillRect(ox + 5, oy - 27, 6, 16);
    ctx.fillRect(ox - 7, oy - 17, 5, 16);
    ctx.fillRect(ox + 2, oy - 17, 5, 16);
    ctx.fillStyle = skin;
    ctx.fillRect(ox - 7, oy - 58, 14, 12);
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(ox - 4, oy - 54, 2, 2);
    ctx.fillRect(ox + 2, oy - 54, 2, 2);
    ctx.restore();
  }

  if (poisoned) {
    const pulse = 0.1 + 0.08 * (0.5 + 0.5 * Math.sin(now * 0.03));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = `rgba(56, 214, 92, ${pulse.toFixed(3)})`;
    ctx.fillRect(px + freezeVibeX, py + freezeVibeY, PLAYER_BODY_W, PLAYER_BODY_H);
    ctx.restore();
  }
  if (burning) {
    const pulse = 0.12 + 0.14 * (0.5 + 0.5 * Math.sin(now * 0.045));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255, 55, 40, ${pulse.toFixed(3)})`;
    ctx.fillRect(px + freezeVibeX, py + freezeVibeY, PLAYER_BODY_W, 6);
    ctx.fillStyle = `rgba(255, 160, 60, ${(pulse * 0.55).toFixed(3)})`;
    ctx.fillRect(px + freezeVibeX, py + freezeVibeY + PLAYER_BODY_H - 10, PLAYER_BODY_W, 10);
    ctx.restore();
  }

  if (crownHolderIdx() === idx) {
    const lean = addonFighter && attackPose ? 4 : 0;
    const fac = p.facing || 1;
    drawWinnerCrown(characterId, p.x + PLAYER_BODY_W / 2 + (lean - recoil * 4) * fac + freezeVibeX, baseY + PLAYER_BODY_H + freezeVibeY, fac, now);
  }
  drawFighterHealthBar(p, baseY, idx);
  // Color band only for the plain rectangle fallback — sprites already show who is who.
  const drewSprite =
    addonFighter ||
    (characterId === "dragon" && !!dragonIdleBlit) ||
    (characterId === "funus" && !!funusIdleBlit) ||
    (characterId === "knight" && ((idx === 0 && !!percivalIdleBlit) || (idx === 1 && !!guy2IdleBlit)));
  if (!drewSprite) drawFighterTopColorBand(p, baseY, idx);

  // Weapons are only visible while attacking or charging a bow.
  if (v.bowChargeStart && window.Fighters) drawChargingBow(p, idx, baseY, now - v.bowChargeStart);
  else {
    if (attackPose) drawMeleeSwingIndicator(p, v, baseY);
    if (!localState.crownCeremony) drawAttackCooldown(p, idx, v, baseY, now);
  }

  const cx = p.x + PLAYER_BODY_W / 2 - recoil * 6 * (p.facing || 1);
  const feetY = baseY + PLAYER_BODY_H;
  drawShootMuzzleWorld(p, v, cx, feetY);

  if (idx === 0 || idx === 1) v.prevDrawX = p.x;

  syncPlayerRenderPrev(idx, p.x);
}

/** Extra world-space pixels so muzzle flash reads even if sprite bbox is tight. */
function drawShootMuzzleWorld(p, v, cx, feetY) {
  if (Date.now() >= v.shootFlashUntil) return;
  const fac = p.facing || 1;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const ox = cx + fac * 22;
  const oy = feetY - 38;
  const pix = [
    [0, 0, "#fff"],
    [4 * fac, -2, "#fef08a"],
    [8 * fac, 1, "#fde047"],
    [12 * fac, -4, "#fff"],
  ];
  for (const [dx, dy, c] of pix) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(ox + dx), Math.round(oy + dy), 3, 3);
  }
  ctx.restore();
}

function playerMaxHp(p) {
  // Online, the server's maxHealth already includes the weapon bonus.
  return (p.maxHealth != null ? p.maxHealth : DEFAULT_MAX_HP) + (p.weaponHp || 0) + (p.cheatHp || 0);
}

function playerAmmoMax(p) {
  return Math.max(1, p.maxAmmo != null ? p.maxAmmo : ORB_AMMO_PER_ROUND);
}

function playerOrbAmmoDisplay(p) {
  return clamp(p.orbAmmo != null ? p.orbAmmo : playerAmmoMax(p), 0, playerAmmoMax(p));
}

/** 5 distinct tiers: higher ratio = more charge. Colors read clearly in-game. */
function chargeTierFromDisplayRatio(r) {
  const x = clamp(r, 0, 1);
  if (x < 0.2) return { label: "I", core: "#fef08a", rim: "#a16207", glow: "rgba(254, 240, 138, 0.6)", tip: "#fde047" };
  if (x < 0.4) return { label: "II", core: "#fbbf24", rim: "#b45309", glow: "rgba(251, 191, 36, 0.62)", tip: "#f59e0b" };
  if (x < 0.6) return { label: "III", core: "#fb923c", rim: "#c2410c", glow: "rgba(251, 146, 60, 0.64)", tip: "#ea580c" };
  if (x < 0.8) return { label: "IV", core: "#e879f9", rim: "#a21caf", glow: "rgba(232, 121, 249, 0.65)", tip: "#c026d3" };
  return { label: "V", core: "#e0e7ff", rim: "#5b21b6", glow: "rgba(196, 181, 253, 0.75)", tip: "#7c3aed" };
}

function chargeTierFromDamage(damage) {
  return chargeTierFromDisplayRatio((damage - ORB_DAMAGE_MIN) / ORB_DAMAGE_RANGE);
}

function drawPixelDisc(cx0, cy0, r, fill, stroke) {
  const cx = Math.round(cx0);
  const cy = Math.round(cy0);
  const ri = Math.max(1, Math.round(r));
  for (let dy = -ri - 3; dy <= ri + 3; dy += 1) {
    for (let dx = -ri - 3; dx <= ri + 3; dx += 1) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= ri * ri) {
        ctx.fillStyle = fill;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      } else if (d2 <= (ri + 2) * (ri + 2) && d2 > ri * ri) {
        ctx.fillStyle = stroke;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }
}

function drawChargeOrb(p, playerIdx) {
  const vs = visualState[playerIdx];
  if (!vs.charging) return;
  const ammo = playerOrbAmmoDisplay(p);
  if (ammo !== null && ammo <= 0) return;
  const start =
    p.chargeStartAt != null && p.chargeStartAt > 0 ? p.chargeStartAt : vs.chargeKeyDownAt || 0;
  if (start === 0) return;
  let displayRatio;
  if (p.instantMaxCharge) {
    displayRatio = 1;
  } else {
    const holdMs = Date.now() - start;
    if (holdMs < CHARGE_THRESHOLD_MS) return;
    displayRatio = clamp((holdMs - CHARGE_THRESHOLD_MS) / CHARGE_SCALE_MS, 0, 1);
  }
  const tier = chargeTierFromDisplayRatio(displayRatio);
  const pulse = 1 + 0.08 * Math.sin(performance.now() * 0.014);
  const baseY = p.y !== undefined && p.y !== null ? p.y : FLOOR_Y - PLAYER_BODY_H;
  const cx = p.x + Math.floor(PLAYER_BODY_W * 0.52) + p.facing * (14 + displayRatio * 22);
  const cy = baseY + Math.floor(PLAYER_BODY_H * 0.42);
  const baseR = (3 + displayRatio * 18) * pulse;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  drawPixelDisc(cx, cy, baseR + 4 + displayRatio * 5, tier.tip, "#0a0a0a");
  drawPixelDisc(cx, cy, baseR + 1, tier.tip, "#1a1828");
  drawPixelDisc(cx, cy, baseR, tier.core, tier.rim);
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 4, 2, 6);
  ctx.fillRect(Math.round(cx) + 2, Math.round(cy) - 4, 2, 6);
  ctx.fillStyle = "#f1f5ff";
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.fillText(tier.label, Math.round(cx), Math.round(cy) + 3);
  ctx.restore();
}

function drawProjectile(s) {
  if ((s.dormantUntil || 0) > Date.now()) return;
  if (s.arrow && window.Fighters) {
    ctx.save();
    ctx.translate(Math.floor(s.x + s.w / 2), Math.floor(s.y + s.h / 2));
    ctx.scale(s.vx >= 0 ? 1 : -1, 1);
    if (s.vy) ctx.rotate(Math.atan2(s.vy, Math.abs(s.vx)));
    Fighters.drawWorldArrow(ctx, s.theme, s.burnDamage ? "rgba(255, 110, 30, 0.7)" : bowGlow(s.charge || 0));
    ctx.restore();
    return;
  }
  if (s.venom) {
    const cx = Math.floor(s.x + s.w / 2);
    const cy = Math.floor(s.y + s.h / 2);
    const dir = s.vx >= 0 ? 1 : -1;
    ctx.fillStyle = "rgba(132, 204, 22, 0.45)";
    ctx.fillRect(cx - dir * 14 - 5, cy - 5, 10, 10);
    ctx.fillRect(cx - dir * 26 - 3, cy - 3, 6, 6);
    ctx.fillStyle = "#1a2e05";
    ctx.fillRect(cx - 10, cy - 6, 20, 12);
    ctx.fillRect(cx - 6, cy - 10, 12, 20);
    ctx.fillStyle = "#84cc16";
    ctx.fillRect(cx - 8, cy - 4, 16, 8);
    ctx.fillRect(cx - 4, cy - 8, 8, 16);
    ctx.fillStyle = "#ecfccb";
    ctx.fillRect(cx - 4, cy - 4, 4, 4);
    return;
  }
  if (s.trapSeedSpot) {
    const x = Math.floor(s.x);
    const y = Math.floor(s.y);
    const w = Math.max(6, Math.ceil(s.w || TRAP_SEED_SPOT_W));
    const h = Math.max(4, Math.ceil(s.h || TRAP_SEED_SPOT_H));
    const pulse = 0.7 + 0.3 * Math.sin(performance.now() * 0.014);
    const ring = 2 + Math.round((1 - pulse) * 3);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // High-contrast warning halo so trap location is obvious on any stage.
    ctx.fillStyle = `rgba(255, 72, 72, ${0.35 * pulse})`;
    ctx.fillRect(x - ring, y - ring, w + ring * 2, h + ring * 2);
    ctx.strokeStyle = "#ffea4d";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "#27b84f";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d7ff7f";
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
    // Center warning marker.
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    ctx.fillStyle = "#1b2b1d";
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
    ctx.restore();
    return;
  }
  if (s.fireBurst) {
    const x = Math.floor(s.x);
    const y = Math.floor(s.y);
    const w = Math.max(4, Math.ceil(s.w));
    const h = Math.max(4, Math.ceil(s.h));
    const spawnedAt = s.spawnedAt || Date.now();
    if (fireBurstAnim?.frames?.length) {
      const fi = Math.floor((Date.now() - spawnedAt) / FIRE_BURST_FRAME_MS) % fireBurstAnim.frames.length;
      const fr = fireBurstAnim.frames[fi];
      const dw = Math.max(8, Math.round(w * 2.2));
      const dh = Math.max(10, Math.round(h * 3.8));
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh) / 2;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(fr.canvas, fr.cx, fr.cy, fr.cw, fr.ch, Math.floor(dx), Math.floor(dy), dw, dh);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255, 220, 80, 0.9)";
    ctx.fillRect(x - 2, y - 1, w + 4, h + 2);
    ctx.fillStyle = "rgba(255, 90, 30, 0.95)";
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }
  const tier = chargeTierFromDamage(s.damage);
  const t = clamp((s.damage - ORB_DAMAGE_MIN) / ORB_DAMAGE_RANGE, 0, 1);
  const x = Math.floor(s.x);
  const y = Math.floor(s.y);
  const w = Math.max(2, Math.ceil(s.w));
  const h = Math.max(2, Math.ceil(s.h));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  const mid = Math.max(1, Math.floor(h / 2));
  ctx.fillStyle = tier.core;
  ctx.fillRect(x, y, w, mid);
  ctx.fillStyle = tier.tip;
  ctx.fillRect(x, y + mid, w, h - mid);
  ctx.fillStyle = tier.rim;
  for (let i = 0; i < w; i += 2) {
    ctx.fillRect(x + i, y + h - 2, 1, 2);
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 1, y + 1, 2 + Math.floor(t * 3), 2);
  const trail = 3 + Math.floor(t * 5);
  const back = s.vx >= 0 ? -1 : 1;
  for (let k = 1; k <= trail; k += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.35 - k * 0.08})`;
    ctx.fillRect((back < 0 ? x - 2 : x + w) + back * k * 2, y + Math.floor(h / 3), 2, 2);
  }
  if (s.freezeTriangleUntil && Date.now() < s.freezeTriangleUntil) {
    const dir = s.vx >= 0 ? 1 : -1;
    const tipX = x + (dir > 0 ? w + 18 : -18);
    const midY = y + Math.floor(h / 2);
    const baseX = x + (dir > 0 ? w + 6 : -6);
    const halfH = Math.max(6, Math.floor(h * 1.05));
    ctx.beginPath();
    ctx.moveTo(tipX, midY);
    ctx.lineTo(baseX, midY - halfH);
    ctx.lineTo(baseX, midY + halfH);
    ctx.closePath();
    ctx.fillStyle = "#3eb5ff";
    ctx.fill();
    ctx.strokeStyle = "#bde9ff";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/** Physics always runs at 60 steps per second, whatever the screen's refresh rate. */
const PHYSICS_STEP_MS = 1000 / 60;
let lastFrameAt = 0;
let physicsBacklog = 0;

function advanceLocalGame(frameAt) {
  const elapsed = lastFrameAt ? Math.min(100, Math.max(0, frameAt - lastFrameAt)) : PHYSICS_STEP_MS;
  lastFrameAt = frameAt;
  physicsBacklog += elapsed;
  // A little slack keeps a 60 Hz screen at exactly one step per frame.
  while (physicsBacklog >= PHYSICS_STEP_MS - 2) {
    updateLocalGame();
    physicsBacklog -= PHYSICS_STEP_MS;
  }
}

function render(frameAt = performance.now()) {
  applyTouchInput();
  refreshTouchOverlayVisibility();
  advanceLocalGame(frameAt);
  beginPixelGameFrame();
  drawArenaBackground();
  drawPlatforms();
  drawPixelGroundStrip();
  drawSnakes();
  localState.projectiles.forEach(drawProjectile);
  localState.players.forEach(drawFireBreath);
  localState.players.forEach((p, i) => {
    const beaten = localState.crownCeremony && localState.crownCeremony.winnerIdx !== i;
    ctx.globalAlpha = beaten ? 0.4 : 1;
    const throwState = localState.suplex;
    if (throwState && throwState.idx !== i) {
      const cx = p.x + PLAYER_BODY_W / 2;
      const cy = p.y + PLAYER_BODY_H - fighterDrawH(selectedCharacterForRender(i, p)) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(AddonCatalog.suplexAngle(throwState, Date.now()));
      ctx.translate(-cx, -cy);
      drawPlayer(p);
      ctx.restore();
    } else {
      drawPlayer(p);
    }
    ctx.globalAlpha = 1;
  });
  localState.players.forEach(drawCoils);
  localState.players.forEach(drawStunStars);
  if (overlayEl.classList.contains("hidden")) {
    localState.players.forEach((p, i) => drawChargeOrb(p, i));
  }
  endPixelGameFrame();
  drawHudOnView();
  requestAnimationFrame(render);
}

function applyTouchPadActions(playerIdx, pad, binding) {
  if (pad.jump && !pad.prevJump) tryJump(playerIdx, binding.jump);
  if (pad.attack && !pad.prevAttack) pressAttack(playerIdx);
  if (!pad.attack && pad.prevAttack) releaseAttack(playerIdx);
  if (pad.orb && !pad.prevOrb && !visualState[playerIdx].charging) {
    if (Date.now() >= roundLockUntil && !actionsBlocked(playerIdx)) {
      const p = localState.players[playerIdx];
      const ammo = p.orbAmmo != null ? p.orbAmmo : playerAmmoMax(p);
      if (ammo > 0 && !orbOnCooldown(p)) {
        p.chargeStartAt = Date.now();
        visualState[playerIdx].charging = true;
      }
    }
  }
  if (!pad.orb && pad.prevOrb) {
    const wasCharging = visualState[playerIdx].charging;
    const heldMs = Date.now() - localState.players[playerIdx].chargeStartAt;
    visualState[playerIdx].charging = false;
    if (wasCharging && heldMs >= CHARGE_THRESHOLD_MS) fireProjectile(playerIdx);
  }
  if (pad.fire && !pad.prevFire) startFireBreathLocal(playerIdx);
  if (!pad.fire && pad.prevFire) stopFireBreathLocal(playerIdx, true);
  if (pad.pound && !pad.prevPound) triggerGroundPoundLocal(playerIdx);
  if (pad.warp && !pad.prevWarp) triggerTeleportLocal(playerIdx);
  if (pad.suplex && !pad.prevSuplex) triggerSuplexLocal(playerIdx);
}

function applyTouchInput() {
  if (!touchState.enabled || remapState.active || localState.buffPickActive || !overlayEl.classList.contains("hidden")) {
    snapshotTouchPad(touchPads[0]);
    snapshotTouchPad(touchPads[1]);
    return;
  }

  if (mode !== "online") {
    applyTouchPadActions(0, touchPads[0], keyBindings.p0);
    if (mode === "multi") applyTouchPadActions(1, touchPads[1], keyBindings.p1);
  } else if (socket && roomId) {
    const controls = onlineControlsFromInput();
    if (
      touchState.left !== touchState.prevLeft ||
      touchState.right !== touchState.prevRight ||
      touchState.jump !== touchState.prevJump
    ) {
      socket.emit("match:input", onlineInputPayload(null, controls));
    }
    if (touchState.attack && !touchState.prevAttack && !onlineIntermissionActive() && !actionsBlocked(playerIndex)) {
      pressOnlineAttack(controls);
    }
    if (!touchState.attack && touchState.prevAttack) releaseOnlineAttack(controls);
    if (touchState.orb && !touchState.prevOrb) pressOnlineOrb(controls);
    if (!touchState.orb && touchState.prevOrb) releaseOnlineOrb(controls);
    if (!onlineIntermissionActive() && !actionsBlocked(playerIndex)) {
      const me = localState.players[playerIndex];
      if (touchState.pound && !touchState.prevPound && me?.groundPoundUsesLeft > 0) {
        triggerScreenShake();
        socket.emit("match:input", onlineInputPayload("groundPound", controls));
      }
      if (touchState.suplex && !touchState.prevSuplex) pressOnlineSuplex(controls);
      if (touchState.warp && !touchState.prevWarp && me?.teleportUsesLeft > 0) {
        socket.emit("match:input", onlineInputPayload("teleport", controls));
      }
    }
    if (touchState.fire && !touchState.prevFire && !onlineIntermissionActive() && !actionsBlocked(playerIndex)) {
      socket.emit("match:input", onlineInputPayload("fireStart", controls));
    }
    if (!touchState.fire && touchState.prevFire) {
      socket.emit("match:input", onlineInputPayload("fireEnd", controls));
    }
  }

  snapshotTouchPad(touchPads[0]);
  snapshotTouchPad(touchPads[1]);
}

/** Horizontal stepped sky (no smooth gradients) for pixel look. */
function fillPixelSkyBands(y0, y1, palette) {
  const bands = palette.length;
  const span = y1 - y0;
  for (let y = y0; y < y1; y += 1) {
    const t = (y - y0) / span;
    const i = Math.min(bands - 1, Math.floor(t * bands));
    ctx.fillStyle = palette[i];
    ctx.fillRect(0, y, VIEW_W, 1);
  }
}

function drawPixelFarSilhouettes(farColor, nearColor) {
  for (let i = 0; i < 9; i += 1) {
    const x = i * 130 - 20;
    const hh = 72 + ((i * 41) % 62);
    ctx.fillStyle = i % 2 === 0 ? farColor : nearColor;
    ctx.fillRect(Math.floor(x), FLOOR_Y - hh, 90, hh);
    ctx.strokeStyle = "#0a0a12";
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.floor(x) + 1, FLOOR_Y - hh + 1, 88, hh - 2);
  }
}

function drawArenaBackground() {
  ctx.imageSmoothingEnabled = false;
  const level = currentLevel();
  const theme = level.bg;
  const w = VIEW_W;
  const drawCoverBg = (img, tint = "rgba(8, 12, 20, 0.2)") => {
    if (!img.complete || !img.naturalWidth) return false;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(w / iw, FLOOR_Y / ih);
    const dw = Math.ceil(iw * scale);
    const dh = Math.ceil(ih * scale);
    const dx = Math.floor((w - dw) / 2);
    const dy = Math.floor((FLOOR_Y - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, FLOOR_Y);
    return true;
  };

  if (theme === "castle" && drawCoverBg(castlePlatformBgImage, "rgba(8, 12, 20, 0.22)")) {
    // Rendered from imported image.
  } else if (theme === "waterfall" && drawCoverBg(waterfallBgImage, "rgba(6, 16, 22, 0.16)")) {
    // Rendered from imported image.
  } else if (theme === "forest" && drawCoverBg(forestBgImage, "rgba(8, 20, 16, 0.22)")) {
    // Rendered from imported image.
  } else if (theme === "castleWide" && drawCoverBg(castleWideBgImage, "rgba(10, 14, 20, 0.2)")) {
    // Rendered from imported image.
  } else if (theme === "sunny") {
    fillPixelSkyBands(0, FLOOR_Y, ["#5ab8f0", "#7ecfff", "#b8ecff", "#ffe6a8", "#ffc860"]);
    const sunX = Math.floor(w * 0.76);
    const sunY = 88;
    for (let dy = -28; dy <= 28; dy += 1) {
      for (let dx = -28; dx <= 28; dx += 1) {
        if (dx * dx + dy * dy <= 28 * 28) {
          ctx.fillStyle = dx * dx + dy * dy < 18 * 18 ? "#fff8dc" : "#ffe8a0";
          ctx.fillRect(sunX + dx, sunY + dy, 1, 1);
        }
      }
    }
    for (let i = 0; i < 5; i += 1) {
      const cx = Math.floor(((i * 247 + 30) % (w + 80)) - 30);
      const cy = 48 + (i * 23) % 40;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 28, cy - 8, 56, 16);
      ctx.fillRect(cx + 6, cy - 6, 48, 14);
      ctx.fillRect(cx - 40, cy - 4, 40, 12);
    }
    drawPixelFarSilhouettes("#5a8068", "#4a7058");
  } else if (theme === "dusk") {
    fillPixelSkyBands(0, FLOOR_Y, ["#4a3d6e", "#6b3d5a", "#a85a4a", "#3a3048"]);
    drawPixelFarSilhouettes("#3a3058", "#2a2040");
  } else if (theme === "storm") {
    fillPixelSkyBands(0, FLOOR_Y, ["#3d4f60", "#2f3c4a", "#1e2834", "#141c24"]);
    ctx.strokeStyle = "#8aa0b8";
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const x0 = (i * 97) % w;
      const y0 = 40 + (i * 17) % 120;
      const x1 = (i * 97 + 40) % w;
      const y1 = 90 + (i * 13) % 100;
      for (let t = 0; t <= 24; t += 1) {
        const px = Math.floor(x0 + ((x1 - x0) * t) / 24);
        const py = Math.floor(y0 + ((y1 - y0) * t) / 24);
        ctx.fillStyle = "#a8c0d8";
        ctx.fillRect(px, py, 2, 2);
      }
    }
    drawPixelFarSilhouettes("#3a4858", "#2a3848");
  } else if (theme === "aurora") {
    fillPixelSkyBands(0, FLOOR_Y, ["#0f2035", "#1a4d4a", "#2a6a62", "#2a3060", "#121828"]);
    ctx.fillStyle = "#4ad0a8";
    for (let j = 0; j < 3; j += 1) {
      for (let x = 0; x < w; x += 6) {
        const wave = Math.floor(18 + 10 * Math.sin(x * 0.02 + j * 1.7) + j * 22);
        ctx.fillRect(x, 90 + wave, 4, 4);
      }
    }
    drawPixelFarSilhouettes("#3a4a70", "#2a3858");
  } else {
    fillPixelSkyBands(0, FLOOR_Y, ["#1d2a4f", "#182440", "#15203b", "#121a30", "#101827"]);
    drawPixelFarSilhouettes("#3a4880", "#2a3868");
  }

  ctx.fillStyle = "rgba(90, 110, 160, 0.35)";
  ctx.fillRect(0, FLOOR_Y - 28, w, 32);
}

function drawPixelGroundStrip() {
  const g = currentLevel().ground;
  const y0 = FLOOR_Y;
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, y0, VIEW_W, VIEW_H - y0);
  for (let x = 0; x < VIEW_W; x += 16) {
    const alt = (x / 16) % 2 === 0;
    ctx.fillStyle = alt ? g : shadeHex(g, 0.88);
    ctx.fillRect(x, y0, 16, VIEW_H - y0);
  }
  ctx.fillStyle = "#1a1a22";
  for (let x = 0; x < VIEW_W; x += 8) {
    ctx.fillRect(x, y0, 8, 4);
  }
}

function shadeHex(hex, mul) {
  const h = hex.replace("#", "");
  const r = Math.min(255, Math.floor(parseInt(h.slice(0, 2), 16) * mul));
  const g = Math.min(255, Math.floor(parseInt(h.slice(2, 4), 16) * mul));
  const b = Math.min(255, Math.floor(parseInt(h.slice(4, 6), 16) * mul));
  return `rgb(${r},${g},${b})`;
}

function drawPlatforms() {
  ctx.imageSmoothingEnabled = false;
  currentPlatforms().forEach((plat) => {
    const x = Math.floor(plat.x);
    const y = Math.floor(plat.y);
    const w = Math.ceil(plat.w);
    const h = Math.ceil(plat.h);
    for (let bx = x; bx < x + w; bx += 8) {
      for (let by = y; by < y + h; by += 6) {
        const stripe = ((bx >> 3) + (by >> 2)) % 2 === 0;
        ctx.fillStyle = stripe ? "#4a6ab8" : "#3a5590";
        ctx.fillRect(bx, by, Math.min(8, x + w - bx), Math.min(6, y + h - by));
      }
    }
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = "#6a8ad0";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, y + 3, w - 8, h - 6);
  });
}

function onSnakeLevel() {
  return localState.levelIndex === AddonCatalog.SNAKE_LEVEL_INDEX;
}

let idleSnakes = null;

function drawSnakes() {
  if (!onSnakeLevel()) return;
  idleSnakes = idleSnakes || AddonCatalog.createSnakes();
  const snakes = localState.snakes || idleSnakes;
  const top = AddonCatalog.SNAKE_BRANCH_Y;
  const t = performance.now() / 1000;
  const nervous = snakes.elapsedMs > AddonCatalog.SNAKE_DELAY_MS - 5000;
  ctx.fillStyle = "#2a1a0e";
  ctx.fillRect(0, top - 8, VIEW_W, 12);
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(0, top - 6, VIEW_W, 8);
  for (let x = 20; x < VIEW_W; x += 64) {
    ctx.fillStyle = (x / 64) % 2 < 1 ? "#2f6b2a" : "#3f8a34";
    ctx.fillRect(x, top - 14, 28, 10);
    ctx.fillRect(x + 8, top - 18, 12, 4);
  }
  snakes.list.forEach((s, i) => {
    if (s.killedAt != null && !localState.crownCeremony) {
      const k = (snakes.elapsedMs - s.killedAt) / AddonCatalog.SNAKE_KILL_FX_MS;
      if (k >= 1) return;
      ctx.fillStyle = k < 0.4 ? "#ecfccb" : "#84cc16";
      for (let n = 0; n < 8; n += 1) {
        const ang = (n / 8) * Math.PI * 2;
        const size = 8 * (1 - k) + 2;
        ctx.fillRect(s.x + Math.cos(ang) * (8 + k * 34) - size / 2, s.killY + Math.sin(ang) * (8 + k * 34) - size / 2, size, size);
      }
      return;
    }
    if (s.state === "gone" || (localState.crownCeremony && s.state !== "hang")) return;
    const crawl = s.state === "crawl";
    const speed = nervous ? 14 : 3;
    const parts = [];
    for (let k = 0; k < 9; k += 1) {
      const wave = Math.sin(t * (crawl ? 9 : speed) + i * 1.7 - k * 0.8);
      const size = k < 2 ? 6 : 10;
      if (crawl) parts.push([s.x + s.dir * (k * 6 - 26), s.y - 6 - Math.max(0, wave) * 5 - (k > 6 ? (k - 6) * 4 : 0), size]);
      else parts.push([s.x + wave * (k / 8) * 8, s.y - 56 + k * 6, size]);
    }
    const block = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    };
    const hurt = (s.hurtUntil || 0) > snakes.elapsedMs;
    parts.forEach(([x, y, n]) => block(x, y, n + 4, n + 4, "#10200c"));
    parts.forEach(([x, y, n], k) => block(x, y, n, n, hurt ? "#f8fafc" : k % 2 ? "#84cc16" : "#4d9a1c"));
    const [hx, hy] = parts[8];
    const flick = Math.floor(t * 3 + i) % 3 === 0;
    if (crawl) {
      if (flick) block(hx + s.dir * 12, hy + 2, 8, 2, "#ef4444");
      block(hx + s.dir * 2, hy, 18, 14, "#10200c");
      block(hx + s.dir * 2, hy, 14, 10, "#a3e635");
      block(hx + s.dir * 4, hy - 2, 4, 4, "#dc2626");
    } else {
      if (flick) block(hx, hy + 12, 2, 8, "#ef4444");
      block(hx, hy + 2, 18, 16, "#10200c");
      block(hx, hy + 2, 14, 12, "#a3e635");
      block(hx - 4, hy + 2, 4, 4, "#dc2626");
      block(hx + 4, hy + 2, 4, 4, "#dc2626");
    }
  });
}

function fireBreathRectForPlayer(p) {
  const baseY = p.y !== undefined && p.y !== null ? p.y : FLOOR_Y - PLAYER_BODY_H;
  const fac = p.facing || 1;
  const heldMs = Math.max(0, Date.now() - (p.fireStartAt || Date.now()));
  const rawScale = 1 + Math.floor(heldMs / FIRE_BREATH_TICK_MS) * FIRE_BREATH_GROWTH_PER_TICK;
  const scale = Math.min(rawScale, FIRE_BREATH_MAX_SCALE);
  const range = FIRE_BREATH_RANGE * scale;
  const height = FIRE_BREATH_H * scale;
  const x = fac > 0 ? p.x + PLAYER_BODY_W : p.x - range;
  return {
    x,
    y: baseY + Math.floor(PLAYER_BODY_H * 0.42) - height / 2,
    w: range,
    h: height,
  };
}

/** Fighters can't act while caught in enemy fire, during a suplex, or while stunned. */
function actionsBlocked(idx) {
  return !!localState.suplex || AddonCatalog.isStunned(localState.players[idx], Date.now()) || playerInEnemyFire(idx);
}

/** Dizzy stars circling the head of a stunned fighter. */
function drawCoils(p) {
  if (!AddonCatalog.isCoiled(p, Date.now())) return;
  const cx = p.x + PLAYER_BODY_W / 2;
  const feet = getPlayerBaseY(p) + PLAYER_BODY_H;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(cx, feet - 12 - i * 15, 30 - i * 2, 7, i % 2 ? 0.15 : -0.15, 0, Math.PI);
    ctx.strokeStyle = "#10200c";
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = i % 2 ? "#84cc16" : "#4d9a1c";
    ctx.lineWidth = 8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawStunStars(p, idx) {
  const now = Date.now();
  if (!AddonCatalog.isStunned(p, now)) return;
  const cx = p.x + PLAYER_BODY_W / 2;
  const cy = getPlayerBaseY(p) + PLAYER_BODY_H - fighterDrawH(selectedCharacterForRender(idx, p)) + 4;
  ctx.save();
  ctx.fillStyle = "#fde047";
  ctx.strokeStyle = "#3b2a05";
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = now / 160 + (i * Math.PI * 2) / 3;
    const x = cx + Math.cos(a) * 26;
    const y = cy + Math.sin(a) * 6;
    ctx.beginPath();
    for (let k = 0; k < 10; k += 1) {
      const r = k % 2 ? 4.5 : 10;
      const t = -Math.PI / 2 + (k * Math.PI) / 5;
      ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

function playerInEnemyFire(idx) {
  const p = localState.players[idx];
  const enemy = localState.players[1 - idx];
  if (!p || !enemy?.fireBreathing) return false;
  return rectsOverlap(fireBreathRectForPlayer(enemy), bodyRect(p)) && !platformBlocksHit(enemy, p);
}

/** Hides the part of the flame that would spill past a platform. */
function clipFireBreathAtPlatforms(r) {
  const cy = r.y + r.h / 2;
  const reach = r.h * 1.5;
  for (const plat of currentPlatforms()) {
    if (plat.x >= r.x + r.w + 20 || plat.x + plat.w <= r.x - 20) continue;
    if (plat.y >= cy + reach || plat.y + plat.h <= cy - reach) continue;
    const mid = plat.y + plat.h / 2;
    if (cy > plat.y && cy < plat.y + plat.h) continue;
    ctx.beginPath();
    ctx.rect(-VIEW_W, -VIEW_H, VIEW_W * 3, VIEW_H * 3);
    if (mid < cy) ctx.rect(plat.x, -VIEW_H, plat.w, VIEW_H + mid);
    else ctx.rect(plat.x, mid, plat.w, VIEW_H * 2 - mid);
    ctx.clip("evenodd");
  }
}

function drawFireBreath(p) {
  if (!p.fireBreathing) return;
  const r = fireBreathRectForPlayer(p);
  const held = Math.max(0, Date.now() - (p.fireStartAt || Date.now()));
  const img = p.facing >= 0 ? fireBreathRightImage : fireBreathLeftImage;
  const pulse = 1 + 0.06 * Math.sin(performance.now() * 0.035);
  ctx.save();
  clipFireBreathAtPlatforms(r);
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = "lighter";
  if (fireBurstAnim?.frames?.length) {
    const fi = Math.floor(held / FIRE_BURST_FRAME_MS) % fireBurstAnim.frames.length;
    const fr = fireBurstAnim.frames[fi];
    const flameW = Math.max(14, Math.round(r.w * 0.88));
    const flameH = Math.max(18, Math.round(r.h * 2.1 * pulse));
    const jitter = Math.sin(held * 0.026) * 2;
    const x = p.facing >= 0 ? r.x - 3 : r.x + r.w - flameW + 3;
    const y = r.y + r.h / 2 - flameH / 2 + jitter;
    const cx = x + flameW / 2;
    const cy = y + flameH / 2;
    const baseRot = p.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const wobble = Math.sin(held * 0.012) * 0.08;
    ctx.translate(Math.floor(cx), Math.floor(cy));
    ctx.rotate(baseRot + wobble);
    ctx.drawImage(fr.canvas, fr.cx, fr.cy, fr.cw, fr.ch, Math.floor(-flameW / 2), Math.floor(-flameH / 2), flameW, flameH);
  } else if (img.complete && img.naturalWidth) {
    const frameW = Math.floor(img.naturalWidth / FIRE_BREATH_FRAME_COUNT);
    const frame = Math.floor(held / FIRE_BREATH_FRAME_MS) % FIRE_BREATH_FRAME_COUNT;
    const h = Math.round(r.h * 2.4 * pulse);
    const w = Math.round(r.w * 1.22);
    const jitter = Math.sin(held * 0.026) * 2;
    const x = p.facing >= 0 ? r.x - 3 : r.x + r.w - w + 3;
    const y = r.y + r.h / 2 - h / 2 + jitter;
    ctx.drawImage(img, frame * frameW, 0, frameW, img.naturalHeight, Math.floor(x), Math.floor(y), w, h);
  } else {
    ctx.fillStyle = "rgba(255, 86, 22, 0.78)";
    ctx.fillRect(Math.floor(r.x), Math.floor(r.y), Math.ceil(r.w), Math.ceil(r.h));
  }
  ctx.restore();
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function bodyRect(p) {
  return { x: p.x, y: getPlayerBaseY(p), w: PLAYER_BODY_W, h: PLAYER_BODY_H };
}

function platformBlocksHit(a, b) {
  return AddonCatalog.platformBetween(currentPlatforms(), bodyRect(a), bodyRect(b));
}

function getPlayerBaseY(p) {
  return p.y !== undefined && p.y !== null ? p.y : FLOOR_Y - PLAYER_BODY_H;
}

/** Applies a weapon hit (melee swing or arrow) along with the attacker's weapon buffs. */
function applyWeaponHit(ai, weaponStats, tNow, knockDir) {
  const at = localState.players[ai];
  const dIdx = 1 - ai;
  const def = localState.players[dIdx];
  weaponStats = { ...weaponStats, damage: AddonCatalog.weaponDamage(weaponStats, weaponStatsForId(selectedWeaponForPlayer(dIdx, def))) };
  const mult = at.damageMult != null ? at.damageMult : 1;
  const hp = playerMaxHp(at);
  const secondWindActive = !!at.secondWind && hp > 0 && (at.health ?? hp) / hp <= SECOND_WIND_HP_THRESHOLD;
  const secondWindTier = at.secondWindTier || 1;
  const secondWindMult = secondWindActive
    ? 1 + SECOND_WIND_DAMAGE_BONUS + Math.max(0, secondWindTier - 1) * SECOND_WIND_STACK_BONUS
    : 1;
  let dmg = Math.round(weaponStats.damage * mult * secondWindMult);
  if (ai === 0 && cheatBlueMeleeBurstHits > 0) {
    dmg = CHEAT_BLUE_MELEE_BURST_DAMAGE;
    cheatBlueMeleeBurstHits -= 1;
  }
  if (at.echoSlash) {
    const echoTier = at.echoSlashTier || 1;
    const echoFrac = ECHO_SLASH_BONUS_FRAC + Math.max(0, echoTier - 1) * ECHO_SLASH_STACK_BONUS_FRAC;
    dmg += Math.max(1, Math.round(weaponStats.damage * mult * echoFrac));
  }
  def.health = clamp(def.health - dmg, 0, playerMaxHp(def));
  if (at.vampSlash && at.health > 0) {
    const vampTier = at.vampSlashTier || 1;
    const healFrac = VAMP_SLASH_HEAL_FRAC + Math.max(0, vampTier - 1) * VAMP_SLASH_STACK_BONUS;
    at.health = clamp((at.health || 0) + Math.max(1, Math.round(dmg * healFrac)), 0, playerMaxHp(at));
  }
  if (at.poisonSword) {
    const tier = at.poisonSwordTier != null ? at.poisonSwordTier : 1;
    AddonCatalog.applyPoison(def, tNow, POISON_DURATION_MS, POISON_TICK_MS, POISON_TICK_DAMAGE + Math.max(0, tier - 1));
  }
  const usesLeft = at.trapSeed && Number.isFinite(at.trapSeedUsesLeft) ? at.trapSeedUsesLeft : 0;
  if (usesLeft > 0) {
    at.trapSeedUsesLeft = usesLeft - 1;
    const tier = at.trapSeedTier || 1;
    const durMs = TRAP_SEED_SPOT_DURATION_MS + Math.max(0, tier - 1) * 1500;
    const ground = AddonCatalog.groundBelow(def.x, getPlayerBaseY(def) + PLAYER_BODY_H, currentPlatforms(), PLAYER_BODY_W, FLOOR_Y);
    const spotY = Math.floor(ground - TRAP_SEED_SPOT_H);
    localState.projectiles.push({
      trapSeedSpot: true,
      spawnedAt: tNow,
      armedAt: tNow + AddonCatalog.TRAP_ARM_MS,
      expiresAt: tNow + durMs,
      x: Math.floor(def.x + (PLAYER_BODY_W - TRAP_SEED_SPOT_W) / 2),
      y: spotY,
      w: TRAP_SEED_SPOT_W,
      h: TRAP_SEED_SPOT_H,
      vx: 0,
      vy: 0,
      target: dIdx,
      damage: 0,
    });
  }
  // Distance still to travel, so a hit pushes as far as it does online.
  const push = AddonCatalog.applySnakeHit(at, def, weaponStats, knockDir, tNow);
  // Rooted fighters can't slide, so a pull moves them at once.
  if (push * knockDir < 0) {
    def.x = clampPlayerX(def.x + push);
    def.knockLeft = 0;
    at.knockLeft = 0;
  } else {
    def.knockLeft = (def.knockLeft || 0) + push;
    // A Cobra Strike lunge ends when it lands.
    if (weaponStats.id === "snake" && (at.knockLeft || 0) * knockDir > 0) at.knockLeft = 0;
  }
}

/** Once per local tick: melee hits only if blade AABB overlaps defender body. */
function processMeleeSwordHits() {
  const tNow = Date.now();
  for (let ai = 0; ai < 2; ai += 1) {
    const vA = visualState[ai];
    if (tNow >= vA.attackUntil || tNow < vA.attackStartAt) continue;
    const at = localState.players[ai];
    const def = localState.players[1 - ai];
    const swingT = (tNow - vA.attackStartAt) / Math.max(1, vA.swingDurationMs || SWING_DURATION_MS);
    if (swingT < 0.12 || swingT > 0.62) continue;
    const stats = staffSwingStats(weaponStatsForId(selectedWeaponForPlayer(ai, at)));
    // One swing can keep overlapping a snake, but it only counts as one hit.
    AddonCatalog.killSnakesIn(
      localState.snakes,
      AddonCatalog.meleeSnakeArea(at, stats, PLAYER_BODY_W, PLAYER_BODY_H),
      currentPlatforms(),
      bodyRect(at),
      `melee:${ai}:${vA.meleeSnakeSeq || 0}`
    );
    if (vA.meleeDealt) continue;
    if (AddonCatalog.meleeConnects(at, def, stats, PLAYER_BODY_H) && !platformBlocksHit(at, def)) {
      vA.meleeDealt = true;
      applyWeaponHit(ai, stats, tNow, at.facing || 1);
    }
  }
}

function fireArrow(idx, heldMs = 0) {
  const p = localState.players[idx];
  const shooter = { x: p.x, y: getPlayerBaseY(p), facing: p.facing, character: selectedCharacterForRender(idx, p), buffStacks: p.buffStacks };
  for (const arrow of AddonCatalog.createVolley(shooter, idx, PLAYER_BODY_W, heldMs)) {
    localState.projectiles.push({ ...arrow, target: 1 - idx });
  }
}

function hasBow(idx) {
  // The server reports "sword" until our first input arrives, so trust the local pick.
  if (mode === "online" && idx === playerIndex) return selectedOnlineLoadout.weapon === "bow";
  return selectedWeaponForPlayer(idx, localState.players[idx]) === "bow";
}

function canChargeBow(idx) {
  return Date.now() >= (visualState[idx].nextMeleeAt || 0) && !actionsBlocked(idx);
}

/** Bow users draw on press and shoot on release; other weapons swing on press. */
function pressAttack(idx) {
  if (!hasBow(idx)) {
    doMelee(idx);
    return;
  }
  if (Date.now() < roundLockUntil || localState.buffPickActive || !canChargeBow(idx)) return;
  visualState[idx].bowChargeStart = Date.now();
}

function releaseAttack(idx) {
  const v = visualState[idx];
  if (!v.bowChargeStart) return;
  const heldMs = Date.now() - v.bowChargeStart;
  v.bowChargeStart = 0;
  doMelee(idx, heldMs);
}

function pressOnlineAttack(controls) {
  if (!hasBow(playerIndex)) {
    if (triggerSwing(playerIndex)) socket.emit("match:input", onlineInputPayload("melee", controls));
    return;
  }
  if (!canChargeBow(playerIndex)) return;
  visualState[playerIndex].bowChargeStart = Date.now();
  socket.emit("match:input", onlineInputPayload("bowChargeStart", controls));
}

function releaseOnlineAttack(controls) {
  const v = visualState[playerIndex];
  if (!v?.bowChargeStart) return;
  v.bowChargeStart = 0;
  if (onlineIntermissionActive()) return;
  triggerSwing(playerIndex);
  socket.emit("match:input", onlineInputPayload("melee", controls));
}

function pressOnlineOrb(controls) {
  const me = localState.players[playerIndex];
  if (!me || onlineIntermissionActive() || actionsBlocked(playerIndex)) return;
  if (playerOrbAmmoDisplay(me) <= 0 || orbOnCooldown(me)) return;
  visualState[playerIndex].charging = true;
  visualState[playerIndex].chargeKeyDownAt = Date.now();
  socket.emit("match:input", onlineInputPayload("chargeStart", controls));
}

function releaseOnlineOrb(controls) {
  if (onlineIntermissionActive()) return;
  visualState[playerIndex].charging = false;
  socket.emit("match:input", onlineInputPayload("chargeRelease", controls));
}

/** Arrows fly until they hit the opponent, a platform, or the edge of the map. */
function updateArrow(shot) {
  const target = localState.players[shot.target];
  const contact = AddonCatalog.stepArrow(shot, bodyRect(target), currentPlatforms());
  if (contact !== "platform" && AddonCatalog.shootSnake(localState.snakes, shot, bodyRect(target))) {
    shot.dead = true;
  } else if (contact === "target") {
    applyWeaponHit(shot.shooterIdx, { ...weaponStatsForId("bow"), damage: shot.damage }, Date.now(), shot.vx >= 0 ? 1 : -1);
    if (shot.burnDamage) {
      const now = Date.now();
      if ((target.burnUntil || 0) > now) target.burnUntil = Math.max(target.burnUntil, now + BURN_DURATION_MS);
      else applyBurnToPlayer(target, now);
      target.burnTickDamage = shot.burnDamage;
    }
    shot.dead = true;
  } else if (contact === "platform" || shot.x + shot.w < 0 || shot.x > VIEW_W) {
    shot.dead = true;
  }
}

function processFireBreathDamage() {
  const now = Date.now();
  for (let ai = 0; ai < 2; ai += 1) {
    const at = localState.players[ai];
    if (!at?.fireBreathing) continue;
    const def = localState.players[1 - ai];
    if (!def) continue;
    if (!at.fireNextDamageAt || at.fireNextDamageAt < now - FIRE_BREATH_TICK_MS * 4) {
      at.fireNextDamageAt = now;
    }
    const flame = fireBreathRectForPlayer(at);
    AddonCatalog.killSnakesIn(localState.snakes, flame, currentPlatforms(), bodyRect(at), `fire:${ai}:${at.fireSnakeSeq || 0}`);
    const burning = rectsOverlap(flame, bodyRect(def)) && !platformBlocksHit(at, def);
    while (at.fireNextDamageAt <= now) {
      if (burning) {
        const heldMs = Math.max(0, at.fireNextDamageAt - (at.fireStartAt || at.fireNextDamageAt));
        const tierBonus = ((at.fireBreathTier || 1) - 1) * 2;
        const dmg = FIRE_BREATH_BASE_DAMAGE + Math.floor(heldMs / 1000) + tierBonus;
        def.health = clamp(def.health - dmg, 0, playerMaxHp(def));
      }
      at.fireNextDamageAt += FIRE_BREATH_TICK_MS;
    }
  }
}

function processPoisonDamage() {
  const now = Date.now();
  for (const p of localState.players) {
    if (!p) continue;
    for (let i = AddonCatalog.takeDueTicks(p, "poison", now, POISON_TICK_MS); i > 0; i -= 1) {
      const tickDmg = p.poisonTickDamage != null ? p.poisonTickDamage : POISON_TICK_DAMAGE;
      p.health = clamp(p.health - tickDmg, 0, playerMaxHp(p));
    }
  }
}

function applyBurnToPlayer(p, now = Date.now()) {
  if (!p) return;
  p.burnTickDamage = BURN_TICK_DAMAGE;
  p.burnUntil = Math.max(p.burnUntil || 0, now + BURN_DURATION_MS);
  p.burnNextTickAt = now + BURN_TICK_MS;
}

function processBurnDamage() {
  const now = Date.now();
  for (const p of localState.players) {
    if (!p) continue;
    for (let i = AddonCatalog.takeDueTicks(p, "burn", now, BURN_TICK_MS); i > 0; i -= 1) {
      p.health = clamp(p.health - (p.burnTickDamage || BURN_TICK_DAMAGE), 0, playerMaxHp(p));
    }
  }
}

function spawnFireBreathBurst(attackerIdx) {
  if (Date.now() < roundLockUntil) return;
  const attacker = localState.players[attackerIdx];
  if (!attacker?.fireBreath || !isDragonCharacterForPlayer(attackerIdx)) return;
  const fac = attacker.facing >= 0 ? 1 : -1;
  const baseY = getPlayerBaseY(attacker);
  const cy = baseY + Math.floor(PLAYER_BODY_H * 0.42) - FIRE_BURST_H / 2;
  const baseX = AddonCatalog.fireBoltX(attacker.x, fac, PLAYER_BODY_W, FIRE_BURST_W);
  localState.projectiles.push({
    fireBurst: true,
    spawnedAt: Date.now(),
    x: baseX,
    y: cy,
    w: FIRE_BURST_W,
    h: FIRE_BURST_H,
    vx: fac * FIRE_BURST_SPEED,
    vy: 0,
    target: attackerIdx === 0 ? 1 : 0,
    damage: FIRE_BURST_HIT_DAMAGE,
    freezeTriangleUntil: 0,
    freezeRootMs: 0,
  });
}

function tryJump(idx, code) {
  if (localState.crownCeremony || localState.suplex || localGamePaused() || Date.now() < roundLockUntil) return;
  const p = localState.players[idx];
  if ((p.freezeRootUntil || 0) > Date.now() || AddonCatalog.isStunned(p, Date.now()) || AddonCatalog.isCoiled(p, Date.now())) return;
  const now = performance.now();
  const prev = keyTimes.get(code) || 0;
  keyTimes.set(code, now);
  const boosted = now - prev < 260;
  if (p.infiniteJumps) {
    const jm = 1 + 0.06 * (p.skyJumpStacks || 0);
    p.vy = JUMP_VELOCITY * jm * (boosted ? 1.12 : 1);
    p.jumpedSinceLanding = true;
    p.onGround = false;
    p.jumpsUsed = Math.min(p.jumpsUsed + 1, 9);
    return;
  }
  if (p.onGround || p.jumpsUsed < 2) {
    p.vy = JUMP_VELOCITY * (boosted ? 1.12 : 1);
    p.jumpedSinceLanding = true;
    p.onGround = false;
    p.jumpsUsed += 1;
  }
}

function doMelee(attackerIdx, heldMs = 0) {
  if (localState.crownCeremony || localGamePaused() || Date.now() < roundLockUntil) return false;
  if (actionsBlocked(attackerIdx)) return false;
  const attacker = localState.players[attackerIdx];
  const t0 = Date.now();
  const weaponStats = combatWeaponStats(attackerIdx, attacker);
  const cdMult = attacker.meleeCooldownMult != null ? attacker.meleeCooldownMult : 1;
  const isBow = weaponStats.id === "bow";
  const swingScale = !isBow && attacker.meleeSwingScale != null ? attacker.meleeSwingScale : 1;
  const cooldownMs = meleeCooldownMs(weaponStats, cdMult, swingScale);
  const v = visualState[attackerIdx];
  if (cooldownMs > 0 && t0 < (v.nextMeleeAt || 0)) return false;
  if (isBow && (t0 < roundLockUntil || localState.buffPickActive)) return false;
  const dur = Math.round(weaponStats.swingDurationMs * swingScale);
  visualState[attackerIdx].attackStartAt = t0;
  visualState[attackerIdx].attackUntil = t0 + dur;
  visualState[attackerIdx].swingDurationMs = dur;
  visualState[attackerIdx].meleeDealt = isBow;
  visualState[attackerIdx].meleeSnakeSeq = (visualState[attackerIdx].meleeSnakeSeq || 0) + 1;
  if (isBow) fireArrow(attackerIdx, heldMs);
  attacker.knockLeft = (attacker.knockLeft || 0) + AddonCatalog.cobraStrikeDistance(attacker, localState.players[1 - attackerIdx], weaponStats, PLAYER_BODY_H, t0);
  const spit = AddonCatalog.createVenomSpit(attacker, weaponStats, PLAYER_BODY_W, t0);
  if (spit) localState.projectiles.push({ ...spit, target: 1 - attackerIdx });
  v.meleeCooldownMs = cooldownMs;
  visualState[attackerIdx].nextMeleeAt = t0 + v.meleeCooldownMs;
  return true;
}

function triggerSwing(idx) {
  if (localState.crownCeremony) return false;
  const p = localState.players[idx];
  const t0 = Date.now();
  const weaponStats = combatWeaponStats(idx, p);
  const cdMult = p.meleeCooldownMult != null ? p.meleeCooldownMult : 1;
  const swingScale = p.meleeSwingScale != null ? p.meleeSwingScale : 1;
  const cooldownMs = meleeCooldownMs(weaponStats, cdMult, swingScale);
  const v = visualState[idx];
  if (cooldownMs > 0 && t0 < (v.nextMeleeAt || 0)) return false;
  const dur = Math.round(weaponStats.swingDurationMs * swingScale);
  visualState[idx].attackStartAt = t0;
  visualState[idx].attackUntil = t0 + dur;
  visualState[idx].swingDurationMs = dur;
  visualState[idx].meleeDealt = false;
  v.meleeCooldownMs = cooldownMs;
  visualState[idx].nextMeleeAt = t0 + v.meleeCooldownMs;
  return true;
}

function computeChargedShot(heldMs) {
  const effective = clamp(heldMs - CHARGE_THRESHOLD_MS, 0, CHARGE_SCALE_MS);
  const ratio = CHARGE_SCALE_MS > 0 ? effective / CHARGE_SCALE_MS : 0;
  const curved = Math.pow(ratio, 0.88);
  return {
    damage: Math.round(ORB_DAMAGE_MIN + ORB_DAMAGE_RANGE * curved),
    w: 9 + Math.round(20 * curved),
    h: 4 + Math.round(11 * curved),
    speed: 9 + 4 * curved,
  };
}

/**
 * @param {number} attackerIdx
 * @param {number | { damage: number, w?: number, h?: number, speed?: number } | null} override - null = use current charge hold
 */
function fireProjectile(attackerIdx, override = null) {
  if (Date.now() < roundLockUntil) return;
  if (actionsBlocked(attackerIdx)) return;
  const attacker = localState.players[attackerIdx];
  const orbCost = 1;
  const ammoMax = playerAmmoMax(attacker);
  const ammo = attacker.orbAmmo != null ? attacker.orbAmmo : ammoMax;
  if (ammo < orbCost || orbOnCooldown(attacker)) return;
  let damage;
  let w;
  let h;
  let speed;
  if (override != null && typeof override === "object") {
    damage = override.damage;
    w = override.w ?? 14;
    h = override.h ?? 6;
    speed = override.speed ?? 9;
  } else if (typeof override === "number") {
    damage = override;
    w = 14;
    h = 6;
    speed = 9;
  } else {
    const heldMs = attacker.instantMaxCharge
      ? CHARGE_THRESHOLD_MS + CHARGE_SCALE_MS
      : clamp(Date.now() - attacker.chargeStartAt, 0, MAX_CHARGE_MS);
    const s = computeChargedShot(heldMs);
    damage = s.damage;
    w = s.w;
    h = s.h;
    speed = s.speed;
  }
  const mult = attacker.damageMult != null ? attacker.damageMult : 1;
  const hp = playerMaxHp(attacker);
  const secondWindActive = !!attacker.secondWind && hp > 0 && (attacker.health ?? hp) / hp <= SECOND_WIND_HP_THRESHOLD;
  const secondWindTier = attacker.secondWindTier || 1;
  const secondWindMult = secondWindActive
    ? 1 + SECOND_WIND_DAMAGE_BONUS + Math.max(0, secondWindTier - 1) * SECOND_WIND_STACK_BONUS
    : 1;
  const instBonus = (attacker.instantMaxCharge ? attacker.instantChargeBonusDmg || 0 : 0) + AddonCatalog.infiniteAmmoBonus(attacker);
  const dmg = Math.round(damage * mult * secondWindMult) + instBonus;
  const freezeBonus = attacker.freezeRootBonusMs || 0;
  const freezeTriangleUntil = attacker.freezeShot ? Date.now() + FREEZE_HIT_ROOT_MS + freezeBonus : 0;
  const freezeRootMs = attacker.freezeShot ? FREEZE_HIT_ROOT_MS + freezeBonus : 0;
  const cy = attacker.y + Math.floor(PLAYER_BODY_H * 0.42) + (6 - h) / 2;
  const baseX = attacker.x + Math.floor(PLAYER_BODY_W * 0.62) + 2;
  const target = attackerIdx === 0 ? 1 : 0;
  const pushShot = (vx, vy, xOffset = 0, delayMs = 0) => {
    localState.projectiles.push({
      // Keep shots spawned near a wall on screen.
      x: clamp(baseX + xOffset, 0, VIEW_W - w),
      y: cy,
      w,
      h,
      vx,
      vy: vy ?? 0,
      target,
      damage: dmg,
      freezeTriangleUntil,
      freezeRootMs,
      ricochetLeft: attacker.ricochetOrb ? 1 + Math.max(0, (attacker.ricochetOrbTier || 1) - 1) : 0,
      dormantUntil: delayMs > 0 ? Date.now() + delayMs : 0,
    });
  };
  const burstCount = Math.max(1, attacker.burstCount || 1);
  for (let i = 0; i < burstCount; i += 1) {
    pushShot(attacker.facing * speed, 0, 0, i * 70);
  }
  if (attacker.freezeShot) {
    const dir = attacker.facing >= 0 ? 1 : -1;
    pushShot(attacker.facing * speed, 0, -dir * FREEZE_TRAIL_ORB_OFFSET);
  }
  if (!attacker.infiniteAmmo) attacker.orbAmmo = ammo - orbCost;
  attacker.lastShotAt = Date.now();
  attacker.orbReadyAt = attacker.lastShotAt + ORB_COOLDOWN_MS;
  visualState[attackerIdx].shootFlashUntil = Date.now() + 120;
}

function resetInputState() {
  keys.clear();
  clearTouchPad(touchPads[0]);
  clearTouchPad(touchPads[1]);
  visualState[0].charging = false;
  visualState[1].charging = false;
  if (mode !== "online") {
    stopFireBreathLocal(0);
    stopFireBreathLocal(1);
  }
  if (mode === "online" && socket && roomId) {
    socket.emit("match:input", onlineInputPayload("cancel", {}));
  }
  clearBowCharges();
}

function clearBowCharges() {
  visualState[0].bowChargeStart = 0;
  visualState[1].bowChargeStart = 0;
}

function clearCombatBuffsFromPlayers() {
  for (const p of localState.players) {
    delete p.maxHealth;
    delete p.cheatHp;
    delete p.tripleShot;
    delete p.burstCount;
    delete p.damageMult;
    delete p.infiniteJumps;
    delete p.infiniteAmmo;
    delete p.maxAmmo;
    delete p.instantMaxCharge;
    delete p.meleeRangeScale;
    delete p.meleeSwingScale;
    delete p.fireBreath;
    delete p.fireBreathing;
    delete p.freezeShot;
    delete p.groundPound;
    delete p.teleport;
    delete p.suplex;
    delete p.suplexReadyAt;
    delete p.poisonSword;
    delete p.groundPoundUsesLeft;
    delete p.teleportUsesLeft;
    delete p.freezeRootUntil;
    delete p.coilUntil;
    delete p.coilReadyAt;
    delete p.stunUntil;
    delete p.fireStartAt;
    delete p.fireNextDamageAt;
    delete p.fireCooldownUntil;
    delete p.poisonUntil;
    delete p.poisonNextTickAt;
    delete p.poisonTickDamage;
    delete p.burnUntil;
    delete p.burnNextTickAt;
    delete p.fireBreathTier;
    delete p.freezeRootBonusMs;
    delete p.poisonSwordTier;
    delete p.instantChargeBonusDmg;
    delete p.tripleDamageBonus;
    delete p.skyJumpStacks;
    delete p.groundPoundStack;
    delete p.teleportStack;
    delete p.vampSlash;
    delete p.vampSlashTier;
    delete p.heavyLanding;
    delete p.heavyLandingTier;
    delete p.secondWind;
    delete p.secondWindTier;
    delete p.ricochetOrb;
    delete p.ricochetOrbTier;
    delete p.trapSeed;
    delete p.trapSeedTier;
    delete p.trapSeedUsesLeft;
    delete p.echoSlash;
    delete p.echoSlashTier;
    delete p.fungalBloomTier;
    delete p.sporeDashTier;
    delete p.thornSkinTier;
    delete p.rootPrisonTier;
    delete p.toxicBurstTier;
    delete p.adrenalBiteTier;
    delete p.adrenalBiteUntil;
    delete p.orbLeechTier;
    delete p.chainRotTier;
    delete p.phaseStepTier;
    delete p.gravityWellTier;
    delete p.overgrowthArmorTier;
    delete p.overgrowthStillAt;
    delete p.bloodPactTier;
    delete p.reboundGuardTier;
    delete p.ambushSeedTier;
    delete p.echoOrbTier;
    delete p.echoOrbCounter;
    delete p.predatorInstinctTier;
    delete p.manaBatteryTier;
    delete p.windCutTier;
    delete p.snapFreezeTier;
    delete p.lastStandTier;
    delete p.lastStandUsedRound;
    delete p.cardLoadout;
    delete p.buffStacks;
    delete p.meleeCooldownMult;
  }
}

function healPlayerToCap(p) {
  p.health = playerMaxHp(p);
}

function isTypingInFormField() {
  const el = document.activeElement;
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return el.isContentEditable;
}

function keyCodeToCheatDigit(code) {
  if (typeof code !== "string") return null;
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  if (code.startsWith("Numpad") && code.length === 7) {
    const d = code.slice(6);
    if (d >= "0" && d <= "9") return d;
  }
  return null;
}

function applyRedThousandHpCheat() {
  cheatRedThousandHp = true;
  if (mode !== "online" && localState.players[1]) {
    const p = localState.players[1];
    p.maxHealth = CHEAT_RED_MAX_HP;
    healPlayerToCap(p);
  }
  showBanner("Red — 1000 HP", 2000);
}

function applyBlueMeleeBurstCheat() {
  if (mode === "online") {
    if (socket && roomId) socket.emit("cheat:blue_melee_burst", { hits: CHEAT_BLUE_MELEE_BURST_HITS });
    else cheatBlueMeleeBurstPendingOnlineHits += CHEAT_BLUE_MELEE_BURST_HITS;
  } else {
    cheatBlueMeleeBurstHits += CHEAT_BLUE_MELEE_BURST_HITS;
  }
  showBanner("Blue melee: 1000 dmg for next 5 hits", 2200);
}

/**
 * Call from global keydown (before game / buff handlers). Digits only extend the buffer.
 */
function tryRedThousandHpCheatFromKeydown(e) {
  if (remapState.active) return;
  if (e.repeat) return;
  if (isTypingInFormField()) return;
  const d = keyCodeToCheatDigit(e.code);
  if (!d) return;
  cheatRedDigitBuffer = (cheatRedDigitBuffer + d).slice(-4);
  if (!cheatRedThousandHp && cheatRedDigitBuffer === "2017") {
    cheatRedDigitBuffer = "";
    applyRedThousandHpCheat();
    return;
  }
  if (cheatRedDigitBuffer === "6767") {
    cheatRedDigitBuffer = "";
    applyBlueMeleeBurstCheat();
  }
}

function addCheatWinHp(p, amount) {
  p.cheatHp = (p.cheatHp || 0) + amount;
  // A knocked-out fighter gets the bonus when the next round refills health.
  if (p.health > 0) p.health = Math.min(playerMaxHp(p), p.health + amount);
}

function applyCheatWinHp() {
  const inMatch = overlayEl.classList.contains("hidden") || localState.buffPickActive;
  if (mode === "online" && socket && roomId && inMatch) {
    socket.emit("cheat:win_hp", { hp: CHEAT_WIN_HP });
  } else if (mode !== "online" && inMatch) {
    addCheatWinHp(localState.players[0], CHEAT_WIN_HP);
  } else {
    cheatWinPendingHp += CHEAT_WIN_HP;
  }
  showBanner(`${mode === "online" ? "You" : "Blue"} +${CHEAT_WIN_HP} HP`, 2000);
}

function applyPendingCheatWinHp() {
  if (!cheatWinPendingHp) return;
  addCheatWinHp(localState.players[0], cheatWinPendingHp);
  cheatWinPendingHp = 0;
}

/**
 * Type W, I, N while holding Shift, or right after tapping Shift.
 * Returns true when the key belongs to the code and shouldn't also play the game.
 */
function tryWinCheatFromKeydown(e) {
  if (remapState.active || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return false;
  const now = Date.now();
  if (now - cheatWinLastKeyAt > CHEAT_WIN_GAP_MS) {
    cheatWinBuffer = "";
    cheatWinArmed = false;
  }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    cheatWinArmed = !bindingCodesFlat().has(e.code);
    cheatWinLastKeyAt = now;
    return false;
  }
  if (!e.shiftKey && !cheatWinArmed) {
    cheatWinBuffer = "";
    return false;
  }
  const letter = /^Key[A-Z]$/.test(e.code || "") ? e.code.slice(3) : "";
  const next = cheatWinBuffer + letter;
  cheatWinBuffer = letter && "WIN".startsWith(next) ? next : letter === "W" ? "W" : "";
  cheatWinLastKeyAt = now;
  if (!cheatWinBuffer) {
    cheatWinArmed = false;
    return false;
  }
  if (cheatWinBuffer === "WIN") {
    cheatWinBuffer = "";
    cheatWinArmed = false;
    applyCheatWinHp();
  }
  return !!e.shiftKey;
}

function syncRedThousandHpAfterLocalReset() {
  if (!cheatRedThousandHp || mode === "online" || !localState.players[1]) return;
  const p = localState.players[1];
  p.maxHealth = CHEAT_RED_MAX_HP;
  healPlayerToCap(p);
}

let fireBindState = { active: false, playerIdx: 0, online: false, onDone: null };
let groundPoundBindState = { active: false, playerIdx: 0, online: false, onDone: null };
let teleportBindState = { active: false, playerIdx: 0, online: false, onDone: null };

function finishFireBreathKeyBind() {
  const done = fireBindState.onDone;
  fireBindState = { active: false, playerIdx: 0, online: false, onDone: null };
  window.removeEventListener("keydown", onFireBreathBindKeydown, true);
  hideArcadeOverlay();
  if (typeof done === "function") done();
}

function renderFireBreathBindPrompt(message = "") {
  arcadeStep = "fire_bind";
  teardownRemapWizard();
  clearArcadeExtra();
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");
  stepLabelEl.textContent = "Fire Breath";
  arcadeTitleEl.textContent = "Map Fire Breath";
  arcadeTextEl.textContent =
    "Press the key you want to hold for Fire Breath. The round is paused until you choose a key.";
  arcadeActionsEl.innerHTML = "";
  if (arcadeExtraEl) {
    arcadeExtraEl.innerHTML = message
      ? `<p class="bind-hint">${escapeHtml(message)}</p>`
      : `<p class="bind-muted">Press any key—even one you already use for move, jump, melee, or orb.</p>`;
  }
  overlayEl.classList.remove("hidden");
}

function startFireBreathKeyBind(playerIdx, online = false, onDone = null) {
  if (touchState.enabled) {
    if (typeof onDone === "function") onDone();
    return;
  }
  if (fireBindState.active || groundPoundBindState.active || teleportBindState.active) return;
  fireBindState = { active: true, playerIdx, online, onDone };
  renderFireBreathBindPrompt();
  window.addEventListener("keydown", onFireBreathBindKeydown, true);
}

function onFireBreathBindKeydown(e) {
  if (!fireBindState.active) return;
  e.preventDefault();
  e.stopPropagation();
  const code = e.code;
  // Ignore held keys so one press can't fill two prompts in a row.
  if (!code || code === "Escape" || e.repeat) return;
  if (fireBindState.online) {
    keyBindings.online.fire = code;
  } else if (fireBindState.playerIdx === 0) {
    keyBindings.p0.fire = code;
  } else {
    keyBindings.p1.fire = code;
  }
  saveKeyBindings();
  showBanner(`Fire Breath mapped to ${formatKeyLabel(code)}`, 2200);
  finishFireBreathKeyBind();
}

function finishGroundPoundKeyBind() {
  const done = groundPoundBindState.onDone;
  groundPoundBindState = { active: false, playerIdx: 0, online: false, onDone: null };
  window.removeEventListener("keydown", onGroundPoundBindKeydown, true);
  hideArcadeOverlay();
  if (typeof done === "function") done();
}

function renderGroundPoundBindPrompt(message = "") {
  arcadeStep = "ground_pound_bind";
  teardownRemapWizard();
  clearArcadeExtra();
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");
  stepLabelEl.textContent = "Ground Pound";
  arcadeTitleEl.textContent = "Map Ground Pound";
  arcadeTextEl.textContent = "Press the key you want to use for Ground Pound. The round is paused until you choose a key.";
  arcadeActionsEl.innerHTML = "";
  if (arcadeExtraEl) {
    arcadeExtraEl.innerHTML = message
      ? `<p class="bind-hint">${escapeHtml(message)}</p>`
      : `<p class="bind-muted">Press any key—even one you already use for move, jump, melee, orb, or Fire Breath.</p>`;
  }
  overlayEl.classList.remove("hidden");
}

function startGroundPoundKeyBind(playerIdx, online = false, onDone = null) {
  if (touchState.enabled) {
    if (typeof onDone === "function") onDone();
    return;
  }
  if (groundPoundBindState.active || fireBindState.active || teleportBindState.active) return;
  groundPoundBindState = { active: true, playerIdx, online, onDone };
  renderGroundPoundBindPrompt();
  window.addEventListener("keydown", onGroundPoundBindKeydown, true);
}

function onGroundPoundBindKeydown(e) {
  if (!groundPoundBindState.active) return;
  e.preventDefault();
  e.stopPropagation();
  const code = e.code;
  // Ignore held keys so one press can't fill two prompts in a row.
  if (!code || code === "Escape" || e.repeat) return;
  if (groundPoundBindState.online) {
    keyBindings.online.groundPound = code;
  } else if (groundPoundBindState.playerIdx === 0) {
    keyBindings.p0.groundPound = code;
  } else {
    keyBindings.p1.groundPound = code;
  }
  saveKeyBindings();
  showBanner(`Ground Pound mapped to ${formatKeyLabel(code)}`, 2200);
  finishGroundPoundKeyBind();
}

function groundedLayerY(p) {
  if (!p?.onGround) return null;
  return Math.round(getPlayerBaseY(p) + PLAYER_BODY_H);
}

function triggerGroundPoundLocal(attackerIdx) {
  if (Date.now() < roundLockUntil) return false;
  if (actionsBlocked(attackerIdx)) return false;
  const attacker = localState.players[attackerIdx];
  if (!attacker?.groundPound) return false;
  const usesLeft = Number.isFinite(attacker.groundPoundUsesLeft) ? attacker.groundPoundUsesLeft : 0;
  if (usesLeft <= 0) return false;
  attacker.groundPoundUsesLeft = usesLeft - 1;
  triggerScreenShake();
  const defender = localState.players[1 - attackerIdx];
  const atkLayer = groundedLayerY(attacker);
  const defLayer = groundedLayerY(defender);
  AddonCatalog.poundSnakes(localState.snakes, atkLayer);
  if (atkLayer == null || defLayer == null || Math.abs(atkLayer - defLayer) > GROUND_POUND_LAYER_EPSILON) {
    return true;
  }
  const dmg = Math.max(1, Math.round(playerMaxHp(defender) * GROUND_POUND_DAMAGE_FRACTION));
  defender.health = clamp(defender.health - dmg, 0, playerMaxHp(defender));
  defender.vy = Math.min(defender.vy || 0, GROUND_POUND_LAUNCH_VY);
  defender.freezeRootUntil = Math.max(defender.freezeRootUntil || 0, Date.now() + GROUND_POUND_FREEZE_MS);
  defender.onGround = false;
  defender.jumpsUsed = Math.max(defender.jumpsUsed || 0, 1);
  return true;
}

function finishTeleportKeyBind() {
  const done = teleportBindState.onDone;
  teleportBindState = { active: false, playerIdx: 0, online: false, onDone: null };
  window.removeEventListener("keydown", onTeleportBindKeydown, true);
  hideArcadeOverlay();
  if (typeof done === "function") done();
}

function renderTeleportBindPrompt(message = "") {
  arcadeStep = "teleport_bind";
  teardownRemapWizard();
  clearArcadeExtra();
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");
  const name = BUFF_DEFS[teleportBindState.ability].name;
  stepLabelEl.textContent = name;
  arcadeTitleEl.textContent = `Map ${name}`;
  arcadeTextEl.textContent = `Press the key you want to use for ${name}. The round is paused until you choose a key.`;
  arcadeActionsEl.innerHTML = "";
  if (arcadeExtraEl) {
    arcadeExtraEl.innerHTML = message
      ? `<p class="bind-hint">${escapeHtml(message)}</p>`
      : `<p class="bind-muted">Press any key—even one you already use for move, jump, melee, orb, or Fire Breath.</p>`;
  }
  overlayEl.classList.remove("hidden");
}

function startTeleportKeyBind(playerIdx, online = false, onDone = null, ability = "teleport") {
  if (touchState.enabled) {
    if (typeof onDone === "function") onDone();
    return;
  }
  if (teleportBindState.active || fireBindState.active || groundPoundBindState.active) return;
  teleportBindState = { active: true, playerIdx, online, onDone, ability };
  renderTeleportBindPrompt();
  window.addEventListener("keydown", onTeleportBindKeydown, true);
}

function onTeleportBindKeydown(e) {
  if (!teleportBindState.active) return;
  e.preventDefault();
  e.stopPropagation();
  const code = e.code;
  // Ignore held keys so one press can't fill two prompts in a row.
  if (!code || code === "Escape" || e.repeat) return;
  const { ability, online, playerIdx } = teleportBindState;
  keyBindings[online ? "online" : `p${playerIdx}`][ability] = code;
  saveKeyBindings();
  showBanner(`${BUFF_DEFS[ability].name} mapped to ${formatKeyLabel(code)}`, 2200);
  finishTeleportKeyBind();
}

function suplexMissHint(p, now) {
  if (now >= (p.suplexReadyAt || 0) && now >= (p.freezeRootUntil || 0)) showBanner("Get closer to suplex", 800);
}

function triggerSuplexLocal(idx) {
  const now = Date.now();
  const [attacker, victim] = [localState.players[idx], localState.players[1 - idx]];
  if (!attacker?.suplex || now < roundLockUntil || localState.buffPickActive || localState.crownCeremony) return false;
  if (actionsBlocked(idx)) return false;
  if (!AddonCatalog.canSuplex(attacker, victim, PLAYER_BODY_H, now) || platformBlocksHit(attacker, victim)) {
    if (!(mode === "single" && idx === 1)) suplexMissHint(attacker, now);
    return false;
  }
  const world = { bodyW: PLAYER_BODY_W, bodyH: PLAYER_BODY_H, floorY: FLOOR_Y, clampX: clampPlayerX };
  localState.suplex = AddonCatalog.createSuplex(idx, attacker, victim, currentPlatforms(), world, now);
  clearBowCharges();
  localState.players.forEach((p, i) => {
    stopFireBreathLocal(i);
    p.jumpedSinceLanding = false;
    p.coilUntil = 0;
    p.knockLeft = 0;
    visualState[i].charging = false;
    visualState[i].meleeDealt = true;
  });
  return true;
}

function pressOnlineSuplex(controls) {
  const me = localState.players[playerIndex];
  const enemy = localState.players[1 - playerIndex];
  if (!me?.suplex || !enemy || onlineIntermissionActive() || actionsBlocked(playerIndex)) return;
  if (!AddonCatalog.canSuplex(me, enemy, PLAYER_BODY_H, Date.now()) || platformBlocksHit(me, enemy)) suplexMissHint(me, Date.now());
  // The server decides, since positions here can be a moment old.
  socket.emit("match:input", onlineInputPayload("suplex", controls));
}

function triggerTeleportLocal(attackerIdx) {
  if (Date.now() < roundLockUntil) return false;
  if (actionsBlocked(attackerIdx)) return false;
  const attacker = localState.players[attackerIdx];
  if (!attacker?.teleport) return false;
  const usesLeft = Number.isFinite(attacker.teleportUsesLeft) ? attacker.teleportUsesLeft : 0;
  if (usesLeft <= 0) return false;
  const enemy = localState.players[1 - attackerIdx];
  attacker.teleportUsesLeft = usesLeft - 1;
  attacker.knockLeft = 0;
  AddonCatalog.placeBehind(attacker, enemy, PLAYER_BODY_W, clampPlayerX);
  return true;
}

function startFireBreathLocal(idx) {
  const p = localState.players[idx];
  if (!p?.fireBreath || p.fireBreathing || Date.now() < roundLockUntil) return;
  if (actionsBlocked(idx)) return;
  const now = Date.now();
  if ((p.fireCooldownUntil || 0) > now) return;
  p.fireBreathing = true;
  p.fireStartAt = now;
  p.fireNextDamageAt = now;
  p.fireSnakeSeq = (p.fireSnakeSeq || 0) + 1;
  p.vx = 0;
}

function stopFireBreathLocal(idx, shootOnRelease = false) {
  const p = localState.players[idx];
  if (!p) return;
  const wasBreathing = !!p.fireBreathing;
  if (wasBreathing) {
    p.fireCooldownUntil = Math.max(p.fireCooldownUntil || 0, Date.now() + FIRE_BREATH_COOLDOWN_MS);
    if (shootOnRelease && mode !== "online") {
      spawnFireBreathBurst(idx);
    }
  }
  p.fireBreathing = false;
}

let buffAutoPickTimer = null;
let buffPickGateTimer = null;
let pendingBuffReplace = null;
let buffPicker = null;
/** The shortcuts double as movement keys, so ignore them briefly after the picker opens. */
const BUFF_SHORTCUT_DELAY_MS = 800;
let buffShortcutsAt = 0;

function ensurePlayerCardLoadout(p) {
  if (!Array.isArray(p.cardLoadout)) p.cardLoadout = [];
  return p.cardLoadout;
}

function removeBuffEffectsFromPlayer(p, buffId) {
  AddonCatalog.clearBuffStacks(p, buffId);
  if (buffId === "triple") {
    delete p.burstCount;
  } else if (buffId === "tank") {
    delete p.maxHealth;
    p.health = clamp(p.health, 0, playerMaxHp(p));
  } else if (buffId === "power") {
    delete p.damageMult;
  } else if (buffId === "infiniteJumps") {
    delete p.infiniteJumps;
    delete p.skyJumpStacks;
  } else if (buffId === "infiniteAmmo") {
    delete p.infiniteAmmo;
    delete p.maxAmmo;
  } else if (buffId === "suplex") {
    delete p.suplex;
    delete p.suplexReadyAt;
  } else if (buffId === "instantMaxCharge") {
    delete p.instantMaxCharge;
    delete p.instantChargeBonusDmg;
  } else if (buffId === "meleeLong") {
    delete p.meleeRangeScale;
    delete p.meleeSwingScale;
  } else if (buffId === "fireBreath") {
    delete p.fireBreath;
    delete p.fireBreathing;
    delete p.fireBreathTier;
    delete p.fireStartAt;
    delete p.fireNextDamageAt;
    delete p.fireCooldownUntil;
  } else if (buffId === "freeze") {
    delete p.freezeShot;
    delete p.freezeRootBonusMs;
  } else if (buffId === "groundPound") {
    delete p.groundPound;
    delete p.groundPoundUsesLeft;
    delete p.groundPoundStack;
  } else if (buffId === "poisonSword") {
    delete p.poisonSword;
    delete p.poisonSwordTier;
  } else if (buffId === "teleport") {
    delete p.teleport;
    delete p.teleportUsesLeft;
    delete p.teleportStack;
  } else if (buffId === "vampSlash") {
    delete p.vampSlash;
    delete p.vampSlashTier;
  } else if (buffId === "heavyLanding") {
    delete p.heavyLanding;
    delete p.heavyLandingTier;
  } else if (buffId === "secondWind") {
    delete p.secondWind;
    delete p.secondWindTier;
  } else if (buffId === "ricochetOrb") {
    delete p.ricochetOrb;
    delete p.ricochetOrbTier;
  } else if (buffId === "trapSeed") {
    delete p.trapSeed;
    delete p.trapSeedTier;
    delete p.trapSeedUsesLeft;
  } else if (buffId === "echoSlash") {
    delete p.echoSlash;
    delete p.echoSlashTier;
  } else if (buffId === "fungalBloom") {
    delete p.fungalBloomTier;
  } else if (buffId === "sporeDash") {
    delete p.sporeDashTier;
  } else if (buffId === "thornSkin") {
    delete p.thornSkinTier;
  } else if (buffId === "rootPrison") {
    delete p.rootPrisonTier;
  } else if (buffId === "toxicBurst") {
    delete p.toxicBurstTier;
  } else if (buffId === "adrenalBite") {
    delete p.adrenalBiteTier;
    delete p.adrenalBiteUntil;
  } else if (buffId === "orbLeech") {
    delete p.orbLeechTier;
  } else if (buffId === "chainRot") {
    delete p.chainRotTier;
  } else if (buffId === "phaseStep") {
    delete p.phaseStepTier;
  } else if (buffId === "gravityWell") {
    delete p.gravityWellTier;
  } else if (buffId === "overgrowthArmor") {
    delete p.overgrowthArmorTier;
    delete p.overgrowthStillAt;
  } else if (buffId === "bloodPact") {
    delete p.bloodPactTier;
  } else if (buffId === "reboundGuard") {
    delete p.reboundGuardTier;
  } else if (buffId === "ambushSeed") {
    delete p.ambushSeedTier;
  } else if (buffId === "echoOrb") {
    delete p.echoOrbTier;
    delete p.echoOrbCounter;
  } else if (buffId === "predatorInstinct") {
    delete p.predatorInstinctTier;
  } else if (buffId === "manaBattery") {
    delete p.manaBatteryTier;
  } else if (buffId === "windCut") {
    delete p.windCutTier;
  } else if (buffId === "snapFreeze") {
    delete p.snapFreezeTier;
  } else if (buffId === "lastStand") {
    delete p.lastStandTier;
    delete p.lastStandUsedRound;
  }
  p.meleeCooldownMult = AddonCatalog.stackCooldownMult(p);
}

/** What one more stack of an owned power adds. */
const BUFF_STACK_TEXT = {
  triple: "+1 orb per shot",
  tank: "+75 max HP",
  power: "+35% damage",
  infiniteJumps: "Jump a little higher",
  infiniteAmmo: `+${AddonCatalog.INFINITE_AMMO_STACK_DAMAGE} orb damage`,
  instantMaxCharge: "+4 orb damage",
  meleeLong: "Even longer melee reach",
  fireBreath: "+2 fire damage per tick",
  freeze: "Freeze lasts 0.6s longer",
  groundPound: "+1 Ground Pound per round",
  teleport: "+1 Teleport per round",
  poisonSword: "+1 poison damage per second",
  vampSlash: "Heal 10% more of your melee damage",
  heavyLanding: "+4 landing damage",
  secondWind: "+10% speed and damage at low HP",
  ricochetOrb: "+1 orb bounce",
  trapSeed: "+1 seed per round, and seeds last longer",
  echoSlash: "+15% echo damage",
  multiShot: "+1 more arrow per shot",
  quickDraw: "Bow charges another 50% faster",
  fireArrows: "Burning does 50% more damage",
  homingArrows: "Arrows curve more sharply",
  venomSpit: "Venom hits harder and flies farther",
  constrict: "Coils hold longer and come back sooner",
  toxicFangs: "+1 poison damage a second",
  cobraStrike: "Lunge farther",
};

function buffIcon(id) {
  return BUFF_DEFS[id]?.icon || "🃏";
}

/**
 * First pick applies the buff; picking the same card again upgrades it for the rest of the match.
 * @returns {boolean} false if the pick is invalid (e.g. Fire Breath without Dragon)
 */
function applyOrUpgradeBuffToPlayer(L, loserIdx, buffId, replaceBuffId = null) {
  if (!AddonCatalog.weaponBuffAllowed(buffId, hasBow(loserIdx) ? "bow" : selectedWeaponForPlayer(loserIdx, L))) return { ok: false, reason: "wrong_weapon" };
  const loadout = ensurePlayerCardLoadout(L);
  const hadBuff = loadout.includes(buffId);
  if (!hadBuff && loadout.length >= CARD_LOADOUT_MAX) {
    if (!replaceBuffId || !loadout.includes(replaceBuffId) || replaceBuffId === buffId) {
      return { ok: false, reason: "replace_required" };
    }
    removeBuffEffectsFromPlayer(L, replaceBuffId);
    L.cardLoadout = loadout.filter((id) => id !== replaceBuffId);
  }
  if (buffId === "fireBreath") {
    if (!isDragonCharacterForPlayer(loserIdx, L)) return { ok: false, reason: "dragon_only" };
    if (L.fireBreath) {
      L.fireBreathTier = (L.fireBreathTier || 1) + 1;
    } else {
      L.fireBreath = true;
      L.fireBreathTier = 1;
    }
  } else if (buffId === "triple") {
    L.burstCount = Math.max(1, (L.burstCount || 1) + 1);
  } else if (buffId === "tank") {
    const base = L.maxHealth != null && L.maxHealth > 0 ? L.maxHealth : 100;
    L.maxHealth = base + TANK_BUFF_HP_PER_PICK;
  } else if (buffId === "power") {
    const cur = L.damageMult != null && L.damageMult > 0 ? L.damageMult : 1;
    L.damageMult = cur * POWER_BUFF_DAMAGE_MULT;
  } else if (buffId === "infiniteJumps") {
    if (L.infiniteJumps) {
      L.skyJumpStacks = (L.skyJumpStacks || 0) + 1;
    } else {
      L.infiniteJumps = true;
    }
  } else if (buffId === "infiniteAmmo") {
    L.infiniteAmmo = true;
    L.orbAmmo = playerAmmoMax(L);
  } else if (buffId === "suplex") {
    L.suplex = true;
    L.suplexReadyAt = 0;
  } else if (buffId === "instantMaxCharge") {
    if (L.instantMaxCharge) {
      L.instantChargeBonusDmg = (L.instantChargeBonusDmg || 0) + 4;
    } else {
      L.instantMaxCharge = true;
    }
  } else if (buffId === "meleeLong") {
    // 2x reach on the first pick, then +1x per stack without slowing the swing further.
    L.meleeRangeScale = (L.meleeRangeScale != null ? L.meleeRangeScale : 1) + 1;
    L.meleeSwingScale = 2;
  } else if (buffId === "freeze") {
    if (L.freezeShot) {
      L.freezeRootBonusMs = (L.freezeRootBonusMs || 0) + 600;
    } else {
      L.freezeShot = true;
    }
  } else if (buffId === "groundPound") {
    if (L.groundPound) {
      L.groundPoundStack = (L.groundPoundStack || 0) + 1;
      L.groundPoundUsesLeft = 2 + (L.groundPoundStack || 0);
    } else {
      L.groundPound = true;
      L.groundPoundStack = 0;
      L.groundPoundUsesLeft = 2;
    }
  } else if (buffId === "teleport") {
    if (L.teleport) {
      L.teleportStack = (L.teleportStack || 0) + 1;
      L.teleportUsesLeft = 1 + (L.teleportStack || 0);
    } else {
      L.teleport = true;
      L.teleportStack = 0;
      L.teleportUsesLeft = 1;
    }
  } else if (buffId === "poisonSword") {
    if (L.poisonSword) {
      L.poisonSwordTier = (L.poisonSwordTier || 1) + 1;
    } else {
      L.poisonSword = true;
      L.poisonSwordTier = 1;
    }
  } else if (buffId === "vampSlash") {
    if (L.vampSlash) {
      L.vampSlashTier = (L.vampSlashTier || 1) + 1;
    } else {
      L.vampSlash = true;
      L.vampSlashTier = 1;
    }
  } else if (buffId === "heavyLanding") {
    if (L.heavyLanding) {
      L.heavyLandingTier = (L.heavyLandingTier || 1) + 1;
    } else {
      L.heavyLanding = true;
      L.heavyLandingTier = 1;
    }
  } else if (buffId === "secondWind") {
    if (L.secondWind) {
      L.secondWindTier = (L.secondWindTier || 1) + 1;
    } else {
      L.secondWind = true;
      L.secondWindTier = 1;
    }
  } else if (buffId === "ricochetOrb") {
    if (L.ricochetOrb) {
      L.ricochetOrbTier = (L.ricochetOrbTier || 1) + 1;
    } else {
      L.ricochetOrb = true;
      L.ricochetOrbTier = 1;
    }
  } else if (buffId === "trapSeed") {
    if (L.trapSeed) {
      L.trapSeedTier = (L.trapSeedTier || 1) + 1;
      L.trapSeedUsesLeft = 2 + Math.max(0, (L.trapSeedTier || 1) - 1);
    } else {
      L.trapSeed = true;
      L.trapSeedTier = 1;
      L.trapSeedUsesLeft = 2;
    }
  } else if (buffId === "echoSlash") {
    if (L.echoSlash) {
      L.echoSlashTier = (L.echoSlashTier || 1) + 1;
    } else {
      L.echoSlash = true;
      L.echoSlashTier = 1;
    }
  } else if (buffId === "fungalBloom") {
    L.fungalBloomTier = (L.fungalBloomTier || 0) + 1;
  } else if (buffId === "sporeDash") {
    L.sporeDashTier = (L.sporeDashTier || 0) + 1;
  } else if (buffId === "thornSkin") {
    L.thornSkinTier = (L.thornSkinTier || 0) + 1;
  } else if (buffId === "rootPrison") {
    L.rootPrisonTier = (L.rootPrisonTier || 0) + 1;
  } else if (buffId === "toxicBurst") {
    L.toxicBurstTier = (L.toxicBurstTier || 0) + 1;
  } else if (buffId === "adrenalBite") {
    L.adrenalBiteTier = (L.adrenalBiteTier || 0) + 1;
  } else if (buffId === "orbLeech") {
    L.orbLeechTier = (L.orbLeechTier || 0) + 1;
  } else if (buffId === "chainRot") {
    L.chainRotTier = (L.chainRotTier || 0) + 1;
  } else if (buffId === "phaseStep") {
    L.phaseStepTier = (L.phaseStepTier || 0) + 1;
  } else if (buffId === "gravityWell") {
    L.gravityWellTier = (L.gravityWellTier || 0) + 1;
  } else if (buffId === "overgrowthArmor") {
    L.overgrowthArmorTier = (L.overgrowthArmorTier || 0) + 1;
  } else if (buffId === "bloodPact") {
    L.bloodPactTier = (L.bloodPactTier || 0) + 1;
  } else if (buffId === "reboundGuard") {
    L.reboundGuardTier = (L.reboundGuardTier || 0) + 1;
  } else if (buffId === "ambushSeed") {
    L.ambushSeedTier = (L.ambushSeedTier || 0) + 1;
  } else if (buffId === "echoOrb") {
    L.echoOrbTier = (L.echoOrbTier || 0) + 1;
  } else if (buffId === "predatorInstinct") {
    L.predatorInstinctTier = (L.predatorInstinctTier || 0) + 1;
  } else if (buffId === "manaBattery") {
    L.manaBatteryTier = (L.manaBatteryTier || 0) + 1;
  } else if (buffId === "windCut") {
    L.windCutTier = (L.windCutTier || 0) + 1;
  } else if (buffId === "snapFreeze") {
    L.snapFreezeTier = (L.snapFreezeTier || 0) + 1;
  } else if (buffId === "lastStand") {
    L.lastStandTier = (L.lastStandTier || 0) + 1;
    L.lastStandUsedRound = false;
  } else if (AddonCatalog.BOW_BUFFS.includes(buffId) || AddonCatalog.SNAKE_BUFFS.includes(buffId)) {
    // Tracked only through buffStacks.
  } else {
    return { ok: false, reason: "invalid" };
  }
  AddonCatalog.addBuffStack(L, buffId);
  L.meleeCooldownMult = AddonCatalog.stackCooldownMult(L);
  if (!hadBuff) {
    ensurePlayerCardLoadout(L).push(buffId);
  }
  return { ok: true };
}

function hideBuffPickOverlay() {
  const wrap = document.getElementById("buffPickOverlay");
  if (wrap) wrap.classList.add("hidden");
  const gate = document.getElementById("buffPickGateBlock");
  if (gate) gate.classList.add("hidden");
  if (buffAutoPickTimer != null) {
    clearTimeout(buffAutoPickTimer);
    buffAutoPickTimer = null;
  }
  if (buffPickGateTimer != null) {
    clearInterval(buffPickGateTimer);
    buffPickGateTimer = null;
  }
  localState.buffPickInputUnlocked = false;
  localState.buffPickDeadline = 0;
  pendingBuffReplace = null;
}

function expireLocalBuffPick() {
  if (mode === "online" || !localState.buffPickActive) return;
  const loser = localState.buffPickLoser;
  const opts = localState.buffPickOptions;
  if (!opts || !opts.length) return;
  if (pendingBuffReplace?.buffId) {
    const owned = ensurePlayerCardLoadout(localState.players[loser]);
    pendingBuffReplace.replaceBuffId =
      owned.find((id) => id !== pendingBuffReplace.buffId) || owned[0] || null;
    applyBuffChoice(pendingBuffReplace.buffId, true);
    return;
  }
  const pick = opts[Math.floor(Math.random() * opts.length)];
  const loadout = ensurePlayerCardLoadout(localState.players[loser]);
  if (!loadout.includes(pick) && loadout.length >= CARD_LOADOUT_MAX) {
    pendingBuffReplace = {
      buffId: pick,
      replaceBuffId: loadout[Math.floor(Math.random() * loadout.length)],
    };
  }
  applyBuffChoice(pick, true);
}

function viewerMayChooseBuff() {
  // Online: only the loser's client can pick; winner may watch.
  if (mode === "online") return playerIndex === localState.buffPickLoser;
  // Single: human is always Blue — only when Blue lost.
  if (mode === "single") return localState.buffPickLoser === 0;
  // Local multi shares one screen; either person can tap, but the power always
  // applies to the loser (winner should not "claim" it as theirs).
  return true;
}

function applyBuffChoice(buffId, fromTimer = false) {
  if (!localState.buffPickActive || !localState.buffPickInputUnlocked) return;
  if (!BUFF_DEFS[buffId]) return;
  if (!fromTimer && !viewerMayChooseBuff()) return;
  const loser = localState.buffPickLoser;
  const loserPlayer = localState.players[loser];
  const loadout = ensurePlayerCardLoadout(loserPlayer);
  const needsReplace = !loadout.includes(buffId) && loadout.length >= CARD_LOADOUT_MAX;
  if (needsReplace && pendingBuffReplace?.buffId !== buffId) {
    pendingBuffReplace = { buffId };
    showBuffReplaceChoices(loser, buffId);
    return;
  }

  if (mode === "online") {
    const replaceBuffId = pendingBuffReplace?.buffId === buffId ? pendingBuffReplace.replaceBuffId || null : null;
    if (socket && roomId) socket.emit("buff:pick", { buffId, replaceBuffId });
    // Keep overlay until server confirms via match:state. Prevents UI desync on rejected picks.
    pendingBuffReplace = null;
    return;
  }
  const win = loser === 0 ? 1 : 0;
  const L = localState.players[loser];
  const W = localState.players[win];
  healPlayerToCap(W);
  const replaceBuffId = pendingBuffReplace?.buffId === buffId ? pendingBuffReplace.replaceBuffId || null : null;
  const human = !(mode === "single" && loser === 1);
  const needFireBind = human && buffId === "fireBreath" && !L.fireBreath;
  const needGroundPoundBind = human && buffId === "groundPound" && !L.groundPound;
  const needTeleportBind = human && buffId === "teleport" && !L.teleport;
  const needSuplexBind = human && buffId === "suplex" && !L.suplex;
  const result = applyOrUpgradeBuffToPlayer(L, loser, buffId, replaceBuffId);
  if (!result.ok) {
    if (result.reason === "dragon_only") showBanner("Fire Breath is Dragon-only", 1400);
    if (result.reason === "replace_required") {
      pendingBuffReplace = { buffId };
      showBuffReplaceChoices(loser, buffId);
    }
    return;
  }
  healPlayerToCap(L);
  localState.buffPickActive = false;
  pendingBuffReplace = null;
  hideBuffPickOverlay();
  const finishIntermission = () => {
    startLocalRoundCountdown();
    // The bot can finish picking while settings are open.
    if (settingsDrawerEl.classList.contains("open")) pauseLocalGame();
    localState.players[0].chargeStartAt = 0;
    localState.players[1].chargeStartAt = 0;
    visualState[0].charging = false;
    visualState[1].charging = false;
  };
  if (needFireBind) {
    startFireBreathKeyBind(loser, false, finishIntermission);
    return;
  }
  if (needGroundPoundBind) {
    startGroundPoundKeyBind(loser, false, finishIntermission);
    return;
  }
  if (needSuplexBind) {
    startTeleportKeyBind(loser, false, finishIntermission, "suplex");
    return;
  }
  if (needTeleportBind) {
    startTeleportKeyBind(loser, false, finishIntermission);
    return;
  }
  finishIntermission();
}

function showBuffReplaceChoices(loserIdx, pickedBuffId) {
  const wrap = document.getElementById("buffPickOverlay");
  const btnWrap = document.getElementById("buffPickButtons");
  const title = document.getElementById("buffPickTitle");
  const sub = document.getElementById("buffPickSub");
  const p = localState.players[loserIdx];
  const owned = ensurePlayerCardLoadout(p);
  if (!btnWrap || !wrap || owned.length === 0) return;
  if (title) title.textContent = `Replace a card for ${BUFF_DEFS[pickedBuffId]?.name || "new card"}`;
  if (sub) sub.textContent = isTouchDevice
    ? "Loadout full (8/8). Swipe to a card, then Replace."
    : "Loadout full (8/8). Swipe or use the arrow keys, then press Enter to replace or Esc to cancel.";
  btnWrap.innerHTML = "";
  btnWrap.classList.add("buff-pick-buttons--swipe");
  const options = owned.map((id) => ({
    id,
    label: (BUFF_DEFS[id]?.name || id) + (AddonCatalog.buffStacks(p, id) > 1 ? ` ×${AddonCatalog.buffStacks(p, id)}` : ""),
    enabled: true,
    desc: BUFF_DEFS[id]?.desc || "",
  }));
  const picker = buildSwipePicker({
    options,
    ariaLabel: "Cards to replace, swipe sideways",
    chooseAction: "buff_replace_choose",
    chooseLabel: (opt) => `Replace ${opt.label}`,
    buildSlide(opt) {
      const face = document.createElement("span");
      face.className = "buff-card-face";
      face.innerHTML = `<span class="buff-name">${buffIcon(opt.id)} ${opt.label}</span>
        <span class="buff-desc">${opt.desc}</span>`;
      return face;
    },
  });
  picker.choose.setAttribute("data-replace-buff", options[0]?.id || "");
  const syncReplace = () => {
    const selected = picker.getSelected();
    if (selected) picker.choose.setAttribute("data-replace-buff", selected.id);
  };
  picker.scroller.addEventListener("scroll", syncReplace, { passive: true });
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "swipe-picker-back";
  cancel.setAttribute("data-replace-cancel", "1");
  cancel.textContent = "Cancel";
  picker.actions.insertBefore(cancel, picker.choose);
  buffPicker = picker;
  btnWrap.appendChild(picker.root);
  wrap.classList.remove("hidden");
}

function showBuffPickOverlay(loserIdx, forcedTriplet = null) {
  const wrap = document.getElementById("buffPickOverlay");
  if (!wrap) return;
  const picked = forcedTriplet
    ? { triplet: forcedTriplet, key: [...forcedTriplet].sort().join("|") }
    : pickRandomBuffTriplet(loserIdx);
  const triplet = sanitizeBuffTripletForPlayer(picked.triplet, loserIdx);
  const key = [...triplet].sort().join("|");
  localState.buffPickOptions = triplet;
  localState.buffLastOfferedKey = key;
  const btnWrap = document.getElementById("buffPickButtons");
  const keyRows = [
    { k1: "A", k2: "←" },
    { k1: "W", k2: "↑" },
    { k1: "D", k2: "→" },
  ];
  if (btnWrap) {
    btnWrap.innerHTML = "";
    btnWrap.classList.add("buff-pick-buttons--swipe");
    const owner = localState.players[loserIdx];
    const options = triplet.map((id, i) => {
      const owned = ensurePlayerCardLoadout(owner).includes(id) ? Math.max(1, AddonCatalog.buffStacks(owner, id)) : 0;
      const base = BUFF_DEFS[id]?.desc || "";
      let desc = base;
      if (owned) {
        const gain =
          id === "suplex"
            ? `Suplex damage goes up to ${AddonCatalog.suplexDamage(owner) + AddonCatalog.SUPLEX_STACK_DAMAGE}`
            : BUFF_STACK_TEXT[id] || base;
        const stats = combatWeaponStats(loserIdx, owner);
        const floor = stats.id === "snake" ? 1 : MIN_MELEE_COOLDOWN_MS;
        const faster = stats.cooldownMs * (owner.meleeCooldownMult || 1) > floor;
        desc = `Stack it: ${gain}.${faster ? " Also faster attacks." : ""}`;
      }
      return {
        id,
        owned,
        label: (BUFF_DEFS[id]?.name || id) + (owned ? ` ×${owned + 1}` : ""),
        enabled: viewerMayChooseBuff(),
        desc,
        keys: keyRows[i],
      };
    });
    const picker = buildSwipePicker({
      options,
      ariaLabel: "Comeback powers, swipe sideways",
      chooseAction: "buff_swipe_choose",
      chooseLabel: (opt) => `${opt.owned ? "Stack" : "Take"} ${opt.label}`,
      buildSlide(opt) {
        const face = document.createElement("span");
        face.className = "buff-card-face";
        face.innerHTML = `<span class="buff-name">${buffIcon(opt.id)} ${opt.label}</span>
          <span class="buff-desc">${opt.desc}</span>
          <span class="buff-keys" aria-label="Shortcuts"><kbd>${opt.keys.k1}</kbd><kbd>${opt.keys.k2}</kbd></span>`;
        return face;
      },
    });
    const syncBuff = () => {
      const selected = picker.getSelected();
      if (selected) {
        picker.choose.setAttribute("data-buff", selected.id);
        picker.choose.disabled = !viewerMayChooseBuff() || selected.enabled === false;
      }
    };
    picker.scroller.addEventListener("scroll", syncBuff, { passive: true });
    syncBuff();
    if (!viewerMayChooseBuff()) {
      picker.choose.disabled = true;
      picker.choose.setAttribute("aria-disabled", "true");
      picker.choose.style.pointerEvents = "none";
      picker.choose.textContent = "Waiting for loser";
      picker.root.classList.add("swipe-picker--spectator-only");
    }
    buffPicker = picker;
    btnWrap.appendChild(picker.root);
  }
  buffShortcutsAt = Date.now() + BUFF_SHORTCUT_DELAY_MS;
  const title = document.getElementById("buffPickTitle");
  const sub = document.getElementById("buffPickSub");
  const timerEl = document.getElementById("buffPickTimer");
  const name = loserIdx === 0 ? "Blue" : "Red";
  if (title) {
    title.textContent = viewerMayChooseBuff()
      ? `${name} lost — pick a comeback power`
      : `${name} lost — winner watches, only ${name} picks`;
  }
  localState.buffPickInputUnlocked = true;
  pendingBuffReplace = null;
  wrap.classList.remove("hidden");
  if (buffPickGateTimer != null) {
    clearInterval(buffPickGateTimer);
    buffPickGateTimer = null;
  }
  if (buffAutoPickTimer != null) {
    clearTimeout(buffAutoPickTimer);
    buffAutoPickTimer = null;
  }
  const botPicking = mode === "single" && loserIdx === 1;
  if (timerEl) timerEl.style.display = botPicking ? "" : "none";
  if (!botPicking) {
    if (sub) {
      sub.textContent = viewerMayChooseBuff()
        ? "Swipe a power, then Take. Take as long as you like."
        : `Waiting for ${name} to pick a power.`;
    }
    return;
  }
  localState.buffPickDeadline = Date.now() + BUFF_BOT_THINK_MS;
  const paintBuffCountdown = () => {
    if (!localState.buffPickActive) return;
    const msLeft = Math.max(0, (localState.buffPickDeadline || 0) - Date.now());
    const secondsLeft = Math.ceil(msLeft / 1000);
    if (timerEl) timerEl.textContent = String(secondsLeft);
    if (sub && !pendingBuffReplace) {
      sub.textContent =
        secondsLeft > 0
          ? `Only ${name} gets this power. Waiting ${secondsLeft}s.`
          : `Time is up. Only ${name} gets a power.`;
    }
    if (msLeft > 0) return;
    clearInterval(buffPickGateTimer);
    buffPickGateTimer = null;
    expireLocalBuffPick();
  };
  buffPickGateTimer = setInterval(paintBuffCountdown, 200);
  paintBuffCountdown();
}

function finishLocalRound() {
  const [p1, p2] = localState.players;
  const winner = localState.crownCeremony.winnerIdx;
  localState.crownCeremony = null;
  const loser = winner === 0 ? 1 : 0;
  const winnerHealth = localState.players[winner].health;
  const loserHealth = localState.players[loser].health;
  const matchOver =
    p1.score >= WINS_TO_END_MATCH || p2.score >= WINS_TO_END_MATCH;
  localState.roundResult = {
    winnerIdx: winner,
    loserIdx: loser,
    winnerHealth,
    loserHealth,
    winnerScore: localState.players[winner].score,
    loserScore: localState.players[loser].score,
  };
  if (mode === "single") adaptBotAfterRound(winner === 0, matchOver);
  if (matchOver) {
    showMatchOverPrompt();
    return;
  }
  localState.round += 1;
  localState.levelIndex = nextLevelIndex(localState.levelIndex);
  healPlayerToCap(p1);
  healPlayerToCap(p2);
  p1.x = 220;
  p2.x = 760;
  p1.facing = 1;
  p2.facing = -1;
  p1.onGround = p2.onGround = true;
  p1.jumpsUsed = p2.jumpsUsed = 0;
  p1.jumpedSinceLanding = p2.jumpedSinceLanding = false;
  playerPrevRenderX[0] = p1.x;
  playerPrevRenderX[1] = p2.x;
  p1.y = FLOOR_Y - PLAYER_BODY_H;
  p2.y = FLOOR_Y - PLAYER_BODY_H;
  p1.vx = p2.vx = p1.vy = p2.vy = 0;
  p1.knockLeft = p2.knockLeft = 0;
  p1.orbAmmo = playerAmmoMax(p1);
  p2.orbAmmo = playerAmmoMax(p2);
  p1.orbReadyAt = p2.orbReadyAt = 0;
  p1.suplexReadyAt = p2.suplexReadyAt = 0;
  p1.fireBreathing = false;
  p2.fireBreathing = false;
  p1.fireStartAt = 0;
  p2.fireStartAt = 0;
  p1.fireNextDamageAt = 0;
  p2.fireNextDamageAt = 0;
  p1.fireCooldownUntil = 0;
  p2.fireCooldownUntil = 0;
  p1.poisonUntil = 0;
  p2.poisonUntil = 0;
  p1.poisonNextTickAt = 0;
  p2.poisonNextTickAt = 0;
  p1.poisonTickDamage = 0;
  p2.poisonTickDamage = 0;
  p1.burnUntil = 0;
  p2.burnUntil = 0;
  p1.burnNextTickAt = 0;
  p2.burnNextTickAt = 0;
  if (p1.groundPound) p1.groundPoundUsesLeft = 2 + (p1.groundPoundStack || 0);
  if (p2.groundPound) p2.groundPoundUsesLeft = 2 + (p2.groundPoundStack || 0);
  if (p1.teleport) p1.teleportUsesLeft = 1 + (p1.teleportStack || 0);
  if (p2.teleport) p2.teleportUsesLeft = 1 + (p2.teleportStack || 0);
  if (p1.trapSeed) p1.trapSeedUsesLeft = 2 + Math.max(0, (p1.trapSeedTier || 1) - 1);
  if (p2.trapSeed) p2.trapSeedUsesLeft = 2 + Math.max(0, (p2.trapSeedTier || 1) - 1);
  localState.projectiles = [];
  localState.snakes = null;
  clearBowCharges();
  localState.buffPickLoser = loser;
  localState.buffPickActive = true;
  showBuffPickOverlay(loser);
}

function showMatchOverPrompt(waiting = false) {
  cancelAbilityKeyBinds();
  arcadeStep = "match_over";
  teardownRemapWizard();
  clearArcadeExtra();
  arcadeActionsEl.classList.remove("arcade-actions--char-pick");
  arcadeCardEl?.classList.remove("arcade-card--wide", "arcade-card--carousel");
  const winner = localState.roundResult?.winnerIdx;
  const winName = winner === 1 ? "Red" : "Blue";
  stepLabelEl.textContent = "Match over";
  arcadeTitleEl.textContent = `${winName} wins the match`;
  arcadeTextEl.textContent = waiting
    ? "Waiting for the other player to play again."
    : "Would you like to play again or return to the menu?";
  arcadeActionsEl.innerHTML = "";
  const again = document.createElement("button");
  again.type = "button";
  again.dataset.action = "match_again";
  again.textContent = "Play again";
  again.disabled = waiting;
  const menu = document.createElement("button");
  menu.type = "button";
  menu.dataset.action = "match_menu";
  menu.textContent = "Return to menu";
  arcadeActionsEl.append(again, menu);
  overlayEl.classList.remove("hidden");
}

function startNextLocalMatch() {
  const [p1, p2] = localState.players;
  localState.round = 1;
  p1.score = 0;
  p2.score = 0;
  localState.roundResult = null;
  clearCombatBuffsFromPlayers();
  syncRedThousandHpAfterLocalReset();
  grantLocalStartingAbilities();
  applyPendingCheatWinHp();
  localState.levelIndex = nextLevelIndex(localState.levelIndex);
  healPlayerToCap(p1);
  healPlayerToCap(p2);
  p1.x = 220;
  p2.x = 760;
  p1.facing = 1;
  p2.facing = -1;
  p1.onGround = p2.onGround = true;
  p1.jumpsUsed = p2.jumpsUsed = 0;
  p1.jumpedSinceLanding = p2.jumpedSinceLanding = false;
  playerPrevRenderX[0] = p1.x;
  playerPrevRenderX[1] = p2.x;
  p1.y = FLOOR_Y - PLAYER_BODY_H;
  p2.y = FLOOR_Y - PLAYER_BODY_H;
  p1.vx = p2.vx = p1.vy = p2.vy = 0;
  p1.knockLeft = p2.knockLeft = 0;
  p1.orbAmmo = playerAmmoMax(p1);
  p2.orbAmmo = playerAmmoMax(p2);
  p1.orbReadyAt = p2.orbReadyAt = 0;
  p1.suplexReadyAt = p2.suplexReadyAt = 0;
  p1.fireBreathing = false;
  p2.fireBreathing = false;
  p1.fireStartAt = 0;
  p2.fireStartAt = 0;
  p1.fireNextDamageAt = 0;
  p2.fireNextDamageAt = 0;
  p1.fireCooldownUntil = 0;
  p2.fireCooldownUntil = 0;
  p1.poisonUntil = 0;
  p2.poisonUntil = 0;
  p1.poisonNextTickAt = 0;
  p2.poisonNextTickAt = 0;
  p1.poisonTickDamage = 0;
  p2.poisonTickDamage = 0;
  p1.burnUntil = 0;
  p2.burnUntil = 0;
  p1.burnNextTickAt = 0;
  p2.burnNextTickAt = 0;
  if (p1.groundPound) p1.groundPoundUsesLeft = 2 + (p1.groundPoundStack || 0);
  if (p2.groundPound) p2.groundPoundUsesLeft = 2 + (p2.groundPoundStack || 0);
  if (p1.teleport) p1.teleportUsesLeft = 1 + (p1.teleportStack || 0);
  if (p2.teleport) p2.teleportUsesLeft = 1 + (p2.teleportStack || 0);
  if (p1.trapSeed) p1.trapSeedUsesLeft = 2 + Math.max(0, (p1.trapSeedTier || 1) - 1);
  if (p2.trapSeed) p2.trapSeedUsesLeft = 2 + Math.max(0, (p2.trapSeedTier || 1) - 1);
  localState.projectiles = [];
  localState.snakes = null;
  clearBowCharges();
  localState.buffPickActive = false;
  hideBuffPickOverlay();
  hideArcadeOverlay();
  startLocalRoundCountdown();
}

function returnToMenuFromMatch() {
  if (mode === "online") leaveOnline();
  else localReset();
  mode = "single";
  setArcadeStep("mode");
}

function startCrownCeremony(winnerIdx) {
  const now = Date.now();
  localState.crownCeremony = { winnerIdx, kept: crownHolderIdx() === winnerIdx, startedAt: now };
  const winner = localState.players[winnerIdx];
  winner.score += 1;
  const winName = winnerIdx === 0 ? "Blue" : "Red";
  showBanner(winner.score >= WINS_TO_END_MATCH ? `${winName} wins the match!` : `${winName} wins round`, CROWN_CEREMONY_MS);
  if (mode === "single" && winnerIdx === 0 && winner.score >= WINS_TO_END_MATCH) {
    awardMatchWinLevels();
    localState.crownCeremony.leveledUp = true;
  }
  roundIntermissionStartAt = 0;
  roundLockUntil = now + CROWN_CEREMONY_MS + 1000;
  localState.suplex = null;
  localState.projectiles = [];
  clearBowCharges();
  localState.players.forEach((p, i) => {
    p.vx = 0;
    p.knockLeft = 0;
    p.fireBreathing = false;
    p.freezeRootUntil = 0;
    p.stunUntil = 0;
    p.coilUntil = 0;
    p.coilReadyAt = 0;
    visualState[i].charging = false;
  });
}

function updateCrownCeremony() {
  for (const p of localState.players) {
    if (p.onGround && p.vy >= 0) continue;
    const previousBottom = p.y + PLAYER_BODY_H;
    p.vy += GRAVITY;
    p.y += p.vy;
    let floor = FLOOR_Y;
    for (const plat of currentPlatforms()) {
      const insideX = p.x + PLAYER_BODY_W > plat.x && p.x < plat.x + plat.w;
      if (insideX && previousBottom <= plat.y && plat.y < floor) floor = plat.y;
    }
    if (p.vy >= 0 && p.y + PLAYER_BODY_H >= floor) {
      p.y = floor - PLAYER_BODY_H;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
    }
  }
  if (Date.now() - localState.crownCeremony.startedAt >= CROWN_CEREMONY_MS) finishLocalRound();
}

/**
 * Adaptive computer opponent. `base` is the starting skill (0-1) and `min`/`max`
 * bound how far it can adapt. Adaptation lives in memory only and resets every match.
 */
const BOT_LEVELS = {
  easy: { label: "Easy", desc: "Slower and forgiving.", base: 0.2, min: 0, max: 0.4 },
  medium: { label: "Medium", desc: "A fair fight.", base: 0.5, min: 0.3, max: 0.7 },
  hard: { label: "Hard", desc: "Fast, aggressive, and dodges.", base: 0.8, min: 0.6, max: 1 },
};
let botLevel = "medium";
let bot = null;

function resetBotAdaptation() {
  bot = {
    skill: BOT_LEVELS[botLevel].base,
    nextThinkAt: 0,
    nextAttackAt: 0,
    nextOrbAt: 0,
    moveDir: 0,
    moveScale: 1,
    dodged: new WeakSet(),
    lastSwingSeen: 0,
  };
}
resetBotAdaptation();

/** Skill for this moment: the match-long skill nudged by who is ahead in the current round. */
function botSkillNow() {
  const lvl = BOT_LEVELS[botLevel];
  const [human, cpu] = localState.players;
  const lead = clamp(human.health / playerMaxHp(human) - cpu.health / playerMaxHp(cpu), -1, 1);
  return clamp(bot.skill + lead * 0.25, lvl.min, lvl.max);
}

function botAdaptTrend() {
  const diff = botSkillNow() - BOT_LEVELS[botLevel].base;
  if (diff > 0.04) return "getting tougher";
  if (diff < -0.04) return "easing off";
  return "";
}

function adaptBotAfterRound(humanWon, matchOver) {
  const lvl = BOT_LEVELS[botLevel];
  const skill = clamp(bot.skill + (humanWon ? 0.07 : -0.07), lvl.min, lvl.max);
  resetBotAdaptation();
  if (!matchOver) bot.skill = skill;
}

function botJump(p) {
  if (!p.infiniteJumps && !p.onGround && (p.jumpsUsed || 0) >= 2) return;
  p.vy = JUMP_VELOCITY * (p.infiniteJumps ? 1 + 0.06 * (p.skyJumpStacks || 0) : 1);
  p.jumpedSinceLanding = true;
  p.onGround = false;
  p.jumpsUsed = (p.jumpsUsed || 0) + 1;
}

function platformUnder(p, platforms) {
  return platforms.find((pl) => Math.abs(pl.y - (p.y + PLAYER_BODY_H)) < 2 && p.x + PLAYER_BODY_W > pl.x && p.x < pl.x + pl.w) || null;
}

/** Next platform to hop onto when the player's platform is too high to reach directly. */
function botClimbStep(cpu, human, platforms) {
  const goal = platformUnder(human, platforms);
  const from = platformUnder(cpu, platforms);
  const maxRise = 180;
  if (!goal || goal === from || cpu.y + PLAYER_BODY_H - goal.y <= maxRise) return null;
  const gap = (a, b) => (!a || !b ? 0 : Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)));
  const queue = [{ at: from, first: null }];
  const seen = new Set([from]);
  while (queue.length) {
    const { at, first } = queue.shift();
    for (const next of platforms) {
      if (seen.has(next) || (at ? at.y : FLOOR_Y) - next.y > maxRise || gap(at, next) > 100) continue;
      if (next === goal) return first;
      seen.add(next);
      queue.push({ at: next, first: first || next });
    }
  }
  return null;
}

function updateBot(human, cpu, moveSpeed, rooted, now) {
  const skill = botSkillNow();
  const lerp = (weak, strong) => weak + (strong - weak) * skill;
  const v = visualState[1];
  const d = human.x - cpu.x;
  const dist = Math.abs(d);
  const toward = d >= 0 ? 1 : -1;
  const dy = human.y - cpu.y;
  const level = Math.abs(dy) < PLAYER_BODY_H && !platformBlocksHit(cpu, human);
  const bow = hasBow(1);
  const stats = staffSwingStats(weaponStatsForId(selectedWeaponForPlayer(1, cpu)));
  const reach = AddonCatalog.meleeReach(cpu, stats);
  const ready = now >= (v.nextMeleeAt || 0);

  if (now >= bot.nextThinkAt) {
    bot.nextThinkAt = now + lerp(450, 90);
    const preferred = bow ? 260 : reach * lerp(1.05, 0.8);
    bot.moveScale = lerp(0.55, 1);
    if (dist > preferred) bot.moveDir = toward;
    else if (bow && dist < 140 && skill > 0.4) bot.moveDir = -toward;
    else if (!bow && !ready && dist < reach + 20 && Math.random() < skill * 0.6) bot.moveDir = -toward;
    else bot.moveDir = 0;
    if (dy >= PLAYER_BODY_H && human.onGround && cpu.onGround) {
      // Stuck on a platform above the player: walk off the edge nearest to them.
      const plat = currentPlatforms().find(
        (pl) => Math.abs(pl.y - (cpu.y + PLAYER_BODY_H)) < 2 && cpu.x + PLAYER_BODY_W > pl.x && cpu.x < pl.x + pl.w
      );
      if (plat) {
        const canLeft = plat.x - PLAYER_BODY_W >= clampPlayerX(0);
        const canRight = plat.x + plat.w <= clampPlayerX(VIEW_W);
        const goLeft = !canRight || (canLeft && human.x < plat.x + plat.w / 2);
        bot.moveDir = goLeft ? -1 : 1;
      }
    }
    if (cpu.onGround) bot.climbTo = dy < -PLAYER_BODY_H && human.onGround ? botClimbStep(cpu, human, currentPlatforms()) : null;
    if (!rooted) {
      const humanAbove = dy < -PLAYER_BODY_H && human.onGround;
      if (bot.climbTo && cpu.onGround) {
        const stepX = clamp(cpu.x, bot.climbTo.x + 10, bot.climbTo.x + bot.climbTo.w - PLAYER_BODY_W - 10);
        bot.moveDir = Math.abs(stepX - cpu.x) > 4 ? Math.sign(stepX - cpu.x) : 0;
        if (Math.abs(stepX - cpu.x) < 60 && Math.random() < lerp(0.5, 0.9)) botJump(cpu);
      } else if (humanAbove && dist < 260 && cpu.onGround && Math.random() < lerp(0.3, 0.8)) botJump(cpu);
      else if (cpu.onGround && Math.random() < 0.03) botJump(cpu);
    }
  }

  if (bot.climbTo && !cpu.onGround) {
    const stepX = clamp(cpu.x, bot.climbTo.x + 10, bot.climbTo.x + bot.climbTo.w - PLAYER_BODY_W - 10);
    bot.moveDir = Math.abs(stepX - cpu.x) > 4 ? Math.sign(stepX - cpu.x) : 0;
  }
  // Follow up with a second jump near the top of the first when the target is still higher.
  const climbLeft = bot.climbTo ? cpu.y + PLAYER_BODY_H - bot.climbTo.y > -10 : dy < 0 && human.onGround;
  if (!rooted && !cpu.onGround && cpu.jumpsUsed === 1 && cpu.vy > -3 && climbLeft) botJump(cpu);

  if (!rooted && cpu.onGround) {
    // Dodge incoming shots, deciding once per shot.
    for (const shot of localState.projectiles) {
      if (shot.target !== 1 || !shot.vx || bot.dodged.has(shot)) continue;
      const gap = (cpu.x - shot.x) * Math.sign(shot.vx);
      if (gap < 0 || gap > 150 || Math.abs(shot.y - (cpu.y + 15)) > 30) continue;
      bot.dodged.add(shot);
      if (Math.random() < lerp(0.03, 0.7)) botJump(cpu);
    }
  }
  const hv = visualState[0];
  if (hv.attackStartAt !== bot.lastSwingSeen) {
    bot.lastSwingSeen = hv.attackStartAt;
    if (!rooted && !ready && dist < 90 && Math.random() < skill * 0.5) {
      bot.moveDir = -toward;
      bot.nextThinkAt = now + 250;
    }
  }

  const target = rooted ? 0 : bot.moveDir * moveSpeed * bot.moveScale;
  cpu.vx += (target - cpu.vx) * (target === 0 ? MOVE_ACCEL : MOVE_ACCEL * 0.88);
  if (target === 0 && Math.abs(cpu.vx) < MOVE_VX_SNAP) cpu.vx = 0;
  cpu.facing = toward;

  if (cpu.suplex && now >= (bot.nextSuplexTryAt || 0) && AddonCatalog.canSuplex(cpu, human, PLAYER_BODY_H, now)) {
    bot.nextSuplexTryAt = now + 1000;
    if (Math.random() < lerp(0.2, 0.8) && triggerSuplexLocal(1)) {
      bot.nextAttackAt = now + 1200;
      return;
    }
  }
  if (!bow && ready && localState.snakes && now >= (bot.nextSnakeTryAt || 0)) {
    const cx = cpu.x + PLAYER_BODY_W / 2;
    const threat = AddonCatalog.liveSnakes(localState.snakes).some(
      (s) => s.state === "crawl" && Math.abs(s.y - (cpu.y + PLAYER_BODY_H)) < 2 && (s.x - cx) * toward > 0 && (s.x - cx) * toward < reach + 30
    );
    if (threat) {
      bot.nextSnakeTryAt = now + 800;
      if (Math.random() < lerp(0.2, 0.8)) doMelee(1);
    }
  }
  if (bow) {
    const homing = AddonCatalog.buffStacks(cpu, "homingArrows") ? 2.5 + AddonCatalog.buffStacks(cpu, "homingArrows") : 0;
    const canAim = level || (homing > 0 && Math.abs(dy) < (dist / 12) * homing && !platformBlocksHit(cpu, human));
    if (v.bowChargeStart) {
      if (now - v.bowChargeStart >= v.botBowHoldMs && (canAim || now - v.bowChargeStart > 6000)) {
        releaseAttack(1);
        bot.nextAttackAt = now + lerp(1800, 500);
      }
    } else if (canAim && now >= bot.nextAttackAt && canChargeBow(1)) {
      v.botBowHoldMs = lerp(400, 2500) * (0.6 + Math.random() * 0.6);
      pressAttack(1);
    }
  } else if (ready && level && now >= bot.nextAttackAt && dist <= reach + lerp(22, 0)) {
    if (doMelee(1)) bot.nextAttackAt = now + lerp(1300, 250) * (0.7 + Math.random() * 0.6);
  }

  const ammo = cpu.orbAmmo != null ? cpu.orbAmmo : playerAmmoMax(cpu);
  if (!bot.nextOrbAt) bot.nextOrbAt = now + lerp(3500, 1200);
  if (ammo >= 1 && !orbOnCooldown(cpu) && dist > 140 && level && now >= bot.nextOrbAt) {
    cpu.chargeStartAt = now - CHARGE_SCALE_MS * lerp(0.1, 0.6);
    fireProjectile(1);
    bot.nextOrbAt = now + lerp(5000, 1800) * (0.7 + Math.random() * 0.6);
  }
}

function updateLocalGame() {
  if (mode === "online" || localGamePaused()) return;
  if (!overlayEl.classList.contains("hidden")) return;
  if (localState.buffPickActive) return;
  if (localState.crownCeremony) {
    updateCrownCeremony();
    return;
  }
  if (Date.now() < roundLockUntil) return;

  // Guard against missed keyup when focus changes.
  const now = Date.now();
  for (const p of localState.players) {
    const maxAmmo = playerAmmoMax(p);
    const ammo = p.orbAmmo != null ? p.orbAmmo : maxAmmo;
    if (ammo >= maxAmmo) continue;
    const lastShotAt = p.lastShotAt || 0;
    if (now - lastShotAt >= AMMO_RELOAD_IDLE_MS) {
      p.orbAmmo = maxAmmo;
      p.lastShotAt = now;
    }
  }
  const b0 = keyBindings.p0;
  const b1 = keyBindings.p1;
  if (!keys.has(p0FireKey()) && !touchPads[0].orb) visualState[0].charging = false;
  if (!keys.has(p1FireKey()) && !(mode === "multi" && touchPads[1].orb)) visualState[1].charging = false;
  if (!keys.has(b0.melee) && !touchPads[0].attack) visualState[0].bowChargeStart = 0;
  if (mode === "multi" && !keys.has(b1.melee) && !touchPads[1].attack) visualState[1].bowChargeStart = 0;

  const p1 = localState.players[0];
  const p2 = localState.players[1];
  if (p1.fireBreathing && playerInEnemyFire(0)) stopFireBreathLocal(0);
  if (p2.fireBreathing && playerInEnemyFire(1)) stopFireBreathLocal(1);
  if (p1.fireBreathing && now - (p1.fireStartAt || now) >= FIRE_BREATH_MAX_HOLD_MS) stopFireBreathLocal(0);
  if (p2.fireBreathing && now - (p2.fireStartAt || now) >= FIRE_BREATH_MAX_HOLD_MS) stopFireBreathLocal(1);
  const p1Rooted = (p1.freezeRootUntil || 0) > now || AddonCatalog.isStunned(p1, now) || AddonCatalog.isCoiled(p1, now);
  const p2Rooted = (p2.freezeRootUntil || 0) > now || AddonCatalog.isStunned(p2, now) || AddonCatalog.isCoiled(p2, now);
  if (p1Rooted) p1.vx = p1.knockLeft = 0;
  if (p2Rooted) p2.vx = p2.knockLeft = 0;
  const p1InputLeft = keys.has(b0.left) || touchPads[0].left;
  const p1InputRight = keys.has(b0.right) || touchPads[0].right;
  const p2InputLeft = mode === "multi" ? keys.has(b1.left) || touchPads[1].left : false;
  const p2InputRight = mode === "multi" ? keys.has(b1.right) || touchPads[1].right : false;
  if (p1InputLeft !== p1InputRight && !AddonCatalog.isStunned(p1, now)) p1.facing = p1InputRight ? 1 : -1;
  if (p2InputLeft !== p2InputRight && !AddonCatalog.isStunned(p2, now)) p2.facing = p2InputRight ? 1 : -1;
  const p1Left = !p1Rooted && p1InputLeft;
  const p1Right = !p1Rooted && p1InputRight;
  const p2Left = !p2Rooted && p2InputLeft;
  const p2Right = !p2Rooted && p2InputRight;
  const p1MoveSpeed = MOVE_SPEED * (playerInEnemyFire(0) ? FIRE_BREATH_SLOW_MULT : 1);
  const p2MoveSpeed = MOVE_SPEED * (playerInEnemyFire(1) ? FIRE_BREATH_SLOW_MULT : 1);
  const p1HpMax = playerMaxHp(p1);
  const p2HpMax = playerMaxHp(p2);
  const p1SecondWindActive = !!p1.secondWind && p1HpMax > 0 && (p1.health ?? p1HpMax) / p1HpMax <= SECOND_WIND_HP_THRESHOLD;
  const p2SecondWindActive = !!p2.secondWind && p2HpMax > 0 && (p2.health ?? p2HpMax) / p2HpMax <= SECOND_WIND_HP_THRESHOLD;
  const p1SwSpeed = p1SecondWindActive
    ? 1 + SECOND_WIND_SPEED_BONUS + Math.max(0, (p1.secondWindTier || 1) - 1) * SECOND_WIND_STACK_BONUS
    : 1;
  const p2SwSpeed = p2SecondWindActive
    ? 1 + SECOND_WIND_SPEED_BONUS + Math.max(0, (p2.secondWindTier || 1) - 1) * SECOND_WIND_STACK_BONUS
    : 1;
  const p1MoveSpeedFinal = p1MoveSpeed * p1SwSpeed;
  const p2MoveSpeedFinal = p2MoveSpeed * p2SwSpeed;

  const target1 = p1Left === p1Right ? 0 : p1Left ? -p1MoveSpeedFinal : p1MoveSpeedFinal;
  const ax1 = Math.abs(target1) < 0.01 ? MOVE_STOP_ACCEL : MOVE_ACCEL;
  p1.vx += (target1 - p1.vx) * ax1;
  if (Math.abs(target1) < 0.01 && Math.abs(p1.vx) < MOVE_VX_SNAP) p1.vx = 0;
  if (Math.abs(target1) > 0.01) p1.facing = target1 > 0 ? 1 : -1;

  if (localState.suplex) {
    const { idx } = localState.suplex;
    if (AddonCatalog.stepSuplex(localState.suplex, localState.players[idx], localState.players[1 - idx], now)) {
      localState.suplex = null;
      triggerScreenShake(320, 10);
    }
  }
  if (mode === "multi") {
    const target2 = p2Left === p2Right ? 0 : p2Left ? -p2MoveSpeedFinal : p2MoveSpeedFinal;
    const ax2 = Math.abs(target2) < 0.01 ? MOVE_STOP_ACCEL : MOVE_ACCEL;
    p2.vx += (target2 - p2.vx) * ax2;
    if (Math.abs(target2) < 0.01 && Math.abs(p2.vx) < MOVE_VX_SNAP) p2.vx = 0;
    if (Math.abs(target2) > 0.01) p2.facing = target2 > 0 ? 1 : -1;
  } else if (!localState.suplex) {
    updateBot(p1, p2, p2MoveSpeedFinal, p2Rooted, now);
  }

  for (let pi = 0; pi < localState.players.length; pi += 1) {
    if (localState.suplex) break;
    const p = localState.players[pi];
    const wasOnGround = !!p.onGround;
    const previousBottom = p.y + PLAYER_BODY_H;
    p.vy += GRAVITY * AddonCatalog.gravityMult(p);
    let push = 0;
    if (p.knockLeft) {
      push = Math.abs(p.knockLeft) < 1 ? p.knockLeft : p.knockLeft * 0.4;
      p.knockLeft -= push;
    }
    p.x = clampPlayerX(p.x + p.vx + push);
    p.y += p.vy;
    AddonCatalog.clampToCeiling(p);
    const bottom = p.y + PLAYER_BODY_H;
    let landed = false;

    if (p.vy >= 0) {
      const plats = [...currentPlatforms()].sort((a, b) => a.y - b.y);
      for (const plat of plats) {
        const crossed = previousBottom <= plat.y && bottom >= plat.y;
        const insideX = p.x + PLAYER_BODY_W > plat.x && p.x < plat.x + plat.w;
        if (crossed && insideX) {
          p.y = plat.y - PLAYER_BODY_H;
          p.vy = 0;
          p.onGround = true;
          p.jumpsUsed = 0;
          landed = true;
          break;
        }
      }
    }

    if (!landed && bottom >= FLOOR_Y) {
      p.y = FLOOR_Y - PLAYER_BODY_H;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
    } else if (!landed) {
      p.onGround = false;
    }
    if (!wasOnGround && p.onGround && p.heavyLanding && p.jumpedSinceLanding) {
      const enemyIdx = 1 - pi;
      const landCx = p.x + PLAYER_BODY_W / 2;
      AddonCatalog.killSnakesIn(localState.snakes, { x: landCx - HEAVY_LANDING_RANGE, y: p.y - 40, w: HEAVY_LANDING_RANGE * 2, h: PLAYER_BODY_H + 80 }, currentPlatforms(), bodyRect(p));
      const enemy = localState.players[enemyIdx];
      const tier = p.heavyLandingTier || 1;
      triggerScreenShake(
        HEAVY_LANDING_SHAKE_MS + Math.max(0, tier - 1) * 35,
        HEAVY_LANDING_SHAKE_AMPLITUDE + Math.max(0, tier - 1) * 1.5
      );
      if (AddonCatalog.heavyLandingHits(p, enemy, HEAVY_LANDING_RANGE) && !platformBlocksHit(p, enemy)) {
        const dmg = HEAVY_LANDING_DAMAGE + Math.max(0, tier - 1) * HEAVY_LANDING_STACK_BONUS;
        enemy.health = clamp(enemy.health - dmg, 0, playerMaxHp(enemy));
        enemy.vy = Math.min(enemy.vy || 0, HEAVY_LANDING_UPWARD_VY);
        enemy.jumpedSinceLanding = false;
        enemy.onGround = false;
        enemy.jumpsUsed = Math.max(enemy.jumpsUsed || 0, 1);
      }
    }
  }

  processMeleeSwordHits();
  processFireBreathDamage();
  processPoisonDamage();
  processBurnDamage();

  localState.projectiles.forEach((shot) => {
    if ((shot.dormantUntil || 0) > Date.now()) return;
    if (shot.arrow) {
      updateArrow(shot);
      return;
    }
    if (shot.trapSeedSpot) {
      if ((shot.expiresAt || 0) <= Date.now()) {
        shot.dead = true;
        return;
      }
      const target = localState.players[shot.target];
      if (!target || (shot.armedAt || 0) > now) return;
      const hit = rectsOverlap(
        { x: shot.x, y: shot.y, w: shot.w, h: shot.h },
        { x: target.x, y: target.y, w: PLAYER_BODY_W, h: PLAYER_BODY_H }
      );
      if (hit) {
        AddonCatalog.applyPoison(target, now, TRAP_SEED_POISON_DURATION_MS, TRAP_SEED_POISON_TICK_MS, TRAP_SEED_POISON_TICK_DAMAGE);
        shot.dead = true;
      }
      return;
    }
    if (shot.venom && shot.expiresAt <= now) {
      shot.dead = true;
      return;
    }
    shot.x += shot.vx;
    shot.y += shot.vy ?? 0;
    const shotRect = { x: shot.x, y: shot.y, w: shot.w, h: shot.h };
    for (const plat of currentPlatforms()) {
      if (rectsOverlap(shotRect, plat)) {
        if ((shot.ricochetLeft || 0) > 0) {
          shot.ricochetLeft -= 1;
          if (Math.abs(shot.vy || 0) > 0.2) shot.vy = -(shot.vy || 0);
          else shot.vx = -(shot.vx || 0);
          shot.x += shot.vx * 0.8;
          shot.y += (shot.vy || 0) * 0.8;
        } else {
          shot.dead = true;
        }
        break;
      }
    }
    if (shot.dead) return;
    const target = localState.players[shot.target];
    if (AddonCatalog.shootSnake(localState.snakes, shot, bodyRect(target))) {
      shot.dead = true;
      return;
    }
    const hit = rectsOverlap(shotRect, {
      x: target.x,
      y: target.y,
      w: PLAYER_BODY_W,
      h: PLAYER_BODY_H,
    });
    if (hit) {
      target.health = clamp(target.health - shot.damage, 0, playerMaxHp(target));
      if (shot.fireBurst) {
        applyBurnToPlayer(target, Date.now());
      }
      if (shot.freezeRootMs) {
        target.freezeRootUntil = Math.max(target.freezeRootUntil || 0, Date.now() + shot.freezeRootMs);
        target.vx = 0;
        target.knockLeft = 0;
      }
      shot.dead = true;
    }
    if (shot.x < 0 || shot.x + shot.w > VIEW_W) {
      if ((shot.ricochetLeft || 0) > 0) {
        shot.ricochetLeft -= 1;
        shot.vx = -(shot.vx || 0);
        shot.x = clamp(shot.x, 0, VIEW_W - shot.w);
      } else {
        shot.dead = true;
      }
    }
    if (shot.y < -80 || shot.y > VIEW_H + 40) {
      shot.dead = true;
    }
  });
  localState.projectiles = localState.projectiles.filter((s) => !s.dead);

  if (onSnakeLevel()) {
    localState.snakes = localState.snakes || AddonCatalog.createSnakes();
    const before = localState.snakes.elapsedMs;
    // Fighters caught in a suplex can't fight back, so snakes leave them alone.
    AddonCatalog.stepSnakes(localState.snakes, PHYSICS_STEP_MS, localState.suplex ? [] : localState.players, currentPlatforms(), {
      bodyW: PLAYER_BODY_W, bodyH: PLAYER_BODY_H, floorY: FLOOR_Y, viewW: VIEW_W, maxHp: playerMaxHp,
    });
    if (before < AddonCatalog.SNAKE_DELAY_MS && localState.snakes.elapsedMs >= AddonCatalog.SNAKE_DELAY_MS && AddonCatalog.liveSnakes(localState.snakes).length) showBanner("The snakes are dropping!", 2000);
  }

  if (p1.health <= 0 || p2.health <= 0) startCrownCeremony(p1.health <= 0 ? 1 : 0);
}

async function api(path, method = "GET", body) {
  if (
    ACCOUNT_AUTH_DISABLED &&
    (path === "/api/profile" || path === "/api/friends" || path === "/api/friends/invite")
  ) {
    if (method === "GET" && path === "/api/friends") return { friends: [] };
    if (method === "GET" && path === "/api/profile") return { username: "", email: "" };
    return { ok: false };
  }
  const headers = { "Content-Type": "application/json" };
  if (profile.token) headers.Authorization = `Bearer ${profile.token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function renderFriends() {
  const list = document.getElementById("friendsList");
  list.innerHTML = "";
  profile.friends.forEach((friend) => {
    const li = document.createElement("li");
    li.textContent = friend.username;
    list.appendChild(li);
  });
}

async function loadProfileFromServer() {
  if (ACCOUNT_AUTH_DISABLED) return;
  if (!profile.token) return;
  try {
    const user = await api("/api/profile");
    profile.username = user.username;
    profile.email = user.email || "";
    const friends = await api("/api/friends");
    profile.friends = friends.friends;
    document.getElementById("authStatus").textContent = "Authenticated.";
  } catch {
    profile.token = "";
    localStorage.removeItem(authTokenKey);
  }
}

function gameServerOrigin() {
  if (typeof window === "undefined") return "";
  const origin = window.DOUBLEDOOF_SERVER || window.BATDUEL_SERVER || "";
  return origin ? String(origin).replace(/\/$/, "") : "";
}

/** Leaves any online match so its updates can't leak into the next game. */
function leaveOnline() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
  roomId = null;
  pendingInvites = [];
  lobbyRoster = [];
  myShareName = "";
  myLobbyUserId = "";
  cancelAbilityKeyBinds();
  resetInputState();
  localReset();
}

function cancelAbilityKeyBinds() {
  for (const [state, finish] of [
    [fireBindState, finishFireBreathKeyBind],
    [groundPoundBindState, finishGroundPoundKeyBind],
    [teleportBindState, finishTeleportKeyBind],
  ]) {
    if (!state.active) continue;
    state.onDone = null;
    finish();
  }
}

/** Server clock minus local clock, so timers work even when a device's clock is off. */
let serverClockOffset = null;
const SYNCED_TIME_FIELDS = [
  "lockUntil", "intermissionStartedAt", "poisonUntil", "burnUntil", "burnNextTickAt", "freezeRootUntil", "stunUntil", "coilUntil",
  "fireStartAt", "chargeStartAt", "orbReadyAt", "suplexReadyAt", "startedAt", "spawnedAt", "expiresAt", "dormantUntil", "freezeTriangleUntil",
];

function toLocalClock(obj) {
  for (const f of SYNCED_TIME_FIELDS) if (obj[f] > 0) obj[f] -= serverClockOffset;
  return obj;
}

function setupSocket() {
  leaveOnline();
  serverClockOffset = null;
  if (socket) socket.disconnect();
  pendingInvites = [];
  lobbyRoster = [];
  myShareName = "…";
  myLobbyUserId = "";
  arcadeStep = "online_lobby";
  renderOnlineLobby();
  const origin = gameServerOrigin();
  socket = origin ? io(origin) : io();

  socket.on("connect", () => {
    roomId = null;
    serverClockOffset = null;
    cancelAbilityKeyBinds();
    localReset();
    setMatchStatus("Online — pick someone to challenge or host a match.");
    socket.emit("lobby:list");
    setArcadeStep("online_lobby");
  });

  socket.on("lobby:players", (list) => {
    lobbyRoster = Array.isArray(list) ? list : [];
    refreshOnlineLobbyIfOpen();
  });

  socket.on("lobby:self", (me) => {
    myShareName = me.shareName || "";
    myLobbyUserId = me.userId || "";
    refreshOnlineLobbyIfOpen();
  });

  socket.on("invite:incoming", (inv) => {
    pendingInvites = pendingInvites.filter((x) => x.roomId !== inv.roomId);
    pendingInvites.push({
      roomId: inv.roomId,
      fromShareName: inv.fromShareName,
      fromUserId: inv.fromUserId,
    });
    if (arcadeStep === "online_lobby") {
      refreshOnlineLobbyIfOpen();
      showBanner(`Invite from ${inv.fromShareName}`);
    } else {
      const ok = window.confirm(`${inv.fromShareName} invited you to a match. Accept?`);
      if (ok) {
        socket.emit("invite:accept", { roomId: inv.roomId });
      }
      pendingInvites = pendingInvites.filter((x) => x.roomId !== inv.roomId);
    }
  });

  socket.on("connect_error", (err) => {
    showBanner(err.message || "Could not connect to game server");
  });

  socket.on("game:error", (p) => {
    showBanner(p.message || "Something went wrong", 2500);
  });

  socket.on("match:start", (payload) => {
    roomId = payload.roomId;
    arcadeStep = "in_match";
    playerIndex = payload.playerIndex;
    socket.emit("match:join", { roomId });
    mode = "online";
    clearBowCharges();
    visualState.forEach((v) => { v.lastMeleeSeen = undefined; });
    socket.emit("match:input", onlineInputPayload(null, {}));
    if (cheatBlueMeleeBurstPendingOnlineHits > 0) {
      socket.emit("cheat:blue_melee_burst", { hits: cheatBlueMeleeBurstPendingOnlineHits });
      cheatBlueMeleeBurstPendingOnlineHits = 0;
    }
    if (cheatWinPendingHp > 0) {
      socket.emit("cheat:win_hp", { hp: cheatWinPendingHp });
      cheatWinPendingHp = 0;
    }
    showBanner(playerIndex === 0 ? "You’re blue (host)" : "You’re red — fight!");
    setMatchStatus(`Online · ${roomId.slice(0, 8)}…`);
    hideArcadeOverlay();
  });

  socket.on("match:countdown", ({ seconds }) => {
    hideArcadeOverlay();
    const s = Number.isFinite(seconds) ? seconds : 3;
    const now = Date.now();
    localState.intermissionStartedAt = now;
    localState.lockUntil = now + s * 1000;
    setMatchStatus(`Opponent joined. Starting in ${s}...`);
  });

  socket.on("match:opponent_left", () => {
    if (arcadeStep === "match_over") {
      hideArcadeOverlay();
      arcadeStep = "in_match";
    }
    showBanner("Opponent left. Waiting for a new player.", 3000);
    setMatchStatus("Opponent left. Waiting for join by your code.");
  });

  socket.on("match:state", (state) => {
    if (!roomId) return;
    if (Number.isFinite(state.serverNow)) {
      const sample = state.serverNow - Date.now();
      // The largest sample had the least network delay; drift slowly to follow clock changes.
      serverClockOffset = serverClockOffset == null ? sample : Math.max(sample, serverClockOffset - 1);
      toLocalClock(state);
      (state.players || []).forEach(toLocalClock);
      (state.projectiles || []).forEach(toLocalClock);
      if (state.suplex) toLocalClock(state.suplex);
    }
    let crownCeremony = null;
    if (state.crownCeremony) {
      crownCeremony = localState.crownCeremony || {
        winnerIdx: state.crownCeremony.winnerIdx,
        kept: !!state.crownCeremony.kept,
        startedAt: Date.now() - (state.crownCeremony.elapsedMs || 0),
      };
      if (!localState.crownCeremony) {
        const winName = crownCeremony.winnerIdx === 0 ? "Blue" : "Red";
        const won = (state.players?.[crownCeremony.winnerIdx]?.score || 0) >= WINS_TO_END_MATCH;
        showBanner(won ? `${winName} wins the match!` : `${winName} wins round`, CROWN_CEREMONY_MS);
        // Beating the empty slot while waiting for an opponent earns nothing.
        if (won && crownCeremony.winnerIdx === playerIndex && state.players?.[1 - playerIndex]?.id) {
          awardMatchWinLevels();
          crownCeremony.leveledUp = true;
        }
      }
    }
    if (localState.suplex && !state.suplex) triggerScreenShake(320, 10);
    if ((localState.snakes?.elapsedMs || 0) < AddonCatalog.SNAKE_DELAY_MS && (state.snakes?.elapsedMs || 0) >= AddonCatalog.SNAKE_DELAY_MS && AddonCatalog.liveSnakes(state.snakes).length) {
      showBanner("The snakes are dropping!", 2000);
    }
    localState = {
      ...localState,
      suplex: state.suplex || null,
      round: state.round,
      players: state.players || [],
      projectiles: state.projectiles || [],
      snakes: state.snakes || null,
      lockUntil: state.lockUntil ?? 0,
      intermissionStartedAt: state.intermissionStartedAt ?? 0,
      buffPickActive: !!state.buffPickActive,
      buffPickLoser: state.buffPickLoser ?? 0,
      buffPickInputUnlocked: !!state.buffPickActive || !!state.buffPickInputUnlocked,
      buffPickOptions: Array.isArray(state.buffPickOptions) ? state.buffPickOptions : null,
      roundResult: state.roundResult || null,
      crownCeremony,
      matchOver: !!state.matchOver,
      levelIndex: Number.isInteger(state.levelIndex) ? state.levelIndex : localState.levelIndex,
    };
    if (state.matchOver) {
      if (arcadeStep !== "match_over" || !!state.rematchWaiting) showMatchOverPrompt(!!state.rematchWaiting);
    } else if (arcadeStep === "match_over") {
      hideArcadeOverlay();
      arcadeStep = "in_match";
    }
    localState.players.forEach((p, i) => {
      ensurePlayerCardLoadout(p);
      if (p?.fireBreathing && !p.fireStartAt) p.fireStartAt = Date.now();
      if (mode === "online" && i !== playerIndex && !p?.character) p.character = "knight";
      if (i === playerIndex && state.bindWaitIdx === i) {
        const [key, start, event] =
          p.fireBreath && !onlineK().fire ? ["fire", startFireBreathKeyBind, "fire:bind:done"]
          : p.groundPound && !onlineK().groundPound ? ["groundPound", startGroundPoundKeyBind, "ground:bind:done"]
          : p.teleport && !onlineK().teleport ? ["teleport", startTeleportKeyBind, "teleport:bind:done"]
          : p.suplex && !onlineK().suplex ? ["suplex", (...args) => startTeleportKeyBind(...args, "suplex"), "suplex:bind:done"]
          : [null, null, "fire:bind:done"];
        const done = () => {
          if (socket && roomId) socket.emit(event);
        };
        if (key) start(playerIndex, true, done);
        else done();
      }
    });
    if (state.bindWaitIdx !== playerIndex && [fireBindState, groundPoundBindState, teleportBindState].some((b) => b.active && b.online)) {
      cancelAbilityKeyBinds();
    }
    for (let i = 0; i < 2; i += 1) {
      if (!visualState[i]) continue;
      visualState[i].charging = !!localState.players[i]?.charging;
      // Show the opponent's bow while they charge and when one of their arrows appears.
      if (i !== playerIndex) {
        const chargeMs = localState.players[i]?.bowChargeMs;
        visualState[i].bowChargeStart = chargeMs != null ? Date.now() - chargeMs : 0;
        const opp = localState.players[i];
        if (opp && opp.lastMeleeAt !== visualState[i].lastMeleeSeen) {
          if (visualState[i].lastMeleeSeen !== undefined && opp.lastMeleeAt && opp.weapon !== "bow") {
            const dur = Math.round(weaponStatsForId(opp.weapon).swingDurationMs * (opp.meleeSwingScale || 1));
            visualState[i].attackStartAt = Date.now();
            visualState[i].attackUntil = Date.now() + dur;
            visualState[i].swingDurationMs = dur;
          }
          visualState[i].lastMeleeSeen = opp.lastMeleeAt;
        }
        for (const shot of localState.projectiles) {
          if (!shot.arrow || shot.shooterIdx !== i || shot.spawnedAt <= (visualState[i].lastArrowSeenAt || 0)) continue;
          const dur = weaponStatsForId("bow").swingDurationMs;
          visualState[i].lastArrowSeenAt = shot.spawnedAt;
          visualState[i].attackStartAt = Date.now();
          visualState[i].attackUntil = Date.now() + dur;
          visualState[i].swingDurationMs = dur;
        }
      } else if (localState.buffPickActive || localState.suplex || onlineIntermissionActive()) {
        visualState[i].bowChargeStart = 0;
      }
    }
    if (localState.buffPickActive && Array.isArray(localState.buffPickOptions)) {
      const wrap = document.getElementById("buffPickOverlay");
      if (wrap?.classList.contains("hidden")) {
        showBuffPickOverlay(localState.buffPickLoser, localState.buffPickOptions);
      }
    } else if (!localState.buffPickActive) {
      hideBuffPickOverlay();
    }
  });

  socket.on("match:end", ({ reason }) => {
    setMatchStatus(reason);
    showBanner(reason, 2500);
    roomId = null;
    pendingInvites = [];
    setupSocket();
  });
}

function joinHostByCodeFromUi() {
  if (!socket || !socket.connected) {
    showBanner("Still connecting to online...");
    return;
  }
  const input = document.getElementById("joinCodeInput");
  if (!(input instanceof HTMLInputElement)) return;
  const code = input.value.trim();
  if (!/^\d{5}$/.test(code)) {
    showBanner("Enter a 5-digit host code");
    return;
  }
  setMatchStatus(`Joining host ${code}...`);
  socket.emit("join:code", { code }, (res) => {
    if (!res || !res.ok) {
      showBanner(res?.message || "Could not join that host", 2500);
      return;
    }
    showBanner("Join request accepted");
  });
}

function localReset() {
  pausedAt = 0;
  resetBotAdaptation();
  clearCombatBuffsFromPlayers();
  localState = {
    round: 1,
    levelIndex: 0,
    players: [
      {
        x: 220,
        y: FLOOR_Y - PLAYER_BODY_H,
        vx: 0,
        vy: 0,
        health: 100,
        facing: 1,
        score: 0,
        color: "#2f7dff",
        orbAmmo: ORB_AMMO_PER_ROUND,
        lastShotAt: Date.now(),
        jumpsUsed: 0,
        onGround: true,
        chargeStartAt: 0,
        cardLoadout: [],
      },
      {
        x: 760,
        y: FLOOR_Y - PLAYER_BODY_H,
        vx: 0,
        vy: 0,
        health: 100,
        facing: -1,
        score: 0,
        color: "#e44b4b",
        orbAmmo: ORB_AMMO_PER_ROUND,
        lastShotAt: Date.now(),
        jumpsUsed: 0,
        onGround: true,
        chargeStartAt: 0,
        cardLoadout: [],
      },
    ],
    projectiles: [],
    buffPickActive: false,
    buffPickLoser: 0,
    buffPickInputUnlocked: false,
    buffPickOptions: null,
    buffLastOfferedKey: null,
    roundResult: null,
  };
  hideBuffPickOverlay();
  roundLockUntil = 0;
  roundIntermissionStartAt = 0;
  playerPrevRenderX[0] = 220;
  playerPrevRenderX[1] = 760;
  visualState[0] = {
    recoilUntil: 0,
    attackUntil: 0,
    attackStartAt: 0,
    swingDurationMs: undefined,
    meleeDealt: false,
    charging: false,
    prevHealth: 100,
    chargeKeyDownAt: 0,
    shootFlashUntil: 0,
    prevDrawX: undefined,
    dragonRunStartedAt: 0,
    dragonWasRunning: false,
  };
  visualState[1] = {
    recoilUntil: 0,
    attackUntil: 0,
    attackStartAt: 0,
    swingDurationMs: undefined,
    meleeDealt: false,
    charging: false,
    prevHealth: 100,
    chargeKeyDownAt: 0,
    shootFlashUntil: 0,
    prevDrawX: undefined,
    dragonRunStartedAt: 0,
    dragonWasRunning: false,
  };
  syncRedThousandHpAfterLocalReset();
  localState.players.forEach((p, idx) => {
    p.weaponHp = AddonCatalog.loadoutBonusHp(selectedLoadouts[idx].character, selectedLoadouts[idx].weapon);
    healPlayerToCap(p);
  });
}

function onlineIntermissionActive() {
  return mode === "online" && (localState.lockUntil || 0) > Date.now();
}

window.addEventListener("keydown", (e) => {
  if (isTypingInFormField()) return;
  tryRedThousandHpCheatFromKeydown(e);
  if (tryWinCheatFromKeydown(e)) {
    e.preventDefault();
    return;
  }
  if (remapState.active) {
    return;
  }
  if (localState.buffPickActive) {
    if (e.code === "Tab") return;
    const focused = document.activeElement;
    const onButton = focused instanceof HTMLButtonElement && !!focused.closest("#buffPickOverlay, #settingsDrawer, #settingsToggleBtn");
    if (onButton && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space")) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!localState.buffPickInputUnlocked) return;
    if (pendingBuffReplace?.buffId && buffPicker && viewerMayChooseBuff()) {
      const root = buffPicker.root;
      const [prev, next] = root.querySelectorAll(".swipe-picker-arrow");
      if (e.code === "ArrowLeft" || e.code === "KeyA") prev?.click();
      else if (e.code === "ArrowRight" || e.code === "KeyD") next?.click();
      else if (e.code === "Enter" || e.code === "NumpadEnter") buffPicker.choose.click();
      else if (e.code === "Escape") root.querySelector("[data-replace-cancel]")?.click();
      return;
    }
    if (Date.now() < buffShortcutsAt) return;
    const bopt = localState.buffPickOptions;
    if (bopt && bopt[0] && bopt[1] && bopt[2] && viewerMayChooseBuff()) {
      const loser = localState.buffPickLoser;
      const loserKey = (blueCode, redCode) =>
        mode !== "multi" || (loser === 0 && e.code === blueCode) || (loser === 1 && e.code === redCode);
      if ((e.code === "KeyA" || e.code === "ArrowLeft") && loserKey("KeyA", "ArrowLeft")) applyBuffChoice(bopt[0]);
      else if ((e.code === "KeyW" || e.code === "ArrowUp") && loserKey("KeyW", "ArrowUp")) applyBuffChoice(bopt[1]);
      else if ((e.code === "KeyD" || e.code === "ArrowRight") && loserKey("KeyD", "ArrowRight")) applyBuffChoice(bopt[2]);
    }
    return;
  }
  if (localGamePaused()) return;
  if (shouldPreventGameKey(e.code)) e.preventDefault();
  keys.add(e.code);
  if (mode !== "online" && overlayEl.classList.contains("hidden")) {
    const b0 = keyBindings.p0;
    const b1 = keyBindings.p1;
    // Ignore key auto-repeat so holding jump can't keep a fighter in the air.
    if (e.code === b0.jump && !e.repeat) tryJump(0, b0.jump);
    if (mode === "multi" && e.code === b1.jump && !e.repeat) tryJump(1, b1.jump);
    if (e.code === b0.melee && !e.repeat) {
      pressAttack(0);
    }
    if (mode === "multi" && e.code === b1.melee && !e.repeat) {
      pressAttack(1);
    }
    if (localState.players[0]?.fireBreath && b0.fire && e.code === b0.fire && !e.repeat) {
      startFireBreathLocal(0);
    }
    if (localState.players[0]?.groundPound && b0.groundPound && e.code === b0.groundPound && !e.repeat) {
      triggerGroundPoundLocal(0);
    }
    if (localState.players[0]?.teleport && b0.teleport && e.code === b0.teleport && !e.repeat) {
      triggerTeleportLocal(0);
    }
    if (mode === "multi" && localState.players[1]?.fireBreath && b1.fire && e.code === b1.fire && !e.repeat) {
      startFireBreathLocal(1);
    }
    if (mode === "multi" && localState.players[1]?.groundPound && b1.groundPound && e.code === b1.groundPound && !e.repeat) {
      triggerGroundPoundLocal(1);
    }
    if (mode === "multi" && localState.players[1]?.teleport && b1.teleport && e.code === b1.teleport && !e.repeat) {
      triggerTeleportLocal(1);
    }
    if (b0.suplex && e.code === b0.suplex && !e.repeat) triggerSuplexLocal(0);
    if (mode === "multi" && b1.suplex && e.code === b1.suplex && !e.repeat) triggerSuplexLocal(1);
    if (e.code === p0FireKey() && !visualState[0].charging) {
      if (Date.now() >= roundLockUntil && !actionsBlocked(0)) {
        const p0 = localState.players[0];
        const a0 = p0.orbAmmo != null ? p0.orbAmmo : playerAmmoMax(p0);
        if (a0 > 0 && !orbOnCooldown(p0)) {
          p0.chargeStartAt = Date.now();
          visualState[0].charging = true;
        }
      }
    }
    if (mode === "multi" && e.code === p1FireKey() && !visualState[1].charging) {
      if (Date.now() >= roundLockUntil && !actionsBlocked(1)) {
        const pr = localState.players[1];
        const a1 = pr.orbAmmo != null ? pr.orbAmmo : playerAmmoMax(pr);
        if (a1 > 0 && !orbOnCooldown(pr)) {
          pr.chargeStartAt = Date.now();
          visualState[1].charging = true;
        }
      }
    }
  }
  if (mode === "online" && socket && roomId) {
    const ok = onlineK();
    const controls = onlineControlsFromInput();
    if (e.code === ok.melee && !e.repeat && !onlineIntermissionActive() && !actionsBlocked(playerIndex)) {
      pressOnlineAttack(controls);
    }
    if (e.code === ok.orb && !e.repeat) pressOnlineOrb(controls);
    if (ok.suplex && e.code === ok.suplex && !e.repeat) pressOnlineSuplex(controls);
    if (
      localState.players[playerIndex]?.fireBreath &&
      ok.fire &&
      e.code === ok.fire &&
      !e.repeat &&
      !onlineIntermissionActive() &&
      !actionsBlocked(playerIndex)
    ) {
      socket.emit("match:input", onlineInputPayload("fireStart", controls));
    }
    if (
      localState.players[playerIndex]?.groundPound &&
      (localState.players[playerIndex]?.groundPoundUsesLeft || 0) > 0 &&
      ok.groundPound &&
      e.code === ok.groundPound &&
      !e.repeat &&
      !onlineIntermissionActive() &&
      !actionsBlocked(playerIndex)
    ) {
      triggerScreenShake();
      socket.emit("match:input", onlineInputPayload("groundPound", controls));
    }
    if (
      localState.players[playerIndex]?.teleport &&
      (localState.players[playerIndex]?.teleportUsesLeft || 0) > 0 &&
      ok.teleport &&
      e.code === ok.teleport &&
      !e.repeat &&
      !onlineIntermissionActive() &&
      !actionsBlocked(playerIndex)
    ) {
      socket.emit("match:input", onlineInputPayload("teleport", controls));
    }
    socket.emit("match:input", onlineInputPayload(null, controls));
  }
});

window.addEventListener("keyup", (e) => {
  if (remapState.active) {
    keys.delete(e.code);
    return;
  }
  if (localState.buffPickActive) {
    // Still forget released keys so fighters don't keep walking next round.
    keys.delete(e.code);
    if (mode === "online" && socket && roomId) socket.emit("match:input", onlineInputPayload(null, onlineControlsFromInput()));
    if (e.code !== "Tab" && e.code !== "Space") e.preventDefault();
    return;
  }
  if (shouldPreventGameKey(e.code)) e.preventDefault();
  keys.delete(e.code);
  if (mode !== "online") {
    if (e.code === keyBindings.p0.melee) releaseAttack(0);
    if (mode === "multi" && e.code === keyBindings.p1.melee) releaseAttack(1);
    if (e.code === p0FireKey()) {
      const wasCharging = visualState[0].charging;
      const heldMs = Date.now() - localState.players[0].chargeStartAt;
      visualState[0].charging = false;
      if (wasCharging && heldMs >= CHARGE_THRESHOLD_MS) {
        fireProjectile(0);
      }
    }
    if (mode === "multi" && e.code === p1FireKey()) {
      const wasCharging = visualState[1].charging;
      const heldMs = Date.now() - localState.players[1].chargeStartAt;
      visualState[1].charging = false;
      if (wasCharging && heldMs >= CHARGE_THRESHOLD_MS) {
        fireProjectile(1);
      }
    }
    if (e.code === keyBindings.p0.fire) stopFireBreathLocal(0, true);
    if (mode === "multi" && e.code === keyBindings.p1.fire) stopFireBreathLocal(1, true);
  }
  if (mode === "online" && socket && roomId) {
    const ok = onlineK();
    const controls = onlineControlsFromInput();
    if (e.code === ok.melee) releaseOnlineAttack(controls);
    if (e.code === ok.orb) releaseOnlineOrb(controls);
    if (ok.fire && e.code === ok.fire) {
      socket.emit("match:input", onlineInputPayload("fireEnd", controls));
    }
    socket.emit("match:input", onlineInputPayload(null, controls));
  }
});

window.addEventListener("blur", resetInputState);
window.addEventListener("pagehide", resetInputState);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetInputState();
});

function installMobileZoomGuards() {
  if (!isTouchDevice) return;
  let lastTapAt = 0;
  const preventGesture = (e) => {
    e.preventDefault();
  };
  document.addEventListener("gesturestart", preventGesture, { passive: false });
  document.addEventListener("gesturechange", preventGesture, { passive: false });
  document.addEventListener("gestureend", preventGesture, { passive: false });
  document.addEventListener(
    "touchmove",
    (e) => {
      // During the brief tap-triggered auto-hide scroll, allow document pan.
      if (document.documentElement.classList.contains("safari-isl-active") && !document.documentElement.classList.contains("safari-is-locked")) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const inGameSurface = !!target.closest("#gameCanvas, .touch-overlay, .game-wrap");
      if (!inGameSurface) return;
      e.preventDefault();
    },
    { passive: false, capture: true }
  );
  document.addEventListener(
    "contextmenu",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest("#gameCanvas, .touch-overlay, .game-wrap")) {
        e.preventDefault();
      }
    },
    { capture: true }
  );
  document.addEventListener(
    "dblclick",
    (e) => {
      if (e.target instanceof Element && e.target.closest("button, .game-wrap")) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    { capture: true }
  );
  document.addEventListener(
    "touchend",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      // Menu buttons rely on touch-action: manipulation, since blocking here would swallow quick taps.
      if (!target || !target.closest(".touch-overlay, #gameCanvas")) return;
      const now = Date.now();
      if (now - lastTapAt < 420) {
        e.preventDefault();
        e.stopPropagation();
      }
      lastTapAt = now;
    },
    { capture: true, passive: false }
  );
}

function setupUI() {
  installMobileZoomGuards();
  if (touchOverlayEl) {
    const applyTouchAction = (playerIdx, action, pressed) => {
      const pad = touchPads[playerIdx] || touchPads[0];
      if (action === "left") pad.left = pressed;
      if (action === "right") pad.right = pressed;
      if (action === "jump") pad.jump = pressed;
      if (action === "attack") pad.attack = pressed;
      if (action === "orb") pad.orb = pressed;
      if (action === "fire") pad.fire = pressed;
      if (action === "pound") pad.pound = pressed;
      if (action === "warp") pad.warp = pressed;
      if (action === "suplex") pad.suplex = pressed;
    };

    touchOverlayEl.querySelectorAll("[data-touch-action]").forEach((btn) => {
      const action = btn.getAttribute("data-touch-action");
      if (!action) return;
      const playerIdx = Number(btn.getAttribute("data-touch-player") || "0") || 0;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (typeof btn.setPointerCapture === "function") btn.setPointerCapture(e.pointerId);
        applyTouchAction(playerIdx, action, true);
      });
      btn.addEventListener("pointerup", (e) => {
        e.preventDefault();
        applyTouchAction(playerIdx, action, false);
      });
      btn.addEventListener("pointercancel", () => applyTouchAction(playerIdx, action, false));
    });

    const bindJoystick = (joyEl, stickEl, playerIdx) => {
      if (!joyEl) return;
      const pad = touchPads[playerIdx] || touchPads[0];
      const JOY_RADIUS = 52;
      const JOY_DEADZONE = 0.2;
      const JOY_MOVE_THRESHOLD = 0.32;
      let activeStickPointerId = null;
      const resetStick = () => {
        activeStickPointerId = null;
        pad.left = false;
        pad.right = false;
        if (stickEl) stickEl.style.transform = "translate(-50%, -50%)";
      };
      const moveStick = (clientX, clientY) => {
        const rect = joyEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const rawDx = clientX - cx;
        const rawDy = clientY - cy;
        // The stick is drawn inside the rotated layout, so both use local axes.
        const dist = Math.hypot(rawDx, rawDy);
        const scale = dist > JOY_RADIUS ? JOY_RADIUS / dist : 1;
        const clampedX = rawDx * scale;
        const clampedY = rawDy * scale;
        const axes = stickAxesFromClientDelta(clampedX, clampedY);
        if (stickEl) {
          stickEl.style.transform = `translate(calc(-50% + ${axes.x}px), calc(-50% + ${axes.y}px))`;
        }
        const nx = axes.x / JOY_RADIUS;
        const ny = axes.y / JOY_RADIUS;
        const mag = Math.hypot(nx, ny);
        if (mag < JOY_DEADZONE) {
          pad.left = false;
          pad.right = false;
          return;
        }
        const scaled = Math.min(1, (mag - JOY_DEADZONE) / (1 - JOY_DEADZONE));
        const sx = (nx / mag) * scaled;
        pad.left = sx < -JOY_MOVE_THRESHOLD;
        pad.right = sx > JOY_MOVE_THRESHOLD;
      };
      joyEl.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        activeStickPointerId = e.pointerId;
        if (typeof joyEl.setPointerCapture === "function") joyEl.setPointerCapture(e.pointerId);
        moveStick(e.clientX, e.clientY);
      });
      joyEl.addEventListener("pointermove", (e) => {
        if (activeStickPointerId !== e.pointerId) return;
        e.preventDefault();
        moveStick(e.clientX, e.clientY);
      });
      const endStick = (e) => {
        if (activeStickPointerId !== e.pointerId) return;
        if (typeof joyEl.releasePointerCapture === "function") {
          try {
            joyEl.releasePointerCapture(e.pointerId);
          } catch {}
        }
        resetStick();
      };
      joyEl.addEventListener("pointerup", endStick);
      joyEl.addEventListener("pointercancel", endStick);
      joyEl.addEventListener("pointerleave", endStick);
    };

    bindJoystick(touchJoystickEl, touchStickEl, 0);
    bindJoystick(
      document.getElementById("touchJoystickP1"),
      document.getElementById("touchStickP1"),
      1
    );
  }

  document.getElementById("singleBtn").addEventListener("click", () => {
    leaveOnline();
    mode = "single";
    setMatchStatus("Single player mode.");
    localReset();
    setArcadeStep("difficulty");
    closeSettings();
  });
  document.getElementById("multiBtn").addEventListener("click", () => {
    leaveOnline();
    mode = "multi";
    setMatchStatus("Local multiplayer (same keyboard).");
    localReset();
    setArcadeStep("character_p1");
    closeSettings();
  });
  document.getElementById("onlineBtn").addEventListener("click", () => {
    leaveOnline();
    mode = "online";
    closeSettings();
    setArcadeStep("character_p1");
  });
  document.getElementById("restartBtn").addEventListener("click", () => {
    leaveOnline();
    if (mode === "online") mode = "single";
    localReset();
    setArcadeStep("mode");
    closeSettings();
  });

  document.getElementById("sendCodeBtn").addEventListener("click", async () => {
    try {
      const email = document.getElementById("emailInput").value.trim();
      await api("/api/auth/send-code", "POST", { email });
      profile.email = email;
      document.getElementById("authStatus").textContent = "Code sent. Check your inbox.";
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("verifyCodeBtn").addEventListener("click", async () => {
    try {
      const email = document.getElementById("emailInput").value.trim();
      const code = document.getElementById("codeInput").value.trim();
      const username = document.getElementById("usernameInput").value.trim();
      const out = await api("/api/auth/verify", "POST", { email, code, username });
      profile.token = out.token;
      profile.username = out.user.username;
      profile.email = out.user.email;
      localStorage.setItem(authTokenKey, profile.token);
      document.getElementById("authStatus").textContent = "Authenticated.";
      await loadProfileFromServer();
      renderFriends();
      if (mode === "online") {
        setupSocket();
      }
      closeSettings();
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("saveProfileBtn").addEventListener("click", async () => {
    try {
      if (!profile.token) throw new Error("Sign in first");
      const username = document.getElementById("usernameInput").value.trim();
      const user = await api("/api/profile", "PUT", { username });
      profile.username = user.username;
      showBanner("Profile saved");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("inviteBtn").addEventListener("click", async () => {
    try {
      if (!profile.token) throw new Error("Sign in first");
      const username = document.getElementById("friendInput").value.trim();
      await api("/api/friends/invite", "POST", { username });
      const friends = await api("/api/friends");
      profile.friends = friends.friends;
      renderFriends();
      showBanner("Friend added");
    } catch (err) {
      showBanner(err.message);
    }
  });

  arcadeActionsEl.addEventListener("click", (e) => {
    const from = e.target instanceof Element ? e.target : null;
    const t = from && typeof from.closest === "function" ? from.closest("[data-action]") : null;
    const action = t && t.dataset ? t.dataset.action : from?.dataset?.action;
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    if (action === "next") setArcadeStep("mode");
    if (action === "match_again") {
      if (mode === "online") {
        if (socket && roomId) socket.emit("match:again");
        showMatchOverPrompt(true);
        return;
      }
      startNextLocalMatch();
      return;
    }
    if (action === "match_menu") {
      returnToMenuFromMatch();
      return;
    }
    if (action === "single") {
      leaveOnline();
      mode = "single";
      localReset();
      setMatchStatus("Single player mode.");
      setArcadeStep("difficulty");
    }
    if (action.startsWith("bot_") && BOT_LEVELS[action.slice(4)]) {
      botLevel = action.slice(4);
      resetBotAdaptation();
      setArcadeStep("character_p1");
    }
    if (action === "multi") {
      leaveOnline();
      mode = "multi";
      localReset();
      setMatchStatus("Local multiplayer (same keyboard).");
      setArcadeStep("character_p1");
    }
    if (action === "online") {
      mode = "online";
      setArcadeStep("character_p1");
    }
    if (action === "select_character" || action === "select_weapon") {
      const playerIdx = Number(t?.dataset?.playerIdx ?? "0") || 0;
      const optionId = t?.dataset?.optionId || "";
      const loadout = activeLoadoutForPlayer(playerIdx);
      if (action === "select_character") {
        if (!currentCharacterOptions().some((opt) => opt.enabled && opt.id === optionId)) return;
        loadout.character = optionId;
        const allowedWeapons = weaponsForCharacter(optionId);
        if (!allowedWeapons.some((opt) => opt.enabled && opt.id === loadout.weapon)) {
          loadout.weapon = allowedWeapons.find((opt) => opt.enabled)?.id || "sword";
        }
        setArcadeStep(nextStepAfterCharacter(playerIdx));
      } else {
        if (!weaponsForCharacter(loadout.character).some((opt) => opt.enabled && opt.id === optionId)) return;
        loadout.weapon = optionId;
        setArcadeStep(nextStepAfterWeapon(playerIdx));
      }
    }
    if (action === "select_ability") {
      const playerIdx = Number(t?.dataset?.playerIdx ?? "0") || 0;
      const loadout = activeLoadoutForPlayer(playerIdx);
      const optionId = t?.dataset?.optionId || "";
      if (optionId && !startingAbilityOffers(loadout).includes(optionId)) return;
      if (loadout.pickingSecond) {
        // The second click of a double-click shouldn't pick whatever appeared under the cursor.
        if (performance.now() - (loadout.secondOpenedAt || 0) < 350) return;
        if (optionId) loadout.abilities.push(optionId);
        loadout.pickingSecond = false;
      } else {
        loadout.abilities = optionId ? [optionId] : [];
        if (optionId && AddonCatalog.startingAbilitySlots(loadout.character) > 1) {
          loadout.pickingSecond = true;
          loadout.secondOpenedAt = performance.now();
          renderStartingAbilityScreen(playerIdx);
          return;
        }
      }
      continueAfterStartingAbility(playerIdx);
    }
    if (action === "loadout_back") {
      const playerIdx = Number(t?.dataset?.playerIdx ?? "0") || 0;
      const kind = t?.dataset?.kind || "character";
      if (kind === "ability" && activeLoadoutForPlayer(playerIdx).pickingSecond) setArcadeStep(`ability_p${playerIdx + 1}`);
      else if (kind === "ability") setArcadeStep(touchState.enabled ? `weapon_p${playerIdx + 1}` : mode === "online" ? "controls_online" : `controls_p${playerIdx + 1}`);
      else if (kind === "weapon") setArcadeStep(`character_p${playerIdx + 1}`);
      else if (mode === "multi" && playerIdx === 1) setArcadeStep("ability_p1");
      else setArcadeStep(mode === "single" ? "difficulty" : "mode");
    }
    if (action.startsWith("bind_saved_")) {
      const target = action.slice("bind_saved_".length);
      const saved = savedCustomBindings(target);
      if (!saved) return;
      const base = target === "online" ? defaultKeyBindings().online : defaultBindingsForPlayer(target === "p0" ? 0 : 1);
      keyBindings[target] = { ...base, ...saved };
      if (target !== "online") keyBindings[target].attack = saved.charge;
      rememberCustomBindings(target);
      saveKeyBindings();
      continueAfterControls(target === "p1" ? 1 : 0);
    }
    if (action === "bind0_keep") {
      resetPlayerBindingsDefault(0);
      continueAfterControls(0);
    }
    if (action === "bind0_map") {
      startRemapWizard(0);
    }
    if (action === "bind0_back") {
      setArcadeStep("weapon_p1");
    }
    if (action === "bind1_keep") {
      resetPlayerBindingsDefault(1);
      continueAfterControls(1);
    }
    if (action === "bind1_map") {
      startRemapWizard(1);
    }
    if (action === "bind1_back") {
      setArcadeStep("weapon_p2");
    }
    if (action === "online_bind_keep") {
      resetOnlineBindingsDefault();
      continueAfterControls(0);
    }
    if (action === "online_bind_back") {
      setArcadeStep("weapon_p1");
    }
    if (action === "online_bind_map") {
      startRemapWizardOnline();
    }
    if (action === "backMode") setArcadeStep("mode");
    if (action === "cancelOnline") {
      leaveOnline();
      mode = "single";
      setMatchStatus("Disconnected from online.");
      setArcadeStep("mode");
    }
    if (action === "lobby_host") {
      if (!socket || !socket.connected) {
        showBanner("Still connecting to online...");
      } else {
        socket.emit("room:create");
        setMatchStatus("Hosting: waiting for join by your code.");
        showBanner("Host room open (1 spot)");
      }
    }
  });

  overlayEl.addEventListener("click", (e) => {
    const from = e.target instanceof Element ? e.target : null;
    const btn = from && typeof from.closest === "function" ? from.closest("[data-lobby-action]") : null;
    if (!btn || !socket) return;
    const act = btn.getAttribute("data-lobby-action");
    if (act === "joinCode") {
      joinHostByCodeFromUi();
    }
    if (act === "accept") {
      const rid = btn.getAttribute("data-room-id");
      if (rid) {
        socket.emit("invite:accept", { roomId: rid });
        pendingInvites = pendingInvites.filter((x) => x.roomId !== rid);
        refreshOnlineLobbyIfOpen();
      }
    }
    if (act === "decline") {
      const rid = btn.getAttribute("data-room-id");
      pendingInvites = pendingInvites.filter((x) => x.roomId !== rid);
      refreshOnlineLobbyIfOpen();
    }
  });

  document.getElementById("settingsToggleBtn").addEventListener("click", openSettings);
  document.getElementById("settingsCloseBtn").addEventListener("click", closeSettings);
  settingsBackdropEl.addEventListener("click", closeSettings);

  overlayEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.id !== "joinCodeInput") return;
    e.preventDefault();
    joinHostByCodeFromUi();
  });

  const buffOverlay = document.getElementById("buffPickOverlay");
  if (buffOverlay) {
    buffOverlay.addEventListener("click", (e) => {
      if (e.detail > 0 && e.target instanceof Element) e.target.closest(".swipe-picker-arrow")?.blur();
    }, true);
    buffOverlay.addEventListener("click", (e) => {
      const replaceBtn = e.target.closest("[data-replace-buff]");
      if (replaceBtn) {
        const replaceBuffId = replaceBtn.getAttribute("data-replace-buff");
        if (!replaceBuffId || !pendingBuffReplace?.buffId) return;
        pendingBuffReplace = { ...pendingBuffReplace, replaceBuffId };
        applyBuffChoice(pendingBuffReplace.buffId);
        return;
      }
      const cancelBtn = e.target.closest("[data-replace-cancel]");
      if (cancelBtn) {
        pendingBuffReplace = null;
        showBuffPickOverlay(localState.buffPickLoser, localState.buffPickOptions);
        return;
      }
      const btn = e.target.closest("[data-buff]");
      if (!btn) return;
      if (!viewerMayChooseBuff()) return;
      if (btn.disabled || btn.getAttribute("aria-disabled") === "true") return;
      applyBuffChoice(btn.getAttribute("data-buff"));
    });
  }
}

async function loadAddonConfig() {
  try {
    const response = await fetch(`${gameServerOrigin()}/api/addon-config`, { cache: "no-store" });
    if (!response.ok) throw new Error("addon config");
    addonLive = await response.json();
  } catch (err) {
    addonLive = window.AddonCatalog
      ? window.AddonCatalog.resolveConfig(window.AddonCatalog.defaultSelection())
      : null;
  }
}

async function boot() {
  const configLink = document.querySelector('a[href="/config"]');
  if (configLink && isBundledApp()) configLink.href = `${gameServerOrigin()}/config`;
  loadKeyBindings();
  loadPlayerLevel();
  await loadAddonConfig();
  if (ACCOUNT_AUTH_DISABLED) {
    profile.token = "";
    localStorage.removeItem(authTokenKey);
  }
  /* Interactive arcade before profile fetch — was awaiting and blocking `setupUI` + controls. */
  setupUI();
  setArcadeStep("welcome");
  render();
  await loadProfileFromServer();
  const usernameInput = document.getElementById("usernameInput");
  if (usernameInput) usernameInput.value = profile.username;
  const emailInput = document.getElementById("emailInput");
  if (emailInput) emailInput.value = profile.email;
  renderFriends();
}

boot();
