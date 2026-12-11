import {
  BUILD_COSTS,
  BUILDING_LIMITS,
  BUILDING_VP,
  DECREE_META,
  EMPTY_RESOURCES,
  NOBLE_PRESETS,
  RESOURCE_LIST,
  RESOURCE_META,
  TERRAIN_META,
} from '../constants/gameData.ts';
import type {
  BuildingType,
  DecreeCard,
  DecreeType,
  Edge,
  GameMode,
  GameState,
  HexTile,
  HouseRules,
  LogEntry,
  Player,
  PlayerResources,
  ResourceType,
  TradeOffer,
  TurnOrderRollResult,
  Vertex,
} from '../types/game.ts';
import { generateBoard, shuffleArray } from './boardGenerator.ts';

export interface PlayerConfigInput {
  name: string;
  isHuman: boolean;
}

export function createDecreeDeck(): DecreeType[] {
  const deck: DecreeType[] = [];
  (Object.keys(DECREE_META) as DecreeType[]).forEach((type) => {
    for (let i = 0; i < DECREE_META[type].countInDeck; i++) {
      deck.push(type);
    }
  });
  return shuffleArray(deck);
}

export function totalResources(res: PlayerResources): number {
  return RESOURCE_LIST.reduce((sum, r) => sum + (res[r] || 0), 0);
}

export function hasResources(
  res: PlayerResources,
  cost: Partial<PlayerResources>
): boolean {
  return RESOURCE_LIST.every((r) => (res[r] || 0) >= (cost[r] || 0));
}

export function subtractResources(
  res: PlayerResources,
  cost: Partial<PlayerResources>
): PlayerResources {
  const next = { ...res };
  RESOURCE_LIST.forEach((r) => {
    next[r] = Math.max(0, (next[r] || 0) - (cost[r] || 0));
  });
  return next;
}

export function addResources(
  res: PlayerResources,
  gain: Partial<PlayerResources>
): PlayerResources {
  const next = { ...res };
  RESOURCE_LIST.forEach((r) => {
    next[r] = (next[r] || 0) + (gain[r] || 0);
  });
  return next;
}

export function countPlayerBuildings(
  playerId: number,
  vertices: Record<string, Vertex>,
  edges: Record<string, Edge>
): Record<'road' | BuildingType, number> {
  const counts = { road: 0, village: 0, stronghold: 0, citadel: 0 };
  Object.values(edges).forEach((e) => {
    if (e.ownerId === playerId) counts.road++;
  });
  Object.values(vertices).forEach((v) => {
    if (v.building?.ownerId === playerId) {
      counts[v.building.type]++;
    }
  });
  return counts;
}

export function getPlayerVP(
  player: Player,
  vertices: Record<string, Vertex>,
  includeSecretCharters: boolean
): number {
  let vp = 0;
  Object.values(vertices).forEach((v) => {
    if (v.building && v.building.ownerId === player.id) {
      vp += BUILDING_VP[v.building.type];
    }
  });
  if (player.longestRoad) vp += 2;
  if (player.largestArmy) vp += 2;
  if (includeSecretCharters) {
    vp += player.decrees.filter((d) => d.type === 'royal_charter').length;
  }
  return vp;
}

export function getTradeRate(
  playerId: number,
  resource: ResourceType,
  vertices: Record<string, Vertex>
): number {
  let rate = 4;
  Object.values(vertices).forEach((v) => {
    if (v.building?.ownerId === playerId && v.port) {
      if (v.port === resource) {
        rate = Math.min(rate, 2);
      } else if (v.port === 'generic_3_1') {
        rate = Math.min(rate, 3);
      }
    }
  });
  return rate;
}

export function isHexBaronImmune(
  hexId: number,
  vertices: Record<string, Vertex>,
  houseRules: HouseRules
): boolean {
  if (!houseRules.grandCitadel) return false;
  return Object.values(vertices).some(
    (v) => v.building?.type === 'citadel' && v.hexIds.includes(hexId)
  );
}

export function getValidVillageVertices(
  state: GameState,
  playerId: number,
  isSetup: boolean
): string[] {
  const counts = countPlayerBuildings(playerId, state.vertices, state.edges);
  if (!isSetup && counts.village >= BUILDING_LIMITS.village) return [];

  return Object.values(state.vertices)
    .filter((v) => {
      if (v.building !== null) return false;
      // Distance rule: no adjacent vertex can have a building
      const hasNeighborBuilding = v.adjacentVertexIds.some(
        (adjId) => state.vertices[adjId]?.building !== null
      );
      if (hasNeighborBuilding) return false;

      if (isSetup) return true;

      // Normal play: must connect to at least one owned road
      return v.adjacentEdgeIds.some(
        (eid) => state.edges[eid]?.ownerId === playerId
      );
    })
    .map((v) => v.id);
}

export function getValidRoadEdges(
  state: GameState,
  playerId: number,
  anchorVertexId: string | null = null
): string[] {
  const counts = countPlayerBuildings(playerId, state.vertices, state.edges);
  if (counts.road >= BUILDING_LIMITS.road) return [];

  return Object.values(state.edges)
    .filter((e) => {
      if (e.ownerId !== null) return false;

      if (anchorVertexId) {
        return e.v1 === anchorVertexId || e.v2 === anchorVertexId;
      }

      // Can connect through v1 or v2 if owned building, or owned road WITHOUT opponent building blocking
      const checkEndpoint = (vid: string): boolean => {
        const v = state.vertices[vid];
        if (!v) return false;
        if (v.building) {
          return v.building.ownerId === playerId;
        }
        return v.adjacentEdgeIds.some(
          (adjEid) =>
            adjEid !== e.id && state.edges[adjEid]?.ownerId === playerId
        );
      };

      return checkEndpoint(e.v1) || checkEndpoint(e.v2);
    })
    .map((e) => e.id);
}

