import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { NOBLE_PRESETS } from './src/constants/gameData.ts';
import { AVATAR_TOKENS } from './src/cyberpump/boardData.ts';
import {
  buyLandedSector,
  createCyberGame,
  declareBankruptcy,
  downgradeSector,
  endCyberTurn,
  evaluateCyberAiTrade,
  getActiveCyberPlayer,
  mortgageSector,
  passAuctionBid,
  payDetentionOverride,
  placeAuctionBid,
  proposeCyberTrade,
  resolveCyberTrade,
  rollCyberDice,
  settleDebt,
  startSectorAuction,
  stepCyberAi,
  unmortgageSector,
  upgradeSector,
  useRootkitBypass,
} from './src/cyberpump/engine.ts';
import type { CyberGameState } from './src/cyberpump/types.ts';
import { evaluateAiTrade, stepAiTurn } from './src/engine/aiBot.ts';
import {
  bankTrade,
  buildRoad,
  buildVillage,
  buyDecree,
  createNewGame,
  discardBanditCards,
  endTurn,
  getActivePlayer,
  moveBaronToHex,
  pillageOpponent,
  placeSetupRoad,
  placeSetupVillage,
  playDecree,
  proposePlayerTrade,
  resolveBountifulHarvest,
  resolvePendingTrade,
  resolveRoyalTax,
  rollDiceForTurn,
  rollTurnOrder,
  upgradeCitadel,
  upgradeStronghold,
} from './src/engine/gameEngine.ts';
import {
  armCameraWatch,
  claimTerritory,
  createSkeldGame,
  deployInitialTroop,
  deployReinforcement,
  endSkeldPhaseOrTurn,
  fortifyTroops,
  getActiveSkeldPlayer,
  moveConqueredTroops,
  quickAutoSetup,
  resolveAttackRoll,
  stepSkeldAi,
  toggleConquestMode,
  tradeCardSet,
} from './src/skeld/engine.ts';
import { SKELD_CREW_PRESETS } from './src/skeld/boardData.ts';
import type { SkeldGameState, SkeldRulesConfig } from './src/skeld/types.ts';
import type { GameState, HouseRules } from './src/types/game.ts';
import {
  banishAllEnemies,
  clearIronkeepLayout,
  clearQueuedSpawns,
  createIronkeepGame,
  placeIronBlock,
  queueSandboxOrWarlordSpawn,
  removeIronBlock,
  restoreFortifications,
  runIronkeepRound,
  toggleSandboxSetting,
} from './src/ironkeep/engine.ts';
import type { IronGameMode, IronKeepState } from './src/ironkeep/types.ts';
import type {
  ClientAction,
  CyberAction,
  GameId,
  IronAction,
  LiveRoomInfo,
  RoomSeat,
  SkeldAction,
  WsClientMessage,
  WsServerMessage,
} from './src/types/network.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerRoom {
  code: string;
  gameId: GameId;
  hostClientId: string;
  maxPlayers: number;
  houseRules: HouseRules;
  skeldRules: SkeldRulesConfig;
  ironMode: IronGameMode;
  started: boolean;
  seats: RoomSeat[];
  gameState: GameState | null;
  cyberState: CyberGameState | null;
  skeldState: SkeldGameState | null;
  ironState: IronKeepState | null;
  clients: Map<string, WebSocket>;
  botTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

const rooms = new Map<string, ServerRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function defaultBotName(gameId: GameId, seatIndex: number): string {
  if (gameId === 'cyberpump') {
    const t = AVATAR_TOKENS[seatIndex % AVATAR_TOKENS.length];
    return `${t.defaultCorp} (Bot)`;
  }
  if (gameId === 'skeld') {
    const c = SKELD_CREW_PRESETS[seatIndex % SKELD_CREW_PRESETS.length];
    return `${c.defaultName} (Bot)`;
  }
  if (gameId === 'ironkeep') {
    return seatIndex === 0 ? 'Ironkeep Defender' : 'Crimson Warlord (Open)';
  }
  const p = NOBLE_PRESETS[seatIndex % NOBLE_PRESETS.length];
  return `${p.defaultName} (Bot)`;
}

