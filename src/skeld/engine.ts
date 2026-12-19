import {
  SKELD_CREW_PRESETS,
  SKELD_SECTOR_LIST,
  SKELD_TERRITORIES,
  SKELD_TERRITORY_MAP,
  getNextCardSetBonus,
  getTerritoryReinforcements,
} from './boardData.ts';
import type {
  SkeldCard,
  SkeldCardIcon,
  SkeldCombatResult,
  SkeldGameMode,
  SkeldGameState,
  SkeldPlayer,
  SkeldRulesConfig,
  SkeldSector,
  SkeldTerritoryState,
} from './types.ts';

export interface SkeldPlayerInput {
  name: string;
  suitId?: string;
  isHuman: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTerritoryDeck(): SkeldCard[] {
  const icons: SkeldCardIcon[] = ['crewmate', 'vent', 'bridge'];
  const cards: SkeldCard[] = SKELD_TERRITORIES.map((t, idx) => ({
    id: `card_${t.id}`,
    territoryId: t.id,
    territoryName: t.name,
    icon: icons[idx % 3],
  }));
  // Add 2 Sabotage (Wild) cards
  cards.push(
    {
      id: 'card_sabotage_1',
      territoryId: null,
      territoryName: 'Reactor Sabotage (Wild)',
      icon: 'sabotage',
    },
    {
      id: 'card_sabotage_2',
      territoryId: null,
      territoryName: 'Comms Sabotage (Wild)',
      icon: 'sabotage',
    }
  );
  return shuffle(cards);
}

export function getStartingTroopsForCount(playerCount: number): number {
  if (playerCount <= 2) return 40;
  if (playerCount === 3) return 35;
  if (playerCount === 4) return 30;
  return 25;
}

export function getActiveSkeldPlayer(state: SkeldGameState): SkeldPlayer {
  return state.players[state.currentTurnIdx] ?? state.players[0];
}

export function countPlayerTerritories(
  territories: Record<string, SkeldTerritoryState>,
  playerId: number
): number {
  let count = 0;
  for (const t of Object.values(territories)) {
    if (t.ownerId === playerId) count++;
  }
  return count;
}

export function countPlayerTroops(
  territories: Record<string, SkeldTerritoryState>,
  playerId: number
): number {
  let sum = 0;
  for (const t of Object.values(territories)) {
    if (t.ownerId === playerId) sum += t.troops;
  }
  return sum;
}

export function getControlledSectors(
  territories: Record<string, SkeldTerritoryState>,
  playerId: number
): SkeldSector[] {
  return SKELD_SECTOR_LIST.filter((sec) =>
    sec.territoryIds.every((tid) => territories[tid]?.ownerId === playerId)
  );
}

export function calculateTurnReinforcements(
  territories: Record<string, SkeldTerritoryState>,
  playerId: number
): {
  territoryCount: number;
  territoryBonus: number;
  completedSectors: SkeldSector[];
  sectorBonus: number;
  total: number;
} {
  const territoryCount = countPlayerTerritories(territories, playerId);
  const territoryBonus = getTerritoryReinforcements(territoryCount);
  const completedSectors = getControlledSectors(territories, playerId);
  const sectorBonus = completedSectors.reduce((acc, s) => acc + s.bonus, 0);
  return {
    territoryCount,
    territoryBonus,
    completedSectors,
    sectorBonus,
    total: territoryBonus + sectorBonus,
  };
}

export function controlsSecurityCameras(
  territories: Record<string, SkeldTerritoryState>,
  playerId: number
): boolean {
  return (
    territories.security_room?.ownerId === playerId &&
    territories.security_cameras?.ownerId === playerId
  );
}

export function isValidCardSet(cards: SkeldCard[]): boolean {
  if (cards.length !== 3) return false;
  const nonWild = cards.filter((c) => c.icon !== 'sabotage');
  const wildCount = 3 - nonWild.length;
  if (wildCount >= 2) return true;
  if (wildCount === 1) {
    // 1 wild + 2 same OR 2 different -> always valid for either 3-of-a-kind or 1-of-each!
    return true;
  }
  const uniqueIcons = new Set(nonWild.map((c) => c.icon));
  return uniqueIcons.size === 1 || uniqueIcons.size === 3;
}

export function findValidCardSet(cards: SkeldCard[]): SkeldCard[] | null {
  if (cards.length < 3) return null;
  for (let i = 0; i < cards.length - 2; i++) {
    for (let j = i + 1; j < cards.length - 1; j++) {
      for (let k = j + 1; k < cards.length; k++) {
        const tri = [cards[i], cards[j], cards[k]];
        if (isValidCardSet(tri)) return tri;
      }
    }
  }
  return null;
}

export function getAttackTargets(
  state: SkeldGameState,
  fromId: string,
  playerId: number
): Array<{ toId: string; isVent: boolean }> {
  const fromState = state.territories[fromId];
  const fromDef = SKELD_TERRITORY_MAP[fromId];
  if (!fromState || !fromDef || fromState.ownerId !== playerId || fromState.troops < 2) {
    return [];
  }

  const results: Array<{ toId: string; isVent: boolean }> = [];
  const seen = new Set<string>();

  for (const nId of fromDef.neighbors) {
    const nState = state.territories[nId];
    if (nState && nState.ownerId !== playerId) {
      seen.add(nId);
      results.push({ toId: nId, isVent: false });
    }
  }

  if (fromDef.ventLoopId) {
    for (const otherDef of SKELD_TERRITORIES) {
      if (
        otherDef.id !== fromId &&
        otherDef.ventLoopId === fromDef.ventLoopId &&
        !seen.has(otherDef.id)
      ) {
        const oState = state.territories[otherDef.id];
        if (oState && oState.ownerId !== playerId) {
          seen.add(otherDef.id);
          results.push({ toId: otherDef.id, isVent: true });
        }
      }
    }
  }

  return results;
}

export function getFortifyTargets(
  state: SkeldGameState,
  fromId: string,
  playerId: number
): string[] {
  const fromState = state.territories[fromId];
  if (!fromState || fromState.ownerId !== playerId || fromState.troops < 2) {
    return [];
  }

  const visited = new Set<string>([fromId]);
  const queue: string[] = [fromId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDef = SKELD_TERRITORY_MAP[cur];
    if (!curDef) continue;

    for (const nId of curDef.neighbors) {
      if (!visited.has(nId) && state.territories[nId]?.ownerId === playerId) {
        visited.add(nId);
        queue.push(nId);
      }
    }

    if (curDef.ventLoopId) {
      for (const otherDef of SKELD_TERRITORIES) {
        if (
          otherDef.ventLoopId === curDef.ventLoopId &&
          !visited.has(otherDef.id) &&
          state.territories[otherDef.id]?.ownerId === playerId
        ) {
          visited.add(otherDef.id);
          queue.push(otherDef.id);
        }
      }
    }
  }

  visited.delete(fromId);
  return Array.from(visited);
}

function advanceTurnIndex(players: SkeldPlayer[], currentIdx: number): {
  nextIdx: number;
  wrappedRound: boolean;
} {
  const total = players.length;
  for (let step = 1; step <= total; step++) {
    const idx = (currentIdx + step) % total;
    if (!players[idx].eliminated) {
      return {
        nextIdx: idx,
        wrappedRound: currentIdx + step >= total,
      };
    }
  }
  return { nextIdx: currentIdx, wrappedRound: false };
}

function appendLog(log: string[], entry: string): string[] {
  return [entry, ...log].slice(0, 40);
}

export function createSkeldGame(params: {
  mode: SkeldGameMode;
  playerConfigs: SkeldPlayerInput[];
  rules: SkeldRulesConfig;
}): SkeldGameState {
  const count = Math.min(5, Math.max(2, params.playerConfigs.length));
  const startTroops = getStartingTroopsForCount(count);

  const players: SkeldPlayer[] = params.playerConfigs.slice(0, count).map((cfg, idx) => {
    const preset =
      SKELD_CREW_PRESETS.find((p) => p.id === cfg.suitId) ??
      SKELD_CREW_PRESETS[idx % SKELD_CREW_PRESETS.length];
    return {
      id: idx,
      name: cfg.name.trim() || preset.defaultName,
      suitId: preset.id,
      colorHex: preset.colorHex,
      visorHex: preset.visorHex,
      darkHex: preset.darkHex,
      isHuman: cfg.isHuman,
      eliminated: false,
      reserveTroops: startTroops,
      conquestPoints: 0,
      territoriesConqueredTotal: 0,
      cards: [],
      cameraWatchArmed: false,
      cameraWatchUsedRound: 0,
    };
  });

  const territories: Record<string, SkeldTerritoryState> = {};
  for (const t of SKELD_TERRITORIES) {
    territories[t.id] = { ownerId: null, troops: 0 };
  }

  const baseState: SkeldGameState = {
    mode: params.mode,
    rules: { ...params.rules },
    phase: 'CLAIM_TERRITORIES',
    roundNumber: 0,
    players,
    currentTurnIdx: 0,
    territories,
    deck: buildTerritoryDeck(),
    discardPile: [],
    cardSetTradeCount: 0,
    reinforcementsLeft: 0,
    conqueredThisTurn: false,
    ventAttackedPairsThisTurn: [],
    pendingCapture: null,
    lastCombat: null,
    winnerId: null,
    log: [
      `Briefing complete: ${count} crews deployed (${startTroops} Crewmates each). Claim rooms across The Skeld!`,
    ],
  };

  if (params.rules.quickDeploy) {
    return quickAutoSetup(baseState);
  }
  return baseState;
}

export function quickAutoSetup(state: SkeldGameState): SkeldGameState {
  if (state.phase !== 'CLAIM_TERRITORIES' && state.phase !== 'DEPLOY_INITIAL') {
    return state;
  }

  const nextTerritories: Record<string, SkeldTerritoryState> = { ...state.territories };
  const nextPlayers = state.players.map((p) => ({ ...p }));

  const unclaimedIds = shuffle(
    SKELD_TERRITORIES.filter((t) => nextTerritories[t.id].ownerId === null).map(
      (t) => t.id
    )
  );

  let turnIdx = state.currentTurnIdx;
  for (const tid of unclaimedIds) {
    const p = nextPlayers[turnIdx];
    nextTerritories[tid] = { ownerId: p.id, troops: 1 };
    p.reserveTroops = Math.max(0, p.reserveTroops - 1);
    turnIdx = (turnIdx + 1) % nextPlayers.length;
  }

  // Distribute all remaining reserve troops round-robin among each player's owned rooms
  for (const p of nextPlayers) {
    const owned = SKELD_TERRITORIES.filter(
      (t) => nextTerritories[t.id].ownerId === p.id
    ).map((t) => t.id);
    if (owned.length === 0) continue;

    while (p.reserveTroops > 0) {
      const targetId = owned[Math.floor(Math.random() * owned.length)];
      nextTerritories[targetId] = {
        ...nextTerritories[targetId],
        troops: nextTerritories[targetId].troops + 1,
      };
      p.reserveTroops -= 1;
    }
  }

  const first = nextPlayers[0];
  const calc = calculateTurnReinforcements(nextTerritories, first.id);

  return {
    ...state,
    phase: 'REINFORCE',
    roundNumber: 1,
    currentTurnIdx: 0,
    players: nextPlayers,
    territories: nextTerritories,
    reinforcementsLeft: calc.total,
    log: appendLog(
      state.log,
      `Rapid Drop complete! Round 1 begins — ${first.name} receives ${calc.total} Crewmates.`
    ),
  };
}

export function claimTerritory(
  state: SkeldGameState,
  playerId: number,
  territoryId: string
): SkeldGameState {
  if (state.phase !== 'CLAIM_TERRITORIES') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId) return state;

