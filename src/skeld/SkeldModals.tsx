import React, { useMemo, useState } from 'react';
import { Crosshair, Flame, Layers, ShieldAlert, Skull, Trophy, X } from 'lucide-react';
import {
  CARD_SET_BONUSES,
  RISK_REINFORCEMENT_TABLE,
  SKELD_SECTOR_LIST,
  SKELD_TERRITORY_MAP,
  SKELD_VENT_LOOPS,
  getNextCardSetBonus,
} from './boardData.ts';
import { findValidCardSet, isValidCardSet } from './engine.ts';
import { CrewmateGlyph } from './SkeldBoard.tsx';
import type { SkeldCard, SkeldGameState, SkeldPlayer } from './types.ts';

const DiePipBadge: React.FC<{
  value: number;
  variant: 'attacker' | 'defender';
  boosted?: boolean;
}> = ({ value, variant, boosted }) => (
  <div
    className={`w-10 h-10 rounded flex flex-col items-center justify-center font-mono-tabular font-extrabold text-lg border-2 shadow-sm ${
      variant === 'attacker'
        ? 'bg-[#2c1118] border-[#ef4444] text-[#fecaca]'
        : 'bg-[#0e223a] border-[#38bdf8] text-[#e0f2fe]'
    }`}
  >
    <span>{value}</span>
    {boosted && (
      <span className="text-[8px] leading-none text-[#fbbf24]">+1 AMBUSH</span>
    )}
  </div>
);

