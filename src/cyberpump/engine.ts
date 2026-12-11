import {
  ARCHIVE_ACCESS_CARDS,
  AVATAR_TOKENS,
  BOARD_SPACES,
  GROUP_META,
  SYSTEM_GLITCH_CARDS,
} from './boardData.ts';
import type {
  AvatarTokenId,
  ColorGroup,
  CyberCardDef,
  CyberGameState,
  CyberLogEntry,
  CyberPlayer,
  CyberTradeOffer,
  OwnedSectorState,
} from './types.ts';

export interface CyberPlayerInput {
  name: string;
  avatar: AvatarTokenId;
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

function addLog(
  logs: CyberLogEntry[],
  turn: number,
  text: string,
  tone: CyberLogEntry['tone'] = 'normal'
): CyberLogEntry[] {
  return [
    {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      turn,
      text,
      tone,
    },
    ...logs,
  ].slice(0, 70);
}

export function getActiveCyberPlayer(state: CyberGameState): CyberPlayer {
  return state.players[state.currentTurnIdx] ?? state.players[0];
}

export function ownsFullGroup(
  playerId: number,
  group: ColorGroup,
  sectors: Record<number, OwnedSectorState>
): boolean {
  const members = GROUP_META[group].members;
  return members.every((idx) => sectors[idx]?.ownerId === playerId);
}

export function groupHasMortgaged(
  group: ColorGroup,
  sectors: Record<number, OwnedSectorState>
): boolean {
  return GROUP_META[group].members.some((idx) => sectors[idx]?.mortgaged);
}

export function groupHasUpgrades(
  group: ColorGroup,
  sectors: Record<number, OwnedSectorState>
): boolean {
  return GROUP_META[group].members.some((idx) => (sectors[idx]?.level ?? 0) > 0);
}

export function calculateRent(
  spaceIndex: number,
  diceSum: number,
  sectors: Record<number, OwnedSectorState>,
  doubleTransit = false,
  tenXUtility = false
): number {
  const space = BOARD_SPACES[spaceIndex];
  const owned = sectors[spaceIndex];
  if (!owned || owned.mortgaged) return 0;

  if (space.kind === 'property' && space.rents && space.group) {
    if (owned.level === 0 && ownsFullGroup(owned.ownerId, space.group, sectors)) {
      return space.rents[0] * 2;
    }
    return space.rents[owned.level] ?? space.rents[0];
  }

  if (space.kind === 'transit' && space.rents) {
    const count = GROUP_META.transit.members.filter(
      (idx) => sectors[idx]?.ownerId === owned.ownerId && !sectors[idx]?.mortgaged
    ).length;
    const base = space.rents[Math.max(0, count - 1)] ?? 25;
    return doubleTransit ? base * 2 : base;
  }

  if (space.kind === 'utility') {
    if (tenXUtility) return diceSum * 10;
    const count = GROUP_META.utility.members.filter(
      (idx) => sectors[idx]?.ownerId === owned.ownerId && !sectors[idx]?.mortgaged
    ).length;
    return diceSum * (count >= 2 ? 10 : 4);
  }

  return 0;
}

export function getPlayerNetWorth(
  player: CyberPlayer,
  sectors: Record<number, OwnedSectorState>
): number {
  let worth = player.credits;
  Object.entries(sectors).forEach(([idxStr, sec]) => {
    if (sec.ownerId !== player.id) return;
    const space = BOARD_SPACES[Number(idxStr)];
    const price = space.price ?? 0;
    worth += sec.mortgaged ? Math.floor(price / 2) : price;
    if (sec.level > 0 && space.upgradeCost) {
      worth += sec.level * space.upgradeCost;
    }
  });
  return worth;
}

export function createCyberGame(params: {
  mode: 'vs_ai' | 'hotseat';
  playerConfigs: CyberPlayerInput[];
}): CyberGameState {
  const players: CyberPlayer[] = params.playerConfigs.map((cfg, idx) => {
    const tokenMeta =
      AVATAR_TOKENS.find((t) => t.id === cfg.avatar) ??
      AVATAR_TOKENS[idx % AVATAR_TOKENS.length];
    return {
      id: idx,
      name: cfg.name.trim() || tokenMeta.defaultCorp,
      corpTitle: tokenMeta.label,
      avatar: tokenMeta.id,
      colorHex: tokenMeta.colorHex,
      isHuman: cfg.isHuman,
      credits: 1500,
      position: 0,
      inDetention: false,
      detentionTurns: 0,
      rootkitCards: 0,
      doublesStreak: 0,
      bankrupt: false,
    };
  });

  return {
    phase: 'PRE_ROLL',
    mode: params.mode,
    turnNumber: 1,
    players,
    currentTurnIdx: 0,
    sectors: {},
    glitchDeck: shuffle(SYSTEM_GLITCH_CARDS.map((c) => c.id)),
    archiveDeck: shuffle(ARCHIVE_ACCESS_CARDS.map((c) => c.id)),
    lastDice: null,
    pendingRollAgain: false,
    drawnCard: null,
    auction: null,
    debt: null,
    pendingTrade: null,
    winnerId: null,
    logs: [
      {
        id: 'cyber_init',
        turn: 1,
        text: `Grid online. ${players[0].name} opens the Metropolis 2099 markets with ₡1,500.`,
        tone: 'normal',
      },
    ],
  };
}

function checkWinner(state: CyberGameState): CyberGameState {
  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    const winner = alive[0];
    return {
      ...state,
      phase: 'GAME_OVER',
      winnerId: winner.id,
      pendingRollAgain: false,
      auction: null,
      debt: null,
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${winner.name} holds sole monopoly over Metropolis 2099!`,
        'victory'
      ),
    };
  }
  return state;
}

function chargePlayer(
  state: CyberGameState,
  debtorId: number,
  creditorId: number | null,
  amount: number,
  resumePhase: 'PRE_ROLL' | 'POST_ROLL',
  reason: string
): CyberGameState {
  if (amount <= 0) {
    return { ...state, phase: resumePhase };
  }
  const debtor = state.players.find((p) => p.id === debtorId)!;
  if (debtor.credits >= amount) {
    const nextPlayers = state.players.map((p) => {
      if (p.id === debtorId) return { ...p, credits: p.credits - amount };
      if (creditorId !== null && p.id === creditorId) {
        return { ...p, credits: p.credits + amount };
      }
      return p;
    });
    const targetName =
      creditorId !== null
        ? state.players.find((p) => p.id === creditorId)?.name ?? 'Rival'
        : 'Central Bank';
    return {
      ...state,
      players: nextPlayers,
      phase: resumePhase,
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${debtor.name} paid ₡${amount} to ${targetName} (${reason}).`,
        'credit'
      ),
    };
  }

  return {
    ...state,
    phase: 'DEBT_RESOLUTION',
    debt: { debtorId, creditorId, amount, resumePhase },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${debtor.name} lacks ₡${amount} (${reason}) — liquidate sectors or declare bankruptcy.`,
      'detention'
    ),
  };
}

function findCard(id: string): CyberCardDef | undefined {
  return (
    SYSTEM_GLITCH_CARDS.find((c) => c.id === id) ??
    ARCHIVE_ACCESS_CARDS.find((c) => c.id === id)
  );
}

function resolveSpaceLanding(
  state: CyberGameState,
  playerId: number,
  diceSum: number,
  options: { doubleTransit?: boolean; tenXUtility?: boolean } = {}
): CyberGameState {
  const player = state.players.find((p) => p.id === playerId)!;
  const space = BOARD_SPACES[player.position];

  if (space.kind === 'go' || space.kind === 'free_charging' || space.kind === 'detention') {
    return { ...state, phase: 'POST_ROLL' };
  }

  if (space.kind === 'go_to_detention') {
    const nextPlayers = state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            position: 10,
            inDetention: true,
            detentionTurns: 0,
            doublesStreak: 0,
          }
        : p
    );
    return {
      ...state,
      players: nextPlayers,
      pendingRollAgain: false,
      phase: 'POST_ROLL',
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${player.name} was flagged by ICE and locked in Cyber Detention!`,
        'detention'
      ),
    };
  }

  if (space.kind === 'tax') {
    const tax = space.taxAmount ?? 100;
    return chargePlayer(state, playerId, null, tax, 'POST_ROLL', space.name);
  }

  if (
    space.kind === 'property' ||
    space.kind === 'transit' ||
    space.kind === 'utility'
  ) {
    const owned = state.sectors[space.index];
    if (!owned) {
      return {
        ...state,
        phase: 'BUY_OR_AUCTION',
      };
    }
    if (owned.ownerId === playerId || owned.mortgaged) {
      return { ...state, phase: 'POST_ROLL' };
    }
    const rent = calculateRent(
      space.index,
      diceSum,
      state.sectors,
      options.doubleTransit,
      options.tenXUtility
    );
    return chargePlayer(
      state,
      playerId,
      owned.ownerId,
      rent,
      'POST_ROLL',
      `Data Rent at ${space.name}`
    );
  }

  // System Glitch or Archive Access
  if (space.kind === 'glitch' || space.kind === 'archive') {
    const isGlitch = space.kind === 'glitch';
    const deck = isGlitch ? state.glitchDeck : state.archiveDeck;
    const [cardId, ...rest] = deck;
    const card = findCard(cardId);
    if (!card) return { ...state, phase: 'POST_ROLL' };

    const nextDeck =
      card.effect.type === 'rootkit_bypass' ? rest : [...rest, cardId];

    let nextState: CyberGameState = {
      ...state,
      glitchDeck: isGlitch ? nextDeck : state.glitchDeck,
      archiveDeck: !isGlitch ? nextDeck : state.archiveDeck,
      drawnCard: card,
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${player.name} drew ${isGlitch ? 'System Glitch' : 'Archive Access'}: "${card.title}" — ${card.description}`,
        'glitch'
      ),
    };

    const eff = card.effect;
    if (eff.type === 'cash') {
      if (eff.delta >= 0) {
        nextState = {
          ...nextState,
          players: nextState.players.map((p) =>
            p.id === playerId ? { ...p, credits: p.credits + eff.delta } : p
          ),
          phase: 'POST_ROLL',
        };
        return nextState;
      }
      return chargePlayer(
        nextState,
        playerId,
        null,
        Math.abs(eff.delta),
        'POST_ROLL',
        card.title
      );
    }

    if (eff.type === 'rootkit_bypass') {
      return {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId ? { ...p, rootkitCards: p.rootkitCards + 1 } : p
        ),
        phase: 'POST_ROLL',
      };
    }

    if (eff.type === 'go_to_detention') {
      return {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                position: 10,
                inDetention: true,
                detentionTurns: 0,
                doublesStreak: 0,
              }
            : p
        ),
        pendingRollAgain: false,
        phase: 'POST_ROLL',
      };
    }

    if (eff.type === 'advance_to') {
      const passedGo = eff.collectGo && eff.spaceIndex < player.position;
      const bonus = passedGo || eff.spaceIndex === 0 ? 200 : 0;
      const updatedPlayers = nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              position: eff.spaceIndex,
              credits: p.credits + (eff.spaceIndex === 0 && !eff.collectGo ? 0 : bonus),
            }
          : p
      );
      return resolveSpaceLanding(
        { ...nextState, players: updatedPlayers },
        playerId,
        diceSum
      );
    }

    if (eff.type === 'move_rel') {
      const newPos = (player.position + eff.delta + 40) % 40;
      const updatedPlayers = nextState.players.map((p) =>
        p.id === playerId ? { ...p, position: newPos } : p
      );
      return resolveSpaceLanding(
        { ...nextState, players: updatedPlayers },
        playerId,
        diceSum
      );
    }

    if (eff.type === 'advance_nearest') {
      const candidates =
        eff.kind === 'transit' ? GROUP_META.transit.members : GROUP_META.utility.members;
      const target =
        candidates.find((idx) => idx > player.position) ?? candidates[0];
      const passedGo = target < player.position;
      const updatedPlayers = nextState.players.map((p) =>
        p.id === playerId
          ? { ...p, position: target, credits: p.credits + (passedGo ? 200 : 0) }
          : p
      );
      const utilRoll =
        eff.kind === 'utility'
          ? Math.floor(Math.random() * 6) + 1 + (Math.floor(Math.random() * 6) + 1)
          : diceSum;
      return resolveSpaceLanding(
        { ...nextState, players: updatedPlayers },
        playerId,
        utilRoll,
        {
          doubleTransit: eff.kind === 'transit',
          tenXUtility: eff.kind === 'utility',
        }
      );
    }

    if (eff.type === 'repairs') {
      let cost = 0;
      Object.values(nextState.sectors).forEach((sec) => {
        if (sec.ownerId !== playerId) return;
        if (sec.level === 5) cost += eff.perMainframe;
        else cost += sec.level * eff.perNode;
      });
      return chargePlayer(nextState, playerId, null, cost, 'POST_ROLL', card.title);
    }

    if (eff.type === 'each_player') {
      const rivals = nextState.players.filter((p) => !p.bankrupt && p.id !== playerId);
      if (eff.deltaFromEach > 0) {
        const gain = rivals.length * eff.deltaFromEach;
        const updated = nextState.players.map((p) => {
          if (p.id === playerId) return { ...p, credits: p.credits + gain };
          if (!p.bankrupt) return { ...p, credits: Math.max(0, p.credits - eff.deltaFromEach) };
          return p;
        });
        return { ...nextState, players: updated, phase: 'POST_ROLL' };
      } else {
        const perRival = Math.abs(eff.deltaFromEach);
        const totalPay = rivals.length * perRival;
        if (player.credits >= totalPay) {
          const updated = nextState.players.map((p) => {
            if (p.id === playerId) return { ...p, credits: p.credits - totalPay };
            if (!p.bankrupt) return { ...p, credits: p.credits + perRival };
            return p;
          });
          return { ...nextState, players: updated, phase: 'POST_ROLL' };
        }
        return chargePlayer(
          nextState,
          playerId,
          null,
          totalPay,
          'POST_ROLL',
          card.title
        );
      }
    }
  }

  return { ...state, phase: 'POST_ROLL' };
}

export function payDetentionOverride(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'PRE_ROLL') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId || !active.inDetention || active.credits < 50) {
    return state;
  }
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId
        ? { ...p, credits: p.credits - 50, inDetention: false, detentionTurns: 0 }
        : p
    ),
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${active.name} paid ₡50 Firewall Override Fee to exit Cyber Detention.`,
      'detention'
    ),
  };
}

