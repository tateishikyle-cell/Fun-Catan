import {
  CORE_CENTER,
  IRONKEEP_TERRAIN,
  IRON_BUILDINGS,
  IRON_COLS,
  IRON_ENEMY_STATS,
  IRON_ROWS,
  STARTING_STOCKPILE,
  WARCAMP_GATE,
  getWaveComposition,
} from './boardData.ts';
import type {
  IronBuildingId,
  IronDirection,
  IronEnemyType,
  IronEnemyUnit,
  IronGameMode,
  IronKeepState,
  IronPhase,
  IronPlacedBlock,
  IronResourceType,
  IronSandboxConfig,
  IronShotFx,
  IronStockpile,
} from './types.ts';

export function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function isAdjacentToMoat(col: number, row: number): boolean {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  return dirs.some(([dc, dr]) => {
    const nc = col + dc;
    const nr = row + dr;
    return (
      nc >= 0 &&
      nc < IRON_COLS &&
      nr >= 0 &&
      nr < IRON_ROWS &&
      IRONKEEP_TERRAIN[nr][nc] === 'moat'
    );
  });
}

export function oreTileToResource(terrain: string): IronResourceType | null {
  switch (terrain) {
    case 'ore_copper':
      return 'copper';
    case 'ore_lead':
      return 'lead';
    case 'ore_coal':
      return 'coal';
    case 'ore_sand':
      return 'silicon';
    case 'ore_titanium':
      return 'titanium';
    case 'ore_thorium':
      return 'thorium';
    default:
      return null;
  }
}

export function hasStockpileCost(
  stockpile: IronStockpile,
  cost: Partial<IronStockpile>
): boolean {
  for (const [k, v] of Object.entries(cost)) {
    if (v && stockpile[k as IronResourceType] < v) return false;
  }
  return true;
}

export function deductCost(
  stockpile: IronStockpile,
  cost: Partial<IronStockpile>
): IronStockpile {
  const next = { ...stockpile };
  for (const [k, v] of Object.entries(cost)) {
    if (v) {
      next[k as IronResourceType] = Math.max(0, next[k as IronResourceType] - v);
    }
  }
  return next;
}

export function canPlaceIronBlock(
  state: IronKeepState,
  type: IronBuildingId,
  col: number,
  row: number
): { ok: boolean; reason?: string } {
  if (col < 0 || col >= IRON_COLS || row < 0 || row >= IRON_ROWS) {
    return { ok: false, reason: 'Out of bounds.' };
  }
  const terrain = IRONKEEP_TERRAIN[row][col];
  if (
    terrain === 'moat' ||
    terrain === 'cliff' ||
    terrain === 'core' ||
    terrain === 'warcamp_portal'
  ) {
    return { ok: false, reason: 'Cannot build on water, cliffs, or Core/Portal.' };
  }
  if (state.blocks[tileKey(col, row)]) {
    return { ok: false, reason: 'Tile already occupied.' };
  }

  const def = IRON_BUILDINGS[type];
  if (def.category === 'sandbox' && state.mode !== 'sandbox') {
    return { ok: false, reason: 'Available only in Sandbox Mode.' };
  }

  if (type === 'drill' && !oreTileToResource(terrain)) {
    return { ok: false, reason: 'Clockwork Drills must sit on an ore vein.' };
  }

  if (
    def.requiresWater &&
    !isAdjacentToMoat(col, row) &&
    !(state.mode === 'sandbox' && state.sandbox.freeBuild)
  ) {
    return { ok: false, reason: 'Solar Cannon requires Water Cooling beside the moat.' };
  }

  const isFree = state.mode === 'sandbox' && state.sandbox.freeBuild;
  if (!isFree && !hasStockpileCost(state.stockpile, def.cost)) {
    return { ok: false, reason: 'Insufficient Keep resources.' };
  }

  return { ok: true };
}