  const tState = state.territories[territoryId];
  const tDef = SKELD_TERRITORY_MAP[territoryId];
  if (!tState || !tDef || tState.ownerId !== null) return state;

  const nextTerritories = {
    ...state.territories,
    [territoryId]: { ownerId: playerId, troops: 1 },
  };
  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, reserveTroops: Math.max(0, p.reserveTroops - 1) }
      : p
  );

  const anyUnclaimed = Object.values(nextTerritories).some((t) => t.ownerId === null);
  const { nextIdx } = advanceTurnIndex(nextPlayers, state.currentTurnIdx);

  if (anyUnclaimed) {
    return {
      ...state,
      players: nextPlayers,
      territories: nextTerritories,
      currentTurnIdx: nextIdx,
      log: appendLog(state.log, `${active.name} claimed ${tDef.name}.`),
    };
  }

  // Check if any player still has reserve troops to deploy
  const totalRemaining = nextPlayers.reduce((sum, p) => sum + p.reserveTroops, 0);
  if (totalRemaining === 0) {
    const first = nextPlayers[0];
    const calc = calculateTurnReinforcements(nextTerritories, first.id);
    return {
      ...state,
      phase: 'REINFORCE',
      roundNumber: 1,
      players: nextPlayers,
      territories: nextTerritories,
      currentTurnIdx: 0,
      reinforcementsLeft: calc.total,
      log: appendLog(
        state.log,
        `All 38 sectors claimed! Round 1 starts: ${first.name} gets ${calc.total} reinforcements.`
      ),
    };
  }

  // Advance to first player who has reserve troops left
  let deployIdx = nextIdx;
  for (let i = 0; i < nextPlayers.length; i++) {
    if (nextPlayers[deployIdx].reserveTroops > 0) break;
    deployIdx = (deployIdx + 1) % nextPlayers.length;
  }

  return {
    ...state,
    phase: 'DEPLOY_INITIAL',
    players: nextPlayers,
    territories: nextTerritories,
    currentTurnIdx: deployIdx,
    log: appendLog(
      state.log,
      `${active.name} claimed ${tDef.name}. All territories claimed — deploy remaining reserves!`
    ),
  };
}

