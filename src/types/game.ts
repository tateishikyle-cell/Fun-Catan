export type ResourceType = 'timber' | 'brick' | 'wool' | 'grain' | 'iron';

export type TerrainType =
  | 'forest'
  | 'hills'
  | 'pasture'
  | 'fields'
  | 'mountains'
  | 'wasteland';

export type BuildingType = 'village' | 'stronghold' | 'citadel';

export type DecreeType =
  | 'paladin'
  | 'royal_charter'
  | 'kings_highway'
  | 'bountiful_harvest'
  | 'royal_tax';

export type PortType = 'generic_3_1' | ResourceType;

export interface HexTile {
  id: number;
  q: number;
  r: number;
  cx: number;
  cy: number;
  terrain: TerrainType;
  numberToken: number | null;
  revealed: boolean;
}

export interface Vertex {
  id: string;
  x: number;
  y: number;
  hexIds: number[];
  adjacentVertexIds: string[];
  adjacentEdgeIds: string[];
  building: {
    ownerId: number;
    type: BuildingType;
  } | null;
  port: PortType | null;
}

export interface Edge {
  id: string;
  v1: string;
  v2: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ownerId: number | null;
}

export interface HarborDock {
  id: number;
  edgeId: string;
  v1: string;
  v2: string;
  portType: PortType;
  x: number;
  y: number;
  angleDeg: number;
  edgeMidX: number;
  edgeMidY: number;
}

export interface DecreeCard {
  id: string;
  type: DecreeType;
  boughtOnTurn: number;
  played: boolean;
}

export type PlayerResources = Record<ResourceType, number>;

export interface Player {
  id: number;
  name: string;
  houseTitle: string;
  colorName: string;
  colorHex: string;
  accentBg: string;
  portraitUrl: string;
  isHuman: boolean;
  resources: PlayerResources;
  decrees: DecreeCard[];
  playedPaladins: number;
  roadLength: number;
  longestRoad: boolean;
  largestArmy: boolean;
}

export interface HouseRules {
  fogOfTheRealm: boolean;
  grandCitadel: boolean;
}

export type GameMode = 'vs_ai' | 'hotseat';

export type GamePhase =
  | 'TITLE_MENU'
  | 'TURN_ORDER_ROLL'
  | 'SETUP_PLACE_VILLAGE'
  | 'SETUP_PLACE_ROAD'
  | 'ROLL_DICE'
  | 'DISCARD_BANDIT'
  | 'MOVE_BARON'
  | 'PILLAGE_PLAYER'
  | 'PLAY_PHASE'
  | 'DECREE_HIGHWAY_ROAD_1'
  | 'DECREE_HIGHWAY_ROAD_2'
  | 'DECREE_BOUNTIFUL_HARVEST'
  | 'DECREE_ROYAL_TAX'
  | 'GAME_OVER';

export type BuildMode =
  | null
  | 'road'
  | 'village'
  | 'stronghold'
  | 'citadel';

export interface TradeOffer {
  fromPlayerId: number;
  toPlayerId: number;
  offer: PlayerResources;
  request: PlayerResources;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  tone?: 'neutral' | 'harvest' | 'baron' | 'build' | 'title' | 'decree' | 'victory';
}

export interface TurnOrderRollResult {
  playerId: number;
  d1: number;
  d2: number;
  total: number;
}

export interface GameState {
  phase: GamePhase;
  mode: GameMode;
  houseRules: HouseRules;
  turnNumber: number;
  players: Player[];
  turnOrder: number[]; // Player IDs in turn sequence
  currentTurnIdx: number; // Index into turnOrder
  setupRound: 1 | 2;
  setupStepIdx: number; // Index into setup sequence
  lastPlacedVillageId: string | null;
  hexes: HexTile[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  harbors: HarborDock[];
  baronHexId: number;
  supply: PlayerResources;
  decreeDeck: DecreeType[];
  decreePlayedThisTurn: boolean;
  dice: [number, number] | null;
  turnOrderRolls: TurnOrderRollResult[];
  discardQueue: number[]; // Player IDs with >= 8 cards who still must discard
  pillageCandidates: number[]; // Opponent IDs adjacent to new baron hex
  baronSource: 'seven' | 'paladin' | null;
  buildMode: BuildMode;
  pendingTrade: TradeOffer | null;
  winnerId: number | null;
  logs: LogEntry[];
}