function buildSeats(
  gameId: GameId,
  maxPlayers: number,
  existingSeats: RoomSeat[]
): RoomSeat[] {
  const result: RoomSeat[] = [];
  for (let i = 0; i < maxPlayers; i++) {
    const prev = existingSeats[i];
    if (prev && !prev.isBot && prev.clientId) {
      result.push({ ...prev, seatIndex: i });
    } else {
      result.push({
        seatIndex: i,
        name: defaultBotName(gameId, i),
        isBot: true,
        connected: false,
        clientId: null,
      });
    }
  }
  return result;
}

function toRoomInfo(room: ServerRoom): LiveRoomInfo {
  return {
    code: room.code,
    gameId: room.gameId,
    hostClientId: room.hostClientId,
    maxPlayers: room.maxPlayers,
    houseRules: room.houseRules,
    skeldRules: room.skeldRules,
    ironMode: room.ironMode,
    started: room.started,
    seats: room.seats,
  };
}

function sendMsg(ws: WebSocket, msg: WsServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: ServerRoom): void {
  const info = toRoomInfo(room);
  room.clients.forEach((ws, clientId) => {
    const seat = room.seats.find((s) => s.clientId === clientId);
    sendMsg(ws, {
      type: 'ROOM_UPDATE',
      room: info,
      mySeatIndex: seat ? seat.seatIndex : null,
      gameState: room.gameState,
      cyberState: room.cyberState,
      skeldState: room.skeldState,
      ironState: room.ironState,
    });
  });
}