export function useRootkitBypass(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'PRE_ROLL') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId || !active.inDetention || active.rootkitCards <= 0) {
    return state;
  }
  const hasGlitchCard = !state.glitchDeck.includes('sg_7');
  const nextGlitch = hasGlitchCard
    ? [...state.glitchDeck, 'sg_7']
    : state.glitchDeck;
  const nextArchive = !hasGlitchCard
    ? [...state.archiveDeck, 'aa_5']
    : state.archiveDeck;

  return {
    ...state,
    glitchDeck: nextGlitch,
    archiveDeck: nextArchive,
    players: state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            rootkitCards: p.rootkitCards - 1,
            inDetention: false,
            detentionTurns: 0,
          }
        : p
    ),
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${active.name} deployed a Rootkit Admin Bypass to escape Cyber Detention!`,
      'glitch'
    ),
  };
}

export function rollCyberDice(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'PRE_ROLL') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId) return state;

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  const isDoubles = d1 === d2;

  let nextState: CyberGameState = {
    ...state,
    lastDice: [d1, d2],
    drawnCard: null,
  };

  if (active.inDetention) {
    if (isDoubles) {
      const newPos = (active.position + sum) % 40;
      nextState = {
        ...nextState,
        pendingRollAgain: false,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                position: newPos,
                inDetention: false,
                detentionTurns: 0,
                doublesStreak: 0,
              }
            : p
        ),
        logs: addLog(
          nextState.logs,
          state.turnNumber,
          `${active.name} rolled doubles (${d1}+${d2}=${sum}) to break free from Cyber Detention!`,
          'detention'
        ),
      };
      return resolveSpaceLanding(nextState, playerId, sum);
    }

    if (active.detentionTurns >= 2) {
      // 3rd failed roll: must pay ₡50 and advance
      const newPos = (active.position + sum) % 40;
      const updated = {
        ...nextState,
        pendingRollAgain: false,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, position: newPos, inDetention: false, detentionTurns: 0 }
            : p
        ),
        logs: addLog(
          nextState.logs,
          state.turnNumber,
          `${active.name} rolled ${d1}+${d2}=${sum} on final Detention turn and must pay ₡50 Override Fee.`,
          'detention'
        ),
      };
      if (active.credits >= 50) {
        const paid = {
          ...updated,
          players: updated.players.map((p) =>
            p.id === playerId ? { ...p, credits: p.credits - 50 } : p
          ),
        };
        return resolveSpaceLanding(paid, playerId, sum);
      }
      return chargePlayer(updated, playerId, null, 50, 'POST_ROLL', 'Firewall Override Fee');
    }

    return {
      ...nextState,
      pendingRollAgain: false,
      players: nextState.players.map((p) =>
        p.id === playerId ? { ...p, detentionTurns: p.detentionTurns + 1 } : p
      ),
      phase: 'POST_ROLL',
      logs: addLog(
        nextState.logs,
        state.turnNumber,
        `${active.name} rolled ${d1}+${d2}=${sum} — remains in Cyber Detention.`,
        'detention'
      ),
    };
  }

  // Normal movement
  const nextStreak = isDoubles ? active.doublesStreak + 1 : 0;
  if (nextStreak >= 3) {
    return {
      ...nextState,
      pendingRollAgain: false,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              position: 10,
              inDetention: true,
              detentionTurns: 0,
              doublesStreak: 0,
            }
          : p
      ),
      phase: 'POST_ROLL',
      logs: addLog(
        nextState.logs,
        state.turnNumber,
        `${active.name} rolled 3 consecutive doubles (${d1}+${d2}) — system crash! Sent to Cyber Detention.`,
        'detention'
      ),
    };
  }

  const newPos = (active.position + sum) % 40;
  const passedGo = newPos < active.position;
  const goBonus = passedGo ? 200 : 0;

  let logs = addLog(
    nextState.logs,
    state.turnNumber,
    `${active.name} rolled ${d1}+${d2}=${sum}${isDoubles ? ' (Doubles!)' : ''} -> ${BOARD_SPACES[newPos].name}.${
      passedGo ? ' (+₡200 GO UBI)' : ''
    }`,
    passedGo ? 'credit' : 'normal'
  );

  nextState = {
    ...nextState,
    pendingRollAgain: isDoubles,
    players: nextState.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            position: newPos,
            credits: p.credits + goBonus,
            doublesStreak: nextStreak,
          }
        : p
    ),
    logs,
  };

  return resolveSpaceLanding(nextState, playerId, sum);
}

export function buyLandedSector(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'BUY_OR_AUCTION') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId) return state;

  const space = BOARD_SPACES[active.position];
  const price = space.price ?? 0;
  if (state.sectors[space.index] || active.credits < price) return state;

  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId ? { ...p, credits: p.credits - price } : p
    ),
    sectors: {
      ...state.sectors,
      [space.index]: { ownerId: playerId, level: 0, mortgaged: false },
    },
    phase: 'POST_ROLL',
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${active.name} acquired ${space.name} for ₡${price}.`,
      'credit'
    ),
  };
}

