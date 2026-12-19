import React, { useState } from 'react';
import { BookOpen, Check, Copy, Crown, Users, Wifi } from 'lucide-react';
import { NOBLE_PRESETS } from '../constants/gameData.ts';
import type { PlayerConfigInput } from '../engine/gameEngine.ts';
import type { GameMode, HouseRules } from '../types/game.ts';
import type { GameId, LiveRoomInfo } from '../types/network.ts';

type MenuTab = 'solo' | 'hotseat' | 'live';

interface TitleLobbyProps {
  initialRoomCode: string;
  liveRoom: LiveRoomInfo | null;
  liveClientId: string;
  liveError: string | null;
  wsConnected: boolean;
  onStartLocalGame: (params: {
    mode: GameMode;
    playerConfigs: PlayerConfigInput[];
    houseRules: HouseRules;
  }) => void;
  onCreateLiveRoom: (params: {
    playerName: string;
    maxPlayers: number;
    houseRules: HouseRules;
  }) => void;
  onJoinLiveRoom: (params: { roomCode: string; playerName: string }) => void;
  onLeaveLiveRoom: () => void;
  onUpdateLiveRoomConfig: (params: {
    maxPlayers?: number;
    houseRules?: HouseRules;
  }) => void;
  onStartLiveRoomGame: () => void;
  onOpenRules: () => void;
  onSwitchGame?: (target: GameId) => void;
}

