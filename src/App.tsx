import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Dice5,
  LogOut,
  ScrollText,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BountifulHarvestModal,
  DiscardBanditModal,
  IncomingTradeModal,
  PillageModal,
  RoyalTaxModal,
  TradeModal,
  VictoryModal,
} from './components/ActionModals.tsx';
import { RealmBoard } from './components/RealmBoard.tsx';
import {
  CitadelToken,
  CobbleRoadSegment,
  LongestRoadCrestIcon,
  LordProtectorCrestIcon,
  StrongholdToken,
  VillageToken,
} from './components/RealmTokens.tsx';
import { ResourceIcon } from './components/ResourceIcon.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { TitleLobby } from './components/TitleLobby.tsx';
import {
  BUILD_COSTS,
  DECREE_META,
  RESOURCE_LIST,
  RESOURCE_META,
} from './constants/gameData.ts';
import { evaluateAiTrade, stepAiTurn } from './engine/aiBot.ts';
import {
  bankTrade,
  buildRoad,
  buildVillage,
  buyDecree,
  countPlayerBuildings,
  createNewGame,
  discardBanditCards,
  endTurn,
  getActivePlayer,
  getPlayerVP,
  getValidBaronHexes,
  getValidCitadelVertices,
  getValidRoadEdges,
  getValidStrongholdVertices,
  getValidVillageVertices,
  hasResources,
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
  totalResources,
  upgradeCitadel,
  upgradeStronghold,
} from './engine/gameEngine.ts';
import type { PlayerConfigInput } from './engine/gameEngine.ts';
import type {
  BuildMode,
  GameMode,
  GameState,
  HouseRules,
  PlayerResources,
  ResourceType,
  TradeOffer,
} from './types/game.ts';
import { CyberGameView } from './cyberpump/CyberGameView.tsx';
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
} from './cyberpump/engine.ts';
import type { CyberPlayerInput } from './cyberpump/engine.ts';
import type { CyberGameState } from './cyberpump/types.ts';
import { SkeldGameView } from './skeld/SkeldGameView.tsx';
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
} from './skeld/engine.ts';
import type { SkeldPlayerInput } from './skeld/engine.ts';
import type {
  SkeldGameMode,
  SkeldGameState,
  SkeldRulesConfig,
} from './skeld/types.ts';
import { IronGameView } from './ironkeep/IronGameView.tsx';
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
} from './ironkeep/engine.ts';
import type { IronGameMode, IronKeepState } from './ironkeep/types.ts';
import type {
  ClientAction,
  CyberAction,
  GameId,
  IronAction,
  LiveRoomInfo,
  SkeldAction,
  WsClientMessage,
  WsServerMessage,
} from './types/network.ts';
import { soundFX } from './utils/sound.ts';