export function startSectorAuction(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'BUY_OR_AUCTION') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId) return state;

  const space = BOARD_SPACES[active.position];
  return {
    ...state,
    phase: 'AUCTION',
    auction: {
      spaceIndex: space.index,
      currentBid: 10,
      highestBidderId: null,
      activeBidderIdx: state.currentTurnIdx,
      passedPlayerIds: [],
    },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `Central Bank opened auction for ${space.name} (starting at ₡10).`,
      'normal'
    ),
  };
}

function advanceAuctionBidder(
  state: CyberGameState,
  passedIds: number[],
  fromIdx: number
): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    const candidate = state.players[idx];
    if (!candidate.bankrupt && !passedIds.includes(candidate.id)) {
      return idx;
    }
  }
  return fromIdx;
}

export function placeAuctionBid(
  state: CyberGameState,
  bidderId: number,
  amount: number
): CyberGameState {
  if (state.phase !== 'AUCTION' || !state.auction) return state;
  const auction = state.auction;
  const currentBidder = state.players[auction.activeBidderIdx];
  if (currentBidder.id !== bidderId) return state;

  const minNext = auction.highestBidderId === null ? 10 : auction.currentBid + 10;
  if (amount < minNext || currentBidder.credits < amount) return state;

  const aliveCount = state.players.filter((p) => !p.bankrupt).length;
  if (auction.passedPlayerIds.length >= aliveCount - 1) {
    // Sole remaining bidder wins immediately
    const space = BOARD_SPACES[auction.spaceIndex];
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === bidderId ? { ...p, credits: p.credits - amount } : p
      ),
      sectors: {
        ...state.sectors,
        [auction.spaceIndex]: { ownerId: bidderId, level: 0, mortgaged: false },
      },
      auction: null,
      phase: 'POST_ROLL',
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${currentBidder.name} won ${space.name} at auction for ₡${amount}.`,
        'credit'
      ),
    };
  }

  const nextIdx = advanceAuctionBidder(
    state,
    auction.passedPlayerIds,
    auction.activeBidderIdx
  );

  return {
    ...state,
    auction: {
      ...auction,
      currentBid: amount,
      highestBidderId: bidderId,
      activeBidderIdx: nextIdx,
    },
  };
}

export function passAuctionBid(
  state: CyberGameState,
  bidderId: number
): CyberGameState {
  if (state.phase !== 'AUCTION' || !state.auction) return state;
  const auction = state.auction;
  const currentBidder = state.players[auction.activeBidderIdx];
  if (currentBidder.id !== bidderId) return state;

  const nextPassed = [...auction.passedPlayerIds, bidderId];
  const remaining = state.players.filter(
    (p) => !p.bankrupt && !nextPassed.includes(p.id)
  );

  if (
    remaining.length === 0 ||
    (remaining.length === 1 && auction.highestBidderId !== null)
  ) {
    if (auction.highestBidderId !== null) {
      const winner = state.players.find((p) => p.id === auction.highestBidderId)!;
      const space = BOARD_SPACES[auction.spaceIndex];
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === winner.id
            ? { ...p, credits: p.credits - auction.currentBid }
            : p
        ),
        sectors: {
          ...state.sectors,
          [auction.spaceIndex]: {
            ownerId: winner.id,
            level: 0,
            mortgaged: false,
          },
        },
        auction: null,
        phase: 'POST_ROLL',
        logs: addLog(
          state.logs,
          state.turnNumber,
          `${winner.name} won ${space.name} at auction for ₡${auction.currentBid}.`,
          'credit'
        ),
      };
    }

    return {
      ...state,
      auction: null,
      phase: 'POST_ROLL',
      logs: addLog(
        state.logs,
        state.turnNumber,
        `Auction closed with no bids for ${BOARD_SPACES[auction.spaceIndex].name}.`,
        'normal'
      ),
    };
  }

  const nextIdx = advanceAuctionBidder(
    state,
    nextPassed,
    auction.activeBidderIdx
  );

  return {
    ...state,
    auction: {
      ...auction,
      passedPlayerIds: nextPassed,
      activeBidderIdx: nextIdx,
    },
  };
}

export function canUpgradeSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (space.kind !== 'property' || !space.group || !space.upgradeCost) return false;
  const sec = state.sectors[spaceIndex];
  if (!sec || sec.ownerId !== playerId || sec.mortgaged || sec.level >= 5) {
    return false;
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.credits < space.upgradeCost) return false;
  if (!ownsFullGroup(playerId, space.group, state.sectors)) return false;
  if (groupHasMortgaged(space.group, state.sectors)) return false;

  const minLevel = Math.min(
    ...GROUP_META[space.group].members.map(
      (idx) => state.sectors[idx]?.level ?? 0
    )
  );
  return sec.level <= minLevel;
}

export function upgradeSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): CyberGameState {
  if (!canUpgradeSector(state, playerId, spaceIndex)) return state;
  const space = BOARD_SPACES[spaceIndex];
  const cost = space.upgradeCost!;
  const sec = state.sectors[spaceIndex];
  const nextLevel = sec.level + 1;
  const player = state.players.find((p) => p.id === playerId)!;

  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId ? { ...p, credits: p.credits - cost } : p
    ),
    sectors: {
      ...state.sectors,
      [spaceIndex]: { ...sec, level: nextLevel },
    },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${player.name} deployed ${
        nextLevel === 5 ? 'an AI Mainframe' : `Data Node ${nextLevel}`
      } on ${space.name} (-₡${cost}).`,
      'upgrade'
    ),
  };
}