export function createIronkeepGame(mode: IronGameMode): IronKeepState {
  const sandbox: IronSandboxConfig =
    mode === 'sandbox'
      ? {
          freeBuild: true,
          invincibleCore: false,
          infiniteItems: false,
          infinitePower: false,
        }
      : {
          freeBuild: false,
          invincibleCore: false,
          infiniteItems: false,
          infinitePower: false,
        };

  return {
    mode,
    phase: 'BUILD_AND_ROUTE',
    wave: 0,
    maxWaves: 15,
    coreHp: 20,
    maxCoreHp: 20,
    warcampHp: 20,
    maxWarcampHp: 20,
    attackerPoints: mode === 'attack_hotseat' ? 10 : 0,
    stockpile: { ...STARTING_STOCKPILE },
    powerGenerated: 0,
    powerUsed: 0,
    sandbox,
    blocks: {},
    preBattleSnapshot: null,
    enemies: [],
    queuedSpawns: [],
    lastShots: [],
    turnControl: 'defender',
    winner: null,
    log: [
      mode === 'sandbox'
        ? 'Sandbox Siege initialized: free construction & Crimson Summoning Circle ready.'
        : mode === 'attack_hotseat'
        ? '2-Player Siege ready: Ironkeep Defender fortifies vs Crimson Warlord assaults.'
        : 'Ironkeep Siege initialized: defend the Golden Core Crystal (20 HP) against 15 waves.',
    ],
  };
}

export function placeIronBlock(
  state: IronKeepState,
  type: IronBuildingId,
  col: number,
  row: number,
  dir: IronDirection
): IronKeepState {
  if (state.phase === 'VICTORY' || state.phase === 'DEFEAT') return state;
  const check = canPlaceIronBlock(state, type, col, row);
  if (!check.ok) return state;

  const def = IRON_BUILDINGS[type];
  const isFree = state.mode === 'sandbox' && state.sandbox.freeBuild;
  const nextStockpile = isFree ? state.stockpile : deductCost(state.stockpile, def.cost);

  const key = tileKey(col, row);
  const block: IronPlacedBlock = {
    id: `blk_${col}_${row}_${Date.now().toString(36)}`,
    type,
    col,
    row,
    dir,
    hp: def.hp,
    maxHp: def.hp,
    ammoStored: isFree || state.sandbox.infiniteItems ? 4 : 0,
    ammoType: def.ammoOptions ? def.ammoOptions[0] : null,
  };

  return {
    ...state,
    stockpile: nextStockpile,
    blocks: {
      ...state.blocks,
      [key]: block,
    },
    log: [`Built ${def.name} at (${col}, ${row}).`, ...state.log].slice(0, 35),
  };
}

export function removeIronBlock(
  state: IronKeepState,
  col: number,
  row: number
): IronKeepState {
  const key = tileKey(col, row);
  const existing = state.blocks[key];
  if (!existing) return state;

  const nextBlocks = { ...state.blocks };
  delete nextBlocks[key];

  // Refund 50% Copper/Lead in normal play
  const def = IRON_BUILDINGS[existing.type];
  const nextStockpile = { ...state.stockpile };
  if (state.mode !== 'sandbox') {
    for (const [k, v] of Object.entries(def.cost)) {
      if (v) {
        nextStockpile[k as IronResourceType] += Math.floor(v / 2);
      }
    }
  }

  return {
    ...state,
    stockpile: nextStockpile,
    blocks: nextBlocks,
    log: [`Dismantled ${def.name} at (${col}, ${row}).`, ...state.log].slice(0, 35),
  };
}

export function toggleSandboxSetting(
  state: IronKeepState,
  key: keyof IronSandboxConfig
): IronKeepState {
  if (state.mode !== 'sandbox') return state;
  const nextVal = !state.sandbox[key];
  return {
    ...state,
    sandbox: {
      ...state.sandbox,
      [key]: nextVal,
    },
    log: [
      `Sandbox toggle: ${key} -> ${nextVal ? 'ON' : 'OFF'}.`,
      ...state.log,
    ].slice(0, 35),
  };
}

