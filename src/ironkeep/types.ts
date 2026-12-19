export type IronResourceType =
  | 'copper'
  | 'lead'
  | 'coal'
  | 'graphite'
  | 'silicon'
  | 'titanium'
  | 'thorium'
  | 'surge'
  | 'pyratite';

export type IronStockpile = Record<IronResourceType, number>;

export type IronTileTerrain =
  | 'grass'
  | 'road'
  | 'moat'
  | 'keep_floor'
  | 'core'
  | 'warcamp_portal'
  | 'cliff'
  | 'ore_copper'
  | 'ore_lead'
  | 'ore_coal'
  | 'ore_sand'
  | 'ore_titanium'
  | 'ore_thorium';

export type IronDirection = 'N' | 'E' | 'S' | 'W';

export type IronBuildingId =
  | 'conveyor'
  | 'drill'
  | 'router'
  | 'steam_boiler'
  | 'rune_reactor'
  | 'forge_smelter'
  | 'wall_copper'
  | 'wall_titanium'
  | 'wall_surge'
  | 'duo'
  | 'scorch'
  | 'arc'
  | 'lancer'
  | 'hail'
  | 'ripple'
  | 'spectre'
  | 'meltdown'
  | 'bottomless_vault'
  | 'aether_conduit'
  | 'crimson_portal';

export type IronEnemyType = 'dagger' | 'crawler' | 'flare' | 'reign';

export type IronGameMode = 'campaign' | 'sandbox' | 'attack_hotseat';

export type IronPhase = 'BUILD_AND_ROUTE' | 'COMBAT_RESOLVE' | 'VICTORY' | 'DEFEAT';

export interface IronBuildingDef {
  id: IronBuildingId;
  name: string;
  mindustryName: string;
  category: 'logistics' | 'power' | 'bastion' | 'turret' | 'sandbox';
  cost: Partial<IronStockpile>;
  hp: number;
  range?: number;
  damage?: number;
  shots?: number;
  powerUse?: number;
  powerGen?: number;
  ammoOptions?: IronResourceType[];
  targetMode?: 'ground' | 'both';
  splashRadius?: number;
  linePierce?: boolean;
  chainCount?: number;
  inflictsBurn?: boolean;
  requiresWater?: boolean;
  description: string;
}

export interface IronPlacedBlock {
  id: string;
  type: IronBuildingId;
  col: number;
  row: number;
  dir: IronDirection;
  hp: number;
  maxHp: number;
  ammoStored: number;
  ammoType: IronResourceType | null;
}

export interface IronEnemyUnit {
  id: string;
  type: IronEnemyType;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  burningTurns: number;
}

export interface IronShotFx {
  id: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  kind: 'arrow' | 'fire' | 'lightning' | 'laser' | 'mortar' | 'sunbeam' | 'detonate';
  damage: number;
}

export interface IronSpawnPreset {
  id: string;
  label: string;
  subtitle: string;
  units: Array<{ type: IronEnemyType; count: number }>;
}

export interface IronSandboxConfig {
  freeBuild: boolean;
  invincibleCore: boolean;
  infiniteItems: boolean;
  infinitePower: boolean;
}

export interface IronKeepState {
  mode: IronGameMode;
  phase: IronPhase;
  wave: number;
  maxWaves: number;
  coreHp: number;
  maxCoreHp: number;
  warcampHp: number;
  maxWarcampHp: number;
  attackerPoints: number;
  stockpile: IronStockpile;
  powerGenerated: number;
  powerUsed: number;
  sandbox: IronSandboxConfig;
  blocks: Record<string, IronPlacedBlock>;
  preBattleSnapshot: Record<string, IronPlacedBlock> | null;
  enemies: IronEnemyUnit[];
  queuedSpawns: Array<{ type: IronEnemyType; col?: number; row?: number }>;
  lastShots: IronShotFx[];
  turnControl: 'defender' | 'warlord';
  winner: 'defender' | 'warlord' | null;
  log: string[];
}