export function canDowngradeSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (space.kind !== 'property' || !space.group || !space.upgradeCost) return false;
  const sec = state.sectors[spaceIndex];
  if (!sec || sec.ownerId !== playerId || sec.level <= 0) return false;
  const maxLevel = Math.max(
    ...GROUP_META[space.group].members.map(
      (idx) => state.sectors[idx]?.level ?? 0
    )
  );
  return sec.level >= maxLevel;
}

export function downgradeSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): CyberGameState {
  if (!canDowngradeSector(state, playerId, spaceIndex)) return state;
  const space = BOARD_SPACES[spaceIndex];
  const refund = Math.floor(space.upgradeCost! / 2);
  const sec = state.sectors[spaceIndex];
  const player = state.players.find((p) => p.id === playerId)!;

  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId ? { ...p, credits: p.credits + refund } : p
    ),
    sectors: {
      ...state.sectors,
      [spaceIndex]: { ...sec, level: sec.level - 1 },
    },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${player.name} salvaged hardware from ${space.name} (+₡${refund}).`,
      'credit'
    ),
  };
}

export function mortgageSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): CyberGameState {
  const space = BOARD_SPACES[spaceIndex];
  const sec = state.sectors[spaceIndex];
  if (!sec || sec.ownerId !== playerId || sec.mortgaged) return state;
  if (space.group && groupHasUpgrades(space.group, state.sectors)) return state;

  const value = Math.floor((space.price ?? 0) / 2);
  const player = state.players.find((p) => p.id === playerId)!;

  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId ? { ...p, credits: p.credits + value } : p
    ),
    sectors: {
      ...state.sectors,
      [spaceIndex]: { ...sec, mortgaged: true },
    },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${player.name} liquidated ${space.name} for ₡${value}.`,
      'credit'
    ),
  };
}

