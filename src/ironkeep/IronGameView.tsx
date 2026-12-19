import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Castle,
  Check,
  Copy,
  Flame,
  Grid,
  Hammer,
  LogOut,
  Play,
  RotateCw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import type { GameId, IronAction, LiveRoomInfo } from '../types/network.ts';
import { soundFX } from '../utils/sound.ts';
import {
  IRON_BUILDINGS,
  IRON_ENEMY_STATS,
  RESOURCE_INFO,
  SANDBOX_SPAWN_PRESETS,
  getWaveComposition,
} from './boardData.ts';
import { IronBoard } from './IronBoard.tsx';
import { IronResultModal, IronRulesModal } from './IronModals.tsx';
import { IronBlockSprite, IronEnemySprite, IronResourceSprite } from './IronSprites.tsx';
import type {
  IronBuildingId,
  IronDirection,
  IronEnemyType,
  IronGameMode,
  IronKeepState,
  IronResourceType,
} from './types.ts';

type LobbyTab = 'campaign' | 'sandbox' | 'hotseat' | 'live';

interface IronGameViewProps {
  game: IronKeepState | null;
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
  onStartLocalGame: (mode: IronGameMode) => void;
  onReplayLocalGame: () => void;
  onExitLocalGame: () => void;
  onCreateLiveRoom: (params: { playerName: string; mode: IronGameMode }) => void;
  onJoinLiveRoom: (params: { roomCode: string; playerName: string }) => void;
  onLeaveLiveRoom: () => void;
  onStartLiveRoomGame: () => void;
  onDispatchAction: (action: IronAction) => void;
}

const STOCKPILE_ORDER: IronResourceType[] = [
  'copper',
  'lead',
  'coal',
  'graphite',
  'silicon',
  'titanium',
  'thorium',
  'surge',
  'pyratite',
];

const DIR_ORDER: IronDirection[] = ['N', 'E', 'S', 'W'];

