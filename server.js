require("dotenv").config();

const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");
const { Pool } = require("pg");
const { v4: uuidv4 } = require("uuid");
const { SESClient, SendEmailCommand } = require("@aws-sdk/client-ses");
const {
  resolveConfig,
  sanitizeSelection,
  defaultSelection,
  weaponStatsForAddon,
  weaponCooldown,
  createVolley,
  stepArrow,
  BOW_BUFFS,
  SNAKE_BUFFS,
  weaponBuffAllowed,
  isCoiled,
  createVenomSpit,
  cobraStrikeDistance,
  applySnakeHit,
  platformBetween,
  canSuplex,
  meleeConnects,
  clampToCeiling,
  gravityMult,
  heavyLandingHits,
  applyPoison,
  groundBelow,
  TRAP_ARM_MS,
  takeDueTicks,
  fireBoltX,
  placeBehind,
  stackCooldownMult,
  isStunned,
  addBuffStack,
  clearBuffStacks,
  infiniteAmmoBonus,
  createSuplex,
  stepSuplex,
  replaceUnavailableBuffs,
  SNAKE_LEVEL_INDEX,
  createSnakes,
  stepSnakes,
  killSnakesIn,
  meleeSnakeArea,
  shootSnake,
  poundSnakes,
  weaponDamage,
  loadoutBonusHp,
  startingAbilitySlots,
  characterAllowed,
  weaponAllowed,
} = require("./addonCatalog");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

const PORT = process.env.PORT || 3000;
const CHARGE_THRESHOLD_MS = 0;
const ROUND_INTERMISSION_MS = 3000;
/** Pause after a knockout so players see the winner get the crown. */
const CROWN_CEREMONY_MS = 2500;
/** Longest the match waits for a player to choose a key for a new ability. */
const BIND_WAIT_MAX_MS = 30000;
const MAX_CHARGE_MS = 12000;
const CHARGE_SCALE_MS = 3200;
const MELEE_KNOCKBACK_PX = 50;
const STAFF_DAMAGE = 15;
const STAFF_KNOCKBACK_PX = 70;
const STAFF_COOLDOWN_MS = 800;
const STAFF_RANGE_SCALE = 1.5;
const STAFF_SWING_RANGE_SCALE = 2.25;
const SWORD_COOLDOWN_MS = 0;
const SWORD_SWING_MS = 160;
const MIN_MELEE_COOLDOWN_MS = 300;
const WINS_TO_END_MATCH = 10;
const ORB_DAMAGE_MIN = 10;
const ORB_DAMAGE_RANGE = 15;
const ORB_AMMO_PER_ROUND = 5;
/** Wait after firing an orb before the next one can be charged. */
const ORB_COOLDOWN_MS = 0;
/** All orbs refill this long after the last shot. */
const AMMO_RELOAD_IDLE_MS = 10000;
const FREEZE_HIT_ROOT_MS = 1600;
const FREEZE_TRAIL_ORB_OFFSET = 26;
const CHEAT_BLUE_MELEE_BURST_DAMAGE = 1000;
const CHEAT_BLUE_MELEE_BURST_HITS = 5;
const CHEAT_WIN_HP = 50;
const CHEAT_WIN_HP_LIMIT = 1000;
const VIEW_W = 1040;
const FLOOR_Y = 520;
const PLATFORM_RAISE_PX = 40;
const PLAYER_BODY_W = 26;
const PLAYER_SCREEN_PAD = 18;
function clampPlayerX(x) {
  return Math.max(PLAYER_SCREEN_PAD, Math.min(VIEW_W - PLAYER_BODY_W - PLAYER_SCREEN_PAD, x));
}
const PLAYER_BODY_H = 34;
const PLAYER_TOP_Y = FLOOR_Y - PLAYER_BODY_H;
const GRAVITY = 0.7;
const JUMP_VELOCITY = -12.5;
const POWER_BUFF_DAMAGE_MULT = 1.35;
const TANK_BUFF_HP_PER_PICK = 75;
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
  ...BOW_BUFFS,
  ...SNAKE_BUFFS,
];
/** Fire Breath is much more likely when the loser is Dragon (matches client bias). */
const BUFF_DRAGON_FIRE_BREATH_PICK_WEIGHT = 8;
function buffPickWeight(id, opts = {}) {
  if (opts.dragonLoser && id === "fireBreath") return BUFF_DRAGON_FIRE_BREATH_PICK_WEIGHT;
  return 1;
}
const FIRE_BREATH_RANGE = PLAYER_BODY_W * 1.5;
const FIRE_BREATH_H = 20;
const FIRE_BREATH_TICK_MS = 100;
const FIRE_BREATH_BASE_DAMAGE = 7;
const FIRE_BREATH_SLOW_MULT = 0.25;
const FIRE_BREATH_GROWTH_PER_TICK = 0.12;
const FIRE_BREATH_MAX_SCALE = 2.5;
const FIRE_BREATH_MAX_HOLD_MS = 5000;
const FIRE_BREATH_COOLDOWN_MS = 5000;
const GROUND_POUND_DAMAGE_FRACTION = 0.25;
const GROUND_POUND_LAUNCH_VY = -14;
const GROUND_POUND_LAYER_EPSILON = 2;
const GROUND_POUND_FREEZE_MS = 3000;
const POISON_DURATION_MS = 5000;
const POISON_TICK_MS = 1000;
const POISON_TICK_DAMAGE = 2;
const TRAP_SEED_POISON_DURATION_MS = 10000;
const TRAP_SEED_POISON_TICK_MS = 1000;
const TRAP_SEED_POISON_TICK_DAMAGE = 2;
const TRAP_SEED_SPOT_W = 22;
const TRAP_SEED_SPOT_H = 8;
const TRAP_SEED_SPOT_DURATION_MS = 10000;
const BURN_DURATION_MS = 5000;
const BURN_TICK_MS = 300;
const BURN_TICK_DAMAGE = 0.5;
const FIRE_BURST_SPEED = 22;
const FIRE_BURST_W = 32;
const FIRE_BURST_H = 12;
const FIRE_BURST_HIT_DAMAGE = 10;
const VAMP_SLASH_HEAL_FRAC = 0.3;
const VAMP_SLASH_STACK_BONUS = 0.1;
const HEAVY_LANDING_RANGE = 96;
const HEAVY_LANDING_DAMAGE = 8;
const HEAVY_LANDING_STACK_BONUS = 4;
const HEAVY_LANDING_UPWARD_VY = -8;
const SECOND_WIND_HP_THRESHOLD = 0.35;
const SECOND_WIND_SPEED_BONUS = 0.25;
const SECOND_WIND_DAMAGE_BONUS = 0.2;
const SECOND_WIND_STACK_BONUS = 0.1;
const TRAP_SEED_ROOT_MS = 1200;
const TRAP_SEED_STACK_BONUS_MS = 500;
const ECHO_SLASH_BONUS_FRAC = 0.5;
const ECHO_SLASH_STACK_BONUS_FRAC = 0.15;
const CARD_LOADOUT_MAX = 8;
const LEVEL_PLATFORMS = [
  [
    { x: 140, y: 490, w: 180, h: 14 },
    { x: 420, y: 430, w: 210, h: 14 },
    { x: 760, y: 500, w: 170, h: 14 },
    { x: 620, y: 340, w: 150, h: 14 },
  ],
  [
    { x: 90, y: 485, w: 170, h: 14 },
    { x: 360, y: 415, w: 220, h: 14 },
    { x: 680, y: 495, w: 200, h: 14 },
    { x: 540, y: 330, w: 160, h: 14 },
  ],
  [
    { x: 120, y: 500, w: 200, h: 14 },
    { x: 400, y: 445, w: 180, h: 14 },
    { x: 720, y: 475, w: 175, h: 14 },
    { x: 580, y: 355, w: 155, h: 14 },
  ],
  [
    { x: 160, y: 478, w: 150, h: 14 },
    { x: 330, y: 380, w: 240, h: 14 },
    { x: 640, y: 510, w: 190, h: 14 },
    { x: 800, y: 420, w: 130, h: 14 },
  ],
  [
    { x: 110, y: 492, w: 190, h: 14 },
    { x: 380, y: 438, w: 200, h: 14 },
    { x: 650, y: 488, w: 210, h: 14 },
    { x: 500, y: 320, w: 170, h: 14 },
  ],
  [
    { x: 130, y: 505, w: 175, h: 14 },
    { x: 410, y: 360, w: 165, h: 14 },
    { x: 610, y: 455, w: 195, h: 14 },
    { x: 780, y: 385, w: 145, h: 14 },
  ],
  [
    { x: 70, y: 470, w: 160, h: 14 },
    { x: 280, y: 400, w: 260, h: 14 },
    { x: 600, y: 500, w: 180, h: 14 },
    { x: 850, y: 450, w: 120, h: 14 },
  ],
  [
    { x: 150, y: 488, w: 165, h: 14 },
    { x: 450, y: 425, w: 195, h: 14 },
    { x: 740, y: 498, w: 165, h: 14 },
    { x: 590, y: 348, w: 145, h: 14 },
  ],
  [
    { x: 100, y: 495, w: 185, h: 14 },
    { x: 350, y: 430, w: 225, h: 14 },
    { x: 670, y: 465, w: 185, h: 14 },
    { x: 520, y: 365, w: 150, h: 14 },
  ],
  [
    { x: 140, y: 500, w: 175, h: 14 },
    { x: 400, y: 395, w: 200, h: 14 },
    { x: 700, y: 505, w: 170, h: 14 },
    { x: 560, y: 335, w: 155, h: 14 },
  ],
  [
    { x: 140, y: 500, w: 175, h: 14 },
    { x: 400, y: 395, w: 200, h: 14 },
    { x: 700, y: 505, w: 170, h: 14 },
    { x: 560, y: 335, w: 155, h: 14 },
  ],
  [
    { x: 140, y: 500, w: 175, h: 14 },
    { x: 400, y: 395, w: 200, h: 14 },
    { x: 700, y: 505, w: 170, h: 14 },
    { x: 560, y: 335, w: 155, h: 14 },
  ],
  [
    { x: 140, y: 500, w: 175, h: 14 },
    { x: 400, y: 395, w: 200, h: 14 },
    { x: 700, y: 505, w: 170, h: 14 },
    { x: 560, y: 335, w: 155, h: 14 },
  ],
  [
    { x: 140, y: 500, w: 175, h: 14 },
    { x: 400, y: 395, w: 200, h: 14 },
    { x: 700, y: 505, w: 170, h: 14 },
    { x: 560, y: 335, w: 155, h: 14 },
  ],
  [
    { x: 70, y: 355, w: 155, h: 14 },
    { x: 815, y: 355, w: 155, h: 14 },
    { x: 290, y: 475, w: 165, h: 14 },
    { x: 585, y: 475, w: 165, h: 14 },
  ],
  [
    { x: 50, y: 455, w: 230, h: 14 },
    { x: 760, y: 455, w: 230, h: 14 },
    { x: 390, y: 335, w: 250, h: 14 },
    { x: 420, y: 505, w: 190, h: 14 },
  ],
  [
    { x: 80, y: 490, w: 155, h: 14 },
    { x: 270, y: 430, w: 155, h: 14 },
    { x: 460, y: 370, w: 155, h: 14 },
    { x: 690, y: 310, w: 190, h: 14 },
  ],
  [
    { x: 60, y: 500, w: 145, h: 14 },
    { x: 245, y: 455, w: 145, h: 14 },
    { x: 445, y: 500, w: 145, h: 14 },
    { x: 645, y: 455, w: 145, h: 14 },
    { x: 840, y: 500, w: 135, h: 14 },
  ],
  [
    { x: 110, y: 500, w: 175, h: 14 },
    { x: 755, y: 500, w: 175, h: 14 },
    { x: 425, y: 420, w: 190, h: 14 },
    { x: 450, y: 300, w: 140, h: 14 },
  ],
  [
    { x: 90, y: 380, w: 165, h: 14 },
    { x: 330, y: 470, w: 155, h: 14 },
    { x: 555, y: 400, w: 175, h: 14 },
    { x: 800, y: 500, w: 155, h: 14 },
  ],
];

