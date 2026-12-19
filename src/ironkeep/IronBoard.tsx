import React, { useMemo, useState } from 'react';
import {
  CORE_CENTER,
  IRONKEEP_TERRAIN,
  IRON_BUILDINGS,
  IRON_COLS,
  IRON_MAP_HEIGHT,
  IRON_MAP_WIDTH,
  IRON_ROWS,
  IRON_TILE_PX,
  WARCAMP_RITUAL,
} from './boardData.ts';
import { canPlaceIronBlock, oreTileToResource, tileKey } from './engine.ts';
import { IronBlockSprite, IronEnemySprite } from './IronSprites.tsx';
import type {
  IronBuildingId,
  IronDirection,
  IronEnemyType,
  IronKeepState,
} from './types.ts';

interface IronBoardProps {
  state: IronKeepState;
  selectedTool: IronBuildingId | 'dismantle' | 'spawn_unit' | null;
  selectedDir: IronDirection;
  selectedSpawnUnit: IronEnemyType;
  canInteract: boolean;
  showGridOverlay: boolean;
  onClickTile: (col: number, row: number) => void;
}

const ORE_DOT_COLORS: Record<string, { color: string; label: string }> = {
  ore_copper: { color: '#f59e0b', label: 'Cu' },
  ore_lead: { color: '#cbd5e1', label: 'Pb' },
  ore_coal: { color: '#334155', label: 'C' },
  ore_sand: { color: '#fde047', label: 'Si' },
  ore_titanium: { color: '#38bdf8', label: 'Ti' },
  ore_thorium: { color: '#c084fc', label: 'Th' },
};