export function unmortgageSector(
  state: CyberGameState,
  playerId: number,
  spaceIndex: number
): CyberGameState {
  const space = BOARD_SPACES[spaceIndex];
  const sec = state.sectors[spaceIndex];
  if (!sec || sec.ownerId !== playerId || !sec.mortgaged) return state;
  const cost = Math.ceil(((space.price ?? 0) / 2) * 1.1);
  const player = state.players.find((p) => p.id === playerId)!;
  if (player.credits < cost) return state;

  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId ? { ...p, credits: p.credits - cost } : p
    ),
    sectors: {
      ...state.sectors,
      [spaceIndex]: { ...sec, mortgaged: false },
    },
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${player.name} restored ${space.name} online (-₡${cost}).`,
      'upgrade'
    ),
  };
}

export function settleDebt(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'DEBT_RESOLUTION' || !state.debt) return state;
  if (state.debt.debtorId !== playerId) return state;
  const debtor = state.players.find((p) => p.id === playerId)!;
  if (debtor.credits < state.debt.amount) return state;

  const { creditorId, amount, resumePhase } = state.debt;
  const nextPlayers = state.players.map((p) => {
    if (p.id === debtorIdOr(debtor.id)) {
      return { ...p, credits: p.credits - amount };
    }
    if (creditorId !== null && p.id === creditorId) {
      return { ...p, credits: p.credits + amount };
    }
    return p;
  });

  function debtorIdOr(id: number) {
    return id;
  }

  return {
    ...state,
    players: nextPlayers,
    debt: null,
    phase: resumePhase,
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${debtor.name} cleared ₡${amount} debt.`,
      'credit'
    ),
  };
}

