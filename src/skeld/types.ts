export type SkeldSectorId =
  | 'command_cafeteria'
  | 'life_support_halls'
  | 'propulsion_reactor'
  | 'weapons_navigation'
  | 'electrical_lower'
  | 'cargo_defense';

export type SkeldCardIcon = 'crewmate' | 'vent' | 'bridge' | 'sabotage';

export interface SkeldCard {
  id: string;
  territoryId: string | null;
  territoryName: string;
  icon: SkeldCardIcon;
}

export interface SkeldSector {
  id: SkeldSectorId;
  name: string;
  bonus: number;
  colorHex: string;
  textHex: string;
  territoryIds: string[];
}

export interface SkeldTerritoryDef {
  id: string;
  name: string;
  sector: SkeldSectorId;
  conquestPoints: 1 | 2 | 3;
  tokenX: number;
  tokenY: number;
  badgeX: number;
  badgeY: number;
  hitRadius: number;
  neighbors: string[];
  ventLoopId: string | null;
}

export interface SkeldCrewPreset {
  id: string;
  suitName: string;
  defaultName: string;
  colorHex: string;
  visorHex: string;
  darkHex: string;
}

export interface SkeldRulesConfig {
  conquestMode: boolean;
  ambushAdvantage: boolean;
  quickDeploy: boolean;
}

export type SkeldGameMode = 'vs_ai' | 'hotseat';

export type SkeldPhase =
  | 'CLAIM_TERRITORIES'
  | 'DEPLOY_INITIAL'
  | 'REINFORCE'
  | 'ATTACK'
  | 'MOVE_CONQUERED'
  | 'FORTIFY'
  | 'GAME_OVER';

export interface SkeldPlayer {
  id: number;
  name: string;
  suitId: string;
  colorHex: string;
  visorHex: string;
  darkHex: string;
  isHuman: boolean;
  eliminated: boolean;
  reserveTroops: number;
  conquestPoints: number;
  territoriesConqueredTotal: number;
  cards: SkeldCard[];
  cameraWatchArmed: boolean;
  cameraWatchUsedRound: number;
}

export interface SkeldTerritoryState {
  ownerId: number | null;
  troops: number;
}

export interface SkeldCombatResult {
  fromId: string;
  toId: string;
  attackerId: number;
  defenderId: number;
  isVentAttack: boolean;
  ambushApplied: boolean;
  cameraWatchBlocked: boolean;
  attackerDice: number[];
  attackerRawDice: number[];
  defenderDice: number[];
  attackerLosses: number;
  defenderLosses: number;
  conquered: boolean;
  conquestBonusAwarded: number;
  eliminatedPlayerName: string | null;
}

export interface SkeldPendingCapture {
  fromId: string;
  toId: string;
  minMove: number;
  maxMove: number;
}

export interface SkeldGameState {
  mode: SkeldGameMode;
  rules: SkeldRulesConfig;
  phase: SkeldPhase;
  roundNumber: number;
  players: SkeldPlayer[];
  currentTurnIdx: number;
  territories: Record<string, SkeldTerritoryState>;
  deck: SkeldCard[];
  discardPile: SkeldCard[];
  cardSetTradeCount: number;
  reinforcementsLeft: number;
  conqueredThisTurn: boolean;
  ventAttackedPairsThisTurn: string[];
  pendingCapture: SkeldPendingCapture | null;
  lastCombat: SkeldCombatResult | null;
  winnerId: number | null;
  log: string[];
}
