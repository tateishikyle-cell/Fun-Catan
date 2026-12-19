import type {
  IronBuildingDef,
  IronBuildingId,
  IronEnemyType,
  IronResourceType,
  IronSpawnPreset,
  IronStockpile,
  IronTileTerrain,
} from './types.ts';

export const IRON_COLS = 18;
export const IRON_ROWS = 24;
export const IRON_TILE_PX = 48;
export const IRON_MAP_WIDTH = IRON_COLS * IRON_TILE_PX; // 864
export const IRON_MAP_HEIGHT = IRON_ROWS * IRON_TILE_PX; // 1152

export const CORE_CENTER = { col: 8.5, row: 19 };
export const WARCAMP_RITUAL = { col: 11, row: 1 };
export const WARCAMP_GATE = { col: 9, row: 3 };

export const STARTING_STOCKPILE: IronStockpile = {
  copper: 8,
  lead: 8,
  coal: 2,
  graphite: 4,
  silicon: 2,
  titanium: 0,
  thorium: 0,
  surge: 0,
  pyratite: 0,
};

export const RESOURCE_INFO: Record<
  IronResourceType,
  { label: string; colorHex: string }
> = {
  copper: { label: 'Copper', colorHex: '#d97706' },
  lead: { label: 'Lead / Iron', colorHex: '#94a3b8' },
  coal: { label: 'Coal', colorHex: '#475569' },
  graphite: { label: 'Graphite', colorHex: '#64748b' },
  silicon: { label: 'Silicon', colorHex: '#e2e8f0' },
  titanium: { label: 'Titanium', colorHex: '#38bdf8' },
  thorium: { label: 'Aether (Thorium)', colorHex: '#a855f7' },
  surge: { label: 'Runed Surge', colorHex: '#facc15' },
  pyratite: { label: 'Pyratite', colorHex: '#f97316' },
};