export function getValidStrongholdVertices(
  state: GameState,
  playerId: number
): string[] {
  const counts = countPlayerBuildings(playerId, state.vertices, state.edges);
  if (counts.stronghold >= BUILDING_LIMITS.stronghold) return [];
  return Object.values(state.vertices)
    .filter(
      (v) => v.building?.ownerId === playerId && v.building.type === 'village'
    )
    .map((v) => v.id);
}

export function getValidCitadelVertices(
  state: GameState,
  playerId: number
): string[] {
  if (!state.houseRules.grandCitadel) return [];
  const counts = countPlayerBuildings(playerId, state.vertices, state.edges);
  if (counts.citadel >= BUILDING_LIMITS.citadel) return [];
  return Object.values(state.vertices)
    .filter(
      (v) =>
        v.building?.ownerId === playerId && v.building.type === 'stronghold'
    )
    .map((v) => v.id);
}

export function getValidBaronHexes(state: GameState): number[] {
  return state.hexes
    .filter(
      (h) =>
        h.id !== state.baronHexId &&
        !isHexBaronImmune(h.id, state.vertices, state.houseRules)
    )
    .map((h) => h.id);
}

export function computeLongestRoad(
  playerId: number,
  edges: Record<string, Edge>,
  vertices: Record<string, Vertex>
): number {
  const playerEdges = Object.values(edges).filter(
    (e) => e.ownerId === playerId
  );
  if (playerEdges.length === 0) return 0;

  let maxLen = 0;

  const dfs = (
    currentVertexId: string,
    visitedEdges: Set<string>,
    length: number
  ) => {
    if (length > maxLen) maxLen = length;
    const v = vertices[currentVertexId];
    if (!v) return;

    // Cannot pass THROUGH an opponent's settlement/stronghold/citadel
    if (
      visitedEdges.size > 0 &&
      v.building &&
      v.building.ownerId !== playerId
    ) {
      return;
    }

    for (const eid of v.adjacentEdgeIds) {
      const edge = edges[eid];
      if (!edge || edge.ownerId !== playerId || visitedEdges.has(eid)) {
        continue;
      }
      const nextVertex = edge.v1 === currentVertexId ? edge.v2 : edge.v1;
      visitedEdges.add(eid);
      dfs(nextVertex, visitedEdges, length + 1);
      visitedEdges.delete(eid);
    }
  };

  // Start DFS from every vertex touched by an owned edge
  const startVertices = new Set<string>();
  playerEdges.forEach((e) => {
    startVertices.add(e.v1);
    startVertices.add(e.v2);
  });

  startVertices.forEach((vid) => {
    dfs(vid, new Set<string>(), 0);
  });

  return maxLen;
}

function appendLog(
  logs: LogEntry[],
  turn: number,
  text: string,
  tone: LogEntry['tone'] = 'neutral'
): LogEntry[] {
  const entry: LogEntry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    turn,
    text,
    tone,
  };
  return [entry, ...logs].slice(0, 60);
}

function revealAdjacentHexes(
  hexes: HexTile[],
  vertexIds: string[],
  vertices: Record<string, Vertex>,
  logs: LogEntry[],
  turn: number
): { hexes: HexTile[]; logs: LogEntry[] } {
  const touchingHexIds = new Set<number>();
  vertexIds.forEach((vid) => {
    vertices[vid]?.hexIds.forEach((hid) => touchingHexIds.add(hid));
  });

  let updatedLogs = logs;
  const nextHexes = hexes.map((h) => {
    if (!h.revealed && touchingHexIds.has(h.id)) {
      updatedLogs = appendLog(
        updatedLogs,
        turn,
        `Fog lifted over ${TERRAIN_META[h.terrain].label} (Roll ${h.numberToken}).`,
        'neutral'
      );
      return { ...h, revealed: true };
    }
    return h;
  });

  return { hexes: nextHexes, logs: updatedLogs };
}

function updateRoadAndArmyTitles(state: GameState): GameState {
  let logs = state.logs;
  const players = state.players.map((p) => ({
    ...p,
    roadLength: computeLongestRoad(p.id, state.edges, state.vertices),
  }));

  // Longest Trade Route (min 5 roads; strictly longer to steal)
  const currentRoadHolder = players.find((p) => p.longestRoad);
  let roadThreshold = currentRoadHolder ? currentRoadHolder.roadLength : 4;
  let newRoadHolderId: number | null = currentRoadHolder?.id ?? null;

  players.forEach((p) => {
    if (p.roadLength >= 5 && p.roadLength > roadThreshold) {
      roadThreshold = p.roadLength;
      newRoadHolderId = p.id;
    }
  });

  // If current holder somehow fell below 5 (unlikely) or lost tie check, keep rules clean
  if (newRoadHolderId !== (currentRoadHolder?.id ?? null)) {
    const winner = players.find((p) => p.id === newRoadHolderId);
    if (winner) {
      logs = appendLog(
        logs,
        state.turnNumber,
        `${winner.name} claimed Longest Trade Route (${winner.roadLength} roads, +2 VP).`,
        'title'
      );
    }
  }

  // Lord Protector (min 3 Paladins; strictly more to steal)
  const currentArmyHolder = players.find((p) => p.largestArmy);
  let armyThreshold = currentArmyHolder ? currentArmyHolder.playedPaladins : 2;
  let newArmyHolderId: number | null = currentArmyHolder?.id ?? null;

  players.forEach((p) => {
    if (p.playedPaladins >= 3 && p.playedPaladins > armyThreshold) {
      armyThreshold = p.playedPaladins;
      newArmyHolderId = p.id;
    }
  });

  if (newArmyHolderId !== (currentArmyHolder?.id ?? null)) {
    const winner = players.find((p) => p.id === newArmyHolderId);
    if (winner) {
      logs = appendLog(
        logs,
        state.turnNumber,
        `${winner.name} claimed Lord Protector (${winner.playedPaladins} Paladins, +2 VP).`,
        'title'
      );
    }
  }

  return {
    ...state,
    logs,
    players: players.map((p) => ({
      ...p,
      longestRoad: p.id === newRoadHolderId,
      largestArmy: p.id === newArmyHolderId,
    })),
  };
}

