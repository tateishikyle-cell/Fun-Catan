import React, { useMemo } from 'react';
import {
  SKELD_MAP_HEIGHT,
  SKELD_MAP_WIDTH,
  SKELD_SECTORS,
  SKELD_TERRITORIES,
  SKELD_TERRITORY_MAP,
} from './boardData.ts';
import type { SkeldGameState, SkeldPlayer } from './types.ts';

interface SkeldBoardProps {
  state: SkeldGameState;
  canInteract: boolean;
  selectedFromId: string | null;
  attackTargets: Array<{ toId: string; isVent: boolean }>;
  fortifyTargets: string[];
  onClickTerritory: (territoryId: string) => void;
}

export const CrewmateGlyph: React.FC<{
  colorHex: string;
  visorHex: string;
  size?: number;
}> = ({ colorHex, visorHex, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="-14 -16 28 32"
    className="shrink-0"
    aria-hidden="true"
  >
    {/* Backpack */}
    <rect x="-11" y="-4" width="5" height="12" rx="2.5" fill={colorHex} stroke="#0b1120" strokeWidth="1.8" />
    {/* Legs & Body */}
    <path
      d="M-6,-9 C-6,-14 6,-14 6,-9 L6,10 L2,10 L2,5 L-2,5 L-2,10 L-6,10 Z"
      fill={colorHex}
      stroke="#0b1120"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Visor */}
    <rect x="-2" y="-8" width="9" height="5.5" rx="2.7" fill={visorHex} stroke="#0b1120" strokeWidth="1.5" />
    <ellipse cx="3.8" cy="-6.2" rx="2" ry="0.9" fill="#ffffff" opacity="0.85" />
  </svg>
);

