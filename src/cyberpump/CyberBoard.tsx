import React, { useEffect, useRef, useState } from 'react';
import {
  AVATAR_TOKENS,
  BOARD_SPACES,
  CYBER_BOARD_SIZE,
  GROUP_META,
  TOKEN_SHEET_H,
  TOKEN_SHEET_W,
} from './boardData.ts';
import { CircuitNodeDieFace, ObsidianCubeToken } from './CyberDice.tsx';
import type { AvatarTokenId, BoardSpaceDef, CyberGameState } from './types.ts';
import { soundFX } from '../utils/sound.ts';

interface CyberAvatarGlyphProps {
  avatar: AvatarTokenId | string;
  color?: string;
  size?: number;
}

export const CyberAvatarGlyph: React.FC<CyberAvatarGlyphProps> = ({
  avatar,
  color,
  size = 28,
}) => {
  const def = AVATAR_TOKENS.find((t) => t.id === avatar) ?? AVATAR_TOKENS[0];
  const { x, y, w, h } = def.spriteBox;
  const ringColor = color ?? def.colorHex;
  const clipId = `cyber_tok_clip_${def.id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 block"
      aria-label={def.label}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={w / 2} cy={h / 2} r={w / 2 - 8} />
        </clipPath>
      </defs>
      <circle cx={w / 2} cy={h / 2} r={w / 2 - 5} fill="#060c17" />
      <g clipPath={`url(#${clipId})`}>
        <image
          href="/assets/aistudio/image_a69293f_26687aa3.jpg"
          x={-x}
          y={-y}
          width={TOKEN_SHEET_W}
          height={TOKEN_SHEET_H}
          preserveAspectRatio="none"
        />
      </g>
      <circle
        cx={w / 2}
        cy={h / 2}
        r={w / 2 - 7}
        fill="none"
        stroke={ringColor}
        strokeWidth="12"
      />
    </svg>
  );
};

interface CyberBoardProps {
  state: CyberGameState;
  selectedSpaceIndex: number | null;
  canRollOnBoard?: boolean;
  onRollFromBoard?: () => void;
  onSelectSpace: (spaceIndex: number) => void;
}

function getSpaceCenter(space: BoardSpaceDef): { x: number; y: number } {
  let baseX = space.x + space.w / 2;
  let baseY = space.y + space.h / 2;
  if (space.side === 'bottom') baseY = space.y + space.h * 0.62;
  if (space.side === 'top') baseY = space.y + space.h * 0.38;
  if (space.side === 'left') baseX = space.x + space.w * 0.38;
  if (space.side === 'right') baseX = space.x + space.w * 0.62;
  return { x: baseX, y: baseY };
}

function getSpaceCenterForTokens(
  space: BoardSpaceDef,
  inDetention: boolean,
  slotOrder: number,
  totalInSlot: number
): { x: number; y: number } {
  if (space.index === 10) {
    if (inDetention) {
      const offsets = [
        [-17, -15],
        [17, -15],
        [-17, 17],
        [17, 17],
      ];
      const [ox, oy] = offsets[slotOrder % offsets.length];
      return { x: 96 + ox, y: 924 + oy };
    }
    const visitingPts = [
      { x: 42, y: 996 },
      { x: 78, y: 996 },
      { x: 114, y: 996 },
      { x: 24, y: 940 },
    ];
    return visitingPts[slotOrder % visitingPts.length];
  }

  const base = getSpaceCenter(space);
  if (totalInSlot <= 1) return base;

  const spread =
    space.side === 'corner'
      ? [
          [-26, -24],
          [26, -24],
          [-26, 24],
          [26, 24],
        ]
      : space.side === 'bottom' || space.side === 'top'
      ? [
          [-16, -16],
          [16, -16],
          [-16, 16],
          [16, 16],
        ]
      : [
          [-16, -15],
          [16, -15],
          [-16, 15],
          [16, 15],
        ];
  const [ox, oy] = spread[slotOrder % spread.length];
  return { x: base.x + ox, y: base.y + oy };
}

