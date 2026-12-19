import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Dice5,
  LogOut,
  ScrollText,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import type { GameId, LiveRoomInfo } from '../types/network.ts';
import { AVATAR_TOKENS, BOARD_SPACES, GROUP_META } from './boardData.ts';
import { CyberAvatarGlyph, CyberBoard } from './CyberBoard.tsx';
import { CircuitDicePreviewThumb, CircuitNodeDieFace } from './CyberDice.tsx';
import {
  AuctionModal,
  BuyOrAuctionModal,
  CyberIncomingTradeModal,
  CyberRulesModal,
  CyberTradeModal,
  CyberVictoryModal,
  DebtResolutionModal,
  SectorDetailModal,
} from './CyberModals.tsx';
import {
  canUpgradeSector,
  getActiveCyberPlayer,
  getPlayerNetWorth,
} from './engine.ts';
import type { CyberPlayerInput } from './engine.ts';
import type { AvatarTokenId, CyberGameState } from './types.ts';
import type { CyberAction } from '../types/network.ts';
import { soundFX } from '../utils/sound.ts';

type LobbyTab = 'solo' | 'hotseat' | 'live';

interface CyberGameViewProps {
  game: CyberGameState | null;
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
    mode: 'vs_ai' | 'hotseat';
    playerConfigs: CyberPlayerInput[];
  }) => void;
  onReplayLocalGame: () => void;
  onExitLocalGame: () => void;
  onCreateLiveRoom: (params: { playerName: string; maxPlayers: number }) => void;
  onJoinLiveRoom: (params: { roomCode: string; playerName: string }) => void;
  onLeaveLiveRoom: () => void;
  onUpdateLiveRoomConfig: (params: { maxPlayers: number }) => void;
  onStartLiveRoomGame: () => void;
  onDispatchAction: (action: CyberAction) => void;
}

