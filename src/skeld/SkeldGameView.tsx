import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Crosshair,
  Eye,
  FastForward,
  Layers,
  LogOut,
  Rocket,
  ScrollText,
  Shield,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import type { GameId, LiveRoomInfo, SkeldAction } from '../types/network.ts';
import { soundFX } from '../utils/sound.ts';
import {
  RISK_REINFORCEMENT_TABLE,
  SKELD_CREW_PRESETS,
  SKELD_SECTOR_LIST,
  SKELD_TERRITORIES,
  SKELD_TERRITORY_MAP,
} from './boardData.ts';
import {
  calculateTurnReinforcements,
  controlsSecurityCameras,
  countPlayerTerritories,
  countPlayerTroops,
  getActiveSkeldPlayer,
  getAttackTargets,
  getFortifyTargets,
  getStartingTroopsForCount,
} from './engine.ts';
import type { SkeldPlayerInput } from './engine.ts';
import { CrewmateGlyph, SkeldBoard } from './SkeldBoard.tsx';
import {
  SkeldCardsModal,
  SkeldCombatModal,
  SkeldRulesModal,
  SkeldVictoryModal,
} from './SkeldModals.tsx';
import type { SkeldGameMode, SkeldGameState, SkeldRulesConfig } from './types.ts';

type LobbyTab = 'solo' | 'hotseat' | 'live';

interface SkeldGameViewProps {
  game: SkeldGameState | null;
  isLiveMatch: boolean;
  liveRoom: LiveRoomInfo | null;
  liveClientId: string;
  myLiveSeatIndex: number | null;
  liveError: string | null;
  wsConnected: boolean;
  initialRoomCode: string;
  muted: boolean;
  onToggleMute: () => void;
  onSwitchGame: (target: GameId) => void;
  onStartLocalGame: (params: {
    mode: SkeldGameMode;
    playerConfigs: SkeldPlayerInput[];
    rules: SkeldRulesConfig;
  }) => void;
  onReplayLocalGame: () => void;
  onExitLocalGame: () => void;
  onCreateLiveRoom: (params: {
    playerName: string;
    maxPlayers: number;
    rules: SkeldRulesConfig;
  }) => void;
  onJoinLiveRoom: (params: { roomCode: string; playerName: string }) => void;
  onLeaveLiveRoom: () => void;
  onUpdateLiveRoomConfig: (params: {
    maxPlayers?: number;
    skeldRules?: SkeldRulesConfig;
  }) => void;
  onStartLiveRoomGame: () => void;
  onDispatchAction: (action: SkeldAction) => void;
}

