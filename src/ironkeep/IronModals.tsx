import React from 'react';
import { BookOpen, Shield, Skull, Trophy, X } from 'lucide-react';
import { IRON_BUILDINGS, IRON_ENEMY_STATS } from './boardData.ts';
import { IronBlockSprite, IronEnemySprite } from './IronSprites.tsx';
import type { IronEnemyType, IronKeepState } from './types.ts';

export const IronRulesModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;

  const turrets = Object.values(IRON_BUILDINGS).filter((b) => b.category === 'turret');
  const logistics = Object.values(IRON_BUILDINGS).filter(
    (b) => b.category === 'logistics' || b.category === 'power' || b.category === 'bastion'
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#1b130c] border-2 border-[#7c5c34] rounded-lg max-w-4xl w-full max-h-[88vh] flex flex-col text-[#f4e6c3] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#4d351e] bg-[#241910]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#fbbf24]" />
            <h2 className="text-lg font-bold">
              Ironkeep Siege: Mindustry Medieval Reskin — Official Rulebook
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#d6be93] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6 text-sm leading-relaxed">
          <section className="space-y-2">
            <h3 className="text-base font-bold text-[#fbbf24]">
              1. Objective &amp; 4-Phase Round Flow
            </h3>
            <p className="text-[#e2d0ad]">
              Defend the <strong>Golden Core Crystal (20 HP)</strong> inside Ironkeep against{' '}
              <strong>15 Assault Waves</strong> emerging from the northern Crimson Warcamp. Start with{' '}
              <strong>8 Copper, 8 Lead, 4 Graphite, and 2 Silicon</strong>.
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[#d6be93]">
              <li>
                <strong>Mine &amp; Route:</strong> Clockwork Drills extract{' '}
                <strong>+2 ore/turn</strong> (+3 next to moat water) and push tokens up to{' '}
                <strong>3 tiles</strong> along Wooden Conveyors &amp; Timber Routers.
              </li>
              <li>
                <strong>Power &amp; Smelt:</strong> Steam Boilers (+3 Power) &amp; Rune Reactors (+6
                Power) energize Forge Smelters and energy turrets.
              </li>
              <li>
                <strong>Construct:</strong> Spend Keep resources to build walls, belts, and turrets.
                Press <kbd className="px-1.5 py-0.5 rounded bg-[#362415] border border-[#7c5c34]">R</kbd>{' '}
                to rotate Conveyor direction.
              </li>
              <li>
                <strong>Wave Advance &amp; Turret Volley:</strong> Crimson units march 2 tiles toward
                the Core (Ornithopters fly 3 tiles over walls), then all supplied turrets fire.
              </li>
            </ol>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-[#fbbf24]">
              2. Logistics, Power &amp; Bastion Walls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {logistics.map((b) => (
                <div
                  key={b.id}
                  className="flex items-start gap-2.5 p-2.5 rounded bg-[#271b11] border border-[#4d351e]"
                >
                  <IronBlockSprite type={b.id} size={36} />
                  <div>
                    <p className="font-bold text-[#fef3c7]">
                      {b.name}{' '}
                      <span className="text-xs font-normal text-[#b89f74]">
                        ({b.mindustryName})
                      </span>
                    </p>
                    <p className="text-xs text-[#d6be93]">{b.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-[#fbbf24]">
              3. Medieval Siege Turrets (8 Reskinned Towers)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {turrets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start gap-2.5 p-2.5 rounded bg-[#271b11] border border-[#4d351e]"
                >
                  <IronBlockSprite type={t.id} size={36} />
                  <div>
                    <p className="font-bold text-[#fef3c7]">
                      {t.name}{' '}
                      <span className="text-xs font-normal text-[#b89f74]">
                        ({t.mindustryName}) · Rng {t.range} · Dmg {t.damage}
                        {t.shots && t.shots > 1 ? `×${t.shots}` : ''}
                      </span>
                    </p>
                    <p className="text-xs text-[#d6be93]">{t.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-[#fbbf24]">
              4. Crimson Warcamp Units &amp; Sandbox Tools
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(IRON_ENEMY_STATS) as IronEnemyType[]).map((et) => {
                const st = IRON_ENEMY_STATS[et];
                return (
                  <div
                    key={et}
                    className="flex items-center gap-2.5 p-2.5 rounded bg-[#2b1414] border border-[#6e2424]"
                  >
                    <IronEnemySprite type={et} size={36} />
                    <div>
                      <p className="font-bold text-[#fecaca]">
                        {st.name} ({st.mindustryName})
                      </p>
                      <p className="text-xs text-[#fca5a5]">
                        HP {st.hp} · Core Dmg {st.attack} · Wall Dmg {st.wallDamage} · Speed{' '}
                        {st.speed}
                        {st.flying ? ' (Flying)' : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export const IronResultModal: React.FC<{
  state: IronKeepState;
  onReplay: () => void;
  onExit: () => void;
}> = ({ state, onReplay, onExit }) => {
  if (state.phase !== 'VICTORY' && state.phase !== 'DEFEAT') return null;

  const defenderWon = state.winner === 'defender';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#1b130c] border-2 border-[#c28e42] rounded-lg max-w-md w-full p-6 text-center text-[#f4e6c3] shadow-2xl space-y-4">
        <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-[#2f1e10] border border-[#c28e42]">
          {defenderWon ? (
            <Trophy className="w-8 h-8 text-[#fbbf24]" />
          ) : (
            <Skull className="w-8 h-8 text-[#ef4444]" />
          )}
        </div>
        <h2 className="text-2xl font-bold text-[#fef3c7]">
          {defenderWon ? 'Ironkeep Stands Victorious!' : 'The Golden Core Shattered!'}
        </h2>
        <p className="text-sm text-[#d6be93]">
          {defenderWon
            ? `Your fortifications & turret lines repelled Wave ${state.wave} with ${state.coreHp} Core HP remaining.`
            : `The Crimson Warcamp breached the Keep on Wave ${state.wave}.`}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded border border-[#6e5232] bg-[#2a1d10] hover:bg-[#382716] text-xs font-bold cursor-pointer"
          >
            Back to Lobby
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-[#b45309] hover:bg-[#d97706] text-xs font-bold text-white cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
};