function weaponStatsForId(id) {
  const addonWeapon = weaponStatsForAddon(id);
  if (addonWeapon) return addonWeapon;
  if (id === "staff") {
    return { id: "staff", damage: STAFF_DAMAGE, knockback: STAFF_KNOCKBACK_PX, cooldownMs: STAFF_COOLDOWN_MS, rangeScale: STAFF_RANGE_SCALE };
  }
  return { id: "sword", damage: 8, knockback: MELEE_KNOCKBACK_PX, cooldownMs: SWORD_COOLDOWN_MS, swingDurationMs: SWORD_SWING_MS, rangeScale: 1 };
}

function normalizeLevelIndex(idx) {
  return Math.max(0, Number.isInteger(idx) ? idx : 0) % LEVEL_PLATFORMS.length;
}

function nextLevelIndex(currentIdx) {
  if (LEVEL_PLATFORMS.length <= 1) return 0;
  const cur = normalizeLevelIndex(currentIdx);
  return (cur + 1 + Math.floor(Math.random() * (LEVEL_PLATFORMS.length - 1))) % LEVEL_PLATFORMS.length;
}

function currentPlatformsForLevelIndex(levelIndex) {
  const idx = normalizeLevelIndex(levelIndex);
  return LEVEL_PLATFORMS[idx].map((plat) => ({ ...plat, y: plat.y - PLATFORM_RAISE_PX }));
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

function roomPlatforms(room) {
  return platformsForRound(currentPlatformsForLevelIndex(room.levelIndex), room.round);
}

function bodyRect(p) {
  return { x: p.x, y: p.y, w: PLAYER_BODY_W, h: PLAYER_BODY_H };
}

function platformBlocksHit(room, a, b, platforms = roomPlatforms(room)) {
  return platformBetween(platforms, bodyRect(a), bodyRect(b));
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function fireBreathRectForPlayer(p) {
  const fac = p.facing || 1;
  const heldMs = Math.max(0, Date.now() - (p.fireStartAt || Date.now()));
  const rawScale = 1 + Math.floor(heldMs / FIRE_BREATH_TICK_MS) * FIRE_BREATH_GROWTH_PER_TICK;
  const scale = Math.min(rawScale, FIRE_BREATH_MAX_SCALE);
  const range = FIRE_BREATH_RANGE * scale;
  const height = FIRE_BREATH_H * scale;
  const x = fac > 0 ? p.x + PLAYER_BODY_W : p.x - range;
  return {
    x,
    y: p.y + Math.floor(PLAYER_BODY_H * 0.42) - height / 2,
    w: range,
    h: height,
  };
}

function playerInEnemyFire(room, idx) {
  const p = room.players[idx];
  const enemy = room.players[idx === 0 ? 1 : 0];
  if (!p || !enemy?.fireBreathing) return false;
  return rectsOverlap(fireBreathRectForPlayer(enemy), bodyRect(p)) && !platformBlocksHit(room, enemy, p);
}

function spawnFireBreathBurstForPlayer(room, idx) {
  const player = room.players[idx];
  if (!player?.fireBreath || !playerIsDragon(player)) return;
  const fac = player.facing >= 0 ? 1 : -1;
  const y = player.y + Math.floor(PLAYER_BODY_H * 0.42) - FIRE_BURST_H / 2;
  const x = fireBoltX(player.x, fac, PLAYER_BODY_W, FIRE_BURST_W);
  room.projectiles.push({
    spawnedAt: Date.now(),
    x,
    y,
    w: FIRE_BURST_W,
    h: FIRE_BURST_H,
    vx: fac * FIRE_BURST_SPEED,
    vy: 0,
    targetIdx: idx === 0 ? 1 : 0,
    damage: FIRE_BURST_HIT_DAMAGE,
    fireBurst: true,
  });
}

function chargedShotFromHeldMs(heldMs) {
  const effective = Math.max(0, Math.min(heldMs - CHARGE_THRESHOLD_MS, CHARGE_SCALE_MS));
  const ratio = CHARGE_SCALE_MS > 0 ? effective / CHARGE_SCALE_MS : 0;
  const curved = ratio ** 0.88;
  const damage = Math.round(ORB_DAMAGE_MIN + ORB_DAMAGE_RANGE * curved);
  const w = 9 + Math.round(20 * curved);
  const h = 4 + Math.round(11 * curved);
  const speed = 9 + 4 * curved;
  return { damage, w, h, speed };
}

function playerMaxHp(p) {
  return (p.maxHealth != null && p.maxHealth > 0 ? p.maxHealth : 100) + loadoutBonusHp(p.character, p.weapon) + (p.cheatHp || 0);
}

function playerAmmoMax(p) {
  return Math.max(1, p.maxAmmo != null ? p.maxAmmo : ORB_AMMO_PER_ROUND);
}

function secondWindDamageMultiplier(p) {
  if (!p?.secondWind) return 1;
  const hp = playerMaxHp(p);
  const ratio = hp > 0 ? (p.health ?? hp) / hp : 1;
  if (ratio > SECOND_WIND_HP_THRESHOLD) return 1;
  return 1 + SECOND_WIND_DAMAGE_BONUS + Math.max(0, (p.secondWindTier || 1) - 1) * SECOND_WIND_STACK_BONUS;
}

function ensurePlayerCardLoadout(player) {
  if (!Array.isArray(player.cardLoadout)) player.cardLoadout = [];
  return player.cardLoadout;
}

function removeBuffEffectsFromPlayer(player, buffId) {
  clearBuffStacks(player, buffId);
  if (buffId === "triple") {
    delete player.burstCount;
  } else if (buffId === "tank") {
    delete player.maxHealth;
    player.health = Math.min(player.health, playerMaxHp(player));
  } else if (buffId === "power") {
    delete player.damageMult;
  } else if (buffId === "infiniteJumps") {
    delete player.infiniteJumps;
    delete player.skyJumpStacks;
  } else if (buffId === "infiniteAmmo") {
    delete player.infiniteAmmo;
    delete player.maxAmmo;
  } else if (buffId === "suplex") {
    delete player.suplex;
    delete player.suplexReadyAt;
  } else if (buffId === "instantMaxCharge") {
    delete player.instantMaxCharge;
    delete player.instantChargeBonusDmg;
  } else if (buffId === "meleeLong") {
    delete player.meleeRangeScale;
    delete player.meleeSwingScale;
  } else if (buffId === "fireBreath") {
    delete player.fireBreath;
    delete player.fireBreathTier;
    delete player.fireBreathing;
    delete player.fireStartAt;
    delete player.fireNextDamageAt;
    delete player.fireCooldownUntil;
  } else if (buffId === "freeze") {
    delete player.freezeShot;
    delete player.freezeRootBonusMs;
  } else if (buffId === "groundPound") {
    delete player.groundPound;
    delete player.groundPoundUsesLeft;
    delete player.groundPoundStack;
  } else if (buffId === "poisonSword") {
    delete player.poisonSword;
    delete player.poisonSwordTier;
  } else if (buffId === "teleport") {
    delete player.teleport;
    delete player.teleportUsesLeft;
    delete player.teleportStack;
  } else if (buffId === "vampSlash") {
    delete player.vampSlash;
    delete player.vampSlashTier;
  } else if (buffId === "heavyLanding") {
    delete player.heavyLanding;
    delete player.heavyLandingTier;
  } else if (buffId === "secondWind") {
    delete player.secondWind;
    delete player.secondWindTier;
  } else if (buffId === "ricochetOrb") {
    delete player.ricochetOrb;
    delete player.ricochetOrbTier;
  } else if (buffId === "trapSeed") {
    delete player.trapSeed;
    delete player.trapSeedTier;
    delete player.trapSeedUsesLeft;
  } else if (buffId === "echoSlash") {
    delete player.echoSlash;
    delete player.echoSlashTier;
  } else if (buffId === "fungalBloom") {
    delete player.fungalBloomTier;
  } else if (buffId === "sporeDash") {
    delete player.sporeDashTier;
  } else if (buffId === "thornSkin") {
    delete player.thornSkinTier;
  } else if (buffId === "rootPrison") {
    delete player.rootPrisonTier;
  } else if (buffId === "toxicBurst") {
    delete player.toxicBurstTier;
  } else if (buffId === "adrenalBite") {
    delete player.adrenalBiteTier;
    delete player.adrenalBiteUntil;
  } else if (buffId === "orbLeech") {
    delete player.orbLeechTier;
  } else if (buffId === "chainRot") {
    delete player.chainRotTier;
  } else if (buffId === "phaseStep") {
    delete player.phaseStepTier;
  } else if (buffId === "gravityWell") {
    delete player.gravityWellTier;
  } else if (buffId === "overgrowthArmor") {
    delete player.overgrowthArmorTier;
    delete player.overgrowthStillAt;
  } else if (buffId === "bloodPact") {
    delete player.bloodPactTier;
  } else if (buffId === "reboundGuard") {
    delete player.reboundGuardTier;
  } else if (buffId === "ambushSeed") {
    delete player.ambushSeedTier;
  } else if (buffId === "echoOrb") {
    delete player.echoOrbTier;
    delete player.echoOrbCounter;
  } else if (buffId === "predatorInstinct") {
    delete player.predatorInstinctTier;
  } else if (buffId === "manaBattery") {
    delete player.manaBatteryTier;
  } else if (buffId === "windCut") {
    delete player.windCutTier;
  } else if (buffId === "snapFreeze") {
    delete player.snapFreezeTier;
  } else if (buffId === "lastStand") {
    delete player.lastStandTier;
    delete player.lastStandUsedRound;
  }
  player.meleeCooldownMult = stackCooldownMult(player);
}

function pickRandomBuffTripletServer(lastKey, loserPlayer) {
  const weightOpts = { dragonLoser: playerIsDragon(loserPlayer) };
  const pickWeightedWithoutReplacement = (count) => {
    const pool = [...BUFF_POOL];
    const out = [];
    while (out.length < count && pool.length) {
      let wSum = 0;
      for (const id of pool) wSum += buffPickWeight(id, weightOpts);
      let r = Math.random() * wSum;
      let chosenIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i += 1) {
        r -= buffPickWeight(pool[i], weightOpts);
        if (r <= 0) {
          chosenIdx = i;
          break;
        }
      }
      out.push(pool[chosenIdx]);
      pool.splice(chosenIdx, 1);
    }
    return out;
  };
  for (let i = 0; i < 40; i += 1) {
    const triplet = pickWeightedWithoutReplacement(3);
    const key = [...triplet].sort().join("|");
    if (!lastKey || key !== lastKey) return { triplet, key };
  }
  const triplet = pickWeightedWithoutReplacement(3);
  return { triplet, key: [...triplet].sort().join("|") };
}

function playerIsDragon(player) {
  return (player?.character || "knight") === "dragon";
}

function sanitizeBuffTripletForPlayerServer(triplet, player) {
  if (!Array.isArray(triplet)) return triplet;
  return replaceUnavailableBuffs(triplet, BUFF_POOL, player, playerIsDragon(player), player?.weapon, (id) => buffPickWeight(id, { dragonLoser: playerIsDragon(player) }));
}

function applyBuffToPlayerOnline(player, buffId, replaceBuffId = null) {
  if (!weaponBuffAllowed(buffId, player.weapon)) return { ok: false, reason: "wrong_weapon" };
  const loadout = ensurePlayerCardLoadout(player);
  const hadBuff = loadout.includes(buffId);
  if (!hadBuff && loadout.length >= CARD_LOADOUT_MAX) {
    if (!replaceBuffId || !loadout.includes(replaceBuffId) || replaceBuffId === buffId) {
      return { ok: false, reason: "replace_required" };
    }
    removeBuffEffectsFromPlayer(player, replaceBuffId);
    player.cardLoadout = loadout.filter((id) => id !== replaceBuffId);
  }
  if (buffId === "fireBreath") {
    if (!playerIsDragon(player)) return { ok: false, reason: "dragon_only" };
    if (player.fireBreath) {
      player.fireBreathTier = (player.fireBreathTier || 1) + 1;
    } else {
      player.fireBreath = true;
      player.fireBreathTier = 1;
    }
  } else if (buffId === "triple") {
    player.burstCount = Math.max(1, (player.burstCount || 1) + 1);
  } else if (buffId === "tank") {
    const base = player.maxHealth != null && player.maxHealth > 0 ? player.maxHealth : 100;
    player.maxHealth = base + TANK_BUFF_HP_PER_PICK;
  } else if (buffId === "power") {
    const cur = player.damageMult != null && player.damageMult > 0 ? player.damageMult : 1;
    player.damageMult = cur * POWER_BUFF_DAMAGE_MULT;
  } else if (buffId === "infiniteJumps") {
    if (player.infiniteJumps) {
      player.skyJumpStacks = (player.skyJumpStacks || 0) + 1;
    } else {
      player.infiniteJumps = true;
    }
  } else if (buffId === "infiniteAmmo") {
    player.infiniteAmmo = true;
    player.orbAmmo = playerAmmoMax(player);
  } else if (buffId === "suplex") {
    player.suplex = true;
    player.suplexReadyAt = 0;
  } else if (buffId === "instantMaxCharge") {
    if (player.instantMaxCharge) {
      player.instantChargeBonusDmg = (player.instantChargeBonusDmg || 0) + 4;
    } else {
      player.instantMaxCharge = true;
    }
  } else if (buffId === "meleeLong") {
    // 2x reach on the first pick, then +1x per stack without slowing the swing further.
    player.meleeRangeScale = (player.meleeRangeScale != null ? player.meleeRangeScale : 1) + 1;
    player.meleeSwingScale = 2;
  } else if (buffId === "freeze") {
    if (player.freezeShot) {
      player.freezeRootBonusMs = (player.freezeRootBonusMs || 0) + 600;
    } else {
      player.freezeShot = true;
    }
  } else if (buffId === "groundPound") {
    if (player.groundPound) {
      player.groundPoundStack = (player.groundPoundStack || 0) + 1;
      player.groundPoundUsesLeft = 2 + (player.groundPoundStack || 0);
    } else {
      player.groundPound = true;
      player.groundPoundStack = 0;
      player.groundPoundUsesLeft = 2;
    }
  } else if (buffId === "poisonSword") {
    if (player.poisonSword) {
      player.poisonSwordTier = (player.poisonSwordTier || 1) + 1;
    } else {
      player.poisonSword = true;
      player.poisonSwordTier = 1;
    }
  } else if (buffId === "teleport") {
    if (player.teleport) {
      player.teleportStack = (player.teleportStack || 0) + 1;
      player.teleportUsesLeft = 1 + (player.teleportStack || 0);
    } else {
      player.teleport = true;
      player.teleportStack = 0;
      player.teleportUsesLeft = 1;
    }
  } else if (buffId === "vampSlash") {
    if (player.vampSlash) {
      player.vampSlashTier = (player.vampSlashTier || 1) + 1;
    } else {
      player.vampSlash = true;
      player.vampSlashTier = 1;
    }
  } else if (buffId === "heavyLanding") {
    if (player.heavyLanding) {
      player.heavyLandingTier = (player.heavyLandingTier || 1) + 1;
    } else {
      player.heavyLanding = true;
      player.heavyLandingTier = 1;
    }
  } else if (buffId === "secondWind") {
    if (player.secondWind) {
      player.secondWindTier = (player.secondWindTier || 1) + 1;
    } else {
      player.secondWind = true;
      player.secondWindTier = 1;
    }
  } else if (buffId === "ricochetOrb") {
    if (player.ricochetOrb) {
      player.ricochetOrbTier = (player.ricochetOrbTier || 1) + 1;
    } else {
      player.ricochetOrb = true;
      player.ricochetOrbTier = 1;
    }
  } else if (buffId === "trapSeed") {
    if (player.trapSeed) {
      player.trapSeedTier = (player.trapSeedTier || 1) + 1;
      player.trapSeedUsesLeft = 2 + Math.max(0, (player.trapSeedTier || 1) - 1);
    } else {
      player.trapSeed = true;
      player.trapSeedTier = 1;
      player.trapSeedUsesLeft = 2;
    }
  } else if (buffId === "echoSlash") {
    if (player.echoSlash) {
      player.echoSlashTier = (player.echoSlashTier || 1) + 1;
    } else {
      player.echoSlash = true;
      player.echoSlashTier = 1;
    }
  } else if (buffId === "fungalBloom") {
    player.fungalBloomTier = (player.fungalBloomTier || 0) + 1;
  } else if (buffId === "sporeDash") {
    player.sporeDashTier = (player.sporeDashTier || 0) + 1;
  } else if (buffId === "thornSkin") {
    player.thornSkinTier = (player.thornSkinTier || 0) + 1;
  } else if (buffId === "rootPrison") {
    player.rootPrisonTier = (player.rootPrisonTier || 0) + 1;
  } else if (buffId === "toxicBurst") {
    player.toxicBurstTier = (player.toxicBurstTier || 0) + 1;
  } else if (buffId === "adrenalBite") {
    player.adrenalBiteTier = (player.adrenalBiteTier || 0) + 1;
  } else if (buffId === "orbLeech") {
    player.orbLeechTier = (player.orbLeechTier || 0) + 1;
  } else if (buffId === "chainRot") {
    player.chainRotTier = (player.chainRotTier || 0) + 1;
  } else if (buffId === "phaseStep") {
    player.phaseStepTier = (player.phaseStepTier || 0) + 1;
  } else if (buffId === "gravityWell") {
    player.gravityWellTier = (player.gravityWellTier || 0) + 1;
  } else if (buffId === "overgrowthArmor") {
    player.overgrowthArmorTier = (player.overgrowthArmorTier || 0) + 1;
  } else if (buffId === "bloodPact") {
    player.bloodPactTier = (player.bloodPactTier || 0) + 1;
  } else if (buffId === "reboundGuard") {
    player.reboundGuardTier = (player.reboundGuardTier || 0) + 1;
  } else if (buffId === "ambushSeed") {
    player.ambushSeedTier = (player.ambushSeedTier || 0) + 1;
  } else if (buffId === "echoOrb") {
    player.echoOrbTier = (player.echoOrbTier || 0) + 1;
  } else if (buffId === "predatorInstinct") {
    player.predatorInstinctTier = (player.predatorInstinctTier || 0) + 1;
  } else if (buffId === "manaBattery") {
    player.manaBatteryTier = (player.manaBatteryTier || 0) + 1;
  } else if (buffId === "windCut") {
    player.windCutTier = (player.windCutTier || 0) + 1;
  } else if (buffId === "snapFreeze") {
    player.snapFreezeTier = (player.snapFreezeTier || 0) + 1;
  } else if (buffId === "lastStand") {
    player.lastStandTier = (player.lastStandTier || 0) + 1;
    player.lastStandUsedRound = false;
  } else if (BOW_BUFFS.includes(buffId) || SNAKE_BUFFS.includes(buffId)) {
    // Tracked only through buffStacks.
  } else {
    return { ok: false, reason: "invalid" };
  }
  addBuffStack(player, buffId);
  player.meleeCooldownMult = stackCooldownMult(player);
  if (!hadBuff) {
    ensurePlayerCardLoadout(player).push(buffId);
  }
  player.health = playerMaxHp(player);
  return { ok: true };
}

function groundedLayerY(p) {
  if (!p?.onGround) return null;
  return Math.round(p.y + PLAYER_BODY_H);
}
const DB_URL = process.env.DB_URL || process.env.DATABASE_URL;
if (!DB_URL) {
  throw new Error(
    "Missing DB_URL or DATABASE_URL. Locally: set in .env. On Render: Dashboard → your Web Service → Environment → add DB_URL (Neon connection string)."
  );
}

const pool = new Pool({ connectionString: DB_URL });
// Without a listener, a dropped idle connection would crash the server. The pool reconnects on its own.
pool.on("error", (err) => {
  // eslint-disable-next-line no-console
  console.error("Database connection error", err);
});
const sesRegion = process.env.AWS_SES_REGION || process.env.AWS_REGION;
const sesFromEmail = process.env.AWS_SES_FROM_EMAIL || "neel@calendarsociety.com";
const sesClient = sesRegion ? new SESClient({ region: sesRegion }) : null;

const sessions = new Map();
const socketByUser = new Map();
const rooms = new Map();
/** @type {Map<string, { socketId: string, shareName: string, username: string }>} */
const onlineLobby = new Map();

/** Unique 5-digit lobby code (10000–99999) per connected player. */
function allocPlayerCode() {
  for (let n = 0; n < 200; n += 1) {
    const code = String(Math.floor(10000 + Math.random() * 90000));
    let clash = false;
    for (const v of onlineLobby.values()) {
      if (v.shareName === code) {
        clash = true;
        break;
      }
    }
    if (!clash) return code;
  }
  return `${Date.now()}`.slice(-5);
}

function broadcastLobby() {
  const list = [...onlineLobby.entries()].map(([userId, v]) => ({
    userId,
    shareName: v.shareName,
    username: v.username,
  }));
  io.emit("lobby:players", list);
}

function findHostRoomId(userId) {
  for (const [rid, room] of rooms.entries()) {
    if (room.players[0].id === userId) return rid;
  }
  return null;
}

/** Gives a fighter the abilities they picked before the match: two for the Snake, one for everyone else. */
function grantStartingAbility(player, picked) {
  player.startingAbilityChosen = true;
  player.startingAbilities = [];
  const ids = [...new Set(Array.isArray(picked) ? picked : [picked])].slice(0, startingAbilitySlots(player.character));
  for (const buffId of ids) {
    if (BUFF_POOL.includes(buffId) && applyBuffToPlayerOnline(player, buffId).ok) player.startingAbilities.push(buffId);
  }
}

/** Resets scores, buffs, and positions for a fresh match, keeping who is playing. */
function resetOnlineMatch(room) {
  const fresh = createPlayers(null, null);
  const previous = room.players;
  room.players = room.players.map((p, i) => ({
    ...fresh[i],
    id: p.id,
    socketId: p.socketId,
    character: p.character,
    weapon: p.weapon,
    controls: p.controls,
  }));
  room.players.forEach((p, i) => {
    const old = previous[i];
    if (old.startingAbilityChosen) grantStartingAbility(p, old.startingAbilities);
    p.health = playerMaxHp(p);
  });
  Object.assign(room, {
    round: 1,
    projectiles: [],
    snakes: null,
    buffPickActive: false,
    buffPickOptions: null,
    buffPickInputUnlocked: false,
    buffLastOfferedKey: null,
    bindWaitIdx: -1,
    crownCeremony: null,
    suplex: null,
    matchOver: false,
    rematchReady: [false, false],
  });
}

function releaseGuest(room) {
  const [host] = room.players;
  resetOnlineMatch(room);
  room.players[1] = createPlayers(null, null)[1];
  room.roundResult = null;
  room.intermissionStartedAt = 0;
  room.lockUntil = 0;
  io.to(host.socketId).emit("match:opponent_left");
}

function detachUserFromRooms(userId, exceptRoomId, options = {}) {
  const silent = !!options.silent;
  for (const [rid, room] of [...rooms.entries()]) {
    if (rid === exceptRoomId) continue;
    if (room.players[0].id === userId) {
      if (!silent) {
        io.to(rid).emit("match:end", { reason: "Host left the match" });
      } else if (room.players[1].socketId) {
        // Only tell the guest: the host is moving on to another match.
        io.to(room.players[1].socketId).emit("match:end", { reason: "Host left the match" });
      }
      rooms.delete(rid);
    } else if (room.players[1].id === userId) {
      releaseGuest(room);
    }
  }
}

function clearGuestSlotEverywhere(userId) {
  for (const room of rooms.values()) {
    if (room.players[1].id === userId) releaseGuest(room);
  }
}

function createPlayers(hostUserId, hostSocketId) {
  return [
    {
      id: hostUserId,
      socketId: hostSocketId,
      x: 220,
      y: PLAYER_TOP_Y,
      vx: 0,
      vy: 0,
      onGround: true,
      jumpsUsed: 0,
      jumpHeld: false,
      health: 100,
      facing: 1,
      score: 0,
      controls: {},
      weapon: "sword",
      character: "knight",
      lastMeleeAt: 0,
      charging: false,
      chargeStart: 0,
      fireCooldownUntil: 0,
      orbAmmo: ORB_AMMO_PER_ROUND,
      lastShotAt: Date.now(),
      color: "#2f7dff",
      cardLoadout: [],
    },
    {
      id: null,
      socketId: null,
      x: 760,
      y: PLAYER_TOP_Y,
      vx: 0,
      vy: 0,
      onGround: true,
      jumpsUsed: 0,
      jumpHeld: false,
      health: 100,
      facing: -1,
      score: 0,
      controls: {},
      weapon: "sword",
      character: "knight",
      lastMeleeAt: 0,
      charging: false,
      chargeStart: 0,
      fireCooldownUntil: 0,
      orbAmmo: ORB_AMMO_PER_ROUND,
      lastShotAt: Date.now(),
      color: "#e44b4b",
      cardLoadout: [],
    },
  ];
}

function createHostRoom(hostUserId, hostSocketId) {
  const roomId = uuidv4();
  const players = createPlayers(hostUserId, hostSocketId);
  rooms.set(roomId, {
    id: roomId,
    round: 1,
    levelIndex: 0,
    players,
    projectiles: [],
    lockUntil: 0,
    intermissionStartedAt: 0,
    buffPickActive: false,
    buffPickLoser: 0,
    buffPickOptions: null,
    buffPickInputUnlocked: false,
    buffLastOfferedKey: null,
    blueMeleeBurstHits: 0,
    roundResult: null,
    crownCeremony: null,
    bindWaitIdx: -1,
    matchOver: false,
    rematchReady: [false, false],
  });
  io.to(hostSocketId).emit("match:start", { roomId, playerIndex: 0 });
  return roomId;
}

function attachGuestToRoom(roomId, guestUserId, guestSocketId) {
  const room = rooms.get(roomId);
  if (!room) return { ok: false, reason: "Room not found" };
  const p1 = room.players[1];
  if (p1.id != null && p1.id !== guestUserId) {
    return { ok: false, reason: "That match already has a red fighter" };
  }
  if (p1.socketId != null && p1.id === guestUserId) {
    p1.socketId = guestSocketId;
    io.to(guestSocketId).emit("match:start", { roomId, playerIndex: 1 });
    return { ok: true };
  }
  if (p1.socketId != null) {
    return { ok: false, reason: "Opponent is already connected" };
  }
  // Anything the host did against the empty slot while waiting doesn't count.
  const hostCheatHp = room.players[0].cheatHp;
  resetOnlineMatch(room);
  if (hostCheatHp) {
    room.players[0].cheatHp = hostCheatHp;
    room.players[0].health = playerMaxHp(room.players[0]);
  }
  room.roundResult = null;
  room.players[1].id = guestUserId;
  room.players[1].socketId = guestSocketId;
  const now = Date.now();
  room.intermissionStartedAt = now;
  room.lockUntil = now + 3000;
  io.to(guestSocketId).emit("match:start", { roomId, playerIndex: 1 });
  io.to(room.players[0].socketId).emit("match:countdown", { seconds: 3 });
  io.to(guestSocketId).emit("match:countdown", { seconds: 3 });
  return { ok: true };
}

app.use(cors());
app.use(express.json());

let addonSelection = defaultSelection();
let addonUpdatedAt = null;

function addonPayload() {
  return { ...resolveConfig(addonSelection), updatedAt: addonUpdatedAt };
}

app.get("/config", (_req, res) => {
  res.sendFile(path.join(__dirname, "config.html"));
});

app.get("/api/addon-config", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(addonPayload());
});