export function deployInitialTroop(
  state: SkeldGameState,
  playerId: number,
  territoryId: string,
  count = 1
): SkeldGameState {
  if (state.phase !== 'DEPLOY_INITIAL') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId || active.reserveTroops <= 0) return state;

  const tState = state.territories[territoryId];
  const tDef = SKELD_TERRITORY_MAP[territoryId];
  if (!tState || !tDef || tState.ownerId !== playerId) return state;

  const deployCount = Math.min(Math.max(1, count), active.reserveTroops);
  const nextTerritories = {
    ...state.territories,
    [territoryId]: { ...tState, troops: tState.troops + deployCount },
  };
  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, reserveTroops: p.reserveTroops - deployCount } : p
  );

  const totalRemaining = nextPlayers.reduce((sum, p) => sum + p.reserveTroops, 0);
  if (totalRemaining === 0) {
    const first = nextPlayers[0];
    const calc = calculateTurnReinforcements(nextTerritories, first.id);
    return {
      ...state,
      phase: 'REINFORCE',
      roundNumber: 1,
      players: nextPlayers,
      territories: nextTerritories,
      currentTurnIdx: 0,
      reinforcementsLeft: calc.total,
      log: appendLog(
        state.log,
        `${active.name} deployed +${deployCount} at ${tDef.name}. Round 1 begins — ${first.name} receives ${calc.total} troops.`
      ),
    };
  }

  let nextIdx = (state.currentTurnIdx + 1) % nextPlayers.length;
  for (let i = 0; i < nextPlayers.length; i++) {
    if (nextPlayers[nextIdx].reserveTroops > 0) break;
    nextIdx = (nextIdx + 1) % nextPlayers.length;
  }

  return {
    ...state,
    players: nextPlayers,
    territories: nextTerritories,
    currentTurnIdx: nextIdx,
    log: appendLog(state.log, `${active.name} reinforced ${tDef.name} (+${deployCount}).`),
  };
}