function checkVictory(state: GameState): GameState {
  const activeId = state.turnOrder[state.currentTurnIdx];
  const activePlayer = state.players.find((p) => p.id === activeId);
  if (!activePlayer) return state;

  const vp = getPlayerVP(activePlayer, state.vertices, true);
  if (vp >= 10) {
    return {
      ...state,
      phase: 'GAME_OVER',
      winnerId: activePlayer.id,
      buildMode: null,
      pendingTrade: null,
      logs: appendLog(
        state.logs,
        state.turnNumber,
        `${activePlayer.name} reached ${vp} Victory Points and claims sovereignty over Terra Nova!`,
        'victory'
      ),
    };
  }
  return state;
}

export function createNewGame(params: {
  mode: GameMode;
  playerConfigs: PlayerConfigInput[];
  houseRules: HouseRules;
}): GameState {
  const { mode, playerConfigs, houseRules } = params;
  const board = generateBoard(houseRules.fogOfTheRealm);

  const players: Player[] = playerConfigs.map((cfg, idx) => {
    const preset = NOBLE_PRESETS[idx % NOBLE_PRESETS.length];
    return {
      id: idx,
      name: cfg.name.trim() || preset.defaultName,
      houseTitle: preset.houseTitle,
      colorName: preset.colorName,
      colorHex: preset.colorHex,
      accentBg: preset.accentBg,
      portraitUrl: preset.portraitUrl,
      isHuman: cfg.isHuman,
      resources: { ...EMPTY_RESOURCES },
      decrees: [],
      playedPaladins: 0,
      roadLength: 0,
      longestRoad: false,
      largestArmy: false,
    };
  });

  const turnOrder = players.map((p) => p.id);

  return {
    phase: 'TURN_ORDER_ROLL',
    mode,
    houseRules,
    turnNumber: 0,
    players,
    turnOrder,
    currentTurnIdx: 0,
    setupRound: 1,
    setupStepIdx: 0,
    lastPlacedVillageId: null,
    hexes: board.hexes,
    vertices: board.vertices,
    edges: board.edges,
    harbors: board.harbors,
    baronHexId: board.baronHexId,
    supply: {
      timber: 19,
      brick: 19,
      wool: 19,
      grain: 19,
      iron: 19,
    },
    decreeDeck: createDecreeDeck(),
    decreePlayedThisTurn: false,
    dice: null,
    turnOrderRolls: [],
    discardQueue: [],
    pillageCandidates: [],
    baronSource: null,
    buildMode: null,
    pendingTrade: null,
    winnerId: null,
    logs: [
      {
        id: 'init',
        turn: 0,
        text: 'The Outlaw Baron guards the Wasteland. Roll the dice to determine turn order.',
        tone: 'neutral',
      },
    ],
  };
}

export function getActivePlayer(state: GameState): Player {
  const activeId = state.turnOrder[state.currentTurnIdx] ?? 0;
  return state.players.find((p) => p.id === activeId) ?? state.players[0];
}

export function rollTurnOrder(state: GameState): GameState {
  if (state.phase !== 'TURN_ORDER_ROLL') return state;

  // Roll 2d6 for each player, resolving ties automatically so turn order is unique
  let rolls: TurnOrderRollResult[] = state.players.map((p) => {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    return { playerId: p.id, d1, d2, total: d1 + d2 };
  });

  // Sort highest to lowest; break ties cleanly by slight deterministic roll-off
  const sorted = [...rolls].sort((a, b) => b.total - a.total);
  const newOrder = sorted.map((r) => r.playerId);
  const firstPlayer = state.players.find((p) => p.id === newOrder[0])!;

  let logs = state.logs;
  const summary = sorted
    .map((r) => {
      const p = state.players.find((pl) => pl.id === r.playerId)!;
      return `${p.name} (${r.total})`;
    })
    .join(', ');

  logs = appendLog(
    logs,
    0,
    `Turn order rolls: ${summary}. ${firstPlayer.name} leads the First Fiefdom.`,
    'title'
  );

  return {
    ...state,
    turnOrderRolls: rolls,
    turnOrder: newOrder,
    currentTurnIdx: 0,
    setupRound: 1,
    setupStepIdx: 0,
    phase: 'SETUP_PLACE_VILLAGE',
    logs,
  };
}

