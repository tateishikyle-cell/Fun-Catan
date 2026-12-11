import React, { useMemo } from 'react';
import { RESOURCE_META, TERRAIN_META } from '../constants/gameData.ts';
import { HEX_RX, HEX_RY, MAP_HEIGHT, MAP_WIDTH } from '../engine/boardGenerator.ts';
import {
  CitadelToken,
  CobbleRoadSegment,
  OutlawBaronToken,
  StrongholdToken,
  VillageToken,
} from './RealmTokens.tsx';
import type {
  BuildMode,
  GameState,
  HexTile,
  Player,
  PortType,
} from '../types/game.ts';

interface RealmBoardProps {
  state: GameState;
  canInteract: boolean;
  actingPlayerId: number;
  buildMode: BuildMode;
  validVillageIds: string[];
  validRoadIds: string[];
  validStrongholdIds: string[];
  validCitadelIds: string[];
  validBaronHexIds: number[];
  onClickVertex: (vertexId: string) => void;
  onClickEdge: (edgeId: string) => void;
  onClickHex: (hexId: number) => void;
}

function getHexPoints(cx: number, cy: number, rx: number, ry: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(
      `${(cx + rx * Math.cos(angle)).toFixed(2)},${(cy + ry * Math.sin(angle)).toFixed(2)}`
    );
  }
  return pts.join(' ');
}

function getPortBadgeLabel(port: PortType): string {
  return port === 'generic_3_1' ? '3:1' : '2:1';
}

