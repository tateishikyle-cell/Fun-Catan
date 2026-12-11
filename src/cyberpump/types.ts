export type ColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue'
  | 'transit'
  | 'utility';

export type SpaceKind =
  | 'go'
  | 'property'
  | 'transit'
  | 'utility'
  | 'glitch'
  | 'archive'
  | 'tax'
  | 'detention'
  | 'free_charging'
  | 'go_to_detention';

export type AvatarTokenId =
  | 'scrap_rover'
  | 'hover_bike'
  | 'helix_drone'
  | 'data_cube'
  | 'combat_mech'
  | 'orbital_shuttle'
  | 'quantum_orb'
  | 'helios_crown';

export interface BoardSpaceDef {
  index: number;
  name: string;
  kind: SpaceKind;
  group?: ColorGroup;
  price?: number;
  upgradeCost?: number;
  rents?: number[]; // [base, 1 node, 2 nodes, 3 nodes, 4 nodes, mainframe]
  taxAmount?: number;
  lore?: string;
  // Exact 1024x1024 bounds on /assets/aistudio/image_84ef91d8_d2ae6609.jpg
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

export interface CyberCardDef {
  id: string;
  deck: 'glitch' | 'archive';
  title: string;
  description: string;
  effect:
    | { type: 'advance_to'; spaceIndex: number; collectGo: boolean }
    | { type: 'advance_nearest'; kind: 'transit' | 'utility' }
    | { type: 'move_rel'; delta: number }
    | { type: 'go_to_detention' }
    | { type: 'cash'; delta: number }
    | { type: 'rootkit_bypass' }
    | { type: 'repairs'; perNode: number; perMainframe: number }
    | { type: 'each_player'; deltaFromEach: number };
}

export interface OwnedSectorState {
  ownerId: number;
  level: number; // 0 = base, 1..4 = Data Nodes, 5 = AI Mainframe
  mortgaged: boolean;
}

export interface CyberPlayer {
  id: number;
  name: string;
  corpTitle: string;
  avatar: AvatarTokenId;
  colorHex: string;
  isHuman: boolean;
  credits: number;
  position: number;
  inDetention: boolean;
  detentionTurns: number;
  rootkitCards: number;
  doublesStreak: number;
  bankrupt: boolean;
}

export type CyberPhase =
  | 'PRE_ROLL'
  | 'BUY_OR_AUCTION'
  | 'AUCTION'
  | 'POST_ROLL'
  | 'DEBT_RESOLUTION'
  | 'GAME_OVER';

export interface AuctionState {
  spaceIndex: number;
  currentBid: number;
  highestBidderId: number | null;
  activeBidderIdx: number; // index into playerTurnOrder
  passedPlayerIds: number[];
}

export interface DebtState {
  debtorId: number;
  creditorId: number | null; // null = Central Bank
  amount: number;
  resumePhase: 'PRE_ROLL' | 'POST_ROLL';
}

export interface CyberTradeOffer {
  fromPlayerId: number;
  toPlayerId: number;
  offerCredits: number;
  offerSpaces: number[];
  offerRootkits: number;
  requestCredits: number;
  requestSpaces: number[];
  requestRootkits: number;
}

export interface CyberLogEntry {
  id: string;
  turn: number;
  text: string;
  tone?: 'normal' | 'credit' | 'glitch' | 'detention' | 'upgrade' | 'victory';
}

export interface CyberGameState {
  phase: CyberPhase;
  mode: 'vs_ai' | 'hotseat';
  turnNumber: number;
  players: CyberPlayer[];
  currentTurnIdx: number;
  sectors: Record<number, OwnedSectorState>;
  glitchDeck: string[];
  archiveDeck: string[];
  lastDice: [number, number] | null;
  pendingRollAgain: boolean;
  drawnCard: CyberCardDef | null;
  auction: AuctionState | null;
  debt: DebtState | null;
  pendingTrade: CyberTradeOffer | null;
  winnerId: number | null;
  logs: CyberLogEntry[];
}