export function tradeCardSet(
  state: SkeldGameState,
  playerId: number,
  cardIds: string[]
): SkeldGameState {
  if (state.phase !== 'REINFORCE') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId || cardIds.length !== 3) return state;

  const uniqueIds = new Set(cardIds);
  if (uniqueIds.size !== 3) return state;

  const selectedCards = active.cards.filter((c) => uniqueIds.has(c.id));
  if (!isValidCardSet(selectedCards)) return state;

  const bonus = getNextCardSetBonus(state.cardSetTradeCount);
  let nextTerritories = state.territories;
  let territoryMatchNote = '';

  // Classic Risk +2 territory bonus if player owns one of the traded card rooms
  const matchedCard = selectedCards.find(
    (c) => c.territoryId && state.territories[c.territoryId]?.ownerId === playerId
  );
  if (matchedCard?.territoryId) {
    nextTerritories = {
      ...state.territories,
      [matchedCard.territoryId]: {
        ...state.territories[matchedCard.territoryId],
        troops: state.territories[matchedCard.territoryId].troops + 2,
      },
    };
    territoryMatchNote = ` (+2 stationed in ${matchedCard.territoryName})`;
  }

  const nextPlayers = state.players.map((p) =>
    p.id === playerId
      ? { ...p, cards: p.cards.filter((c) => !uniqueIds.has(c.id)) }
      : p
  );

  return {
    ...state,
    players: nextPlayers,
    territories: nextTerritories,
    discardPile: [...state.discardPile, ...selectedCards],
    cardSetTradeCount: state.cardSetTradeCount + 1,
    reinforcementsLeft: state.reinforcementsLeft + bonus,
    log: appendLog(
      state.log,
      `${active.name} traded 3 Territory Cards for +${bonus} Crewmates${territoryMatchNote}.`
    ),
  };
}

export function deployReinforcement(
  state: SkeldGameState,
  playerId: number,
  territoryId: string,
  count = 1
): SkeldGameState {
  if (state.phase !== 'REINFORCE') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId || state.reinforcementsLeft <= 0) return state;
  if (active.cards.length >= 5) return state; // Must trade card set first when holding 5+ cards

  const tState = state.territories[territoryId];
  const tDef = SKELD_TERRITORY_MAP[territoryId];
  if (!tState || !tDef || tState.ownerId !== playerId) return state;

  const deployCount = Math.min(Math.max(1, count), state.reinforcementsLeft);
  const nextTerritories = {
    ...state.territories,
    [territoryId]: { ...tState, troops: tState.troops + deployCount },
  };
  const nextLeft = state.reinforcementsLeft - deployCount;

  return {
    ...state,
    territories: nextTerritories,
    reinforcementsLeft: nextLeft,
    phase: nextLeft === 0 ? 'ATTACK' : 'REINFORCE',
    log: appendLog(
      state.log,
      `${active.name} deployed +${deployCount} Crewmates to ${tDef.name}${
        nextLeft === 0 ? ' — Attack Phase ready.' : '.'
      }`
    ),
  };
}

function rollDiceArray(count: number): number[] {
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(1 + Math.floor(Math.random() * 6));
  }
  return rolls.sort((a, b) => b - a);
}