export const RealmBoard: React.FC<RealmBoardProps> = ({
  state,
  canInteract,
  actingPlayerId,
  buildMode,
  validVillageIds,
  validRoadIds,
  validStrongholdIds,
  validCitadelIds,
  validBaronHexIds,
  onClickVertex,
  onClickEdge,
  onClickHex,
}) => {
  const playerMap = useMemo(() => {
    const map: Record<number, Player> = {};
    state.players.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [state.players]);

  const showVillageTargets =
    canInteract &&
    (state.phase === 'SETUP_PLACE_VILLAGE' ||
      (state.phase === 'PLAY_PHASE' && buildMode === 'village'));

  const showRoadTargets =
    canInteract &&
    (state.phase === 'SETUP_PLACE_ROAD' ||
      state.phase === 'DECREE_HIGHWAY_ROAD_1' ||
      state.phase === 'DECREE_HIGHWAY_ROAD_2' ||
      (state.phase === 'PLAY_PHASE' && buildMode === 'road'));

  const showStrongholdTargets =
    canInteract && state.phase === 'PLAY_PHASE' && buildMode === 'stronghold';

  const showCitadelTargets =
    canInteract && state.phase === 'PLAY_PHASE' && buildMode === 'citadel';

  const showBaronTargets = canInteract && state.phase === 'MOVE_BARON';

  const actingColor = playerMap[actingPlayerId]?.colorHex ?? '#c99332';

  return (
    <div className="relative w-full flex items-center justify-center select-none">
      {/* Ornate Carved Oak Map Frame */}
      <div className="relative w-full max-w-[1020px] rounded-md p-1.5 sm:p-2 bg-[#3c2716] border-2 border-[#1e1209] shadow-[0_18px_45px_rgba(0,0,0,0.65)]">
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="w-full h-auto block rounded-sm border border-[#2a1a0d]"
          role="img"
          aria-label="Terra Nova Illustrated Map"
        >
          <defs>
            <filter id="tokenDropShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#130a04" floodOpacity="0.6" />
            </filter>
          </defs>

          {/* Exact User-Supplied Hand-Illustrated Terra Nova Map */}
          <image
            href="/assets/aistudio/image_a3dcf4ff_6a61d9be.jpg"
            x="0"
            y="0"
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            preserveAspectRatio="none"
          />

          {/* Interactive Hex Overlay (Fog of the Realm, Baron Targets, Outlaw Baron Pawn) */}
          {state.hexes.map((hex: HexTile) => {
            const isBaronHere = hex.id === state.baronHexId;
            const isValidBaronTarget =
              showBaronTargets && validBaronHexIds.includes(hex.id);

            return (
              <g
                key={`hex_${hex.id}`}
                onClick={() => {
                  if (isValidBaronTarget) onClickHex(hex.id);
                }}
                className={isValidBaronTarget ? 'cursor-pointer' : ''}
              >
                <title>
                  {TERRAIN_META[hex.terrain].label}
                  {hex.numberToken && hex.revealed ? ` · Roll ${hex.numberToken}` : ''}
                  {isBaronHere ? ' · Outlaw Baron Here' : ''}
                </title>

                {/* Highlight hex outline only when picking a Baron target */}
                {isValidBaronTarget && (
                  <polygon
                    points={getHexPoints(hex.cx, hex.cy, HEX_RX - 3, HEX_RY - 3)}
                    fill="rgba(246, 201, 89, 0.24)"
                    stroke="#f6c959"
                    strokeWidth="4"
                    strokeDasharray="10 6"
                  />
                )}

                {/* Fog of the Realm wax/parchment cover when number is still hidden */}
                {hex.terrain !== 'wasteland' && !hex.revealed && (
                  <g transform={`translate(${hex.cx}, ${hex.cy})`} filter="url(#tokenDropShadow)">
                    <circle
                      cx="0"
                      cy="0"
                      r="25"
                      fill="#3b2818"
                      stroke="#d9b97a"
                      strokeWidth="2.5"
                    />
                    <text
                      x="0"
                      y="8"
                      textAnchor="middle"
                      fill="#f5e6c4"
                      fontSize="24"
                      fontFamily="Cinzel, serif"
                      fontWeight="700"
                    >
                      ?
                    </text>
                  </g>
                )}

                {/* Outlaw Baron Medieval Medallion Token */}
                {isBaronHere && (
                  <g
                    transform={`translate(${
                      hex.terrain === 'wasteland' ? hex.cx : hex.cx + 34
                    }, ${hex.terrain === 'wasteland' ? hex.cy : hex.cy - 24})`}
                    pointerEvents="none"
                  >
                    <OutlawBaronToken />
                  </g>
                )}
              </g>
            );
          })}

          {/* Subtle Parchment Harbor Ratio Seals near Coastal Piers */}
          {state.harbors.map((harbor) => {
            const portTitle =
              harbor.portType === 'generic_3_1'
                ? 'General Port (3:1)'
                : `${RESOURCE_META[harbor.portType].label} Port (2:1)`;
            return (
              <g
                key={`harbor_${harbor.id}`}
                transform={`translate(${harbor.x}, ${harbor.y})`}
                filter="url(#tokenDropShadow)"
              >
                <title>{portTitle}</title>
                <circle
                  cx="0"
                  cy="0"
                  r="13.5"
                  fill="#f4e6c3"
                  stroke="#2b1d10"
                  strokeWidth="1.8"
                />
                <text
                  x="0"
                  y="3.8"
                  textAnchor="middle"
                  fill={harbor.portType === 'generic_3_1' ? '#2b1d10' : '#8e2320'}
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {getPortBadgeLabel(harbor.portType)}
                </text>
              </g>
            );
          })}

          {/* King's Roads & Interactive Road Targets */}
          {Object.values(state.edges).map((edge) => {
            const owner = edge.ownerId !== null ? playerMap[edge.ownerId] : null;
            const isValid = showRoadTargets && validRoadIds.includes(edge.id);

            if (!owner && !isValid) return null;

            return (
              <g
                key={edge.id}
                onClick={() => {
                  if (isValid) onClickEdge(edge.id);
                }}
                className={isValid ? 'cursor-pointer' : ''}
              >
                {owner && (
                  <CobbleRoadSegment
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    colorHex={owner.colorHex}
                  />
                )}
                {isValid && (
                  <>
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="transparent"
                      strokeWidth="26"
                      strokeLinecap="round"
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#f6c959"
                      strokeWidth="8.5"
                      strokeLinecap="round"
                      strokeDasharray="10 7"
                      opacity="0.95"
                    />
                    <circle
                      cx={(edge.x1 + edge.x2) / 2}
                      cy={(edge.y1 + edge.y2) / 2}
                      r="8"
                      fill={actingColor}
                      stroke="#f6c959"
                      strokeWidth="2.5"
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* Villages, Strongholds, Grand Citadels, and Build Targets */}
          {Object.values(state.vertices).map((vertex) => {
            const building = vertex.building;
            const owner = building ? playerMap[building.ownerId] : null;

            const isValidVillage =
              showVillageTargets && validVillageIds.includes(vertex.id);
            const isValidStronghold =
              showStrongholdTargets && validStrongholdIds.includes(vertex.id);
            const isValidCitadel =
              showCitadelTargets && validCitadelIds.includes(vertex.id);

            const isClickable = isValidVillage || isValidStronghold || isValidCitadel;

            if (!building && !isClickable) return null;

            return (
              <g
                key={vertex.id}
                transform={`translate(${vertex.x}, ${vertex.y})`}
                onClick={() => {
                  if (isClickable) onClickVertex(vertex.id);
                }}
                className={isClickable ? 'cursor-pointer' : ''}
              >
                {/* Target Hit Zone */}
                {isClickable && (
                  <>
                    <circle cx="0" cy="0" r="22" fill="transparent" />
                    <circle
                      cx="0"
                      cy="0"
                      r="17"
                      fill="rgba(246, 201, 89, 0.34)"
                      stroke="#f6c959"
                      strokeWidth="3"
                    />
                  </>
                )}

                {isValidVillage && !building && (
                  <circle
                    cx="0"
                    cy="0"
                    r="9"
                    fill={actingColor}
                    stroke="#f9eed2"
                    strokeWidth="2.2"
                  />
                )}

                {/* Village (1 VP) — 2D Medieval Village Token */}
                {building?.type === 'village' && owner && (
                  <VillageToken colorHex={owner.colorHex} />
                )}

                {/* Stronghold (2 VP) — 2D Medieval Stronghold Token */}
                {building?.type === 'stronghold' && owner && (
                  <StrongholdToken colorHex={owner.colorHex} />
                )}

                {/* Grand Citadel (3 VP) — Golden-Haloed Royal Citadel Token */}
                {building?.type === 'citadel' && owner && (
                  <CitadelToken colorHex={owner.colorHex} />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