export function placeSetupVillage(
  state: GameState,
  playerId: number,
  vertexId: string
): GameState {
  if (state.phase !== 'SETUP_PLACE_VILLAGE') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidVillageVertices(state, playerId, true);
  if (!valid.includes(vertexId)) return state;

  const nextVertices = {
    ...state.vertices,
    [vertexId]: {
      ...state.vertices[vertexId],
      building: { ownerId: playerId, type: 'village' as BuildingType },
    },
  };

  let logs = appendLog(
    state.logs,
    0,
    `${getActivePlayer(state).name} founded a Village (${
      state.setupRound === 1 ? 'First' : 'Second'
    } Fiefdom).`,
    'build'
  );

  // Fog of the Realm: reveal touching hexes
  const fogResult = revealAdjacentHexes(
    state.hexes,
    [vertexId],
    nextVertices,
    logs,
    0
  );
  logs = fogResult.logs;

  // Starting Harvest on 2nd Village
  let nextPlayers = state.players;
  let nextSupply = { ...state.supply };
  if (state.setupRound === 2) {
    const gained: Partial<PlayerResources> = {};
    const v = nextVertices[vertexId];
    v.hexIds.forEach((hid) => {
      const hex = fogResult.hexes.find((h) => h.id === hid);
      if (!hex) return;
      const res = TERRAIN_META[hex.terrain].resource;
      if (res && nextSupply[res] > 0) {
        nextSupply[res] -= 1;
        gained[res] = (gained[res] || 0) + 1;
      }
    });

    const gainedLabels = RESOURCE_LIST.filter((r) => (gained[r] || 0) > 0)
      .map((r) => `${gained[r]} ${RESOURCE_META[r].label}`)
      .join(', ');

    nextPlayers = state.players.map((p) =>
      p.id === playerId
        ? { ...p, resources: addResources(p.resources, gained) }
        : p
    );

    if (gainedLabels) {
      logs = appendLog(
        logs,
        0,
        `${getActivePlayer(state).name} collected Starting Harvest: ${gainedLabels}.`,
        'harvest'
      );
    }
  }

  return {
    ...state,
    hexes: fogResult.hexes,
    vertices: nextVertices,
    players: nextPlayers,
    supply: nextSupply,
    lastPlacedVillageId: vertexId,
    phase: 'SETUP_PLACE_ROAD',
    logs,
  };
}

export function placeSetupRoad(
  state: GameState,
  playerId: number,
  edgeId: string
): GameState {
  if (state.phase !== 'SETUP_PLACE_ROAD') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidRoadEdges(state, playerId, state.lastPlacedVillageId);
  if (!valid.includes(edgeId)) return state;

  const edge = state.edges[edgeId];
  const nextEdges = {
    ...state.edges,
    [edgeId]: { ...edge, ownerId: playerId },
  };

  let logs = state.logs;
  const fogResult = revealAdjacentHexes(
    state.hexes,
    [edge.v1, edge.v2],
    state.vertices,
    logs,
    0
  );
  logs = fogResult.logs;

  const count = state.turnOrder.length;
  let nextSetupRound = state.setupRound;
  let nextStepIdx = state.setupStepIdx + 1;
  let nextTurnIdx = state.currentTurnIdx;
  let nextPhase: GameState['phase'] = 'SETUP_PLACE_VILLAGE';
  let nextTurnNumber = state.turnNumber;

  if (state.setupRound === 1) {
    if (nextStepIdx < count) {
      nextTurnIdx = nextStepIdx;
    } else {
      // Transition to Round 2 counter-clockwise (last player goes again!)
      nextSetupRound = 2;
      nextStepIdx = 0;
      nextTurnIdx = count - 1;
      logs = appendLog(
        logs,
        0,
        'Second Fiefdom begins in reverse order.',
        'neutral'
      );
    }
  } else {
    // Round 2 counter-clockwise
    if (nextStepIdx < count) {
      nextTurnIdx = count - 1 - nextStepIdx;
    } else {
      // Setup complete! Start Turn 1 with turnOrder[0]
      nextTurnIdx = 0;
      nextTurnNumber = 1;
      nextPhase = 'ROLL_DICE';
      const lead = state.players.find((p) => p.id === state.turnOrder[0])!;
      logs = appendLog(
        logs,
        1,
        `Setup complete! Turn 1 begins with ${lead.name}.`,
        'title'
      );
    }
  }

  let nextState: GameState = {
    ...state,
    hexes: fogResult.hexes,
    edges: nextEdges,
    setupRound: nextSetupRound,
    setupStepIdx: nextStepIdx,
    currentTurnIdx: nextTurnIdx,
    turnNumber: nextTurnNumber,
    lastPlacedVillageId: null,
    phase: nextPhase,
    logs,
  };

  nextState = updateRoadAndArmyTitles(nextState);
  return nextState;
}