export function resolveAttackRoll(
  state: SkeldGameState,
  playerId: number,
  fromId: string,
  toId: string,
  requestedDiceCount: number
): SkeldGameState {
  if (state.phase !== 'ATTACK') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId) return state;

  const fromState = state.territories[fromId];
  const toState = state.territories[toId];
  const fromDef = SKELD_TERRITORY_MAP[fromId];
  const toDef = SKELD_TERRITORY_MAP[toId];
  if (!fromState || !toState || !fromDef || !toDef) return state;
  if (fromState.ownerId !== playerId || toState.ownerId === null || toState.ownerId === playerId) {
    return state;
  }
  if (fromState.troops < 2) return state;

  const isAdjacent = fromDef.neighbors.includes(toId);
  const isSameVent =
    Boolean(fromDef.ventLoopId) && fromDef.ventLoopId === toDef.ventLoopId;
  if (!isAdjacent && !isSameVent) return state;

  const isVentAttack = !isAdjacent && isSameVent;
  const defenderPlayer = state.players.find((p) => p.id === toState.ownerId)!;

  // Check Emergency Lockdown (Camera Watch Counter-Play)
  if (
    isVentAttack &&
    defenderPlayer &&
    defenderPlayer.cameraWatchArmed &&
    defenderPlayer.cameraWatchUsedRound < state.roundNumber &&
    controlsSecurityCameras(state.territories, defenderPlayer.id)
  ) {
    const nextPlayers = state.players.map((p) =>
      p.id === defenderPlayer.id
        ? {
            ...p,
            cameraWatchArmed: false,
            cameraWatchUsedRound: state.roundNumber,
          }
        : p
    );

    const combat: SkeldCombatResult = {
      fromId,
      toId,
      attackerId: playerId,
      defenderId: defenderPlayer.id,
      isVentAttack: true,
      ambushApplied: false,
      cameraWatchBlocked: true,
      attackerDice: [],
      attackerRawDice: [],
      defenderDice: [],
      attackerLosses: 0,
      defenderLosses: 0,
      conquered: false,
      conquestBonusAwarded: 0,
      eliminatedPlayerName: null,
    };

    return {
      ...state,
      players: nextPlayers,
      lastCombat: combat,
      log: appendLog(
        state.log,
        `CAMERA WATCH! ${defenderPlayer.name} locked down Security and cancelled ${active.name}'s vent attack into ${toDef.name}!`
      ),
    };
  }

  const maxAttackDice = Math.min(3, fromState.troops - 1);
  const diceCount = Math.min(maxAttackDice, Math.max(1, requestedDiceCount));
  const defDiceCount = Math.min(2, toState.troops);

  const pairKey = `${fromId}->${toId}`;
  const isFirstVentRoll =
    isVentAttack &&
    state.rules.ambushAdvantage &&
    !state.ventAttackedPairsThisTurn.includes(pairKey);

  const attackerRawDice = rollDiceArray(diceCount);
  const attackerDice = [...attackerRawDice];
  if (isFirstVentRoll && attackerDice.length > 0 && attackerDice[0] < 6) {
    attackerDice[0] = Math.min(6, attackerDice[0] + 1);
    attackerDice.sort((a, b) => b - a);
  }
  const defenderDice = rollDiceArray(defDiceCount);

  let attackerLosses = 0;
  let defenderLosses = 0;
  const comparisons = Math.min(attackerDice.length, defenderDice.length);
  for (let i = 0; i < comparisons; i++) {
    if (attackerDice[i] > defenderDice[i]) {
      defenderLosses++;
    } else {
      attackerLosses++;
    }
  }

  const newFromTroops = fromState.troops - attackerLosses;
  const newToTroops = toState.troops - defenderLosses;
  const conquered = newToTroops <= 0;

  let nextTerritories = {
    ...state.territories,
    [fromId]: { ...fromState, troops: newFromTroops },
    [toId]: { ...toState, troops: Math.max(0, newToTroops) },
  };

  const nextVentPairs = isFirstVentRoll
    ? [...state.ventAttackedPairsThisTurn, pairKey]
    : state.ventAttackedPairsThisTurn;

  if (!conquered) {
    const combat: SkeldCombatResult = {
      fromId,
      toId,
      attackerId: playerId,
      defenderId: defenderPlayer.id,
      isVentAttack,
      ambushApplied: isFirstVentRoll,
      cameraWatchBlocked: false,
      attackerDice,
      attackerRawDice,
      defenderDice,
      attackerLosses,
      defenderLosses,
      conquered: false,
      conquestBonusAwarded: 0,
      eliminatedPlayerName: null,
    };

    return {
      ...state,
      territories: nextTerritories,
      ventAttackedPairsThisTurn: nextVentPairs,
      lastCombat: combat,
      log: appendLog(
        state.log,
        `${active.name} attacked ${toDef.name} from ${fromDef.name}${
          isVentAttack ? ' (Vent)' : ''
        }: [${attackerDice.join(',')}] vs [${defenderDice.join(',')}] (${
          defenderLosses > 0 ? `-${defenderLosses} def` : ''
        }${defenderLosses > 0 && attackerLosses > 0 ? ', ' : ''}${
          attackerLosses > 0 ? `-${attackerLosses} atk` : ''
        }).`
      ),
    };
  }

  // Territory conquered!
  const minMove = Math.min(diceCount, newFromTroops - 1);
  const maxMove = Math.max(minMove, newFromTroops - 1);
  const conquestBonusAwarded = state.rules.conquestMode ? toDef.conquestPoints : 0;

  // Move minimum troops in right away; if more can move and player is human, prompt MOVE_CONQUERED
  nextTerritories[fromId] = {
    ...nextTerritories[fromId],
    troops: newFromTroops - minMove,
  };
  nextTerritories[toId] = {
    ownerId: playerId,
    troops: minMove + conquestBonusAwarded,
  };

  // Check if defender is eliminated
  const defenderRemainingTerritories = countPlayerTerritories(
    nextTerritories,
    defenderPlayer.id
  );
  let eliminatedPlayerName: string | null = null;
  let nextPlayers = state.players.map((p) => ({ ...p }));

  if (defenderRemainingTerritories === 0) {
    eliminatedPlayerName = defenderPlayer.name;
    const capturedCards = [...defenderPlayer.cards];
    nextPlayers = nextPlayers.map((p) => {
      if (p.id === defenderPlayer.id) {
        return { ...p, eliminated: true, cards: [], cameraWatchArmed: false };
      }
      if (p.id === playerId) {
        return { ...p, cards: [...p.cards, ...capturedCards] };
      }
      return p;
    });
  }

  nextPlayers = nextPlayers.map((p) =>
    p.id === playerId
      ? {
          ...p,
          conquestPoints: p.conquestPoints + conquestBonusAwarded,
          territoriesConqueredTotal: p.territoriesConqueredTotal + 1,
        }
      : p
  );

  // Check Total Conquest victory (all 38 territories or all other players eliminated)
  const ownedTotal = countPlayerTerritories(nextTerritories, playerId);
  const victory =
    ownedTotal === SKELD_TERRITORIES.length ||
    nextPlayers.filter((p) => !p.eliminated).length <= 1;

  const combat: SkeldCombatResult = {
    fromId,
    toId,
    attackerId: playerId,
    defenderId: defenderPlayer.id,
    isVentAttack,
    ambushApplied: isFirstVentRoll,
    cameraWatchBlocked: false,
    attackerDice,
    attackerRawDice,
    defenderDice,
    attackerLosses,
    defenderLosses,
    conquered: true,
    conquestBonusAwarded,
    eliminatedPlayerName,
  };

  if (victory) {
    return {
      ...state,
      phase: 'GAME_OVER',
      players: nextPlayers,
      territories: nextTerritories,
      ventAttackedPairsThisTurn: nextVentPairs,
      conqueredThisTurn: true,
      pendingCapture: null,
      lastCombat: combat,
      winnerId: playerId,
      log: appendLog(
        state.log,
        `TOTAL CONQUEST! ${active.name} captured ${toDef.name} and claimed all of The Skeld!`
      ),
    };
  }

  // If maxMove > minMove and attacker is human, allow choosing how many extra troops move in
  const needsMoveChoice = active.isHuman && maxMove > minMove;
  if (!active.isHuman && maxMove > minMove) {
    // AI immediately advances most troops when safe
    const extraMove = Math.max(0, Math.floor((maxMove - minMove) * 0.75));
    nextTerritories[fromId] = {
      ...nextTerritories[fromId],
      troops: nextTerritories[fromId].troops - extraMove,
    };
    nextTerritories[toId] = {
      ...nextTerritories[toId],
      troops: nextTerritories[toId].troops + extraMove,
    };
  }

  return {
    ...state,
    phase: needsMoveChoice ? 'MOVE_CONQUERED' : 'ATTACK',
    players: nextPlayers,
    territories: nextTerritories,
    ventAttackedPairsThisTurn: nextVentPairs,
    conqueredThisTurn: true,
    pendingCapture: needsMoveChoice
      ? {
          fromId,
          toId,
          minMove,
          maxMove,
        }
      : null,
    lastCombat: combat,
    log: appendLog(
      state.log,
      `${active.name} captured ${toDef.name}!${
        conquestBonusAwarded > 0 ? ` (+${conquestBonusAwarded} Conquest Bonus)` : ''
      }${eliminatedPlayerName ? ` ${eliminatedPlayerName} eliminated!` : ''}`
    ),
  };
}

