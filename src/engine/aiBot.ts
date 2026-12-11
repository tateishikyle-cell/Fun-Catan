import { BUILD_COSTS, NUMBER_PIPS, RESOURCE_LIST, TERRAIN_META } from '../constants/gameData.ts';
import type { GameState, PlayerResources, ResourceType, TradeOffer } from '../types/game.ts';
import {
  bankTrade,
  buildRoad,
  buildVillage,
  buyDecree,
  discardBanditCards,
  endTurn,
  getActivePlayer,
  getPlayerVP,
  getTradeRate,
  getValidBaronHexes,
  getValidCitadelVertices,
  getValidRoadEdges,
  getValidStrongholdVertices,
  getValidVillageVertices,
  hasResources,
  moveBaronToHex,
  pillageOpponent,
  placeSetupRoad,
  placeSetupVillage,
  playDecree,
  resolveBountifulHarvest,
  resolveRoyalTax,
  rollDiceForTurn,
  rollTurnOrder,
  totalResources,
  upgradeCitadel,
  upgradeStronghold,
} from './gameEngine.ts';

function scoreVertex(state: GameState, vertexId: string): number {
  const v = state.vertices[vertexId];
  if (!v) return 0;

  let score = 0;
  const seenResources = new Set<ResourceType>();
  v.hexIds.forEach((hid) => {
    const hex = state.hexes.find((h) => h.id === hid);
    if (!hex) return;
    if (hex.numberToken && hex.revealed) {
      score += NUMBER_PIPS[hex.numberToken] || 1;
    } else if (!hex.revealed) {
      score += 2.5; // Unknown fog tile baseline
    }
    const res = TERRAIN_META[hex.terrain].resource;
    if (res) {
      if (!seenResources.has(res)) {
        seenResources.add(res);
        score += 1.5; // Resource diversity bonus
      }
    }
  });

  if (v.port) score += 1.4;
  return score;
}

export function evaluateAiTrade(state: GameState, offer: TradeOffer): boolean {
  const ai = state.players.find((p) => p.id === offer.toPlayerId);
  const sender = state.players.find((p) => p.id === offer.fromPlayerId);
  if (!ai || !sender) return false;
  if (!hasResources(ai.resources, offer.request)) return false;

  const senderVP = getPlayerVP(sender, state.vertices, false);
  const offerCount = totalResources(offer.offer);
  const requestCount = totalResources(offer.request);

  // Refuse if sender is about to win unless offering generous surplus
  if (senderVP >= 9 && offerCount <= requestCount) return false;

  // Score resources gained vs lost
  let gainScore = 0;
  let loseScore = 0;
  RESOURCE_LIST.forEach((r) => {
    const scarcity = ai.resources[r] === 0 ? 1.5 : ai.resources[r] >= 3 ? 0.7 : 1.0;
    gainScore += offer.offer[r] * scarcity;
    loseScore += offer.request[r] * (ai.resources[r] <= 1 ? 1.4 : 0.9);
  });

  return gainScore >= loseScore * 0.95;
}