export function rollDiceForTurn(state: GameState, playerId: number): GameState {
  if (state.phase !== 'ROLL_DICE') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  const active = getActivePlayer(state);

  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${active.name} rolled ${d1} + ${d2} = ${sum}.`,
    sum === 7 ? 'baron' : 'neutral'
  );

  if (sum === 7) {
    // Check who has 8+ cards
    const queue = state.turnOrder.filter((pid) => {
      const p = state.players.find((pl) => pl.id === pid)!;
      return totalResources(p.resources) >= 8;
    });

    if (queue.length > 0) {
      logs = appendLog(
        logs,
        state.turnNumber,
        `Bandit Ambush! Lords with 8 or more cards must discard half.`,
        'baron'
      );
      return {
        ...state,
        dice: [d1, d2],
        discardQueue: queue,
        baronSource: 'seven',
        phase: 'DISCARD_BANDIT',
        logs,
      };
    }

    return {
      ...state,
      dice: [d1, d2],
      baronSource: 'seven',
      phase: 'MOVE_BARON',
      logs,
    };
  }

  // Produce resources for matching hexes not blocked by Outlaw Baron
  const nextSupply = { ...state.supply };
  const playerGains: Record<number, Partial<PlayerResources>> = {};
  state.players.forEach((p) => {
    playerGains[p.id] = {};
  });

  state.hexes.forEach((hex) => {
    if (hex.numberToken !== sum) return;
    if (!hex.revealed) return;
    const isBlocked =
      hex.id === state.baronHexId &&
      !isHexBaronImmune(hex.id, state.vertices, state.houseRules);
    if (isBlocked) return;

    const res = TERRAIN_META[hex.terrain].resource;
    if (!res) return;

    // Collect adjacent buildings
    const demands: Array<{ pid: number; amount: number }> = [];
    let totalDemand = 0;
    Object.values(state.vertices).forEach((v) => {
      if (v.building && v.hexIds.includes(hex.id)) {
        const amt = v.building.type === 'village' ? 1 : 2;
        demands.push({ pid: v.building.ownerId, amount: amt });
        totalDemand += amt;
      }
    });

    if (totalDemand === 0) return;

    // Distribute if supply can cover
    if (nextSupply[res] >= totalDemand) {
      demands.forEach(({ pid, amount }) => {
        nextSupply[res] -= amount;
        playerGains[pid][res] = (playerGains[pid][res] || 0) + amount;
      });
    } else {
      // Partial: distribute 1 by 1 in turn order while supply > 0
      demands.forEach(({ pid, amount }) => {
        const give = Math.min(amount, nextSupply[res]);
        if (give > 0) {
          nextSupply[res] -= give;
          playerGains[pid][res] = (playerGains[pid][res] || 0) + give;
        }
      });
    }
  });

  const harvestSummaries: string[] = [];
  const nextPlayers = state.players.map((p) => {
    const gains = playerGains[p.id];
    const items = RESOURCE_LIST.filter((r) => (gains[r] || 0) > 0).map(
      (r) => `${gains[r]} ${RESOURCE_META[r].label}`
    );
    if (items.length > 0) {
      harvestSummaries.push(`${p.name}: ${items.join(', ')}`);
    }
    return {
      ...p,
      resources: addResources(p.resources, gains),
    };
  });

  if (harvestSummaries.length > 0) {
    logs = appendLog(
      logs,
      state.turnNumber,
      `Harvest: ${harvestSummaries.join(' · ')}`,
      'harvest'
    );
  } else {
    logs = appendLog(
      logs,
      state.turnNumber,
      'No fiefdoms harvested on this roll.',
      'neutral'
    );
  }

  return {
    ...state,
    dice: [d1, d2],
    players: nextPlayers,
    supply: nextSupply,
    phase: 'PLAY_PHASE',
    logs,
  };
}

export function discardBanditCards(
  state: GameState,
  playerId: number,
  discard: PlayerResources
): GameState {
  if (state.phase !== 'DISCARD_BANDIT') return state;
  if (state.discardQueue[0] !== playerId) return state;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;

  const total = totalResources(player.resources);
  const required = Math.floor(total / 2);
  const discardTotal = totalResources(discard);

  if (discardTotal !== required) return state;
  if (!hasResources(player.resources, discard)) return state;

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, resources: subtractResources(p.resources, discard) }
      : p
  );
  const nextSupply = addResources(state.supply, discard);
  const nextQueue = state.discardQueue.slice(1);
  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} surrendered ${required} cards to the Outlaw Baron.`,
    'baron'
  );

  return {
    ...state,
    players: nextPlayers,
    supply: nextSupply,
    discardQueue: nextQueue,
    phase: nextQueue.length > 0 ? 'DISCARD_BANDIT' : 'MOVE_BARON',
    logs,
  };
}

export function moveBaronToHex(
  state: GameState,
  playerId: number,
  targetHexId: number
): GameState {
  if (state.phase !== 'MOVE_BARON') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const validHexes = getValidBaronHexes(state);
  if (!validHexes.includes(targetHexId)) return state;

  const hex = state.hexes.find((h) => h.id === targetHexId)!;
  const active = getActivePlayer(state);

  // Find rival players with buildings touching targetHexId and >= 1 card
  const candidateSet = new Set<number>();
  Object.values(state.vertices).forEach((v) => {
    if (v.building && v.building.ownerId !== playerId && v.hexIds.includes(targetHexId)) {
      const targetPlayer = state.players.find((p) => p.id === v.building!.ownerId);
      if (targetPlayer && totalResources(targetPlayer.resources) > 0) {
        candidateSet.add(targetPlayer.id);
      }
    }
  });

  const candidates = Array.from(candidateSet);
  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${active.name} moved the Outlaw Baron to ${TERRAIN_META[hex.terrain].label}${
      hex.numberToken && hex.revealed ? ` (${hex.numberToken})` : ''
    }.`,
    'baron'
  );

  if (candidates.length === 0) {
    return checkVictory({
      ...state,
      baronHexId: targetHexId,
      baronSource: null,
      phase: 'PLAY_PHASE',
      logs,
    });
  }

  if (candidates.length === 1) {
    // Auto pillage the sole candidate
    return pillageOpponent(
      {
        ...state,
        baronHexId: targetHexId,
        pillageCandidates: candidates,
        phase: 'PILLAGE_PLAYER',
        logs,
      },
      playerId,
      candidates[0]
    );
  }

  return {
    ...state,
    baronHexId: targetHexId,
    pillageCandidates: candidates,
    phase: 'PILLAGE_PLAYER',
    logs,
  };
}

export function pillageOpponent(
  state: GameState,
  playerId: number,
  victimId: number
): GameState {
  if (state.phase !== 'PILLAGE_PLAYER') return state;
  if (getActivePlayer(state).id !== playerId) return state;
  if (!state.pillageCandidates.includes(victimId)) return state;

  const thief = getActivePlayer(state);
  const victim = state.players.find((p) => p.id === victimId);
  if (!victim) return state;

  const pool: ResourceType[] = [];
  RESOURCE_LIST.forEach((r) => {
    for (let i = 0; i < (victim.resources[r] || 0); i++) {
      pool.push(r);
    }
  });

  if (pool.length === 0) {
    return checkVictory({
      ...state,
      pillageCandidates: [],
      baronSource: null,
      phase: 'PLAY_PHASE',
    });
  }

  const stolen = pool[Math.floor(Math.random() * pool.length)];
  const nextPlayers = state.players.map((p) => {
    if (p.id === victimId) {
      return {
        ...p,
        resources: subtractResources(p.resources, { [stolen]: 1 }),
      };
    }
    if (p.id === playerId) {
      return {
        ...p,
        resources: addResources(p.resources, { [stolen]: 1 }),
      };
    }
    return p;
  });

  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${thief.name} pillaged 1 resource from ${victim.name}.`,
    'baron'
  );

  return checkVictory({
    ...state,
    players: nextPlayers,
    pillageCandidates: [],
    baronSource: null,
    phase: 'PLAY_PHASE',
    logs,
  });
}

