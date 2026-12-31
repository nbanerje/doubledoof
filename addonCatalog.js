/**
 * Add-on packs for characters, color variants, and weapons.
 * Shared by the game server (require) and the browser (window.AddonCatalog).
 */
(function attachAddonCatalog(factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.AddonCatalog = api;
})(function buildAddonCatalog() {
  // `size` scales how big a weapon is drawn. Bigger weapons hit harder and have longer cooldowns.
  const ADDON_PACKS = [
    {
      id: "orc",
      name: "Orc",
      blurb: "Tusked brawler with a fur cloak and a skull belt.",
      colors: [
        { id: "forest", name: "Forest", swatch: "#7dae3a" },
        { id: "frost", name: "Frost", swatch: "#8eb4e0" },
      ],
      weapons: [
        { id: "club", name: "Spiked Club", size: 1.3, damage: 14, knockback: 62, cooldownMs: 750, swingDurationMs: 240, rangeScale: 0.92 },
        { id: "stone-axe", name: "Stone Axe", size: 1.45, damage: 17, knockback: 70, cooldownMs: 900, swingDurationMs: 270, rangeScale: 1.08 },
        { id: "flail", name: "Flail", size: 1.25, damage: 13, knockback: 58, cooldownMs: 700, swingDurationMs: 230, rangeScale: 1.34 },
      ],
    },
    {
      id: "asura",
      name: "Asura",
      blurb: "Six-armed crowned fighter. Royal gold or inferno red.",
      colors: [
        { id: "royal", name: "Royal", swatch: "#7a3ea8" },
        { id: "inferno", name: "Inferno", swatch: "#e23a2a" },
      ],
      weapons: [
        { id: "scimitar", name: "Scimitar", size: 1.05, damage: 9, knockback: 48, cooldownMs: 500, swingDurationMs: 180, rangeScale: 1.08 },
        { id: "bow", name: "Bow", size: 1.1, damage: 10, knockback: 28, cooldownMs: 550, swingDurationMs: 500, rangeScale: 1.48 },
        { id: "sun-mace", name: "Sun Mace", size: 1.5, damage: 18, knockback: 74, cooldownMs: 950, swingDurationMs: 280, rangeScale: 1.02 },
      ],
    },
    {
      id: "minotaur",
      name: "Minotaur",
      blurb: "Horned charger. Hide, corrupt, and frost colors.",
      colors: [
        { id: "hide", name: "Hide", swatch: "#8a4e2a" },
        { id: "corrupt", name: "Corrupt", swatch: "#3a3a42" },
        { id: "frost", name: "Frost", swatch: "#d5e6f4" },
      ],
      weapons: [
        { id: "double-axe", name: "Double Axe", size: 1.55, damage: 20, knockback: 78, cooldownMs: 1000, swingDurationMs: 300, rangeScale: 1.12 },
        { id: "bull-mace", name: "Bull Mace", size: 1.4, damage: 16, knockback: 66, cooldownMs: 850, swingDurationMs: 260, rangeScale: 0.96 },
        { id: "broadsword", name: "Broadsword", size: 1.2, damage: 12, knockback: 52, cooldownMs: 650, swingDurationMs: 200, rangeScale: 1.12 },
        { id: "spear", name: "Spear", size: 1.15, damage: 11, knockback: 40, cooldownMs: 600, swingDurationMs: 190, rangeScale: 1.55 },
      ],
    },
  ];

  const CORE_CHARACTERS = [
    { id: "knight", name: "Knight" },
    { id: "dragon", name: "Dragon" },
    { id: "funus", name: "Funus" },
  ];

  function defaultSelection() {
    const packs = {};
    for (const pack of ADDON_PACKS) {
      packs[pack.id] = {
        enabled: true,
        colors: Object.fromEntries(pack.colors.map((color) => [color.id, true])),
        weapons: Object.fromEntries(pack.weapons.map((weapon) => [weapon.id, true])),
      };
    }
    return { version: 1, packs };
  }

  function sanitizeSelection(input) {
    const next = defaultSelection();
    const src = input && typeof input === "object" && input.packs ? input.packs : {};
    for (const pack of ADDON_PACKS) {
      const row = src[pack.id];
      if (!row || typeof row !== "object") continue;
      if (typeof row.enabled === "boolean") next.packs[pack.id].enabled = row.enabled;
      if (row.colors && typeof row.colors === "object") {
        for (const color of pack.colors) {
          if (typeof row.colors[color.id] === "boolean") next.packs[pack.id].colors[color.id] = row.colors[color.id];
        }
      }
      if (row.weapons && typeof row.weapons === "object") {
        for (const weapon of pack.weapons) {
          if (typeof row.weapons[weapon.id] === "boolean") next.packs[pack.id].weapons[weapon.id] = row.weapons[weapon.id];
        }
      }
    }
    return next;
  }

  function weaponRecord(weapon) {
    return {
      id: weapon.id,
      name: weapon.name,
      size: weapon.size,
      damage: weapon.damage,
      knockback: weapon.knockback,
      cooldownMs: weapon.cooldownMs,
      swingDurationMs: weapon.swingDurationMs,
      rangeScale: weapon.rangeScale || 1,
    };
  }

  function resolveConfig(selection) {
    const clean = sanitizeSelection(selection);
    const playable = [];
    for (const pack of ADDON_PACKS) {
      const row = clean.packs[pack.id];
      if (!row.enabled) continue;
      const weapons = pack.weapons.filter((weapon) => row.weapons[weapon.id]).map(weaponRecord);
      if (!weapons.length) continue;
      for (const color of pack.colors) {
        if (!row.colors[color.id]) continue;
        playable.push({
          id: `${pack.id}:${color.id}`,
          label: `${pack.name} · ${color.name}`,
          body: pack.id,
          color: color.id,
          packId: pack.id,
          enabled: true,
          weapons,
        });
      }
    }
    return {
      version: 1,
      selection: clean,
      packs: ADDON_PACKS,
      playable,
      core: {
        characters: CORE_CHARACTERS,
        weapons: [
          { id: "sword", name: "Sword" },
          { id: "staff", name: "Staff" },
        ],
      },
    };
  }

  function isCoreCharacter(id) {
    return id === "knight" || id === "dragon" || id === "funus";
  }

  function parseCharacterId(id) {
    const text = String(id || "");
    const splitAt = text.indexOf(":");
    if (splitAt <= 0) return null;
    return { body: text.slice(0, splitAt), color: text.slice(splitAt + 1) };
  }

  /** Reward for reaching level 10. Any fighter can carry it. */
  const SNAKE_WEAPON = {
    id: "snake", name: "Snake", unlockLevel: 10, bonusOverOpponent: 5, bonusHp: 30,
    // `damage` only applies when both fighters carry a Snake.
    size: 1.4, damage: 15, knockback: 60, cooldownMs: 600, swingDurationMs: 240, rangeScale: 1.3,
  };

  /** Reward for reaching level 35. The Cobra starts with extra health, and more with the Snake weapon. */
  const SNAKE_FIGHTER = { id: "cobra:emerald", name: "Snake", body: "cobra", color: "emerald", unlockLevel: 35, bonusHp: 38, snakeBonusHp: 60 };

  function startingAbilitySlots(characterId) {
    return characterId === SNAKE_FIGHTER.id ? 2 : 1;
  }

  function weaponStatsForAddon(id) {
    for (const pack of [...ADDON_PACKS, { weapons: [SNAKE_WEAPON] }]) {
      const weapon = pack.weapons.find((entry) => entry.id === id);
      if (!weapon) continue;
      return {
        id: weapon.id,
        size: weapon.size,
        damage: weapon.damage,
        knockback: weapon.knockback,
        cooldownMs: weapon.cooldownMs,
        swingDurationMs: weapon.swingDurationMs,
        rangeScale: weapon.rangeScale || 1,
        bonusOverOpponent: weapon.bonusOverOpponent || 0,
        frames: 0,
      };
    }
    return null;
  }

  function weaponBonusHp(weaponId) {
    return weaponId === SNAKE_WEAPON.id ? SNAKE_WEAPON.bonusHp : 0;
  }

  /** Cobra health is +38, or +60 while holding the Snake. Other fighters get the Snake weapon's +30. */
  function loadoutBonusHp(characterId, weaponId) {
    if (characterId === SNAKE_FIGHTER.id) {
      return weaponId === SNAKE_WEAPON.id ? SNAKE_FIGHTER.snakeBonusHp : SNAKE_FIGHTER.bonusHp;
    }
    return weaponBonusHp(weaponId);
  }

  /** Base damage of a weapon. The Snake hits harder than whatever the opponent carries. */
  function weaponDamage(weaponStats, opponentStats) {
    if (!weaponStats.bonusOverOpponent || opponentStats.bonusOverOpponent) return weaponStats.damage;
    return opponentStats.damage + weaponStats.bonusOverOpponent;
  }

  /** The Snake recovers this many ms sooner than the opponent's weapon. */
  const SNAKE_COOLDOWN_UNDER = 100;

  function recoveryMs(stats) {
    const cooldown = stats?.cooldownMs || 0;
    if (cooldown <= 0) return stats?.swingDurationMs || 160;
    return cooldown;
  }

  /**
   * Attack wait for a weapon. The Snake recovers 100ms sooner than the opponent's
   * weapon. When both fighters carry a Snake, the listed 600ms cooldown applies.
   */
  function weaponCooldown(weaponStats, opponentStats) {
    if (!weaponStats || weaponStats.id !== "snake" || !opponentStats || opponentStats.id === "snake") {
      return weaponStats?.cooldownMs || 0;
    }
    return Math.max(1, recoveryMs(opponentStats) - SNAKE_COOLDOWN_UNDER);
  }

  const BOW_MAX_CHARGE_MS = 5000;
  const BOW_MAX_DAMAGE = 40;

  function bowChargeRatio(heldMs, shooter = null) {
    // Each Quick Draw stack adds 50% charge speed.
    const speed = 1 + 0.5 * buffStacks(shooter, "quickDraw");
    return Math.max(0, Math.min(1, ((heldMs || 0) * speed) / BOW_MAX_CHARGE_MS));
  }

  /** Straight-flying arrow fired by the bow. `x`/`y` are the shooter's body origin. */
  function createArrow(shooter, shooterIdx, bodyW, heldMs = 0) {
    const charge = bowChargeRatio(heldMs, shooter);
    const baseDamage = weaponStatsForAddon("bow").damage;
    const dir = (shooter.facing || 1) >= 0 ? 1 : -1;
    const w = 36;
    const h = 10;
    const centerX = shooter.x + bodyW / 2;
    return {
      arrow: true,
      spawnedAt: Date.now(),
      theme: parseCharacterId(shooter.character)?.color || "royal",
      // Starts at the shooter's center so point-blank targets are still hit.
      x: dir > 0 ? centerX : centerX - w,
      y: shooter.y + 8 - h / 2,
      w,
      h,
      vx: dir * 12,
      vy: 0,
      shooterIdx,
      charge,
      damage: Math.round(baseDamage + (BOW_MAX_DAMAGE - baseDamage) * charge),
    };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function pointInRect(x, y, r) {
    return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  }

  /** True when the segment between two points passes through the inside of `r`. */
  function segmentCrossesRect(x0, y0, x1, y1, r) {
    let t0 = 0;
    let t1 = 1;
    const axes = [
      [x0, x1 - x0, r.x, r.x + r.w],
      [y0, y1 - y0, r.y, r.y + r.h],
    ];
    for (const [start, delta, min, max] of axes) {
      if (delta === 0) {
        if (start <= min || start >= max) return false;
        continue;
      }
      const a = (min - start) / delta;
      const b = (max - start) / delta;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
      if (t0 >= t1) return false;
    }
    return true;
  }

  /**
   * True when a platform lies between the centers of two fighter bodies.
   * While a fighter is jumping through a platform, its midline decides which side they are on.
   */
  function platformBetween(platforms, a, b) {
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    return platforms.some((plat) => {
      const passing = pointInRect(ax, ay, plat) || pointInRect(bx, by, plat);
      const wall = passing ? { x: plat.x, y: plat.y + plat.h / 2 - 0.5, w: plat.w, h: 1 } : plat;
      return segmentCrossesRect(ax, ay, bx, by, wall);
    });
  }

  /** What an arrow runs into first along its flight: "target", "platform", or null. */
  function arrowContact(arrow, target, platforms) {
    const depth = (r) => (arrow.vx >= 0 ? r.x - arrow.x : arrow.x + arrow.w - (r.x + r.w));
    const targetDepth = rectsOverlap(arrow, target) ? depth(target) : Infinity;
    for (const plat of platforms) {
      if (rectsOverlap(arrow, plat) && depth(plat) <= targetDepth) return "platform";
    }
    return targetDepth === Infinity ? null : "target";
  }

  const SUPLEX_DAMAGE = 30;
  const SUPLEX_COOLDOWN_MS = 5000;
  const SUPLEX_STACK_DAMAGE = 10;
  const INFINITE_AMMO_STACK_DAMAGE = 3;

  /** How many times a fighter has taken this buff. */
  function buffStacks(player, id) {
    return player?.buffStacks?.[id] || 0;
  }

  function addBuffStack(player, id) {
    player.buffStacks = { ...player.buffStacks, [id]: buffStacks(player, id) + 1 };
  }

  function clearBuffStacks(player, id) {
    if (player.buffStacks) delete player.buffStacks[id];
  }

  /** Ammo can't go past infinite, so extra stacks add orb damage. */
  function infiniteAmmoBonus(player) {
    return Math.max(0, buffStacks(player, "infiniteAmmo") - 1) * INFINITE_AMMO_STACK_DAMAGE;
  }

  function suplexDamage(player) {
    return SUPLEX_DAMAGE + Math.max(0, buffStacks(player, "suplex") - 1) * SUPLEX_STACK_DAMAGE;
  }
  const SUPLEX_RANGE = 75;
  const SUPLEX_MS = 750;
  const SUPLEX_STUN_MS = 1000;

  function isStunned(p, now) {
    return (p?.stunUntil || 0) > now;
  }
  /** Fraction of the move spent grabbing before the throw starts. */
  const SUPLEX_GRAB = 0.2;

  function canSuplex(attacker, victim, bodyH, now) {
    return (
      !!attacker.suplex &&
      now >= (attacker.suplexReadyAt || 0) &&
      now >= (attacker.freezeRootUntil || 0) &&
      !isStunned(attacker, now) &&
      Math.abs(attacker.x - victim.x) <= SUPLEX_RANGE &&
      Math.abs(attacker.y - victim.y) < bodyH
    );
  }

  /** Plans a throw over the attacker's back onto the nearest ground below. */
  function createSuplex(idx, attacker, victim, platforms, world, now) {
    const { bodyW, bodyH, floorY, clampX } = world;
    const toward = victim.x === attacker.x ? attacker.facing || 1 : victim.x > attacker.x ? 1 : -1;
    const gap = 40;
    let dir = -toward;
    if (clampX(attacker.x + dir * gap) !== attacker.x + dir * gap) dir = toward;
    const toX = clampX(attacker.x + dir * gap);
    const fromFeet = Math.max(attacker.y, victim.y) + bodyH;
    let ground = floorY;
    for (const plat of platforms) {
      const over = toX + bodyW > plat.x && toX < plat.x + plat.w;
      if (over && plat.y >= fromFeet - 0.5 && plat.y < ground) ground = plat.y;
    }
    attacker.suplexReadyAt = now + SUPLEX_COOLDOWN_MS;
    attacker.facing = toward;
    return { idx, startedAt: now, dir, fromX: victim.x, fromY: victim.y, toX, toY: ground - bodyH };
  }

  /** Moves the victim along the throw. Returns true once they hit the ground. */
  function stepSuplex(s, attacker, victim, now) {
    const t = Math.min(1, Math.max(0, (now - s.startedAt) / SUPLEX_MS));
    const k = Math.max(0, (t - SUPLEX_GRAB) / (1 - SUPLEX_GRAB));
    const e = k * k * (3 - 2 * k);
    attacker.vx = attacker.vy = victim.vx = victim.vy = 0;
    victim.x = s.fromX + (s.toX - s.fromX) * e;
    victim.y = s.fromY + (s.toY - s.fromY) * k * k - Math.sin(Math.PI * k) * 70;
    if (t < 1) return false;
    victim.x = s.toX;
    victim.y = s.toY;
    victim.onGround = true;
    victim.jumpsUsed = 0;
    victim.health = Math.max(0, victim.health - suplexDamage(attacker));
    victim.stunUntil = now + SUPLEX_STUN_MS;
    return true;
  }

  /** How far the thrown fighter is flipped, in radians. */
  function suplexAngle(s, now) {
    const t = Math.min(1, Math.max(0, (now - s.startedAt) / SUPLEX_MS));
    const k = Math.max(0, (t - SUPLEX_GRAB) / (1 - SUPLEX_GRAB));
    return s.dir * Math.PI * Math.min(1, k * 1.3);
  }

  function isCoiled(p, now) {
    return (p?.coilUntil || 0) > now;
  }

  /** Powers only offered to Snake weapon users. Their effects come straight from `buffStacks`. */
  const SNAKE_BUFFS = ["venomSpit", "constrict", "toxicFangs", "cobraStrike"];

  function weaponBuffs(weaponId) {
    return weaponId === "bow" ? BOW_BUFFS : weaponId === "snake" ? SNAKE_BUFFS : [];
  }

  function weaponBuffAllowed(id, weaponId) {
    if (BOW_BUFFS.includes(id) || SNAKE_BUFFS.includes(id)) return weaponBuffs(weaponId).includes(id);
    return true;
  }

  function buffAvailable(id, player, isDragon, weaponId = "") {
    const hasBow = weaponId === "bow";
    if (!weaponBuffAllowed(id, weaponId)) return false;
    // Longer melee reach does nothing for a bow.
    if (id === "meleeLong" && hasBow) return false;
    return id !== "fireBreath" || isDragon;
  }

  /** Swaps out any offered buff the player can't take. */
  function replaceUnavailableBuffs(triplet, pool, player, isDragon, weaponId = "", weight = () => 1) {
    const out = [...triplet];
    for (let i = 0; i < out.length; i += 1) {
      if (buffAvailable(out[i], player, isDragon, weaponId)) continue;
      const choices = pool.filter((id) => !out.includes(id) && buffAvailable(id, player, isDragon, weaponId));
      // Keep each power's usual odds when swapping one in.
      let roll = Math.random() * choices.reduce((sum, id) => sum + weight(id), 0);
      out[i] = choices.find((id) => (roll -= weight(id)) <= 0) || choices[choices.length - 1] || "tank";
    }
    return includeWeaponBuff(out, pool, weaponId);
  }

  /** Powers only offered to bow users. Their effects come straight from `buffStacks`. */
  const BOW_BUFFS = ["multiShot", "quickDraw", "fireArrows", "homingArrows"];

  /** One arrow, plus a weaker follow-up arrow for each Multi-Shot stack. */
  function createVolley(shooter, shooterIdx, bodyW, heldMs = 0) {
    const arrow = createArrow(shooter, shooterIdx, bodyW, heldMs);
    const fire = buffStacks(shooter, "fireArrows");
    const homing = buffStacks(shooter, "homingArrows");
    if (fire) arrow.burnDamage = 0.5 + 0.25 * (fire - 1);
    if (homing) arrow.homing = 2.5 + homing;
    const volley = [arrow];
    for (let i = 1; i <= buffStacks(shooter, "multiShot"); i += 1) {
      volley.push({ ...arrow, damage: Math.max(1, Math.round(arrow.damage * 0.6)), dormantUntil: arrow.spawnedAt + i * 90 });
    }
    return volley;
  }

  /** Highest platform a homing arrow would fly into soon, if it cannot hit the target first. */
  function homingBlocker(arrow, target, platforms) {
    const dir = Math.sign(arrow.vx) || 1;
    const reach = Math.abs(arrow.vx) * 10 + 8;
    const lead = dir > 0 ? arrow.x + arrow.w : arrow.x;
    const near = dir > 0 ? lead - 4 : lead - reach;
    const far = dir > 0 ? lead + reach : lead + 4;
    const y0 = arrow.y - 2;
    const y1 = arrow.y + arrow.h + 2;
    let blocker = null;
    for (const plat of platforms) {
      if (plat.x + plat.w < near || plat.x > far) continue;
      if (y1 < plat.y || y0 > plat.y + plat.h) continue;
      if (!blocker || plat.y < blocker.y) blocker = plat;
    }
    if (!blocker) return null;
    // A target standing in front of the platform is still a valid hit.
    if (rectsOverlap(arrow, target)) {
      const targetGap = dir > 0 ? target.x - lead : lead - (target.x + target.w);
      const platGap = dir > 0 ? blocker.x - lead : lead - (blocker.x + blocker.w);
      if (targetGap <= platGap + 2) return null;
    }
    return blocker;
  }

  /** Moves an arrow one step and returns what it hit. Homing arrows steer vertically and climb over platforms. */
  function stepArrow(arrow, target, platforms) {
    if (!arrow.homing) {
      arrow.x += arrow.vx;
      return arrowContact(arrow, target, platforms);
    }
    const ahead = (target.x + target.w / 2 - (arrow.x + arrow.w / 2)) * Math.sign(arrow.vx);
    // Aim at the height a level shot would fly, so those stay straight.
    const dy = target.y + 8 - (arrow.y + arrow.h / 2);
    const blocker = homingBlocker(arrow, target, platforms);
    if (blocker) {
      // Rise over the platform instead of stopping against it.
      const rise = blocker.y - arrow.h - 2 - arrow.y;
      arrow.vy = Math.max(-arrow.homing * 2.2, Math.min(arrow.vy || 0, rise));
    } else {
      // Drop faster after a climb so the arrow can still reach someone on the ground.
      const down = arrow.homing * 2;
      arrow.vy = ahead > 0 ? Math.max(-arrow.homing, Math.min(down, dy)) : 0;
    }
    // Small steps keep fast-curving arrows from skipping through thin platforms.
    const steps = Math.max(1, Math.ceil(Math.abs(arrow.vy) / 6));
    for (let i = 0; i < steps; i += 1) {
      arrow.x += arrow.vx / steps;
      arrow.y += arrow.vy / steps;
      const contact = arrowContact(arrow, target, platforms);
      if (contact === "platform") {
        // Clip the arrow up so a climb that has not quite cleared the platform keeps flying.
        const hit = platforms.find((plat) => rectsOverlap(arrow, plat));
        if (hit) arrow.y = hit.y - arrow.h - 1;
        if (arrowContact(arrow, target, platforms) === "target") return "target";
        continue;
      }
      if (contact) return contact;
    }
    return null;
  }

  /** Makes sure bow and Snake users are offered at least one power for their weapon. */
  function includeWeaponBuff(triplet, pool, weaponId) {
    const own = weaponBuffs(weaponId);
    const choices = pool.filter((id) => own.includes(id) && !triplet.includes(id));
    if (!choices.length || triplet.some((id) => own.includes(id))) return triplet;
    const slots = triplet.map((id, i) => i).filter((i) => triplet[i] !== "triple");
    const out = [...triplet];
    const slot = slots.length ? slots[Math.floor(Math.random() * slots.length)] : 0;
    out[slot] = choices[Math.floor(Math.random() * choices.length)];
    return out;
  }

  /** Short-range glob spat out with each swing. It leaves from the tip of the swing. */
  function createVenomSpit(p, weaponStats, bodyW, now) {
    const n = weaponStats.id === "snake" ? buffStacks(p, "venomSpit") : 0;
    if (!n) return null;
    const dir = (p.facing || 1) >= 0 ? 1 : -1;
    const w = 18;
    const h = 14;
    return {
      venom: true,
      spawnedAt: now,
      expiresAt: now + 450 + 100 * (n - 1),
      x: p.x + bodyW / 2 + dir * 20 - w / 2,
      y: p.y + 8,
      w,
      h,
      vx: dir * 11,
      vy: 0,
      damage: Math.round((6 + 3 * (n - 1)) * (p.damageMult || 1)),
    };
  }

  /** Signed distance a swing lunges forward, stopping just short of an opponent ahead. */
  function cobraStrikeDistance(p, enemy, weaponStats, bodyH, now) {
    const n = weaponStats.id === "snake" ? buffStacks(p, "cobraStrike") : 0;
    if (!n || (p.freezeRootUntil || 0) > now || isCoiled(p, now)) return 0;
    const dir = (p.facing || 1) >= 0 ? 1 : -1;
    let dist = 70 + 25 * (n - 1);
    const ahead = (enemy.x - p.x) * dir;
    if (ahead > 0 && Math.abs(enemy.y - p.y) < bodyH) dist = Math.min(dist, Math.max(0, ahead - 36));
    return dir * dist;
  }

  /** Applies Snake on-hit powers and returns the signed knockback for the defender. */
  function applySnakeHit(p, enemy, weaponStats, dir, now) {
    const push = dir * weaponStats.knockback;
    if (weaponStats.id !== "snake") return push;
    const fangs = buffStacks(p, "toxicFangs");
    if (fangs) applyPoison(enemy, now, 3000, 1000, 3 + fangs);
    const coil = buffStacks(p, "constrict");
    if (!coil) return push;
    // A short break between holds keeps Constrict from locking someone down forever.
    if (now >= (enemy.coilReadyAt || 0)) {
      enemy.coilUntil = now + 700 + 250 * (coil - 1);
      enemy.coilReadyAt = enemy.coilUntil + Math.max(800, 2000 - 300 * (coil - 1));
    }
    return -dir * Math.max(0, Math.abs(enemy.x - p.x) - 36);
  }

  /** Farthest apart (center to center) two fighters can be for a melee hit. */
  function meleeReach(attacker, weaponStats) {
    return 64 * (attacker.meleeRangeScale || 1) * (weaponStats.rangeScale || 1);
  }

  function meleeConnects(attacker, defender, weaponStats, bodyH) {
    const dx = defender.x - attacker.x;
    // Fighters standing on the same spot can always hit each other.
    return Math.abs(dx) <= meleeReach(attacker, weaponStats) && dx * (attacker.facing || 1) >= 0 && Math.abs(defender.y - attacker.y) < bodyH;
  }

  /** Keeps a fighter's sprite on screen. */
  function clampToCeiling(p) {
    const top = 50;
    if (p.y < top) {
      p.y = top;
      if (p.vy < 0) p.vy = 0;
    }
  }

  /** Heavy Landing only speeds up the fall, so jump height stays the same. */
  function gravityMult(p) {
    if (!p.heavyLanding || p.onGround || p.vy <= 0) return 1;
    return 1.45 + Math.min(6, Math.max(0, (p.heavyLandingTier || 1) - 1)) * 0.12;
  }

  /** Only a landing from your own jump counts, so two fighters can't bounce each other forever. */
  function heavyLandingHits(p, enemy, range) {
    const jumped = !!p.jumpedSinceLanding;
    p.jumpedSinceLanding = false;
    return jumped && !!p.heavyLanding && Math.abs(enemy.x - p.x) <= range && Math.abs(enemy.y - p.y) <= 60;
  }

  /** Refreshes poison without delaying a tick that is already due or weakening a stronger poison. */
  function applyPoison(p, now, durationMs, tickMs, damage) {
    const active = (p.poisonUntil || 0) > now;
    p.poisonTickDamage = active ? Math.max(p.poisonTickDamage || 0, damage) : damage;
    if (!active || !p.poisonNextTickAt) p.poisonNextTickAt = now + tickMs;
    p.poisonUntil = Math.max(p.poisonUntil || 0, now + durationMs);
  }

  /** Top of the nearest ground at or below a fighter's feet. */
  function groundBelow(x, feet, platforms, bodyW, floorY) {
    let ground = floorY;
    for (const plat of platforms) {
      if (x + bodyW > plat.x && x < plat.x + plat.w && plat.y >= feet - 0.5 && plat.y < ground) ground = plat.y;
    }
    return ground;
  }

  const TRAP_ARM_MS = 500;

  /** Counts the damage ticks due by `now`, including one that lands exactly when the effect ends. */
  function takeDueTicks(p, kind, now, tickMs) {
    const until = p[`${kind}Until`] || 0;
    const key = `${kind}NextTickAt`;
    if (!until) return 0;
    if (!p[key] || p[key] < now - tickMs * 3) {
      if (until <= now) return 0;
      p[key] = now;
    }
    let ticks = 0;
    while (p[key] <= now && p[key] <= until) {
      ticks += 1;
      p[key] += tickMs;
    }
    return ticks;
  }

  /** Left edge of a fire bolt. It starts inside the shooter so overlapping opponents are still hit. */
  function fireBoltX(x, dir, bodyW, boltW) {
    return dir > 0 ? x + bodyW / 2 - 22 : x + bodyW / 2 - boltW + 22;
  }

  function placeBehind(p, enemy, bodyW, clampX) {
    const dir = enemy.facing || 1;
    p.x = clampX(enemy.x - dir * (bodyW + 10));
    p.y = enemy.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = enemy.x === p.x ? dir : enemy.x > p.x ? 1 : -1;
  }

  /** Every extra stack of an owned power makes attacks 10% faster. */
  function stackCooldownMult(p) {
    const extra = Object.values(p.buffStacks || {}).reduce((sum, n) => sum + Math.max(0, n - 1), 0);
    return Math.max(0.2, 0.9 ** extra);
  }

  /** Deepwood Reach has snakes hanging overhead. After 30 seconds of fighting they drop. */
  const SNAKE_LEVEL_INDEX = 11;
  const SNAKE_DELAY_MS = 30 * 1000;
  const SNAKE_BRANCH_Y = 112;
  const SNAKE_DROP_GAP_MS = 700;
  const SNAKE_COUNT = 10;
  /** Two hits kill a snake. A short hurt window keeps one swing from counting twice. */
  const SNAKE_HP = 2;
  const SNAKE_HURT_MS = 180;
  /** Twenty bites take a full health bar. A snake stays after it bites, so it waits before biting again. */
  const SNAKE_DAMAGE_FRACTION = 0.05;
  const SNAKE_BITE_MS = 1000;

  function createSnakes() {
    const left = 80;
    const right = 960;
    return {
      elapsedMs: 0,
      list: Array.from({ length: SNAKE_COUNT }, (_, i) => ({
        x: Math.round(left + ((right - left) * i) / (SNAKE_COUNT - 1)),
        y: SNAKE_BRANCH_Y + 56,
        vy: 0,
        dir: i % 2 ? -1 : 1,
        state: "hang",
        hp: SNAKE_HP,
        hurtUntil: 0,
        biteUntil: 0,
        dropAt: SNAKE_DELAY_MS + ((i * 3) % SNAKE_COUNT) * SNAKE_DROP_GAP_MS,
      })),
    };
  }

  function snakeRect(s) {
    return s.state === "crawl" ? { x: s.x - 28, y: s.y - 16, w: 56, h: 16 } : { x: s.x - 10, y: s.y - 56, w: 20, h: 56 };
  }

  /** Nearest living fighter. Dropped snakes chase this target instead of falling straight down. */
  function snakePrey(s, players, bodyW) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (!p || p.health <= 0) continue;
      const d = Math.abs(p.x + bodyW / 2 - s.x);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function chaseSnake(s, players, bodyW, viewW, speed) {
    const prey = snakePrey(s, players, bodyW);
    if (!prey) return false;
    const dx = prey.x + bodyW / 2 - s.x;
    if (Math.abs(dx) > 3) {
      s.dir = dx > 0 ? 1 : -1;
      s.x += s.dir * Math.min(speed, Math.abs(dx));
    }
    s.x = Math.max(30, Math.min(viewW - 30, s.x));
    return true;
  }

  /** Advances the snakes one 60 Hz step. `s.x` is the center and `s.y` the bottom of each snake. */
  function stepSnakes(snakes, dtMs, players, platforms, world) {
    const { bodyW, bodyH, floorY, viewW, maxHp } = world;
    snakes.elapsedMs += dtMs;
    for (const s of snakes.list) {
      if (s.state === "gone") continue;
      if (s.state === "hang") {
        if (snakes.elapsedMs < s.dropAt) continue;
        s.state = "fall";
      }
      if (s.state === "fall") {
        // Drop toward a fighter instead of falling straight down.
        chaseSnake(s, players, bodyW, viewW, 3.2);
        const before = s.y;
        s.vy = Math.min(9, s.vy + 0.3);
        s.y += s.vy;
        const ground = groundBelow(s.x - 10, before, platforms, 20, floorY);
        if (s.y >= ground) {
          s.y = ground;
          s.vy = 0;
          s.state = "crawl";
        }
      } else {
        if (!chaseSnake(s, players, bodyW, viewW, 2.1)) {
          s.x += s.dir * 1.6;
          if (s.x < 30 || s.x > viewW - 30) {
            s.x = Math.max(30, Math.min(viewW - 30, s.x));
            s.dir = -s.dir;
          }
        }
        if (groundBelow(s.x - 10, s.y, platforms, 20, floorY) > s.y) s.state = "fall";
      }
      // No bites once someone is already knocked out in this step.
      if (players.some((p) => p.health <= 0)) continue;
      const r = snakeRect(s);
      // Sprites are drawn taller than the hitbox, so falling snakes bite at the head.
      // Dropped snakes stay until they are killed or the round ends. Both fighters take the bite if they overlap.
      if ((s.biteUntil || 0) <= snakes.elapsedMs) {
        let bit = false;
        for (const victim of players) {
          if (!rectsOverlap(r, { x: victim.x, y: victim.y - 30, w: bodyW, h: bodyH + 30 })) continue;
          victim.health = Math.max(0, victim.health - Math.round(maxHp(victim) * SNAKE_DAMAGE_FRACTION));
          bit = true;
        }
        if (bit) s.biteUntil = snakes.elapsedMs + SNAKE_BITE_MS;
      }
    }
  }

  const SNAKE_KILL_FX_MS = 400;

  /** Where attacks can hit a snake. Crawling snakes reach up so level shots and swings connect. */
  function snakeHitRect(s) {
    return s.state === "crawl" ? { x: s.x - 28, y: s.y - 40, w: 56, h: 40 } : { x: s.x - 12, y: s.y - 56, w: 24, h: 60 };
  }

  function liveSnakes(snakes) {
    return snakes ? snakes.list.filter((s) => s.state !== "gone") : [];
  }

  function killSnake(snakes, s) {
    s.killedAt = snakes.elapsedMs;
    s.killY = s.state === "crawl" ? s.y - 10 : s.y - 28;
    s.state = "gone";
  }

  /** Hanging snakes cannot be hit. A dropped snake dies on the second hit. */
  function snakeCanBeHit(s) {
    return s.state === "fall" || s.state === "crawl";
  }

  /** Returns true when the hit actually takes health. `hitMark` keeps one swing or breath from counting twice. */
  function hurtSnake(snakes, s, hitMark = null) {
    if (!snakeCanBeHit(s)) return false;
    if (hitMark && s.hitMarks && s.hitMarks[hitMark]) return false;
    if ((s.hurtUntil || 0) > snakes.elapsedMs) return false;
    s.hp = (s.hp == null ? SNAKE_HP : s.hp) - 1;
    s.hurtUntil = snakes.elapsedMs + SNAKE_HURT_MS;
    if (hitMark) {
      s.hitMarks = s.hitMarks || {};
      s.hitMarks[hitMark] = true;
    }
    if (s.hp > 0) return true;
    killSnake(snakes, s);
    return true;
  }

  /** Hits every dropped snake inside `area`. `from` is the attacker's body, so platforms can block the hit. */
  function killSnakesIn(snakes, area, platforms = [], from = null, hitMark = null) {
    for (const s of liveSnakes(snakes)) {
      const r = snakeHitRect(s);
      if (rectsOverlap(area, r) && !(from && platformBetween(platforms, from, r))) hurtSnake(snakes, s, hitMark);
    }
  }

  function meleeSnakeArea(attacker, weaponStats, bodyW, bodyH) {
    const reach = meleeReach(attacker, weaponStats) + 10;
    const cx = attacker.x + bodyW / 2;
    // Reaches above the head so snakes dropping from above can be cut down.
    return { x: (attacker.facing || 1) >= 0 ? cx - 10 : cx - reach, y: attacker.y - 70, w: reach + 10, h: bodyH + 80 };
  }

  /** Hits the first dropped snake a shot touches, unless the target is in front of it. Returns true when the shot hits a snake. */
  function shootSnake(snakes, shot, target) {
    const depth = (r) => (shot.vx >= 0 ? r.x - shot.x : shot.x + shot.w - (r.x + r.w));
    let best = rectsOverlap(shot, target) ? depth(target) : Infinity;
    let victim = null;
    for (const s of liveSnakes(snakes)) {
      if (!snakeCanBeHit(s)) continue;
      const r = snakeHitRect(s);
      if (rectsOverlap(shot, r) && depth(r) < best) {
        best = depth(r);
        victim = s;
      }
    }
    // A shot that arrives during the hurt window flies on, so it is not spent without damaging the snake.
    return !!(victim && hurtSnake(snakes, victim));
  }

  /** Ground Pound hits every snake crawling on the same level. */
  function poundSnakes(snakes, layerY) {
    if (layerY == null) return;
    for (const s of liveSnakes(snakes)) {
      if (s.state === "crawl" && Math.abs(s.y - layerY) <= 2) hurtSnake(snakes, s);
    }
  }

  function characterAllowed(id, selection, playerLevel = 1) {
    if (id === SNAKE_FIGHTER.id) return Number(playerLevel) >= SNAKE_FIGHTER.unlockLevel;
    if (isCoreCharacter(id)) return true;
    const parsed = parseCharacterId(id);
    if (!parsed) return false;
    return resolveConfig(selection).playable.some((entry) => entry.id === id);
  }

  function weaponAllowed(weaponId, characterId, selection, playerLevel = 1) {
    if (weaponId === SNAKE_WEAPON.id) return Number(playerLevel) >= SNAKE_WEAPON.unlockLevel;
    if (isCoreCharacter(characterId) || characterId === SNAKE_FIGHTER.id || !characterId) return weaponId === "sword" || weaponId === "staff";
    const row = resolveConfig(selection).playable.find((entry) => entry.id === characterId);
    if (!row) return false;
    return row.weapons.some((weapon) => weapon.id === weaponId);
  }

  return {
    ADDON_PACKS,
    CORE_CHARACTERS,
    defaultSelection,
    sanitizeSelection,
    resolveConfig,
    isCoreCharacter,
    parseCharacterId,
    weaponStatsForAddon,
    BOW_MAX_DAMAGE,
    bowChargeRatio,
    createArrow,
    createVolley,
    stepArrow,
    BOW_BUFFS,
    buffAvailable,
    includeWeaponBuff,
    SNAKE_BUFFS,
    weaponBuffAllowed,
    isCoiled,
    createVenomSpit,
    cobraStrikeDistance,
    applySnakeHit,
    platformBetween,
    arrowContact,
    canSuplex,
    meleeReach,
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
    buffStacks,
    addBuffStack,
    clearBuffStacks,
    infiniteAmmoBonus,
    suplexDamage,
    SUPLEX_STACK_DAMAGE,
    INFINITE_AMMO_STACK_DAMAGE,
    createSuplex,
    stepSuplex,
    suplexAngle,
    replaceUnavailableBuffs,
    SNAKE_LEVEL_INDEX,
    SNAKE_DELAY_MS,
    SNAKE_BRANCH_Y,
    createSnakes,
    stepSnakes,
    SNAKE_KILL_FX_MS,
    liveSnakes,
    killSnakesIn,
    meleeSnakeArea,
    shootSnake,
    poundSnakes,
    SNAKE_WEAPON,
    SNAKE_FIGHTER,
    startingAbilitySlots,
    weaponDamage,
    SNAKE_COOLDOWN_UNDER,
    weaponCooldown,
    weaponBonusHp,
    loadoutBonusHp,
    characterAllowed,
    weaponAllowed,
  };
});