export const IRON_BUILDINGS: Record<IronBuildingId, IronBuildingDef> = {
  conveyor: {
    id: 'conveyor',
    name: 'Wooden Conveyor',
    mindustryName: 'Conveyor',
    category: 'logistics',
    cost: { copper: 1 },
    hp: 3,
    description: 'Moves up to 3 resource tokens per turn along its arrow.',
  },
  drill: {
    id: 'drill',
    name: 'Clockwork Drill',
    mindustryName: 'Mechanical Drill',
    category: 'logistics',
    cost: { copper: 2, lead: 1 },
    hp: 4,
    description: 'Extracts +2 ore/turn (+3 if adjacent to moat water).',
  },
  router: {
    id: 'router',
    name: 'Timber Router',
    mindustryName: 'Router',
    category: 'logistics',
    cost: { copper: 2 },
    hp: 3,
    description: 'Splits incoming resources evenly to adjacent belts or turrets.',
  },
  steam_boiler: {
    id: 'steam_boiler',
    name: 'Steam Boiler',
    mindustryName: 'Combustion Generator',
    category: 'power',
    cost: { copper: 2, lead: 1 },
    hp: 5,
    powerGen: 3,
    description: 'Burns Coal or supplies +3 Power Tokens/turn for energy turrets.',
  },
  rune_reactor: {
    id: 'rune_reactor',
    name: 'Rune Reactor',
    mindustryName: 'Thorium Reactor',
    category: 'power',
    cost: { copper: 3, lead: 3, titanium: 2 },
    hp: 6,
    powerGen: 6,
    description: 'Channels Aether crystals to produce +6 Power Tokens/turn.',
  },
  forge_smelter: {
    id: 'forge_smelter',
    name: 'Forge Smelter',
    mindustryName: 'Graphite & Silicon Press',
    category: 'power',
    cost: { copper: 2, lead: 2 },
    hp: 5,
    powerUse: 1,
    description: 'Smelts Coal into Graphite, Lead into Silicon & Surge every turn.',
  },
  wall_copper: {
    id: 'wall_copper',
    name: 'Copper Bastion',
    mindustryName: 'Copper Wall',
    category: 'bastion',
    cost: { copper: 2 },
    hp: 6,
    description: 'Sturdy stone-copper wall blocking ground Crimson units (6 HP).',
  },
  wall_titanium: {
    id: 'wall_titanium',
    name: 'Titanium Bastion',
    mindustryName: 'Titanium Wall',
    category: 'bastion',
    cost: { titanium: 2 },
    hp: 10,
    description: 'Reinforced bastion wall halting heavy sieges (10 HP).',
  },
  wall_surge: {
    id: 'wall_surge',
    name: 'Runed Surge Bastion',
    mindustryName: 'Surge Wall',
    category: 'bastion',
    cost: { copper: 2, titanium: 2 },
    hp: 14,
    description: '14 HP enchanted wall reflecting 1 lightning dmg when struck.',
  },
  duo: {
    id: 'duo',
    name: 'Twin Repeater',
    mindustryName: 'Duo',
    category: 'turret',
    cost: { copper: 2 },
    hp: 5,
    range: 3,
    damage: 1,
    shots: 2,
    ammoOptions: ['copper', 'graphite'],
    targetMode: 'both',
    description: 'Fires twice for 1 dmg (Graphite adds +1 piercing). Hits air.',
  },
  scorch: {
    id: 'scorch',
    name: 'Dragonflame',
    mindustryName: 'Scorch',
    category: 'turret',
    cost: { copper: 2, graphite: 2 },
    hp: 6,
    range: 2,
    damage: 2,
    shots: 1,
    ammoOptions: ['coal', 'pyratite'],
    targetMode: 'ground',
    splashRadius: 1,
    inflictsBurn: true,
    description: '2-tile flame cone dealing 2 fire dmg + Burning (+1 next turn).',
  },
  arc: {
    id: 'arc',
    name: 'Storm Obelisk',
    mindustryName: 'Arc',
    category: 'turret',
    cost: { copper: 3, lead: 3 },
    hp: 6,
    range: 2,
    damage: 2,
    shots: 1,
    powerUse: 2,
    chainCount: 3,
    targetMode: 'ground',
    description: '2 Power (No Ammo). Zaps up to 3 ground enemies for 2 dmg each.',
  },
  lancer: {
    id: 'lancer',
    name: 'Prism Beam',
    mindustryName: 'Lancer',
    category: 'turret',
    cost: { copper: 4, lead: 4, silicon: 2 },
    hp: 7,
    range: 4,
    damage: 4,
    shots: 1,
    powerUse: 4,
    linePierce: true,
    targetMode: 'ground',
    description: '4 Power (No Ammo). Piercing rune beam dealing 4 dmg in a line.',
  },
  hail: {
    id: 'hail',
    name: 'Siege Mortar',
    mindustryName: 'Hail',
    category: 'turret',
    cost: { copper: 4, graphite: 2 },
    hp: 6,
    range: 5,
    damage: 3,
    shots: 1,
    ammoOptions: ['graphite', 'silicon'],
    targetMode: 'ground',
    splashRadius: 1,
    description: 'Lobs shells over walls for 3 splash damage (ground only).',
  },
  ripple: {
    id: 'ripple',
    name: 'Volley Battery',
    mindustryName: 'Ripple',
    category: 'turret',
    cost: { copper: 6, graphite: 4, titanium: 2 },
    hp: 8,
    range: 6,
    damage: 2,
    shots: 3,
    ammoOptions: ['graphite', 'pyratite'],
    targetMode: 'ground',
    splashRadius: 1,
    description: '3-round barrage dealing 2 splash dmg across a 2x2 zone.',
  },
  spectre: {
    id: 'spectre',
    name: 'Grand Gatling',
    mindustryName: 'Spectre',
    category: 'turret',
    cost: { titanium: 8, thorium: 6, surge: 4 },
    hp: 10,
    range: 5,
    damage: 6,
    shots: 1,
    ammoOptions: ['graphite', 'thorium'],
    targetMode: 'both',
    description: 'Rapid rotary cannon dealing 6 dmg to ground & air targets.',
  },
  meltdown: {
    id: 'meltdown',
    name: 'Solar Cannon',
    mindustryName: 'Meltdown',
    category: 'turret',
    cost: { copper: 8, lead: 6, silicon: 6, surge: 4 },
    hp: 12,
    range: 5,
    damage: 8,
    shots: 1,
    powerUse: 8,
    linePierce: true,
    requiresWater: true,
    targetMode: 'both',
    description: '8 Power + Moat Water. Golden sunbeam dealing 8 line dmg (ground & air).',
  },
  bottomless_vault: {
    id: 'bottomless_vault',
    name: 'Bottomless Vault',
    mindustryName: 'Infinite Item Source',
    category: 'sandbox',
    cost: {},
    hp: 99,
    description: 'Sandbox relic: supplies unlimited minerals & turret ammo.',
  },
  aether_conduit: {
    id: 'aether_conduit',
    name: 'Aether Conduit',
    mindustryName: 'Infinite Power Source',
    category: 'sandbox',
    cost: {},
    hp: 99,
    powerGen: 99,
    description: 'Sandbox relic: provides infinite Power Tokens across the Keep.',
  },
  crimson_portal: {
    id: 'crimson_portal',
    name: 'Crimson Portal',
    mindustryName: 'Enemy Spawner',
    category: 'sandbox',
    cost: {},
    hp: 99,
    description: 'Sandbox portal: spawns queued Crimson units from this tile.',
  },
};