export const SkeldGameView: React.FC<SkeldGameViewProps> = ({
  game,
  isLiveMatch,
  liveRoom,
  liveClientId,
  myLiveSeatIndex,
  liveError,
  wsConnected,
  initialRoomCode,
  muted,
  onToggleMute,
  onSwitchGame,
  onStartLocalGame,
  onReplayLocalGame,
  onExitLocalGame,
  onCreateLiveRoom,
  onJoinLiveRoom,
  onLeaveLiveRoom,
  onUpdateLiveRoomConfig,
  onStartLiveRoomGame,
  onDispatchAction,
}) => {
  const [tab, setTab] = useState<LobbyTab>(initialRoomCode ? 'live' : 'solo');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [rules, setRules] = useState<SkeldRulesConfig>({
    conquestMode: true,
    ambushAdvantage: true,
    quickDeploy: false,
  });

  const [seatNames, setSeatNames] = useState<string[]>(
    SKELD_CREW_PRESETS.map((p) => p.defaultName)
  );
  const [seatHumans, setSeatHumans] = useState<boolean[]>([
    true,
    true,
    false,
    false,
    false,
  ]);
  const [liveAction, setLiveAction] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create'
  );
  const [liveName, setLiveName] = useState<string>(SKELD_CREW_PRESETS[0].defaultName);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [copied, setCopied] = useState(false);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [sideTab, setSideTab] = useState<'sectors' | 'log'>('sectors');
  const [deployStep, setDeployStep] = useState<number>(1);
  const [selectedFromId, setSelectedFromId] = useState<string | null>(null);
  const [combatPair, setCombatPair] = useState<{
    fromId: string;
    toId: string;
    isVent: boolean;
  } | null>(null);
  const [fortifyPair, setFortifyPair] = useState<{
    fromId: string;
    toId: string;
  } | null>(null);
  const [fortifyAmount, setFortifyAmount] = useState<number>(1);

  const activePlayer = game ? getActiveSkeldPlayer(game) : null;

  const viewerPlayer = useMemo(() => {
    if (!game) return null;
    if (isLiveMatch && myLiveSeatIndex !== null) {
      return game.players.find((p) => p.id === myLiveSeatIndex) ?? game.players[0];
    }
    if (game.mode === 'vs_ai') {
      return game.players[0];
    }
    const act = getActiveSkeldPlayer(game);
    if (act.isHuman) return act;
    return game.players.find((p) => p.isHuman) ?? act;
  }, [game, isLiveMatch, myLiveSeatIndex]);

  const canActOnTurn = useMemo(() => {
    if (!game || !activePlayer || game.phase === 'GAME_OVER') return false;
    if (isLiveMatch) {
      return myLiveSeatIndex !== null && activePlayer.id === myLiveSeatIndex;
    }
    return activePlayer.isHuman;
  }, [game, activePlayer, isLiveMatch, myLiveSeatIndex]);

  // Clear selections on phase / turn change
  useEffect(() => {
    setSelectedFromId(null);
    setFortifyPair(null);
    if (game?.phase !== 'MOVE_CONQUERED' && game?.phase !== 'ATTACK') {
      setCombatPair(null);
    }
  }, [game?.phase, game?.currentTurnIdx]);

  // Keep combat modal open during MOVE_CONQUERED
  useEffect(() => {
    if (game?.phase === 'MOVE_CONQUERED' && game.pendingCapture) {
      setCombatPair({
        fromId: game.pendingCapture.fromId,
        toId: game.pendingCapture.toId,
        isVent: Boolean(game.lastCombat?.isVentAttack),
      });
    }
  }, [game?.phase, game?.pendingCapture, game?.lastCombat?.isVentAttack]);

  // [R] Hotkey listener to toggle Conquest Mode & Rules Overlay
  useEffect(() => {
    if (!game) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        soundFX.cyberSectorLock();
        onDispatchAction({ type: 'SKELD_TOGGLE_CONQUEST' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, onDispatchAction]);

  const attackTargets = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn || game.phase !== 'ATTACK' || !selectedFromId) {
      return [];
    }
    return getAttackTargets(game, selectedFromId, activePlayer.id);
  }, [game, activePlayer, canActOnTurn, selectedFromId]);

  const fortifyTargets = useMemo(() => {
    if (!game || !activePlayer || !canActOnTurn || game.phase !== 'FORTIFY' || !selectedFromId) {
      return [];
    }
    return getFortifyTargets(game, selectedFromId, activePlayer.id);
  }, [game, activePlayer, canActOnTurn, selectedFromId]);

  // LOBBY VIEW
  if (!game || !activePlayer || !viewerPlayer) {
    const copyLink = () => {
      if (!liveRoom) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${liveRoom.code}`;
      navigator.clipboard
        ?.writeText(url)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        })
        .catch(() => {});
    };

    const startSolo = () => {
      const playerConfigs: SkeldPlayerInput[] = Array.from({ length: playerCount }).map(
        (_, idx) => ({
          name: seatNames[idx] || SKELD_CREW_PRESETS[idx].defaultName,
          suitId: SKELD_CREW_PRESETS[idx].id,
          isHuman: idx === 0,
        })
      );
      onStartLocalGame({ mode: 'vs_ai', playerConfigs, rules });
    };

    const startHotseat = () => {
      const playerConfigs: SkeldPlayerInput[] = Array.from({ length: playerCount }).map(
        (_, idx) => ({
          name: seatNames[idx] || SKELD_CREW_PRESETS[idx].defaultName,
          suitId: SKELD_CREW_PRESETS[idx].id,
          isHuman: seatHumans[idx],
        })
      );
      onStartLocalGame({ mode: 'hotseat', playerConfigs, rules });
    };

    return (
      <div className="min-h-screen w-full bg-[#080f1d] text-[#f1f5f9] flex flex-col">
        {/* Top Switcher Bar */}
        <header className="flex items-center justify-between gap-4 px-5 py-3 bg-[#0e172a] border-b border-[#25344f]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Rocket className="w-5 h-5 text-[#ef4444] shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              Risk: The Skeld
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!liveRoom && (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchGame('ironkeep')}
                  className="px-3 py-1.5 rounded border border-[#78350f] bg-[#2a1a0d] hover:border-[#fbbf24] text-xs font-bold text-[#fde68a] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Ironkeep Siege
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('cyberpump')}
                  className="px-3 py-1.5 rounded border border-[#2a4267] bg-[#13213b] hover:border-[#38bdf8] text-xs font-bold text-[#bae6fd] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cyberpump 2099
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('terra_nova')}
                  className="px-3 py-1.5 rounded border border-[#5e4427] bg-[#2a1d10] hover:border-[#d7aa4e] text-xs font-bold text-[#f4e6c3] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Terra Nova
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#38bdf8] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>Rules</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Tactical Map Preview */}
            <div className="lg:col-span-5 rounded-md border border-[#25344f] bg-[#0e172a] p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold text-[#f87171] mb-1">
                  Tactical Spaceship Conquest · 38 Sectors
                </p>
                <h1 className="text-2xl font-bold text-white mb-3 text-balance">
                  Seize The Skeld. Command Every Vent.
                </h1>

                <div className="rounded border border-[#334155] bg-[#080f1d] p-1.5 mb-4">
                  <img
                    src="/assets/aistudio/image_da5d5af7_d7b17b95.jpg"
                    alt="Risk: The Skeld Map"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-sm block"
                  />
                </div>

                <p className="text-sm text-slate-300 leading-snug mb-4">
                  Hold sector clusters for reinforcements, launch surprise Vent Network ambushes, guard against enemy drops with Security Camera Watch, and press <strong className="text-[#38bdf8]">[R]</strong> to switch between Conquest Points and Classic Risk.
                </p>

                <div className="grid grid-cols-5 gap-1.5 pt-3 border-t border-[#1e293b]">
                  {SKELD_CREW_PRESETS.map((crew) => (
                    <div
                      key={crew.id}
                      className="flex flex-col items-center p-2 rounded bg-[#152238] border border-[#283956]"
                    >
                      <CrewmateGlyph
                        colorHex={crew.colorHex}
                        visorHex={crew.visorHex}
                        size={26}
                      />
                      <span className="text-[10px] font-bold text-slate-200 mt-1 truncate max-w-full">
                        {crew.suitName.replace(' Crew', '')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-400 pt-4 mt-4 border-t border-[#1e293b]">
                Solo Bots · Pass &amp; Play · Live Ephemeral Multiplayer
              </p>
            </div>

            {/* Right Setup & Room Panel */}
            <div className="lg:col-span-7 rounded-md border border-[#25344f] bg-[#0e172a] p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 p-1 rounded bg-[#080f1d] border border-[#25344f] mb-5">
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('solo')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      tab === 'solo'
                        ? 'bg-[#dc2626] text-white'
                        : 'text-slate-300 hover:bg-[#16233b] disabled:opacity-40'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>Solo vs Bots</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('hotseat')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      tab === 'hotseat'
                        ? 'bg-[#dc2626] text-white'
                        : 'text-slate-300 hover:bg-[#16233b] disabled:opacity-40'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Pass &amp; Play</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('live')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      tab === 'live'
                        ? 'bg-[#dc2626] text-white'
                        : 'text-slate-300 hover:bg-[#16233b]'
                    }`}
                  >
                    <Wifi className="w-4 h-4" />
                    <span>Live Room</span>
                  </button>
                </div>

                {(tab === 'solo' || tab === 'hotseat') && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-sm font-bold text-white">
                          Crew Count
                        </label>
                        <span className="text-xs font-mono-tabular text-[#38bdf8]">
                          {getStartingTroopsForCount(playerCount)} Starting Crewmates / Crew
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[3, 4, 5].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setPlayerCount(cnt)}
                            className={`py-2 px-3 rounded text-xs sm:text-sm font-bold border cursor-pointer ${
                              playerCount === cnt
                                ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                : 'bg-[#131f35] border-[#25344f] text-slate-300'
                            }`}
                          >
                            {cnt} Players ({getStartingTroopsForCount(cnt)})
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {Array.from({ length: playerCount }).map((_, idx) => {
                        const preset = SKELD_CREW_PRESETS[idx];
                        const isHuman = tab === 'solo' ? idx === 0 : seatHumans[idx];
                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-3 p-2 rounded bg-[#131f35] border border-[#25344f]"
                          >
                            <CrewmateGlyph
                              colorHex={preset.colorHex}
                              visorHex={preset.visorHex}
                              size={22}
                            />
                            <input
                              type="text"
                              maxLength={18}
                              value={seatNames[idx]}
                              onChange={(e) => {
                                const next = [...seatNames];
                                next[idx] = e.target.value;
                                setSeatNames(next);
                              }}
                              className="flex-1 bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-[#38bdf8] py-0.5 min-w-0"
                            />
                            {tab === 'hotseat' ? (
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => {
                                  if (idx === 0) return;
                                  const next = [...seatHumans];
                                  next[idx] = !next[idx];
                                  setSeatHumans(next);
                                }}
                                className={`px-3 py-1 rounded text-xs font-bold border cursor-pointer ${
                                  isHuman
                                    ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                    : 'bg-[#1e293b] border-[#334155] text-slate-300'
                                } ${idx === 0 ? 'opacity-75 cursor-default' : ''}`}
                              >
                                {isHuman ? 'Human' : 'AI Bot'}
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                {idx === 0 ? 'You' : 'AI Bot'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Tactical Rules Options */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#1e293b]">
                      <button
                        type="button"
                        onClick={() =>
                          setRules((r) => ({ ...r, conquestMode: !r.conquestMode }))
                        }
                        className={`p-2.5 rounded border text-left cursor-pointer ${
                          rules.conquestMode
                            ? 'bg-[#172e4c] border-[#38bdf8]'
                            : 'bg-[#131f35] border-[#25344f]'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">
                          Conquest Points [R]
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {rules.conquestMode ? 'ON (+1/+2/+3 capture)' : 'OFF (Classic Risk)'}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setRules((r) => ({
                            ...r,
                            ambushAdvantage: !r.ambushAdvantage,
                          }))
                        }
                        className={`p-2.5 rounded border text-left cursor-pointer ${
                          rules.ambushAdvantage
                            ? 'bg-[#172e4c] border-[#38bdf8]'
                            : 'bg-[#131f35] border-[#25344f]'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">Vent Ambush (+1)</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {rules.ambushAdvantage ? 'ON (+1 1st vent die)' : 'OFF'}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setRules((r) => ({ ...r, quickDeploy: !r.quickDeploy }))
                        }
                        className={`p-2.5 rounded border text-left cursor-pointer ${
                          rules.quickDeploy
                            ? 'bg-[#172e4c] border-[#38bdf8]'
                            : 'bg-[#131f35] border-[#25344f]'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">Rapid Drop Setup</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {rules.quickDeploy
                            ? 'Auto-claim & deploy'
                            : 'Manual room claiming'}
                        </p>
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'live' && (
                  <div className="space-y-4">
                    {!liveRoom ? (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setLiveAction('create')}
                              className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                                liveAction === 'create'
                                  ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                  : 'bg-[#131f35] border-[#25344f] text-slate-300'
                              }`}
                            >
                              Host Live Room
                            </button>
                            <button
                              type="button"
                              onClick={() => setLiveAction('join')}
                              className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                                liveAction === 'join'
                                  ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                  : 'bg-[#131f35] border-[#25344f] text-slate-300'
                              }`}
                            >
                              Join by Code
                            </button>
                          </div>
                          <span className="text-xs font-semibold text-slate-400">
                            {wsConnected ? 'Live Server Ready' : 'Connecting...'}
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-300 mb-1">
                            Commander Callsign
                          </label>
                          <input
                            type="text"
                            maxLength={18}
                            value={liveName}
                            onChange={(e) => setLiveName(e.target.value)}
                            className="w-full px-3 py-2 rounded bg-[#131f35] border border-[#25344f] text-sm font-bold text-white focus:outline-none focus:border-[#38bdf8]"
                          />
                        </div>

                        {liveAction === 'create' ? (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-bold text-slate-300 mb-1">
                                Crew Seats (Open seats filled by AI Bots)
                              </label>
                              <div className="grid grid-cols-3 gap-2">
                                {[3, 4, 5].map((cnt) => (
                                  <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => setPlayerCount(cnt)}
                                    className={`py-2 px-3 rounded text-xs sm:text-sm font-bold border cursor-pointer ${
                                      playerCount === cnt
                                        ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                        : 'bg-[#131f35] border-[#25344f] text-slate-300'
                                    }`}
                                  >
                                    {cnt} Seats
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setRules((r) => ({
                                    ...r,
                                    conquestMode: !r.conquestMode,
                                  }))
                                }
                                className={`p-2 rounded border text-left text-xs font-bold cursor-pointer ${
                                  rules.conquestMode
                                    ? 'bg-[#172e4c] border-[#38bdf8]'
                                    : 'bg-[#131f35] border-[#25344f]'
                                }`}
                              >
                                Conquest [R]: {rules.conquestMode ? 'ON' : 'OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRules((r) => ({
                                    ...r,
                                    ambushAdvantage: !r.ambushAdvantage,
                                  }))
                                }
                                className={`p-2 rounded border text-left text-xs font-bold cursor-pointer ${
                                  rules.ambushAdvantage
                                    ? 'bg-[#172e4c] border-[#38bdf8]'
                                    : 'bg-[#131f35] border-[#25344f]'
                                }`}
                              >
                                Ambush: {rules.ambushAdvantage ? 'ON' : 'OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRules((r) => ({
                                    ...r,
                                    quickDeploy: !r.quickDeploy,
                                  }))
                                }
                                className={`p-2 rounded border text-left text-xs font-bold cursor-pointer ${
                                  rules.quickDeploy
                                    ? 'bg-[#172e4c] border-[#38bdf8]'
                                    : 'bg-[#131f35] border-[#25344f]'
                                }`}
                              >
                                Rapid Drop: {rules.quickDeploy ? 'ON' : 'OFF'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="block text-xs font-bold text-slate-300 mb-1">
                              6-Character Room Code
                            </label>
                            <input
                              type="text"
                              maxLength={6}
                              value={joinCode}
                              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                              placeholder="SKL492"
                              className="w-full px-3 py-2 rounded bg-[#131f35] border border-[#25344f] text-base font-mono-tabular font-bold tracking-widest uppercase text-white focus:outline-none focus:border-[#38bdf8]"
                            />
                          </div>
                        )}

                        {liveError && (
                          <p className="text-xs font-bold text-[#f87171]">{liveError}</p>
                        )}
                      </>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded bg-[#131f35] border border-[#25344f]">
                          <div>
                            <p className="text-xs text-slate-400">Live Room Code</p>
                            <p className="text-2xl font-mono-tabular font-bold tracking-widest text-[#38bdf8]">
                              {liveRoom.code}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={copyLink}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#172e4c] border border-[#38bdf8] text-xs font-bold text-white cursor-pointer"
                          >
                            {copied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Invite Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy Invite Link</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {liveRoom.seats.map((s) => {
                            const preset = SKELD_CREW_PRESETS[s.seatIndex % SKELD_CREW_PRESETS.length];
                            return (
                              <div
                                key={s.seatIndex}
                                className="flex items-center justify-between p-2 rounded bg-[#131f35] border border-[#25344f]"
                              >
                                <div className="flex items-center gap-2">
                                  <CrewmateGlyph
                                    colorHex={preset.colorHex}
                                    visorHex={preset.visorHex}
                                    size={20}
                                  />
                                  <span className="text-sm font-bold text-white">
                                    {s.name}
                                    {s.clientId === liveClientId ? ' (You)' : ''}
                                  </span>
                                </div>
                                <span className="text-xs text-slate-400">
                                  {s.isBot
                                    ? 'AI Bot'
                                    : s.connected
                                    ? 'Connected'
                                    : 'Disconnected'}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {liveRoom.hostClientId === liveClientId && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e293b]">
                            <span className="text-xs font-bold text-slate-400">Seats:</span>
                            {[3, 4, 5].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() =>
                                  onUpdateLiveRoomConfig({ maxPlayers: cnt })
                                }
                                className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                                  liveRoom.maxPlayers === cnt
                                    ? 'bg-[#172e4c] border-[#38bdf8] text-white'
                                    : 'bg-[#131f35] border-[#25344f] text-slate-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-5 mt-5 border-t border-[#1e293b] flex items-center justify-end gap-3">
                {tab === 'solo' && (
                  <button
                    type="button"
                    onClick={startSolo}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    Launch Skeld Conquest
                  </button>
                )}

                {tab === 'hotseat' && (
                  <button
                    type="button"
                    onClick={startHotseat}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    Start Pass &amp; Play
                  </button>
                )}

                {tab === 'live' && !liveRoom && (
                  <button
                    type="button"
                    disabled={
                      !wsConnected ||
                      (liveAction === 'join' && joinCode.trim().length < 4)
                    }
                    onClick={() => {
                      if (liveAction === 'create') {
                        onCreateLiveRoom({
                          playerName: liveName,
                          maxPlayers: playerCount,
                          rules,
                        });
                      } else {
                        onJoinLiveRoom({ roomCode: joinCode, playerName: liveName });
                      }
                    }}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-45 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    {liveAction === 'create' ? 'Create Live Room' : 'Join Live Room'}
                  </button>
                )}

                {tab === 'live' && liveRoom && (
                  <>
                    <button
                      type="button"
                      onClick={onLeaveLiveRoom}
                      className="px-4 py-2 rounded bg-[#1e293b] border border-[#334155] text-xs sm:text-sm font-bold text-slate-200 cursor-pointer"
                    >
                      Leave Room
                    </button>
                    {liveRoom.hostClientId === liveClientId ? (
                      <button
                        type="button"
                        onClick={onStartLiveRoomGame}
                        className="px-6 py-2 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm cursor-pointer"
                      >
                        Start Match
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Waiting for host to launch...
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </main>

        <SkeldRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ACTIVE GAME VIEW
  const viewerOwnsCameras = controlsSecurityCameras(
    game.territories,
    viewerPlayer.id
  );
  const canToggleCameraWatch =
    viewerOwnsCameras &&
    game.phase !== 'GAME_OVER' &&
    (viewerPlayer.cameraWatchArmed ||
      viewerPlayer.cameraWatchUsedRound < game.roundNumber);

  const activeCalc = calculateTurnReinforcements(game.territories, activePlayer.id);

  const getPhaseHeadline = (): string => {
    switch (game.phase) {
      case 'CLAIM_TERRITORIES':
        return `${activePlayer.name}: Click any unclaimed room to station 1 Crewmate.`;
      case 'DEPLOY_INITIAL':
        return `${activePlayer.name}: Deploy remaining reserve Crewmates (${activePlayer.reserveTroops} left).`;
      case 'REINFORCE':
        if (activePlayer.cards.length >= 5) {
          return `${activePlayer.name}: Hold 5+ cards — trade a 3-card set first.`;
        }
        return `${activePlayer.name}: Deploy ${game.reinforcementsLeft} reinforcements onto your sectors.`;
      case 'ATTACK':
        if (!selectedFromId) {
          return `${activePlayer.name}: Select a sector (2+ Crewmates) to attack adjacent rooms or vent targets.`;
        }
        return `Selected ${SKELD_TERRITORY_MAP[selectedFromId]?.name}: Click an Amber border target or Red VENT target.`;
      case 'MOVE_CONQUERED':
        return `${activePlayer.name}: Choose how many Crewmates advance into your newly captured sector.`;
      case 'FORTIFY':
        if (fortifyPair) {
          return `Transferring Crewmates from ${SKELD_TERRITORY_MAP[fortifyPair.fromId]?.name} to ${SKELD_TERRITORY_MAP[fortifyPair.toId]?.name}.`;
        }
        if (!selectedFromId) {
          return `${activePlayer.name}: Select a sector (2+ Crewmates) to fortify along owned paths or vents, or End Turn.`;
        }
        return `Selected ${SKELD_TERRITORY_MAP[selectedFromId]?.name}: Click a Cyan target sector to fortify.`;
      case 'GAME_OVER':
        return 'Total Conquest over The Skeld complete.';
      default:
        return '';
    }
  };

  const handleTerritoryClick = (territoryId: string) => {
    if (!canActOnTurn) return;

    if (game.phase === 'CLAIM_TERRITORIES') {
      soundFX.buildPiece();
      onDispatchAction({ type: 'SKELD_CLAIM_TERRITORY', territoryId });
      return;
    }

    if (game.phase === 'DEPLOY_INITIAL') {
      soundFX.buildPiece();
      onDispatchAction({
        type: 'SKELD_DEPLOY_INITIAL',
        territoryId,
        count: deployStep,
      });
      return;
    }

    if (game.phase === 'REINFORCE') {
      if (activePlayer.cards.length >= 5) {
        setCardsOpen(true);
        return;
      }
      soundFX.buildPiece();
      onDispatchAction({
        type: 'SKELD_DEPLOY_REINFORCEMENT',
        territoryId,
        count: deployStep,
      });
      return;
    }

    if (game.phase === 'ATTACK') {
      const targetMatch = attackTargets.find((t) => t.toId === territoryId);
      if (selectedFromId && targetMatch) {
        setCombatPair({
          fromId: selectedFromId,
          toId: territoryId,
          isVent: targetMatch.isVent,
        });
        return;
      }

      const tState = game.territories[territoryId];
      if (tState?.ownerId === activePlayer.id && tState.troops >= 2) {
        setSelectedFromId((prev) => (prev === territoryId ? null : territoryId));
      }
      return;
    }

    if (game.phase === 'FORTIFY') {
      if (selectedFromId && fortifyTargets.includes(territoryId)) {
        const srcTroops = game.territories[selectedFromId]?.troops ?? 2;
        setFortifyPair({ fromId: selectedFromId, toId: territoryId });
        setFortifyAmount(Math.max(1, srcTroops - 1));
        return;
      }
      const tState = game.territories[territoryId];
      if (tState?.ownerId === activePlayer.id && tState.troops >= 2) {
        setFortifyPair(null);
        setSelectedFromId((prev) => (prev === territoryId ? null : territoryId));
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#080f1d] text-[#f1f5f9] flex flex-col">
      {/* TOP BAR */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-[#0e172a] border-b border-[#25344f]">
        <div className="flex items-center gap-3 min-w-0">
          <Rocket className="w-5 h-5 text-[#ef4444] shrink-0" />
          <span className="text-base sm:text-lg font-bold text-white whitespace-nowrap shrink-0">
            Risk: The Skeld
          </span>
          {liveRoom && (
            <span className="font-mono-tabular text-xs font-bold text-[#38bdf8] whitespace-nowrap shrink-0">
              Room {liveRoom.code}
            </span>
          )}
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 truncate">
          <span className="font-mono-tabular font-bold text-[#38bdf8]">
            {game.roundNumber === 0 ? 'Setup' : `Round ${game.roundNumber}`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-bold text-white">{activePlayer.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{game.phase.replace('_', ' ')}</span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.cyberSectorLock();
              onDispatchAction({ type: 'SKELD_TOGGLE_CONQUEST' });
            }}
            className={`px-2.5 py-1 rounded border text-xs font-mono-tabular font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              game.rules.conquestMode
                ? 'bg-[#3b1219] border-[#ef4444] text-[#fecaca]'
                : 'bg-[#13213b] border-[#334155] text-slate-300'
            }`}
            title="Press [R] to toggle Conquest Mode & Rules Overlay"
          >
            [R] {game.rules.conquestMode ? 'Conquest ON' : 'Classic Risk'}
          </button>

          <button
            type="button"
            onClick={() => setCardsOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#13213b] border border-[#2a4267] hover:border-[#38bdf8] text-xs font-bold text-[#bae6fd] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Cards ({viewerPlayer.cards.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Rules</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLiveMatch) {
                onLeaveLiveRoom();
              } else {
                onExitLocalGame();
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#334155] bg-[#162238] hover:border-[#ef4444] text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* MAIN COMMAND GRID */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-3 sm:p-5 max-w-[1600px] w-full mx-auto items-start">
        {/* LEFT / BOARD COLUMN */}
        <section className="xl:col-span-9 flex flex-col gap-3">
          {/* Action Command Bar */}
          <div className="rounded-md bg-[#0e172a] border border-[#25344f] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#38bdf8]">
                {game.roundNumber === 0 ? 'Deployment Phase' : `Round ${game.roundNumber}`} ·{' '}
                {activePlayer.name}
              </p>
              <p className="text-sm font-bold text-white leading-snug">
                {getPhaseHeadline()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Deploy Multiplier during Setup / Reinforce */}
              {canActOnTurn &&
                (game.phase === 'DEPLOY_INITIAL' || game.phase === 'REINFORCE') && (
                  <div className="flex items-center gap-1 bg-[#080f1d] p-1 rounded border border-[#25344f]">
                    {[1, 3, 5].map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setDeployStep(step)}
                        className={`px-2 py-1 rounded text-xs font-mono-tabular font-bold cursor-pointer ${
                          deployStep === step
                            ? 'bg-[#16a34a] text-white'
                            : 'text-slate-300 hover:bg-[#16233b]'
                        }`}
                      >
                        +{step}
                      </button>
                    ))}
                  </div>
                )}

              {/* Quick Setup Button during Claim / Initial Deploy */}
              {canActOnTurn &&
                (game.phase === 'CLAIM_TERRITORIES' || game.phase === 'DEPLOY_INITIAL') && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.buildPiece();
                      onDispatchAction({ type: 'SKELD_QUICK_SETUP' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172e4c] border border-[#38bdf8] text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer whitespace-nowrap"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Auto-Finish Setup</span>
                  </button>
                )}

              {/* Camera Watch Counter-Play Button when controlling Security Room + Cameras */}
              {canToggleCameraWatch && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.cyberSectorLock();
                    onDispatchAction({ type: 'SKELD_ARM_CAMERA_WATCH' });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-bold cursor-pointer whitespace-nowrap ${
                    viewerPlayer.cameraWatchArmed
                      ? 'bg-[#0c4a6e] border-[#38bdf8] text-[#e0f2fe]'
                      : 'bg-[#13213b] border-[#334155] text-slate-300 hover:border-[#38bdf8]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    {viewerPlayer.cameraWatchArmed
                      ? 'Camera Watch Armed'
                      : 'Arm Camera Watch'}
                  </span>
                </button>
              )}

              {/* Phase Transitions */}
              {canActOnTurn && game.phase === 'ATTACK' && (
                <button
                  type="button"
                  onClick={() => onDispatchAction({ type: 'SKELD_END_PHASE' })}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  <span>Fortify Phase</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {canActOnTurn && game.phase === 'FORTIFY' && (
                <button
                  type="button"
                  onClick={() => onDispatchAction({ type: 'SKELD_END_PHASE' })}
                  className="px-4 py-1.5 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  End Turn
                </button>
              )}
            </div>
          </div>

          {/* Inline Fortify Amount Bar */}
          {canActOnTurn && game.phase === 'FORTIFY' && fortifyPair && (
            <div className="rounded-md bg-[#112138] border border-[#38bdf8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-[#e0f2fe]">
                Transfer from{' '}
                <span className="text-white">
                  {SKELD_TERRITORY_MAP[fortifyPair.fromId]?.name}
                </span>{' '}
                →{' '}
                <span className="text-white">
                  {SKELD_TERRITORY_MAP[fortifyPair.toId]?.name}
                </span>
              </div>
              <div className="flex items-center gap-3 flex-1 max-w-sm">
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, (game.territories[fortifyPair.fromId]?.troops ?? 2) - 1)}
                  value={fortifyAmount}
                  onChange={(e) => setFortifyAmount(Number(e.target.value))}
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="font-mono-tabular text-sm font-bold text-[#38bdf8] w-8 text-right">
                  {fortifyAmount}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFortifyPair(null)}
                  className="px-3 py-1 rounded bg-[#1e293b] text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.buildPiece();
                    onDispatchAction({
                      type: 'SKELD_FORTIFY',
                      fromId: fortifyPair.fromId,
                      toId: fortifyPair.toId,
                      amount: fortifyAmount,
                    });
                    setFortifyPair(null);
                  }}
                  className="px-4 py-1 rounded bg-[#16a34a] hover:bg-[#15803d] text-xs font-bold text-white cursor-pointer"
                >
                  Move &amp; End Turn
                </button>
              </div>
            </div>
          )}

          {/* EXACT SKELD BOARD */}
          <SkeldBoard
            state={game}
            canInteract={canActOnTurn}
            selectedFromId={selectedFromId}
            attackTargets={attackTargets}
            fortifyTargets={fortifyTargets}
            onClickTerritory={handleTerritoryClick}
          />

          {/* CREW ROSTER STRIP */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {game.players.map((p) => {
              const isAct = p.id === activePlayer.id;
              const terrCount = countPlayerTerritories(game.territories, p.id);
              const troopCount = countPlayerTroops(game.territories, p.id);
              return (
                <div
                  key={p.id}
                  className={`rounded-md p-2.5 border transition-colors ${
                    p.eliminated
                      ? 'bg-[#0a101d] border-[#1e293b] opacity-50'
                      : isAct
                      ? 'bg-[#14233c] border-[#38bdf8]'
                      : 'bg-[#0e172a] border-[#25344f]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CrewmateGlyph
                      colorHex={p.colorHex}
                      visorHex={p.visorHex}
                      size={24}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-slate-300">
                        {p.eliminated
                          ? 'Eliminated'
                          : `${terrCount} Rooms · ${troopCount} Troops`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1.5 pt-1 border-t border-[#1e293b]">
                    <span>{p.cards.length} Cards</span>
                    {game.rules.conquestMode && (
                      <span className="text-[#fbbf24] font-bold">
                        {p.conquestPoints} CP
                      </span>
                    )}
                    {p.cameraWatchArmed && (
                      <span className="text-[#38bdf8] font-bold">CAM ON</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT SIDEBAR */}
        <aside className="xl:col-span-3 space-y-3">
          {/* Viewer Overview */}
          <section className="rounded-md bg-[#0e172a] border border-[#25344f] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CrewmateGlyph
                  colorHex={viewerPlayer.colorHex}
                  visorHex={viewerPlayer.visorHex}
                  size={22}
                />
                <h2 className="text-sm font-bold text-white">{viewerPlayer.name}</h2>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#38bdf8]">
                {countPlayerTerritories(game.territories, viewerPlayer.id)}/
                {SKELD_TERRITORIES.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-[#131f35] border border-[#25344f]">
                <p className="text-slate-400">Next Turn Troops</p>
                <p className="font-mono-tabular text-base font-bold text-[#4ade80]">
                  +{calculateTurnReinforcements(game.territories, viewerPlayer.id).total}
                </p>
              </div>
              <div className="p-2 rounded bg-[#131f35] border border-[#25344f]">
                <p className="text-slate-400">
                  {game.rules.conquestMode ? 'Conquest Score' : 'Active Turn'}
                </p>
                <p className="font-mono-tabular text-base font-bold text-[#fbbf24]">
                  {game.rules.conquestMode
                    ? `${viewerPlayer.conquestPoints} CP`
                    : `${activeCalc.total} Troops`}
                </p>
              </div>
            </div>
          </section>

          {/* Tabbed Sectors / Log */}
          <section className="rounded-md bg-[#0e172a] border border-[#25344f] p-4">
            <div className="flex gap-1 p-1 rounded bg-[#080f1d] border border-[#25344f] mb-3">
              <button
                type="button"
                onClick={() => setSideTab('sectors')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  sideTab === 'sectors'
                    ? 'bg-[#172e4c] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sectors &amp; Table
              </button>
              <button
                type="button"
                onClick={() => setSideTab('log')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  sideTab === 'log'
                    ? 'bg-[#172e4c] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Mission Log
              </button>
            </div>

            {sideTab === 'sectors' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {SKELD_SECTOR_LIST.map((sec) => {
                    const ownedInSector = sec.territoryIds.filter(
                      (tid) => game.territories[tid]?.ownerId === viewerPlayer.id
                    ).length;
                    const totalInSector = sec.territoryIds.length;
                    const fullyOwned = ownedInSector === totalInSector;
                    return (
                      <div
                        key={sec.id}
                        className={`flex items-center justify-between p-2 rounded border text-xs ${
                          fullyOwned
                            ? 'bg-[#122b23] border-[#22c55e]'
                            : 'bg-[#131f35] border-[#25344f]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: sec.colorHex }}
                          />
                          <span className="font-bold text-white truncate">
                            {sec.name}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-slate-300 shrink-0">
                          {ownedInSector}/{totalInSector} ·{' '}
                          <strong className="text-[#4ade80]">+{sec.bonus}</strong>
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="p-2.5 rounded bg-[#131f35] border border-[#25344f]">
                  <p className="text-[11px] font-bold text-[#facc15] mb-1 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    Risk Reinforcement Table
                  </p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] font-mono-tabular text-slate-300">
                    {RISK_REINFORCEMENT_TABLE.map((row) => (
                      <div key={row.label} className="flex justify-between">
                        <span>{row.label}</span>
                        <span className="font-bold text-white">+{row.troops}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {sideTab === 'log' && (
              <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
                {game.log.map((entry, idx) => (
                  <div
                    key={idx}
                    className="text-xs text-slate-300 p-2 rounded bg-[#131f35] border border-[#1e293b] leading-snug flex gap-1.5"
                  >
                    <ScrollText className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-0.5" />
                    <span>{entry}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </main>

      {/* MODALS */}
      {combatPair && canActOnTurn && (
        <SkeldCombatModal
          state={game}
          fromId={combatPair.fromId}
          toId={combatPair.toId}
          isVentAttack={combatPair.isVent}
          onAttackRoll={(diceCount) => {
            soundFX.diceRoll();
            onDispatchAction({
              type: 'SKELD_ATTACK_ROLL',
              fromId: combatPair.fromId,
              toId: combatPair.toId,
              diceCount,
            });
          }}
          onMoveTroops={(amount) => {
            soundFX.buildPiece();
            onDispatchAction({ type: 'SKELD_MOVE_CONQUERED', amount });
            setCombatPair(null);
            setSelectedFromId(null);
          }}
          onClose={() => setCombatPair(null)}
        />
      )}

      {cardsOpen && (
        <SkeldCardsModal
          player={viewerPlayer}
          state={game}
          canTrade={
            canActOnTurn &&
            game.phase === 'REINFORCE' &&
            activePlayer.id === viewerPlayer.id
          }
          onTradeSet={(cardIds) => {
            soundFX.decreeFanfare();
            onDispatchAction({ type: 'SKELD_TRADE_CARDS', cardIds });
          }}
          onClose={() => setCardsOpen(false)}
        />
      )}

      <SkeldRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      <SkeldVictoryModal
        state={game}
        onReplay={() => {
          if (isLiveMatch) {
            onLeaveLiveRoom();
          } else {
            onReplayLocalGame();
          }
        }}
        onExit={() => {
          if (isLiveMatch) {
            onLeaveLiveRoom();
          } else {
            onExitLocalGame();
          }
        }}
      />
    </div>
  );
};