export function moveConqueredTroops(
  state: SkeldGameState,
  playerId: number,
  extraMoveTotal: number
): SkeldGameState {
  if (state.phase !== 'MOVE_CONQUERED' || !state.pendingCapture) return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId) return state;

  const { fromId, toId, minMove, maxMove } = state.pendingCapture;
  // Total desired move in [minMove .. maxMove]; minMove was already moved on capture
  const clampedTotal = Math.min(maxMove, Math.max(minMove, extraMoveTotal));
  const delta = clampedTotal - minMove;

  const fromState = state.territories[fromId];
  const toState = state.territories[toId];
  const fromDef = SKELD_TERRITORY_MAP[fromId];
  const toDef = SKELD_TERRITORY_MAP[toId];
  if (!fromState || !toState || !fromDef || !toDef) return state;

  const nextTerritories = {
    ...state.territories,
    [fromId]: { ...fromState, troops: fromState.troops - delta },
    [toId]: { ...toState, troops: toState.troops + delta },
  };

  return {
    ...state,
    phase: 'ATTACK',
    territories: nextTerritories,
    pendingCapture: null,
    log: appendLog(
      state.log,
      `${active.name} advanced ${clampedTotal} Crewmates from ${fromDef.name} into ${toDef.name}.`
    ),
  };
}

export function armCameraWatch(
  state: SkeldGameState,
  playerId: number
): SkeldGameState {
  if (state.phase === 'GAME_OVER') return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return state;
  if (!controlsSecurityCameras(state.territories, playerId)) return state;
  if (player.cameraWatchUsedRound >= state.roundNumber && !player.cameraWatchArmed) {
    return state;
  }

  const nextArmed = !player.cameraWatchArmed;
  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, cameraWatchArmed: nextArmed } : p
  );

  return {
    ...state,
    players: nextPlayers,
    log: appendLog(
      state.log,
      `${player.name} ${
        nextArmed ? 'armed Camera Watch (Security Lockdown ready)' : 'disarmed Camera Watch'
      }.`
    ),
  };
}