export const IronGameView: React.FC<IronGameViewProps> = ({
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
  onStartLiveRoomGame,
  onDispatchAction,
}) => {
  const [tab, setTab] = useState<LobbyTab>(initialRoomCode ? 'live' : 'campaign');
  const [liveAction, setLiveAction] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create'
  );
  const [liveName, setLiveName] = useState<string>('Lord Warden');
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [copied, setCopied] = useState(false);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<
    IronBuildingId | 'dismantle' | 'spawn_unit' | null
  >('duo');
  const [selectedDir, setSelectedDir] = useState<IronDirection>('S');
  const [selectedSpawnUnit, setSelectedSpawnUnit] = useState<IronEnemyType>('dagger');
  const [showGrid, setShowGrid] = useState(false);
  const [paletteCategory, setPaletteCategory] = useState<
    'logistics' | 'power' | 'bastion' | 'turret' | 'sandbox'
  >('turret');
  const [rightTab, setRightTab] = useState<'build' | 'summon' | 'log'>('build');

  // [R] rotates conveyor/drill placement direction
  useEffect(() => {
    if (!game) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setSelectedDir((prev) => {
          const idx = DIR_ORDER.indexOf(prev);
          return DIR_ORDER[(idx + 1) % DIR_ORDER.length];
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game]);

  const roleInLive = useMemo(() => {
    if (!isLiveMatch || myLiveSeatIndex === null) return 'both';
    return myLiveSeatIndex === 0 ? 'defender' : 'warlord';
  }, [isLiveMatch, myLiveSeatIndex]);

  const canDefenderBuild = useMemo(() => {
    if (!game || game.phase === 'VICTORY' || game.phase === 'DEFEAT') return false;
    if (!isLiveMatch) return true;
    return roleInLive === 'defender';
  }, [game, isLiveMatch, roleInLive]);

  const canWarlordSummon = useMemo(() => {
    if (!game || game.phase === 'VICTORY' || game.phase === 'DEFEAT') return false;
    if (game.mode === 'sandbox') return true;
    if (game.mode === 'attack_hotseat') {
      if (!isLiveMatch) return true;
      return roleInLive === 'warlord';
    }
    return false;
  }, [game, isLiveMatch, roleInLive]);

  const nextWavePreview = useMemo(() => {
    if (!game) return [];
    if (game.mode === 'campaign') {
      return getWaveComposition(Math.min(game.maxWaves, game.wave + 1));
    }
    const counts = new Map<IronEnemyType, number>();
    game.queuedSpawns.forEach((s) => {
      counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([type, count]) => ({ type, count }));
  }, [game]);

  // LOBBY SCREEN
  if (!game) {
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

    return (
      <div className="min-h-screen w-full bg-[#130d08] text-[#f4e6c3] flex flex-col">
        {/* Top Switcher Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#1e140c] border-b border-[#4d351e]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Castle className="w-5 h-5 text-[#fbbf24] shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-wide text-[#fef3c7] whitespace-nowrap shrink-0">
              Ironkeep Siege: Mindustry Medieval Reskin
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!liveRoom && (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchGame('skeld')}
                  className="px-3 py-1.5 rounded border border-[#7f1d1d] bg-[#2c1118] hover:border-[#ef4444] text-xs font-bold text-[#fecaca] cursor-pointer whitespace-nowrap"
                >
                  Risk: The Skeld
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('cyberpump')}
                  className="px-3 py-1.5 rounded border border-[#2a4267] bg-[#13213b] hover:border-[#38bdf8] text-xs font-bold text-[#bae6fd] cursor-pointer whitespace-nowrap"
                >
                  Cyberpump 2099
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('terra_nova')}
                  className="px-3 py-1.5 rounded border border-[#5e4427] bg-[#2a1d10] hover:border-[#d7aa4e] text-xs font-bold text-[#f4e6c3] cursor-pointer whitespace-nowrap"
                >
                  Terra Nova (Catan)
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#fbbf24] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Rulebook</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Map & Arsenal Preview */}
            <div className="lg:col-span-5 bg-[#1d140c] border-2 border-[#5c4024] rounded-lg p-5 flex flex-col justify-between shadow-2xl">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                  15 Assault Waves · Golden Core 20 HP
                </p>
                <h1 className="text-2xl font-bold text-[#fef3c7] leading-tight">
                  Ironkeep Siege
                </h1>
                <div className="rounded overflow-hidden border border-[#5c4024] bg-[#0f0a05] aspect-[3/4] max-h-[300px] flex items-center justify-center">
                  <img
                    src="/assets/aistudio/image_fe7516f3_0c265711.jpg"
                    alt="Ironkeep Battlefield"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-[#d6be93] leading-relaxed">
                  Route Clockwork Drills along Wooden Conveyors &amp; Timber Routers, power Storm
                  Obelisks and Solar Cannons, and hold the Ironkeep drawbridge against Crimson
                  Daggers, Bomb Beetles, Ornithopters, and Siege Golems.
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-[#3e2a17] flex items-center justify-between text-xs text-[#b89f74]">
                <span>8 Reskinned Turrets · 4 Crimson Units</span>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  className="font-bold text-[#fbbf24] hover:underline cursor-pointer"
                >
                  Open Complete Archive
                </button>
              </div>
            </div>

            {/* Right Mode Config Panel */}
            <div className="lg:col-span-7 bg-[#1d140c] border-2 border-[#5c4024] rounded-lg p-5 sm:p-7 flex flex-col justify-between shadow-2xl space-y-5">
              <div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded bg-[#120b06] border border-[#3e2a17] mb-6">
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('campaign')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold rounded cursor-pointer ${
                      tab === 'campaign'
                        ? 'bg-[#b45309] text-white'
                        : 'text-[#d6be93] hover:bg-[#2a1d11]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>15-Wave Siege</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('sandbox')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold rounded cursor-pointer ${
                      tab === 'sandbox'
                        ? 'bg-[#b45309] text-white'
                        : 'text-[#d6be93] hover:bg-[#2a1d11]'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Sandbox Mode</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('hotseat')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold rounded cursor-pointer ${
                      tab === 'hotseat'
                        ? 'bg-[#b45309] text-white'
                        : 'text-[#d6be93] hover:bg-[#2a1d11]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>2P Attack</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('live')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold rounded cursor-pointer ${
                      tab === 'live'
                        ? 'bg-[#b45309] text-white'
                        : 'text-[#d6be93] hover:bg-[#2a1d11]'
                    }`}
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Live 2P Room</span>
                  </button>
                </div>

                {tab === 'campaign' && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#fef3c7]">
                      Solo Campaign Siege (15 Assault Waves)
                    </h2>
                    <p className="text-sm text-[#d6be93]">
                      Start with <strong>8 Copper, 8 Lead, 4 Graphite, 2 Silicon</strong>. Build
                      Clockwork Drills over ore patches, route conveyors, generate Steam &amp; Aether
                      Power, and survive boss Siege Golems on Waves 5, 10, and 15.
                    </p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded bg-[#140d07] border border-[#3e2a17]">
                        <p className="font-bold text-[#fbbf24] mb-1">4-Phase Round Flow</p>
                        <p className="text-[#d6be93]">
                          Mine &amp; Route → Power &amp; Smelt → Construct → Crimson Advance &amp;
                          Turret Volley
                        </p>
                      </div>
                      <div className="p-3 rounded bg-[#140d07] border border-[#3e2a17]">
                        <p className="font-bold text-[#fbbf24] mb-1">Moat Water Cooling</p>
                        <p className="text-[#d6be93]">
                          Drills beside the moat mine +3/turn. Solar Cannons require moat water.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'sandbox' && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#fef3c7]">
                      Sandbox Siege &amp; Unit Spawner Lab
                    </h2>
                    <p className="text-sm text-[#d6be93]">
                      Experiment freely with infinite resources, infinite power, indestructible Core
                      wards, Bottomless Vaults, Aether Conduits, portable Crimson Portals, and instant
                      squad preset spawners.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {SANDBOX_SPAWN_PRESETS.map((p) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded bg-[#271414] border border-[#6e2424] text-xs"
                        >
                          <p className="font-bold text-[#fecaca]">{p.label}</p>
                          <p className="text-[#fca5a5] text-[11px]">{p.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'hotseat' && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#fef3c7]">
                      2-Player Attack Mode (Pass &amp; Play)
                    </h2>
                    <p className="text-sm text-[#d6be93]">
                      Player 1 commands the <strong>Ironkeep Defender</strong> (automation, walls,
                      and 8 turret classes). Player 2 acts as the <strong>Crimson Warlord</strong>,
                      spending Warlord Summon Points each round to deploy custom attack waves.
                    </p>
                  </div>
                )}

                {tab === 'live' && (
                  <div className="space-y-4">
                    {!liveRoom ? (
                      <>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setLiveAction('create')}
                            className={`flex-1 py-2 text-xs font-bold rounded border cursor-pointer ${
                              liveAction === 'create'
                                ? 'bg-[#9a3412] border-[#fbbf24] text-white'
                                : 'bg-[#140d07] border-[#3e2a17] text-[#d6be93]'
                            }`}
                          >
                            Host Live 2P Siege
                          </button>
                          <button
                            type="button"
                            onClick={() => setLiveAction('join')}
                            className={`flex-1 py-2 text-xs font-bold rounded border cursor-pointer ${
                              liveAction === 'join'
                                ? 'bg-[#9a3412] border-[#fbbf24] text-white'
                                : 'bg-[#140d07] border-[#3e2a17] text-[#d6be93]'
                            }`}
                          >
                            Join Room Code
                          </button>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-[#d6be93] mb-1">
                              Commander Name
                            </label>
                            <input
                              type="text"
                              value={liveName}
                              maxLength={20}
                              onChange={(e) => setLiveName(e.target.value)}
                              className="w-full px-3 py-2 rounded bg-[#120b06] border border-[#4d351e] text-sm text-white"
                            />
                          </div>
                          {liveAction === 'join' && (
                            <div>
                              <label className="block text-xs font-bold text-[#d6be93] mb-1">
                                Room Code
                              </label>
                              <input
                                type="text"
                                value={joinCode}
                                maxLength={6}
                                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                                placeholder="ABCDEF"
                                className="w-full px-3 py-2 rounded bg-[#120b06] border border-[#4d351e] text-sm font-mono uppercase text-white"
                              />
                            </div>
                          )}
                          {liveError && (
                            <p className="text-xs font-bold text-[#f87171]">{liveError}</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3 p-4 rounded bg-[#140d07] border border-[#5c4024]">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-[#b89f74]">Room Code</p>
                            <p className="text-xl font-mono font-bold text-[#fbbf24]">
                              {liveRoom.code}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={copyLink}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#2a1d11] border border-[#6e5232] text-xs font-bold cursor-pointer"
                          >
                            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copied ? 'Copied!' : 'Copy Invite Link'}</span>
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {liveRoom.seats.map((s) => (
                            <div
                              key={s.seatIndex}
                              className="flex items-center justify-between px-3 py-2 rounded bg-[#1e140c] border border-[#3e2a17] text-xs"
                            >
                              <span className="font-bold">
                                {s.seatIndex === 0 ? 'Ironkeep Defender: ' : 'Crimson Warlord: '}
                                {s.name}
                              </span>
                              <span className={s.isBot ? 'text-[#94a3b8]' : 'text-[#4ade80]'}>
                                {s.isBot ? 'Open / Bot' : s.connected ? 'Ready' : 'Disconnected'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#3e2a17] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#b89f74]">
                  {wsConnected ? 'Live WebSocket Ready' : 'Connecting...'}
                </span>

                {tab === 'campaign' && (
                  <button
                    type="button"
                    onClick={() => onStartLocalGame('campaign')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-[#b45309] hover:bg-[#d97706] text-sm font-bold text-white cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Begin 15-Wave Siege</span>
                  </button>
                )}

                {tab === 'sandbox' && (
                  <button
                    type="button"
                    onClick={() => onStartLocalGame('sandbox')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-[#b45309] hover:bg-[#d97706] text-sm font-bold text-white cursor-pointer"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>Enter Sandbox Lab</span>
                  </button>
                )}

                {tab === 'hotseat' && (
                  <button
                    type="button"
                    onClick={() => onStartLocalGame('attack_hotseat')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-[#991b1b] hover:bg-[#b91c1c] text-sm font-bold text-white cursor-pointer"
                  >
                    <Flame className="w-4 h-4" />
                    <span>Start 2-Player Attack</span>
                  </button>
                )}

                {tab === 'live' && !liveRoom && (
                  <button
                    type="button"
                    disabled={!wsConnected || (liveAction === 'join' && joinCode.trim().length < 4)}
                    onClick={() => {
                      if (liveAction === 'create') {
                        onCreateLiveRoom({ playerName: liveName, mode: 'attack_hotseat' });
                      } else {
                        onJoinLiveRoom({ roomCode: joinCode, playerName: liveName });
                      }
                    }}
                    className="px-6 py-2.5 rounded bg-[#b45309] hover:bg-[#d97706] disabled:opacity-40 text-sm font-bold text-white cursor-pointer"
                  >
                    {liveAction === 'create' ? 'Create Live Room' : 'Join Live Room'}
                  </button>
                )}

                {tab === 'live' && liveRoom && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onLeaveLiveRoom}
                      className="px-4 py-2 rounded border border-[#6e5232] bg-[#2a1d11] text-xs font-bold cursor-pointer"
                    >
                      Leave
                    </button>
                    {liveRoom.hostClientId === liveClientId && (
                      <button
                        type="button"
                        onClick={onStartLiveRoomGame}
                        className="px-5 py-2 rounded bg-[#b45309] hover:bg-[#d97706] text-xs font-bold text-white cursor-pointer"
                      >
                        Launch Siege
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        <IronRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ACTIVE GAMEPLAY VIEW
  const handleTileClick = (col: number, row: number) => {
    if (!selectedTool) return;
    if (selectedTool === 'spawn_unit') {
      if (!canWarlordSummon) return;
      soundFX.baronWarn();
      onDispatchAction({
        type: 'IRON_QUEUE_SPAWN',
        units: [{ type: selectedSpawnUnit, count: 1, col, row }],
        spendWarlordPoints: game.mode === 'attack_hotseat',
      });
      return;
    }
    if (!canDefenderBuild) return;
    if (selectedTool === 'dismantle') {
      onDispatchAction({ type: 'IRON_REMOVE_BLOCK', col, row });
      return;
    }
    soundFX.buildPiece();
    onDispatchAction({
      type: 'IRON_PLACE_BLOCK',
      blockType: selectedTool,
      col,
      row,
      dir: selectedDir,
    });
  };

  const visibleBuildings = Object.values(IRON_BUILDINGS).filter((b) => {
    if (b.category !== paletteCategory) return false;
    if (b.category === 'sandbox' && game.mode !== 'sandbox') return false;
    return true;
  });

  const isSandbox = game.mode === 'sandbox';

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#120c07] text-[#f4e6c3]">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#1d140c] border-b border-[#4d351e]">
        <div className="flex items-center gap-3 min-w-0">
          <Castle className="w-5 h-5 text-[#fbbf24] shrink-0" />
          <h1 className="text-sm sm:text-base font-bold text-[#fef3c7] whitespace-nowrap">
            Ironkeep Siege
          </h1>
          <span className="px-2 py-0.5 rounded bg-[#2c1e12] border border-[#6e5232] text-[11px] font-bold text-[#fbbf24] whitespace-nowrap">
            {game.mode === 'sandbox'
              ? 'Sandbox'
              : game.mode === 'attack_hotseat'
              ? '2P Attack'
              : `Wave ${game.wave}/${game.maxWaves}`}
          </span>
          {liveRoom && (
            <span className="text-xs font-mono text-[#38bdf8] whitespace-nowrap">
              Room {liveRoom.code} ({roleInLive === 'defender' ? 'Defender' : 'Warlord'})
            </span>
          )}
        </div>

        {/* Core & Power Readout */}
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="px-2.5 py-1 rounded bg-[#271b11] border border-[#5c4024] text-[#fde68a] font-mono-tabular">
            Core: {game.sandbox.invincibleCore ? '∞' : `${game.coreHp}/${game.maxCoreHp}`} HP
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0c2338] border border-[#1d4ed8] text-[#7dd3fc] font-mono-tabular">
            <Zap className="w-3.5 h-3.5" />
            Power {game.powerUsed}/{game.sandbox.infinitePower ? '∞' : game.powerGenerated}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setSelectedDir((prev) => DIR_ORDER[(DIR_ORDER.indexOf(prev) + 1) % DIR_ORDER.length])
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#271b11] border border-[#6e5232] hover:border-[#fbbf24] text-xs font-bold cursor-pointer"
            title="Press R to rotate Conveyor direction"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>Dir: {selectedDir} [R]</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-bold cursor-pointer ${
              showGrid
                ? 'bg-[#b45309] border-[#fbbf24] text-white'
                : 'bg-[#271b11] border-[#6e5232] text-[#d6be93]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#fbbf24] hover:text-white cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-1 text-[#d6be93] hover:text-white cursor-pointer"
            aria-label="Toggle audio"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => (isLiveMatch ? onLeaveLiveRoom() : onExitLocalGame())}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2c1d11] border border-[#6e5232] hover:border-[#fbbf24] text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* STOCKPILE BAR */}
      <div className="bg-[#18100a] border-b border-[#3a2716] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {STOCKPILE_ORDER.map((res) => (
            <div
              key={res}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#23170d] border border-[#4d351e] text-xs"
              title={RESOURCE_INFO[res].label}
            >
              <IronResourceSprite type={res} size={18} />
              <span className="text-[#d6be93] hidden sm:inline">{RESOURCE_INFO[res].label}</span>
              <span className="font-mono-tabular font-bold text-[#fef3c7]">
                {game.sandbox.infiniteItems ? '∞' : game.stockpile[res]}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.diceRoll();
            onDispatchAction({ type: 'IRON_RUN_ROUND' });
          }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded bg-[#b45309] hover:bg-[#d97706] text-xs sm:text-sm font-bold text-white shadow cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>
            {isSandbox
              ? 'Trigger March & Volley'
              : game.mode === 'campaign'
              ? `Launch Wave ${Math.min(game.maxWaves, game.wave + 1)} & Volley`
              : 'Resolve Round & Volley'}
          </span>
        </button>
      </div>

      {/* WORKSPACE */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-3 sm:p-4 max-w-[1600px] w-full mx-auto items-start">
        {/* BATTLEFIELD */}
        <section className="xl:col-span-7 space-y-3">
          <IronBoard
            state={game}
            selectedTool={selectedTool}
            selectedDir={selectedDir}
            selectedSpawnUnit={selectedSpawnUnit}
            canInteract={canDefenderBuild || (selectedTool === 'spawn_unit' && canWarlordSummon)}
            showGridOverlay={showGrid}
            onClickTile={handleTileClick}
          />
        </section>

        {/* COMMAND PANEL */}
        <aside className="xl:col-span-5 space-y-3">
          {/* Panel Switcher */}
          <div className="flex items-center gap-1 p-1 rounded bg-[#1d140c] border border-[#4d351e]">
            <button
              type="button"
              onClick={() => setRightTab('build')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-bold cursor-pointer ${
                rightTab === 'build' ? 'bg-[#b45309] text-white' : 'text-[#d6be93]'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Keep Arsenal</span>
            </button>
            {(isSandbox || game.mode === 'attack_hotseat') && (
              <button
                type="button"
                onClick={() => setRightTab('summon')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-bold cursor-pointer ${
                  rightTab === 'summon' ? 'bg-[#991b1b] text-white' : 'text-[#fca5a5]'
                }`}
              >
                <Skull className="w-3.5 h-3.5" />
                <span>Crimson Circle</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRightTab('log')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-bold cursor-pointer ${
                rightTab === 'log' ? 'bg-[#b45309] text-white' : 'text-[#d6be93]'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>Chronicle</span>
            </button>
          </div>

          {rightTab === 'build' && (
            <div className="bg-[#1d140c] border border-[#4d351e] rounded-lg p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {(['turret', 'logistics', 'power', 'bastion', ...(isSandbox ? ['sandbox'] : [])] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setPaletteCategory(
                            cat as 'logistics' | 'power' | 'bastion' | 'turret' | 'sandbox'
                          )
                        }
                        className={`px-2.5 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                          paletteCategory === cat
                            ? 'bg-[#b45309] text-white'
                            : 'bg-[#271b11] text-[#d6be93] border border-[#4d351e]'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedTool((prev) => (prev === 'dismantle' ? 'duo' : 'dismantle'))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                    selectedTool === 'dismantle'
                      ? 'bg-[#dc2626] text-white'
                      : 'bg-[#2a1714] border border-[#7f1d1d] text-[#fecaca]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Dismantle</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[500px] overflow-y-auto pr-1">
                {visibleBuildings.map((b) => {
                  const selected = selectedTool === b.id;
                  const costEntries = Object.entries(b.cost) as Array<[IronResourceType, number]>;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!canDefenderBuild}
                      onClick={() => setSelectedTool(b.id)}
                      className={`flex items-start gap-2.5 p-2.5 rounded border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                        selected
                          ? 'bg-[#362413] border-[#fbbf24] ring-1 ring-[#fbbf24]'
                          : 'bg-[#140d07] border-[#3e2a17] hover:border-[#8c6438]'
                      }`}
                    >
                      <IronBlockSprite type={b.id} dir={selectedDir} size={38} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#fef3c7] truncate">
                            {b.name}
                          </span>
                          <span className="text-[10px] text-[#b89f74] shrink-0">
                            {b.mindustryName}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#d6be93] leading-snug mt-0.5">
                          {b.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-mono-tabular">
                          {game.sandbox.freeBuild ? (
                            <span className="text-[#4ade80] font-bold">FREE</span>
                          ) : costEntries.length === 0 ? (
                            <span className="text-[#38bdf8]">Relic</span>
                          ) : (
                            costEntries.map(([r, amt]) => (
                              <span
                                key={r}
                                className="inline-flex items-center gap-0.5 text-[#fde68a]"
                              >
                                <IronResourceSprite type={r} size={12} />
                                {amt}
                              </span>
                            ))
                          )}
                          {b.range && <span className="text-[#7dd3fc]">Rng {b.range}</span>}
                          {b.damage && <span className="text-[#fca5a5]">Dmg {b.damage}</span>}
                          {b.powerUse && <span className="text-[#38bdf8]">-{b.powerUse}⚡</span>}
                          {b.powerGen && <span className="text-[#4ade80]">+{b.powerGen}⚡</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {rightTab === 'summon' && (isSandbox || game.mode === 'attack_hotseat') && (
            <div className="bg-[#1d140c] border border-[#6e2424] rounded-lg p-3.5 space-y-3">
              {isSandbox && (
                <div className="space-y-2 pb-3 border-b border-[#3e2a17]">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                    Sandbox Cheats &amp; Relic Toggles
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(
                      [
                        ['freeBuild', 'Free Build'],
                        ['infiniteItems', 'Bottomless Vault'],
                        ['infinitePower', 'Aether Conduit'],
                        ['invincibleCore', 'Ward of Core (∞ HP)'],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => onDispatchAction({ type: 'IRON_TOGGLE_SANDBOX', setting: k })}
                        className={`px-2.5 py-1.5 rounded border font-bold text-left cursor-pointer ${
                          game.sandbox[k]
                            ? 'bg-[#166534] border-[#4ade80] text-white'
                            : 'bg-[#140d07] border-[#3e2a17] text-[#d6be93]'
                        }`}
                      >
                        {label}: {game.sandbox[k] ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {game.mode === 'attack_hotseat' && (
                <div className="flex items-center justify-between px-3 py-2 rounded bg-[#2b1414] border border-[#7f1d1d] text-xs">
                  <span className="font-bold text-[#fecaca]">Crimson Warlord Summon Points</span>
                  <span className="font-mono-tabular text-sm font-bold text-[#fbbf24]">
                    {game.attackerPoints} SP
                  </span>
                </div>
              )}

              {/* Squad Presets (Sandbox) */}
              {isSandbox && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#fca5a5]">Squad Presets</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SANDBOX_SPAWN_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onDispatchAction({
                            type: 'IRON_QUEUE_SPAWN',
                            units: p.units,
                            spendWarlordPoints: false,
                          })
                        }
                        className="p-2 rounded bg-[#291313] hover:bg-[#3f1a1a] border border-[#7f1d1d] text-left cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[#fecaca]">{p.label}</p>
                        <p className="text-[10px] text-[#fca5a5]">{p.subtitle}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Individual Crimson Units */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#fca5a5]">Deploy Individual Units</p>
                  <button
                    type="button"
                    disabled={!canWarlordSummon}
                    onClick={() =>
                      setSelectedTool((prev) => (prev === 'spawn_unit' ? 'duo' : 'spawn_unit'))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      selectedTool === 'spawn_unit'
                        ? 'bg-[#dc2626] text-white'
                        : 'bg-[#291313] border border-[#7f1d1d] text-[#fecaca]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {selectedTool === 'spawn_unit' ? 'Click Tile to Spawn!' : 'Place on Map'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(IRON_ENEMY_STATS) as IronEnemyType[]).map((et) => {
                    const st = IRON_ENEMY_STATS[et];
                    const disabled =
                      !canWarlordSummon ||
                      (game.mode === 'attack_hotseat' && game.attackerPoints < st.warlordCost);
                    return (
                      <div
                        key={et}
                        className={`p-2 rounded border flex items-center justify-between gap-2 ${
                          selectedTool === 'spawn_unit' && selectedSpawnUnit === et
                            ? 'bg-[#451414] border-[#f87171]'
                            : 'bg-[#1a0d0d] border-[#591c1c]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSpawnUnit(et);
                            setSelectedTool('spawn_unit');
                          }}
                          className="flex items-center gap-1.5 text-left min-w-0 cursor-pointer"
                        >
                          <IronEnemySprite type={et} size={26} />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-[#fecaca] truncate">
                              {st.name}
                            </p>
                            <p className="text-[10px] text-[#fca5a5]">
                              {st.hp} HP · {game.mode === 'attack_hotseat' ? `${st.warlordCost} SP` : st.mindustryName}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onDispatchAction({
                              type: 'IRON_QUEUE_SPAWN',
                              units: [{ type: et, count: 1 }],
                              spendWarlordPoints: game.mode === 'attack_hotseat',
                            })
                          }
                          className="px-2 py-1 rounded bg-[#991b1b] hover:bg-[#dc2626] disabled:opacity-35 text-[11px] font-bold text-white cursor-pointer shrink-0"
                        >
                          +1
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isSandbox && (
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#3e2a17]">
                  <button
                    type="button"
                    onClick={() => onDispatchAction({ type: 'IRON_BANISH_ENEMIES' })}
                    className="py-1.5 px-2 rounded bg-[#271b11] hover:bg-[#3a2819] border border-[#5c4024] text-[11px] font-bold text-[#fde68a] cursor-pointer"
                  >
                    Banish Enemies
                  </button>
                  <button
                    type="button"
                    onClick={() => onDispatchAction({ type: 'IRON_RESTORE_FORTIFICATIONS' })}
                    className="py-1.5 px-2 rounded bg-[#271b11] hover:bg-[#3a2819] border border-[#5c4024] text-[11px] font-bold text-[#7dd3fc] cursor-pointer"
                  >
                    Restore Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => onDispatchAction({ type: 'IRON_CLEAR_LAYOUT' })}
                    className="py-1.5 px-2 rounded bg-[#2b1414] hover:bg-[#451a1a] border border-[#7f1d1d] text-[11px] font-bold text-[#fca5a5] cursor-pointer"
                  >
                    Clear Layout
                  </button>
                </div>
              )}
            </div>
          )}

          {rightTab === 'log' && (
            <div className="bg-[#1d140c] border border-[#4d351e] rounded-lg p-3.5 max-h-[420px] overflow-y-auto space-y-1.5">
              {game.log.map((line, i) => (
                <p
                  key={i}
                  className={`text-xs ${i === 0 ? 'font-bold text-[#fef3c7]' : 'text-[#d6be93]'}`}
                >
                  • {line}
                </p>
              ))}
            </div>
          )}

          {/* WAVE & ACTIVE ENEMY STATUS CARD */}
          <div className="bg-[#1d140c] border border-[#4d351e] rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#fbbf24]">
                {game.mode === 'campaign'
                  ? `Incoming Wave ${Math.min(game.maxWaves, game.wave + 1)}`
                  : 'Queued at Summoning Circle'}
              </span>
              <span className="text-[#fca5a5] font-mono-tabular">
                Active Enemies: {game.enemies.length}
              </span>
            </div>
            {nextWavePreview.length === 0 ? (
              <p className="text-xs text-[#b89f74]">
                No units queued yet — add squads from the Crimson Circle tab or trigger combat.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {nextWavePreview.map((item) => (
                  <div
                    key={item.type}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#291313] border border-[#6e2424] text-xs"
                  >
                    <IronEnemySprite type={item.type} size={20} />
                    <span className="font-bold text-[#fecaca]">
                      {item.count}× {IRON_ENEMY_STATS[item.type].name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>

      <IronRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <IronResultModal
        state={game}
        onReplay={() => (isLiveMatch ? onLeaveLiveRoom() : onReplayLocalGame())}
        onExit={() => (isLiveMatch ? onLeaveLiveRoom() : onExitLocalGame())}
      />
    </div>
  );
};