function getOrCreateClientId(): string {
  const key = 'terra_nova_client_id';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const generated = `c_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  sessionStorage.setItem(key, generated);
  return generated;
}

const DieFace: React.FC<{ value: number }> = ({ value }) => {
  const pipCoords: Record<number, Array<[number, number]>> = {
    1: [[16, 16]],
    2: [[9, 9], [23, 23]],
    3: [[9, 9], [16, 16], [23, 23]],
    4: [[9, 9], [23, 9], [9, 23], [23, 23]],
    5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]],
    6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]],
  };
  const pips = pipCoords[value] ?? pipCoords[1];

  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      className="rounded-sm border-2 border-[#3c2917] bg-[#f7ecd2] shadow shrink-0"
      aria-label={`Die showing ${value}`}
    >
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.7" fill="#271a0e" />
      ))}
    </svg>
  );
};

export default function App() {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [initialRoomCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 6);
  });

  const [activeGame, setActiveGame] = useState<GameId>('ironkeep');

  const [localGame, setLocalGame] = useState<GameState | null>(null);
  const [lastLocalConfig, setLastLocalConfig] = useState<{
    mode: GameMode;
    playerConfigs: PlayerConfigInput[];
    houseRules: HouseRules;
  } | null>(null);

  const [localCyber, setLocalCyber] = useState<CyberGameState | null>(null);
  const [lastLocalCyberConfig, setLastLocalCyberConfig] = useState<{
    mode: 'vs_ai' | 'hotseat';
    playerConfigs: CyberPlayerInput[];
  } | null>(null);

  const [localSkeld, setLocalSkeld] = useState<SkeldGameState | null>(null);
  const [lastLocalSkeldConfig, setLastLocalSkeldConfig] = useState<{
    mode: SkeldGameMode;
    playerConfigs: SkeldPlayerInput[];
    rules: SkeldRulesConfig;
  } | null>(null);

  const [localIron, setLocalIron] = useState<IronKeepState | null>(null);
  const [lastLocalIronMode, setLastLocalIronMode] = useState<IronGameMode>('campaign');

  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [liveRoom, setLiveRoom] = useState<LiveRoomInfo | null>(null);
  const [myLiveSeatIndex, setMyLiveSeatIndex] = useState<number | null>(null);
  const [liveGame, setLiveGame] = useState<GameState | null>(null);
  const [liveCyber, setLiveCyber] = useState<CyberGameState | null>(null);
  const [liveSkeld, setLiveSkeld] = useState<SkeldGameState | null>(null);
  const [liveIron, setLiveIron] = useState<IronKeepState | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [buildMode, setBuildMode] = useState<BuildMode>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ledgerTab, setLedgerTab] = useState<'build' | 'decrees' | 'chronicle'>('build');

  const isLiveMatch = Boolean(liveRoom && liveGame);
  const isLiveCyberMatch = Boolean(liveRoom && liveCyber);
  const isLiveSkeldMatch = Boolean(liveRoom && liveSkeld);
  const isLiveIronMatch = Boolean(liveRoom && liveIron);
  const game = isLiveMatch ? liveGame : localGame;
  const cyberGame = isLiveCyberMatch ? liveCyber : localCyber;
  const skeldGame = isLiveSkeldMatch ? liveSkeld : localSkeld;
  const ironGame = isLiveIronMatch ? liveIron : localIron;

  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setLiveError(null);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as WsServerMessage;
          if (msg.type === 'ROOM_UPDATE') {
            setLiveRoom(msg.room);
            setActiveGame(msg.room.gameId);
            setMyLiveSeatIndex(msg.mySeatIndex);
            setLiveGame(msg.gameState);
            setLiveCyber(msg.cyberState);
            setLiveSkeld(msg.skeldState);
            setLiveIron(msg.ironState);
            setLiveError(null);
          } else if (msg.type === 'ERROR') {
            setLiveError(msg.message);
          } else if (msg.type === 'ROOM_CLOSED') {
            setLiveRoom(null);
            setMyLiveSeatIndex(null);
            setLiveGame(null);
            setLiveCyber(null);
            setLiveSkeld(null);
            setLiveIron(null);
            setLiveError(msg.reason);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const sendWs = useCallback((msg: WsClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (isLiveMatch || !localGame) return;
    if (localGame.phase === 'GAME_OVER' || localGame.phase === 'TITLE_MENU') return;

    let botShouldAct = false;
    if (localGame.phase === 'DISCARD_BANDIT') {
      const pid = localGame.discardQueue[0];
      const p = localGame.players.find((pl) => pl.id === pid);
      if (p && !p.isHuman) botShouldAct = true;
    } else if (localGame.phase !== 'TURN_ORDER_ROLL') {
      const active = getActivePlayer(localGame);
      if (!active.isHuman && !localGame.pendingTrade) {
        botShouldAct = true;
      }
    }

    if (!botShouldAct) return;
    const timer = setTimeout(() => {
      setLocalGame((prev) => (prev ? stepAiTurn(prev) : prev));
    }, 640);

    return () => clearTimeout(timer);
  }, [isLiveMatch, localGame]);

  useEffect(() => {
    if (isLiveCyberMatch || !localCyber) return;
    if (localCyber.phase === 'GAME_OVER' || localCyber.pendingTrade) return;

    let botShouldAct = false;
    if (localCyber.phase === 'AUCTION' && localCyber.auction) {
      const bidder = localCyber.players[localCyber.auction.activeBidderIdx];
      if (bidder && !bidder.isHuman) botShouldAct = true;
    } else if (localCyber.phase === 'DEBT_RESOLUTION' && localCyber.debt) {
      const debtor = localCyber.players.find((p) => p.id === localCyber.debt!.debtorId);
      if (debtor && !debtor.isHuman) botShouldAct = true;
    } else {
      const active = getActiveCyberPlayer(localCyber);
      if (!active.isHuman) botShouldAct = true;
    }

    if (!botShouldAct) return;
    const timer = setTimeout(() => {
      setLocalCyber((prev) => (prev ? stepCyberAi(prev) : prev));
    }, 640);

    return () => clearTimeout(timer);
  }, [isLiveCyberMatch, localCyber]);

  useEffect(() => {
    if (isLiveSkeldMatch || !localSkeld) return;
    if (localSkeld.phase === 'GAME_OVER') return;
    const active = getActiveSkeldPlayer(localSkeld);
    if (active.isHuman) return;

    const timer = setTimeout(() => {
      setLocalSkeld((prev) => (prev ? stepSkeldAi(prev) : prev));
    }, 520);

    return () => clearTimeout(timer);
  }, [isLiveSkeldMatch, localSkeld]);

  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!game) {
      prevPhaseRef.current = null;
      return;
    }
    if (prevPhaseRef.current !== game.phase) {
      if (game.phase === 'GAME_OVER') {
        soundFX.victoryFanfare();
      } else if (game.phase === 'DISCARD_BANDIT' || game.phase === 'MOVE_BARON') {
        soundFX.baronWarn();
      }
      prevPhaseRef.current = game.phase;
    }
  }, [game]);

  const prevCyberPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!cyberGame) {
      prevCyberPhaseRef.current = null;
      return;
    }
    if (prevCyberPhaseRef.current !== cyberGame.phase) {
      if (cyberGame.phase === 'GAME_OVER') {
        soundFX.victoryFanfare();
      } else if (cyberGame.phase === 'DEBT_RESOLUTION') {
        soundFX.baronWarn();
      }
      prevCyberPhaseRef.current = cyberGame.phase;
    }
  }, [cyberGame]);

  const prevSkeldPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!skeldGame) {
      prevSkeldPhaseRef.current = null;
      return;
    }
    if (prevSkeldPhaseRef.current !== skeldGame.phase) {
      if (skeldGame.phase === 'GAME_OVER') {
        soundFX.victoryFanfare();
      }
      prevSkeldPhaseRef.current = skeldGame.phase;
    }
  }, [skeldGame]);

  useEffect(() => {
    setBuildMode(null);
  }, [game?.phase, game?.currentTurnIdx]);

  const dispatchAction = useCallback(
    (action: ClientAction) => {
      if (isLiveMatch && liveRoom) {
        sendWs({
          type: 'GAME_ACTION',
          clientId,
          roomCode: liveRoom.code,
          action,
        });
        return;
      }

      setLocalGame((prev) => {
        if (!prev) return prev;
        const active = getActivePlayer(prev);
        switch (action.type) {
          case 'ROLL_TURN_ORDER':
            return rollTurnOrder(prev);
          case 'PLACE_SETUP_VILLAGE':
            return placeSetupVillage(prev, active.id, action.vertexId);
          case 'PLACE_SETUP_ROAD':
            return placeSetupRoad(prev, active.id, action.edgeId);
          case 'ROLL_DICE':
            return rollDiceForTurn(prev, active.id);
          case 'DISCARD_BANDIT':
            return discardBanditCards(prev, prev.discardQueue[0], action.discard);
          case 'MOVE_BARON':
            return moveBaronToHex(prev, active.id, action.hexId);
          case 'PILLAGE_OPPONENT':
            return pillageOpponent(prev, active.id, action.victimId);
          case 'BANK_TRADE':
            return bankTrade(prev, active.id, action.give, action.receive);
          case 'PROPOSE_TRADE': {
            const proposed = proposePlayerTrade(prev, action.offer);
            if (proposed === prev || !proposed.pendingTrade) return prev;
            const target = proposed.players.find(
              (p) => p.id === action.offer.toPlayerId
            );
            if (target && !target.isHuman) {
              const accept = evaluateAiTrade(proposed, proposed.pendingTrade);
              return resolvePendingTrade(proposed, target.id, accept);
            }
            return proposed;
          }
          case 'RESOLVE_TRADE': {
            if (!prev.pendingTrade) return prev;
            return resolvePendingTrade(prev, prev.pendingTrade.toPlayerId, action.accept);
          }
          case 'BUILD_ROAD':
            return buildRoad(prev, active.id, action.edgeId);
          case 'BUILD_VILLAGE':
            return buildVillage(prev, active.id, action.vertexId);
          case 'UPGRADE_STRONGHOLD':
            return upgradeStronghold(prev, active.id, action.vertexId);
          case 'UPGRADE_CITADEL':
            return upgradeCitadel(prev, active.id, action.vertexId);
          case 'BUY_DECREE':
            return buyDecree(prev, active.id);
          case 'PLAY_DECREE':
            return playDecree(prev, active.id, action.cardId);
          case 'RESOLVE_HARVEST':
            return resolveBountifulHarvest(prev, active.id, action.picks);
          case 'RESOLVE_ROYAL_TAX':
            return resolveRoyalTax(prev, active.id, action.resource);
          case 'END_TURN':
            return endTurn(prev, active.id);
          default:
            return prev;
        }
      });
    },
    [isLiveMatch, liveRoom, clientId, sendWs]
  );

  const dispatchCyberAction = useCallback(
    (action: CyberAction) => {
      if (isLiveCyberMatch && liveRoom) {
        sendWs({
          type: 'CYBER_ACTION',
          clientId,
          roomCode: liveRoom.code,
          action,
        });
        return;
      }

      setLocalCyber((prev) => {
        if (!prev) return prev;
        const active = getActiveCyberPlayer(prev);
        switch (action.type) {
          case 'CYBER_ROLL_DICE':
            return rollCyberDice(prev, active.id);
          case 'CYBER_PAY_DETENTION':
            return payDetentionOverride(prev, active.id);
          case 'CYBER_USE_ROOTKIT':
            return useRootkitBypass(prev, active.id);
          case 'CYBER_BUY_SECTOR':
            return buyLandedSector(prev, active.id);
          case 'CYBER_START_AUCTION':
            return startSectorAuction(prev, active.id);
          case 'CYBER_BID_AUCTION': {
            if (!prev.auction) return prev;
            const bidder = prev.players[prev.auction.activeBidderIdx];
            return placeAuctionBid(prev, bidder.id, action.amount);
          }
          case 'CYBER_PASS_AUCTION': {
            if (!prev.auction) return prev;
            const bidder = prev.players[prev.auction.activeBidderIdx];
            return passAuctionBid(prev, bidder.id);
          }
          case 'CYBER_UPGRADE_SECTOR':
            return upgradeSector(prev, active.id, action.spaceIndex);
          case 'CYBER_DOWNGRADE_SECTOR': {
            const actorId =
              prev.phase === 'DEBT_RESOLUTION' && prev.debt
                ? prev.debt.debtorId
                : active.id;
            return downgradeSector(prev, actorId, action.spaceIndex);
          }
          case 'CYBER_MORTGAGE_SECTOR': {
            const actorId =
              prev.phase === 'DEBT_RESOLUTION' && prev.debt
                ? prev.debt.debtorId
                : active.id;
            return mortgageSector(prev, actorId, action.spaceIndex);
          }
          case 'CYBER_UNMORTGAGE_SECTOR':
            return unmortgageSector(prev, active.id, action.spaceIndex);
          case 'CYBER_SETTLE_DEBT': {
            if (!prev.debt) return prev;
            return settleDebt(prev, prev.debt.debtorId);
          }
          case 'CYBER_BANKRUPT': {
            if (!prev.debt) return prev;
            return declareBankruptcy(prev, prev.debt.debtorId);
          }
          case 'CYBER_PROPOSE_TRADE': {
            const proposed = proposeCyberTrade(prev, action.offer);
            if (proposed === prev || !proposed.pendingTrade) return prev;
            const target = proposed.players.find(
              (p) => p.id === action.offer.toPlayerId
            );
            if (target && !target.isHuman) {
              const accept = evaluateCyberAiTrade(proposed, proposed.pendingTrade);
              return resolveCyberTrade(proposed, target.id, accept);
            }
            return proposed;
          }
          case 'CYBER_RESOLVE_TRADE': {
            if (!prev.pendingTrade) return prev;
            return resolveCyberTrade(prev, prev.pendingTrade.toPlayerId, action.accept);
          }
          case 'CYBER_END_TURN':
            return endCyberTurn(prev, active.id);
          default:
            return prev;
        }
      });
    },
    [isLiveCyberMatch, liveRoom, clientId, sendWs]
  );

  const dispatchSkeldAction = useCallback(
    (action: SkeldAction) => {
      if (isLiveSkeldMatch && liveRoom) {
        sendWs({
          type: 'SKELD_ACTION',
          clientId,
          roomCode: liveRoom.code,
          action,
        });
        return;
      }

      setLocalSkeld((prev) => {
        if (!prev) return prev;
        const active = getActiveSkeldPlayer(prev);
        switch (action.type) {
          case 'SKELD_CLAIM_TERRITORY':
            return claimTerritory(prev, active.id, action.territoryId);
          case 'SKELD_DEPLOY_INITIAL':
            return deployInitialTroop(prev, active.id, action.territoryId, action.count);
          case 'SKELD_QUICK_SETUP':
            return quickAutoSetup(prev);
          case 'SKELD_TRADE_CARDS':
            return tradeCardSet(prev, active.id, action.cardIds);
          case 'SKELD_DEPLOY_REINFORCEMENT':
            return deployReinforcement(prev, active.id, action.territoryId, action.count);
          case 'SKELD_ATTACK_ROLL':
            return resolveAttackRoll(prev, active.id, action.fromId, action.toId, action.diceCount);
          case 'SKELD_MOVE_CONQUERED':
            return moveConqueredTroops(prev, active.id, action.amount);
          case 'SKELD_ARM_CAMERA_WATCH': {
            const viewerId = prev.mode === 'vs_ai' ? 0 : active.id;
            return armCameraWatch(prev, viewerId);
          }
          case 'SKELD_FORTIFY':
            return fortifyTroops(prev, active.id, action.fromId, action.toId, action.amount);
          case 'SKELD_END_PHASE':
            return endSkeldPhaseOrTurn(prev, active.id);
          case 'SKELD_TOGGLE_CONQUEST':
            return toggleConquestMode(prev);
          default:
            return prev;
        }
      });
    },
    [isLiveSkeldMatch, liveRoom, clientId, sendWs]
  );

  const dispatchIronAction = useCallback(
    (action: IronAction) => {
      if (isLiveIronMatch && liveRoom) {
        sendWs({
          type: 'IRON_ACTION',
          clientId,
          roomCode: liveRoom.code,
          action,
        });
        return;
      }

      setLocalIron((prev) => {
        if (!prev) return prev;
        switch (action.type) {
          case 'IRON_PLACE_BLOCK':
            return placeIronBlock(prev, action.blockType, action.col, action.row, action.dir);
          case 'IRON_REMOVE_BLOCK':
            return removeIronBlock(prev, action.col, action.row);
          case 'IRON_TOGGLE_SANDBOX':
            return toggleSandboxSetting(prev, action.setting);
          case 'IRON_QUEUE_SPAWN':
            return queueSandboxOrWarlordSpawn(prev, action.units, action.spendWarlordPoints);
          case 'IRON_CLEAR_SPAWN_QUEUE':
            return clearQueuedSpawns(prev);
          case 'IRON_BANISH_ENEMIES':
            return banishAllEnemies(prev);
          case 'IRON_RESTORE_FORTIFICATIONS':
            return restoreFortifications(prev);
          case 'IRON_CLEAR_LAYOUT':
            return clearIronkeepLayout(prev);
          case 'IRON_RUN_ROUND':
            return runIronkeepRound(prev);
          default:
            return prev;
        }
      });
    },
    [isLiveIronMatch, liveRoom, clientId, sendWs]
  );

  const toggleMute = () => {
    soundFX.muted = !muted;
    setMuted(!muted);
  };

  const activePlayer = game ? getActivePlayer(game) : null;
  const viewerPlayer = useMemo(() => {
    if (!game) return null;
    if (isLiveMatch && myLiveSeatIndex !== null) {
      return game.players.find((p) => p.id === myLiveSeatIndex) ?? game.players[0];
    }
    if (game.mode === 'vs_ai') {
      return game.players[0];
    }
    const active = getActivePlayer(game);
    if (active.isHuman) return active;
    return game.players.find((p) => p.isHuman) ?? active;
  }, [game, isLiveMatch, myLiveSeatIndex]);

  const canActOnTurn = useMemo(() => {
    if (!game || !activePlayer) return false;
    if (game.phase === 'GAME_OVER' || game.phase === 'TITLE_MENU') return false;
    if (game.pendingTrade) return false;
    if (isLiveMatch) {
      return myLiveSeatIndex !== null && activePlayer.id === myLiveSeatIndex;
    }
    if (game.phase === 'TURN_ORDER_ROLL') return true;
    return activePlayer.isHuman;
  }, [game, activePlayer, isLiveMatch, myLiveSeatIndex]);

  const validVillageIds = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn) return [];
    if (game.phase === 'SETUP_PLACE_VILLAGE') {
      return getValidVillageVertices(game, activePlayer.id, true);
    }
    if (game.phase === 'PLAY_PHASE' && buildMode === 'village') {
      return getValidVillageVertices(game, activePlayer.id, false);
    }
    return [];
  }, [game, activePlayer, canActOnTurn, buildMode]);

  const validRoadIds = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn) return [];
    if (game.phase === 'SETUP_PLACE_ROAD') {
      return getValidRoadEdges(game, activePlayer.id, game.lastPlacedVillageId);
    }
    if (
      game.phase === 'DECREE_HIGHWAY_ROAD_1' ||
      game.phase === 'DECREE_HIGHWAY_ROAD_2' ||
      (game.phase === 'PLAY_PHASE' && buildMode === 'road')
    ) {
      return getValidRoadEdges(game, activePlayer.id, null);
    }
    return [];
  }, [game, activePlayer, canActOnTurn, buildMode]);

  const validStrongholdIds = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn) return [];
    if (game.phase === 'PLAY_PHASE' && buildMode === 'stronghold') {
      return getValidStrongholdVertices(game, activePlayer.id);
    }
    return [];
  }, [game, activePlayer, canActOnTurn, buildMode]);

  const validCitadelIds = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn) return [];
    if (game.phase === 'PLAY_PHASE' && buildMode === 'citadel') {
      return getValidCitadelVertices(game, activePlayer.id);
    }
    return [];
  }, [game, activePlayer, canActOnTurn, buildMode]);

  const validBaronHexIds = useMemo(() => {
    if (!game || !canActOnTurn || game.phase !== 'MOVE_BARON') return [];
    return getValidBaronHexes(game);
  }, [game, canActOnTurn]);

  if (activeGame === 'ironkeep') {
    return (
      <IronGameView
        game={ironGame}
        isLiveMatch={isLiveIronMatch}
        liveRoom={liveRoom}
        liveClientId={clientId}
        myLiveSeatIndex={myLiveSeatIndex}
        liveError={liveError}
        wsConnected={wsConnected}
        initialRoomCode={initialRoomCode}
        muted={muted}
        onToggleMute={toggleMute}
        onSwitchGame={(target) => setActiveGame(target)}
        onStartLocalGame={(mode) => {
          setLastLocalIronMode(mode);
          setLocalIron(createIronkeepGame(mode));
        }}
        onReplayLocalGame={() => {
          setLocalIron(createIronkeepGame(lastLocalIronMode));
        }}
        onExitLocalGame={() => setLocalIron(null)}
        onCreateLiveRoom={({ playerName, mode }) => {
          sendWs({
            type: 'CREATE_ROOM',
            gameId: 'ironkeep',
            clientId,
            playerName,
            maxPlayers: 2,
            houseRules: { fogOfTheRealm: false, grandCitadel: false },
            ironMode: mode,
          });
        }}
        onJoinLiveRoom={({ roomCode, playerName }) => {
          sendWs({
            type: 'JOIN_ROOM',
            clientId,
            roomCode,
            playerName,
          });
        }}
        onLeaveLiveRoom={() => {
          if (liveRoom) {
            sendWs({
              type: 'LEAVE_ROOM',
              clientId,
              roomCode: liveRoom.code,
            });
          }
          setLiveRoom(null);
          setLiveGame(null);
          setLiveCyber(null);
          setLiveSkeld(null);
          setLiveIron(null);
          setMyLiveSeatIndex(null);
        }}
        onStartLiveRoomGame={() => {
          if (!liveRoom) return;
          sendWs({
            type: 'START_ROOM_GAME',
            clientId,
            roomCode: liveRoom.code,
          });
        }}
        onDispatchAction={dispatchIronAction}
      />
    );
  }

  if (activeGame === 'skeld') {
    return (
      <SkeldGameView
        game={skeldGame}
        isLiveMatch={isLiveSkeldMatch}
        liveRoom={liveRoom}
        liveClientId={clientId}
        myLiveSeatIndex={myLiveSeatIndex}
        liveError={liveError}
        wsConnected={wsConnected}
        initialRoomCode={initialRoomCode}
        muted={muted}
        onToggleMute={toggleMute}
        onSwitchGame={(target) => setActiveGame(target)}
        onStartLocalGame={(params) => {
          setLastLocalSkeldConfig(params);
          setLocalSkeld(createSkeldGame(params));
        }}
        onReplayLocalGame={() => {
          if (lastLocalSkeldConfig) {
            setLocalSkeld(createSkeldGame(lastLocalSkeldConfig));
          } else {
            setLocalSkeld(null);
          }
        }}
        onExitLocalGame={() => setLocalSkeld(null)}
        onCreateLiveRoom={({ playerName, maxPlayers, rules }) => {
          sendWs({
            type: 'CREATE_ROOM',
            gameId: 'skeld',
            clientId,
            playerName,
            maxPlayers,
            houseRules: { fogOfTheRealm: false, grandCitadel: false },
            skeldRules: rules,
          });
        }}
        onJoinLiveRoom={({ roomCode, playerName }) => {
          sendWs({
            type: 'JOIN_ROOM',
            clientId,
            roomCode,
            playerName,
          });
        }}
        onLeaveLiveRoom={() => {
          if (liveRoom) {
            sendWs({
              type: 'LEAVE_ROOM',
              clientId,
              roomCode: liveRoom.code,
            });
          }
          setLiveRoom(null);
          setLiveGame(null);
          setLiveCyber(null);
          setLiveSkeld(null);
          setMyLiveSeatIndex(null);
        }}
        onUpdateLiveRoomConfig={({ maxPlayers, skeldRules }) => {
          if (!liveRoom) return;
          sendWs({
            type: 'UPDATE_ROOM_CONFIG',
            clientId,
            roomCode: liveRoom.code,
            maxPlayers,
            skeldRules,
          });
        }}
        onStartLiveRoomGame={() => {
          if (!liveRoom) return;
          sendWs({
            type: 'START_ROOM_GAME',
            clientId,
            roomCode: liveRoom.code,
          });
        }}
        onDispatchAction={dispatchSkeldAction}
      />
    );
  }

  if (activeGame === 'cyberpump') {
    return (
      <CyberGameView
        game={cyberGame}
        isLiveMatch={isLiveCyberMatch}
        liveRoom={liveRoom}
        liveClientId={clientId}
        myLiveSeatIndex={myLiveSeatIndex}
        liveError={liveError}
        wsConnected={wsConnected}
        initialRoomCode={initialRoomCode}
        muted={muted}
        onToggleMute={toggleMute}
        onSwitchGame={(target) => setActiveGame(target)}
        onStartLocalGame={(params) => {
          setLastLocalCyberConfig(params);
          setLocalCyber(createCyberGame(params));
        }}
        onReplayLocalGame={() => {
          if (lastLocalCyberConfig) {
            setLocalCyber(createCyberGame(lastLocalCyberConfig));
          } else {
            setLocalCyber(null);
          }
        }}
        onExitLocalGame={() => setLocalCyber(null)}
        onCreateLiveRoom={({ playerName, maxPlayers }) => {
          sendWs({
            type: 'CREATE_ROOM',
            gameId: 'cyberpump',
            clientId,
            playerName,
            maxPlayers,
            houseRules: { fogOfTheRealm: false, grandCitadel: false },
          });
        }}
        onJoinLiveRoom={({ roomCode, playerName }) => {
          sendWs({
            type: 'JOIN_ROOM',
            clientId,
            roomCode,
            playerName,
          });
        }}
        onLeaveLiveRoom={() => {
          if (liveRoom) {
            sendWs({
              type: 'LEAVE_ROOM',
              clientId,
              roomCode: liveRoom.code,
            });
          }
          setLiveRoom(null);
          setLiveGame(null);
          setLiveCyber(null);
          setLiveSkeld(null);
          setMyLiveSeatIndex(null);
        }}
        onUpdateLiveRoomConfig={({ maxPlayers }) => {
          if (!liveRoom) return;
          sendWs({
            type: 'UPDATE_ROOM_CONFIG',
            clientId,
            roomCode: liveRoom.code,
            maxPlayers,
          });
        }}
        onStartLiveRoomGame={() => {
          if (!liveRoom) return;
          sendWs({
            type: 'START_ROOM_GAME',
            clientId,
            roomCode: liveRoom.code,
          });
        }}
        onDispatchAction={dispatchCyberAction}
      />
    );
  }

  if (!game || !activePlayer || !viewerPlayer) {
    return (
      <>
        <TitleLobby
          initialRoomCode={initialRoomCode}
          liveRoom={liveRoom}
          liveClientId={clientId}
          liveError={liveError}
          wsConnected={wsConnected}
          onStartLocalGame={(params) => {
            setLastLocalConfig(params);
            setLocalGame(createNewGame(params));
          }}
          onCreateLiveRoom={({ playerName, maxPlayers, houseRules }) => {
            sendWs({
              type: 'CREATE_ROOM',
              gameId: 'terra_nova',
              clientId,
              playerName,
              maxPlayers,
              houseRules,
            });
          }}
          onJoinLiveRoom={({ roomCode, playerName }) => {
            sendWs({
              type: 'JOIN_ROOM',
              clientId,
              roomCode,
              playerName,
            });
          }}
          onLeaveLiveRoom={() => {
            if (liveRoom) {
              sendWs({
                type: 'LEAVE_ROOM',
                clientId,
                roomCode: liveRoom.code,
              });
            }
            setLiveRoom(null);
            setLiveGame(null);
            setLiveCyber(null);
            setMyLiveSeatIndex(null);
          }}
          onUpdateLiveRoomConfig={(cfg) => {
            if (!liveRoom) return;
            sendWs({
              type: 'UPDATE_ROOM_CONFIG',
              clientId,
              roomCode: liveRoom.code,
              ...cfg,
            });
          }}
          onStartLiveRoomGame={() => {
            if (!liveRoom) return;
            sendWs({
              type: 'START_ROOM_GAME',
              clientId,
              roomCode: liveRoom.code,
            });
          }}
          onOpenRules={() => setRulesOpen(true)}
          onSwitchGame={(target) => setActiveGame(target)}
        />
        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </>
    );
  }

  const handleVertexClick = (vertexId: string) => {
    if (!canActOnTurn) return;
    if (game.phase === 'SETUP_PLACE_VILLAGE') {
      soundFX.buildPiece();
      dispatchAction({ type: 'PLACE_SETUP_VILLAGE', vertexId });
    } else if (game.phase === 'PLAY_PHASE') {
      if (buildMode === 'village') {
        soundFX.buildPiece();
        dispatchAction({ type: 'BUILD_VILLAGE', vertexId });
      } else if (buildMode === 'stronghold') {
        soundFX.buildPiece();
        dispatchAction({ type: 'UPGRADE_STRONGHOLD', vertexId });
      } else if (buildMode === 'citadel') {
        soundFX.buildPiece();
        dispatchAction({ type: 'UPGRADE_CITADEL', vertexId });
      }
    }
  };

  const handleEdgeClick = (edgeId: string) => {
    if (!canActOnTurn) return;
    if (game.phase === 'SETUP_PLACE_ROAD') {
      soundFX.buildPiece();
      dispatchAction({ type: 'PLACE_SETUP_ROAD', edgeId });
    } else if (
      game.phase === 'DECREE_HIGHWAY_ROAD_1' ||
      game.phase === 'DECREE_HIGHWAY_ROAD_2' ||
      (game.phase === 'PLAY_PHASE' && buildMode === 'road')
    ) {
      soundFX.buildPiece();
      dispatchAction({ type: 'BUILD_ROAD', edgeId });
    }
  };

  const handleHexClick = (hexId: number) => {
    if (!canActOnTurn || game.phase !== 'MOVE_BARON') return;
    soundFX.baronWarn();
    dispatchAction({ type: 'MOVE_BARON', hexId });
  };

  const getPhaseInstruction = (): string => {
    switch (game.phase) {
      case 'TURN_ORDER_ROLL':
        return 'Roll the dice to establish turn order for the Realm.';
      case 'SETUP_PLACE_VILLAGE':
        return `${activePlayer.name}: Click a highlighted intersection to found your ${
          game.setupRound === 1 ? '1st' : '2nd'
        } Village.`;
      case 'SETUP_PLACE_ROAD':
        return `${activePlayer.name}: Click a highlighted path to lay your King’s Road.`;
      case 'ROLL_DICE':
        return `${activePlayer.name}: Roll for Harvest to begin your turn.`;
      case 'DISCARD_BANDIT': {
        const dp = game.players.find((p) => p.id === game.discardQueue[0]);
        return `Bandit Ambush: ${dp?.name ?? 'Lord'} must surrender half their hand.`;
      }
      case 'MOVE_BARON':
        return `${activePlayer.name}: Click a terrain hex to move the Outlaw Baron.`;
      case 'PILLAGE_PLAYER':
        return `${activePlayer.name}: Choose an adjacent rival to pillage.`;
      case 'DECREE_HIGHWAY_ROAD_1':
        return `${activePlayer.name}: Place 1st free King’s Road on the map.`;
      case 'DECREE_HIGHWAY_ROAD_2':
        return `${activePlayer.name}: Place 2nd free King’s Road on the map.`;
      case 'DECREE_BOUNTIFUL_HARVEST':
        return `${activePlayer.name}: Choose 2 resources from the supply.`;
      case 'DECREE_ROYAL_TAX':
        return `${activePlayer.name}: Collect 1 resource type from all rivals.`;
      case 'PLAY_PHASE':
        if (buildMode === 'road') return 'Click any highlighted path to build a King’s Road.';
        if (buildMode === 'village') return 'Click any highlighted intersection to found a Village.';
        if (buildMode === 'stronghold') return 'Click one of your Villages to raise a Stronghold.';
        if (buildMode === 'citadel') return 'Click one of your Strongholds to erect a Grand Citadel.';
        return `${activePlayer.name}: Trade, build, play a Decree, or end your turn.`;
      case 'GAME_OVER':
        return 'Victory claimed over Terra Nova.';
      default:
        return '';
    }
  };

  const discardTargetId =
    game.phase === 'DISCARD_BANDIT' ? game.discardQueue[0] : null;
  const discardTargetPlayer =
    discardTargetId !== null
      ? game.players.find((p) => p.id === discardTargetId)
      : null;
  const showDiscardModal = Boolean(
    discardTargetPlayer &&
      discardTargetPlayer.isHuman &&
      (!isLiveMatch || discardTargetPlayer.id === myLiveSeatIndex)
  );

  const pendingTradeTarget = game.pendingTrade
    ? game.players.find((p) => p.id === game.pendingTrade!.toPlayerId)
    : null;
  const showIncomingTradeModal = Boolean(
    game.pendingTrade &&
      pendingTradeTarget?.isHuman &&
      (!isLiveMatch || pendingTradeTarget.id === myLiveSeatIndex)
  );

  const viewerCounts = countPlayerBuildings(
    viewerPlayer.id,
    game.vertices,
    game.edges
  );

  const canPlayPhase =
    canActOnTurn && game.phase === 'PLAY_PHASE' && activePlayer.id === viewerPlayer.id;

  const roadAvailable =
    canPlayPhase &&
    hasResources(viewerPlayer.resources, BUILD_COSTS.road) &&
    getValidRoadEdges(game, viewerPlayer.id, null).length > 0;

  const villageAvailable =
    canPlayPhase &&
    hasResources(viewerPlayer.resources, BUILD_COSTS.village) &&
    getValidVillageVertices(game, viewerPlayer.id, false).length > 0;

  const strongholdAvailable =
    canPlayPhase &&
    hasResources(viewerPlayer.resources, BUILD_COSTS.stronghold) &&
    getValidStrongholdVertices(game, viewerPlayer.id).length > 0;

  const citadelAvailable =
    canPlayPhase &&
    game.houseRules.grandCitadel &&
    hasResources(viewerPlayer.resources, BUILD_COSTS.citadel) &&
    getValidCitadelVertices(game, viewerPlayer.id).length > 0;

  const decreeBuyAvailable =
    canPlayPhase &&
    game.decreeDeck.length > 0 &&
    hasResources(viewerPlayer.resources, BUILD_COSTS.decree);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#23170e] text-[#281b10] relative">
      {/* Warm Oak Tabletop Texture */}
      <img
        src="/src/assets/images/realm_table_surface_1796816420292.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
      />

      {/* TOP CARVED OAK & BRASS BANNER */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-[#2a1b10] border-b-2 border-[#160d07] text-[#f4e6c3] shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base sm:text-lg font-bold tracking-wide text-[#f4e6c3] whitespace-nowrap shrink-0">
            Terra Nova
          </h1>
          {liveRoom && (
            <span className="text-xs font-mono-tabular text-[#e2b860] whitespace-nowrap shrink-0">
              Room {liveRoom.code}
            </span>
          )}
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs sm:text-sm text-[#dec99b] truncate">
          <span className="font-mono-tabular font-bold text-[#e2b860]">
            {game.turnNumber === 0 ? 'Setup' : `Turn ${game.turnNumber}`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-bold text-[#f8eed6]">{activePlayer.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{getPhaseInstruction()}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#ead6aa] hover:text-[#ffffff] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-1 text-[#ead6aa] hover:text-[#ffffff] transition-colors cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLiveMatch && liveRoom) {
                sendWs({
                  type: 'LEAVE_ROOM',
                  clientId,
                  roomCode: liveRoom.code,
                });
                setLiveRoom(null);
                setLiveGame(null);
                setMyLiveSeatIndex(null);
              } else {
                setLocalGame(null);
              }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#7c5c34] bg-[#3b2617] hover:border-[#d7aa4e] text-xs font-semibold text-[#f4e6c3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* MAIN TABLETOP WORKSPACE */}
      <main className="relative z-10 flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-3 sm:p-5 max-w-[1560px] w-full mx-auto items-start">
        {/* MAP + LORDS STRIP (Primary Centerpiece) */}
        <section className="xl:col-span-8 flex flex-col gap-3">
          {/* Illuminated Parchment Action & Dice Strip */}
          <div className="parchment-sheet rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#8e2320]">
                {game.turnNumber === 0 ? 'Fiefdom Setup' : `Turn ${game.turnNumber}`} · {activePlayer.name}
              </p>
              <p className="text-sm sm:text-base font-bold text-[#24170c] leading-snug">
                {getPhaseInstruction()}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {game.dice ? (
                <div className="flex items-center gap-1.5">
                  <DieFace value={game.dice[0]} />
                  <DieFace value={game.dice[1]} />
                  <span className="font-mono-tabular text-lg font-bold text-[#8e2320] pl-1">
                    {game.dice[0] + game.dice[1]}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1 text-xs font-bold text-[#5c4328]">
                  <Dice5 className="w-4 h-4" />
                  <span>2d6</span>
                </div>
              )}

              {buildMode && (
                <button
                  type="button"
                  onClick={() => setBuildMode(null)}
                  className="px-3 py-1.5 rounded parchment-inset text-xs font-bold text-[#24170c] cursor-pointer"
                >
                  Cancel
                </button>
              )}

              {game.phase === 'TURN_ORDER_ROLL' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.diceRoll();
                    dispatchAction({ type: 'ROLL_TURN_ORDER' });
                  }}
                  className="px-4 py-2 rounded wax-button font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Roll Turn Order
                </button>
              )}

              {game.phase === 'ROLL_DICE' && canActOnTurn && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.diceRoll();
                    dispatchAction({ type: 'ROLL_DICE' });
                  }}
                  className="px-4 py-2 rounded wax-button font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Roll for Harvest
                </button>
              )}

              {game.phase === 'PLAY_PHASE' && canActOnTurn && (
                <>
                  <button
                    type="button"
                    onClick={() => setTradeOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded brass-button font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Trade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchAction({ type: 'END_TURN' })}
                    className="px-4 py-2 rounded wax-button font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                  >
                    End Turn
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Exact Terra Nova Illustrated Board */}
          <RealmBoard
            state={game}
            canInteract={canActOnTurn}
            actingPlayerId={activePlayer.id}
            buildMode={buildMode}
            validVillageIds={validVillageIds}
            validRoadIds={validRoadIds}
            validStrongholdIds={validStrongholdIds}
            validCitadelIds={validCitadelIds}
            validBaronHexIds={validBaronHexIds}
            onClickVertex={handleVertexClick}
            onClickEdge={handleEdgeClick}
            onClickHex={handleHexClick}
          />

          {/* Compact Noble Houses Parchment Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {game.players.map((p) => {
              const isActive = p.id === activePlayer.id;
              const isViewer = p.id === viewerPlayer.id;
              const publicVP = getPlayerVP(p, game.vertices, false);
              const secretCharters = p.decrees.filter(
                (d) => d.type === 'royal_charter'
              ).length;
              const cardCount = totalResources(p.resources);

              return (
                <div
                  key={p.id}
                  className={`rounded-md p-2.5 transition-colors ${
                    isActive
                      ? 'parchment-sheet ring-2 ring-[#8e2320]'
                      : 'parchment-sheet opacity-95'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <img
                      src={p.portraitUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-sm object-cover border-2 shrink-0"
                      style={{ borderColor: p.colorHex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#24170c] truncate">
                          {p.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[#8e2320] shrink-0">
                          {isViewer && secretCharters > 0
                            ? `${publicVP}+${secretCharters}`
                            : `${publicVP}`}{' '}
                          VP
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#5c4328] truncate">
                        {cardCount} Cards · {p.roadLength} Rd · {p.playedPaladins} Pal
                      </div>
                      {(p.longestRoad || p.largestArmy) && (
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {p.longestRoad && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#8e2320]">
                              <LongestRoadCrestIcon size={15} />
                              Longest Route
                            </span>
                          )}
                          {p.largestArmy && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#8e2320]">
                              <LordProtectorCrestIcon size={15} />
                              Lord Protector
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT PARCHMENT LEDGER: TREASURY, BUILD, DECREES, CHRONICLE */}
        <aside className="xl:col-span-4 space-y-3">
          {/* Player Treasury Card */}
          <section className="parchment-sheet rounded-md p-4">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-sm font-bold text-[#24170c]">
                {viewerPlayer.name}&apos;s Treasury
              </h2>
              <span className="font-mono-tabular text-xs font-bold text-[#5c4328]">
                {totalResources(viewerPlayer.resources)} cards
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {RESOURCE_LIST.map((r) => (
                <div
                  key={r}
                  className="flex flex-col items-center p-2 rounded parchment-inset"
                >
                  <ResourceIcon type={r} size={28} />
                  <span className="font-mono-tabular text-base font-bold text-[#24170c] mt-1">
                    {viewerPlayer.resources[r]}
                  </span>
                  <span className="text-[11px] font-bold text-[#5c4328]">
                    {RESOURCE_META[r].label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Tabbed Parchment Folio */}
          <section className="parchment-sheet rounded-md p-4">
            <div className="flex gap-1 p-1 rounded bg-[#dec99b] border border-[#6e5232] mb-3.5">
              <button
                type="button"
                onClick={() => setLedgerTab('build')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  ledgerTab === 'build' ? 'wax-button' : 'text-[#3b2918]'
                }`}
              >
                Build ({game.decreeDeck.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerTab('decrees')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  ledgerTab === 'decrees' ? 'wax-button' : 'text-[#3b2918]'
                }`}
              >
                Decrees ({viewerPlayer.decrees.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerTab('chronicle')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  ledgerTab === 'chronicle' ? 'wax-button' : 'text-[#3b2918]'
                }`}
              >
                Chronicle
              </button>
            </div>

            {ledgerTab === 'build' && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={!roadAvailable}
                  onClick={() =>
                    setBuildMode((m) => (m === 'road' ? null : 'road'))
                  }
                  className={`w-full flex items-center justify-between gap-2 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    buildMode === 'road' ? 'brass-button' : 'parchment-inset hover:bg-[#fff9ea]'
                  } disabled:opacity-45 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center gap-2.5">
                    <svg width={32} height={32} viewBox="-22 -22 44 44" className="shrink-0 drop-shadow-sm" aria-hidden="true">
                      <CobbleRoadSegment x1={-15} y1={10} x2={15} y2={-10} colorHex={viewerPlayer.colorHex} />
                    </svg>
                    <div>
                      <p className="text-sm font-bold text-[#24170c]">
                        King&apos;s Road
                      </p>
                      <p className="text-xs text-[#5c4328]">1 Timber · 1 Brick</p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#5c4328]">
                    {viewerCounts.road}/15
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!villageAvailable}
                  onClick={() =>
                    setBuildMode((m) => (m === 'village' ? null : 'village'))
                  }
                  className={`w-full flex items-center justify-between gap-2 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    buildMode === 'village'
                      ? 'brass-button'
                      : 'parchment-inset hover:bg-[#fff9ea]'
                  } disabled:opacity-45 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center gap-2.5">
                    <svg width={32} height={32} viewBox="-22 -22 44 44" className="shrink-0 drop-shadow-sm" aria-hidden="true">
                      <VillageToken colorHex={viewerPlayer.colorHex} disableFilter />
                    </svg>
                    <div>
                      <p className="text-sm font-bold text-[#24170c]">
                        Village · 1 VP
                      </p>
                      <p className="text-xs text-[#5c4328]">
                        1 Timber · 1 Brick · 1 Wool · 1 Grain
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#5c4328]">
                    {viewerCounts.village}/5
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!strongholdAvailable}
                  onClick={() =>
                    setBuildMode((m) =>
                      m === 'stronghold' ? null : 'stronghold'
                    )
                  }
                  className={`w-full flex items-center justify-between gap-2 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    buildMode === 'stronghold'
                      ? 'brass-button'
                      : 'parchment-inset hover:bg-[#fff9ea]'
                  } disabled:opacity-45 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center gap-2.5">
                    <svg width={32} height={32} viewBox="-26 -26 52 52" className="shrink-0 drop-shadow-sm" aria-hidden="true">
                      <StrongholdToken colorHex={viewerPlayer.colorHex} disableFilter />
                    </svg>
                    <div>
                      <p className="text-sm font-bold text-[#24170c]">
                        Stronghold · 2 VP
                      </p>
                      <p className="text-xs text-[#5c4328]">2 Grain · 3 Iron</p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#5c4328]">
                    {viewerCounts.stronghold}/4
                  </span>
                </button>

                {game.houseRules.grandCitadel && (
                  <button
                    type="button"
                    disabled={!citadelAvailable}
                    onClick={() =>
                      setBuildMode((m) => (m === 'citadel' ? null : 'citadel'))
                    }
                    className={`w-full flex items-center justify-between gap-2 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                      buildMode === 'citadel'
                        ? 'brass-button'
                        : 'parchment-inset hover:bg-[#fff9ea]'
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <div className="flex items-center gap-2.5">
                      <svg width={32} height={32} viewBox="-28 -28 56 56" className="shrink-0 drop-shadow-sm" aria-hidden="true">
                        <CitadelToken colorHex={viewerPlayer.colorHex} disableFilter />
                      </svg>
                      <div>
                        <p className="text-sm font-bold text-[#24170c]">
                          Grand Citadel · 3 VP
                        </p>
                        <p className="text-xs text-[#5c4328]">
                          3 Iron · 2 Brick · 2 Grain · Baron Immune
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#5c4328]">
                      {viewerCounts.citadel}/2
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!decreeBuyAvailable}
                  onClick={() => {
                    soundFX.decreeFanfare();
                    dispatchAction({ type: 'BUY_DECREE' });
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded parchment-inset hover:bg-[#fff9ea] text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <div>
                    <p className="text-sm font-bold text-[#24170c]">
                      Buy Royal Decree
                    </p>
                    <p className="text-xs text-[#5c4328]">
                      1 Wool · 1 Grain · 1 Iron
                    </p>
                  </div>
                  <Shield className="w-4 h-4 text-[#8e2320]" />
                </button>
              </div>
            )}

            {ledgerTab === 'decrees' && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {viewerPlayer.decrees.length === 0 ? (
                  <p className="text-sm text-[#5c4328]">
                    No decrees held yet. Purchase a Royal Decree to summon Paladins, Charters, or Bountiful Harvests.
                  </p>
                ) : (
                  viewerPlayer.decrees.map((card) => {
                    const meta = DECREE_META[card.type];
                    const playable =
                      canPlayPhase &&
                      !game.decreePlayedThisTurn &&
                      !card.played &&
                      card.type !== 'royal_charter' &&
                      card.boughtOnTurn < game.turnNumber;

                    return (
                      <div
                        key={card.id}
                        className="p-2.5 rounded parchment-inset flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#24170c]">
                            {meta.label}
                          </p>
                          <p className="text-xs text-[#5c4328] leading-snug">
                            {card.played
                              ? 'Already played'
                              : card.type === 'royal_charter'
                              ? 'Secret +1 VP'
                              : card.boughtOnTurn >= game.turnNumber
                              ? 'Ready next turn'
                              : meta.summary}
                          </p>
                        </div>
                        {!card.played && card.type !== 'royal_charter' && (
                          <button
                            type="button"
                            disabled={!playable}
                            onClick={() => {
                              soundFX.decreeFanfare();
                              dispatchAction({
                                type: 'PLAY_DECREE',
                                cardId: card.id,
                              });
                            }}
                            className="px-3 py-1 rounded wax-button disabled:opacity-35 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Play
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {ledgerTab === 'chronicle' && (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#5c4328] pb-1 border-b border-[#8c6d46]/50">
                  <ScrollText className="w-3.5 h-3.5 text-[#8e2320]" />
                  <span>Recent Events</span>
                </div>
                {game.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-xs leading-snug pb-1.5 border-b border-[#8c6d46]/30 last:border-b-0"
                  >
                    <span className="font-mono-tabular font-bold text-[#8e2320] mr-1.5">
                      {entry.turn === 0 ? 'S' : `T${entry.turn}`}
                    </span>
                    <span className="font-medium text-[#2c1e12]">
                      {entry.text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {showDiscardModal && discardTargetId !== null && (
        <DiscardBanditModal
          state={game}
          playerId={discardTargetId}
          onDiscard={(discard) => {
            dispatchAction({ type: 'DISCARD_BANDIT', discard });
          }}
        />
      )}

      {canActOnTurn && game.phase === 'PILLAGE_PLAYER' && (
        <PillageModal
          state={game}
          onPillage={(victimId) => {
            soundFX.baronWarn();
            dispatchAction({ type: 'PILLAGE_OPPONENT', victimId });
          }}
        />
      )}

      {canActOnTurn && game.phase === 'DECREE_BOUNTIFUL_HARVEST' && (
        <BountifulHarvestModal
          state={game}
          onConfirm={(picks) => {
            soundFX.tradeCoin();
            dispatchAction({ type: 'RESOLVE_HARVEST', picks });
          }}
        />
      )}

      {canActOnTurn && game.phase === 'DECREE_ROYAL_TAX' && (
        <RoyalTaxModal
          onConfirm={(resource) => {
            soundFX.tradeCoin();
            dispatchAction({ type: 'RESOLVE_ROYAL_TAX', resource });
          }}
        />
      )}

      <TradeModal
        open={tradeOpen && canPlayPhase}
        state={game}
        playerId={viewerPlayer.id}
        onClose={() => setTradeOpen(false)}
        onBankTrade={(give, receive) => {
          soundFX.tradeCoin();
          dispatchAction({ type: 'BANK_TRADE', give, receive });
        }}
        onProposeTrade={(offer: TradeOffer) => {
          soundFX.tradeCoin();
          dispatchAction({ type: 'PROPOSE_TRADE', offer });
        }}
      />

      {showIncomingTradeModal && (
        <IncomingTradeModal
          state={game}
          onRespond={(accept) => {
            if (accept) soundFX.tradeCoin();
            dispatchAction({ type: 'RESOLVE_TRADE', accept });
          }}
        />
      )}

      <VictoryModal
        state={game}
        onPlayAgain={() => {
          if (isLiveMatch && liveRoom) {
            sendWs({
              type: 'LEAVE_ROOM',
              clientId,
              roomCode: liveRoom.code,
            });
            setLiveRoom(null);
            setLiveGame(null);
            setMyLiveSeatIndex(null);
          } else if (lastLocalConfig) {
            setLocalGame(createNewGame(lastLocalConfig));
          } else {
            setLocalGame(null);
          }
        }}
        onReturnTitle={() => {
          if (isLiveMatch && liveRoom) {
            sendWs({
              type: 'LEAVE_ROOM',
              clientId,
              roomCode: liveRoom.code,
            });
            setLiveRoom(null);
            setLiveGame(null);
            setMyLiveSeatIndex(null);
          } else {
            setLocalGame(null);
          }
        }}
      />
    </div>
  );
}