export const SkeldBoard: React.FC<SkeldBoardProps> = ({
  state,
  canInteract,
  selectedFromId,
  attackTargets,
  fortifyTargets,
  onClickTerritory,
}) => {
  const playerMap = useMemo(() => {
    const map: Record<number, SkeldPlayer> = {};
    state.players.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [state.players]);

  const attackTargetMap = useMemo(() => {
    const m: Record<string, { isVent: boolean }> = {};
    attackTargets.forEach((t) => {
      m[t.toId] = { isVent: t.isVent };
    });
    return m;
  }, [attackTargets]);

  const fortifySet = useMemo(() => new Set(fortifyTargets), [fortifyTargets]);
  const activePlayer = state.players[state.currentTurnIdx] ?? state.players[0];

  const selectedDef = selectedFromId ? SKELD_TERRITORY_MAP[selectedFromId] : null;
  const lastCombat = state.lastCombat;
  const combatFrom = lastCombat ? SKELD_TERRITORY_MAP[lastCombat.fromId] : null;
  const combatTo = lastCombat ? SKELD_TERRITORY_MAP[lastCombat.toId] : null;

  return (
    <div className="relative w-full flex items-center justify-center select-none">
      <div className="relative w-full max-w-[1120px] rounded-md p-1 sm:p-1.5 bg-[#0e1626] border-2 border-[#334155] shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
        <svg
          viewBox={`0 0 ${SKELD_MAP_WIDTH} ${SKELD_MAP_HEIGHT}`}
          className="w-full h-auto block rounded-sm border border-[#1e293b]"
          role="img"
          aria-label="Risk: The Skeld Spaceship Tactical Map"
        >
          <defs>
            <filter id="skeldShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#020617" floodOpacity="0.85" />
            </filter>
          </defs>

          {/* Exact User-Supplied Skeld Tactical Map */}
          <image
            href="/assets/aistudio/image_da5d5af7_d7b17b95.jpg"
            x="0"
            y="0"
            width={SKELD_MAP_WIDTH}
            height={SKELD_MAP_HEIGHT}
            preserveAspectRatio="none"
          />

          {/* [R] Hotkey OFF: Hide +1/+2/+3 Conquest Badges & Rules Overlay Box */}
          {!state.rules.conquestMode && (
            <>
              {SKELD_TERRITORIES.map((t) => (
                <circle
                  key={`mask_${t.id}`}
                  cx={t.badgeX}
                  cy={t.badgeY}
                  r="13.5"
                  fill="#232c3d"
                  stroke="#475569"
                  strokeWidth="1.2"
                  opacity="0.94"
                  pointerEvents="none"
                />
              ))}

              {/* Mask the bottom-left GAME RULES & HOTKEYS box for Classic Standard Risk */}
              <g pointerEvents="none">
                <rect
                  x="208"
                  y="704"
                  width="162"
                  height="124"
                  rx="6"
                  fill="#1a2232"
                  stroke="#475569"
                  strokeWidth="2"
                />
                <text
                  x="289"
                  y="742"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  CLASSIC RISK MODE
                </text>
                <text
                  x="289"
                  y="764"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontFamily="sans-serif"
                >
                  Conquest bonuses hidden.
                </text>
                <text
                  x="289"
                  y="780"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontFamily="sans-serif"
                >
                  Using Sectors + Table only.
                </text>
                <rect
                  x="234"
                  y="794"
                  width="110"
                  height="22"
                  rx="4"
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                />
                <text
                  x="289"
                  y="809"
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Press [R] to Toggle
                </text>
              </g>
            </>
          )}

          {/* Active Attack / Vent Targeting Lines from Selected Territory */}
          {selectedDef && state.phase === 'ATTACK' && attackTargets.map((tgt) => {
            const targetDef = SKELD_TERRITORY_MAP[tgt.toId];
            if (!targetDef) return null;
            return (
              <line
                key={`atk_line_${tgt.toId}`}
                x1={selectedDef.tokenX}
                y1={selectedDef.tokenY}
                x2={targetDef.tokenX}
                y2={targetDef.tokenY}
                stroke={tgt.isVent ? '#ef4444' : '#f59e0b'}
                strokeWidth={tgt.isVent ? '3' : '2.4'}
                strokeDasharray={tgt.isVent ? '8 5' : '4 4'}
                opacity="0.92"
                pointerEvents="none"
              />
            );
          })}

          {/* Active Fortify Targeting Lines */}
          {selectedDef && state.phase === 'FORTIFY' && fortifyTargets.map((tid) => {
            const targetDef = SKELD_TERRITORY_MAP[tid];
            if (!targetDef) return null;
            const viaVent =
              Boolean(selectedDef.ventLoopId) &&
              selectedDef.ventLoopId === targetDef.ventLoopId &&
              !selectedDef.neighbors.includes(tid);
            return (
              <line
                key={`fort_line_${tid}`}
                x1={selectedDef.tokenX}
                y1={selectedDef.tokenY}
                x2={targetDef.tokenX}
                y2={targetDef.tokenY}
                stroke={viaVent ? '#38bdf8' : '#22d3ee'}
                strokeWidth="2.2"
                strokeDasharray={viaVent ? '7 4' : '3 4'}
                opacity="0.72"
                pointerEvents="none"
              />
            );
          })}

          {/* Recent Combat Trajectory Indicator */}
          {combatFrom && combatTo && !selectedFromId && (
            <g pointerEvents="none">
              <line
                x1={combatFrom.tokenX}
                y1={combatFrom.tokenY}
                x2={combatTo.tokenX}
                y2={combatTo.tokenY}
                stroke={
                  lastCombat?.cameraWatchBlocked
                    ? '#38bdf8'
                    : lastCombat?.conquered
                    ? '#22c55e'
                    : '#f97316'
                }
                strokeWidth="2.6"
                strokeDasharray="6 4"
                opacity="0.75"
              />
              {lastCombat?.cameraWatchBlocked && (
                <g transform={`translate(${combatTo.tokenX}, ${combatTo.tokenY - 26})`}>
                  <rect
                    x="-46"
                    y="-12"
                    width="92"
                    height="20"
                    rx="4"
                    fill="#091529"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#38bdf8"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    CAMERA LOCKDOWN
                  </text>
                </g>
              )}
            </g>
          )}

          {/* All 38 Interactive Territories */}
          {SKELD_TERRITORIES.map((t) => {
            const tState = state.territories[t.id];
            const owner =
              tState && tState.ownerId !== null ? playerMap[tState.ownerId] : null;
            const sector = SKELD_SECTORS[t.sector];

            const isSelected = selectedFromId === t.id;
            const atkInfo = attackTargetMap[t.id];
            const isFortifyTarget = fortifySet.has(t.id);

            let isClickable = false;
            if (canInteract && activePlayer) {
              if (state.phase === 'CLAIM_TERRITORIES') {
                isClickable = tState?.ownerId === null;
              } else if (state.phase === 'DEPLOY_INITIAL' || state.phase === 'REINFORCE') {
                isClickable = tState?.ownerId === activePlayer.id;
              } else if (state.phase === 'ATTACK') {
                if (atkInfo) {
                  isClickable = true;
                } else if (
                  tState?.ownerId === activePlayer.id &&
                  tState.troops >= 2
                ) {
                  isClickable = true;
                }
              } else if (state.phase === 'FORTIFY') {
                if (isFortifyTarget) {
                  isClickable = true;
                } else if (
                  tState?.ownerId === activePlayer.id &&
                  tState.troops >= 2
                ) {
                  isClickable = true;
                }
              }
            }

            return (
              <g
                key={t.id}
                onClick={() => {
                  if (isClickable || tState?.ownerId === activePlayer?.id) {
                    onClickTerritory(t.id);
                  }
                }}
                className={isClickable ? 'cursor-pointer' : 'cursor-default'}
              >
                <title>
                  {t.name} ({sector.name} +{sector.bonus})
                  {state.rules.conquestMode ? ` · Conquest +${t.conquestPoints}` : ''}
                  {owner ? ` · ${owner.name}: ${tState.troops} Crewmates` : ' · Unclaimed'}
                  {atkInfo?.isVent ? ' · Vent Attack Target!' : ''}
                </title>

                {/* Invisible Generous Click Hit Target */}
                <circle
                  cx={t.tokenX}
                  cy={t.tokenY + 8}
                  r={t.hitRadius}
                  fill="transparent"
                />

                {/* Unclaimed Territory Target Ring during Claiming Phase */}
                {state.phase === 'CLAIM_TERRITORIES' &&
                  tState?.ownerId === null &&
                  canInteract && (
                    <circle
                      cx={t.tokenX}
                      cy={t.tokenY}
                      r="16"
                      fill="rgba(250, 204, 21, 0.22)"
                      stroke="#facc15"
                      strokeWidth="2.2"
                      strokeDasharray="5 3"
                    />
                  )}

                {/* Valid Reinforcement Target Ring */}
                {(state.phase === 'DEPLOY_INITIAL' || state.phase === 'REINFORCE') &&
                  isClickable && (
                    <circle
                      cx={t.tokenX}
                      cy={t.tokenY}
                      r="18"
                      fill="none"
                      stroke="#4ade80"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      opacity="0.85"
                    />
                  )}

                {/* Selected Attacker / Fortify Origin Halo */}
                {isSelected && (
                  <circle
                    cx={t.tokenX}
                    cy={t.tokenY}
                    r="21"
                    fill="rgba(255, 255, 255, 0.16)"
                    stroke="#ffffff"
                    strokeWidth="2.8"
                  />
                )}

                {/* Attack Target Ring (Amber = Adjacent, Red = Vent Ambush) */}
                {atkInfo && (
                  <g>
                    <circle
                      cx={t.tokenX}
                      cy={t.tokenY}
                      r="21"
                      fill={
                        atkInfo.isVent
                          ? 'rgba(239, 68, 68, 0.28)'
                          : 'rgba(245, 158, 11, 0.28)'
                      }
                      stroke={atkInfo.isVent ? '#ef4444' : '#f59e0b'}
                      strokeWidth="2.8"
                    />
                    {atkInfo.isVent && (
                      <rect
                        x={t.tokenX - 16}
                        y={t.tokenY - 29}
                        width="32"
                        height="12"
                        rx="3"
                        fill="#7f1d1d"
                        stroke="#fca5a5"
                        strokeWidth="1"
                      />
                    )}
                    {atkInfo.isVent && (
                      <text
                        x={t.tokenX}
                        y={t.tokenY - 20.5}
                        textAnchor="middle"
                        fill="#fef2f2"
                        fontSize="7.8"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        VENT
                      </text>
                    )}
                  </g>
                )}

                {/* Fortify Destination Ring */}
                {isFortifyTarget && (
                  <circle
                    cx={t.tokenX}
                    cy={t.tokenY}
                    r="20"
                    fill="rgba(56, 189, 248, 0.22)"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeDasharray="5 3"
                  />
                )}

                {/* Crewmate Suit Pawn + Troop Count Pill */}
                {owner && (
                  <g
                    transform={`translate(${t.tokenX}, ${t.tokenY})`}
                    filter="url(#skeldShadow)"
                  >
                    {/* Base Pedestal Ring */}
                    <ellipse
                      cx="0"
                      cy="9"
                      rx="14"
                      ry="5"
                      fill="#090f1c"
                      stroke={owner.colorHex}
                      strokeWidth="1.8"
                    />
                    {/* Crewmate Suit */}
                    <g transform="translate(-5, -2) scale(0.82)">
                      <rect
                        x="-11"
                        y="-4"
                        width="5"
                        height="12"
                        rx="2.5"
                        fill={owner.colorHex}
                        stroke="#0b1120"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M-6,-9 C-6,-14 6,-14 6,-9 L6,10 L2,10 L2,5 L-2,5 L-2,10 L-6,10 Z"
                        fill={owner.colorHex}
                        stroke="#0b1120"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      <rect
                        x="-2"
                        y="-8"
                        width="9"
                        height="5.5"
                        rx="2.7"
                        fill={owner.visorHex}
                        stroke="#0b1120"
                        strokeWidth="1.5"
                      />
                    </g>
                    {/* Troop Count Badge */}
                    <circle
                      cx="10"
                      cy="2"
                      r="10.5"
                      fill="#0b1324"
                      stroke={owner.colorHex}
                      strokeWidth="2.2"
                    />
                    <text
                      x="10"
                      y="5.8"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11.5"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tState.troops}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