function getUpgradeBarMarkers(space: BoardSpaceDef, level: number) {
  if (level <= 0) return null;
  if (level === 5) {
    let cx = space.x + space.w / 2;
    let cy = space.y + space.h / 2;
    if (space.side === 'bottom') {
      cx = space.x + space.w / 2;
      cy = space.y + 13;
    } else if (space.side === 'top') {
      cx = space.x + space.w / 2;
      cy = space.y + space.h - 13;
    } else if (space.side === 'left') {
      cx = space.x + space.w - 13;
      cy = space.y + space.h / 2;
    } else if (space.side === 'right') {
      cx = space.x + 13;
      cy = space.y + space.h / 2;
    }
    return (
      <g className="pointer-events-none">
        <circle
          cx={cx}
          cy={cy}
          r={16}
          fill="none"
          stroke="#ec4899"
          strokeWidth="1.6"
          strokeDasharray="6 4"
          className="cyber-halo-spin"
        />
        <ObsidianCubeToken
          variant="magenta"
          x={cx}
          y={cy}
          size={24}
          ringColor="#ec4899"
          label="AI"
        />
      </g>
    );
  }

  const positions: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < level; i++) {
    const offset = (i - (level - 1) / 2) * 16;
    if (space.side === 'bottom') {
      positions.push({ x: space.x + space.w / 2 + offset, y: space.y + 12 });
    } else if (space.side === 'top') {
      positions.push({ x: space.x + space.w / 2 + offset, y: space.y + space.h - 12 });
    } else if (space.side === 'left') {
      positions.push({ x: space.x + space.w - 12, y: space.y + space.h / 2 + offset });
    } else if (space.side === 'right') {
      positions.push({ x: space.x + 12, y: space.y + space.h / 2 + offset });
    }
  }

  return (
    <g className="pointer-events-none">
      {positions.map((pos, idx) => (
        <ObsidianCubeToken
          key={idx}
          variant="cyan"
          x={pos.x}
          y={pos.y}
          size={15.5}
          ringColor="#38bdf8"
        />
      ))}
    </g>
  );
}

interface TrailStamp {
  id: string;
  x: number;
  y: number;
  color: string;
  kind: 'tracks' | 'plasma' | 'shockwave' | 'spark' | 'quantum';
}

interface DiceFXState {
  id: number;
  d1: number;
  d2: number;
  isDoubles: boolean;
  isOverload: boolean;
}

interface UpgradeFXState {
  id: number;
  spaceIndex: number;
  level: number;
}

interface RentFXState {
  id: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  amount: number;
}