export function declareBankruptcy(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'DEBT_RESOLUTION' || !state.debt) return state;
  if (state.debt.debtorId !== playerId) return state;

  const debtor = state.players.find((p) => p.id === playerId)!;
  const creditorId = state.debt.creditorId;

  const nextSectors: Record<number, OwnedSectorState> = {};
  Object.entries(state.sectors).forEach(([idxStr, sec]) => {
    const idx = Number(idxStr);
    if (sec.ownerId !== playerId) {
      nextSectors[idx] = sec;
    } else if (creditorId !== null) {
      nextSectors[idx] = { ...sec, ownerId: creditorId, level: 0 };
    }
  });

  const nextPlayers = state.players.map((p) => {
    if (p.id === playerId) {
      return {
        ...p,
        bankrupt: true,
        credits: 0,
        rootkitCards: 0,
      };
    }
    if (creditorId !== null && p.id === creditorId) {
      return {
        ...p,
        credits: p.credits + debtor.credits,
        rootkitCards: p.rootkitCards + debtor.rootkitCards,
      };
    }
    return p;
  });

  // Advance turn if debtor was active
  let nextTurnIdx = state.currentTurnIdx;
  if (getActiveCyberPlayer(state).id === playerId) {
    for (let s = 1; s <= nextPlayers.length; s++) {
      const idx = (state.currentTurnIdx + s) % nextPlayers.length;
      if (!nextPlayers[idx].bankrupt) {
        nextTurnIdx = idx;
        break;
      }
    }
  }

  const nextState: CyberGameState = {
    ...state,
    players: nextPlayers,
    sectors: nextSectors,
    debt: null,
    pendingRollAgain: false,
    currentTurnIdx: nextTurnIdx,
    phase: getActiveCyberPlayer(state).id === playerId ? 'PRE_ROLL' : state.debt.resumePhase,
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${debtor.name} declared BANKRUPTCY and exited Metropolis 2099!`,
      'detention'
    ),
  };

  return checkWinner(nextState);
}

export function proposeCyberTrade(
  state: CyberGameState,
  offer: CyberTradeOffer
): CyberGameState {
  if (state.phase === 'GAME_OVER' || state.phase === 'AUCTION') return state;
  const fromP = state.players.find((p) => p.id === offer.fromPlayerId);
  const toP = state.players.find((p) => p.id === offer.toPlayerId);
  if (!fromP || !toP || fromP.bankrupt || toP.bankrupt) return state;
  if (fromP.credits < offer.offerCredits || toP.credits < offer.requestCredits) {
    return state;
  }
  const validOfferSpaces = offer.offerSpaces.every((idx) => {
    const sec = state.sectors[idx];
    const space = BOARD_SPACES[idx];
    return (
      sec?.ownerId === fromP.id &&
      (!space.group || !groupHasUpgrades(space.group, state.sectors))
    );
  });
  const validReqSpaces = offer.requestSpaces.every((idx) => {
    const sec = state.sectors[idx];
    const space = BOARD_SPACES[idx];
    return (
      sec?.ownerId === toP.id &&
      (!space.group || !groupHasUpgrades(space.group, state.sectors))
    );
  });
  if (!validOfferSpaces || !validReqSpaces) return state;

  return {
    ...state,
    pendingTrade: offer,
  };
}

export function resolveCyberTrade(
  state: CyberGameState,
  responderId: number,
  accept: boolean
): CyberGameState {
  if (!state.pendingTrade) return state;
  const tr = state.pendingTrade;
  if (tr.toPlayerId !== responderId) return state;

  const fromP = state.players.find((p) => p.id === tr.fromPlayerId)!;
  const toP = state.players.find((p) => p.id === tr.toPlayerId)!;

  if (!accept) {
    return {
      ...state,
      pendingTrade: null,
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${toP.name} declined ${fromP.name}'s syndicate deal.`,
        'normal'
      ),
    };
  }

  const nextSectors = { ...state.sectors };
  tr.offerSpaces.forEach((idx) => {
    if (nextSectors[idx]) nextSectors[idx] = { ...nextSectors[idx], ownerId: toP.id };
  });
  tr.requestSpaces.forEach((idx) => {
    if (nextSectors[idx]) nextSectors[idx] = { ...nextSectors[idx], ownerId: fromP.id };
  });

  const nextPlayers = state.players.map((p) => {
    if (p.id === fromP.id) {
      return {
        ...p,
        credits: p.credits - tr.offerCredits + tr.requestCredits,
        rootkitCards: p.rootkitCards - tr.offerRootkits + tr.requestRootkits,
      };
    }
    if (p.id === toP.id) {
      return {
        ...p,
        credits: p.credits - tr.requestCredits + tr.offerCredits,
        rootkitCards: p.rootkitCards - tr.requestRootkits + tr.offerRootkits,
      };
    }
    return p;
  });

  return {
    ...state,
    players: nextPlayers,
    sectors: nextSectors,
    pendingTrade: null,
    logs: addLog(
      state.logs,
      state.turnNumber,
      `${fromP.name} & ${toP.name} closed a corporate asset trade.`,
      'credit'
    ),
  };
}