export function queueSandboxOrWarlordSpawn(
  state: IronKeepState,
  units: Array<{ type: IronEnemyType; count: number; col?: number; row?: number }>,
  spendWarlordPoints = false
): IronKeepState {
  if (state.phase === 'VICTORY' || state.phase === 'DEFEAT') return state;

  let cost = 0;
  if (spendWarlordPoints) {
    for (const u of units) {
      cost += IRON_ENEMY_STATS[u.type].warlordCost * u.count;
    }
    if (cost > state.attackerPoints) return state;
  }

  const additions: Array<{ type: IronEnemyType; col?: number; row?: number }> = [];
  for (const u of units) {
    for (let i = 0; i < u.count; i++) {
      additions.push({ type: u.type, col: u.col, row: u.row });
    }
  }

  return {
    ...state,
    attackerPoints: state.attackerPoints - cost,
    queuedSpawns: [...state.queuedSpawns, ...additions],
    log: [
      `Queued ${additions.length} Crimson unit${additions.length === 1 ? '' : 's'} at the Summoning Circle.`,
      ...state.log,
    ].slice(0, 35),
  };
}

export function clearQueuedSpawns(state: IronKeepState): IronKeepState {
  return { ...state, queuedSpawns: [] };
}

export function banishAllEnemies(state: IronKeepState): IronKeepState {
  return {
    ...state,
    enemies: [],
    queuedSpawns: [],
    lastShots: [],
    log: ['Banished all Crimson units from the battlefield.', ...state.log].slice(0, 35),
  };
}

export function restoreFortifications(state: IronKeepState): IronKeepState {
  const source = state.preBattleSnapshot ?? state.blocks;
  const restored: Record<string, IronPlacedBlock> = {};
  for (const [k, blk] of Object.entries(source)) {
    restored[k] = { ...blk, hp: blk.maxHp };
  }
  return {
    ...state,
    coreHp: state.maxCoreHp,
    blocks: restored,
    enemies: [],
    lastShots: [],
    log: ['Restored fortifications & Keep Core to pre-battle condition.', ...state.log].slice(0, 35),
  };
}

export function clearIronkeepLayout(state: IronKeepState): IronKeepState {
  return {
    ...state,
    blocks: {},
    preBattleSnapshot: null,
    enemies: [],
    queuedSpawns: [],
    lastShots: [],
    coreHp: state.maxCoreHp,
    log: ['Cleared all fortifications back to blank Ironkeep terrain.', ...state.log].slice(0, 35),
  };
}

function dirDelta(dir: IronDirection): [number, number] {
  switch (dir) {
    case 'N':
      return [0, -1];
    case 'E':
      return [1, 0];
    case 'S':
      return [0, 1];
    case 'W':
      return [-1, 0];
  }
}

function dist(c1: number, r1: number, c2: number, r2: number): number {
  return Math.hypot(c1 - c2, r1 - r2);
}