export function fortifyTroops(
  state: SkeldGameState,
  playerId: number,
  fromId: string,
  toId: string,
  amount: number
): SkeldGameState {
  if (state.phase !== 'FORTIFY') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId) return state;

  const reachable = getFortifyTargets(state, fromId, playerId);
  if (!reachable.includes(toId)) return state;

  const fromState = state.territories[fromId];
  const toState = state.territories[toId];
  const fromDef = SKELD_TERRITORY_MAP[fromId];
  const toDef = SKELD_TERRITORY_MAP[toId];
  if (!fromState || !toState || !fromDef || !toDef || fromState.troops < 2) {
    return state;
  }

  const moved = Math.min(fromState.troops - 1, Math.max(1, amount));
  const nextTerritories = {
    ...state.territories,
    [fromId]: { ...fromState, troops: fromState.troops - moved },
    [toId]: { ...toState, troops: toState.troops + moved },
  };

  return finishSkeldTurn({
    ...state,
    territories: nextTerritories,
    log: appendLog(
      state.log,
      `${active.name} fortified ${toDef.name} with +${moved} Crewmates from ${fromDef.name}.`
    ),
  });
}

function finishSkeldTurn(state: SkeldGameState): SkeldGameState {
  const active = getActiveSkeldPlayer(state);
  let nextDeck = [...state.deck];
  let nextDiscard = [...state.discardPile];
  let nextPlayers = state.players.map((p) => ({ ...p }));
  let cardNote = '';

  if (state.conqueredThisTurn) {
    if (nextDeck.length === 0 && nextDiscard.length > 0) {
      nextDeck = shuffle(nextDiscard);
      nextDiscard = [];
    }
    if (nextDeck.length > 0) {
      const drawn = nextDeck[0];
      nextDeck = nextDeck.slice(1);
      nextPlayers = nextPlayers.map((p) =>
        p.id === active.id ? { ...p, cards: [...p.cards, drawn] } : p
      );
      cardNote = ' Drew 1 Territory Card.';
    }
  }

  const { nextIdx, wrappedRound } = advanceTurnIndex(nextPlayers, state.currentTurnIdx);
  const nextRound = wrappedRound ? state.roundNumber + 1 : state.roundNumber;
  const nextPlayer = nextPlayers[nextIdx];
  const calc = calculateTurnReinforcements(state.territories, nextPlayer.id);

  // Auto-arm Camera Watch notification check not forced; stays player choice
  return {
    ...state,
    phase: 'REINFORCE',
    roundNumber: nextRound,
    currentTurnIdx: nextIdx,
    players: nextPlayers,
    deck: nextDeck,
    discardPile: nextDiscard,
    reinforcementsLeft: calc.total,
    conqueredThisTurn: false,
    ventAttackedPairsThisTurn: [],
    pendingCapture: null,
    log: appendLog(
      state.log,
      `${active.name} ended turn.${cardNote} ${nextPlayer.name} receives ${calc.total} Crewmates.`
    ),
  };
}

export function endSkeldPhaseOrTurn(
  state: SkeldGameState,
  playerId: number
): SkeldGameState {
  const active = getActiveSkeldPlayer(state);
  if (active.id !== playerId) return state;

  if (state.phase === 'ATTACK') {
    return {
      ...state,
      phase: 'FORTIFY',
      log: appendLog(state.log, `${active.name} entered Fortify Phase.`),
    };
  }

  if (state.phase === 'FORTIFY') {
    return finishSkeldTurn(state);
  }

  return state;
}

export function toggleConquestMode(state: SkeldGameState): SkeldGameState {
  const nextVal = !state.rules.conquestMode;
  return {
    ...state,
    rules: {
      ...state.rules,
      conquestMode: nextVal,
    },
    log: appendLog(
      state.log,
      `Rules [R] toggled: ${
        nextVal
          ? 'Conquest Points Mode ON (+1/+2/+3 capture bonuses active).'
          : 'Classic Standard Risk Mode ON (Conquest badges hidden).'
      }`
    ),
  };
}

