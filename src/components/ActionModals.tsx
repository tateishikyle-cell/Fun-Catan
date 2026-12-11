import React, { useState } from 'react';
import { EMPTY_RESOURCES, RESOURCE_LIST, RESOURCE_META } from '../constants/gameData.ts';
import {
  getActivePlayer,
  getPlayerVP,
  getTradeRate,
  hasResources,
  totalResources,
} from '../engine/gameEngine.ts';
import type { GameState, PlayerResources, ResourceType, TradeOffer } from '../types/game.ts';
import { ResourceIcon } from './ResourceIcon.tsx';

export const DiscardBanditModal: React.FC<{
  state: GameState;
  playerId: number;
  onDiscard: (discard: PlayerResources) => void;
}> = ({ state, playerId, onDiscard }) => {
  const player = state.players.find((p) => p.id === playerId)!;
  const total = totalResources(player.resources);
  const required = Math.floor(total / 2);
  const [discard, setDiscard] = useState<PlayerResources>({ ...EMPTY_RESOURCES });
  const selected = totalResources(discard);

  const adjust = (res: ResourceType, delta: number) => {
    setDiscard((prev) => {
      const nextVal = prev[res] + delta;
      if (nextVal < 0 || nextVal > player.resources[res]) return prev;
      if (delta > 0 && totalResources(prev) >= required) return prev;
      return { ...prev, [res]: nextVal };
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-md parchment-sheet p-6 text-[#281b10]">
        <p className="text-xs font-bold text-[#8e2320] mb-1">
          Rolling a 7 · Bandit Ambush
        </p>
        <h2 className="text-xl font-bold text-[#24170c] mb-1.5">
          {player.name}, Surrender {required} Cards
        </h2>
        <p className="text-sm text-[#4f3a24] mb-4">
          You hold {total} resource cards. Select {required} cards to forfeit ({selected}/{required}).
        </p>

        <div className="space-y-2 mb-5">
          {RESOURCE_LIST.map((res) => (
            <div
              key={res}
              className="flex items-center justify-between p-2 rounded parchment-inset"
            >
              <div className="flex items-center gap-2.5">
                <ResourceIcon type={res} size={20} />
                <div>
                  <p className="text-sm font-bold text-[#24170c]">
                    {RESOURCE_META[res].label}
                  </p>
                  <p className="text-xs text-[#5c4328]">
                    In hand: <span className="font-mono-tabular">{player.resources[res]}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjust(res, -1)}
                  disabled={discard[res] <= 0}
                  className="w-8 h-8 rounded bg-[#e1cca1] border border-[#6e5232] text-[#24170c] font-bold disabled:opacity-35 cursor-pointer"
                >
                  -
                </button>
                <span className="w-6 text-center font-mono-tabular text-sm font-bold">
                  {discard[res]}
                </span>
                <button
                  type="button"
                  onClick={() => adjust(res, 1)}
                  disabled={
                    discard[res] >= player.resources[res] || selected >= required
                  }
                  className="w-8 h-8 rounded bg-[#e1cca1] border border-[#6e5232] text-[#24170c] font-bold disabled:opacity-35 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={selected !== required}
          onClick={() => onDiscard(discard)}
          className="w-full py-2.5 rounded wax-button disabled:opacity-40 font-bold text-sm cursor-pointer"
        >
          Surrender {selected}/{required} Cards
        </button>
      </div>
    </div>
  );
};

export const PillageModal: React.FC<{
  state: GameState;
  onPillage: (victimId: number) => void;
}> = ({ state, onPillage }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-md parchment-sheet p-6 text-[#281b10]">
        <p className="text-xs font-bold text-[#8e2320] mb-1">Outlaw Baron</p>
        <h2 className="text-xl font-bold text-[#24170c] mb-1.5">
          Choose a Rival to Pillage
        </h2>
        <p className="text-sm text-[#4f3a24] mb-4">
          Select an adjacent lord or lady to steal 1 random resource card from their hand.
        </p>
        <div className="space-y-2.5">
          {state.pillageCandidates.map((pid) => {
            const p = state.players.find((pl) => pl.id === pid)!;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => onPillage(pid)}
                className="w-full flex items-center justify-between p-3 rounded parchment-inset hover:bg-[#fff9ea] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={p.portraitUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-sm object-cover border border-[#3c2917]"
                  />
                  <div className="text-left">
                    <p className="text-sm font-bold text-[#24170c]">{p.name}</p>
                    <p className="text-xs text-[#5c4328]">
                      {totalResources(p.resources)} cards in hand
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#8e2320]">Steal 1</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const BountifulHarvestModal: React.FC<{
  state: GameState;
  onConfirm: (picks: [ResourceType, ResourceType]) => void;
}> = ({ state, onConfirm }) => {
  const [pick1, setPick1] = useState<ResourceType>('grain');
  const [pick2, setPick2] = useState<ResourceType>('iron');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-md parchment-sheet p-6 text-[#281b10]">
        <p className="text-xs font-bold text-[#8e2320] mb-1">Royal Decree</p>
        <h2 className="text-xl font-bold text-[#24170c] mb-1.5">
          Bountiful Harvest
        </h2>
        <p className="text-sm text-[#4f3a24] mb-4">
          Claim any 2 resource cards directly from the realm supply.
        </p>

        <div className="space-y-4 mb-5">
          {[
            { label: 'First Resource', value: pick1, set: setPick1 },
            { label: 'Second Resource', value: pick2, set: setPick2 },
          ].map((slot, idx) => (
            <div key={idx}>
              <p className="text-xs font-bold text-[#5c4328] mb-1.5">{slot.label}</p>
              <div className="grid grid-cols-5 gap-1.5">
                {RESOURCE_LIST.map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={state.supply[r] <= 0}
                    onClick={() => slot.set(r)}
                    className={`flex flex-col items-center gap-1 p-2 rounded border text-xs font-bold cursor-pointer ${
                      slot.value === r ? 'brass-button' : 'parchment-inset text-[#4b3621]'
                    } disabled:opacity-35`}
                  >
                    <ResourceIcon type={r} size={18} />
                    <span className="text-[11px]">{RESOURCE_META[r].label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onConfirm([pick1, pick2])}
          className="w-full py-2.5 rounded wax-button font-bold text-sm cursor-pointer"
        >
          Claim Resources
        </button>
      </div>
    </div>
  );
};

export const RoyalTaxModal: React.FC<{
  onConfirm: (resource: ResourceType) => void;
}> = ({ onConfirm }) => {
  const [selected, setSelected] = useState<ResourceType>('iron');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-md parchment-sheet p-6 text-[#281b10]">
        <p className="text-xs font-bold text-[#8e2320] mb-1">Royal Decree</p>
        <h2 className="text-xl font-bold text-[#24170c] mb-1.5">Royal Tax</h2>
        <p className="text-sm text-[#4f3a24] mb-4">
          Name 1 resource type. Every rival lord and lady must surrender all cards of that resource to you.
        </p>

        <div className="grid grid-cols-5 gap-1.5 mb-5">
          {RESOURCE_LIST.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelected(r)}
              className={`flex flex-col items-center gap-1 p-2.5 rounded border text-xs font-bold cursor-pointer ${
                selected === r ? 'brass-button' : 'parchment-inset text-[#4b3621]'
              }`}
            >
              <ResourceIcon type={r} size={20} />
              <span className="text-[11px]">{RESOURCE_META[r].label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onConfirm(selected)}
          className="w-full py-2.5 rounded wax-button font-bold text-sm cursor-pointer"
        >
          Collect All {RESOURCE_META[selected].label}
        </button>
      </div>
    </div>
  );
};

export const TradeModal: React.FC<{
  open: boolean;
  state: GameState;
  playerId: number;
  onClose: () => void;
  onBankTrade: (give: ResourceType, receive: ResourceType) => void;
  onProposeTrade: (offer: TradeOffer) => void;
}> = ({ open, state, playerId, onClose, onBankTrade, onProposeTrade }) => {
  const [tab, setTab] = useState<'guild' | 'barter'>('guild');
  const [giveRes, setGiveRes] = useState<ResourceType>('timber');
  const [receiveRes, setReceiveRes] = useState<ResourceType>('brick');

  const rivals = state.players.filter((p) => p.id !== playerId);
  const [targetId, setTargetId] = useState<number>(rivals[0]?.id ?? 0);
  const [offerMap, setOfferMap] = useState<PlayerResources>({ ...EMPTY_RESOURCES });
  const [requestMap, setRequestMap] = useState<PlayerResources>({ ...EMPTY_RESOURCES });

  if (!open) return null;

  const player = state.players.find((p) => p.id === playerId)!;
  const targetPlayer = state.players.find((p) => p.id === targetId) ?? rivals[0];
  const rate = getTradeRate(playerId, giveRes, state.vertices);
  const canGuildTrade =
    giveRes !== receiveRes &&
    player.resources[giveRes] >= rate &&
    state.supply[receiveRes] >= 1;

  const canSendBarter =
    targetPlayer &&
    totalResources(offerMap) > 0 &&
    totalResources(requestMap) > 0 &&
    hasResources(player.resources, offerMap) &&
    hasResources(targetPlayer.resources, requestMap);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-xl rounded-md parchment-sheet p-6 text-[#281b10]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-[#24170c]">
            Trade &amp; Barter
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold text-[#8e2320] hover:text-[#661714] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="flex gap-1.5 p-1 rounded bg-[#dec99b] border border-[#6e5232] mb-5">
          <button
            type="button"
            onClick={() => setTab('guild')}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded cursor-pointer ${
              tab === 'guild' ? 'wax-button' : 'text-[#3b2918]'
            }`}
          >
            Merchant Guild &amp; Harbors
          </button>
          <button
            type="button"
            onClick={() => setTab('barter')}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded cursor-pointer ${
              tab === 'barter' ? 'wax-button' : 'text-[#3b2918]'
            }`}
          >
            Player Barter
          </button>
        </div>

        {tab === 'guild' ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-[#5c4328] mb-2">
                Give ({rate}:1 rate based on your Harbor Docks)
              </p>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_LIST.map((r) => {
                  const rRate = getTradeRate(playerId, r, state.vertices);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setGiveRes(r)}
                      className={`flex flex-col items-center gap-1 p-2 rounded border text-xs font-bold cursor-pointer ${
                        giveRes === r ? 'brass-button' : 'parchment-inset text-[#3b2918]'
                      }`}
                    >
                      <ResourceIcon type={r} size={18} />
                      <span>{RESOURCE_META[r].label}</span>
                      <span className="font-mono-tabular text-[11px] text-[#8e2320]">
                        {rRate}:1 ({player.resources[r]})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#5c4328] mb-2">
                Receive 1 Resource
              </p>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_LIST.map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={r === giveRes || state.supply[r] <= 0}
                    onClick={() => setReceiveRes(r)}
                    className={`flex flex-col items-center gap-1 p-2 rounded border text-xs font-bold cursor-pointer ${
                      receiveRes === r ? 'brass-button' : 'parchment-inset text-[#3b2918]'
                    } disabled:opacity-35`}
                  >
                    <ResourceIcon type={r} size={18} />
                    <span>{RESOURCE_META[r].label}</span>
                    <span className="font-mono-tabular text-[11px] text-[#5c4328]">
                      Bank {state.supply[r]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!canGuildTrade}
              onClick={() => onBankTrade(giveRes, receiveRes)}
              className="w-full py-2.5 rounded wax-button disabled:opacity-40 font-bold text-sm cursor-pointer"
            >
              Trade {rate} {RESOURCE_META[giveRes].label} for 1 {RESOURCE_META[receiveRes].label}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-[#5c4328] mb-2">Trade Partner</p>
              <div className="flex flex-wrap gap-2">
                {rivals.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setTargetId(r.id);
                      setRequestMap({ ...EMPTY_RESOURCES });
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-bold cursor-pointer ${
                      targetPlayer?.id === r.id
                        ? 'brass-button'
                        : 'parchment-inset text-[#3b2918]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-[#24170c]"
                      style={{ backgroundColor: r.colorHex }}
                    />
                    <span>{r.name}</span>
                    <span className="font-mono-tabular">
                      ({totalResources(r.resources)})
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded parchment-inset">
                <p className="text-xs font-bold text-[#8e2320] mb-2">You Offer</p>
                <div className="space-y-2">
                  {RESOURCE_LIST.map((r) => (
                    <div key={r} className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <ResourceIcon type={r} size={14} />
                        {RESOURCE_META[r].label} ({player.resources[r]})
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setOfferMap((p) => ({
                              ...p,
                              [r]: Math.max(0, p[r] - 1),
                            }))
                          }
                          className="w-6 h-6 rounded bg-[#e1cca1] border border-[#6e5232] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono-tabular">
                          {offerMap[r]}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOfferMap((p) => ({
                              ...p,
                              [r]: Math.min(player.resources[r], p[r] + 1),
                            }))
                          }
                          className="w-6 h-6 rounded bg-[#e1cca1] border border-[#6e5232] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded parchment-inset">
                <p className="text-xs font-bold text-[#8e2320] mb-2">You Request</p>
                <div className="space-y-2">
                  {RESOURCE_LIST.map((r) => {
                    const maxTarget = targetPlayer?.resources[r] ?? 0;
                    return (
                      <div key={r} className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-1.5">
                          <ResourceIcon type={r} size={14} />
                          {RESOURCE_META[r].label}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setRequestMap((p) => ({
                                ...p,
                                [r]: Math.max(0, p[r] - 1),
                              }))
                            }
                            className="w-6 h-6 rounded bg-[#e1cca1] border border-[#6e5232] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono-tabular">
                            {requestMap[r]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRequestMap((p) => ({
                                ...p,
                                [r]: Math.min(maxTarget, p[r] + 1),
                              }))
                            }
                            className="w-6 h-6 rounded bg-[#e1cca1] border border-[#6e5232] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!canSendBarter}
              onClick={() => {
                if (!targetPlayer) return;
                onProposeTrade({
                  fromPlayerId: playerId,
                  toPlayerId: targetPlayer.id,
                  offer: offerMap,
                  request: requestMap,
                });
                onClose();
              }}
              className="w-full py-2.5 rounded wax-button disabled:opacity-40 font-bold text-sm cursor-pointer"
            >
              Propose Barter to {targetPlayer?.name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const IncomingTradeModal: React.FC<{
  state: GameState;
  onRespond: (accept: boolean) => void;
}> = ({ state, onRespond }) => {
  if (!state.pendingTrade) return null;
  const fromP = state.players.find((p) => p.id === state.pendingTrade!.fromPlayerId)!;
  const toP = state.players.find((p) => p.id === state.pendingTrade!.toPlayerId)!;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-md parchment-sheet p-6 text-[#281b10]">
        <p className="text-xs font-bold text-[#8e2320] mb-1">
          Barter Proposal for {toP.name}
        </p>
        <h2 className="text-xl font-bold text-[#24170c] mb-4">
          {fromP.name} Offers a Trade
        </h2>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="p-3 rounded parchment-inset">
            <p className="text-xs font-bold text-[#5c4328] mb-2">You Receive</p>
            {RESOURCE_LIST.filter((r) => state.pendingTrade!.offer[r] > 0).map((r) => (
              <div key={r} className="flex items-center gap-2 text-sm font-bold py-0.5">
                <ResourceIcon type={r} size={15} />
                <span className="font-mono-tabular">{state.pendingTrade!.offer[r]}</span>
                <span>{RESOURCE_META[r].label}</span>
              </div>
            ))}
          </div>

          <div className="p-3 rounded parchment-inset">
            <p className="text-xs font-bold text-[#5c4328] mb-2">You Give</p>
            {RESOURCE_LIST.filter((r) => state.pendingTrade!.request[r] > 0).map((r) => (
              <div key={r} className="flex items-center gap-2 text-sm font-bold py-0.5">
                <ResourceIcon type={r} size={15} />
                <span className="font-mono-tabular">{state.pendingTrade!.request[r]}</span>
                <span>{RESOURCE_META[r].label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onRespond(false)}
            className="flex-1 py-2.5 rounded parchment-inset font-bold text-sm text-[#3b2918] cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => onRespond(true)}
            className="flex-1 py-2.5 rounded wax-button font-bold text-sm cursor-pointer"
          >
            Accept Barter
          </button>
        </div>
      </div>
    </div>
  );
};

export const VictoryModal: React.FC<{
  state: GameState;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}> = ({ state, onPlayAgain, onReturnTitle }) => {
  if (state.phase !== 'GAME_OVER' || state.winnerId === null) return null;
  const winner = state.players.find((p) => p.id === state.winnerId) ?? getActivePlayer(state);

  const standings = [...state.players].sort(
    (a, b) =>
      getPlayerVP(b, state.vertices, true) - getPlayerVP(a, state.vertices, true)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-lg rounded-md parchment-sheet p-6 sm:p-8 text-[#281b10]">
        <div className="flex items-center gap-4 mb-5">
          <img
            src={winner.portraitUrl}
            alt={winner.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-sm object-cover border-2 border-[#8e2320]"
          />
          <div>
            <p className="text-xs font-bold text-[#8e2320]">
              Sovereign of Terra Nova · Turn {state.turnNumber}
            </p>
            <h2 className="text-2xl font-bold text-[#24170c]">
              {winner.name} Claims Victory
            </h2>
            <p className="text-sm font-semibold text-[#5c4328]">{winner.houseTitle}</p>
          </div>
        </div>

        <div className="border-t border-b border-[#8c6d46]/70 py-3.5 my-4 space-y-2">
          {standings.map((p, idx) => {
            const totalVP = getPlayerVP(p, state.vertices, true);
            const charters = p.decrees.filter(
              (d) => d.type === 'royal_charter'
            ).length;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between text-sm py-0.5"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-[#5c4328] w-4">
                    {idx + 1}.
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-[#24170c]"
                    style={{ backgroundColor: p.colorHex }}
                  />
                  <span className="font-bold text-[#24170c]">{p.name}</span>
                  <span className="text-xs text-[#5c4328]">
                    {p.longestRoad ? '· Longest Route ' : ''}
                    {p.largestArmy ? '· Lord Protector ' : ''}
                    {charters > 0 ? `· ${charters} Charter` : ''}
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-[#8e2320]">
                  {totalVP} VP
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 px-4 rounded wax-button font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="flex-1 py-2.5 px-4 rounded parchment-inset font-bold text-sm text-[#3b2918] cursor-pointer whitespace-nowrap"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
};