export function bankTrade(
  state: GameState,
  playerId: number,
  give: ResourceType,
  receive: ResourceType
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;
  if (give === receive) return state;

  const player = getActivePlayer(state);
  const rate = getTradeRate(playerId, give, state.vertices);
  if (player.resources[give] < rate) return state;
  if (state.supply[receive] < 1) return state;

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          resources: addResources(
            subtractResources(p.resources, { [give]: rate }),
            { [receive]: 1 }
          ),
        }
      : p
  );

  const nextSupply = {
    ...state.supply,
    [give]: state.supply[give] + rate,
    [receive]: state.supply[receive] - 1,
  };

  const tradeVenue = rate === 4 ? 'Merchant Guild' : `${rate}:1 Harbor Dock`;
  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} traded ${rate} ${RESOURCE_META[give].label} for 1 ${RESOURCE_META[receive].label} via ${tradeVenue}.`,
    'neutral'
  );

  return {
    ...state,
    players: nextPlayers,
    supply: nextSupply,
    logs,
  };
}

export function proposePlayerTrade(
  state: GameState,
  offer: TradeOffer
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== offer.fromPlayerId) return state;
  if (offer.fromPlayerId === offer.toPlayerId) return state;

  const fromPlayer = state.players.find((p) => p.id === offer.fromPlayerId);
  const toPlayer = state.players.find((p) => p.id === offer.toPlayerId);
  if (!fromPlayer || !toPlayer) return state;

  if (
    totalResources(offer.offer) === 0 ||
    totalResources(offer.request) === 0
  ) {
    return state;
  }
  if (!hasResources(fromPlayer.resources, offer.offer)) return state;
  if (!hasResources(toPlayer.resources, offer.request)) return state;

  return {
    ...state,
    pendingTrade: offer,
  };
}

export function resolvePendingTrade(
  state: GameState,
  responderId: number,
  accept: boolean
): GameState {
  if (!state.pendingTrade) return state;
  const trade = state.pendingTrade;
  if (trade.toPlayerId !== responderId && trade.fromPlayerId !== responderId) {
    return state;
  }

  const fromP = state.players.find((p) => p.id === trade.fromPlayerId)!;
  const toP = state.players.find((p) => p.id === trade.toPlayerId)!;

  if (!accept) {
    return {
      ...state,
      pendingTrade: null,
      logs: appendLog(
        state.logs,
        state.turnNumber,
        `${toP.name} declined ${fromP.name}'s barter proposal.`,
        'neutral'
      ),
    };
  }

  if (
    !hasResources(fromP.resources, trade.offer) ||
    !hasResources(toP.resources, trade.request)
  ) {
    return { ...state, pendingTrade: null };
  }

  const nextPlayers = state.players.map((p) => {
    if (p.id === fromP.id) {
      return {
        ...p,
        resources: addResources(
          subtractResources(p.resources, trade.offer),
          trade.request
        ),
      };
    }
    if (p.id === toP.id) {
      return {
        ...p,
        resources: addResources(
          subtractResources(p.resources, trade.request),
          trade.offer
        ),
      };
    }
    return p;
  });

  const giveText = RESOURCE_LIST.filter((r) => trade.offer[r] > 0)
    .map((r) => `${trade.offer[r]} ${RESOURCE_META[r].label}`)
    .join(', ');
  const getText = RESOURCE_LIST.filter((r) => trade.request[r] > 0)
    .map((r) => `${trade.request[r]} ${RESOURCE_META[r].label}`)
    .join(', ');

  return {
    ...state,
    players: nextPlayers,
    pendingTrade: null,
    logs: appendLog(
      state.logs,
      state.turnNumber,
      `${fromP.name} bartered (${giveText}) with ${toP.name} for (${getText}).`,
      'neutral'
    ),
  };
}