export const CyberBoard: React.FC<CyberBoardProps> = ({
  state,
  selectedSpaceIndex,
  canRollOnBoard = false,
  onRollFromBoard,
  onSelectSpace,
}) => {
  const activePlayer = state.players[state.currentTurnIdx] ?? state.players[0];
  const prevStateRef = useRef<CyberGameState | null>(null);

  const [displayPos, setDisplayPos] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    state.players.forEach((p) => {
      init[p.id] = p.position;
    });
    return init;
  });

  const [movingPlayers, setMovingPlayers] = useState<Record<number, number>>({});
  const [trails, setTrails] = useState<TrailStamp[]>([]);
  const [diceFX, setDiceFX] = useState<DiceFXState | null>(null);
  const [glitchTear, setGlitchTear] = useState(false);
  const [archiveVaultFX, setArchiveVaultFX] = useState<string | null>(null);
  const [goCoinsFX, setGoCoinsFX] = useState<number | null>(null);
  const [purchaseFX, setPurchaseFX] = useState<{ spaceIndex: number; color: string; id: number } | null>(null);
  const [upgradeFX, setUpgradeFX] = useState<UpgradeFXState | null>(null);
  const [rentFX, setRentFX] = useState<RentFXState | null>(null);
  const [detentionSlamIds, setDetentionSlamIds] = useState<number[]>([]);

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;

    if (!prev) {
      const init: Record<number, number> = {};
      state.players.forEach((p) => {
        init[p.id] = p.position;
      });
      setDisplayPos(init);
      return;
    }

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const latestLog = state.logs[0]?.text ?? '';

    // 1. Dice Roll Impact & Scatter / Doubles Arc / Critical Overload
    if (state.lastDice && state.lastDice !== prev.lastDice) {
      const [d1, d2] = state.lastDice;
      const isDoubles = d1 === d2;
      const isOverload = latestLog.includes('3 consecutive doubles');
      const rollId = Date.now();
      setDiceFX({ id: rollId, d1, d2, isDoubles, isOverload });
      if (isOverload) {
        soundFX.cyberCriticalOverload();
      } else {
        soundFX.cyberDiceImpact(isDoubles);
      }
      timers.push(setTimeout(() => setDiceFX((cur) => (cur?.id === rollId ? null : cur)), 1750));
    }

    // 2. Card Draws: System Glitch RGB Tear vs Archive Access Wireframe Vault
    if (state.drawnCard && state.drawnCard.id !== prev.drawnCard?.id) {
      if (state.drawnCard.deck === 'glitch') {
        soundFX.cyberGlitchTear();
        setGlitchTear(true);
        timers.push(setTimeout(() => setGlitchTear(false), 520));
      } else {
        soundFX.cyberArchiveChime();
        setArchiveVaultFX(state.drawnCard.title);
        timers.push(setTimeout(() => setArchiveVaultFX(null), 1600));
      }
    }

    // 3. Sector Purchase LOCKED Flash
    for (const idxStr of Object.keys(state.sectors)) {
      const idx = Number(idxStr);
      if (!prev.sectors[idx] && state.sectors[idx]) {
        const buyer = state.players.find((p) => p.id === state.sectors[idx].ownerId);
        if (buyer) {
          soundFX.cyberSectorLock();
          const pid = Date.now() + idx;
          setPurchaseFX({ spaceIndex: idx, color: buyer.colorHex, id: pid });
          timers.push(setTimeout(() => setPurchaseFX((c) => (c?.id === pid ? null : c)), 1200));
        }
      }
      // 4. Data Node / AI Mainframe Upgrade Beam
      if (
        prev.sectors[idx] &&
        state.sectors[idx] &&
        state.sectors[idx].level > prev.sectors[idx].level
      ) {
        const lvl = state.sectors[idx].level;
        if (lvl === 5) soundFX.cyberMainframeFuse();
        else soundFX.cyberNodePrint();
        const uid = Date.now() + idx;
        setUpgradeFX({ id: uid, spaceIndex: idx, level: lvl });
        timers.push(setTimeout(() => setUpgradeFX((c) => (c?.id === uid ? null : c)), 1100));
      }
    }

    // 5. Rent Particle Stream
    if (latestLog.includes('Data Rent at')) {
      const payer = state.players.find((p, i) => p.credits < (prev.players[i]?.credits ?? 0));
      const receiver = state.players.find((p, i) => p.credits > (prev.players[i]?.credits ?? 0));
      if (payer && receiver) {
        const fromSp = BOARD_SPACES[payer.position];
        const toSp = BOARD_SPACES[receiver.position];
        const rid = Date.now();
        setRentFX({
          id: rid,
          from: getSpaceCenter(fromSp),
          to: getSpaceCenter(toSp),
          amount: (prev.players.find((p) => p.id === payer.id)?.credits ?? 0) - payer.credits,
        });
        timers.push(setTimeout(() => setRentFX((c) => (c?.id === rid ? null : c)), 1100));
      }
    }

    // 6. Player Token Step-by-Step Movement & Passing GO / Detention Laser Slam
    state.players.forEach((p) => {
      const prevP = prev.players.find((op) => op.id === p.id);
      if (!prevP) return;

      if (!prevP.inDetention && p.inDetention) {
        soundFX.cyberDetentionLock();
        setDetentionSlamIds((ids) => [...ids, p.id]);
        setDisplayPos((dp) => ({ ...dp, [p.id]: p.position }));
        timers.push(
          setTimeout(
            () => setDetentionSlamIds((ids) => ids.filter((id) => id !== p.id)),
            850
          )
        );
        return;
      }

      if (prevP.position === p.position) return;

      // Check GO Bonus
      if (
        (p.position < prevP.position && !p.inDetention) ||
        latestLog.includes('GO UBI') ||
        latestLog.includes('Warp-Gate Jump') ||
        latestLog.includes('System Reboot')
      ) {
        const gid = Date.now();
        setGoCoinsFX(gid);
        timers.push(setTimeout(() => setGoCoinsFX((c) => (c === gid ? null : c)), 1350));
      }

      // Quantum Core Orb: instant teleport phase-out -> phase-in
      if (p.avatar === 'quantum_orb') {
        const startC = getSpaceCenter(BOARD_SPACES[prevP.position]);
        const endC = getSpaceCenter(BOARD_SPACES[p.position]);
        const stampStart: TrailStamp = {
          id: `q_s_${Date.now()}`,
          x: startC.x,
          y: startC.y,
          color: p.colorHex,
          kind: 'quantum',
        };
        const stampEnd: TrailStamp = {
          id: `q_e_${Date.now() + 1}`,
          x: endC.x,
          y: endC.y,
          color: p.colorHex,
          kind: 'quantum',
        };
        setTrails((t) => [...t, stampStart]);
        setMovingPlayers((m) => ({ ...m, [p.id]: 1 }));
        timers.push(
          setTimeout(() => {
            setDisplayPos((dp) => ({ ...dp, [p.id]: p.position }));
            setTrails((t) => [...t, stampEnd]);
          }, 220)
        );
        timers.push(
          setTimeout(() => {
            setMovingPlayers((m) => {
              const copy = { ...m };
              delete copy[p.id];
              return copy;
            });
          }, 600)
        );
        timers.push(
          setTimeout(
            () =>
              setTrails((t) =>
                t.filter((x) => x.id !== stampStart.id && x.id !== stampEnd.id)
              ),
            1600
          )
        );
        return;
      }

      // Compute hop sequence
      const diffFwd = (p.position - prevP.position + 40) % 40;
      const diffBack = (prevP.position - p.position + 40) % 40;
      const isBack = diffBack > 0 && diffBack <= 4;
      const stepsCount = isBack ? diffBack : diffFwd;
      const dir = isBack ? -1 : 1;

      const trailKind: TrailStamp['kind'] =
        p.avatar === 'scrap_rover'
          ? 'tracks'
          : p.avatar === 'hover_bike'
          ? 'plasma'
          : p.avatar === 'combat_mech'
          ? 'shockwave'
          : 'spark';

      for (let s = 1; s <= stepsCount; s++) {
        const stepPos = (prevP.position + dir * s + 40) % 40;
        timers.push(
          setTimeout(() => {
            setMovingPlayers((m) => ({ ...m, [p.id]: s }));
            setDisplayPos((dp) => ({ ...dp, [p.id]: stepPos }));
            const c = getSpaceCenter(BOARD_SPACES[stepPos]);
            const tid = `tr_${p.id}_${stepPos}_${Date.now()}_${s}`;
            setTrails((t) => [
              ...t.slice(-18),
              { id: tid, x: c.x, y: c.y, color: p.colorHex, kind: trailKind },
            ]);
            timers.push(
              setTimeout(() => {
                setTrails((t) => t.filter((x) => x.id !== tid));
              }, 1600)
            );
          }, s * 90)
        );
      }

      timers.push(
        setTimeout(() => {
          setMovingPlayers((m) => {
            const copy = { ...m };
            delete copy[p.id];
            return copy;
          });
        }, (stepsCount + 1) * 95)
      );
    });

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [state]);

  // Group living players using animated displayPos
  const groupedTokens = new Map<string, typeof state.players>();
  state.players.forEach((p) => {
    if (p.bankrupt) return;
    const posIdx = displayPos[p.id] ?? p.position;
    const key = `${posIdx}_${posIdx === 10 && p.inDetention ? 'lock' : 'free'}`;
    const list = groupedTokens.get(key) ?? [];
    list.push(p);
    groupedTokens.set(key, list);
  });

  return (
    <div
      className={`relative w-full max-w-[780px] mx-auto rounded-md overflow-hidden border-2 border-[#1b3554] bg-[#060c17] shadow-[0_14px_38px_rgba(2,8,20,0.75)] ${
        glitchTear ? 'cyber-glitch-tear' : ''
      }`}
    >
      <svg
        viewBox={`0 0 ${CYBER_BOARD_SIZE} ${CYBER_BOARD_SIZE}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Cyberpump: Metropolis 2099 Game Board"
      >
        <defs>
          <clipPath id="cyber_dice_preview_clip">
            <rect x="430" y="618" width="164" height="106" rx="14" />
          </clipPath>
        </defs>

        {/* Exact Attached Board Artwork */}
        <image
          href="/assets/aistudio/image_84ef91d8_d2ae6609.jpg"
          x="0"
          y="0"
          width={CYBER_BOARD_SIZE}
          height={CYBER_BOARD_SIZE}
          preserveAspectRatio="none"
        />

        {/* Space Overlays */}
        {BOARD_SPACES.map((space) => {
          const owned = state.sectors[space.index];
          const owner = owned
            ? state.players.find((p) => p.id === owned.ownerId)
            : null;
          const isSelected = selectedSpaceIndex === space.index;
          const activeDisplayPos = activePlayer
            ? displayPos[activePlayer.id] ?? activePlayer.position
            : -1;
          const isActiveStanding =
            activePlayer && !activePlayer.bankrupt && activeDisplayPos === space.index;
          const groupColor = space.group ? GROUP_META[space.group].colorHex : '#38bdf8';

          let markerX = space.x + space.w - 14;
          let markerY = space.y + space.h - 14;
          if (space.side === 'bottom') {
            markerX = space.x + space.w / 2;
            markerY = space.y + space.h - 11;
          } else if (space.side === 'top') {
            markerX = space.x + space.w / 2;
            markerY = space.y + 11;
          } else if (space.side === 'left') {
            markerX = space.x + 11;
            markerY = space.y + space.h / 2;
          } else if (space.side === 'right') {
            markerX = space.x + space.w - 11;
            markerY = space.y + space.h / 2;
          }

          const isPurchasingThis = purchaseFX?.spaceIndex === space.index;
          const isUpgradingThis = upgradeFX?.spaceIndex === space.index;

          return (
            <g key={space.index}>
              {owned?.mortgaged && (
                <g className="pointer-events-none">
                  <rect
                    x={space.x + 2}
                    y={space.y + 2}
                    width={space.w - 4}
                    height={space.h - 4}
                    fill="#040812"
                    fillOpacity="0.72"
                  />
                  <text
                    x={space.x + space.w / 2}
                    y={space.y + space.h / 2 + 4}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="800"
                    fill="#f87171"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    LIQUIDATED
                  </text>
                </g>
              )}

              {owner && (
                <g className="pointer-events-none">
                  <rect
                    x={space.x + 2.5}
                    y={space.y + 2.5}
                    width={space.w - 5}
                    height={space.h - 5}
                    fill="none"
                    stroke={owner.colorHex}
                    strokeWidth="3.2"
                    strokeOpacity="0.92"
                  />
                  <polygon
                    points={`${markerX - 6},${markerY - 4} ${markerX},${markerY - 8} ${markerX + 6},${markerY - 4} ${markerX + 6},${markerY + 4} ${markerX},${markerY + 8} ${markerX - 6},${markerY + 4}`}
                    fill="#071121"
                    stroke={owner.colorHex}
                    strokeWidth="2.4"
                  />
                  <circle cx={markerX} cy={markerY} r="2.2" fill={owner.colorHex} />
                </g>
              )}

              {/* Sector Purchase LOCKED Hologram Stamp */}
              {isPurchasingThis && (
                <g className="pointer-events-none">
                  <rect
                    x={space.x + 2}
                    y={space.y + 2}
                    width={space.w - 4}
                    height={space.h - 4}
                    fill={purchaseFX.color}
                    fillOpacity="0.28"
                    stroke="#ffffff"
                    strokeWidth="3"
                  />
                  <text
                    x={space.x + space.w / 2}
                    y={space.y + space.h / 2 + 4}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="900"
                    fill="#ffffff"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    LOCKED
                  </text>
                </g>
              )}

              {/* 3D-Printer Light Beam for Data Node / Mainframe Fusion */}
              {isUpgradingThis && (
                <g className="pointer-events-none">
                  <rect
                    x={space.x + space.w / 2 - 18}
                    y={space.y + 4}
                    width={36}
                    height={space.h - 8}
                    fill={upgradeFX.level === 5 ? '#ec4899' : '#38bdf8'}
                    fillOpacity="0.45"
                    className="cyber-beam-print"
                  />
                </g>
              )}

              {owned && owned.level > 0 && getUpgradeBarMarkers(space, owned.level)}

              {isActiveStanding && (
                <rect
                  x={space.x + 1.5}
                  y={space.y + 1.5}
                  width={space.w - 3}
                  height={space.h - 3}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.8"
                  strokeDasharray="6 3"
                  className="pointer-events-none"
                />
              )}

              {isSelected && (
                <rect
                  x={space.x + 2}
                  y={space.y + 2}
                  width={space.w - 4}
                  height={space.h - 4}
                  fill={groupColor}
                  fillOpacity="0.16"
                  stroke="#f8fafc"
                  strokeWidth="3"
                  className="pointer-events-none"
                />
              )}

              <rect
                x={space.x}
                y={space.y}
                width={space.w}
                height={space.h}
                fill="transparent"
                className="cursor-pointer hover:fill-[#38bdf8]/10 transition-colors"
                onClick={() => onSelectSpace(space.index)}
              >
                <title>
                  {space.name}
                  {owner ? ` — Owned by ${owner.name}` : space.price ? ` — ₡${space.price}` : ''}
                </title>
              </rect>
            </g>
          );
        })}

        {/* Signature Token Movement Trails */}
        {trails.map((tr) => (
          <g key={tr.id} className="pointer-events-none cyber-fade-track">
            {tr.kind === 'tracks' && (
              <g stroke="#d97706" strokeWidth="2.5" strokeDasharray="4 4">
                <line x1={tr.x - 10} y1={tr.y - 6} x2={tr.x + 10} y2={tr.y - 6} />
                <line x1={tr.x - 10} y1={tr.y + 6} x2={tr.x + 10} y2={tr.y + 6} />
              </g>
            )}
            {tr.kind === 'plasma' && (
              <circle cx={tr.x} cy={tr.y} r="14" fill="#38bdf8" fillOpacity="0.35" />
            )}
            {tr.kind === 'shockwave' && (
              <circle
                cx={tr.x}
                cy={tr.y}
                r="22"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.5"
              />
            )}
            {tr.kind === 'quantum' && (
              <g>
                <circle
                  cx={tr.x}
                  cy={tr.y}
                  r="24"
                  fill="#22c55e"
                  fillOpacity="0.32"
                  stroke="#86efac"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
              </g>
            )}
            {tr.kind === 'spark' && (
              <circle cx={tr.x} cy={tr.y} r="10" fill={tr.color} fillOpacity="0.4" />
            )}
          </g>
        ))}

        {/* Passing GO / Reboot +₡200 Holo-Coin Cascade */}
        {goCoinsFX && (
          <g className="pointer-events-none">
            <circle
              cx={945}
              cy={945}
              r={58}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4"
              className="cyber-ripple"
            />
            {[0, 1, 2, 3].map((i) => (
              <g
                key={i}
                transform={`translate(${905 + i * 26}, ${930 - (i % 2) * 14})`}
              >
                <g className="cyber-holo-coin">
                  <circle cx="0" cy="0" r="13" fill="#0b243f" stroke="#38bdf8" strokeWidth="2.2" />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill="#bae6fd"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    ₡
                  </text>
                </g>
              </g>
            ))}
          </g>
        )}

        {/* Rent Credit Particle Stream */}
        {rentFX && (
          <g className="pointer-events-none">
            <line
              x1={rentFX.from.x}
              y1={rentFX.from.y}
              x2={rentFX.to.x}
              y2={rentFX.to.y}
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="8 6"
              strokeOpacity="0.85"
            />
            <g transform={`translate(${(rentFX.from.x + rentFX.to.x) / 2}, ${(rentFX.from.y + rentFX.to.y) / 2})`}>
              <rect
                x="-34"
                y="-14"
                width="68"
                height="26"
                rx="4"
                fill="#071326"
                stroke="#38bdf8"
                strokeWidth="1.8"
              />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill="#bae6fd"
                fontFamily="JetBrains Mono, monospace"
              >
                ₡{rentFX.amount}
              </text>
            </g>
          </g>
        )}

        {/* Center Board Wind-Up Chamfered Obsidian Dice (When Ready to Roll) */}
        {state.phase === 'PRE_ROLL' && !diceFX && canRollOnBoard && (
          <g
            onClick={onRollFromBoard}
            className="cursor-pointer"
            aria-label="Click hovering Circuit-Node Dice to roll"
          >
            <g className="cyber-die-hover-a">
              <g clipPath="url(#cyber_dice_preview_clip)">
                <image
                  href="/assets/aistudio/image_16cf6f7_7e934db3.jpg"
                  x="415"
                  y="605"
                  width="196"
                  height="147"
                  preserveAspectRatio="xMidYMid slice"
                />
              </g>
              <rect
                x="430"
                y="618"
                width="164"
                height="106"
                rx="14"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
            </g>
            <text
              x="512"
              y="742"
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="#bae6fd"
              fontFamily="JetBrains Mono, monospace"
            >
              CLICK TO ROLL
            </text>
          </g>
        )}

        {/* Center Board Impact & Scatter + Result Lock-In + Doubles Arc / Critical Overload */}
        {diceFX && (
          <g className="pointer-events-none">
            {/* Cyan Ripple Ring (Die 1) */}
            <circle
              cx="452"
              cy="665"
              r="36"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4"
              className="cyber-ripple"
            />
            {/* Magenta Ripple Ring (Die 2) */}
            <circle
              cx="572"
              cy="665"
              r="36"
              fill="none"
              stroke="#ec4899"
              strokeWidth="4"
              className="cyber-ripple"
            />

            {/* Doubles Electric Arc */}
            {diceFX.isDoubles && (
              <path
                d="M484 665 L502 652 L514 676 L528 655 L540 665"
                fill="none"
                stroke={diceFX.isOverload ? '#ef4444' : '#e0f2fe'}
                strokeWidth="4"
                strokeLinejoin="round"
                className="cyber-arc-snap"
              />
            )}

            {/* Die 1 (Cyan Obsidian) & Die 2 (Magenta Obsidian) */}
            <foreignObject x="414" y="627" width="76" height="76">
              <div className="w-full h-full flex items-center justify-center">
                <CircuitNodeDieFace
                  value={diceFX.d1}
                  variant="cyan"
                  size={66}
                  slamming
                  lockedFlash
                />
              </div>
            </foreignObject>
            <foreignObject x="534" y="627" width="76" height="76">
              <div className="w-full h-full flex items-center justify-center">
                <CircuitNodeDieFace
                  value={diceFX.d2}
                  variant="magenta"
                  size={66}
                  slamming
                  lockedFlash
                />
              </div>
            </foreignObject>

            {/* Mid-Air Total Roll Projection or Critical Overload */}
            <g transform="translate(512, 378)">
              <g className="cyber-center-proj">
                <rect
                  x={diceFX.isOverload ? -125 : -54}
                  y="-28"
                  width={diceFX.isOverload ? 250 : 108}
                  height="52"
                  rx="8"
                  fill={diceFX.isOverload ? '#3b0a16' : '#061529'}
                  fillOpacity="0.92"
                  stroke={diceFX.isOverload ? '#ef4444' : '#38bdf8'}
                  strokeWidth="2.5"
                />
                <text
                  x="0"
                  y="7"
                  textAnchor="middle"
                  fontSize={diceFX.isOverload ? '19' : '28'}
                  fontWeight="900"
                  fill={diceFX.isOverload ? '#fecaca' : '#ffffff'}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {diceFX.isOverload
                    ? 'CRITICAL OVERLOAD'
                    : `${diceFX.d1 + diceFX.d2}${diceFX.isDoubles ? '!' : ''}`}
                </text>
              </g>
            </g>
          </g>
        )}

        {/* Archive Access 3D Wireframe Vault Projection */}
        {archiveVaultFX && (
          <g className="pointer-events-none" transform="translate(512, 368)">
            <g className="cyber-center-proj">
              <rect
                x="-145"
                y="-34"
                width="290"
                height="68"
                rx="8"
                fill="#071930"
                fillOpacity="0.92"
                stroke="#38bdf8"
                strokeWidth="2.4"
                strokeDasharray="6 3"
              />
              <text
                x="0"
                y="-6"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#38bdf8"
                fontFamily="JetBrains Mono, monospace"
              >
                ARCHIVE VAULT UNLOCKED
              </text>
              <text
                x="0"
                y="17"
                textAnchor="middle"
                fontSize="14"
                fontWeight="800"
                fill="#ffffff"
              >
                {archiveVaultFX}
              </text>
            </g>
          </g>
        )}

        {/* Replaced Player Avatar Tokens + Signature Effects + Detention Laser Bars */}
        {Array.from(groupedTokens.entries()).map(([, playersInSlot]) =>
          playersInSlot.map((player, slotIdx) => {
            const posIdx = displayPos[player.id] ?? player.position;
            const space = BOARD_SPACES[posIdx];
            const pos = getSpaceCenterForTokens(
              space,
              posIdx === 10 && player.inDetention,
              slotIdx,
              playersInSlot.length
            );
            const isActive = player.id === activePlayer?.id;
            const hopNum = movingPlayers[player.id] ?? 0;
            const isMoving = hopNum > 0;
            const tokenSize = playersInSlot.length > 1 ? 36 : 42;
            const isSlammingDetention = detentionSlamIds.includes(player.id);

            let transformExtra = '';
            if (isMoving) {
              if (player.avatar === 'hover_bike') transformExtra = 'rotate(-14deg)';
              else if (player.avatar === 'data_cube')
                transformExtra = `rotate(${(hopNum % 4) * 90}deg)`;
              else if (player.avatar === 'combat_mech')
                transformExtra = hopNum % 2 === 1 ? 'translateY(-5px) scale(1.06)' : 'translateY(2px)';
              else if (player.avatar === 'orbital_shuttle')
                transformExtra = 'translateY(-7px) rotate(-8deg)';
              else if (player.avatar === 'helix_drone' || player.avatar === 'helios_crown')
                transformExtra = 'translateY(-6px)';
            }

            return (
              <g
                key={player.id}
                transform={`translate(${pos.x - tokenSize / 2}, ${pos.y - tokenSize / 2})`}
                className="pointer-events-none"
                style={{ transition: 'transform 85ms linear' }}
              >
                {/* Helix Drone Rotor Aura */}
                {isMoving && player.avatar === 'helix_drone' && (
                  <circle
                    cx={tokenSize / 2}
                    cy={tokenSize / 2}
                    r={tokenSize / 2 + 6}
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth="2.2"
                    strokeDasharray="6 4"
                    className="cyber-halo-spin"
                  />
                )}

                {/* Helios Crown Scan-Beam */}
                {isMoving && player.avatar === 'helios_crown' && (
                  <polygon
                    points={`${tokenSize / 2},${tokenSize / 2} ${tokenSize / 2 - 14},${tokenSize + 10} ${tokenSize / 2 + 14},${tokenSize + 10}`}
                    fill="#3b82f6"
                    fillOpacity="0.38"
                  />
                )}

                {isActive && !player.inDetention && (
                  <circle
                    cx={tokenSize / 2}
                    cy={tokenSize / 2}
                    r={tokenSize / 2 + 3.5}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.2"
                    strokeOpacity="0.92"
                  />
                )}

                <foreignObject x="0" y="0" width={tokenSize} height={tokenSize}>
                  <div
                    className={`w-full h-full flex items-center justify-center ${
                      player.inDetention ? 'brightness-75' : ''
                    }`}
                    style={{
                      transform: transformExtra,
                      transition: 'transform 90ms ease-out',
                    }}
                  >
                    <CyberAvatarGlyph
                      avatar={player.avatar}
                      color={player.colorHex}
                      size={tokenSize}
                    />
                  </div>
                </foreignObject>

                {/* 4 Crimson Detention Laser Bars */}
                {player.inDetention && (
                  <g className={isSlammingDetention ? 'cyber-laser-slam' : ''}>
                    {[0.22, 0.41, 0.59, 0.78].map((frac, bi) => (
                      <line
                        key={bi}
                        x1={tokenSize * frac}
                        y1={-2}
                        x2={tokenSize * frac}
                        y2={tokenSize + 2}
                        stroke="#ef4444"
                        strokeWidth="2.6"
                        strokeOpacity="0.88"
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
};
