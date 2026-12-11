import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Realm of Terra Nova Rules"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-md parchment-sheet text-[#281b10]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#8c6d46]/70">
          <h2 className="text-xl font-bold text-[#24170c]">
            Laws of the Realm of Terra Nova
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#5c4328] hover:text-[#24170c] cursor-pointer"
            aria-label="Close rules"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-base text-[#362515] leading-relaxed">
          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              Goal of the Realm
            </h3>
            <p>
              Be the first lord or lady to reach <strong>10 Victory Points (VP)</strong> on your turn by founding villages, raising strongholds, holding noble titles, and unveiling Royal Charters.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              The Land &amp; Setup
            </h3>
            <p className="mb-2">
              Each Village adjacent to a rolled hex collects <strong>1 resource</strong>; each Stronghold or Grand Citadel collects <strong>2 resources</strong>: Forest (Timber), Clay Pits (Brick), Pastures (Wool), Wheat Fields (Grain), Mountains (Iron), and Wasteland (Outlaw Baron start).
            </p>
            <p>
              All players roll two dice for turn order. In the First Fiefdom (clockwise) and Second Fiefdom (counter-clockwise), each player places a Village (at least 2 roads apart from any other Village) and a connected King’s Road. Your 2nd Village yields 1 starting resource from each touching hex.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              Turn Structure
            </h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Roll for Harvest:</strong> Roll 2d6. Every matching unblocked hex produces resources for bordering lords.
              </li>
              <li>
                <strong>Trade &amp; Barter:</strong> Propose player barters, trade 4:1 at the Merchant Guild, or use coastal Harbor Docks (3:1 General or 2:1 Specific).
              </li>
              <li>
                <strong>Build &amp; Decree:</strong> King’s Road (1 Timber + 1 Brick) · Village (1 Timber + 1 Brick + 1 Wool + 1 Grain, 1 VP) · Stronghold (2 Grain + 3 Iron, replaces Village, 2 VP) · Royal Decree (1 Wool + 1 Grain + 1 Iron).
              </li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              Rolling a 7 &amp; The Outlaw Baron
            </h3>
            <p>
              No hexes produce on a 7. Any player holding <strong>8 or more cards</strong> discards half (rounded down). The active player moves the Outlaw Baron to block a hex and steals 1 random card from an adjacent opponent.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              Royal Decrees &amp; Noble Titles
            </h3>
            <p className="mb-2">
              Play at most 1 non-VP Decree card per turn, never on the same turn purchased: <strong>Paladin</strong> (move Baron &amp; steal), <strong>King’s Highway</strong> (2 free roads), <strong>Bountiful Harvest</strong> (2 supply resources), <strong>Royal Tax</strong> (collect 1 resource type from all rivals), and <strong>Royal Charter</strong> (+1 secret VP).
            </p>
            <p>
              <strong>Longest Trade Route (+2 VP):</strong> Unbroken road chain of 5+ segments. <strong>Lord Protector (+2 VP):</strong> 3+ played Paladins. Both transfer only when strictly surpassed.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-[#8e2320] mb-1">
              Optional Medieval House Rules
            </h3>
            <p>
              <strong>Fog of the Realm:</strong> Number tokens start face-down until a road or village touches that hex. <strong>Grand Citadel (3 VP):</strong> Upgrade a Stronghold for 3 Iron + 2 Brick + 2 Grain to earn 3 VP and grant Baron immunity to adjacent hexes.
            </p>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-[#8c6d46]/70 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded wax-button font-bold text-sm cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