app.put("/api/addon-config", async (req, res) => {
  try {
    const next = sanitizeSelection(req.body);
    const updated = await pool.query(
      `INSERT INTO addon_config (id, payload, updated_at)
       VALUES ('live', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
       RETURNING updated_at`,
      [JSON.stringify(next)]
    );
    addonSelection = next;
    addonUpdatedAt = updated.rows[0].updated_at;
    res.set("Cache-Control", "no-store");
    res.json(addonPayload());
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("addon config save", err);
    res.status(500).json({ error: "Could not save add-on config" });
  }
});

// Only the game's public files are served; server code and config stay private.
const PUBLIC_FILES = new Set([
  "index.html", "styles.css", "game.js", "addonCatalog.js", "fighters.js", "safariFullscreen.js", "themeMusic.js",
  "config.html", "config.css", "config.js", "manifest.webmanifest",
  "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png",
]);
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.use("/assets", express.static(path.join(__dirname, "assets")));
app.get("/:file", (req, res, next) => {
  if (!PUBLIC_FILES.has(req.params.file)) return next();
  res.sendFile(path.join(__dirname, req.params.file));
});

function makeName() {
  const left = ["Swift", "Nova", "Brave", "Pixel", "Echo", "Turbo", "Lunar"];
  const right = ["Bat", "Dueler", "Panda", "Raven", "Knight", "Shark"];
  return `${left[Math.floor(Math.random() * left.length)]}${right[Math.floor(Math.random() * right.length)]}${Math.floor(
    Math.random() * 900 + 100
  )}`;
}

function makeCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function makeToken() {
  return crypto.randomBytes(32).toString("hex");
}

async function sendAuthCodeEmail(email, code) {
  if (!sesClient) {
    throw new Error("Missing AWS_SES_REGION (or AWS_REGION) in .env");
  }
  const command = new SendEmailCommand({
    Source: sesFromEmail,
    Destination: {
      ToAddresses: [email],
    },
    Message: {
      Subject: {
        Data: "Your DoubleDoof verification code",
        Charset: "UTF-8",
      },
      Body: {
        Text: {
          Data: `Your DoubleDoof login code is ${code}. It expires in 10 minutes.`,
          Charset: "UTF-8",
        },
        Html: {
          Data: `<p>Your DoubleDoof login code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
          Charset: "UTF-8",
        },
      },
    },
  });
  await sesClient.send(command);
}

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE,
      username TEXT UNIQUE NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_codes (
      id UUID PRIMARY KEY,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      used BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS friends (
      user_id UUID NOT NULL,
      friend_id UUID NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, friend_id)
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS addon_config (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  const existing = await pool.query("SELECT payload, updated_at FROM addon_config WHERE id = $1", ["live"]);
  if (!existing.rowCount) {
    addonSelection = defaultSelection();
    await pool.query("INSERT INTO addon_config (id, payload) VALUES ($1, $2::jsonb)", [
      "live",
      JSON.stringify(addonSelection),
    ]);
    const stamped = await pool.query("SELECT updated_at FROM addon_config WHERE id = $1", ["live"]);
    addonUpdatedAt = stamped.rows[0].updated_at;
  } else {
    addonSelection = sanitizeSelection(existing.rows[0].payload);
    addonUpdatedAt = existing.rows[0].updated_at;
  }
}

async function authMiddleware(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  const userId = sessions.get(token);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;
  req.token = token;
  next();
}

app.post("/api/auth/send-code", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: "Email required" });
      return;
    }
    const code = makeCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await pool.query(
      "INSERT INTO auth_codes (id, email, code, expires_at) VALUES ($1, $2, $3, $4)",
      [uuidv4(), email, code, expiresAt]
    );
    await sendAuthCodeEmail(email, code);
    res.json({ ok: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("SES send error", err);
    res.status(500).json({ error: "Failed to send email code" });
  }
});

app.post("/api/auth/verify", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const code = String(req.body.code || "").trim();
  const usernameInput = String(req.body.username || "").trim();
  if (!email || !code) {
    res.status(400).json({ error: "Email and code required" });
    return;
  }

  const codeRes = await pool.query(
    `SELECT id FROM auth_codes
     WHERE email = $1 AND code = $2 AND used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [email, code]
  );
  if (!codeRes.rowCount) {
    res.status(400).json({ error: "Invalid or expired code" });
    return;
  }
  await pool.query("UPDATE auth_codes SET used = TRUE WHERE id = $1", [codeRes.rows[0].id]);

  let user = await pool.query("SELECT id, email, username FROM users WHERE email = $1", [email]);
  if (!user.rowCount) {
    const usernameBase = usernameInput || makeName();
    const username = `${usernameBase.slice(0, 20)}${Math.floor(Math.random() * 99)}`;
    const newUser = await pool.query(
      "INSERT INTO users (id, email, username) VALUES ($1, $2, $3) RETURNING id, email, username",
      [uuidv4(), email, username]
    );
    user = newUser;
  }

  const token = makeToken();
  sessions.set(token, user.rows[0].id);
  res.json({ token, user: user.rows[0] });
});

app.get("/api/profile", authMiddleware, async (req, res) => {
  const user = await pool.query("SELECT id, email, username FROM users WHERE id = $1", [req.userId]);
  res.json(user.rows[0]);
});

app.put("/api/profile", authMiddleware, async (req, res) => {
  const username = String(req.body.username || "").trim();
  if (!username) {
    res.status(400).json({ error: "Username required" });
    return;
  }
  try {
    const updated = await pool.query(
      "UPDATE users SET username = $1 WHERE id = $2 RETURNING id, email, username",
      [username.slice(0, 24), req.userId]
    );
    res.json(updated.rows[0]);
  } catch (err) {
    res.status(400).json({ error: "Username already used" });
  }
});

app.get("/api/friends", authMiddleware, async (req, res) => {
  const friends = await pool.query(
    `SELECT u.id, u.username, u.email
     FROM friends f
     JOIN users u ON u.id = f.friend_id
     WHERE f.user_id = $1
     ORDER BY u.username`,
    [req.userId]
  );
  res.json({ friends: friends.rows });
});

app.post("/api/friends/invite", authMiddleware, async (req, res) => {
  const username = String(req.body.username || "").trim();
  if (!username) {
    res.status(400).json({ error: "Friend username required" });
    return;
  }
  const target = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
  if (!target.rowCount) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const friendId = target.rows[0].id;
  if (friendId === req.userId) {
    res.status(400).json({ error: "Cannot add yourself" });
    return;
  }
  await pool.query(
    "INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) ON CONFLICT (user_id, friend_id) DO NOTHING",
    [req.userId, friendId]
  );
  await pool.query(
    "INSERT INTO friends (user_id, friend_id) VALUES ($1, $2) ON CONFLICT (user_id, friend_id) DO NOTHING",
    [friendId, req.userId]
  );
  res.json({ ok: true });
});

app.get("/api/health", (_, res) => {
  res.json({ ok: true });
});

function settleOnlineBuffPick(room, buffId, replaceBuffId) {
  const loser = room.buffPickLoser;
  const pl = room.players[loser];
  if (!pl) return false;
  const needKeyBindPause =
    (buffId === "fireBreath" && !pl.fireBreath) ||
    (buffId === "groundPound" && !pl.groundPound) ||
    (buffId === "teleport" && !pl.teleport) ||
    (buffId === "suplex" && !pl.suplex);
  const applied = applyBuffToPlayerOnline(pl, buffId, replaceBuffId || null);
  if (!applied.ok) return false;
  room.buffPickActive = false;
  room.buffPickInputUnlocked = false;
  if (needKeyBindPause && pl.socketId) {
    room.bindWaitIdx = loser;
    room.intermissionStartedAt = 0;
    room.lockUntil = Date.now() + BIND_WAIT_MAX_MS;
  } else {
    room.intermissionStartedAt = Date.now();
    room.lockUntil = room.intermissionStartedAt + ROUND_INTERMISSION_MS;
  }
  return true;
}

/** Applies a weapon hit (melee swing or arrow) along with the attacker's weapon buffs. */
function landingArea(p) {
  const cx = p.x + PLAYER_BODY_W / 2;
  return { x: cx - HEAVY_LANDING_RANGE, y: p.y - 40, w: HEAVY_LANDING_RANGE * 2, h: PLAYER_BODY_H + 80 };
}

function applyWeaponHit(room, idx, weaponStats, now, dir) {
  const player = room.players[idx];
  const enemy = room.players[idx === 0 ? 1 : 0];
  weaponStats = { ...weaponStats, damage: weaponDamage(weaponStats, weaponStatsForId(enemy.weapon)) };
  let meleeDamage = Math.round(weaponStats.damage * (player.damageMult || 1));
  meleeDamage = Math.round(meleeDamage * secondWindDamageMultiplier(player));
  if (idx === 0 && (room.blueMeleeBurstHits || 0) > 0) {
    meleeDamage = CHEAT_BLUE_MELEE_BURST_DAMAGE;
    room.blueMeleeBurstHits -= 1;
  }
  if (player.echoSlash) {
    const echoTier = player.echoSlashTier || 1;
    const echoFrac = ECHO_SLASH_BONUS_FRAC + Math.max(0, echoTier - 1) * ECHO_SLASH_STACK_BONUS_FRAC;
    meleeDamage += Math.max(1, Math.round(weaponStats.damage * (player.damageMult || 1) * echoFrac));
  }
  enemy.health = Math.max(0, enemy.health - meleeDamage);
  if (player.vampSlash && player.health > 0) {
    const vampTier = player.vampSlashTier || 1;
    const healFrac = VAMP_SLASH_HEAL_FRAC + Math.max(0, vampTier - 1) * VAMP_SLASH_STACK_BONUS;
    player.health = Math.min(playerMaxHp(player), player.health + Math.max(1, Math.round(meleeDamage * healFrac)));
  }
  if (player.poisonSword) {
    const tier = player.poisonSwordTier != null ? player.poisonSwordTier : 1;
    applyPoison(enemy, now, POISON_DURATION_MS, POISON_TICK_MS, POISON_TICK_DAMAGE + Math.max(0, tier - 1));
  }
  const usesLeft = player.trapSeed && Number.isFinite(player.trapSeedUsesLeft) ? player.trapSeedUsesLeft : 0;
  if (usesLeft > 0) {
    player.trapSeedUsesLeft = usesLeft - 1;
    const ground = groundBelow(enemy.x, enemy.y + PLAYER_BODY_H, roomPlatforms(room), PLAYER_BODY_W, FLOOR_Y);
    const trapTier = player.trapSeedTier || 1;
    const durMs = TRAP_SEED_SPOT_DURATION_MS + Math.max(0, trapTier - 1) * 1500;
    room.projectiles.push({
      trapSeedSpot: true,
      spawnedAt: now,
      armedAt: now + TRAP_ARM_MS,
      expiresAt: now + durMs,
      x: Math.floor(enemy.x + (PLAYER_BODY_W - TRAP_SEED_SPOT_W) / 2),
      y: Math.floor(ground - TRAP_SEED_SPOT_H),
      w: TRAP_SEED_SPOT_W,
      h: TRAP_SEED_SPOT_H,
      vx: 0,
      vy: 0,
      targetIdx: idx === 0 ? 1 : 0,
      damage: 0,
    });
  }
  const push = applySnakeHit(player, enemy, weaponStats, dir, now);
  if (!room.suplex) enemy.x = clampPlayerX(enemy.x + push);
}

function finishOnlineRound(room) {
  const [p0, p1] = room.players;
  const winnerIdx = room.crownCeremony.winnerIdx;
  room.crownCeremony = null;
  const loserIdx = winnerIdx === 0 ? 1 : 0;
  const winnerHealth = room.players[winnerIdx].health;
  const loserHealth = room.players[loserIdx].health;
  const s0 = room.players[0].score;
  const s1 = room.players[1].score;
  room.roundResult = {
    winnerIdx,
    loserIdx,
    winnerHealth,
    loserHealth,
    winnerScore: room.players[winnerIdx].score,
    loserScore: room.players[loserIdx].score,
  };
  if (s0 >= WINS_TO_END_MATCH || s1 >= WINS_TO_END_MATCH) {
    room.matchOver = true;
    room.rematchReady = [false, false];
    room.intermissionStartedAt = 0;
    room.lockUntil = Date.now() + 24 * 60 * 60 * 1000;
    return;
  }
  room.round += 1;
  room.levelIndex = nextLevelIndex(room.levelIndex);
  room.intermissionStartedAt = Date.now();
  p0.health = playerMaxHp(p0);
  p1.health = playerMaxHp(p1);
    if (p0.groundPound) p0.groundPoundUsesLeft = 2 + (p0.groundPoundStack || 0);
    if (p1.groundPound) p1.groundPoundUsesLeft = 2 + (p1.groundPoundStack || 0);
    if (p0.teleport) p0.teleportUsesLeft = 1 + (p0.teleportStack || 0);
    if (p1.teleport) p1.teleportUsesLeft = 1 + (p1.teleportStack || 0);
    if (p0.trapSeed) p0.trapSeedUsesLeft = 2 + Math.max(0, (p0.trapSeedTier || 1) - 1);
    if (p1.trapSeed) p1.trapSeedUsesLeft = 2 + Math.max(0, (p1.trapSeedTier || 1) - 1);
    p0.orbAmmo = playerAmmoMax(p0);
    p1.orbAmmo = playerAmmoMax(p1);
    p0.lastShotAt = Date.now();
    p1.lastShotAt = Date.now();
  p0.x = 220;
  p1.x = 760;
  p0.facing = 1;
  p1.facing = -1;
  p0.y = PLAYER_TOP_Y;
  p1.y = PLAYER_TOP_Y;
  p0.vy = 0;
  p1.vy = 0;
  p0.onGround = true;
  p1.onGround = true;
  p0.jumpsUsed = 0;
  p1.jumpsUsed = 0;
  room.projectiles = [];
  room.snakes = null;
  room.players.forEach((p) => {
    p.charging = false;
    p.chargeStart = 0;
    p.orbReadyAt = 0;
    p.jumpedSinceLanding = false;
    p.jumpQueued = false;
    p.suplexReadyAt = 0;
    p.bowChargeStart = 0;
    p.fireBreathing = false;
    p.fireStartAt = 0;
    p.fireNextDamageAt = 0;
    p.fireCooldownUntil = 0;
    p.freezeRootUntil = 0;
    p.stunUntil = 0;
    p.coilUntil = 0;
    p.coilReadyAt = 0;
    p.poisonUntil = 0;
    p.poisonNextTickAt = 0;
    p.poisonTickDamage = 0;
    p.burnUntil = 0;
    p.burnNextTickAt = 0;
  });
  if (s0 < WINS_TO_END_MATCH && s1 < WINS_TO_END_MATCH) {
    const loserPlayer = room.players[loserIdx];
    const pick = pickRandomBuffTripletServer(room.buffLastOfferedKey, loserPlayer);
    const triplet = sanitizeBuffTripletForPlayerServer(pick.triplet, loserPlayer);
    room.buffPickActive = true;
    room.buffPickLoser = loserIdx;
    room.buffPickOptions = triplet;
    room.buffLastOfferedKey = [...triplet].sort().join("|");
    room.buffPickInputUnlocked = true;
    room.lockUntil = Date.now() + 10 * 60 * 1000;
  } else {
    room.lockUntil = room.intermissionStartedAt + ROUND_INTERMISSION_MS;
  }
}

/** The last round's winner wears the crown until they lose a round. */
function startCrownCeremony(room, winnerIdx, now) {
  room.crownCeremony = { winnerIdx, kept: room.roundResult?.winnerIdx === winnerIdx, startedAt: now };
  room.players[winnerIdx].score += 1;
  room.intermissionStartedAt = 0;
  room.lockUntil = now + CROWN_CEREMONY_MS + 1000;
  room.projectiles = [];
  room.suplex = null;
  for (const p of room.players) {
    p.vx = 0;
    p.charging = false;
    p.bowChargeStart = 0;
    p.fireBreathing = false;
    p.freezeRootUntil = 0;
    p.stunUntil = 0;
    p.coilUntil = 0;
    p.coilReadyAt = 0;
  }
}

function updateCrownCeremony(room, platforms, now) {
  for (const p of room.players) {
    if (p.onGround && p.vy >= 0) continue;
    const previousBottom = p.y + PLAYER_BODY_H;
    p.vy += GRAVITY;
    p.y += p.vy;
    let floor = PLAYER_TOP_Y + PLAYER_BODY_H;
    for (const plat of platforms) {
      const insideX = p.x + PLAYER_BODY_W > plat.x && p.x < plat.x + plat.w;
      if (insideX && previousBottom <= plat.y && plat.y < floor) floor = plat.y;
    }
    if (p.vy >= 0 && p.y + PLAYER_BODY_H >= floor) {
      p.y = floor - PLAYER_BODY_H;
      p.vy = 0;
      p.onGround = true;
    }
  }
  if (now - room.crownCeremony.startedAt >= CROWN_CEREMONY_MS) finishOnlineRound(room);
}

function updateRoom(room) {
  const now = Date.now();
  const platforms = roomPlatforms(room);
  if (room.crownCeremony) {
    updateCrownCeremony(room, platforms, now);
    return;
  }
  if (room.matchOver) return;
  if (room.buffPickActive) {
    // Players have unlimited time; only auto-pick if the loser has left the room.
    if (!room.players[room.buffPickLoser]?.socketId) {
      const opts = Array.isArray(room.buffPickOptions) ? room.buffPickOptions : [];
      const pick = opts[Math.floor(Math.random() * opts.length)];
      const pl = room.players[room.buffPickLoser];
      const loadout = pl ? ensurePlayerCardLoadout(pl) : [];
      const replace =
        pick && pl && !loadout.includes(pick) && loadout.length >= CARD_LOADOUT_MAX
          ? loadout[Math.floor(Math.random() * loadout.length)]
          : null;
      if (!pick || !settleOnlineBuffPick(room, pick, replace)) {
        room.buffPickActive = false;
        room.buffPickInputUnlocked = false;
        room.intermissionStartedAt = Date.now();
        room.lockUntil = room.intermissionStartedAt + ROUND_INTERMISSION_MS;
      }
    }
    return;
  }
  if (room.lockUntil > now) return;
  room.bindWaitIdx = -1;
  if (room.suplex) {
    const { idx } = room.suplex;
    if (stepSuplex(room.suplex, room.players[idx], room.players[1 - idx], now)) room.suplex = null;
  }

  for (let pi = 0; pi < room.players.length; pi += 1) {
    const p = room.players[pi];
    const ammoMax = playerAmmoMax(p);
    const ammo = p.orbAmmo != null ? p.orbAmmo : ammoMax;
    if (ammo < ammoMax) {
      const lastShotAt = p.lastShotAt || 0;
      if (now - lastShotAt >= AMMO_RELOAD_IDLE_MS) {
        p.orbAmmo = ammoMax;
        p.lastShotAt = now;
      }
    }
    if (room.suplex) continue;
    const left = !!p.controls.left;
    const right = !!p.controls.right;
    const jump = !!p.controls.jump;
    // Presses are queued on arrival, so a quick tap between two ticks still counts.
    const jumpPressed = !!p.jumpQueued;
    p.jumpQueued = false;
    const rooted = (p.freezeRootUntil || 0) > now || isStunned(p, now) || isCoiled(p, now);
    const engulfedByEnemyFire = playerInEnemyFire(room, pi);
    if (p.fireBreathing && engulfedByEnemyFire) {
      p.fireBreathing = false;
      p.fireCooldownUntil = Math.max(p.fireCooldownUntil || 0, now + FIRE_BREATH_COOLDOWN_MS);
    }
    if (p.fireBreathing && now - (p.fireStartAt || now) >= FIRE_BREATH_MAX_HOLD_MS) {
      p.fireBreathing = false;
      p.fireCooldownUntil = Math.max(p.fireCooldownUntil || 0, now + FIRE_BREATH_COOLDOWN_MS);
    }
    const moveSpeedBase = 4 * (engulfedByEnemyFire ? FIRE_BREATH_SLOW_MULT : 1);
    const secondWindSpeedMult = (() => {
      if (!p.secondWind) return 1;
      const hp = playerMaxHp(p);
      const ratio = hp > 0 ? (p.health ?? hp) / hp : 1;
      if (ratio > SECOND_WIND_HP_THRESHOLD) return 1;
      return 1 + SECOND_WIND_SPEED_BONUS + Math.max(0, (p.secondWindTier || 1) - 1) * SECOND_WIND_STACK_BONUS;
    })();
    const moveSpeed = moveSpeedBase * secondWindSpeedMult;
    p.vx = 0;
    if (left !== right && !isStunned(p, now)) {
      p.facing = right ? 1 : -1;
      if (!rooted) p.vx = p.facing * moveSpeed;
    }
    if (!rooted && jumpPressed) {
      if (p.infiniteJumps) {
        p.vy = JUMP_VELOCITY * (1 + 0.06 * (p.skyJumpStacks || 0));
        p.jumpedSinceLanding = true;
        p.onGround = false;
        p.jumpsUsed = Math.min((p.jumpsUsed || 0) + 1, 9);
      } else if (p.onGround || (p.jumpsUsed || 0) < 2) {
        p.vy = JUMP_VELOCITY;
        p.jumpedSinceLanding = true;
        p.onGround = false;
        p.jumpsUsed = (p.jumpsUsed || 0) + 1;
      }
    }
    p.jumpHeld = jump;
    const wasOnGround = !!p.onGround;
    const previousBottom = p.y + PLAYER_BODY_H;
    p.vy += GRAVITY * gravityMult(p);
    p.x = clampPlayerX(p.x + p.vx);
    p.y += p.vy;
    clampToCeiling(p);
    const bottom = p.y + PLAYER_BODY_H;
    let landed = false;
    if (p.vy >= 0) {
      for (const plat of platforms) {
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
    if (!landed && p.y >= PLAYER_TOP_Y) {
      p.y = PLAYER_TOP_Y;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
    } else if (!landed) {
      p.onGround = false;
    }
    if (!wasOnGround && p.onGround && p.heavyLanding) {
      if (p.jumpedSinceLanding) killSnakesIn(room.snakes, landingArea(p), platforms, bodyRect(p));
      const enemy = room.players[pi === 0 ? 1 : 0];
      if (heavyLandingHits(p, enemy, HEAVY_LANDING_RANGE) && !platformBlocksHit(room, p, enemy, platforms)) {
        const tier = p.heavyLandingTier || 1;
        const dmg = HEAVY_LANDING_DAMAGE + Math.max(0, tier - 1) * HEAVY_LANDING_STACK_BONUS;
        enemy.health = Math.max(0, enemy.health - dmg);
        enemy.vy = Math.min(enemy.vy || 0, HEAVY_LANDING_UPWARD_VY);
        enemy.jumpedSinceLanding = false;
        enemy.onGround = false;
        enemy.jumpsUsed = Math.max(enemy.jumpsUsed || 0, 1);
      }
    }
  }

  const p0 = room.players[0];
  const p1 = room.players[1];

  for (let ai = 0; ai < 2; ai += 1) {
    const at = room.players[ai];
    const def = room.players[ai === 0 ? 1 : 0];
    if (!at.fireBreathing || !def) continue;
    if (!at.fireNextDamageAt || at.fireNextDamageAt < now - FIRE_BREATH_TICK_MS * 4) {
      at.fireNextDamageAt = now;
    }
    const flame = fireBreathRectForPlayer(at);
    killSnakesIn(room.snakes, flame, platforms, bodyRect(at), `fire:${ai}:${at.fireSnakeSeq || 0}`);
    const burning = rectsOverlap(flame, bodyRect(def)) && !platformBlocksHit(room, at, def, platforms);
    while (at.fireNextDamageAt <= now) {
      if (burning) {
        const heldMs = Math.max(0, at.fireNextDamageAt - (at.fireStartAt || at.fireNextDamageAt));
        const tierBonus = ((at.fireBreathTier || 1) - 1) * 2;
        const dmg = FIRE_BREATH_BASE_DAMAGE + Math.floor(heldMs / 1000) + tierBonus;
        def.health = Math.max(0, def.health - dmg);
      }
      at.fireNextDamageAt += FIRE_BREATH_TICK_MS;
    }
  }

  for (const p of room.players) {
    if (!p) continue;
    for (let i = takeDueTicks(p, "poison", now, POISON_TICK_MS); i > 0; i -= 1) {
      const tickDmg = p.poisonTickDamage != null ? p.poisonTickDamage : POISON_TICK_DAMAGE;
      p.health = Math.max(0, p.health - tickDmg);
    }
  }

  for (const p of room.players) {
    if (!p) continue;
    for (let i = takeDueTicks(p, "burn", now, BURN_TICK_MS); i > 0; i -= 1) {
      p.health = Math.max(0, p.health - (p.burnTickDamage || BURN_TICK_DAMAGE));
    }
  }

  room.projectiles.forEach((shot) => {
    if ((shot.dormantUntil || 0) > now) return;
    if (shot.arrow) {
      // Arrows fly until they hit the opponent, a platform, or the edge of the map.
      const victim = room.players[shot.targetIdx];
      const contact = stepArrow(shot, bodyRect(victim), platforms);
      if (contact !== "platform" && shootSnake(room.snakes, shot, bodyRect(victim))) {
        shot.dead = true;
      } else if (contact === "target") {
        applyWeaponHit(room, shot.shooterIdx, { ...weaponStatsForId("bow"), damage: shot.damage }, now, shot.vx >= 0 ? 1 : -1);
        if (shot.burnDamage) {
          const burning = (victim.burnUntil || 0) > now;
          victim.burnTickDamage = shot.burnDamage;
          victim.burnUntil = Math.max(victim.burnUntil || 0, now + BURN_DURATION_MS);
          if (!burning) victim.burnNextTickAt = now + BURN_TICK_MS;
        }
        shot.dead = true;
      } else if (contact === "platform" || shot.x + shot.w < 0 || shot.x > VIEW_W) {
        shot.dead = true;
      }
      return;
    }
    if (shot.trapSeedSpot) {
      if ((shot.expiresAt || 0) <= now) {
        shot.dead = true;
        return;
      }
      if ((shot.armedAt || 0) > now) return;
      const target = room.players[shot.targetIdx];
      const hit =
        shot.x < target.x + PLAYER_BODY_W &&
        shot.x + shot.w > target.x &&
        shot.y < target.y + PLAYER_BODY_H &&
        shot.y + shot.h > target.y;
      if (hit) {
        applyPoison(target, now, TRAP_SEED_POISON_DURATION_MS, TRAP_SEED_POISON_TICK_MS, TRAP_SEED_POISON_TICK_DAMAGE);
        shot.dead = true;
      }
      return;
    }
    if (shot.venom && shot.expiresAt <= now) {
      shot.dead = true;
      return;
    }
    shot.x += shot.vx;
    shot.y += shot.vy || 0;
    const shotRect = { x: shot.x, y: shot.y, w: shot.w, h: shot.h };
    for (const plat of platforms) {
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
    const target = room.players[shot.targetIdx];
    if (shootSnake(room.snakes, shot, bodyRect(target))) {
      shot.dead = true;
      return;
    }
    const hit =
      shot.x < target.x + PLAYER_BODY_W &&
      shot.x + shot.w > target.x &&
      shot.y < target.y + PLAYER_BODY_H &&
      shot.y + shot.h > target.y;
    if (hit) {
      target.health = Math.max(0, target.health - shot.damage);
      if (shot.fireBurst) {
        target.burnTickDamage = BURN_TICK_DAMAGE;
        target.burnUntil = Math.max(target.burnUntil || 0, now + BURN_DURATION_MS);
        target.burnNextTickAt = now + BURN_TICK_MS;
      }
      if (shot.freezeRootMs) {
        target.freezeRootUntil = Math.max(target.freezeRootUntil || 0, Date.now() + shot.freezeRootMs);
        target.vx = 0;
      }
      shot.dead = true;
    }
    if (shot.x < 0 || shot.x + shot.w > VIEW_W) {
      if ((shot.ricochetLeft || 0) > 0) {
        shot.ricochetLeft -= 1;
        shot.vx = -(shot.vx || 0);
        shot.x = Math.max(0, Math.min(VIEW_W - shot.w, shot.x));
      } else {
        shot.dead = true;
      }
    }
    if (shot.x < -100 || shot.x > 1200) shot.dead = true;
  });
  room.projectiles = room.projectiles.filter((s) => !s.dead);

  if (normalizeLevelIndex(room.levelIndex) === SNAKE_LEVEL_INDEX) {
    room.snakes = room.snakes || createSnakes();
    // Fighters caught in a suplex can't fight back, so snakes leave them alone.
    stepSnakes(room.snakes, 1000 / 60, room.suplex ? [] : room.players, platforms, {
      bodyW: PLAYER_BODY_W, bodyH: PLAYER_BODY_H, floorY: FLOOR_Y, viewW: VIEW_W, maxHp: playerMaxHp,
    });
  }

  if (p0.health <= 0 || p1.health <= 0) startCrownCeremony(room, p0.health <= 0 ? 1 : 0, now);
}

setInterval(() => {
  for (const room of rooms.values()) {
    // Two physics steps per 30Hz tick match the 60 steps per second of local play.
    updateRoom(room);
    updateRoom(room);
    io.to(room.id).emit("match:state", {
      serverNow: Date.now(),
      bindWaitIdx: room.bindWaitIdx,
      round: room.round,
      levelIndex: normalizeLevelIndex(room.levelIndex),
      players: room.players.map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        health: p.health,
        maxHealth: playerMaxHp(p),
        facing: p.facing,
        score: p.score,
        color: p.color,
        weapon: p.weapon || "sword",
        character: p.character || "knight",
        charging: p.charging,
        vx: p.vx,
        meleeCooldownMult: p.meleeCooldownMult,
        meleeRangeScale: p.meleeRangeScale,
        meleeSwingScale: p.meleeSwingScale,
        lastMeleeAt: p.lastMeleeAt || 0,
        chargeStartAt: p.charging ? p.chargeStart : 0,
        instantMaxCharge: !!p.instantMaxCharge,
        maxAmmo: playerAmmoMax(p),
        infiniteAmmo: !!p.infiniteAmmo,
        buffStacks: p.buffStacks || {},
        suplex: !!p.suplex,
        suplexReadyAt: p.suplexReadyAt || 0,
        orbReadyAt: p.orbReadyAt || 0,
        bowChargeMs: p.bowChargeStart ? Date.now() - p.bowChargeStart : null,
        fireBreath: !!p.fireBreath,
        groundPound: !!p.groundPound,
        groundPoundUsesLeft: p.groundPoundUsesLeft != null ? p.groundPoundUsesLeft : 0,
        teleport: !!p.teleport,
        teleportUsesLeft: p.teleportUsesLeft != null ? p.teleportUsesLeft : 0,
        poisonUntil: p.poisonUntil || 0,
        burnUntil: p.burnUntil || 0,
        burnNextTickAt: p.burnNextTickAt || 0,
        freezeRootUntil: p.freezeRootUntil || 0,
        stunUntil: p.stunUntil || 0,
        coilUntil: p.coilUntil || 0,
        fireBreathing: !!p.fireBreathing,
        fireStartAt: p.fireStartAt || 0,
        orbAmmo: p.orbAmmo != null ? p.orbAmmo : ORB_AMMO_PER_ROUND,
        cardLoadout: Array.isArray(p.cardLoadout) ? p.cardLoadout : [],
      })),
      projectiles: room.projectiles,
      snakes: room.snakes || null,
      suplex: room.suplex || null,
      lockUntil: room.lockUntil,
      intermissionStartedAt: room.intermissionStartedAt,
      buffPickActive: room.buffPickActive,
      buffPickLoser: room.buffPickLoser,
      buffPickInputUnlocked: room.buffPickInputUnlocked,
      buffPickOptions: room.buffPickOptions,
      roundResult: room.roundResult,
      matchOver: !!room.matchOver,
      rematchWaiting: !!room.matchOver && Array.isArray(room.rematchReady) && room.rematchReady.some(Boolean),
      crownCeremony: room.crownCeremony && {
        winnerIdx: room.crownCeremony.winnerIdx,
        kept: room.crownCeremony.kept,
        elapsedMs: Date.now() - room.crownCeremony.startedAt,
      },
    });
  }
}, 1000 / 30);

io.use((socket, next) => {
  socket.userId = uuidv4();
  next();
});

io.on("connection", (socket) => {
  // A malformed or failing message must never take down the server for everyone.
  const listen = socket.on.bind(socket);
  socket.on = (event, handler) =>
    listen(event, (payload, ack) => {
      try {
        handler(payload && typeof payload === "object" ? payload : {}, typeof ack === "function" ? ack : undefined);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`socket event ${event} failed`, err);
      }
    });
  const shareName = allocPlayerCode();
  const username = "";
  onlineLobby.set(socket.userId, { socketId: socket.id, shareName, username });
  socketByUser.set(socket.userId, socket.id);
  socket.emit("lobby:self", { shareName, userId: socket.userId });

  for (const [rid, room] of rooms.entries()) {
    const idx = room.players.findIndex((p) => p.id === socket.userId);
    if (idx < 0) continue;
    room.players[idx].socketId = socket.id;
    socket.emit("match:start", { roomId: rid, playerIndex: idx });
  }

  broadcastLobby();

  socket.on("lobby:list", () => {
      const self = onlineLobby.get(socket.userId);
      if (self) {
        socket.emit("lobby:self", { shareName: self.shareName, userId: socket.userId });
      }
      socket.emit(
        "lobby:players",
        [...onlineLobby.entries()].map(([userId, v]) => ({
          userId,
          shareName: v.shareName,
          username: v.username,
        }))
      );
    });

    socket.on("room:create", () => {
      clearGuestSlotEverywhere(socket.userId);
      if (findHostRoomId(socket.userId)) {
        socket.emit("game:error", { message: "You already have a match as host" });
        return;
      }
      createHostRoom(socket.userId, socket.id);
      broadcastLobby();
    });

    socket.on("join:code", ({ code }, ack) => {
      const done = typeof ack === "function" ? ack : () => {};
      const targetCode = String(code || "").trim();
      if (!/^\d{5}$/.test(targetCode)) {
        const message = "Enter a valid 5-digit host code";
        socket.emit("game:error", { message });
        done({ ok: false, message });
        return;
      }
      let hostUserId = null;
      for (const [uid, v] of onlineLobby.entries()) {
        if (v.shareName === targetCode) {
          hostUserId = uid;
          break;
        }
      }
      if (!hostUserId) {
        const message = "No host found with that code";
        socket.emit("game:error", { message });
        done({ ok: false, message });
        return;
      }
      if (hostUserId === socket.userId) {
        const message = "That is your own host code";
        socket.emit("game:error", { message });
        done({ ok: false, message });
        return;
      }
      const roomId = findHostRoomId(hostUserId);
      if (!roomId) {
        const message = "That host has not started hosting yet";
        socket.emit("game:error", { message });
        done({ ok: false, message });
        return;
      }
      detachUserFromRooms(socket.userId, roomId, { silent: true });
      const joined = attachGuestToRoom(roomId, socket.userId, socket.id);
      if (!joined.ok) {
        const message = joined.reason || "Could not join that host";
        socket.emit("game:error", { message });
        done({ ok: false, message });
        return;
      }
      broadcastLobby();
      done({ ok: true, message: "Joined host room" });
    });

    socket.on("invite:send", ({ targetUserId }) => {
      const target = String(targetUserId || "");
      if (!target || target === socket.userId) return;
      const entry = onlineLobby.get(target);
      if (!entry) {
        socket.emit("game:error", { message: "That player is not online" });
        return;
      }

      const targetHostRoomId = findHostRoomId(target);
      if (targetHostRoomId) {
        const room = rooms.get(targetHostRoomId);
        const p1 = room.players[1];
        if (p1.socketId != null && p1.id != null && p1.id !== socket.userId) {
          socket.emit("game:error", { message: "That player's match is full" });
          return;
        }
        detachUserFromRooms(socket.userId, targetHostRoomId, { silent: true });
        const joined = attachGuestToRoom(targetHostRoomId, socket.userId, socket.id);
        if (!joined.ok) {
          socket.emit("game:error", { message: joined.reason });
          return;
        }
        broadcastLobby();
        return;
      }

      clearGuestSlotEverywhere(socket.userId);
      let roomId = findHostRoomId(socket.userId);
      if (!roomId) {
        roomId = createHostRoom(socket.userId, socket.id);
      } else {
        const room = rooms.get(roomId);
        const p1 = room.players[1];
        if (p1.socketId != null && p1.id != null && p1.id !== target) {
          socket.emit("game:error", {
            message: "Your match already has an opponent. Wait until they disconnect to invite someone else.",
          });
          return;
        }
      }
      const fromShareName = onlineLobby.get(socket.userId)?.shareName || "Player";
      io.to(entry.socketId).emit("invite:incoming", {
        roomId,
        fromUserId: socket.userId,
        fromShareName,
      });
    });

    socket.on("invite:accept", ({ roomId: rid }) => {
      const roomId = String(rid || "");
      if (!rooms.has(roomId)) {
        socket.emit("game:error", { message: "That match no longer exists" });
        return;
      }
      detachUserFromRooms(socket.userId, roomId, { silent: true });
      const result = attachGuestToRoom(roomId, socket.userId, socket.id);
      if (!result.ok) {
        socket.emit("game:error", { message: result.reason });
        return;
      }
      broadcastLobby();
    });

    socket.on("invite:decline", () => {
      /* client-only UI cleanup; no server state */
    });

    socket.on("cheat:blue_melee_burst", ({ hits }) => {
      const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
      if (!room) return;
      const parsed = Number(hits);
      const grant = Number.isFinite(parsed) && parsed > 0 ? Math.min(100, Math.floor(parsed)) : CHEAT_BLUE_MELEE_BURST_HITS;
      room.blueMeleeBurstHits = (room.blueMeleeBurstHits || 0) + grant;
    });

    socket.on("cheat:win_hp", (payload) => {
      const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
      if (!room) return;
      const player = room.players.find((p) => p.socketId === socket.id);
      const parsed = Math.floor(Number(payload?.hp));
      const asked = parsed > 0 ? parsed : CHEAT_WIN_HP;
      const grant = Math.min(asked, CHEAT_WIN_HP_LIMIT - (player.cheatHp || 0));
      if (grant <= 0) return;
      player.cheatHp = (player.cheatHp || 0) + grant;
      if (player.health > 0) player.health = Math.min(playerMaxHp(player), player.health + grant);
    });

    socket.on("match:again", () => {
      const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
      if (!room || !room.matchOver) return;
      const idx = room.players.findIndex((p) => p.socketId === socket.id);
      if (idx < 0) return;
      room.rematchReady[idx] = true;
      if (!room.players[0].socketId || !room.players[1].socketId) return;
      if (!room.rematchReady[0] || !room.rematchReady[1]) return;
      resetOnlineMatch(room);
      room.roundResult = null;
      room.levelIndex = nextLevelIndex(room.levelIndex);
      room.intermissionStartedAt = Date.now();
      room.lockUntil = room.intermissionStartedAt + ROUND_INTERMISSION_MS;
    });

    socket.on("match:input", (payload) => {
      const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
      if (!room || room.matchOver) return;
      const idx = room.players.findIndex((p) => p.socketId === socket.id);
      const player = room.players[idx];
      const enemy = room.players[idx === 0 ? 1 : 0];
      if (!player) return;
      const attackerInFire = !!room.suplex || isStunned(player, Date.now()) || playerInEnemyFire(room, idx);

      const c = payload.controls || {};
      if (c.jump && !player.controls?.jump && !room.crownCeremony && !room.buffPickActive && !room.suplex && room.lockUntil <= Date.now()) {
        player.jumpQueued = true;
      }
      player.controls = { left: !!c.left, right: !!c.right, jump: !!c.jump };
      if (characterAllowed(payload.character, addonSelection, payload.playerLevel)) {
        player.character = payload.character;
      }
      if (weaponAllowed(payload.weapon, player.character || "knight", addonSelection, payload.playerLevel)) {
        const missing = playerMaxHp(player) - player.health;
        player.weapon = payload.weapon;
        // Keep any damage already taken when the weapon changes max health.
        player.health = Math.max(0, playerMaxHp(player) - missing);
      }
      // Only the first choice counts, so it can't be repeated or used to heal.
      if (!player.startingAbilityChosen) {
        const missing = playerMaxHp(player) - player.health;
        grantStartingAbility(player, payload.startingAbilities || payload.startingAbility);
        player.health = Math.max(0, playerMaxHp(player) - missing);
      }
      if (room.crownCeremony) return;
      if (payload.action === "cancel") {
        player.charging = false;
        player.bowChargeStart = 0;
        if (player.fireBreathing) player.fireCooldownUntil = Date.now() + FIRE_BREATH_COOLDOWN_MS;
        player.fireBreathing = false;
        return;
      }
      if (payload.action && (room.buffPickActive || room.lockUntil > Date.now())) return;
      if (payload.action === "bowChargeStart") {
        const now = Date.now();
        if (player.weapon === "bow" && !attackerInFire && !room.buffPickActive && room.lockUntil <= now) {
          player.bowChargeStart = now;
        }
      }
      if (payload.action === "bowChargeCancel") player.bowChargeStart = 0;
      if (payload.action === "melee") {
        const bowHeldMs = player.bowChargeStart ? Date.now() - player.bowChargeStart : 0;
        player.bowChargeStart = 0;
        if (attackerInFire) return;
        const rawStats = weaponStatsForId(player.weapon);
        const weaponStats = rawStats.id === "snake"
          ? { ...rawStats, cooldownMs: weaponCooldown(rawStats, weaponStatsForId(enemy?.weapon)) }
          : rawStats;
        const cdMult = player.meleeCooldownMult != null ? player.meleeCooldownMult : 1;
        const scaledCooldown = Math.round((weaponStats.cooldownMs || 0) * cdMult);
        const swingScale = player.meleeSwingScale != null ? player.meleeSwingScale : 1;
        const cooldownMs = scaledCooldown <= 0
          ? Math.max(1, Math.round((weaponStats.swingDurationMs || SWORD_SWING_MS) * swingScale))
          : weaponStats.id === "snake"
          ? Math.max(1, scaledCooldown)
          : Math.max(MIN_MELEE_COOLDOWN_MS, scaledCooldown);
        const now = Date.now();
        // Small allowance for network jitter between two inputs.
        if (now - (player.lastMeleeAt || 0) < cooldownMs - 50) return;
        player.lastMeleeAt = now;
        if (weaponStats.id === "bow") {
          if (room.buffPickActive || room.lockUntil > now) return;
          for (const arrow of createVolley(player, idx, PLAYER_BODY_W, bowHeldMs)) {
            room.projectiles.push({ ...arrow, targetIdx: idx === 0 ? 1 : 0 });
          }
          return;
        }
        player.x = clampPlayerX(player.x + cobraStrikeDistance(player, enemy, weaponStats, PLAYER_BODY_H, now));
        const spit = createVenomSpit(player, weaponStats, PLAYER_BODY_W, now);
        if (spit) room.projectiles.push({ ...spit, targetIdx: idx === 0 ? 1 : 0 });
        player.meleeSnakeSeq = (player.meleeSnakeSeq || 0) + 1;
        const swingStats = weaponStats.id === "staff" ? { ...weaponStats, rangeScale: STAFF_SWING_RANGE_SCALE } : weaponStats;
        killSnakesIn(room.snakes, meleeSnakeArea(player, swingStats, PLAYER_BODY_W, PLAYER_BODY_H), roomPlatforms(room), bodyRect(player), `melee:${idx}:${player.meleeSnakeSeq}`);
        if (meleeConnects(player, enemy, swingStats, PLAYER_BODY_H) && !platformBlocksHit(room, player, enemy)) {
          applyWeaponHit(room, idx, weaponStats, now, player.facing || 1);
        }
      }
      if (payload.action === "chargeStart") {
        if (Date.now() < (player.orbReadyAt || 0)) return;
        if (attackerInFire) return;
        if (player.fireBreathing || player.charging) return;
        if ((player.orbAmmo != null ? player.orbAmmo : playerAmmoMax(player)) < 1) return;
        player.charging = true;
        player.chargeStart = Date.now();
      }
      if (payload.action === "chargeRelease" && player.charging) {
        if (attackerInFire) {
          player.charging = false;
          return;
        }
        const heldMs = Date.now() - player.chargeStart;
        const orbCost = 1;
        const ammo = player.orbAmmo != null ? player.orbAmmo : playerAmmoMax(player);
        if (ammo < orbCost) {
          player.charging = false;
          return;
        }
        const cappedMs = player.instantMaxCharge
          ? CHARGE_SCALE_MS
          : Math.min(heldMs, MAX_CHARGE_MS);
        const shot = chargedShotFromHeldMs(cappedMs);
        const centerY = player.y + Math.floor(PLAYER_BODY_H * 0.42) + 3;
        const freezeBonus = player.freezeRootBonusMs || 0;
        const instBonus = (player.instantMaxCharge ? player.instantChargeBonusDmg || 0 : 0) + infiniteAmmoBonus(player);
        const burstCount = Math.max(1, player.burstCount || 1);
        const baseDamage =
          Math.round(shot.damage * (player.damageMult || 1) * secondWindDamageMultiplier(player)) +
          instBonus;
        const freezeTriangleUntil = player.freezeShot ? Date.now() + FREEZE_HIT_ROOT_MS + freezeBonus : 0;
        const freezeRootMs = player.freezeShot ? FREEZE_HIT_ROOT_MS + freezeBonus : 0;
        const spawn = (vx, vy = 0, xOffset = 0, delayMs = 0) =>
          room.projectiles.push({
            // Keep shots spawned near a wall on screen.
            x: Math.max(0, Math.min(VIEW_W - shot.w, player.x + 20 + xOffset)),
            y: centerY - shot.h / 2,
            w: shot.w,
            h: shot.h,
            vx,
            vy,
            damage: baseDamage,
            freezeTriangleUntil,
            freezeRootMs,
            ricochetLeft: player.ricochetOrb ? 1 + Math.max(0, (player.ricochetOrbTier || 1) - 1) : 0,
            dormantUntil: delayMs > 0 ? Date.now() + delayMs : 0,
            targetIdx: idx === 0 ? 1 : 0,
          });
        for (let i = 0; i < burstCount; i += 1) spawn(player.facing * shot.speed, 0, 0, i * 70);
        if (player.freezeShot) {
          const dir = player.facing >= 0 ? 1 : -1;
          spawn(player.facing * shot.speed, 0, -dir * FREEZE_TRAIL_ORB_OFFSET);
        }
        if (!player.infiniteAmmo) player.orbAmmo = ammo - orbCost;
        player.lastShotAt = Date.now();
        player.orbReadyAt = ORB_COOLDOWN_MS > 0 ? player.lastShotAt + ORB_COOLDOWN_MS : 0;
        player.charging = false;
      }
      if (payload.action === "fireStart" && player.fireBreath && playerIsDragon(player)) {
        if (attackerInFire) return;
        if (player.fireBreathing || (player.fireCooldownUntil || 0) > Date.now()) return;
        player.fireBreathing = true;
        player.fireStartAt = Date.now();
        player.fireNextDamageAt = Date.now();
        player.fireSnakeSeq = (player.fireSnakeSeq || 0) + 1;
        player.charging = false;
      }
      if (payload.action === "fireEnd") {
        if (player.fireBreathing) {
          player.fireCooldownUntil = Math.max(player.fireCooldownUntil || 0, Date.now() + FIRE_BREATH_COOLDOWN_MS);
          spawnFireBreathBurstForPlayer(room, idx);
        }
        player.fireBreathing = false;
      }
      if (payload.action === "groundPound" && player.groundPound) {
        if (attackerInFire) return;
        const usesLeft = Number.isFinite(player.groundPoundUsesLeft) ? player.groundPoundUsesLeft : 0;
        if (usesLeft <= 0) return;
        player.groundPoundUsesLeft = usesLeft - 1;
        const atkLayer = groundedLayerY(player);
        const defLayer = groundedLayerY(enemy);
        poundSnakes(room.snakes, atkLayer);
        if (atkLayer == null || defLayer == null || Math.abs(atkLayer - defLayer) > GROUND_POUND_LAYER_EPSILON) {
          return;
        }
        const dmg = Math.max(1, Math.round(playerMaxHp(enemy) * GROUND_POUND_DAMAGE_FRACTION));
        enemy.health = Math.max(0, enemy.health - dmg);
        enemy.vy = Math.min(enemy.vy || 0, GROUND_POUND_LAUNCH_VY);
        enemy.freezeRootUntil = Math.max(enemy.freezeRootUntil || 0, Date.now() + GROUND_POUND_FREEZE_MS);
        enemy.onGround = false;
        enemy.jumpsUsed = Math.max(enemy.jumpsUsed || 0, 1);
      }
      if (payload.action === "suplex" && !attackerInFire && canSuplex(player, enemy, PLAYER_BODY_H, Date.now()) && !platformBlocksHit(room, player, enemy)) {
        const world = { bodyW: PLAYER_BODY_W, bodyH: PLAYER_BODY_H, floorY: FLOOR_Y, clampX: clampPlayerX };
        room.suplex = createSuplex(idx, player, enemy, roomPlatforms(room), world, Date.now());
        for (const p of room.players) {
          p.coilUntil = 0;
          p.jumpedSinceLanding = false;
          p.jumpQueued = false;
          p.charging = false;
          p.bowChargeStart = 0;
          if (p.fireBreathing) p.fireCooldownUntil = Date.now() + FIRE_BREATH_COOLDOWN_MS;
          p.fireBreathing = false;
        }
      }
      if (payload.action === "teleport" && player.teleport) {
        if (attackerInFire) return;
        const usesLeft = Number.isFinite(player.teleportUsesLeft) ? player.teleportUsesLeft : 0;
        if (usesLeft <= 0) return;
        player.teleportUsesLeft = usesLeft - 1;
        placeBehind(player, enemy, PLAYER_BODY_W, clampPlayerX);
      }
    });

    socket.on("buff:pick", ({ buffId, replaceBuffId }) => {
      const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
      if (!room || !room.buffPickActive) return;
      const loser = room.buffPickLoser;
      if (room.players[loser].socketId !== socket.id) return;
      if (!Array.isArray(room.buffPickOptions) || !room.buffPickOptions.includes(buffId)) return;
      settleOnlineBuffPick(room, buffId, replaceBuffId || null);
    });

    for (const event of ["fire:bind:done", "ground:bind:done", "teleport:bind:done", "suplex:bind:done"]) {
      socket.on(event, () => {
        const room = [...rooms.values()].find((r) => r.players.some((p) => p.socketId === socket.id));
        if (!room || room.bindWaitIdx < 0) return;
        if (room.players[room.bindWaitIdx].socketId !== socket.id) return;
        room.bindWaitIdx = -1;
        room.intermissionStartedAt = Date.now();
        room.lockUntil = room.intermissionStartedAt + ROUND_INTERMISSION_MS;
      });
    }

    socket.on("match:join", ({ roomId }) => {
      if (rooms.has(roomId)) socket.join(roomId);
    });

    socket.on("disconnect", () => {
      socketByUser.delete(socket.userId);
      onlineLobby.delete(socket.userId);
      broadcastLobby();
      for (const [roomId, room] of rooms.entries()) {
        const idx = room.players.findIndex((p) => p.socketId === socket.id);
        if (idx < 0) continue;
        if (idx === 0) {
          io.to(roomId).emit("match:end", { reason: "Host disconnected" });
          rooms.delete(roomId);
        } else {
          releaseGuest(room);
        }
      }
    });
});

initDb()
  .then(() => {
    server.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error("Failed to init DB", err);
    process.exit(1);
  });