export function stepAiTurn(state: GameState): GameState {
  if (state.phase === 'GAME_OVER' || state.phase === 'TITLE_MENU') return state;

  if (state.phase === 'TURN_ORDER_ROLL') {
    return rollTurnOrder(state);
  }

  if (state.phase === 'DISCARD_BANDIT') {
    const pid = state.discardQueue[0];
    const p = state.players.find((pl) => pl.id === pid);
    if (!p || p.isHuman) return state;

    const toDiscardCount = Math.floor(totalResources(p.resources) / 2);
    const discard: PlayerResources = {
      timber: 0,
      brick: 0,
      wool: 0,
      grain: 0,
      iron: 0,
    };
    let left = toDiscardCount;
    // Discard most abundant cards first
    while (left > 0) {
      const sorted = [...RESOURCE_LIST].sort(
        (a, b) => (p.resources[b] - discard[b]) - (p.resources[a] - discard[a])
      );
      const pick = sorted[0];
      if (p.resources[pick] - discard[pick] <= 0) break;
      discard[pick] += 1;
      left -= 1;
    }
    return discardBanditCards(state, pid, discard);
  }

  const active = getActivePlayer(state);
  if (active.isHuman) return state;

  if (state.phase === 'SETUP_PLACE_VILLAGE') {
    const valid = getValidVillageVertices(state, active.id, true);
    if (valid.length === 0) return state;
    const best = [...valid].sort(
      (a, b) => scoreVertex(state, b) - scoreVertex(state, a)
    )[0];
    return placeSetupVillage(state, active.id, best);
  }

  if (state.phase === 'SETUP_PLACE_ROAD') {
    const valid = getValidRoadEdges(state, active.id, state.lastPlacedVillageId);
    if (valid.length === 0) return state;
    const best = [...valid].sort((a, b) => {
      const ea = state.edges[a];
      const eb = state.edges[b];
      const va = ea.v1 === state.lastPlacedVillageId ? ea.v2 : ea.v1;
      const vb = eb.v1 === state.lastPlacedVillageId ? eb.v2 : eb.v1;
      return scoreVertex(state, vb) - scoreVertex(state, va);
    })[0];
    return placeSetupRoad(state, active.id, best);
  }

  if (state.phase === 'ROLL_DICE') {
    return rollDiceForTurn(state, active.id);
  }

  if (state.phase === 'MOVE_BARON') {
    const validHexes = getValidBaronHexes(state);
    if (validHexes.length === 0) return state;

    const scored = validHexes
      .map((hid) => {
        const hex = state.hexes.find((h) => h.id === hid)!;
        let oppScore = 0;
        let selfPenalty = 0;
        Object.values(state.vertices).forEach((v) => {
          if (v.building && v.hexIds.includes(hid)) {
            const weight = v.building.type === 'village' ? 1 : 2;
            if (v.building.ownerId === active.id) {
              selfPenalty += weight * 6;
            } else {
              const opp = state.players.find((p) => p.id === v.building!.ownerId)!;
              const oppVP = getPlayerVP(opp, state.vertices, false);
              oppScore += weight * (2 + oppVP * 0.5);
            }
          }
        });
        const pip = hex.numberToken ? NUMBER_PIPS[hex.numberToken] || 1 : 0;
        return { hid, score: oppScore * (1 + pip * 0.2) - selfPenalty };
      })
      .sort((a, b) => b.score - a.score);

    return moveBaronToHex(state, active.id, scored[0].hid);
  }

  if (state.phase === 'PILLAGE_PLAYER') {
    const bestVictim = [...state.pillageCandidates].sort((a, b) => {
      const pa = state.players.find((p) => p.id === a)!;
      const pb = state.players.find((p) => p.id === b)!;
      return (
        getPlayerVP(pb, state.vertices, false) -
        getPlayerVP(pa, state.vertices, false)
      );
    })[0];
    return pillageOpponent(state, active.id, bestVictim);
  }

  if (
    state.phase === 'DECREE_HIGHWAY_ROAD_1' ||
    state.phase === 'DECREE_HIGHWAY_ROAD_2'
  ) {
    const valid = getValidRoadEdges(state, active.id, null);
    if (valid.length === 0) return state;
    return buildRoad(state, active.id, valid[0]);
  }

  if (state.phase === 'DECREE_BOUNTIFUL_HARVEST') {
    // Pick 2 scarce resources useful for Stronghold or Village
    const sorted = [...RESOURCE_LIST]
      .filter((r) => state.supply[r] > 0)
      .sort((a, b) => active.resources[a] - active.resources[b]);
    const p1 = sorted[0] ?? 'grain';
    const p2 = sorted[1] ?? p1;
    return resolveBountifulHarvest(state, active.id, [p1, p2]);
  }

  if (state.phase === 'DECREE_ROYAL_TAX') {
    // Pick resource most held by opponents
    const totals: Record<ResourceType, number> = {
      timber: 0,
      brick: 0,
      wool: 0,
      grain: 0,
      iron: 0,
    };
    state.players.forEach((p) => {
      if (p.id === active.id) return;
      RESOURCE_LIST.forEach((r) => {
        totals[r] += p.resources[r];
      });
    });
    const bestRes = [...RESOURCE_LIST].sort((a, b) => totals[b] - totals[a])[0];
    return resolveRoyalTax(state, active.id, bestRes);
  }

  if (state.phase === 'PLAY_PHASE') {
    // 1. Play Paladin if Baron is currently blocking active player's hex
    if (!state.decreePlayedThisTurn) {
      const baronBlockingSelf = Object.values(state.vertices).some(
        (v) =>
          v.building?.ownerId === active.id &&
          v.hexIds.includes(state.baronHexId)
      );
      const paladin = active.decrees.find(
        (d) =>
          d.type === 'paladin' &&
          !d.played &&
          d.boughtOnTurn < state.turnNumber
      );
      if (paladin && (baronBlockingSelf || active.playedPaladins === 2)) {
        return playDecree(state, active.id, paladin.id);
      }

      const harvestCard = active.decrees.find(
        (d) =>
          d.type === 'bountiful_harvest' &&
          !d.played &&
          d.boughtOnTurn < state.turnNumber
      );
      if (harvestCard) {
        return playDecree(state, active.id, harvestCard.id);
      }

      const taxCard = active.decrees.find(
        (d) =>
          d.type === 'royal_tax' &&
          !d.played &&
          d.boughtOnTurn < state.turnNumber
      );
      if (taxCard) {
        return playDecree(state, active.id, taxCard.id);
      }
    }

    // 2. Upgrade Citadel if Grand Citadel enabled & affordable
    const citadelSpots = getValidCitadelVertices(state, active.id);
    if (
      citadelSpots.length > 0 &&
      hasResources(active.resources, BUILD_COSTS.citadel)
    ) {
      return upgradeCitadel(state, active.id, citadelSpots[0]);
    }

    // 3. Upgrade Stronghold if affordable
    const strongholdSpots = getValidStrongholdVertices(state, active.id);
    if (
      strongholdSpots.length > 0 &&
      hasResources(active.resources, BUILD_COSTS.stronghold)
    ) {
      const best = [...strongholdSpots].sort(
        (a, b) => scoreVertex(state, b) - scoreVertex(state, a)
      )[0];
      return upgradeStronghold(state, active.id, best);
    }

    // 4. Build Village if affordable
    const villageSpots = getValidVillageVertices(state, active.id, false);
    if (
      villageSpots.length > 0 &&
      hasResources(active.resources, BUILD_COSTS.village)
    ) {
      const best = [...villageSpots].sort(
        (a, b) => scoreVertex(state, b) - scoreVertex(state, a)
      )[0];
      return buildVillage(state, active.id, best);
    }

    // 5. Build Road to expand if < 2 village spots open or chasing Longest Road
    const roadSpots = getValidRoadEdges(state, active.id, null);
    if (
      roadSpots.length > 0 &&
      hasResources(active.resources, BUILD_COSTS.road) &&
      (villageSpots.length === 0 || active.roadLength >= 4)
    ) {
      return buildRoad(state, active.id, roadSpots[0]);
    }

    // 6. Bank / Harbor trade if sitting on surplus of a single resource (avoid 7+ hand risk)
    for (const give of RESOURCE_LIST) {
      const rate = getTradeRate(active.id, give, state.vertices);
      if (active.resources[give] >= rate + 1 || (totalResources(active.resources) >= 7 && active.resources[give] >= rate)) {
        const needed = [...RESOURCE_LIST]
          .filter((r) => r !== give && state.supply[r] > 0)
          .sort((a, b) => active.resources[a] - active.resources[b])[0];
        if (needed) {
          return bankTrade(state, active.id, give, needed);
        }
      }
    }

    // 7. Buy Decree if affordable and deck has cards
    if (
      state.decreeDeck.length > 0 &&
      hasResources(active.resources, BUILD_COSTS.decree)
    ) {
      return buyDecree(state, active.id);
    }

    // 8. End turn
    return endTurn(state, active.id);
  }

  return state;
}