// Step-by-step BFS on 18x24 grid for ground enemies heading toward Golden Core (8..9, 19)
function findNextGroundStep(
  col: number,
  row: number,
  blocks: Record<string, IronPlacedBlock>
): { col: number; row: number; blockingKey: string | null } {
  const targetCols = [8, 9];
  const targetRow = 19;

  const isWallOrSolid = (c: number, r: number): boolean => {
    const b = blocks[tileKey(c, r)];
    if (!b) return false;
    return b.type !== 'conveyor';
  };

  // Run BFS treating empty tiles + roads + keep_floor as walkable; walls/blocks as blocked first
  const visited = new Set<string>([tileKey(col, row)]);
  const parent = new Map<string, string>();
  const queue: Array<[number, number]> = [[col, row]];
  let reachedKey: string | null = null;

  while (queue.length > 0) {
    const [cc, rr] = queue.shift()!;
    if (rr === targetRow && targetCols.includes(cc)) {
      reachedKey = tileKey(cc, rr);
      break;
    }
    const neighbors: Array<[number, number]> = [
      [cc, rr + 1],
      [cc - 1, rr],
      [cc + 1, rr],
      [cc, rr - 1],
    ];
    for (const [nc, nr] of neighbors) {
      if (nc < 0 || nc >= IRON_COLS || nr < 0 || nr >= IRON_ROWS) continue;
      const k = tileKey(nc, nr);
      if (visited.has(k)) continue;
      const t = IRONKEEP_TERRAIN[nr][nc];
      if (t === 'cliff' || t === 'moat') continue;
      if (isWallOrSolid(nc, nr)) continue;
      visited.add(k);
      parent.set(k, tileKey(cc, rr));
      queue.push([nc, nr]);
    }
  }

  if (reachedKey) {
    let cur = reachedKey;
    while (parent.get(cur) && parent.get(cur) !== tileKey(col, row)) {
      cur = parent.get(cur)!;
    }
    const [nc, nr] = cur.split(',').map(Number);
    return { col: nc, row: nr, blockingKey: null };
  }

  // Path completely sealed by Runed Bastions / Turrets -> march directly toward bridge/core and attack blocking structure!
  const candidates: Array<[number, number]> = [
    [col, row + 1],
    [col - 1, row],
    [col + 1, row],
    [col, row - 1],
  ].filter(([nc, nr]) => {
    if (nc < 0 || nc >= IRON_COLS || nr < 0 || nr >= IRON_ROWS) return false;
    const t = IRONKEEP_TERRAIN[nr][nc];
    return t !== 'cliff' && t !== 'moat';
  }) as Array<[number, number]>;

  candidates.sort(
    (a, b) =>
      dist(a[0], a[1], CORE_CENTER.col, CORE_CENTER.row) -
      dist(b[0], b[1], CORE_CENTER.col, CORE_CENTER.row)
  );

  for (const [nc, nr] of candidates) {
    const k = tileKey(nc, nr);
    if (isWallOrSolid(nc, nr)) {
      return { col: nc, row: nr, blockingKey: k };
    }
    return { col: nc, row: nr, blockingKey: null };
  }

  return { col, row, blockingKey: null };
}