export function evaluateCyberAiTrade(
  state: CyberGameState,
  tr: CyberTradeOffer
): boolean {
  const ai = state.players.find((p) => p.id === tr.toPlayerId);
  if (!ai || ai.isHuman) return false;

  const scoreAssets = (credits: number, spaces: number[], rootkits: number) => {
    let val = credits + rootkits * 45;
    spaces.forEach((idx) => {
      val += (BOARD_SPACES[idx].price ?? 100) * 1.15;
    });
    return val;
  };

  const gain = scoreAssets(tr.offerCredits, tr.offerSpaces, tr.offerRootkits);
  const lose = scoreAssets(tr.requestCredits, tr.requestSpaces, tr.requestRootkits);

  // Guard against giving away a sector that completes a color group easily
  const givesMonopoly = tr.requestSpaces.some((idx) => {
    const g = BOARD_SPACES[idx].group;
    if (!g || g === 'transit' || g === 'utility') return false;
    const fromOwned = GROUP_META[g].members.filter(
      (m) => state.sectors[m]?.ownerId === tr.fromPlayerId
    ).length;
    return fromOwned >= GROUP_META[g].members.length - 1;
  });

  if (givesMonopoly && gain < lose * 1.45) return false;
  return gain >= lose * 1.05;
}

export function endCyberTurn(
  state: CyberGameState,
  playerId: number
): CyberGameState {
  if (state.phase !== 'POST_ROLL') return state;
  const active = getActiveCyberPlayer(state);
  if (active.id !== playerId) return state;

  if (state.pendingRollAgain && !active.inDetention) {
    return {
      ...state,
      phase: 'PRE_ROLL',
      pendingRollAgain: false,
      drawnCard: null,
      logs: addLog(
        state.logs,
        state.turnNumber,
        `${active.name} rolls again for Doubles!`,
        'normal'
      ),
    };
  }

  let nextIdx = state.currentTurnIdx;
  let wrapped = false;
  for (let s = 1; s <= state.players.length; s++) {
    const cand = (state.currentTurnIdx + s) % state.players.length;
    if (cand <= state.currentTurnIdx) wrapped = true;
    if (!state.players[cand].bankrupt) {
      nextIdx = cand;
      break;
    }
  }

  const nextTurnNum = wrapped ? state.turnNumber + 1 : state.turnNumber;
  const nextP = state.players[nextIdx];

  return {
    ...state,
    currentTurnIdx: nextIdx,
    turnNumber: nextTurnNum,
    phase: 'PRE_ROLL',
    pendingRollAgain: false,
    drawnCard: null,
    logs: addLog(
      state.logs,
      nextTurnNum,
      `Turn ${nextTurnNum}: ${nextP.name}'s turn.`,
      'normal'
    ),
  };
}