function scheduleBotStepIfNeeded(room: ServerRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }

  if (room.gameId === 'terra_nova' && room.gameState) {
    const state = room.gameState;
    if (state.phase === 'GAME_OVER' || state.phase === 'TITLE_MENU') return;

    let needsBot = false;
    if (state.phase === 'DISCARD_BANDIT') {
      const pid = state.discardQueue[0];
      const p = state.players.find((pl) => pl.id === pid);
      if (p && !p.isHuman) needsBot = true;
    } else if (state.phase !== 'TURN_ORDER_ROLL') {
      const active = getActivePlayer(state);
      if (!active.isHuman && !state.pendingTrade) {
        needsBot = true;
      }
    }

    if (needsBot) {
      room.botTimer = setTimeout(() => {
        if (!room.gameState) return;
        const next = stepAiTurn(room.gameState);
        if (next !== room.gameState) {
          room.gameState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
      }, 680);
    }
    return;
  }

  if (room.gameId === 'cyberpump' && room.cyberState) {
    const state = room.cyberState;
    if (state.phase === 'GAME_OVER' || state.pendingTrade) return;

    let needsBot = false;
    if (state.phase === 'AUCTION' && state.auction) {
      const bidder = state.players[state.auction.activeBidderIdx];
      if (bidder && !bidder.isHuman) needsBot = true;
    } else if (state.phase === 'DEBT_RESOLUTION' && state.debt) {
      const debtor = state.players.find((p) => p.id === state.debt!.debtorId);
      if (debtor && !debtor.isHuman) needsBot = true;
    } else {
      const active = getActiveCyberPlayer(state);
      if (!active.isHuman) needsBot = true;
    }

    if (needsBot) {
      room.botTimer = setTimeout(() => {
        if (!room.cyberState) return;
        const next = stepCyberAi(room.cyberState);
        if (next !== room.cyberState) {
          room.cyberState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
      }, 680);
    }
    return;
  }

  if (room.gameId === 'skeld' && room.skeldState) {
    const state = room.skeldState;
    if (state.phase === 'GAME_OVER') return;
    const active = getActiveSkeldPlayer(state);
    if (!active.isHuman) {
      room.botTimer = setTimeout(() => {
        if (!room.skeldState) return;
        const next = stepSkeldAi(room.skeldState);
        if (next !== room.skeldState) {
          room.skeldState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
      }, 560);
    }
  }
}

function applyClientAction(
  state: GameState,
  seatIndex: number,
  action: ClientAction
): GameState {
  switch (action.type) {
    case 'ROLL_TURN_ORDER':
      return rollTurnOrder(state);
    case 'PLACE_SETUP_VILLAGE':
      return placeSetupVillage(state, seatIndex, action.vertexId);
    case 'PLACE_SETUP_ROAD':
      return placeSetupRoad(state, seatIndex, action.edgeId);
    case 'ROLL_DICE':
      return rollDiceForTurn(state, seatIndex);
    case 'DISCARD_BANDIT':
      return discardBanditCards(state, seatIndex, action.discard);
    case 'MOVE_BARON':
      return moveBaronToHex(state, seatIndex, action.hexId);
    case 'PILLAGE_OPPONENT':
      return pillageOpponent(state, seatIndex, action.victimId);
    case 'BANK_TRADE':
      return bankTrade(state, seatIndex, action.give, action.receive);
    case 'PROPOSE_TRADE': {
      if (action.offer.fromPlayerId !== seatIndex) return state;
      const proposed = proposePlayerTrade(state, action.offer);
      if (proposed === state || !proposed.pendingTrade) return state;
      const target = proposed.players.find(
        (p) => p.id === action.offer.toPlayerId
      );
      if (target && !target.isHuman) {
        const accept = evaluateAiTrade(proposed, proposed.pendingTrade);
        return resolvePendingTrade(proposed, target.id, accept);
      }
      return proposed;
    }
    case 'RESOLVE_TRADE':
      return resolvePendingTrade(state, seatIndex, action.accept);
    case 'BUILD_ROAD':
      return buildRoad(state, seatIndex, action.edgeId);
    case 'BUILD_VILLAGE':
      return buildVillage(state, seatIndex, action.vertexId);
    case 'UPGRADE_STRONGHOLD':
      return upgradeStronghold(state, seatIndex, action.vertexId);
    case 'UPGRADE_CITADEL':
      return upgradeCitadel(state, seatIndex, action.vertexId);
    case 'BUY_DECREE':
      return buyDecree(state, seatIndex);
    case 'PLAY_DECREE':
      return playDecree(state, seatIndex, action.cardId);
    case 'RESOLVE_HARVEST':
      return resolveBountifulHarvest(state, seatIndex, action.picks);
    case 'RESOLVE_ROYAL_TAX':
      return resolveRoyalTax(state, seatIndex, action.resource);
    case 'END_TURN':
      return endTurn(state, seatIndex);
    default:
      return state;
  }
}

function applyCyberAction(
  state: CyberGameState,
  seatIndex: number,
  action: CyberAction
): CyberGameState {
  switch (action.type) {
    case 'CYBER_ROLL_DICE':
      return rollCyberDice(state, seatIndex);
    case 'CYBER_PAY_DETENTION':
      return payDetentionOverride(state, seatIndex);
    case 'CYBER_USE_ROOTKIT':
      return useRootkitBypass(state, seatIndex);
    case 'CYBER_BUY_SECTOR':
      return buyLandedSector(state, seatIndex);
    case 'CYBER_START_AUCTION':
      return startSectorAuction(state, seatIndex);
    case 'CYBER_BID_AUCTION':
      return placeAuctionBid(state, seatIndex, action.amount);
    case 'CYBER_PASS_AUCTION':
      return passAuctionBid(state, seatIndex);
    case 'CYBER_UPGRADE_SECTOR':
      return upgradeSector(state, seatIndex, action.spaceIndex);
    case 'CYBER_DOWNGRADE_SECTOR':
      return downgradeSector(state, seatIndex, action.spaceIndex);
    case 'CYBER_MORTGAGE_SECTOR':
      return mortgageSector(state, seatIndex, action.spaceIndex);
    case 'CYBER_UNMORTGAGE_SECTOR':
      return unmortgageSector(state, seatIndex, action.spaceIndex);
    case 'CYBER_SETTLE_DEBT':
      return settleDebt(state, seatIndex);
    case 'CYBER_BANKRUPT':
      return declareBankruptcy(state, seatIndex);
    case 'CYBER_PROPOSE_TRADE': {
      if (action.offer.fromPlayerId !== seatIndex) return state;
      const proposed = proposeCyberTrade(state, action.offer);
      if (proposed === state || !proposed.pendingTrade) return state;
      const target = proposed.players.find(
        (p) => p.id === action.offer.toPlayerId
      );
      if (target && !target.isHuman) {
        const accept = evaluateCyberAiTrade(proposed, proposed.pendingTrade);
        return resolveCyberTrade(proposed, target.id, accept);
      }
      return proposed;
    }
    case 'CYBER_RESOLVE_TRADE':
      return resolveCyberTrade(state, seatIndex, action.accept);
    case 'CYBER_END_TURN':
      return endCyberTurn(state, seatIndex);
    default:
      return state;
  }
}

function applySkeldAction(
  state: SkeldGameState,
  seatIndex: number,
  action: SkeldAction
): SkeldGameState {
  switch (action.type) {
    case 'SKELD_CLAIM_TERRITORY':
      return claimTerritory(state, seatIndex, action.territoryId);
    case 'SKELD_DEPLOY_INITIAL':
      return deployInitialTroop(state, seatIndex, action.territoryId, action.count);
    case 'SKELD_QUICK_SETUP':
      return quickAutoSetup(state);
    case 'SKELD_TRADE_CARDS':
      return tradeCardSet(state, seatIndex, action.cardIds);
    case 'SKELD_DEPLOY_REINFORCEMENT':
      return deployReinforcement(state, seatIndex, action.territoryId, action.count);
    case 'SKELD_ATTACK_ROLL':
      return resolveAttackRoll(state, seatIndex, action.fromId, action.toId, action.diceCount);
    case 'SKELD_MOVE_CONQUERED':
      return moveConqueredTroops(state, seatIndex, action.amount);
    case 'SKELD_ARM_CAMERA_WATCH':
      return armCameraWatch(state, seatIndex);
    case 'SKELD_FORTIFY':
      return fortifyTroops(state, seatIndex, action.fromId, action.toId, action.amount);
    case 'SKELD_END_PHASE':
      return endSkeldPhaseOrTurn(state, seatIndex);
    case 'SKELD_TOGGLE_CONQUEST':
      return toggleConquestMode(state);
    default:
      return state;
  }
}

function applyIronAction(
  state: IronKeepState,
  seatIndex: number,
  action: IronAction
): IronKeepState {
  switch (action.type) {
    case 'IRON_PLACE_BLOCK':
      if (seatIndex !== 0) return state;
      return placeIronBlock(state, action.blockType, action.col, action.row, action.dir);
    case 'IRON_REMOVE_BLOCK':
      if (seatIndex !== 0) return state;
      return removeIronBlock(state, action.col, action.row);
    case 'IRON_TOGGLE_SANDBOX':
      return toggleSandboxSetting(state, action.setting);
    case 'IRON_QUEUE_SPAWN':
      if (state.mode === 'attack_hotseat' && seatIndex !== 1) return state;
      return queueSandboxOrWarlordSpawn(state, action.units, action.spendWarlordPoints);
    case 'IRON_CLEAR_SPAWN_QUEUE':
      return clearQueuedSpawns(state);
    case 'IRON_BANISH_ENEMIES':
      return banishAllEnemies(state);
    case 'IRON_RESTORE_FORTIFICATIONS':
      return restoreFortifications(state);
    case 'IRON_CLEAR_LAYOUT':
      return clearIronkeepLayout(state);
    case 'IRON_RUN_ROUND':
      return runIronkeepRound(state);
    default:
      return state;
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  setInterval(() => {
    const now = Date.now();
    rooms.forEach((room, code) => {
      if (room.clients.size === 0 && now - room.lastActivity > 15 * 60 * 1000) {
        if (room.botTimer) clearTimeout(room.botTimer);
        rooms.delete(code);
      }
    });
  }, 5 * 60 * 1000);

  wss.on('connection', (ws) => {
    let boundClientId: string | null = null;
    let boundRoomCode: string | null = null;

    ws.on('message', (raw) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as WsClientMessage;
      } catch {
        sendMsg(ws, { type: 'ERROR', message: 'Invalid message payload.' });
        return;
      }

      if (msg.type === 'CREATE_ROOM') {
        const code = generateRoomCode();
        const gameId: GameId =
          msg.gameId === 'cyberpump'
            ? 'cyberpump'
            : msg.gameId === 'skeld'
            ? 'skeld'
            : msg.gameId === 'ironkeep'
            ? 'ironkeep'
            : 'terra_nova';
        const maxLimit = gameId === 'skeld' ? 5 : gameId === 'ironkeep' ? 2 : 4;
        const maxPlayers =
          gameId === 'ironkeep' ? 2 : Math.min(maxLimit, Math.max(2, msg.maxPlayers || 4));
        const seats = buildSeats(gameId, maxPlayers, []);
        seats[0] = {
          seatIndex: 0,
          name:
            msg.playerName.trim() ||
            (gameId === 'cyberpump'
              ? AVATAR_TOKENS[0].defaultCorp
              : gameId === 'skeld'
              ? SKELD_CREW_PRESETS[0].defaultName
              : gameId === 'ironkeep'
              ? 'Ironkeep Defender'
              : NOBLE_PRESETS[0].defaultName),
          isBot: false,
          connected: true,
          clientId: msg.clientId,
        };

        const room: ServerRoom = {
          code,
          gameId,
          hostClientId: msg.clientId,
          maxPlayers,
          houseRules: msg.houseRules,
          skeldRules: msg.skeldRules ?? {
            conquestMode: true,
            ambushAdvantage: true,
            quickDeploy: false,
          },
          ironMode: msg.ironMode ?? 'attack_hotseat',
          started: false,
          seats,
          gameState: null,
          cyberState: null,
          skeldState: null,
          ironState: null,
          clients: new Map([[msg.clientId, ws]]),
          botTimer: null,
          lastActivity: Date.now(),
        };
        rooms.set(code, room);
        boundClientId = msg.clientId;
        boundRoomCode = code;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'JOIN_ROOM') {
        const code = msg.roomCode.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, {
            type: 'ERROR',
            message: `No live room found with code "${code}".`,
          });
          return;
        }

        room.lastActivity = Date.now();
        const existingSeat = room.seats.find((s) => s.clientId === msg.clientId);
        if (existingSeat) {
          existingSeat.connected = true;
          room.clients.set(msg.clientId, ws);
          boundClientId = msg.clientId;
          boundRoomCode = code;
          broadcastRoom(room);
          return;
        }

        if (room.started) {
          const openDisconnected = room.seats.find(
            (s) => !s.isBot && !s.connected
          );
          if (!openDisconnected) {
            sendMsg(ws, {
              type: 'ERROR',
              message: 'This match is already underway and all seats are occupied.',
            });
            return;
          }
          openDisconnected.clientId = msg.clientId;
          openDisconnected.connected = true;
          room.clients.set(msg.clientId, ws);
          boundClientId = msg.clientId;
          boundRoomCode = code;
          broadcastRoom(room);
          return;
        }

        const botSeat = room.seats.find((s) => s.isBot);
        if (!botSeat) {
          sendMsg(ws, {
            type: 'ERROR',
            message: 'This room is already full.',
          });
          return;
        }

        botSeat.isBot = false;
        botSeat.connected = true;
        botSeat.clientId = msg.clientId;
        botSeat.name =
          msg.playerName.trim() ||
          (room.gameId === 'cyberpump'
            ? AVATAR_TOKENS[botSeat.seatIndex % AVATAR_TOKENS.length].defaultCorp
            : room.gameId === 'skeld'
            ? SKELD_CREW_PRESETS[botSeat.seatIndex % SKELD_CREW_PRESETS.length].defaultName
            : room.gameId === 'ironkeep'
            ? 'Crimson Warlord'
            : NOBLE_PRESETS[botSeat.seatIndex % NOBLE_PRESETS.length].defaultName);

        room.clients.set(msg.clientId, ws);
        boundClientId = msg.clientId;
        boundRoomCode = code;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'LEAVE_ROOM') {
        const room = rooms.get(msg.roomCode);
        if (!room) return;
        room.clients.delete(msg.clientId);
        const seat = room.seats.find((s) => s.clientId === msg.clientId);
        if (seat) {
          if (!room.started) {
            seat.isBot = true;
            seat.connected = false;
            seat.clientId = null;
            seat.name = defaultBotName(room.gameId, seat.seatIndex);
          } else {
            seat.connected = false;
          }
        }
        boundRoomCode = null;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'UPDATE_ROOM_CONFIG') {
        const room = rooms.get(msg.roomCode);
        if (!room || room.started || room.hostClientId !== msg.clientId) return;
        if (typeof msg.maxPlayers === 'number') {
          const maxLimit = room.gameId === 'skeld' ? 5 : 4;
          const clamped = Math.min(maxLimit, Math.max(2, msg.maxPlayers));
          room.maxPlayers = clamped;
          room.seats = buildSeats(room.gameId, clamped, room.seats);
        }
        if (msg.houseRules) {
          room.houseRules = msg.houseRules;
        }
        if (msg.skeldRules) {
          room.skeldRules = msg.skeldRules;
        }
        room.lastActivity = Date.now();
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'START_ROOM_GAME') {
        const room = rooms.get(msg.roomCode);
        if (!room || room.started || room.hostClientId !== msg.clientId) return;
        room.started = true;
        room.lastActivity = Date.now();

        if (room.gameId === 'cyberpump') {
          room.cyberState = createCyberGame({
            mode: 'hotseat',
            playerConfigs: room.seats.map((s, idx) => ({
              name: s.name,
              avatar: AVATAR_TOKENS[idx % AVATAR_TOKENS.length].id,
              isHuman: !s.isBot,
            })),
          });
        } else if (room.gameId === 'skeld') {
          room.skeldState = createSkeldGame({
            mode: 'hotseat',
            playerConfigs: room.seats.map((s, idx) => ({
              name: s.name,
              suitId: SKELD_CREW_PRESETS[idx % SKELD_CREW_PRESETS.length].id,
              isHuman: !s.isBot,
            })),
            rules: room.skeldRules,
          });
        } else if (room.gameId === 'ironkeep') {
          room.ironState = createIronkeepGame(room.ironMode);
        } else {
          room.gameState = createNewGame({
            mode: 'hotseat',
            playerConfigs: room.seats.map((s) => ({
              name: s.name,
              isHuman: !s.isBot,
            })),
            houseRules: room.houseRules,
          });
        }

        broadcastRoom(room);
        scheduleBotStepIfNeeded(room);
        return;
      }

      if (msg.type === 'GAME_ACTION') {
        const room = rooms.get(msg.roomCode);
        if (!room || !room.gameState) return;
        const seat = room.seats.find((s) => s.clientId === msg.clientId);
        if (!seat) return;

        room.lastActivity = Date.now();
        const next = applyClientAction(
          room.gameState,
          seat.seatIndex,
          msg.action
        );
        if (next !== room.gameState) {
          room.gameState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
        return;
      }

      if (msg.type === 'CYBER_ACTION') {
        const room = rooms.get(msg.roomCode);
        if (!room || !room.cyberState) return;
        const seat = room.seats.find((s) => s.clientId === msg.clientId);
        if (!seat) return;

        room.lastActivity = Date.now();
        const next = applyCyberAction(
          room.cyberState,
          seat.seatIndex,
          msg.action
        );
        if (next !== room.cyberState) {
          room.cyberState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
        return;
      }

      if (msg.type === 'SKELD_ACTION') {
        const room = rooms.get(msg.roomCode);
        if (!room || !room.skeldState) return;
        const seat = room.seats.find((s) => s.clientId === msg.clientId);
        if (!seat) return;

        room.lastActivity = Date.now();
        const next = applySkeldAction(
          room.skeldState,
          seat.seatIndex,
          msg.action
        );
        if (next !== room.skeldState) {
          room.skeldState = next;
          broadcastRoom(room);
          scheduleBotStepIfNeeded(room);
        }
        return;
      }

      if (msg.type === 'IRON_ACTION') {
        const room = rooms.get(msg.roomCode);
        if (!room || !room.ironState) return;
        const seat = room.seats.find((s) => s.clientId === msg.clientId);
        if (!seat) return;

        room.lastActivity = Date.now();
        const next = applyIronAction(
          room.ironState,
          seat.seatIndex,
          msg.action
        );
        if (next !== room.ironState) {
          room.ironState = next;
          broadcastRoom(room);
        }
      }
    });

    ws.on('close', () => {
      if (boundRoomCode && boundClientId) {
        const room = rooms.get(boundRoomCode);
        if (room) {
          room.clients.delete(boundClientId);
          const seat = room.seats.find((s) => s.clientId === boundClientId);
          if (seat) {
            seat.connected = false;
          }
          broadcastRoom(room);
        }
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Tabletop Live Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