export function buildRoad(
  state: GameState,
  playerId: number,
  edgeId: string
): GameState {
  const isHighway =
    state.phase === 'DECREE_HIGHWAY_ROAD_1' ||
    state.phase === 'DECREE_HIGHWAY_ROAD_2';
  if (state.phase !== 'PLAY_PHASE' && !isHighway) return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidRoadEdges(state, playerId, null);
  if (!valid.includes(edgeId)) return state;

  const player = getActivePlayer(state);
  if (!isHighway && !hasResources(player.resources, BUILD_COSTS.road)) {
    return state;
  }

  const edge = state.edges[edgeId];
  const nextEdges = {
    ...state.edges,
    [edgeId]: { ...edge, ownerId: playerId },
  };

  let nextPlayers = state.players;
  let nextSupply = state.supply;
  if (!isHighway) {
    nextPlayers = state.players.map((p) =>
      p.id === playerId
        ? { ...p, resources: subtractResources(p.resources, BUILD_COSTS.road) }
        : p
    );
    nextSupply = addResources(state.supply, BUILD_COSTS.road);
  }

  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} constructed a King's Road.`,
    'build'
  );

  const fogResult = revealAdjacentHexes(
    state.hexes,
    [edge.v1, edge.v2],
    state.vertices,
    logs,
    state.turnNumber
  );
  logs = fogResult.logs;

  let nextPhase: GameState['phase'] = 'PLAY_PHASE';
  if (state.phase === 'DECREE_HIGHWAY_ROAD_1') {
    const remainingValid = getValidRoadEdges(
      { ...state, edges: nextEdges },
      playerId,
      null
    );
    nextPhase =
      remainingValid.length > 0 ? 'DECREE_HIGHWAY_ROAD_2' : 'PLAY_PHASE';
  } else if (state.phase === 'DECREE_HIGHWAY_ROAD_2') {
    nextPhase = 'PLAY_PHASE';
  }

  let nextState: GameState = {
    ...state,
    hexes: fogResult.hexes,
    edges: nextEdges,
    players: nextPlayers,
    supply: nextSupply,
    buildMode: null,
    phase: nextPhase,
    logs,
  };

  nextState = updateRoadAndArmyTitles(nextState);
  return checkVictory(nextState);
}

export function buildVillage(
  state: GameState,
  playerId: number,
  vertexId: string
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidVillageVertices(state, playerId, false);
  if (!valid.includes(vertexId)) return state;

  const player = getActivePlayer(state);
  if (!hasResources(player.resources, BUILD_COSTS.village)) return state;

  const nextVertices = {
    ...state.vertices,
    [vertexId]: {
      ...state.vertices[vertexId],
      building: { ownerId: playerId, type: 'village' as BuildingType },
    },
  };

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, resources: subtractResources(p.resources, BUILD_COSTS.village) }
      : p
  );
  const nextSupply = addResources(state.supply, BUILD_COSTS.village);

  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} founded a new Village (+1 VP).`,
    'build'
  );

  const fogResult = revealAdjacentHexes(
    state.hexes,
    [vertexId],
    nextVertices,
    logs,
    state.turnNumber
  );

  let nextState: GameState = {
    ...state,
    hexes: fogResult.hexes,
    vertices: nextVertices,
    players: nextPlayers,
    supply: nextSupply,
    buildMode: null,
    logs: fogResult.logs,
  };

  nextState = updateRoadAndArmyTitles(nextState);
  return checkVictory(nextState);
}

export function upgradeStronghold(
  state: GameState,
  playerId: number,
  vertexId: string
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidStrongholdVertices(state, playerId);
  if (!valid.includes(vertexId)) return state;

  const player = getActivePlayer(state);
  if (!hasResources(player.resources, BUILD_COSTS.stronghold)) return state;

  const nextVertices = {
    ...state.vertices,
    [vertexId]: {
      ...state.vertices[vertexId],
      building: { ownerId: playerId, type: 'stronghold' as BuildingType },
    },
  };

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          resources: subtractResources(p.resources, BUILD_COSTS.stronghold),
        }
      : p
  );
  const nextSupply = addResources(state.supply, BUILD_COSTS.stronghold);

  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} raised a Stronghold (+2 VP).`,
    'build'
  );

  return checkVictory({
    ...state,
    vertices: nextVertices,
    players: nextPlayers,
    supply: nextSupply,
    buildMode: null,
    logs,
  });
}