export const TitleLobby: React.FC<TitleLobbyProps> = ({
  initialRoomCode,
  liveRoom,
  liveClientId,
  liveError,
  wsConnected,
  onStartLocalGame,
  onCreateLiveRoom,
  onJoinLiveRoom,
  onLeaveLiveRoom,
  onUpdateLiveRoomConfig,
  onStartLiveRoomGame,
  onOpenRules,
  onSwitchGame,
}) => {
  const [tab, setTab] = useState<MenuTab>(initialRoomCode ? 'live' : 'solo');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [houseRules, setHouseRules] = useState<HouseRules>({
    fogOfTheRealm: false,
    grandCitadel: false,
  });

  const [seatNames, setSeatNames] = useState<string[]>(
    NOBLE_PRESETS.map((p) => p.defaultName)
  );
  const [seatHumans, setSeatHumans] = useState<boolean[]>([
    true,
    true,
    false,
    false,
  ]);

  const [liveModeAction, setLiveModeAction] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create'
  );
  const [livePlayerName, setLivePlayerName] = useState<string>(
    NOBLE_PRESETS[0].defaultName
  );
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleStartSolo = () => {
    const configs: PlayerConfigInput[] = Array.from({ length: playerCount }).map(
      (_, idx) => ({
        name: seatNames[idx] || NOBLE_PRESETS[idx].defaultName,
        isHuman: idx === 0,
      })
    );
    onStartLocalGame({ mode: 'vs_ai', playerConfigs: configs, houseRules });
  };

  const handleStartHotseat = () => {
    const configs: PlayerConfigInput[] = Array.from({ length: playerCount }).map(
      (_, idx) => ({
        name: seatNames[idx] || NOBLE_PRESETS[idx].defaultName,
        isHuman: seatHumans[idx],
      })
    );
    onStartLocalGame({ mode: 'hotseat', playerConfigs: configs, houseRules });
  };

  const copyShareUrl = () => {
    if (!liveRoom) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${liveRoom.code}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-8 overflow-y-auto bg-[#23170e]">
      <img
        src="/src/assets/images/realm_table_surface_1796816420292.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#1a1009]/65 via-[#23170e]/55 to-[#140c06]/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Parchment Folio: Map Preview & Noble Houses */}
        <div className="lg:col-span-5 parchment-sheet rounded-md p-5 sm:p-6 flex flex-col justify-between text-[#281b10]">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#8e2320] mb-1">
              Chronicle of Terra Nova · 10 Victory Points
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#24170c] leading-tight text-balance mb-3">
              Medieval Catan
            </h1>

            {/* Framed Miniature of the Exact Terra Nova Map */}
            <div className="rounded p-1 bg-[#3c2716] border border-[#24170c] shadow-md mb-4">
              <img
                src="/assets/aistudio/image_a3dcf4ff_6a61d9be.jpg"
                alt="Charter Map of Terra Nova"
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-sm block"
              />
            </div>

            <p className="text-base text-[#3b2918] leading-snug mb-4">
              Found coastal villages, link royal roads, barter at harbor docks, and claim noble titles across the uncharted sea.
            </p>

            {/* Noble Houses */}
            <div className="pt-3 border-t border-[#8c6d46]/60">
              <p className="text-xs font-semibold text-[#5c4328] mb-2">
                The Four Noble Houses
              </p>
              <div className="grid grid-cols-2 gap-2">
                {NOBLE_PRESETS.map((noble) => (
                  <div
                    key={noble.id}
                    className="flex items-center gap-2 p-1.5 rounded parchment-inset"
                  >
                    <img
                      src={noble.portraitUrl}
                      alt={noble.defaultName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-sm object-cover border border-[#3c2917] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#24170c] truncate">
                        {noble.defaultName}
                      </p>
                      <p className="text-[11px] text-[#5c4328] truncate">
                        {noble.houseTitle}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#8c6d46]/60 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#8e2320] hover:text-[#661714] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Read Complete Rules</span>
            </button>
            {!liveRoom && onSwitchGame ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchGame('ironkeep')}
                  className="px-3 py-1 rounded wax-button text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Ironkeep Siege
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('skeld')}
                  className="px-3 py-1 rounded wax-button text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Risk: The Skeld
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchGame('cyberpump')}
                  className="px-3 py-1 rounded brass-button text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cyberpump 2099
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#6b5033]">
                Live memory · No storage
              </span>
            )}
          </div>
        </div>

        {/* Right Parchment Charter: Game Mode & Setup */}
        <div className="lg:col-span-7 parchment-sheet rounded-md p-5 sm:p-7 flex flex-col justify-between text-[#281b10]">
          <div>
            {/* Mode Switcher */}
            <div className="flex items-center gap-1.5 p-1 rounded bg-[#dec99b] border border-[#6e5232] mb-5">
              <button
                type="button"
                onClick={() => setTab('solo')}
                disabled={Boolean(liveRoom)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'solo'
                    ? 'wax-button'
                    : 'text-[#3b2918] hover:bg-[#f2e4c4]/60 disabled:opacity-40'
                }`}
              >
                <Crown className="w-4 h-4" />
                <span>Solo vs Bots</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('hotseat')}
                disabled={Boolean(liveRoom)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'hotseat'
                    ? 'wax-button'
                    : 'text-[#3b2918] hover:bg-[#f2e4c4]/60 disabled:opacity-40'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Pass &amp; Play</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('live')}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'live'
                    ? 'wax-button'
                    : 'text-[#3b2918] hover:bg-[#f2e4c4]/60'
                }`}
              >
                <Wifi className="w-4 h-4" />
                <span>Live Room</span>
              </button>
            </div>

            {(tab === 'solo' || tab === 'hotseat') && (
              <div className="space-y-5">
                {/* Player Count */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-bold text-[#24170c]">
                      Number of Lords &amp; Ladies
                    </label>
                    <span className="text-xs font-semibold text-[#6b5033]">
                      2 to 4 Seats
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setPlayerCount(count)}
                        className={`py-2 px-3 rounded text-sm font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                          playerCount === count
                            ? 'brass-button'
                            : 'parchment-inset text-[#4b3621] hover:bg-[#fff9ea]'
                        }`}
                      >
                        {count} Players
                      </button>
                    ))}
                  </div>
                </div>

                {/* Seat Configuration */}
                <div>
                  <label className="block text-sm font-bold text-[#24170c] mb-1.5">
                    {tab === 'solo' ? 'Your Banner & Rival Bots' : 'Seat Roster'}
                  </label>
                  <div className="space-y-2">
                    {Array.from({ length: playerCount }).map((_, idx) => {
                      const preset = NOBLE_PRESETS[idx];
                      const isHuman = tab === 'solo' ? idx === 0 : seatHumans[idx];
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-3 p-2 rounded parchment-inset"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-[#281b10] shrink-0"
                            style={{ backgroundColor: preset.colorHex }}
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
                            className="flex-1 bg-transparent text-sm font-bold text-[#24170c] focus:outline-none border-b border-transparent focus:border-[#8e2320] py-0.5 min-w-0"
                            aria-label={`Seat ${idx + 1} name`}
                          />
                          {tab === 'hotseat' ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (idx === 0) return;
                                const next = [...seatHumans];
                                next[idx] = !next[idx];
                                setSeatHumans(next);
                              }}
                              disabled={idx === 0}
                              className={`px-3 py-1 rounded text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                                isHuman
                                  ? 'brass-button'
                                  : 'bg-[#dfd0aa] border-[#8c6d46] text-[#5c4328]'
                              } ${idx === 0 ? 'opacity-80 cursor-default' : ''}`}
                            >
                              {isHuman ? 'Human' : 'AI Bot'}
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-[#5c4328] whitespace-nowrap shrink-0">
                              {idx === 0 ? 'You' : 'AI Bot'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Optional House Rules */}
                <div className="pt-3 border-t border-[#8c6d46]/60">
                  <p className="text-sm font-bold text-[#24170c] mb-2">
                    Optional Medieval House Rules
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setHouseRules((prev) => ({
                          ...prev,
                          fogOfTheRealm: !prev.fogOfTheRealm,
                        }))
                      }
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        houseRules.fogOfTheRealm
                          ? 'bg-[#e7cf96] border-[#8e2320]'
                          : 'parchment-inset hover:bg-[#fff9ea]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-bold text-[#24170c]">
                          Fog of the Realm
                        </span>
                        <span className="text-xs font-bold text-[#8e2320]">
                          {houseRules.fogOfTheRealm ? 'Active' : 'Off'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4f3a24] leading-snug">
                        Number tokens start hidden (?) until a road or village touches them.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setHouseRules((prev) => ({
                          ...prev,
                          grandCitadel: !prev.grandCitadel,
                        }))
                      }
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        houseRules.grandCitadel
                          ? 'bg-[#e7cf96] border-[#8e2320]'
                          : 'parchment-inset hover:bg-[#fff9ea]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-bold text-[#24170c]">
                          Grand Citadel (3 VP)
                        </span>
                        <span className="text-xs font-bold text-[#8e2320]">
                          {houseRules.grandCitadel ? 'Active' : 'Off'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4f3a24] leading-snug">
                        Upgrade a Stronghold for 3 Iron, 2 Brick, 2 Grain; Baron immune.
                      </p>
                    </button>
                  </div>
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
                          onClick={() => setLiveModeAction('create')}
                          className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                            liveModeAction === 'create'
                              ? 'brass-button'
                              : 'parchment-inset text-[#4b3621]'
                          }`}
                        >
                          Host New Room
                        </button>
                        <button
                          type="button"
                          onClick={() => setLiveModeAction('join')}
                          className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                            liveModeAction === 'join'
                              ? 'brass-button'
                              : 'parchment-inset text-[#4b3621]'
                          }`}
                        >
                          Join by Code
                        </button>
                      </div>
                      <span className="text-xs font-semibold text-[#5c4328]">
                        {wsConnected ? 'Live Server Ready' : 'Connecting...'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-[#24170c] mb-1">
                        Your Noble Name
                      </label>
                      <input
                        type="text"
                        maxLength={18}
                        value={livePlayerName}
                        onChange={(e) => setLivePlayerName(e.target.value)}
                        placeholder="Lord Cedric"
                        className="w-full px-3 py-2 rounded parchment-inset text-sm font-bold text-[#24170c] focus:outline-none focus:border-[#8e2320]"
                      />
                    </div>

                    {liveModeAction === 'create' ? (
                      <>
                        <div>
                          <label className="block text-sm font-bold text-[#24170c] mb-1">
                            Total Seats (Open seats filled by AI Bots)
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {[2, 3, 4].map((count) => (
                              <button
                                key={count}
                                type="button"
                                onClick={() => setPlayerCount(count)}
                                className={`py-2 px-3 rounded text-sm font-bold border cursor-pointer ${
                                  playerCount === count
                                    ? 'brass-button'
                                    : 'parchment-inset text-[#4b3621]'
                                }`}
                              >
                                {count} Seats
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setHouseRules((prev) => ({
                                ...prev,
                                fogOfTheRealm: !prev.fogOfTheRealm,
                              }))
                            }
                            className={`text-left p-2.5 rounded border cursor-pointer ${
                              houseRules.fogOfTheRealm
                                ? 'bg-[#e7cf96] border-[#8e2320]'
                                : 'parchment-inset'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold">Fog of the Realm</span>
                              <span className="text-xs font-bold text-[#8e2320]">
                                {houseRules.fogOfTheRealm ? 'Active' : 'Off'}
                              </span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setHouseRules((prev) => ({
                                ...prev,
                                grandCitadel: !prev.grandCitadel,
                              }))
                            }
                            className={`text-left p-2.5 rounded border cursor-pointer ${
                              houseRules.grandCitadel
                                ? 'bg-[#e7cf96] border-[#8e2320]'
                                : 'parchment-inset'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold">Grand Citadel (3 VP)</span>
                              <span className="text-xs font-bold text-[#8e2320]">
                                {houseRules.grandCitadel ? 'Active' : 'Off'}
                              </span>
                            </div>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div>
                        <label className="block text-sm font-bold text-[#24170c] mb-1">
                          6-Character Room Code
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="TRN482"
                          className="w-full px-3 py-2 rounded parchment-inset text-base font-mono-tabular font-bold tracking-widest uppercase text-[#24170c] focus:outline-none focus:border-[#8e2320]"
                        />
                      </div>
                    )}

                    {liveError && (
                      <p className="text-xs font-bold text-[#9f1d1a]">{liveError}</p>
                    )}
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded parchment-inset">
                      <div>
                        <p className="text-xs font-semibold text-[#5c4328]">
                          Live Room Code
                        </p>
                        <p className="text-2xl font-mono-tabular font-bold tracking-widest text-[#8e2320]">
                          {liveRoom.code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={copyShareUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded brass-button text-xs font-bold cursor-pointer"
                      >
                        {copiedCode ? (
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
                      <p className="text-xs font-bold text-[#5c4328]">
                        Seated Lords &amp; Ladies ({liveRoom.maxPlayers} max)
                      </p>
                      {liveRoom.seats.map((seat) => {
                        const preset = NOBLE_PRESETS[seat.seatIndex];
                        const isMe = seat.clientId === liveClientId;
                        return (
                          <div
                            key={seat.seatIndex}
                            className="flex items-center justify-between p-2 rounded parchment-inset"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full border border-[#24170c]"
                                style={{ backgroundColor: preset.colorHex }}
                              />
                              <span className="text-sm font-bold text-[#24170c]">
                                {seat.name}
                              </span>
                              {isMe && (
                                <span className="text-xs font-bold text-[#8e2320]">
                                  (You)
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-semibold text-[#5c4328]">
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
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#8c6d46]/60">
                        <span className="text-xs font-bold text-[#5c4328]">Seats:</span>
                        {[2, 3, 4].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => onUpdateLiveRoomConfig({ maxPlayers: c })}
                            className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                              liveRoom.maxPlayers === c ? 'brass-button' : 'parchment-inset'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLiveRoomConfig({
                              houseRules: {
                                ...liveRoom.houseRules,
                                fogOfTheRealm: !liveRoom.houseRules.fogOfTheRealm,
                              },
                            })
                          }
                          className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                            liveRoom.houseRules.fogOfTheRealm
                              ? 'brass-button'
                              : 'parchment-inset'
                          }`}
                        >
                          Fog: {liveRoom.houseRules.fogOfTheRealm ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLiveRoomConfig({
                              houseRules: {
                                ...liveRoom.houseRules,
                                grandCitadel: !liveRoom.houseRules.grandCitadel,
                              },
                            })
                          }
                          className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                            liveRoom.houseRules.grandCitadel
                              ? 'brass-button'
                              : 'parchment-inset'
                          }`}
                        >
                          Citadel: {liveRoom.houseRules.grandCitadel ? 'On' : 'Off'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-[#8c6d46]/60 flex items-center justify-end gap-3">
            {tab === 'solo' && (
              <button
                type="button"
                onClick={handleStartSolo}
                className="w-full sm:w-auto px-6 py-2.5 rounded wax-button font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
              >
                Start Solo Campaign
              </button>
            )}

            {tab === 'hotseat' && (
              <button
                type="button"
                onClick={handleStartHotseat}
                className="w-full sm:w-auto px-6 py-2.5 rounded wax-button font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
              >
                Start Pass &amp; Play
              </button>
            )}

            {tab === 'live' && !liveRoom && (
              <button
                type="button"
                disabled={
                  !wsConnected ||
                  (liveModeAction === 'join' && joinCode.trim().length < 4)
                }
                onClick={() => {
                  if (liveModeAction === 'create') {
                    onCreateLiveRoom({
                      playerName: livePlayerName,
                      maxPlayers: playerCount,
                      houseRules,
                    });
                  } else {
                    onJoinLiveRoom({
                      roomCode: joinCode,
                      playerName: livePlayerName,
                    });
                  }
                }}
                className="w-full sm:w-auto px-6 py-2.5 rounded wax-button disabled:opacity-45 font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
              >
                {liveModeAction === 'create' ? 'Create Live Room' : 'Join Live Room'}
              </button>
            )}

            {tab === 'live' && liveRoom && (
              <>
                <button
                  type="button"
                  onClick={onLeaveLiveRoom}
                  className="px-4 py-2 rounded parchment-inset text-sm font-bold text-[#3b2918] cursor-pointer whitespace-nowrap"
                >
                  Leave Room
                </button>
                {liveRoom.hostClientId === liveClientId ? (
                  <button
                    type="button"
                    onClick={onStartLiveRoomGame}
                    className="px-6 py-2 rounded wax-button font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    Start Match
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#5c4328]">
                    Waiting for host to start...
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