export const IronBoard: React.FC<IronBoardProps> = ({
  state,
  selectedTool,
  selectedDir,
  selectedSpawnUnit,
  canInteract,
  showGridOverlay,
  onClickTile,
}) => {
  const [hoverTile, setHoverTile] = useState<{ col: number; row: number } | null>(null);

  const groupedEnemies = useMemo(() => {
    const map = new Map<string, typeof state.enemies>();
    state.enemies.forEach((e) => {
      const k = tileKey(e.col, e.row);
      const list = map.get(k) ?? [];
      list.push(e);
      map.set(k, list);
    });
    return map;
  }, [state.enemies]);

  const hoverCheck = useMemo(() => {
    if (!hoverTile || !canInteract || !selectedTool) return null;
    if (selectedTool === 'dismantle') {
      const hasBlk = Boolean(state.blocks[tileKey(hoverTile.col, hoverTile.row)]);
      return { ok: hasBlk, reason: hasBlk ? 'Click to dismantle' : 'Empty tile' };
    }
    if (selectedTool === 'spawn_unit') {
      const terrain = IRONKEEP_TERRAIN[hoverTile.row][hoverTile.col];
      const ok = terrain !== 'cliff' && terrain !== 'moat' && terrain !== 'core';
      return { ok, reason: ok ? `Deploy ${selectedSpawnUnit}` : 'Blocked terrain' };
    }
    return canPlaceIronBlock(state, selectedTool, hoverTile.col, hoverTile.row);
  }, [hoverTile, canInteract, selectedTool, selectedSpawnUnit, state]);

  const hoveredTurretRange = useMemo(() => {
    if (!hoverTile) return null;
    if (
      selectedTool &&
      selectedTool !== 'dismantle' &&
      selectedTool !== 'spawn_unit' &&
      IRON_BUILDINGS[selectedTool].range
    ) {
      return {
        col: hoverTile.col,
        row: hoverTile.row,
        range: IRON_BUILDINGS[selectedTool].range!,
      };
    }
    const existing = state.blocks[tileKey(hoverTile.col, hoverTile.row)];
    if (existing && IRON_BUILDINGS[existing.type].range) {
      return {
        col: existing.col,
        row: existing.row,
        range: IRON_BUILDINGS[existing.type].range!,
      };
    }
    return null;
  }, [hoverTile, selectedTool, state.blocks]);

  return (
    <div className="relative w-full max-w-[660px] mx-auto rounded-lg overflow-hidden border-2 border-[#4d351e] bg-[#160f09] shadow-2xl select-none">
      <div className="relative w-full" style={{ aspectRatio: `${IRON_MAP_WIDTH} / ${IRON_MAP_HEIGHT}` }}>
        {/* Exact Ironkeep Pixel-Art Battlefield Map */}
        <img
          src="/assets/aistudio/image_fe7516f3_0c265711.jpg"
          alt="Ironkeep Siege Battlefield"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        <svg
          viewBox={`0 0 ${IRON_MAP_WIDTH} ${IRON_MAP_HEIGHT}`}
          className="relative z-10 w-full h-full block"
          onMouseLeave={() => setHoverTile(null)}
        >
          {/* Optional Grid & Ore Markers */}
          {IRONKEEP_TERRAIN.map((rowArr, r) =>
            rowArr.map((terrain, c) => {
              const x = c * IRON_TILE_PX;
              const y = r * IRON_TILE_PX;
              const oreDot = ORE_DOT_COLORS[terrain];
              const isDrillSelected = selectedTool === 'drill' && oreTileToResource(terrain);
              return (
                <g key={`cell_${c}_${r}`}>
                  {(showGridOverlay || isDrillSelected) && (
                    <rect
                      x={x}
                      y={y}
                      width={IRON_TILE_PX}
                      height={IRON_TILE_PX}
                      fill={isDrillSelected ? 'rgba(251, 191, 36, 0.16)' : 'transparent'}
                      stroke={
                        isDrillSelected
                          ? 'rgba(251, 191, 36, 0.7)'
                          : 'rgba(255, 240, 210, 0.14)'
                      }
                      strokeWidth={isDrillSelected ? 1.6 : 0.8}
                    />
                  )}
                  {oreDot && (showGridOverlay || isDrillSelected) && (
                    <g transform={`translate(${x + 34}, ${y + 12})`}>
                      <circle r="8" fill="#140c06" stroke={oreDot.color} strokeWidth="1.4" />
                      <text
                        y="3"
                        textAnchor="middle"
                        fontSize="7.5"
                        fontWeight="800"
                        fill="#fef3c7"
                      >
                        {oreDot.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })
          )}

          {/* Northern Ritual Circle Queued Badge */}
          {state.queuedSpawns.length > 0 && (
            <g
              transform={`translate(${WARCAMP_RITUAL.col * IRON_TILE_PX + 24}, ${
                WARCAMP_RITUAL.row * IRON_TILE_PX + 24
              })`}
            >
              <circle
                r="22"
                fill="rgba(185, 28, 28, 0.45)"
                stroke="#f87171"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              <text
                y="4"
                textAnchor="middle"
                fontSize="11"
                fontWeight="900"
                fill="#fef2f2"
              >
                +{state.queuedSpawns.length}
              </text>
            </g>
          )}

          {/* Placed Automation, Walls & Turrets */}
          {Object.values(state.blocks).map((blk) => {
            const cx = blk.col * IRON_TILE_PX;
            const cy = blk.row * IRON_TILE_PX;
            const def = IRON_BUILDINGS[blk.type];
            const hpPct = Math.max(0, Math.min(1, blk.hp / blk.maxHp));
            return (
              <g key={blk.id} transform={`translate(${cx}, ${cy})`}>
                <foreignObject x="2" y="2" width="44" height="44" className="pointer-events-none">
                  <div className="w-full h-full flex items-center justify-center">
                    <IronBlockSprite type={blk.type} dir={blk.dir} size={42} />
                  </div>
                </foreignObject>
                {/* Damaged HP Bar */}
                {blk.hp < blk.maxHp && (
                  <g transform="translate(5, 41)">
                    <rect width="38" height="5" rx="2" fill="#111827" />
                    <rect width={38 * hpPct} height="5" rx="2" fill="#22c55e" />
                  </g>
                )}
                {/* Ammo Indicator Pip for ammo-fed turrets */}
                {def.ammoOptions && (
                  <g transform="translate(38, 7)">
                    <circle
                      r="6"
                      fill={blk.ammoStored > 0 ? '#b45309' : '#7f1d1d'}
                      stroke="#fef3c7"
                      strokeWidth="1"
                    />
                    <text
                      y="2.6"
                      textAnchor="middle"
                      fontSize="7"
                      fontWeight="900"
                      fill="#ffffff"
                    >
                      {blk.ammoStored}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Golden Core Crystal HP HUD */}
          <g
            transform={`translate(${CORE_CENTER.col * IRON_TILE_PX + 24}, ${
              CORE_CENTER.row * IRON_TILE_PX + 42
            })`}
            className="pointer-events-none"
          >
            <rect
              x="-38"
              y="-8"
              width="76"
              height="16"
              rx="4"
              fill="#1b1109"
              stroke="#fbbf24"
              strokeWidth="1.5"
            />
            <rect
              x="-35"
              y="-5"
              width={70 * Math.max(0, state.coreHp / state.maxCoreHp)}
              height="10"
              rx="2"
              fill={state.sandbox.invincibleCore ? '#38bdf8' : '#f59e0b'}
            />
            <text
              y="2.5"
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="900"
              fill="#ffffff"
            >
              {state.sandbox.invincibleCore
                ? 'WARD ∞'
                : `CORE ${state.coreHp}/${state.maxCoreHp}`}
            </text>
          </g>

          {/* Crimson Enemy Units */}
          {Array.from(groupedEnemies.entries()).map(([k, list]) => {
            const lead = list[0];
            const x = lead.col * IRON_TILE_PX;
            const y = lead.row * IRON_TILE_PX;
            const totalHp = list.reduce((acc, u) => acc + u.hp, 0);
            const totalMax = list.reduce((acc, u) => acc + u.maxHp, 0);
            const burning = list.some((u) => u.burningTurns > 0);

            return (
              <g key={`enm_grp_${k}`} transform={`translate(${x}, ${y})`} className="pointer-events-none">
                <foreignObject x="4" y="4" width="40" height="40">
                  <div className="w-full h-full flex items-center justify-center">
                    <IronEnemySprite type={lead.type} size={lead.type === 'reign' ? 42 : 36} />
                  </div>
                </foreignObject>
                <rect x="6" y="1" width="36" height="5" rx="2" fill="#111827" />
                <rect
                  x="6"
                  y="1"
                  width={36 * Math.max(0, totalHp / Math.max(1, totalMax))}
                  height="5"
                  rx="2"
                  fill="#ef4444"
                />
                {list.length > 1 && (
                  <g transform="translate(39, 39)">
                    <circle r="8" fill="#991b1b" stroke="#fecaca" strokeWidth="1.2" />
                    <text y="3" textAnchor="middle" fontSize="9" fontWeight="900" fill="#ffffff">
                      {list.length}
                    </text>
                  </g>
                )}
                {burning && (
                  <text x="6" y="16" fontSize="11">
                    🔥
                  </text>
                )}
              </g>
            );
          })}

          {/* Turret Combat Tracer FX */}
          {state.lastShots.map((shot) => {
            const x1 = shot.fromCol * IRON_TILE_PX + 24;
            const y1 = shot.fromRow * IRON_TILE_PX + 24;
            const x2 = shot.toCol * IRON_TILE_PX + 24;
            const y2 = shot.toRow * IRON_TILE_PX + 24;

            if (shot.kind === 'lightning') {
              const mx = (x1 + x2) / 2 + 10;
              const my = (y1 + y2) / 2 - 10;
              return (
                <polyline
                  key={shot.id}
                  points={`${x1},${y1} ${mx},${my} ${x2},${y2}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.9"
                />
              );
            }
            if (shot.kind === 'sunbeam') {
              return (
                <g key={shot.id} opacity="0.9">
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f59e0b" strokeWidth="9" strokeLinecap="round" />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fef9c3" strokeWidth="3.5" strokeLinecap="round" />
                </g>
              );
            }
            if (shot.kind === 'laser') {
              return (
                <line
                  key={shot.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#60a5fa"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  opacity="0.88"
                />
              );
            }
            if (shot.kind === 'fire') {
              return (
                <line
                  key={shot.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#f97316"
                  strokeWidth="6"
                  strokeDasharray="6 3"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              );
            }
            if (shot.kind === 'detonate') {
              return (
                <circle
                  key={shot.id}
                  cx={x2}
                  cy={y2}
                  r="18"
                  fill="rgba(239,68,68,0.45)"
                  stroke="#fde047"
                  strokeWidth="2.5"
                />
              );
            }
            return (
              <line
                key={shot.id}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={shot.kind === 'mortar' ? '#cbd5e1' : '#fbbf24'}
                strokeWidth="2.5"
                strokeDasharray="5 4"
                opacity="0.85"
              />
            );
          })}

          {/* Turret Range Circle Preview */}
          {hoveredTurretRange && (
            <circle
              cx={hoveredTurretRange.col * IRON_TILE_PX + 24}
              cy={hoveredTurretRange.row * IRON_TILE_PX + 24}
              r={hoveredTurretRange.range * IRON_TILE_PX}
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#38bdf8"
              strokeWidth="1.8"
              strokeDasharray="6 4"
              className="pointer-events-none"
            />
          )}

          {/* Hover Tile Highlight */}
          {hoverTile && (
            <rect
              x={hoverTile.col * IRON_TILE_PX}
              y={hoverTile.row * IRON_TILE_PX}
              width={IRON_TILE_PX}
              height={IRON_TILE_PX}
              fill={
                hoverCheck
                  ? hoverCheck.ok
                    ? 'rgba(34, 197, 94, 0.25)'
                    : 'rgba(239, 68, 68, 0.25)'
                  : 'rgba(255, 255, 255, 0.12)'
              }
              stroke={
                hoverCheck ? (hoverCheck.ok ? '#4ade80' : '#f87171') : '#fde68a'
              }
              strokeWidth="2.2"
              className="pointer-events-none"
            />
          )}

          {/* Interactive Clickable Layer */}
          {Array.from({ length: IRON_ROWS }).map((_, r) =>
            Array.from({ length: IRON_COLS }).map((__, c) => (
              <rect
                key={`hit_${c}_${r}`}
                x={c * IRON_TILE_PX}
                y={r * IRON_TILE_PX}
                width={IRON_TILE_PX}
                height={IRON_TILE_PX}
                fill="transparent"
                className={canInteract ? 'cursor-pointer' : 'cursor-default'}
                onMouseEnter={() => setHoverTile({ col: c, row: r })}
                onClick={() => {
                  if (canInteract) onClickTile(c, r);
                }}
              />
            ))
          )}
        </svg>
      </div>
    </div>
  );
};