export const CyberGameView: React.FC<CyberGameViewProps> = ({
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
  const [seatNames, setSeatNames] = useState<string[]>(
    AVATAR_TOKENS.slice(0, 4).map((t) => t.defaultCorp)
  );
  const [seatAvatars, setSeatAvatars] = useState<AvatarTokenId[]>(
    AVATAR_TOKENS.slice(0, 4).map((t) => t.id)
  );
  const [seatHumans, setSeatHumans] = useState<boolean[]>([true, true, false, false]);
  const [liveAction, setLiveAction] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create'
  );
  const [liveName, setLiveName] = useState<string>(AVATAR_TOKENS[0].defaultCorp);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [copied, setCopied] = useState(false);

  const [selectedSpace, setSelectedSpace] = useState<number | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'sectors' | 'feed'>('sectors');

  const activePlayer = game ? getActiveCyberPlayer(game) : null;

  const viewerPlayer = useMemo(() => {
    if (!game) return null;
    if (isLiveMatch && myLiveSeatIndex !== null) {
      return game.players.find((p) => p.id === myLiveSeatIndex) ?? game.players[0];
    }
    if (game.mode === 'vs_ai') {
      return game.players[0];
    }
    const act = getActiveCyberPlayer(game);
    if (act.isHuman) return act;
    return game.players.find((p) => p.isHuman) ?? act;
  }, [game, isLiveMatch, myLiveSeatIndex]);

  const canActOnTurn = useMemo(() => {
    if (!game || !activePlayer) return false;
    if (game.phase === 'GAME_OVER' || game.pendingTrade) return false;
    if (isLiveMatch) {
      return myLiveSeatIndex !== null && activePlayer.id === myLiveSeatIndex;
    }
    return activePlayer.isHuman;
  }, [game, activePlayer, isLiveMatch, myLiveSeatIndex]);

  const auctionBidderId = useMemo(() => {
    if (!game || game.phase !== 'AUCTION' || !game.auction) return null;
    const bidder = game.players[game.auction.activeBidderIdx];
    if (!bidder || !bidder.isHuman) return null;
    if (isLiveMatch && bidder.id !== myLiveSeatIndex) return null;
    return bidder.id;
  }, [game, isLiveMatch, myLiveSeatIndex]);

  const showDebtModal = useMemo(() => {
    if (!game || game.phase !== 'DEBT_RESOLUTION' || !game.debt) return false;
    const debtor = game.players.find((p) => p.id === game.debt!.debtorId);
    if (!debtor || !debtor.isHuman) return false;
    if (isLiveMatch && debtor.id !== myLiveSeatIndex) return false;
    return true;
  }, [game, isLiveMatch, myLiveSeatIndex]);

  const showIncomingTrade = useMemo(() => {
    if (!game || !game.pendingTrade) return false;
    const target = game.players.find((p) => p.id === game.pendingTrade!.toPlayerId);
    if (!target || !target.isHuman) return false;
    if (isLiveMatch && target.id !== myLiveSeatIndex) return false;
    return true;
  }, [game, isLiveMatch, myLiveSeatIndex]);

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
      const playerConfigs: CyberPlayerInput[] = Array.from({ length: playerCount }).map(
        (_, idx) => ({
          name: seatNames[idx] || AVATAR_TOKENS[idx].defaultCorp,
          avatar: seatAvatars[idx] ?? AVATAR_TOKENS[idx].id,
          isHuman: idx === 0,
        })
      );
      onStartLocalGame({ mode: 'vs_ai', playerConfigs });
    };

    const startHotseat = () => {
      const playerConfigs: CyberPlayerInput[] = Array.from({ length: playerCount }).map(
        (_, idx) => ({
          name: seatNames[idx] || AVATAR_TOKENS[idx].defaultCorp,
          avatar: seatAvatars[idx] ?? AVATAR_TOKENS[idx].id,
          isHuman: seatHumans[idx],
        })
      );
      onStartLocalGame({ mode: 'hotseat', playerConfigs });
    };

    return (
      <div className="min-h-screen w-full bg-[#060c17] text-[#e6f1ff] flex flex-col">
        {/* Top Switcher Bar */}
        <header className="flex items-center justify-between gap-4 px-5 py-3 bg-[#091324] border-b border-[#183150]">
          <div className="flex items-center gap-3 min-w-0">
            <Cpu className="w-5 h-5 text-[#38bdf8] shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              Cyberpump: Metropolis 2099
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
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
                  onClick={() => onSwitchGame('skeld')}
                  className="px-3 py-1.5 rounded border border-[#7f1d1d] bg-[#2c1118] hover:border-[#ef4444] text-xs font-bold text-[#fecaca] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Risk: The Skeld
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('terra_nova')}
                  className="px-3 py-1.5 rounded border border-[#264b78] bg-[#0e1f38] hover:border-[#38bdf8] text-xs font-bold text-[#bde0ff] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Play Terra Nova (Catan)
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
            {/* Left Showcase: Exact Board Preview & Avatars */}
            <div className="lg:col-span-5 rounded-md border border-[#1a3454] bg-[#0b1526] p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold text-[#ec4899] mb-1">
                  Metropolis 2099 · Start with ₡1,500
                </p>
                <h1 className="text-2xl font-bold text-white mb-3">
                  Acquire Districts. Bankrupt Rivals.
                </h1>

                <div className="rounded border border-[#1e3d63] bg-[#060c17] p-1.5 mb-4">
                  <img
                    src="/assets/aistudio/image_84ef91d8_d2ae6609.jpg"
                    alt="Cyberpump: Metropolis 2099 Board"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-sm block"
                  />
                </div>

                <p className="text-sm text-[#a6c2e4] leading-snug mb-4">
                  Acquire digital sectors, install Data Nodes and AI Mainframes, trigger System Glitches, and outlast rival Mega-Corps.
                </p>

                <div className="pt-3 border-t border-[#183150] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#8ba7cb]">
                      8 Official Avatar Tokens &amp; Circuit-Node Dice
                    </p>
                    <CircuitDicePreviewThumb size={32} />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AVATAR_TOKENS.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center gap-2 p-1.5 rounded bg-[#070f1d] border border-[#162d49]"
                      >
                        <CyberAvatarGlyph avatar={t.id} color={t.colorHex} size={24} />
                        <span className="text-[11px] font-bold text-[#dcebff] truncate">
                          {t.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[#183150] flex items-center justify-between text-xs text-[#7f9bc0]">
                <span>28 Deeds · 32 Cards</span>
                <span>Live memory · No storage</span>
              </div>
            </div>

            {/* Right Setup Panel */}
            <div className="lg:col-span-7 rounded-md border border-[#1a3454] bg-[#0b1526] p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex gap-1.5 p-1 rounded bg-[#070f1d] border border-[#193250] mb-5">
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('solo')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      tab === 'solo'
                        ? 'bg-[#0284c7] text-white'
                        : 'text-[#8ba7cb] hover:text-white disabled:opacity-40'
                    }`}
                  >
                    <Cpu className="w-4 h-4" />
                    <span>Solo vs Bots</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(liveRoom)}
                    onClick={() => setTab('hotseat')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      tab === 'hotseat'
                        ? 'bg-[#0284c7] text-white'
                        : 'text-[#8ba7cb] hover:text-white disabled:opacity-40'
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
                        ? 'bg-[#0284c7] text-white'
                        : 'text-[#8ba7cb] hover:text-white'
                    }`}
                  >
                    <Wifi className="w-4 h-4" />
                    <span>Live Room</span>
                  </button>
                </div>

                {(tab === 'solo' || tab === 'hotseat') && (
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-sm font-bold text-white">
                          Competing Mega-Corps
                        </label>
                        <span className="text-xs text-[#8ba7cb]">2 to 4 Seats</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[2, 3, 4].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setPlayerCount(cnt)}
                            className={`py-2 px-3 rounded text-sm font-bold border cursor-pointer ${
                              playerCount === cnt
                                ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                : 'border-[#193250] bg-[#070f1d] text-[#9fb7d8]'
                            }`}
                          >
                            {cnt} Corps
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-white">
                        {tab === 'solo' ? 'Your Syndicate & AI Rivals' : 'Syndicate Roster'}
                      </label>
                      {Array.from({ length: playerCount }).map((_, idx) => {
                        const chosenAvatar = seatAvatars[idx] ?? AVATAR_TOKENS[idx].id;
                        const tokenMeta =
                          AVATAR_TOKENS.find((t) => t.id === chosenAvatar) ??
                          AVATAR_TOKENS[idx];
                        const isHuman = tab === 'solo' ? idx === 0 : seatHumans[idx];

                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 p-2 rounded bg-[#070f1d] border border-[#193250]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const curIdx = AVATAR_TOKENS.findIndex(
                                  (t) => t.id === chosenAvatar
                                );
                                const nextToken =
                                  AVATAR_TOKENS[(curIdx + 1) % AVATAR_TOKENS.length];
                                const copy = [...seatAvatars];
                                copy[idx] = nextToken.id;
                                setSeatAvatars(copy);
                              }}
                              title="Cycle holographic token"
                              className="cursor-pointer shrink-0"
                            >
                              <CyberAvatarGlyph
                                avatar={tokenMeta.id}
                                color={tokenMeta.colorHex}
                                size={28}
                              />
                            </button>

                            <input
                              type="text"
                              maxLength={20}
                              value={seatNames[idx]}
                              onChange={(e) => {
                                const next = [...seatNames];
                                next[idx] = e.target.value;
                                setSeatNames(next);
                              }}
                              className="flex-1 bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-[#38bdf8] py-0.5 min-w-0"
                              aria-label={`Syndicate ${idx + 1} name`}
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
                                className={`px-3 py-1 rounded text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                                  isHuman
                                    ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                    : 'border-[#253b59] bg-[#0b1526] text-[#8ba7cb]'
                                }`}
                              >
                                {isHuman ? 'Human' : 'AI Bot'}
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-[#8ba7cb] whitespace-nowrap shrink-0">
                                {idx === 0 ? 'You' : 'AI Bot'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      <p className="text-[11px] text-[#7f9bc0]">
                        Click any token icon to cycle holographic avatars.
                      </p>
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
                                  ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                  : 'border-[#193250] bg-[#070f1d] text-[#9fb7d8]'
                              }`}
                            >
                              Host New Room
                            </button>
                            <button
                              type="button"
                              onClick={() => setLiveAction('join')}
                              className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                                liveAction === 'join'
                                  ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                  : 'border-[#193250] bg-[#070f1d] text-[#9fb7d8]'
                              }`}
                            >
                              Join by Code
                            </button>
                          </div>
                          <span className="text-xs font-bold text-[#8ba7cb]">
                            {wsConnected ? 'Live Server Ready' : 'Connecting...'}
                          </span>
                        </div>

                        <div>
                          <label className="block text-sm font-bold text-white mb-1">
                            Your Mega-Corp Name
                          </label>
                          <input
                            type="text"
                            maxLength={20}
                            value={liveName}
                            onChange={(e) => setLiveName(e.target.value)}
                            placeholder="Vortex Dynamics"
                            className="w-full px-3 py-2 rounded bg-[#070f1d] border border-[#193250] text-sm font-bold text-white focus:outline-none focus:border-[#38bdf8]"
                          />
                        </div>

                        {liveAction === 'create' ? (
                          <div>
                            <label className="block text-sm font-bold text-white mb-1">
                              Total Seats (Open seats filled by AI Bots)
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                              {[2, 3, 4].map((cnt) => (
                                <button
                                  key={cnt}
                                  type="button"
                                  onClick={() => setPlayerCount(cnt)}
                                  className={`py-2 px-3 rounded text-sm font-bold border cursor-pointer ${
                                    playerCount === cnt
                                      ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                      : 'border-[#193250] bg-[#070f1d] text-[#9fb7d8]'
                                  }`}
                                >
                                  {cnt} Seats
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="block text-sm font-bold text-white mb-1">
                              6-Character Room Code
                            </label>
                            <input
                              type="text"
                              maxLength={6}
                              value={joinCode}
                              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                              placeholder="CYB209"
                              className="w-full px-3 py-2 rounded bg-[#070f1d] border border-[#193250] font-mono-tabular text-base font-bold tracking-widest uppercase text-white focus:outline-none focus:border-[#38bdf8]"
                            />
                          </div>
                        )}

                        {liveError && (
                          <p className="text-xs font-bold text-[#f87171]">{liveError}</p>
                        )}
                      </>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded bg-[#070f1d] border border-[#193250]">
                          <div>
                            <p className="text-xs text-[#8ba7cb]">Live Room Code</p>
                            <p className="text-2xl font-mono-tabular font-bold tracking-widest text-[#38bdf8]">
                              {liveRoom.code}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={copyLink}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#38bdf8] bg-[#0e2646] text-xs font-bold text-white cursor-pointer"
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
                          <p className="text-xs font-bold text-[#8ba7cb]">
                            Seated Mega-Corps ({liveRoom.maxPlayers} max)
                          </p>
                          {liveRoom.seats.map((seat) => {
                            const token = AVATAR_TOKENS[seat.seatIndex % AVATAR_TOKENS.length];
                            const isMe = seat.clientId === liveClientId;
                            return (
                              <div
                                key={seat.seatIndex}
                                className="flex items-center justify-between p-2 rounded bg-[#070f1d] border border-[#193250]"
                              >
                                <div className="flex items-center gap-2">
                                  <CyberAvatarGlyph
                                    avatar={token.id}
                                    color={token.colorHex}
                                    size={22}
                                  />
                                  <span className="text-sm font-bold text-white">
                                    {seat.name}
                                  </span>
                                  {isMe && (
                                    <span className="text-xs font-bold text-[#38bdf8]">
                                      (You)
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs font-semibold text-[#8ba7cb]">
                                  {seat.isBot
                                    ? 'AI Bot'
                                    : seat.connected
                                    ? 'Connected'
                                    : 'Disconnected'}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {liveRoom.hostClientId === liveClientId && (
                          <div className="flex items-center gap-2 pt-2 border-t border-[#183150]">
                            <span className="text-xs font-bold text-[#8ba7cb]">Seats:</span>
                            {[2, 3, 4].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => onUpdateLiveRoomConfig({ maxPlayers: c })}
                                className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                                  liveRoom.maxPlayers === c
                                    ? 'border-[#38bdf8] bg-[#0e2646] text-white'
                                    : 'border-[#193250] bg-[#070f1d] text-[#9fb7d8]'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-5 mt-5 border-t border-[#183150] flex items-center justify-end gap-3">
                {tab === 'solo' && (
                  <button
                    type="button"
                    onClick={startSolo}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-sm text-white cursor-pointer whitespace-nowrap"
                  >
                    Launch Solo Match
                  </button>
                )}

                {tab === 'hotseat' && (
                  <button
                    type="button"
                    onClick={startHotseat}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-sm text-white cursor-pointer whitespace-nowrap"
                  >
                    Start Pass &amp; Play
                  </button>
                )}

                {tab === 'live' && !liveRoom && (
                  <button
                    type="button"
                    disabled={
                      !wsConnected || (liveAction === 'join' && joinCode.trim().length < 4)
                    }
                    onClick={() => {
                      if (liveAction === 'create') {
                        onCreateLiveRoom({
                          playerName: liveName,
                          maxPlayers: playerCount,
                        });
                      } else {
                        onJoinLiveRoom({
                          roomCode: joinCode,
                          playerName: liveName,
                        });
                      }
                    }}
                    className="w-full sm:w-auto px-6 py-2.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 font-bold text-sm text-white cursor-pointer whitespace-nowrap"
                  >
                    {liveAction === 'create' ? 'Create Live Room' : 'Join Live Room'}
                  </button>
                )}

                {tab === 'live' && liveRoom && (
                  <>
                    <button
                      type="button"
                      onClick={onLeaveLiveRoom}
                      className="px-4 py-2 rounded border border-[#2a4a73] bg-[#070f1d] text-sm font-bold text-[#b7cde8] cursor-pointer whitespace-nowrap"
                    >
                      Leave Room
                    </button>
                    {liveRoom.hostClientId === liveClientId ? (
                      <button
                        type="button"
                        onClick={onStartLiveRoomGame}
                        className="px-6 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-sm text-white cursor-pointer whitespace-nowrap"
                      >
                        Start Match
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-[#8ba7cb]">
                        Waiting for host to start...
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </main>

        <CyberRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ACTIVE TABLETOP HUD
  const viewerSectors = Object.keys(game.sectors)
    .map(Number)
    .filter((idx) => game.sectors[idx]?.ownerId === viewerPlayer.id)
    .sort((a, b) => a - b);

  const getInstruction = (): string => {
    switch (game.phase) {
      case 'PRE_ROLL':
        if (activePlayer.inDetention) {
          return `${activePlayer.name} is locked in Cyber Detention (attempt ${activePlayer.detentionTurns + 1}/3).`;
        }
        return `${activePlayer.name}: Roll 2d6 to advance across Metropolis 2099.`;
      case 'BUY_OR_AUCTION':
        return `${activePlayer.name} landed on unowned ${BOARD_SPACES[activePlayer.position].name}.`;
      case 'AUCTION': {
        const bidder = game.auction
          ? game.players[game.auction.activeBidderIdx]
          : activePlayer;
        return `Bank Auction for ${BOARD_SPACES[game.auction?.spaceIndex ?? 0].name} · ${bidder.name}'s bid.`;
      }
      case 'DEBT_RESOLUTION':
        return `${game.players.find((p) => p.id === game.debt?.debtorId)?.name ?? activePlayer.name} must settle ₡${game.debt?.amount ?? 0} debt.`;
      case 'POST_ROLL':
        return game.pendingRollAgain && !activePlayer.inDetention
          ? `${activePlayer.name}: Manage sectors, trade, or roll again for Doubles.`
          : `${activePlayer.name}: Upgrade networks, trade, or end your turn.`;
      case 'GAME_OVER':
        return 'Metropolis 2099 monopoly achieved.';
      default:
        return '';
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#060c17] text-[#e6f1ff]">
      {/* Top Cyber Header */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-[#091324] border-b border-[#183150]">
        <div className="flex items-center gap-3 min-w-0">
          <Cpu className="w-4 h-4 text-[#38bdf8] shrink-0" />
          <h1 className="text-base sm:text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            Cyberpump 2099
          </h1>
          {liveRoom && (
            <span className="font-mono-tabular text-xs font-bold text-[#38bdf8] whitespace-nowrap shrink-0">
              Room {liveRoom.code}
            </span>
          )}
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs sm:text-sm text-[#9fb7d8] truncate">
          <span className="font-mono-tabular font-bold text-[#38bdf8]">
            Turn {game.turnNumber}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-bold text-white">{activePlayer.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{getInstruction()}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#9fb7d8] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1 text-[#9fb7d8] hover:text-white cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#24466f] bg-[#0e1d34] hover:border-[#38bdf8] text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* Main Board & Controls */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-3 sm:p-5 max-w-[1560px] w-full mx-auto items-start">
        <section className="xl:col-span-8 flex flex-col gap-3">
          {/* Action & Dice Strip */}
          <div className="rounded-md border border-[#1a3454] bg-[#0b1526] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#38bdf8]">
                Turn {game.turnNumber} · {activePlayer.name}
              </p>
              <p className="text-sm sm:text-base font-bold text-white leading-snug">
                {getInstruction()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {game.phase === 'PRE_ROLL' && canActOnTurn ? (
                <div className="flex items-center gap-1.5 mr-1">
                  <CircuitNodeDieFace
                    value={game.lastDice ? game.lastDice[0] : 5}
                    variant="cyan"
                    size={32}
                    windUp
                  />
                  <CircuitNodeDieFace
                    value={game.lastDice ? game.lastDice[1] : 6}
                    variant="magenta"
                    size={32}
                    windUp
                  />
                </div>
              ) : game.lastDice ? (
                <div className="flex items-center gap-1.5 mr-1">
                  <CircuitNodeDieFace
                    value={game.lastDice[0]}
                    variant="cyan"
                    size={32}
                    lockedFlash
                  />
                  <CircuitNodeDieFace
                    value={game.lastDice[1]}
                    variant="magenta"
                    size={32}
                    lockedFlash
                  />
                  <span className="font-mono-tabular text-base font-bold text-[#38bdf8] pl-1">
                    {game.lastDice[0] + game.lastDice[1]}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1 text-xs font-bold text-[#8ba7cb] mr-1">
                  <Dice5 className="w-4 h-4" />
                  <span>2d6</span>
                </div>
              )}

              {game.phase === 'PRE_ROLL' && canActOnTurn && (
                <>
                  {activePlayer.inDetention && activePlayer.credits >= 50 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.tradeCoin();
                        onDispatchAction({ type: 'CYBER_PAY_DETENTION' });
                      }}
                      className="px-3 py-2 rounded border border-[#ec4899] bg-[#361028] hover:bg-[#4e173a] text-xs font-bold text-[#fbcfe8] cursor-pointer whitespace-nowrap"
                    >
                      Pay ₡50 Override
                    </button>
                  )}
                  {activePlayer.inDetention && activePlayer.rootkitCards > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.decreeFanfare();
                        onDispatchAction({ type: 'CYBER_USE_ROOTKIT' });
                      }}
                      className="px-3 py-2 rounded border border-[#38bdf8] bg-[#0e2646] text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      Use Rootkit Bypass
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.diceRoll();
                      onDispatchAction({ type: 'CYBER_ROLL_DICE' });
                    }}
                    className="px-4 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-xs sm:text-sm text-white cursor-pointer whitespace-nowrap"
                  >
                    {activePlayer.inDetention ? 'Roll for Doubles' : 'Roll Dice'}
                  </button>
                </>
              )}

              {game.phase === 'POST_ROLL' && canActOnTurn && (
                <>
                  <button
                    type="button"
                    onClick={() => setTradeOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#2a4a73] bg-[#102038] hover:border-[#38bdf8] text-xs sm:text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Trade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDispatchAction({ type: 'CYBER_END_TURN' })}
                    className="px-4 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-xs sm:text-sm text-white cursor-pointer whitespace-nowrap"
                  >
                    {game.pendingRollAgain && !activePlayer.inDetention
                      ? 'Roll Again (Doubles)'
                      : 'End Turn'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Drawn System Glitch / Archive Access Readout */}
          {game.drawnCard && (
            <div
              className={`rounded-md border px-4 py-2.5 flex items-center gap-3 ${
                game.drawnCard.deck === 'glitch'
                  ? 'border-[#ec4899]/70 bg-[#250b21]'
                  : 'border-[#38bdf8]/70 bg-[#0b1f38]'
              }`}
            >
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  game.drawnCard.deck === 'glitch' ? 'text-[#ec4899]' : 'text-[#38bdf8]'
                }`}
              />
              <div className="text-xs sm:text-sm">
                <span className="font-bold text-white">
                  {game.drawnCard.deck === 'glitch' ? 'System Glitch' : 'Archive Access'} —{' '}
                  {game.drawnCard.title}:
                </span>{' '}
                <span className="text-[#cde1fa]">{game.drawnCard.description}</span>
              </div>
            </div>
          )}

          {/* Exact Attached 1024x1024 Metropolis Board */}
          <CyberBoard
            state={game}
            selectedSpaceIndex={selectedSpace}
            canRollOnBoard={game.phase === 'PRE_ROLL' && canActOnTurn}
            onRollFromBoard={() => {
              soundFX.diceRoll();
              onDispatchAction({ type: 'CYBER_ROLL_DICE' });
            }}
            onSelectSpace={(idx) => setSelectedSpace(idx)}
          />
        </section>

        {/* Side Syndicate Roster & Sector Manager */}
        <aside className="xl:col-span-4 space-y-3">
          {/* Mega-Corp Syndicate Roster */}
          <section className="rounded-md border border-[#1a3454] bg-[#0b1526] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Mega-Corp Syndicates</h2>
              <span className="text-xs text-[#8ba7cb]">Click board sector to manage</span>
            </div>

            <div className="space-y-2">
              {game.players.map((p) => {
                const isActive = p.id === activePlayer.id && !p.bankrupt;
                const ownedCount = Object.values(game.sectors).filter(
                  (s) => s.ownerId === p.id
                ).length;
                const netWorth = getPlayerNetWorth(p, game.sectors);

                return (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded border transition-colors ${
                      p.bankrupt
                        ? 'border-[#251822] bg-[#0a0c14] opacity-50'
                        : isActive
                        ? 'border-[#38bdf8] bg-[#0e2039]'
                        : 'border-[#193250] bg-[#070f1d]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CyberAvatarGlyph
                          avatar={p.avatar}
                          color={p.colorHex}
                          size={30}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#8ba7cb] truncate">
                            {p.bankrupt
                              ? 'Bankrupt'
                              : `${ownedCount} Sectors · Net ₡${netWorth}${
                                  p.inDetention ? ' · Detained' : ''
                                }${p.rootkitCards > 0 ? ` · ${p.rootkitCards} Rootkit` : ''}`}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-base font-bold text-[#38bdf8] shrink-0">
                        ₡{p.credits}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sectors & Event Feed Tabs */}
          <section className="rounded-md border border-[#1a3454] bg-[#0b1526] p-4">
            <div className="flex gap-1 p-1 rounded bg-[#070f1d] border border-[#193250] mb-3">
              <button
                type="button"
                onClick={() => setPanelTab('sectors')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  panelTab === 'sectors'
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#8ba7cb] hover:text-white'
                }`}
              >
                Your Sectors ({viewerSectors.length})
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('feed')}
                className={`flex-1 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  panelTab === 'feed'
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#8ba7cb] hover:text-white'
                }`}
              >
                Event Feed
              </button>
            </div>

            {panelTab === 'sectors' && (
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {viewerSectors.length === 0 ? (
                  <p className="text-xs text-[#8ba7cb] py-2">
                    No sectors acquired yet. Roll and purchase digital districts or win Central Bank auctions.
                  </p>
                ) : (
                  viewerSectors.map((idx) => {
                    const sp = BOARD_SPACES[idx];
                    const sec = game.sectors[idx];
                    const groupColor = sp.group ? GROUP_META[sp.group].colorHex : '#38bdf8';
                    const upgradable =
                      canActOnTurn &&
                      activePlayer.id === viewerPlayer.id &&
                      canUpgradeSector(game, viewerPlayer.id, idx);

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedSpace(idx)}
                        className="w-full flex items-center justify-between gap-2 p-2.5 rounded bg-[#070f1d] border border-[#193250] hover:border-[#38bdf8] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: groupColor }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {sp.name}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[#8ba7cb]">
                              {sec.mortgaged
                                ? 'Liquidated'
                                : sec.level === 5
                                ? 'AI Mainframe'
                                : sec.level > 0
                                ? `${sec.level} Data Node${sec.level > 1 ? 's' : ''}`
                                : `Base ₡${sp.rents?.[0] ?? 25}`}
                            </p>
                          </div>
                        </div>
                        {upgradable && (
                          <span className="text-[11px] font-bold text-[#38bdf8] shrink-0">
                            Upgrade
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {panelTab === 'feed' && (
              <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#8ba7cb] pb-1 border-b border-[#193250]">
                  <ScrollText className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Metropolis Feed</span>
                </div>
                {game.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-xs leading-snug pb-1.5 border-b border-[#193250]/60 last:border-b-0"
                  >
                    <span className="font-mono-tabular font-bold text-[#38bdf8] mr-1.5">
                      T{entry.turn}
                    </span>
                    <span className="text-[#cde1fa]">{entry.text}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </main>

      <SectorDetailModal
        spaceIndex={selectedSpace}
        state={game}
        viewerId={viewerPlayer.id}
        canManage={canActOnTurn && activePlayer.id === viewerPlayer.id}
        onClose={() => setSelectedSpace(null)}
        onUpgrade={(spaceIndex) => {
          soundFX.buildPiece();
          onDispatchAction({ type: 'CYBER_UPGRADE_SECTOR', spaceIndex });
        }}
        onDowngrade={(spaceIndex) => {
          soundFX.tradeCoin();
          onDispatchAction({ type: 'CYBER_DOWNGRADE_SECTOR', spaceIndex });
        }}
        onMortgage={(spaceIndex) => {
          soundFX.tradeCoin();
          onDispatchAction({ type: 'CYBER_MORTGAGE_SECTOR', spaceIndex });
        }}
        onUnmortgage={(spaceIndex) => {
          soundFX.buildPiece();
          onDispatchAction({ type: 'CYBER_UNMORTGAGE_SECTOR', spaceIndex });
        }}
      />

      {canActOnTurn && game.phase === 'BUY_OR_AUCTION' && (
        <BuyOrAuctionModal
          state={game}
          onBuy={() => {
            soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_BUY_SECTOR' });
          }}
          onAuction={() => {
            soundFX.decreeFanfare();
            onDispatchAction({ type: 'CYBER_START_AUCTION' });
          }}
        />
      )}

      {game.phase === 'AUCTION' && (
        <AuctionModal
          state={game}
          canBidPlayerId={auctionBidderId}
          onBid={(amount) => {
            soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_BID_AUCTION', amount });
          }}
          onPass={() => onDispatchAction({ type: 'CYBER_PASS_AUCTION' })}
        />
      )}

      {showDebtModal && (
        <DebtResolutionModal
          state={game}
          onDowngrade={(spaceIndex) => {
            soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_DOWNGRADE_SECTOR', spaceIndex });
          }}
          onMortgage={(spaceIndex) => {
            soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_MORTGAGE_SECTOR', spaceIndex });
          }}
          onSettle={() => {
            soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_SETTLE_DEBT' });
          }}
          onBankrupt={() => {
            soundFX.baronWarn();
            onDispatchAction({ type: 'CYBER_BANKRUPT' });
          }}
        />
      )}

      <CyberTradeModal
        open={tradeOpen && canActOnTurn && game.phase === 'POST_ROLL'}
        state={game}
        playerId={viewerPlayer.id}
        onClose={() => setTradeOpen(false)}
        onPropose={(offer) => {
          soundFX.tradeCoin();
          onDispatchAction({ type: 'CYBER_PROPOSE_TRADE', offer });
        }}
      />

      {showIncomingTrade && (
        <CyberIncomingTradeModal
          state={game}
          onRespond={(accept) => {
            if (accept) soundFX.tradeCoin();
            onDispatchAction({ type: 'CYBER_RESOLVE_TRADE', accept });
          }}
        />
      )}

      <CyberVictoryModal
        state={game}
        onPlayAgain={() => {
          if (isLiveMatch) {
            onLeaveLiveRoom();
          } else {
            onReplayLocalGame();
          }
        }}
        onReturnLobby={() => {
          if (isLiveMatch) {
            onLeaveLiveRoom();
          } else {
            onExitLocalGame();
          }
        }}
      />

      <CyberRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};