export function runIronkeepRound(state: IronKeepState): IronKeepState {
  if (state.phase === 'VICTORY' || state.phase === 'DEFEAT') return state;

  const roundLogs: string[] = [];
  const hasVault =
    state.sandbox.infiniteItems ||
    Object.values(state.blocks).some((b) => b.type === 'bottomless_vault');
  const hasConduit =
    state.sandbox.infinitePower ||
    Object.values(state.blocks).some((b) => b.type === 'aether_conduit');

  // Snapshot pre-battle blocks for Sandbox Restore Fortifications
  const snapshot =
    state.mode === 'sandbox' && !state.preBattleSnapshot
      ? Object.fromEntries(
          Object.entries(state.blocks).map(([k, v]) => [k, { ...v }])
        )
      : state.preBattleSnapshot;

  let nextStockpile: IronStockpile = { ...state.stockpile };
  const nextBlocks: Record<string, IronPlacedBlock> = Object.fromEntries(
    Object.entries(state.blocks).map(([k, v]) => [k, { ...v }])
  );

  // PHASE 1: MINE & ROUTE (Drills -> Conveyors up to 3 tiles -> Routers -> Keep/Turrets)
  let minedTotal = 0;
  for (const blk of Object.values(nextBlocks)) {
    if (blk.type !== 'drill') continue;
    const res = oreTileToResource(IRONKEEP_TERRAIN[blk.row][blk.col]);
    if (!res) continue;

    const yieldAmt = isAdjacentToMoat(blk.col, blk.row) ? 3 : 2;
    minedTotal += yieldAmt;

    // Trace up to 3 tiles of conveyors / routers to see if it feeds a turret or core
    let routed = false;
    let curCol = blk.col;
    let curRow = blk.row;
    const dirs: Array<[number, number]> = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    for (const [dc, dr] of dirs) {
      const adj = nextBlocks[tileKey(curCol + dc, curRow + dr)];
      if (adj && (adj.type === 'conveyor' || adj.type === 'router')) {
        curCol += dc;
        curRow += dr;
        routed = true;
        break;
      }
    }

    if (routed) {
      let deliveredToTurret = false;
      for (let step = 0; step < 3; step++) {
        const curBlk = nextBlocks[tileKey(curCol, curRow)];
        if (!curBlk) break;
        if (curBlk.type === 'conveyor') {
          const [dc, dr] = dirDelta(curBlk.dir);
          curCol += dc;
          curRow += dr;
        } else if (curBlk.type === 'router') {
          // Router feeds adjacent turrets first
          for (const [dc, dr] of dirs) {
            const nb = nextBlocks[tileKey(curCol + dc, curRow + dr)];
            if (nb && IRON_BUILDINGS[nb.type].ammoOptions?.includes(res)) {
              nb.ammoStored = Math.min(6, nb.ammoStored + yieldAmt);
              nb.ammoType = res;
              deliveredToTurret = true;
            }
          }
          break;
        } else if (IRON_BUILDINGS[curBlk.type].ammoOptions?.includes(res)) {
          curBlk.ammoStored = Math.min(6, curBlk.ammoStored + yieldAmt);
          curBlk.ammoType = res;
          deliveredToTurret = true;
          break;
        } else {
          break;
        }
      }
      if (!deliveredToTurret) {
        nextStockpile[res] += yieldAmt;
      }
    } else {
      // Unbelted drill yields 1 overflow to stockpile; belted delivers full yield
      nextStockpile[res] += Math.max(1, yieldAmt - 1);
    }
  }

  // PHASE 2: POWER & SMELT
  let powerGen = hasConduit ? 99 : 0;
  for (const blk of Object.values(nextBlocks)) {
    if (blk.type === 'steam_boiler') {
      if (hasVault || nextStockpile.coal >= 1) {
        if (!hasVault) nextStockpile.coal -= 1;
        powerGen += 3;
      }
    } else if (blk.type === 'rune_reactor') {
      if (hasVault || nextStockpile.thorium >= 1) {
        if (!hasVault) nextStockpile.thorium -= 1;
        powerGen += 6;
      }
    }
  }

  let powerUsed = 0;
  for (const blk of Object.values(nextBlocks)) {
    if (blk.type === 'forge_smelter' && (hasConduit || powerUsed + 1 <= powerGen)) {
      powerUsed += 1;
      if (nextStockpile.coal >= 1) {
        nextStockpile.coal -= 1;
        nextStockpile.graphite += 2;
      }
      if (nextStockpile.lead >= 1) {
        nextStockpile.lead -= 1;
        nextStockpile.silicon += 2;
      }
      if (nextStockpile.copper >= 1 && nextStockpile.titanium >= 1) {
        nextStockpile.copper -= 1;
        nextStockpile.titanium -= 1;
        nextStockpile.surge += 1;
      }
    }
  }

  // Auto-supply Keep turrets from Keep Stockpile / Bottomless Vault
  for (const blk of Object.values(nextBlocks)) {
    const def = IRON_BUILDINGS[blk.type];
    if (!def.ammoOptions || blk.ammoStored >= 2) continue;
    if (hasVault) {
      blk.ammoStored = 6;
      blk.ammoType = def.ammoOptions[def.ammoOptions.length - 1];
      continue;
    }
    const insideKeep =
      IRONKEEP_TERRAIN[blk.row][blk.col] === 'keep_floor' ||
      IRONKEEP_TERRAIN[blk.row][blk.col] === 'road';
    if (!insideKeep) continue;
    // Prefer higher tier ammo in stockpile if available
    for (let i = def.ammoOptions.length - 1; i >= 0; i--) {
      const opt = def.ammoOptions[i];
      if (nextStockpile[opt] >= 1) {
        nextStockpile[opt] -= 1;
        blk.ammoStored += 2;
        blk.ammoType = opt;
        break;
      }
    }
  }

  // PHASE 3: WAVE SPAWN
  const nextWave =
    state.mode === 'campaign'
      ? Math.min(state.maxWaves, state.wave + 1)
      : state.wave + 1;

  let spawnedUnits: Array<{ type: IronEnemyType; col?: number; row?: number }> = [];
  if (state.mode === 'campaign') {
    const comp = getWaveComposition(nextWave);
    comp.forEach((c) => {
      for (let i = 0; i < c.count; i++) spawnedUnits.push({ type: c.type });
    });
  } else {
    spawnedUnits = [...state.queuedSpawns];
  }

  const portals = Object.values(nextBlocks).filter((b) => b.type === 'crimson_portal');
  const nextEnemies: IronEnemyUnit[] = state.enemies.map((e) => ({ ...e }));

  spawnedUnits.forEach((sp, idx) => {
    const stats = IRON_ENEMY_STATS[sp.type];
    const portal = portals.length > 0 ? portals[idx % portals.length] : null;
    const col =
      sp.col !== undefined
        ? sp.col
        : portal
        ? portal.col
        : WARCAMP_GATE.col + ((idx % 3) - 1);
    const row =
      sp.row !== undefined
        ? sp.row
        : portal
        ? portal.row
        : WARCAMP_GATE.row - Math.floor(idx / 6);
    nextEnemies.push({
      id: `enm_${nextWave}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      type: sp.type,
      col: Math.min(IRON_COLS - 2, Math.max(1, col)),
      row: Math.max(1, Math.min(IRON_ROWS - 2, row)),
      hp: stats.hp,
      maxHp: stats.hp,
      burningTurns: 0,
    });
  });

  if (spawnedUnits.length > 0) {
    roundLogs.push(`Wave ${nextWave}: ${spawnedUnits.length} Crimson units deployed.`);
  }

  // PHASE 4A: ENEMY ADVANCE & WALL / BOSS ATTACKS
  let nextCoreHp = state.coreHp;
  const shots: IronShotFx[] = [];

  for (const enemy of nextEnemies) {
    if (enemy.hp <= 0) continue;
    const stats = IRON_ENEMY_STATS[enemy.type];

    // Burning dot damage
    if (enemy.burningTurns > 0) {
      enemy.hp -= 1;
      enemy.burningTurns -= 1;
      if (enemy.hp <= 0) continue;
    }

    if (stats.flying) {
      // Ornithopter flies up to 3 tiles straight toward Core
      for (let s = 0; s < stats.speed; s++) {
        const dc = Math.sign(Math.round(CORE_CENTER.col) - enemy.col);
        const dr = Math.sign(CORE_CENTER.row - enemy.row);
        if (dist(enemy.col, enemy.row, CORE_CENTER.col, CORE_CENTER.row) <= 1.5) break;
        if (Math.abs(CORE_CENTER.row - enemy.row) >= Math.abs(CORE_CENTER.col - enemy.col)) {
          enemy.row += dr;
        } else {
          enemy.col += dc;
        }
      }
    } else {
      for (let s = 0; s < stats.speed; s++) {
        if (dist(enemy.col, enemy.row, CORE_CENTER.col, CORE_CENTER.row) <= 1.5) break;
        const step = findNextGroundStep(enemy.col, enemy.row, nextBlocks);
        if (step.blockingKey) {
          const blocker = nextBlocks[step.blockingKey];
          if (blocker) {
            blocker.hp -= stats.wallDamage;
            shots.push({
              id: `fx_blk_${Math.random()}`,
              fromCol: enemy.col,
              fromRow: enemy.row,
              toCol: blocker.col,
              toRow: blocker.row,
              kind: enemy.type === 'crawler' ? 'detonate' : 'arrow',
              damage: stats.wallDamage,
            });
            // Runed Surge Bastion reflects 1 lightning damage
            if (blocker.type === 'wall_surge') {
              enemy.hp -= 1;
            }
            if (enemy.type === 'crawler') {
              enemy.hp = 0; // Bomb Beetle detonates on contact
            }
            if (blocker.hp <= 0) {
              delete nextBlocks[step.blockingKey];
            }
          }
          break;
        } else {
          enemy.col = step.col;
          enemy.row = step.row;
        }
      }

      // Siege Golem (Reign) Boss heavy salvo on nearby turrets/walls within 3 tiles
      if (enemy.type === 'reign' && enemy.hp > 0) {
        const nearbyBlock = Object.values(nextBlocks).find(
          (b) => b.type !== 'conveyor' && dist(enemy.col, enemy.row, b.col, b.row) <= 3.2
        );
        if (nearbyBlock) {
          nearbyBlock.hp -= stats.attack;
          shots.push({
            id: `fx_reign_${Math.random()}`,
            fromCol: enemy.col,
            fromRow: enemy.row,
            toCol: nearbyBlock.col,
            toRow: nearbyBlock.row,
            kind: 'mortar',
            damage: stats.attack,
          });
          if (nearbyBlock.hp <= 0) {
            delete nextBlocks[tileKey(nearbyBlock.col, nearbyBlock.row)];
          }
        }
      }
    }

    // Core damage check
    if (enemy.hp > 0 && dist(enemy.col, enemy.row, CORE_CENTER.col, CORE_CENTER.row) <= 1.6) {
      nextCoreHp -= stats.attack;
      if (enemy.type === 'crawler') enemy.hp = 0;
      roundLogs.push(`${stats.name} struck the Golden Core for ${stats.attack} DMG!`);
    }
  }

  // PHASE 4B: TURRET VOLLEY
  for (const turret of Object.values(nextBlocks)) {
    const def = IRON_BUILDINGS[turret.type];
    if (def.category !== 'turret' || !def.range || !def.damage) continue;

    // Power check
    if (def.powerUse) {
      if (!hasConduit && powerUsed + def.powerUse > powerGen) continue;
      powerUsed += def.powerUse;
    } else if (def.ammoOptions) {
      if (!hasVault && turret.ammoStored <= 0) continue;
    }

    const candidates = nextEnemies
      .filter((e) => {
        if (e.hp <= 0) return false;
        const flying = IRON_ENEMY_STATS[e.type].flying;
        if (def.targetMode === 'ground' && flying) return false;
        return dist(turret.col, turret.row, e.col, e.row) <= def.range!;
      })
      .sort(
        (a, b) =>
          dist(a.col, a.row, CORE_CENTER.col, CORE_CENTER.row) -
          dist(b.col, b.row, CORE_CENTER.col, CORE_CENTER.row)
      );

    if (candidates.length === 0) continue;

    if (!hasVault && def.ammoOptions) {
      turret.ammoStored = Math.max(0, turret.ammoStored - 1);
    }

    const primary = candidates[0];
    const extraPiercing =
      turret.type === 'duo' && turret.ammoType === 'graphite' ? 1 : 0;

    if (def.chainCount) {
      // Storm Obelisk (Arc): hits up to 3 ground enemies
      candidates.slice(0, def.chainCount).forEach((t) => {
        t.hp -= def.damage!;
        shots.push({
          id: `fx_${Math.random()}`,
          fromCol: turret.col,
          fromRow: turret.row,
          toCol: t.col,
          toRow: t.row,
          kind: 'lightning',
          damage: def.damage!,
        });
      });
    } else if (def.linePierce) {
      // Prism Beam (Lancer) / Solar Cannon (Meltdown): line pierce
      const kind = turret.type === 'meltdown' ? 'sunbeam' : 'laser';
      const dx = primary.col - turret.col;
      const dy = primary.row - turret.row;
      const len = Math.hypot(dx, dy) || 1;
      candidates.forEach((t) => {
        // Point-to-segment distance <= 1.25 along aim ray
        const proj = ((t.col - turret.col) * dx + (t.row - turret.row) * dy) / len;
        if (proj >= 0) {
          const perp = Math.abs((t.col - turret.col) * dy - (t.row - turret.row) * dx) / len;
          if (perp <= 1.25) {
            t.hp -= def.damage!;
          }
        }
      });
      shots.push({
        id: `fx_${Math.random()}`,
        fromCol: turret.col,
        fromRow: turret.row,
        toCol: primary.col,
        toRow: primary.row,
        kind,
        damage: def.damage!,
      });
    } else if (def.splashRadius) {
      // Scorch / Hail / Ripple
      const roundShots = def.shots ?? 1;
      for (let s = 0; s < roundShots; s++) {
        const tgt = candidates[s % candidates.length];
        if (!tgt) continue;
        nextEnemies.forEach((e) => {
          if (e.hp > 0 && dist(e.col, e.row, tgt.col, tgt.row) <= 1.45) {
            if (def.targetMode === 'ground' && IRON_ENEMY_STATS[e.type].flying) return;
            e.hp -= def.damage!;
            if (def.inflictsBurn) e.burningTurns = Math.max(e.burningTurns, 2);
          }
        });
        shots.push({
          id: `fx_${Math.random()}`,
          fromCol: turret.col,
          fromRow: turret.row,
          toCol: tgt.col,
          toRow: tgt.row,
          kind: def.inflictsBurn ? 'fire' : 'mortar',
          damage: def.damage!,
        });
      }
    } else {
      // Duo / Spectre single-target multi-shot
      const totalDmg = (def.damage + extraPiercing) * (def.shots ?? 1);
      primary.hp -= totalDmg;
      shots.push({
        id: `fx_${Math.random()}`,
        fromCol: turret.col,
        fromRow: turret.row,
        toCol: primary.col,
        toRow: primary.row,
        kind: 'arrow',
        damage: totalDmg,
      });
    }
  }

  const survivingEnemies = nextEnemies.filter((e) => e.hp > 0);
  const killedCount = nextEnemies.length - survivingEnemies.length;
  if (killedCount > 0) {
    roundLogs.push(`Keep Turrets eliminated ${killedCount} Crimson unit${killedCount === 1 ? '' : 's'}.`);
  }

  if (state.mode === 'sandbox' && state.sandbox.invincibleCore) {
    nextCoreHp = Math.max(1, nextCoreHp);
  } else {
    nextCoreHp = Math.max(0, nextCoreHp);
  }

  // Victory / Defeat Evaluation
  let nextPhase: IronPhase = state.phase;
  let winner = state.winner;
  if (nextCoreHp <= 0) {
    nextPhase = 'DEFEAT';
    winner = 'warlord';
    roundLogs.push('DEFEAT: The Golden Core Crystal shattered under the Crimson siege!');
  } else if (
    state.mode === 'campaign' &&
    nextWave >= state.maxWaves &&
    survivingEnemies.length === 0
  ) {
    nextPhase = 'VICTORY';
    winner = 'defender';
    roundLogs.push('VICTORY! All 15 Crimson Assault Waves repelled!');
  } else if (
    state.mode === 'attack_hotseat' &&
    nextWave >= state.maxWaves &&
    survivingEnemies.length === 0
  ) {
    nextPhase = 'VICTORY';
    winner = 'defender';
    roundLogs.push('VICTORY! Ironkeep held strong through Wave 15!');
  }

  const nextWarlordPoints =
    state.mode === 'attack_hotseat' ? state.attackerPoints + 6 + nextWave : state.attackerPoints;

  if (minedTotal > 0) {
    roundLogs.push(`Automation: Drills mined +${minedTotal} tokens · Power ${powerUsed}/${powerGen}.`);
  }

  return {
    ...state,
    phase: nextPhase,
    wave: nextWave,
    coreHp: nextCoreHp,
    attackerPoints: nextWarlordPoints,
    stockpile: nextStockpile,
    powerGenerated: powerGen,
    powerUsed,
    blocks: nextBlocks,
    preBattleSnapshot: snapshot,
    enemies: survivingEnemies,
    queuedSpawns: [],
    lastShots: shots,
    turnControl: state.mode === 'attack_hotseat' ? 'defender' : state.turnControl,
    winner,
    log: [...roundLogs, ...state.log].slice(0, 35),
  };
}