export const IRON_ENEMY_STATS: Record<
  IronEnemyType,
  {
    name: string;
    mindustryName: string;
    hp: number;
    attack: number;
    wallDamage: number;
    speed: number;
    flying: boolean;
    warlordCost: number;
  }
> = {
  dagger: {
    name: 'Armored Mech',
    mindustryName: 'Dagger',
    hp: 3,
    attack: 1,
    wallDamage: 1,
    speed: 2,
    flying: false,
    warlordCost: 2,
  },
  crawler: {
    name: 'Bomb Beetle',
    mindustryName: 'Crawler',
    hp: 2,
    attack: 2,
    wallDamage: 4,
    speed: 2,
    flying: false,
    warlordCost: 3,
  },
  flare: {
    name: 'Ornithopter',
    mindustryName: 'Flare',
    hp: 2,
    attack: 1,
    wallDamage: 0,
    speed: 3,
    flying: true,
    warlordCost: 3,
  },
  reign: {
    name: 'Siege Golem',
    mindustryName: 'Reign',
    hp: 18,
    attack: 4,
    wallDamage: 4,
    speed: 2,
    flying: false,
    warlordCost: 10,
  },
};

export const SANDBOX_SPAWN_PRESETS: IronSpawnPreset[] = [
  {
    id: 'skirmish',
    label: 'Skirmish Squad',
    subtitle: '5x Armored Mechs',
    units: [{ type: 'dagger', count: 5 }],
  },
  {
    id: 'breach',
    label: 'Breach Pack',
    subtitle: '4x Bomb Beetles',
    units: [{ type: 'crawler', count: 4 }],
  },
  {
    id: 'air_raid',
    label: 'Air Raid Wing',
    subtitle: '4x Ornithopters',
    units: [{ type: 'flare', count: 4 }],
  },
  {
    id: 'artillery',
    label: 'Artillery Column',
    subtitle: '6x Mechs + 2x Beetles',
    units: [
      { type: 'dagger', count: 6 },
      { type: 'crawler', count: 2 },
    ],
  },
  {
    id: 'boss',
    label: 'Siege Titan Boss',
    subtitle: '1x Siege Golem + 3x Mechs',
    units: [
      { type: 'reign', count: 1 },
      { type: 'dagger', count: 3 },
    ],
  },
];

