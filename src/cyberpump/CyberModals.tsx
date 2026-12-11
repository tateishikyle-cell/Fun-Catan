import React, { useState } from 'react';
import { BookOpen, Cpu, Gavel, ShieldAlert, Trophy, X } from 'lucide-react';
import {
  ARCHIVE_ACCESS_CARDS,
  BOARD_SPACES,
  GROUP_META,
  SYSTEM_GLITCH_CARDS,
} from './boardData.ts';
import {
  canDowngradeSector,
  canUpgradeSector,
  getPlayerNetWorth,
  groupHasUpgrades,
  ownsFullGroup,
} from './engine.ts';
import type { CyberGameState, CyberTradeOffer } from './types.ts';

const modalCardClass =
  'rounded-md border border-[#1d3a5c] bg-[#0b1526] text-[#e6f1ff] shadow-[0_20px_50px_rgba(2,8,20,0.85)]';

export const SectorDetailModal: React.FC<{
  spaceIndex: number | null;
  state: CyberGameState;
  viewerId: number;
  canManage: boolean;
  onClose: () => void;
  onUpgrade: (spaceIndex: number) => void;
  onDowngrade: (spaceIndex: number) => void;
  onMortgage: (spaceIndex: number) => void;
  onUnmortgage: (spaceIndex: number) => void;
}> = ({
  spaceIndex,
  state,
  viewerId,
  canManage,
  onClose,
  onUpgrade,
  onDowngrade,
  onMortgage,
  onUnmortgage,
}) => {
  if (spaceIndex === null) return null;
  const space = BOARD_SPACES[spaceIndex];
  if (!space) return null;

  const owned = state.sectors[space.index];
  const owner = owned ? state.players.find((p) => p.id === owned.ownerId) : null;
  const isOwner = Boolean(owned && owned.ownerId === viewerId);
  const groupMeta = space.group ? GROUP_META[space.group] : null;
  const fullGroup =
    owner && space.group
      ? ownsFullGroup(owner.id, space.group, state.sectors)
      : false;

  const canUpgrade = canManage && isOwner && canUpgradeSector(state, viewerId, space.index);
  const canDowngrade = canManage && isOwner && canDowngradeSector(state, viewerId, space.index);
  const canMortgage =
    canManage &&
    isOwner &&
    owned &&
    !owned.mortgaged &&
    (!space.group || !groupHasUpgrades(space.group, state.sectors));
  const restoreCost = Math.ceil(((space.price ?? 0) / 2) * 1.1);
  const viewer = state.players.find((p) => p.id === viewerId);
  const canUnmortgage =
    canManage && isOwner && Boolean(owned?.mortgaged) && (viewer?.credits ?? 0) >= restoreCost;

  return (
    <div className="fixed inset-0 z-50 bg-[#030711]/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-md overflow-hidden`}>
        {groupMeta ? (
          <div
            className="px-5 py-3 flex items-center justify-between border-b border-[#1d3a5c]"
            style={{ backgroundColor: `${groupMeta.colorHex}25` }}
          >
            <div>
              <p
                className="text-xs font-bold tracking-wide"
                style={{ color: groupMeta.colorHex }}
              >
                {groupMeta.label}
              </p>
              <h3 className="text-lg font-bold text-white">{space.name}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[#9fb7d8] hover:text-white cursor-pointer"
              aria-label="Close sector details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="px-5 py-3 flex items-center justify-between border-b border-[#1d3a5c] bg-[#102038]">
            <h3 className="text-lg font-bold text-white">{space.name}</h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[#9fb7d8] hover:text-white cursor-pointer"
              aria-label="Close sector details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="p-5 space-y-4">
          {space.lore && (
            <p className="text-sm text-[#b7cde8] leading-snug">{space.lore}</p>
          )}

          {space.price && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded bg-[#070f1d] border border-[#193250]">
                <span className="text-[#8ba7cb] block">Acquisition Price</span>
                <span className="font-mono-tabular text-base font-bold text-[#38bdf8]">
                  ₡{space.price}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#070f1d] border border-[#193250]">
                <span className="text-[#8ba7cb] block">Liquidation Value</span>
                <span className="font-mono-tabular text-base font-bold text-[#e6f1ff]">
                  ₡{Math.floor(space.price / 2)}
                </span>
              </div>
            </div>
          )}

          {space.kind === 'property' && space.rents && (
            <div className="rounded bg-[#070f1d] border border-[#193250] p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#9fb7d8]">Base Data Rent</span>
                <span className="font-mono-tabular font-bold">₡{space.rents[0]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9fb7d8]">Full Network (Unupgraded)</span>
                <span className="font-mono-tabular font-bold text-[#38bdf8]">
                  ₡{space.rents[0] * 2}
                </span>
              </div>
              {[1, 2, 3, 4].map((lvl) => (
                <div key={lvl} className="flex justify-between">
                  <span className="text-[#9fb7d8]">
                    {lvl} Data Node{lvl > 1 ? 's' : ''}
                  </span>
                  <span className="font-mono-tabular font-bold">₡{space.rents![lvl]}</span>
                </div>
              ))}
              <div className="flex justify-between pt-1 border-t border-[#193250]">
                <span className="text-[#ec4899] font-bold">AI Mainframe</span>
                <span className="font-mono-tabular font-bold text-[#ec4899]">
                  ₡{space.rents[5]}
                </span>
              </div>
              {space.upgradeCost && (
                <div className="flex justify-between pt-1 text-[#8ba7cb]">
                  <span>Upgrade Hardware Cost</span>
                  <span className="font-mono-tabular">₡{space.upgradeCost} each</span>
                </div>
              )}
            </div>
          )}

          {space.kind === 'transit' && (
            <div className="rounded bg-[#070f1d] border border-[#193250] p-3 text-xs space-y-1">
              <div className="flex justify-between"><span>1 Hub Owned</span><span className="font-mono-tabular font-bold">₡25</span></div>
              <div className="flex justify-between"><span>2 Hubs Owned</span><span className="font-mono-tabular font-bold">₡50</span></div>
              <div className="flex justify-between"><span>3 Hubs Owned</span><span className="font-mono-tabular font-bold">₡100</span></div>
              <div className="flex justify-between"><span>4 Hubs Owned</span><span className="font-mono-tabular font-bold text-[#38bdf8]">₡200</span></div>
            </div>
          )}

          {space.kind === 'utility' && (
            <div className="rounded bg-[#070f1d] border border-[#193250] p-3 text-xs space-y-1">
              <p className="text-[#b7cde8]">
                If 1 Utility is owned, Data Rent is <strong className="text-white">4× dice roll</strong>.
              </p>
              <p className="text-[#b7cde8]">
                If both Utilities are owned, Data Rent is <strong className="text-[#38bdf8]">10× dice roll</strong>.
              </p>
            </div>
          )}

          {owner && owned && (
            <div className="p-3 rounded bg-[#070f1d] border border-[#193250] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: owner.colorHex }}
                />
                <span className="font-bold text-white">{owner.name}</span>
                {fullGroup && space.kind === 'property' && (
                  <span className="text-[#38bdf8] font-semibold">· Full Network</span>
                )}
              </div>
              <span className="font-mono-tabular font-bold text-[#b7cde8]">
                {owned.mortgaged
                  ? 'Liquidated'
                  : owned.level === 5
                  ? 'AI Mainframe'
                  : owned.level > 0
                  ? `${owned.level} Data Node${owned.level > 1 ? 's' : ''}`
                  : 'Base Sector'}
              </span>
            </div>
          )}

          {isOwner && canManage && owned && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {space.kind === 'property' && (
                <>
                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => onUpgrade(space.index)}
                    className="px-3 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed"
                  >
                    {owned.level === 4
                      ? `Build Mainframe (₡${space.upgradeCost})`
                      : `Add Data Node (₡${space.upgradeCost})`}
                  </button>
                  <button
                    type="button"
                    disabled={!canDowngrade}
                    onClick={() => onDowngrade(space.index)}
                    className="px-3 py-2 rounded border border-[#2a4a73] bg-[#102038] hover:bg-[#162b4a] disabled:opacity-40 text-xs font-bold text-[#e6f1ff] cursor-pointer disabled:cursor-not-allowed"
                  >
                    Salvage Node (+₡{Math.floor((space.upgradeCost ?? 0) / 2)})
                  </button>
                </>
              )}

              {!owned.mortgaged ? (
                <button
                  type="button"
                  disabled={!canMortgage}
                  onClick={() => onMortgage(space.index)}
                  className="col-span-2 px-3 py-2 rounded border border-[#7f1d1d] bg-[#3b1117] hover:bg-[#521720] disabled:opacity-40 text-xs font-bold text-[#fecaca] cursor-pointer disabled:cursor-not-allowed"
                >
                  Liquidate Sector (+₡{Math.floor((space.price ?? 0) / 2)})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canUnmortgage}
                  onClick={() => onUnmortgage(space.index)}
                  className="col-span-2 px-3 py-2 rounded bg-[#0f766e] hover:bg-[#14b8a6] disabled:opacity-40 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  Restore Online (-₡{restoreCost})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const BuyOrAuctionModal: React.FC<{
  state: CyberGameState;
  onBuy: () => void;
  onAuction: () => void;
}> = ({ state, onBuy, onAuction }) => {
  const active = state.players[state.currentTurnIdx];
  const space = BOARD_SPACES[active.position];
  const price = space.price ?? 0;
  const canAfford = active.credits >= price;
  const groupMeta = space.group ? GROUP_META[space.group] : null;

  return (
    <div className="fixed inset-0 z-40 bg-[#030711]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-md overflow-hidden`}>
        <div
          className="px-5 py-3.5 border-b border-[#1d3a5c]"
          style={{
            backgroundColor: groupMeta ? `${groupMeta.colorHex}26` : '#102038',
          }}
        >
          <p className="text-xs font-bold text-[#38bdf8]">
            Unowned Sector Reached · {active.name}
          </p>
          <h3 className="text-xl font-bold text-white mt-0.5">{space.name}</h3>
        </div>

        <div className="p-5 space-y-4">
          {space.lore && (
            <p className="text-sm text-[#b7cde8] leading-snug">{space.lore}</p>
          )}

          <div className="flex items-center justify-between p-3 rounded bg-[#070f1d] border border-[#193250]">
            <div>
              <p className="text-xs text-[#8ba7cb]">Listed Acquisition Price</p>
              <p className="font-mono-tabular text-xl font-bold text-[#38bdf8]">
                ₡{price}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#8ba7cb]">Your Bankroll</p>
              <p className="font-mono-tabular text-base font-bold text-white">
                ₡{active.credits}
              </p>
            </div>
          </div>

          {space.rents && space.kind === 'property' && (
            <div className="text-xs text-[#9fb7d8] flex justify-between px-1">
              <span>Base Rent: ₡{space.rents[0]}</span>
              <span>AI Mainframe: ₡{space.rents[5]}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={!canAfford}
              onClick={onBuy}
              className="py-2.5 px-4 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 font-bold text-sm text-white cursor-pointer disabled:cursor-not-allowed"
            >
              Buy for ₡{price}
            </button>
            <button
              type="button"
              onClick={onAuction}
              className="py-2.5 px-4 rounded border border-[#ec4899] bg-[#38102a] hover:bg-[#52153d] font-bold text-sm text-[#fbcfe8] cursor-pointer"
            >
              Auction (₡10)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuctionModal: React.FC<{
  state: CyberGameState;
  canBidPlayerId: number | null;
  onBid: (amount: number) => void;
  onPass: () => void;
}> = ({ state, canBidPlayerId, onBid, onPass }) => {
  const auction = state.auction;
  if (!auction) return null;

  const space = BOARD_SPACES[auction.spaceIndex];
  const currentBidder = state.players[auction.activeBidderIdx];
  const highestBidder =
    auction.highestBidderId !== null
      ? state.players.find((p) => p.id === auction.highestBidderId)
      : null;

  const minNext = auction.highestBidderId === null ? 10 : auction.currentBid + 10;
  const isMyTurn = canBidPlayerId !== null && currentBidder.id === canBidPlayerId;

  return (
    <div className="fixed inset-0 z-40 bg-[#030711]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-md p-5 space-y-4`}>
        <div className="flex items-center gap-2.5 border-b border-[#1d3a5c] pb-3">
          <Gavel className="w-5 h-5 text-[#ec4899]" />
          <div>
            <p className="text-xs font-bold text-[#ec4899]">Central Bank Auction</p>
            <h3 className="text-lg font-bold text-white">{space.name}</h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-3 rounded bg-[#070f1d] border border-[#193250]">
          <div>
            <p className="text-xs text-[#8ba7cb]">Current Highest Bid</p>
            <p className="font-mono-tabular text-2xl font-bold text-[#38bdf8]">
              ₡{auction.highestBidderId === null ? 0 : auction.currentBid}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#8ba7cb]">Leading Syndicate</p>
            <p className="text-sm font-bold text-white mt-1">
              {highestBidder ? highestBidder.name : 'No bids yet'}
            </p>
          </div>
        </div>

        <div className="p-3 rounded bg-[#0e1c33] border border-[#22426b] flex items-center justify-between">
          <div>
            <p className="text-xs text-[#8ba7cb]">Active Bidder</p>
            <p className="text-sm font-bold text-white">{currentBidder.name}</p>
          </div>
          <p className="font-mono-tabular text-xs font-bold text-[#9fb7d8]">
            Bankroll: ₡{currentBidder.credits}
          </p>
        </div>

        {isMyTurn ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {[minNext, minNext + 40, minNext + 90].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={currentBidder.credits < amt}
                  onClick={() => onBid(amt)}
                  className="py-2 px-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 font-mono-tabular text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  Bid ₡{amt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onPass}
              className="w-full py-2 rounded border border-[#325178] bg-[#102038] hover:bg-[#162b4a] text-xs font-bold text-[#cbdcf3] cursor-pointer"
            >
              Pass &amp; Exit Auction
            </button>
          </div>
        ) : (
          <p className="text-xs text-center text-[#9fb7d8] py-1">
            Waiting for {currentBidder.name} to bid or pass...
          </p>
        )}
      </div>
    </div>
  );
};

export const DebtResolutionModal: React.FC<{
  state: CyberGameState;
  onDowngrade: (spaceIndex: number) => void;
  onMortgage: (spaceIndex: number) => void;
  onSettle: () => void;
  onBankrupt: () => void;
}> = ({ state, onDowngrade, onMortgage, onSettle, onBankrupt }) => {
  const debt = state.debt;
  if (!debt) return null;

  const debtor = state.players.find((p) => p.id === debt.debtorId)!;
  const creditor =
    debt.creditorId !== null
      ? state.players.find((p) => p.id === debt.creditorId)
      : null;

  const ownedIndices = Object.keys(state.sectors)
    .map(Number)
    .filter((idx) => state.sectors[idx]?.ownerId === debtor.id);

  const canPay = debtor.credits >= debt.amount;

  return (
    <div className="fixed inset-0 z-40 bg-[#030711]/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-lg p-5 space-y-4`}>
        <div className="flex items-center gap-2.5 border-b border-[#5b1d28] pb-3">
          <ShieldAlert className="w-5 h-5 text-[#f87171]" />
          <div>
            <p className="text-xs font-bold text-[#f87171]">Insolvency Alert</p>
            <h3 className="text-lg font-bold text-white">
              {debtor.name} owes ₡{debt.amount} to{' '}
              {creditor ? creditor.name : 'Central Bank'}
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-3 rounded bg-[#070f1d] border border-[#193250] text-sm">
          <div>
            <span className="text-xs text-[#8ba7cb] block">Liquid Credits</span>
            <span className="font-mono-tabular font-bold text-white">
              ₡{debtor.credits}
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs text-[#8ba7cb] block">Shortfall</span>
            <span className="font-mono-tabular font-bold text-[#f87171]">
              ₡{Math.max(0, debt.amount - debtor.credits)}
            </span>
          </div>
        </div>

        {ownedIndices.length > 0 && !canPay && (
          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
            <p className="text-xs font-bold text-[#9fb7d8]">
              Salvage Data Nodes or Liquidate Sectors to raise credits:
            </p>
            {ownedIndices.map((idx) => {
              const sp = BOARD_SPACES[idx];
              const sec = state.sectors[idx];
              const canSalvage = canDowngradeSector(state, debtor.id, idx);
              const canLiq =
                !sec.mortgaged &&
                (!sp.group || !groupHasUpgrades(sp.group, state.sectors));

              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#070f1d] border border-[#193250] text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{sp.name}</p>
                    <p className="text-[#8ba7cb]">
                      {sec.mortgaged
                        ? 'Already Liquidated'
                        : sec.level > 0
                        ? `Level ${sec.level} Upgrades`
                        : 'Unimproved'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {canSalvage && (
                      <button
                        type="button"
                        onClick={() => onDowngrade(idx)}
                        className="px-2.5 py-1 rounded bg-[#0284c7] text-white font-bold cursor-pointer"
                      >
                        Salvage +₡{Math.floor((sp.upgradeCost ?? 0) / 2)}
                      </button>
                    )}
                    {canLiq && (
                      <button
                        type="button"
                        onClick={() => onMortgage(idx)}
                        className="px-2.5 py-1 rounded bg-[#7f1d1d] text-white font-bold cursor-pointer"
                      >
                        Liquidate +₡{Math.floor((sp.price ?? 0) / 2)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            disabled={!canPay}
            onClick={onSettle}
            className="py-2.5 px-4 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 font-bold text-sm text-white cursor-pointer disabled:cursor-not-allowed"
          >
            Pay ₡{debt.amount} Debt
          </button>
          <button
            type="button"
            onClick={onBankrupt}
            className="py-2.5 px-4 rounded bg-[#991b1b] hover:bg-[#b91c1c] font-bold text-sm text-white cursor-pointer"
          >
            Declare Bankruptcy
          </button>
        </div>
      </div>
    </div>
  );
};

export const CyberTradeModal: React.FC<{
  open: boolean;
  state: CyberGameState;
  playerId: number;
  onClose: () => void;
  onPropose: (offer: CyberTradeOffer) => void;
}> = ({ open, state, playerId, onClose, onPropose }) => {
  const rivals = state.players.filter((p) => !p.bankrupt && p.id !== playerId);
  const [targetId, setTargetId] = useState<number>(rivals[0]?.id ?? 0);
  const [offerCredits, setOfferCredits] = useState<number>(0);
  const [requestCredits, setRequestCredits] = useState<number>(0);
  const [offerSpaces, setOfferSpaces] = useState<number[]>([]);
  const [requestSpaces, setRequestSpaces] = useState<number[]>([]);
  const [offerRootkits, setOfferRootkits] = useState<number>(0);
  const [requestRootkits, setRequestRootkits] = useState<number>(0);

  if (!open) return null;

  const me = state.players.find((p) => p.id === playerId)!;
  const target = rivals.find((r) => r.id === targetId) ?? rivals[0];
  if (!target) return null;

  const myTradableSpaces = Object.keys(state.sectors)
    .map(Number)
    .filter((idx) => {
      const sec = state.sectors[idx];
      const sp = BOARD_SPACES[idx];
      return (
        sec?.ownerId === me.id &&
        (!sp.group || !groupHasUpgrades(sp.group, state.sectors))
      );
    });

  const targetTradableSpaces = Object.keys(state.sectors)
    .map(Number)
    .filter((idx) => {
      const sec = state.sectors[idx];
      const sp = BOARD_SPACES[idx];
      return (
        sec?.ownerId === target.id &&
        (!sp.group || !groupHasUpgrades(sp.group, state.sectors))
      );
    });

  const toggleSpace = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const validOffer =
    offerCredits <= me.credits &&
    requestCredits <= target.credits &&
    (offerCredits > 0 ||
      requestCredits > 0 ||
      offerSpaces.length > 0 ||
      requestSpaces.length > 0 ||
      offerRootkits > 0 ||
      requestRootkits > 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#030711]/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between border-b border-[#1d3a5c] pb-3">
          <h3 className="text-lg font-bold text-white">Corporate Asset Exchange</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9fb7d8] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {rivals.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setTargetId(r.id);
                setRequestSpaces([]);
                setRequestRootkits(0);
              }}
              className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                target.id === r.id
                  ? 'border-[#38bdf8] bg-[#0e2544] text-white'
                  : 'border-[#1d3a5c] bg-[#070f1d] text-[#9fb7d8]'
              }`}
            >
              {r.name} (₡{r.credits})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Your Offer */}
          <div className="p-3 rounded bg-[#070f1d] border border-[#193250] space-y-3">
            <p className="text-xs font-bold text-[#38bdf8]">
              You Offer ({me.name})
            </p>
            <div>
              <label className="text-xs text-[#8ba7cb] block mb-1">
                Credits (Max ₡{me.credits})
              </label>
              <input
                type="number"
                min={0}
                max={me.credits}
                step={10}
                value={offerCredits}
                onChange={(e) =>
                  setOfferCredits(Math.max(0, Math.min(me.credits, Number(e.target.value) || 0)))
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#0b1526] border border-[#24466f] font-mono-tabular text-sm text-white"
              />
            </div>

            {me.rootkitCards > 0 && (
              <label className="flex items-center justify-between text-xs text-[#b7cde8] cursor-pointer">
                <span>Include Rootkit Bypass</span>
                <input
                  type="checkbox"
                  checked={offerRootkits > 0}
                  onChange={(e) => setOfferRootkits(e.target.checked ? 1 : 0)}
                />
              </label>
            )}

            <div className="space-y-1 max-h-36 overflow-y-auto">
              <p className="text-[11px] text-[#8ba7cb]">Unimproved Sectors:</p>
              {myTradableSpaces.length === 0 ? (
                <p className="text-xs text-[#647e9e]">None available</p>
              ) : (
                myTradableSpaces.map((idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2 text-xs text-[#d6e7ff] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={offerSpaces.includes(idx)}
                      onChange={() => toggleSpace(offerSpaces, setOfferSpaces, idx)}
                    />
                    <span>{BOARD_SPACES[idx].name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Requested Return */}
          <div className="p-3 rounded bg-[#070f1d] border border-[#193250] space-y-3">
            <p className="text-xs font-bold text-[#ec4899]">
              You Request ({target.name})
            </p>
            <div>
              <label className="text-xs text-[#8ba7cb] block mb-1">
                Credits (Max ₡{target.credits})
              </label>
              <input
                type="number"
                min={0}
                max={target.credits}
                step={10}
                value={requestCredits}
                onChange={(e) =>
                  setRequestCredits(
                    Math.max(0, Math.min(target.credits, Number(e.target.value) || 0))
                  )
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#0b1526] border border-[#24466f] font-mono-tabular text-sm text-white"
              />
            </div>

            {target.rootkitCards > 0 && (
              <label className="flex items-center justify-between text-xs text-[#b7cde8] cursor-pointer">
                <span>Request Rootkit Bypass</span>
                <input
                  type="checkbox"
                  checked={requestRootkits > 0}
                  onChange={(e) => setRequestRootkits(e.target.checked ? 1 : 0)}
                />
              </label>
            )}

            <div className="space-y-1 max-h-36 overflow-y-auto">
              <p className="text-[11px] text-[#8ba7cb]">Unimproved Sectors:</p>
              {targetTradableSpaces.length === 0 ? (
                <p className="text-xs text-[#647e9e]">None available</p>
              ) : (
                targetTradableSpaces.map((idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2 text-xs text-[#d6e7ff] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={requestSpaces.includes(idx)}
                      onChange={() => toggleSpace(requestSpaces, setRequestSpaces, idx)}
                    />
                    <span>{BOARD_SPACES[idx].name}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-[#2a4a73] text-xs font-bold text-[#b7cde8] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!validOffer}
            onClick={() => {
              onPropose({
                fromPlayerId: me.id,
                toPlayerId: target.id,
                offerCredits,
                offerSpaces,
                offerRootkits,
                requestCredits,
                requestSpaces,
                requestRootkits,
              });
              onClose();
            }}
            className="px-5 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed"
          >
            Send Deal Offer
          </button>
        </div>
      </div>
    </div>
  );
};

export const CyberIncomingTradeModal: React.FC<{
  state: CyberGameState;
  onRespond: (accept: boolean) => void;
}> = ({ state, onRespond }) => {
  const tr = state.pendingTrade;
  if (!tr) return null;

  const fromP = state.players.find((p) => p.id === tr.fromPlayerId)!;
  const toP = state.players.find((p) => p.id === tr.toPlayerId)!;

  return (
    <div className="fixed inset-0 z-50 bg-[#030711]/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-md p-5 space-y-4`}>
        <h3 className="text-lg font-bold text-white">
          Deal Proposal from {fromP.name}
        </h3>
        <p className="text-xs text-[#9fb7d8]">Directed to {toP.name}</p>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded bg-[#070f1d] border border-[#193250] space-y-1">
            <p className="font-bold text-[#38bdf8]">You Receive</p>
            <p className="font-mono-tabular">₡{tr.offerCredits}</p>
            {tr.offerRootkits > 0 && <p>{tr.offerRootkits} Rootkit Bypass</p>}
            {tr.offerSpaces.map((idx) => (
              <p key={idx}>{BOARD_SPACES[idx].name}</p>
            ))}
          </div>
          <div className="p-3 rounded bg-[#070f1d] border border-[#193250] space-y-1">
            <p className="font-bold text-[#ec4899]">You Transfer</p>
            <p className="font-mono-tabular">₡{tr.requestCredits}</p>
            {tr.requestRootkits > 0 && <p>{tr.requestRootkits} Rootkit Bypass</p>}
            {tr.requestSpaces.map((idx) => (
              <p key={idx}>{BOARD_SPACES[idx].name}</p>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onRespond(false)}
            className="py-2.5 rounded border border-[#325178] bg-[#102038] text-xs font-bold text-white cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => onRespond(true)}
            className="py-2.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-xs font-bold text-white cursor-pointer"
          >
            Accept Deal
          </button>
        </div>
      </div>
    </div>
  );
};

export const CyberVictoryModal: React.FC<{
  state: CyberGameState;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}> = ({ state, onPlayAgain, onReturnLobby }) => {
  if (state.phase !== 'GAME_OVER' || state.winnerId === null) return null;
  const winner = state.players.find((p) => p.id === state.winnerId)!;

  return (
    <div className="fixed inset-0 z-50 bg-[#030711]/85 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-md p-6 text-center space-y-4`}>
        <Trophy className="w-12 h-12 text-[#38bdf8] mx-auto" />
        <div>
          <p className="text-xs font-bold text-[#ec4899]">
            Metropolis 2099 Monopoly Achieved
          </p>
          <h2 className="text-2xl font-bold text-white mt-1">{winner.name}</h2>
          <p className="text-sm text-[#9fb7d8] mt-1">
            Net Worth:{' '}
            <span className="font-mono-tabular font-bold text-[#38bdf8]">
              ₡{getPlayerNetWorth(winner, state.sectors)}
            </span>{' '}
            · Turn {state.turnNumber}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="py-2.5 px-4 rounded bg-[#0284c7] hover:bg-[#0ea5e9] font-bold text-sm text-white cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnLobby}
            className="py-2.5 px-4 rounded border border-[#2a4a73] bg-[#102038] hover:bg-[#162b4a] font-bold text-sm text-white cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};

export const CyberRulesModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'rules' | 'deeds' | 'cards'>('rules');
  if (!open) return null;

  const deedSpaces = BOARD_SPACES.filter((s) => Boolean(s.price));

  return (
    <div className="fixed inset-0 z-50 bg-[#030711]/85 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`${modalCardClass} w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#1d3a5c] bg-[#0e1b30] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="text-lg font-bold text-white">
              Cyberpump: Metropolis 2099 — Rules &amp; Archive
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9fb7d8] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-5 pt-3 border-b border-[#1d3a5c]">
          {(
            [
              ['rules', 'Core Rules'],
              ['deeds', '28 Sector Deeds'],
              ['cards', 'Glitch & Archive Cards'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 text-xs font-bold border-b-2 cursor-pointer ${
                tab === id
                  ? 'border-[#38bdf8] text-[#38bdf8]'
                  : 'border-transparent text-[#8ba7cb] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm text-[#c7daf2]">
          {tab === 'rules' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-white flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#38bdf8]" />
                  <span>Objective &amp; Setup</span>
                </h3>
                <p>
                  Each syndicate starts with <strong className="text-white">₡1,500</strong> in Cyber-Credits. Pass or land on <strong className="text-[#38bdf8]">GO / Reboot</strong> to collect <strong className="text-white">₡200 UBI</strong>. Last Mega-Corp standing wins.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-white">Turn Sequence</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Roll 2d6 clockwise. Doubles grant an extra roll—but rolling doubles 3 times consecutively triggers a system crash straight to Cyber Detention.</li>
                  <li>Unowned Sector: Buy at listed ₡ price or launch a Bank Auction starting at ₡10.</li>
                  <li>Owned Sector: Pay Data Rent (doubled on full unimproved color groups).</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-white">Upgrades &amp; Liquidation</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Own every sector in a color group to deploy <strong className="text-[#38bdf8]">Data Nodes (1–4)</strong> evenly across the network, then upgrade to an <strong className="text-[#ec4899]">AI Mainframe</strong>.</li>
                  <li>Unimproved sectors may be liquidated for half price and restored online for liquidation value + 10% interest.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-white">Cyber Detention</h3>
                <p>
                  While detained, you still collect rent and trade. Exit by paying a <strong className="text-white">₡50 Firewall Override Fee</strong>, playing a <strong className="text-white">Rootkit Admin Bypass</strong> card, or rolling doubles (no extra turn; forced ₡50 fee after 3 failed rolls).
                </p>
              </section>
            </>
          )}

          {tab === 'deeds' && (
            <div className="space-y-2">
              {deedSpaces.map((sp) => (
                <div
                  key={sp.index}
                  className="p-3 rounded bg-[#070f1d] border border-[#193250] flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {sp.name}{' '}
                      <span
                        className="ml-1 font-normal"
                        style={{
                          color: sp.group ? GROUP_META[sp.group].colorHex : '#38bdf8',
                        }}
                      >
                        ({sp.group ? GROUP_META[sp.group].label : sp.kind})
                      </span>
                    </p>
                    <p className="text-[#8ba7cb] mt-0.5">{sp.lore}</p>
                  </div>
                  <span className="font-mono-tabular font-bold text-[#38bdf8] shrink-0">
                    ₡{sp.price}
                  </span>
                </div>
              ))}
            </div>
          )}

          {tab === 'cards' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-[#ec4899] mb-2">
                  System Glitch Deck (16 Cards)
                </h4>
                <div className="space-y-1.5">
                  {SYSTEM_GLITCH_CARDS.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded bg-[#070f1d] border border-[#3a1632] text-xs"
                    >
                      <span className="font-bold text-white">{c.title}:</span>{' '}
                      <span className="text-[#b7cde8]">{c.description}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#38bdf8] mb-2">
                  Archive Access Deck (16 Cards)
                </h4>
                <div className="space-y-1.5">
                  {ARCHIVE_ACCESS_CARDS.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded bg-[#070f1d] border border-[#193250] text-xs"
                    >
                      <span className="font-bold text-white">{c.title}:</span>{' '}
                      <span className="text-[#b7cde8]">{c.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
