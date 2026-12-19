import type { CyberGameState, CyberTradeOffer } from '../cyberpump/types.ts';
import type {
  IronBuildingId,
  IronDirection,
  IronEnemyType,
  IronGameMode,
  IronKeepState,
  IronSandboxConfig,
} from '../ironkeep/types.ts';
import type { SkeldGameState, SkeldRulesConfig } from '../skeld/types.ts';
import type { GameState, HouseRules, PlayerResources, ResourceType, TradeOffer } from './game.ts';

export type GameId = 'terra_nova' | 'cyberpump' | 'skeld' | 'ironkeep';

export interface RoomSeat {
  seatIndex: number;
  name: string;
  isBot: boolean;
  connected: boolean;
  clientId: string | null;
}

export interface LiveRoomInfo {
  code: string;
  gameId: GameId;
  hostClientId: string;
  maxPlayers: number;
  houseRules: HouseRules;
  skeldRules?: SkeldRulesConfig;
  ironMode?: IronGameMode;
  started: boolean;
  seats: RoomSeat[];
}

export type ClientAction =
  | { type: 'ROLL_TURN_ORDER' }
  | { type: 'PLACE_SETUP_VILLAGE'; vertexId: string }
  | { type: 'PLACE_SETUP_ROAD'; edgeId: string }
  | { type: 'ROLL_DICE' }
  | { type: 'DISCARD_BANDIT'; discard: PlayerResources }
  | { type: 'MOVE_BARON'; hexId: number }
  | { type: 'PILLAGE_OPPONENT'; victimId: number }
  | { type: 'BANK_TRADE'; give: ResourceType; receive: ResourceType }
  | { type: 'PROPOSE_TRADE'; offer: TradeOffer }
  | { type: 'RESOLVE_TRADE'; accept: boolean }
  | { type: 'BUILD_ROAD'; edgeId: string }
  | { type: 'BUILD_VILLAGE'; vertexId: string }
  | { type: 'UPGRADE_STRONGHOLD'; vertexId: string }
  | { type: 'UPGRADE_CITADEL'; vertexId: string }
  | { type: 'BUY_DECREE' }
  | { type: 'PLAY_DECREE'; cardId: string }
  | { type: 'RESOLVE_HARVEST'; picks: [ResourceType, ResourceType] }
  | { type: 'RESOLVE_ROYAL_TAX'; resource: ResourceType }
  | { type: 'END_TURN' };

export type CyberAction =
  | { type: 'CYBER_ROLL_DICE' }
  | { type: 'CYBER_PAY_DETENTION' }
  | { type: 'CYBER_USE_ROOTKIT' }
  | { type: 'CYBER_BUY_SECTOR' }
  | { type: 'CYBER_START_AUCTION' }
  | { type: 'CYBER_BID_AUCTION'; amount: number }
  | { type: 'CYBER_PASS_AUCTION' }
  | { type: 'CYBER_UPGRADE_SECTOR'; spaceIndex: number }
  | { type: 'CYBER_DOWNGRADE_SECTOR'; spaceIndex: number }
  | { type: 'CYBER_MORTGAGE_SECTOR'; spaceIndex: number }
  | { type: 'CYBER_UNMORTGAGE_SECTOR'; spaceIndex: number }
  | { type: 'CYBER_SETTLE_DEBT' }
  | { type: 'CYBER_BANKRUPT' }
  | { type: 'CYBER_PROPOSE_TRADE'; offer: CyberTradeOffer }
  | { type: 'CYBER_RESOLVE_TRADE'; accept: boolean }
  | { type: 'CYBER_END_TURN' };

export type SkeldAction =
  | { type: 'SKELD_CLAIM_TERRITORY'; territoryId: string }
  | { type: 'SKELD_DEPLOY_INITIAL'; territoryId: string; count: number }
  | { type: 'SKELD_QUICK_SETUP' }
  | { type: 'SKELD_TRADE_CARDS'; cardIds: string[] }
  | { type: 'SKELD_DEPLOY_REINFORCEMENT'; territoryId: string; count: number }
  | { type: 'SKELD_ATTACK_ROLL'; fromId: string; toId: string; diceCount: number }
  | { type: 'SKELD_MOVE_CONQUERED'; amount: number }
  | { type: 'SKELD_ARM_CAMERA_WATCH' }
  | { type: 'SKELD_FORTIFY'; fromId: string; toId: string; amount: number }
  | { type: 'SKELD_END_PHASE' }
  | { type: 'SKELD_TOGGLE_CONQUEST' };

export type IronAction =
  | { type: 'IRON_PLACE_BLOCK'; blockType: IronBuildingId; col: number; row: number; dir: IronDirection }
  | { type: 'IRON_REMOVE_BLOCK'; col: number; row: number }
  | { type: 'IRON_TOGGLE_SANDBOX'; setting: keyof IronSandboxConfig }
  | {
      type: 'IRON_QUEUE_SPAWN';
      units: Array<{ type: IronEnemyType; count: number; col?: number; row?: number }>;
      spendWarlordPoints?: boolean;
    }
  | { type: 'IRON_CLEAR_SPAWN_QUEUE' }
  | { type: 'IRON_BANISH_ENEMIES' }
  | { type: 'IRON_RESTORE_FORTIFICATIONS' }
  | { type: 'IRON_CLEAR_LAYOUT' }
  | { type: 'IRON_RUN_ROUND' };

export type WsClientMessage =
  | {
      type: 'CREATE_ROOM';
      gameId: GameId;
      clientId: string;
      playerName: string;
      maxPlayers: number;
      houseRules: HouseRules;
      skeldRules?: SkeldRulesConfig;
      ironMode?: IronGameMode;
    }
  | {
      type: 'JOIN_ROOM';
      clientId: string;
      roomCode: string;
      playerName: string;
    }
  | {
      type: 'LEAVE_ROOM';
      clientId: string;
      roomCode: string;
    }
  | {
      type: 'UPDATE_ROOM_CONFIG';
      clientId: string;
      roomCode: string;
      maxPlayers?: number;
      houseRules?: HouseRules;
      skeldRules?: SkeldRulesConfig;
      ironMode?: IronGameMode;
    }
  | {
      type: 'START_ROOM_GAME';
      clientId: string;
      roomCode: string;
    }
  | {
      type: 'GAME_ACTION';
      clientId: string;
      roomCode: string;
      action: ClientAction;
    }
  | {
      type: 'CYBER_ACTION';
      clientId: string;
      roomCode: string;
      action: CyberAction;
    }
  | {
      type: 'SKELD_ACTION';
      clientId: string;
      roomCode: string;
      action: SkeldAction;
    }
  | {
      type: 'IRON_ACTION';
      clientId: string;
      roomCode: string;
      action: IronAction;
    };

export type WsServerMessage =
  | {
      type: 'ROOM_UPDATE';
      room: LiveRoomInfo;
      mySeatIndex: number | null;
      gameState: GameState | null;
      cyberState: CyberGameState | null;
      skeldState: SkeldGameState | null;
      ironState: IronKeepState | null;
    }
  | {
      type: 'ERROR';
      message: string;
    }
  | {
      type: 'ROOM_CLOSED';
      reason: string;
    };