export function stepCyberAi(state: CyberGameState): CyberGameState {
  if (state.phase === 'GAME_OVER') return state;

  if (state.phase === 'AUCTION' && state.auction) {
    const bidder = state.players[state.auction.activeBidderIdx];
    if (bidder.isHuman) return state;

    const space = BOARD_SPACES[state.auction.spaceIndex];
    const maxWilling = Math.min(
      bidder.credits - 40,
      Math.floor((space.price ?? 100) * 1.1)
    );
    const nextMin =
      state.auction.highestBidderId === null ? 10 : state.auction.currentBid + 10;
    if (nextMin <= maxWilling) {
      return placeAuctionBid(state, bidder.id, nextMin);
    }
    return passAuctionBid(state, bidder.id);
  }

  if (state.phase === 'DEBT_RESOLUTION' && state.debt) {
    const debtor = state.players.find((p) => p.id === state.debt!.debtorId)!;
    if (debtor.isHuman) return state;

    if (debtor.credits >= state.debt.amount) {
      return settleDebt(state, debtor.id);
    }

    // Try downgrading nodes first
    for (const idxStr of Object.keys(state.sectors)) {
      const idx = Number(idxStr);
      if (canDowngradeSector(state, debtor.id, idx)) {
        return downgradeSector(state, debtor.id, idx);
      }
    }
    // Try mortgaging sectors
    for (const idxStr of Object.keys(state.sectors)) {
      const idx = Number(idxStr);
      const sec = state.sectors[idx];
      const sp = BOARD_SPACES[idx];
      if (
        sec.ownerId === debtor.id &&
        !sec.mortgaged &&
        (!sp.group || !groupHasUpgrades(sp.group, state.sectors))
      ) {
        return mortgageSector(state, debtor.id, idx);
      }
    }
    return declareBankruptcy(state, debtor.id);
  }

  const active = getActiveCyberPlayer(state);
  if (active.isHuman || active.bankrupt) return state;

  if (state.phase === 'PRE_ROLL') {
    if (active.inDetention) {
      if (active.rootkitCards > 0) {
        return useRootkitBypass(state, active.id);
      }
      if (active.credits >= 250 && state.turnNumber > 6) {
        return payDetentionOverride(state, active.id);
      }
    }
    return rollCyberDice(state, active.id);
  }

  if (state.phase === 'BUY_OR_AUCTION') {
    const space = BOARD_SPACES[active.position];
    const price = space.price ?? 0;
    if (active.credits >= price + 60 || active.credits >= price * 1.15) {
      return buyLandedSector(state, active.id);
    }
    return startSectorAuction(state, active.id);
  }

  if (state.phase === 'POST_ROLL') {
    // Unmortgage if flush
    for (const idxStr of Object.keys(state.sectors)) {
      const idx = Number(idxStr);
      const sec = state.sectors[idx];
      if (sec.ownerId === active.id && sec.mortgaged) {
        const cost = Math.ceil(((BOARD_SPACES[idx].price ?? 0) / 2) * 1.1);
        if (active.credits >= cost + 220) {
          return unmortgageSector(state, active.id, idx);
        }
      }
    }

    // Upgrade Data Nodes / Mainframes evenly if flush
    for (const space of BOARD_SPACES) {
      if (
        canUpgradeSector(state, active.id, space.index) &&
        active.credits >= (space.upgradeCost ?? 100) + 240
      ) {
        return upgradeSector(state, active.id, space.index);
      }
    }

    return endCyberTurn(state, active.id);
  }

  return state;
}