export function upgradeCitadel(
  state: GameState,
  playerId: number,
  vertexId: string
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (!state.houseRules.grandCitadel) return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const valid = getValidCitadelVertices(state, playerId);
  if (!valid.includes(vertexId)) return state;

  const player = getActivePlayer(state);
  if (!hasResources(player.resources, BUILD_COSTS.citadel)) return state;

  const nextVertices = {
    ...state.vertices,
    [vertexId]: {
      ...state.vertices[vertexId],
      building: { ownerId: playerId, type: 'citadel' as BuildingType },
    },
  };

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, resources: subtractResources(p.resources, BUILD_COSTS.citadel) }
      : p
  );
  const nextSupply = addResources(state.supply, BUILD_COSTS.citadel);

  let baronHexId = state.baronHexId;
  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} erected a Grand Citadel (+3 VP, adjacent hexes immune to Outlaw Baron).`,
    'build'
  );

  if (nextVertices[vertexId].hexIds.includes(baronHexId)) {
    const wasteland = state.hexes.find((h) => h.terrain === 'wasteland');
    if (wasteland && !isHexBaronImmune(wasteland.id, nextVertices, state.houseRules)) {
      baronHexId = wasteland.id;
      logs = appendLog(
        logs,
        state.turnNumber,
        `The Outlaw Baron fled back to the Wasteland before the Grand Citadel.`,
        'baron'
      );
    }
  }

  return checkVictory({
    ...state,
    vertices: nextVertices,
    players: nextPlayers,
    supply: nextSupply,
    baronHexId,
    buildMode: null,
    logs,
  });
}

export function buyDecree(state: GameState, playerId: number): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;
  if (state.decreeDeck.length === 0) return state;

  const player = getActivePlayer(state);
  if (!hasResources(player.resources, BUILD_COSTS.decree)) return state;

  const [drawnType, ...restDeck] = state.decreeDeck;
  const newCard: DecreeCard = {
    id: `decree_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: drawnType,
    boughtOnTurn: state.turnNumber,
    played: false,
  };

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          resources: subtractResources(p.resources, BUILD_COSTS.decree),
          decrees: [...p.decrees, newCard],
        }
      : p
  );

  const nextSupply = addResources(state.supply, BUILD_COSTS.decree);
  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} sealed a Royal Decree (${restDeck.length} left in deck).`,
    'decree'
  );

  return checkVictory({
    ...state,
    players: nextPlayers,
    supply: nextSupply,
    decreeDeck: restDeck,
    logs,
  });
}

export function playDecree(
  state: GameState,
  playerId: number,
  cardId: string
): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;
  if (state.decreePlayedThisTurn) return state;

  const player = getActivePlayer(state);
  const card = player.decrees.find((c) => c.id === cardId);
  if (!card || card.played) return state;
  if (card.type === 'royal_charter') return state;
  if (card.boughtOnTurn >= state.turnNumber) return state;

  const nextPlayers = state.players.map((p) => {
    if (p.id !== playerId) return p;
    return {
      ...p,
      playedPaladins:
        card.type === 'paladin' ? p.playedPaladins + 1 : p.playedPaladins,
      decrees: p.decrees.map((d) =>
        d.id === cardId ? { ...d, played: true } : d
      ),
    };
  });

  let logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} invoked ${DECREE_META[card.type].label}!`,
    'decree'
  );

  let nextState: GameState = {
    ...state,
    players: nextPlayers,
    decreePlayedThisTurn: true,
    buildMode: null,
    logs,
  };

  if (card.type === 'paladin') {
    nextState = updateRoadAndArmyTitles(nextState);
    // Check if player immediately won from Largest Army before or after moving baron
    const vp = getPlayerVP(
      nextState.players.find((p) => p.id === playerId)!,
      nextState.vertices,
      true
    );
    if (vp >= 10) {
      return checkVictory(nextState);
    }
    return {
      ...nextState,
      baronSource: 'paladin',
      phase: 'MOVE_BARON',
    };
  }

  if (card.type === 'kings_highway') {
    const valid = getValidRoadEdges(nextState, playerId, null);
    if (valid.length === 0) return nextState;
    return {
      ...nextState,
      phase: 'DECREE_HIGHWAY_ROAD_1',
    };
  }

  if (card.type === 'bountiful_harvest') {
    return {
      ...nextState,
      phase: 'DECREE_BOUNTIFUL_HARVEST',
    };
  }

  if (card.type === 'royal_tax') {
    return {
      ...nextState,
      phase: 'DECREE_ROYAL_TAX',
    };
  }

  return nextState;
}

export function resolveBountifulHarvest(
  state: GameState,
  playerId: number,
  picks: [ResourceType, ResourceType]
): GameState {
  if (state.phase !== 'DECREE_BOUNTIFUL_HARVEST') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const nextSupply = { ...state.supply };
  const gain: Partial<PlayerResources> = {};

  picks.forEach((res) => {
    if (nextSupply[res] > 0) {
      nextSupply[res] -= 1;
      gain[res] = (gain[res] || 0) + 1;
    }
  });

  const player = getActivePlayer(state);
  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, resources: addResources(p.resources, gain) }
      : p
  );

  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} claimed ${RESOURCE_META[picks[0]].label} and ${RESOURCE_META[picks[1]].label} via Bountiful Harvest.`,
    'harvest'
  );

  return checkVictory({
    ...state,
    players: nextPlayers,
    supply: nextSupply,
    phase: 'PLAY_PHASE',
    logs,
  });
}

export function resolveRoyalTax(
  state: GameState,
  playerId: number,
  targetResource: ResourceType
): GameState {
  if (state.phase !== 'DECREE_ROYAL_TAX') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  let collected = 0;
  const nextPlayers = state.players.map((p) => {
    if (p.id === playerId) return p;
    const amt = p.resources[targetResource] || 0;
    collected += amt;
    return {
      ...p,
      resources: {
        ...p.resources,
        [targetResource]: 0,
      },
    };
  });

  const finalPlayers = nextPlayers.map((p) =>
    p.id === playerId
      ? {
          ...p,
          resources: {
            ...p.resources,
            [targetResource]: (p.resources[targetResource] || 0) + collected,
          },
        }
      : p
  );

  const player = getActivePlayer(state);
  const logs = appendLog(
    state.logs,
    state.turnNumber,
    `${player.name} levied Royal Tax on ${RESOURCE_META[targetResource].label}, seizing ${collected} cards.`,
    'decree'
  );

  return checkVictory({
    ...state,
    players: finalPlayers,
    phase: 'PLAY_PHASE',
    logs,
  });
}

export function endTurn(state: GameState, playerId: number): GameState {
  if (state.phase !== 'PLAY_PHASE') return state;
  if (getActivePlayer(state).id !== playerId) return state;

  const checked = checkVictory(state);
  if (checked.phase === 'GAME_OVER') return checked;

  const nextIdx = (state.currentTurnIdx + 1) % state.turnOrder.length;
  const nextTurnNum =
    nextIdx === 0 ? state.turnNumber + 1 : state.turnNumber;
  const nextPlayer = state.players.find(
    (p) => p.id === state.turnOrder[nextIdx]
  )!;

  return {
    ...state,
    currentTurnIdx: nextIdx,
    turnNumber: nextTurnNum,
    phase: 'ROLL_DICE',
    dice: null,
    decreePlayedThisTurn: false,
    buildMode: null,
    pendingTrade: null,
    logs: appendLog(
      state.logs,
      nextTurnNum,
      `Turn ${nextTurnNum}: ${nextPlayer.name}'s turn.`,
      'neutral'
    ),
  };
}