export function stepSkeldAi(state: SkeldGameState): SkeldGameState {
  if (state.phase === 'GAME_OVER') return state;
  const active = getActiveSkeldPlayer(state);
  if (active.isHuman) return state;

  // Claiming Phase: pick high-conquest rooms or rooms adjacent to owned rooms / completing sectors
  if (state.phase === 'CLAIM_TERRITORIES') {
    const unclaimed = SKELD_TERRITORIES.filter(
      (t) => state.territories[t.id].ownerId === null
    );
    if (unclaimed.length === 0) return state;

    let best = unclaimed[0];
    let bestScore = -999;
    for (const t of unclaimed) {
      let score = t.conquestPoints * 3;
      const ownedNeighbors = t.neighbors.filter(
        (nid) => state.territories[nid].ownerId === active.id
      ).length;
      score += ownedNeighbors * 2.5;
      if (t.ventLoopId) score += 1.5;
      score += Math.random() * 1.4;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return claimTerritory(state, active.id, best.id);
  }

  // Deploy Initial Reserves: place on border rooms (next to enemies)
  if (state.phase === 'DEPLOY_INITIAL') {
    const owned = SKELD_TERRITORIES.filter(
      (t) => state.territories[t.id].ownerId === active.id
    );
    if (owned.length === 0) return state;
    const borderRooms = owned.filter((t) =>
      t.neighbors.some((nid) => state.territories[nid].ownerId !== active.id)
    );
    const pool = borderRooms.length > 0 ? borderRooms : owned;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const stepAmt = Math.min(3, active.reserveTroops);
    return deployInitialTroop(state, active.id, pick.id, stepAmt);
  }

  // Phase 1: Reinforcements
  if (state.phase === 'REINFORCE') {
    // Trade cards if valid (mandatory >= 5, eager >= 3)
    const set = findValidCardSet(active.cards);
    if (set && (active.cards.length >= 5 || Math.random() < 0.75)) {
      return tradeCardSet(
        state,
        active.id,
        set.map((c) => c.id)
      );
    }

    const owned = SKELD_TERRITORIES.filter(
      (t) => state.territories[t.id].ownerId === active.id
    );
    if (owned.length === 0) return state;

    // Pick frontline territory with best conquest opportunity
    let target = owned[0];
    let bestScore = -999;
    for (const t of owned) {
      const enemies = getAttackTargets(
        {
          ...state,
          territories: {
            ...state.territories,
            [t.id]: { ...state.territories[t.id], troops: 99 },
          },
        },
        t.id,
        active.id
      );
      if (enemies.length === 0) continue;
      const weakestEnemy = Math.min(
        ...enemies.map((e) => state.territories[e.toId].troops)
      );
      const myTroops = state.territories[t.id].troops;
      const score = enemies.length * 1.2 + (myTroops - weakestEnemy) + (t.ventLoopId ? 1.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        target = t;
      }
    }

    // Also arm Camera Watch if bot controls Security Room & Security Cameras
    let nextState = state;
    if (
      controlsSecurityCameras(state.territories, active.id) &&
      !active.cameraWatchArmed &&
      active.cameraWatchUsedRound < state.roundNumber
    ) {
      nextState = armCameraWatch(state, active.id);
    }

    return deployReinforcement(
      nextState,
      active.id,
      target.id,
      nextState.reinforcementsLeft
    );
  }

  // Phase 2: Attack & Conquest
  if (state.phase === 'ATTACK') {
    let bestMove: { fromId: string; toId: string; score: number } | null = null;
    for (const t of SKELD_TERRITORIES) {
      const ts = state.territories[t.id];
      if (ts.ownerId !== active.id || ts.troops < 3) continue;
      const targets = getAttackTargets(state, t.id, active.id);
      for (const tgt of targets) {
        const enemyTroops = state.territories[tgt.toId].troops;
        const ratio = ts.troops / Math.max(1, enemyTroops);
        if (ratio >= 1.35 || (ts.troops >= 4 && enemyTroops === 1)) {
          const toDef = SKELD_TERRITORY_MAP[tgt.toId];
          const score =
            ratio * 4 +
            (tgt.isVent ? 2 : 0) +
            (state.rules.conquestMode ? toDef.conquestPoints * 1.5 : 0);
          if (!bestMove || score > bestMove.score) {
            bestMove = { fromId: t.id, toId: tgt.toId, score };
          }
        }
      }
    }

    if (bestMove) {
      const fromTroops = state.territories[bestMove.fromId].troops;
      return resolveAttackRoll(
        state,
        active.id,
        bestMove.fromId,
        bestMove.toId,
        Math.min(3, fromTroops - 1)
      );
    }

    return endSkeldPhaseOrTurn(state, active.id);
  }

  // Phase 3: Fortify (move excess inland troops to frontline border)
  if (state.phase === 'FORTIFY') {
    const owned = SKELD_TERRITORIES.filter(
      (t) => state.territories[t.id].ownerId === active.id
    );
    const interior = owned
      .filter((t) => {
        const ts = state.territories[t.id];
        if (ts.troops < 2) return false;
        return t.neighbors.every((nid) => state.territories[nid].ownerId === active.id);
      })
      .sort((a, b) => state.territories[b.id].troops - state.territories[a.id].troops);

    if (interior.length > 0) {
      const src = interior[0];
      const reachable = getFortifyTargets(state, src.id, active.id);
      const frontline = reachable.filter((rid) =>
        SKELD_TERRITORY_MAP[rid]?.neighbors.some(
          (nid) => state.territories[nid].ownerId !== active.id
        )
      );
      if (frontline.length > 0) {
        const dest = frontline[0];
        return fortifyTroops(
          state,
          active.id,
          src.id,
          dest,
          state.territories[src.id].troops - 1
        );
      }
    }

    return endSkeldPhaseOrTurn(state, active.id);
  }

  return state;
}