// Deterministic Ironkeep 18x24 Map Terrain aligned with image_fe7516f3_0c265711.jpg
export function createIronkeepTerrainGrid(): IronTileTerrain[][] {
  const grid: IronTileTerrain[][] = Array.from({ length: IRON_ROWS }, () =>
    Array.from({ length: IRON_COLS }, () => 'grass' as IronTileTerrain)
  );

  // Outer dense forests / cliffs edges
  for (let r = 0; r < IRON_ROWS; r++) {
    grid[r][0] = 'cliff';
    grid[r][IRON_COLS - 1] = 'cliff';
  }
  // Upper cliff ridges matching map art
  [
    [1, 6], [2, 6],
    [14, 7], [15, 7], [16, 7],
    [1, 11], [2, 11], [3, 11], [4, 11], [5, 11],
    [7, 10], [8, 10],
  ].forEach(([c, r]) => {
    grid[r][c] = 'cliff';
  });

  // Winding Road network from Warcamp Gate (9,3) to Drawbridge (8..9,15) & Keep Courtyard
  const roadTiles: Array<[number, number]> = [
    [9, 2], [10, 2], [11, 2], [8, 2],
    [9, 3], [9, 4], [9, 5], [9, 6],
    [8, 6], [7, 6], [6, 6], [5, 5], [4, 5], [3, 4],
    [6, 7], [5, 7], [4, 8], [5, 8], [6, 9], [7, 9], [8, 9], [9, 9],
    [10, 6], [10, 7], [11, 8], [11, 9], [11, 10], [10, 11], [9, 12],
    [8, 12], [8, 13], [8, 14], [9, 13], [9, 14],
    [8, 15], [9, 15], // Wooden drawbridge!
  ];
  roadTiles.forEach(([c, r]) => {
    grid[r][c] = 'road';
  });

  // Water Moat surrounding Keep (rows 15..22, cols 2..15 except drawbridge)
  for (let c = 2; c <= 15; c++) {
    if (c !== 8 && c !== 9) {
      grid[15][c] = 'moat';
    }
  }
  for (let r = 16; r <= 22; r++) {
    grid[r][2] = 'moat';
    grid[r][15] = 'moat';
  }

  // Keep Interior Floor (cols 3..14, rows 16..22)
  for (let r = 16; r <= 22; r++) {
    for (let c = 3; c <= 14; c++) {
      grid[r][c] = 'keep_floor';
    }
  }

  // Golden Core Crystal (Center of Ironkeep)
  grid[19][8] = 'core';
  grid[19][9] = 'core';

  // Northern Crimson Warcamp Ritual Circle
  grid[1][11] = 'warcamp_portal';
  grid[1][10] = 'warcamp_portal';

  // Visible Ore Deposits on image_fe7516f3_0c265711.jpg
  const ores: Array<{ c: number; r: number; t: IronTileTerrain }> = [
    // Copper
    { c: 1, r: 1, t: 'ore_copper' },
    { c: 2, r: 1, t: 'ore_copper' },
    { c: 13, r: 4, t: 'ore_copper' },
    { c: 14, r: 4, t: 'ore_copper' },
    { c: 11, r: 6, t: 'ore_copper' },
    { c: 3, r: 13, t: 'ore_copper' },
    { c: 4, r: 13, t: 'ore_copper' },
    { c: 15, r: 14, t: 'ore_copper' },
    // Lead / Iron
    { c: 4, r: 10, t: 'ore_lead' },
    { c: 5, r: 10, t: 'ore_lead' },
    { c: 11, r: 7, t: 'ore_lead' },
    { c: 10, r: 13, t: 'ore_lead' },
    { c: 1, r: 16, t: 'ore_lead' },
    // Coal
    { c: 4, r: 5, t: 'ore_coal' },
    { c: 12, r: 5, t: 'ore_coal' },
    { c: 5, r: 12, t: 'ore_coal' },
    { c: 6, r: 12, t: 'ore_coal' },
    { c: 1, r: 14, t: 'ore_coal' },
    { c: 2, r: 14, t: 'ore_coal' },
    // Gold/Silicon Sands
    { c: 4, r: 7, t: 'ore_sand' },
    { c: 5, r: 7, t: 'ore_sand' },
    { c: 15, r: 13, t: 'ore_sand' },
    { c: 16, r: 13, t: 'ore_sand' },
    { c: 16, r: 18, t: 'ore_sand' },
    // Titanium / Blue Ore
    { c: 13, r: 12, t: 'ore_titanium' },
    { c: 1, r: 17, t: 'ore_titanium' },
    { c: 1, r: 19, t: 'ore_titanium' },
    // Aether / Thorium Crystals
    { c: 16, r: 2, t: 'ore_thorium' },
    { c: 16, r: 3, t: 'ore_thorium' },
  ];
  for (const o of ores) {
    grid[o.r][o.c] = o.t;
  }

  return grid;
}

export const IRONKEEP_TERRAIN = createIronkeepTerrainGrid();

export function getWaveComposition(
  wave: number
): Array<{ type: IronEnemyType; count: number }> {
  const mechs = 2 + wave;
  const beetles = wave >= 2 ? Math.floor(wave / 2) : 0;
  const flyers = wave >= 3 ? Math.floor((wave - 1) / 2) : 0;
  const boss = wave % 5 === 0 ? 1 : 0;

  const list: Array<{ type: IronEnemyType; count: number }> = [
    { type: 'dagger', count: mechs },
  ];
  if (beetles > 0) list.push({ type: 'crawler', count: beetles });
  if (flyers > 0) list.push({ type: 'flare', count: flyers });
  if (boss > 0) list.push({ type: 'reign', count: boss });
  return list;
}