export const SkeldCombatModal: React.FC<{
  state: SkeldGameState;
  fromId: string;
  toId: string;
  isVentAttack: boolean;
  onAttackRoll: (diceCount: number) => void;
  onMoveTroops: (amount: number) => void;
  onClose: () => void;
}> = ({
  state,
  fromId,
  toId,
  isVentAttack,
  onAttackRoll,
  onMoveTroops,
  onClose,
}) => {
  const fromDef = SKELD_TERRITORY_MAP[fromId];
  const toDef = SKELD_TERRITORY_MAP[toId];
  const fromState = state.territories[fromId];
  const toState = state.territories[toId];

  const isMovePhase =
    state.phase === 'MOVE_CONQUERED' && state.pendingCapture !== null;

  const [moveAmount, setMoveAmount] = useState<number>(
    state.pendingCapture?.maxMove ?? 1
  );

  React.useEffect(() => {
    if (state.pendingCapture) {
      setMoveAmount(state.pendingCapture.maxMove);
    }
  }, [state.pendingCapture]);

  if (!fromDef || !toDef || !fromState || !toState) return null;

  const attacker = state.players.find((p) => p.id === fromState.ownerId);
  const defender = state.players.find((p) => p.id === toState.ownerId);

  const maxAttackDice = Math.min(3, Math.max(0, fromState.troops - 1));
  const [selectedDice, setSelectedDice] = useState<number>(Math.max(1, maxAttackDice));

  React.useEffect(() => {
    setSelectedDice((prev) => Math.min(Math.max(1, maxAttackDice), Math.max(1, prev)));
  }, [maxAttackDice]);

  const lastCombatMatches =
    state.lastCombat &&
    state.lastCombat.fromId === fromId &&
    state.lastCombat.toId === toId;

  const pairKey = `${fromId}->${toId}`;
  const ambushAvailable =
    isVentAttack &&
    state.rules.ambushAdvantage &&
    !state.ventAttackedPairsThisTurn.includes(pairKey);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-md bg-[#0f172a] border-2 border-[#334155] text-[#f1f5f9] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#1e293b] border-b border-[#334155]">
          <div className="flex items-center gap-2">
            {isVentAttack ? (
              <Flame className="w-4 h-4 text-[#ef4444]" />
            ) : (
              <Crosshair className="w-4 h-4 text-[#f59e0b]" />
            )}
            <h2 className="text-base font-bold text-white">
              {isMovePhase
                ? `Sector Captured: ${toDef.name}`
                : isVentAttack
                ? 'Vent Ambush Assault'
                : 'Tactical Sector Assault'}
            </h2>
          </div>
          {!isMovePhase && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close combat modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {/* Attacker vs Defender Card */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded bg-[#162136] border border-[#334155]">
              <p className="text-[11px] font-bold text-slate-400 mb-1">
                ATTACKING FROM
              </p>
              <p className="text-sm font-bold text-white truncate">{fromDef.name}</p>
              <div className="flex items-center gap-2 mt-2">
                {attacker && (
                  <CrewmateGlyph
                    colorHex={attacker.colorHex}
                    visorHex={attacker.visorHex}
                    size={22}
                  />
                )}
                <span className="font-mono-tabular text-xl font-extrabold text-white">
                  {fromState.troops}
                </span>
                <span className="text-xs text-slate-400">Crewmates</span>
              </div>
            </div>

            <div className="p-3 rounded bg-[#162136] border border-[#334155]">
              <p className="text-[11px] font-bold text-slate-400 mb-1">
                {isMovePhase ? 'CAPTURED SECTOR' : 'DEFENDING TARGET'}
              </p>
              <p className="text-sm font-bold text-white truncate">{toDef.name}</p>
              <div className="flex items-center gap-2 mt-2">
                {defender && (
                  <CrewmateGlyph
                    colorHex={defender.colorHex}
                    visorHex={defender.visorHex}
                    size={22}
                  />
                )}
                <span className="font-mono-tabular text-xl font-extrabold text-white">
                  {toState.troops}
                </span>
                <span className="text-xs text-slate-400">
                  {state.rules.conquestMode ? `(+${toDef.conquestPoints} Conquest)` : 'Crewmates'}
                </span>
              </div>
            </div>
          </div>

          {ambushAvailable && !isMovePhase && (
            <div className="px-3 py-2 rounded bg-[#3b1219] border border-[#b91c1c] text-xs text-[#fecaca] font-semibold">
              Vent Ambush Advantage: +1 added to your highest attack die on the opening roll (max 6).
            </div>
          )}

          {/* Last Combat Roll Summary */}
          {lastCombatMatches && state.lastCombat && (
            <div className="p-3 rounded bg-[#0b1220] border border-[#1e293b] space-y-2">
              {state.lastCombat.cameraWatchBlocked ? (
                <div className="flex items-center gap-2 text-xs font-bold text-[#38bdf8]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Camera Watch Lockdown! Security cancelled your vent assault into {toDef.name}.
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 mb-1">
                        ATTACKER DICE
                      </p>
                      <div className="flex items-center gap-1.5">
                        {state.lastCombat.attackerDice.map((d, idx) => (
                          <DiePipBadge
                            key={idx}
                            value={d}
                            variant="attacker"
                            boosted={
                              idx === 0 &&
                              state.lastCombat!.ambushApplied &&
                              d > (state.lastCombat!.attackerRawDice[0] ?? d)
                            }
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 mb-1 text-right">
                        DEFENDER DICE
                      </p>
                      <div className="flex items-center gap-1.5 justify-end">
                        {state.lastCombat.defenderDice.map((d, idx) => (
                          <DiePipBadge key={idx} value={d} variant="defender" />
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-300">
                    Losses: Attacker -{state.lastCombat.attackerLosses} · Defender -
                    {state.lastCombat.defenderLosses}
                    {state.lastCombat.conquered && (
                      <span className="text-[#4ade80] font-bold">
                        {' '}
                        · Victory!
                        {state.lastCombat.conquestBonusAwarded > 0
                          ? ` +${state.lastCombat.conquestBonusAwarded} Conquest bonus troops deployed.`
                          : ''}
                      </span>
                    )}
                  </p>
                </>
              )}
            </div>
          )}

          {/* Controls */}
          {isMovePhase && state.pendingCapture ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>Advance additional Crewmates into {toDef.name}:</span>
                <span className="font-mono-tabular text-sm text-[#38bdf8]">
                  {moveAmount} / {state.pendingCapture.maxMove}
                </span>
              </div>
              <input
                type="range"
                min={state.pendingCapture.minMove}
                max={state.pendingCapture.maxMove}
                value={moveAmount}
                onChange={(e) => setMoveAmount(Number(e.target.value))}
                className="w-full accent-[#38bdf8]"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMoveAmount(state.pendingCapture!.minMove)}
                    className="px-2.5 py-1.5 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold hover:border-[#38bdf8] cursor-pointer"
                  >
                    Min ({state.pendingCapture.minMove})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setMoveAmount(
                        Math.ceil(
                          (state.pendingCapture!.minMove + state.pendingCapture!.maxMove) /
                            2
                        )
                      )
                    }
                    className="px-2.5 py-1.5 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold hover:border-[#38bdf8] cursor-pointer"
                  >
                    Half
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoveAmount(state.pendingCapture!.maxMove)}
                    className="px-2.5 py-1.5 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold hover:border-[#38bdf8] cursor-pointer"
                  >
                    All ({state.pendingCapture.maxMove})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onMoveTroops(moveAmount)}
                  className="px-4 py-2 rounded bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Advance
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {maxAttackDice > 0 && !state.lastCombat?.cameraWatchBlocked ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-300">
                      Dice to Roll:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={n > maxAttackDice}
                          onClick={() => setSelectedDice(n)}
                          className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            selectedDice === n
                              ? 'bg-[#dc2626] border-[#f87171] text-white'
                              : 'bg-[#1e293b] border-[#475569] text-slate-300'
                          }`}
                        >
                          {n} {n === 1 ? 'Die' : 'Dice'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      Hold Fire
                    </button>
                    <button
                      type="button"
                      onClick={() => onAttackRoll(selectedDice)}
                      className="px-5 py-2 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      Roll {selectedDice} {selectedDice === 1 ? 'Die' : 'Dice'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    {state.lastCombat?.cameraWatchBlocked
                      ? 'Attack intercepted by Security Cameras.'
                      : 'Not enough Crewmates left in origin sector to attack.'}
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SkeldCardsModal: React.FC<{
  player: SkeldPlayer;
  state: SkeldGameState;
  canTrade: boolean;
  onTradeSet: (cardIds: string[]) => void;
  onClose: () => void;
}> = ({ player, state, canTrade, onTradeSet, onClose }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const validSetInHand = useMemo(() => findValidCardSet(player.cards), [player.cards]);

  const selectedCards: SkeldCard[] = player.cards.filter((c) =>
    selectedIds.includes(c.id)
  );
  const canConfirmTrade = canTrade && isValidCardSet(selectedCards);
  const nextBonus = getNextCardSetBonus(state.cardSetTradeCount);

  const toggleCard = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-md bg-[#0f172a] border-2 border-[#334155] text-[#f1f5f9] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#1e293b] border-b border-[#334155]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#38bdf8]" />
            <h2 className="text-base font-bold text-white">
              Territory &amp; Sabotage Cards ({player.cards.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-[#162136] p-3 rounded border border-[#334155]">
            <span>
              Next Trade Bonus: <strong className="text-[#4ade80]">+{nextBonus} Crewmates</strong> (Scale:{' '}
              {CARD_SET_BONUSES.join(', ')})
            </span>
            {validSetInHand && canTrade && (
              <button
                type="button"
                onClick={() => setSelectedIds(validSetInHand.map((c) => c.id))}
                className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold cursor-pointer"
              >
                Auto-Select Valid Set
              </button>
            )}
          </div>

          {player.cards.length >= 5 && canTrade && (
            <p className="text-xs font-bold text-[#fbbf24]">
              You hold {player.cards.length} cards — you must trade in a set of 3 before deploying reinforcements.
            </p>
          )}

          {player.cards.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              No Territory Cards held yet. Conquer at least 1 sector on your turn to draw a card.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {player.cards.map((card) => {
                const isSelected = selectedIds.includes(card.id);
                const ownsRoom =
                  card.territoryId &&
                  state.territories[card.territoryId]?.ownerId === player.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => toggleCard(card.id)}
                    className={`p-3 rounded border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#172e4c] border-[#38bdf8] ring-1 ring-[#38bdf8]'
                        : 'bg-[#162136] border-[#334155] hover:border-slate-500'
                    }`}
                  >
                    <p className="text-[10px] font-mono-tabular font-bold uppercase text-[#38bdf8]">
                      {card.icon === 'sabotage' ? 'WILD · SABOTAGE' : card.icon}
                    </p>
                    <p className="text-xs font-bold text-white mt-1 truncate">
                      {card.territoryName}
                    </p>
                    {ownsRoom && (
                      <p className="text-[10px] font-bold text-[#4ade80] mt-1">
                        Owned (+2 Bonus)
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#334155]">
            <span className="text-xs text-slate-400">
              Trade 3 matching icons, 1 of each, or use Sabotage Wild cards.
            </span>
            <button
              type="button"
              disabled={!canConfirmTrade}
              onClick={() => {
                onTradeSet(selectedIds);
                setSelectedIds([]);
              }}
              className="px-4 py-2 rounded bg-[#16a34a] hover:bg-[#15803d] disabled:opacity-40 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              Trade Set (+{nextBonus})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SkeldRulesModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-md bg-[#0f172a] border-2 border-[#334155] text-[#f1f5f9] shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between px-5 py-3.5 bg-[#1e293b] border-b border-[#334155]">
          <h2 className="text-lg font-bold text-white">
            Risk: The Skeld — Official Rulebook
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-300 leading-relaxed">
          <div>
            <h3 className="text-sm font-bold text-[#38bdf8] mb-1">
              1. Objective &amp; Setup
            </h3>
            <p>
              Conquer all 38 sectors across The Skeld and eliminate every rival crew. Initial Crewmates: 35 (3 players), 30 (4 players), or 25 (5 players). Players claim rooms in turn order, then deploy remaining reserves.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded bg-[#162136] border border-[#334155]">
              <h4 className="text-xs font-bold text-[#facc15] mb-1.5">
                Risk Reinforcement Table
              </h4>
              <div className="space-y-1 text-xs font-mono-tabular">
                {RISK_REINFORCEMENT_TABLE.map((row) => (
                  <div key={row.label} className="flex justify-between">
                    <span>{row.label} Territories</span>
                    <span className="text-white font-bold">{row.troops} Troops</span>
                  </div>
                ))}
                <p className="pt-1 text-[#94a3b8]">
                  Card Sets: {CARD_SET_BONUSES.join(', ')}
                </p>
              </div>
            </div>

            <div className="p-3 rounded bg-[#162136] border border-[#334155]">
              <h4 className="text-xs font-bold text-[#facc15] mb-1.5">
                Sector Control Bonuses
              </h4>
              <div className="space-y-1 text-xs">
                {SKELD_SECTOR_LIST.map((sec) => (
                  <div key={sec.id} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: sec.colorHex }}
                      />
                      {sec.name}
                    </span>
                    <span className="font-mono-tabular font-bold text-white">
                      +{sec.bonus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#38bdf8] mb-1">
              2. Conquest Points &amp; [R] Hotkey Mode
            </h3>
            <p>
              Press <strong>[R]</strong> anytime to toggle Conquest Mode ON/OFF. When ON, capturing any room immediately awards its printed bonus troops (<strong>+3</strong> Reactor Core, Emergency Button, Navigation Bridge; <strong>+2</strong> major rooms; <strong>+1</strong> corridors &amp; thrusters) onto the captured room. Toggle OFF for Classic Standard Risk.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#ef4444] mb-1">
              3. Vent Network &amp; Camera Watch
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs">
              {SKELD_VENT_LOOPS.map((loop) => (
                <li key={loop.id}>
                  <strong>{loop.label}:</strong> Attack or fortify directly along red dashed vent paths between connected rooms.
                </li>
              ))}
              <li>
                <strong>Ambush Advantage:</strong> First roll of a Vent Attack gets +1 on the highest attack die (max 6).
              </li>
              <li>
                <strong>Emergency Lockdown (Camera Watch):</strong> Controlling both <em>Security Room</em> and <em>Security Cameras</em> lets you arm Camera Watch once per round to cancel an incoming enemy Vent Attack!
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SkeldVictoryModal: React.FC<{
  state: SkeldGameState;
  onReplay: () => void;
  onExit: () => void;
}> = ({ state, onReplay, onExit }) => {
  const winner = state.players.find((p) => p.id === state.winnerId);
  if (state.phase !== 'GAME_OVER' || !winner) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-md bg-[#0f172a] border-2 border-[#facc15] text-white p-6 space-y-4 shadow-2xl text-center">
        <div className="w-12 h-12 rounded-full bg-[#eab308]/20 border border-[#facc15] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6 text-[#facc15]" />
        </div>
        <div>
          <p className="text-xs font-bold text-[#facc15] tracking-wider">
            TOTAL CONQUEST ACHIEVED
          </p>
          <h2 className="text-2xl font-bold text-white mt-1">{winner.name}</h2>
          <p className="text-xs text-slate-300 mt-1">
            Secured all sectors of The Skeld in {state.roundNumber} rounds!
          </p>
        </div>

        <div className="space-y-1.5 text-left bg-[#162136] p-3 rounded border border-[#334155]">
          {state.players.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-bold">
                {p.eliminated ? (
                  <Skull className="w-3.5 h-3.5 text-slate-500" />
                ) : (
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: p.colorHex }}
                  />
                )}
                {p.name}
              </span>
              <span className="font-mono-tabular text-slate-300">
                {p.territoriesConqueredTotal} Captures · {p.conquestPoints} CP
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onExit}
            className="flex-1 py-2 rounded bg-[#1e293b] border border-[#475569] text-xs font-bold cursor-pointer"
          >
            Back to Lobby
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="flex-1 py-2 rounded bg-[#16a34a] hover:bg-[#15803d] text-xs font-bold text-white cursor-pointer"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};
