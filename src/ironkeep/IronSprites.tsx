import React, { useId } from 'react';
import type {
  IronBuildingId,
  IronDirection,
  IronEnemyType,
  IronResourceType,
} from './types.ts';

// Verified crop rects on /assets/aistudio/image_7dc345e9_570d100d.jpg (864x1152)
interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SHEET_RESOURCE_CROPS: Partial<Record<IronResourceType, CropRect>> = {
  copper: { x: 42, y: 115, w: 152, h: 135 },
  lead: { x: 205, y: 118, w: 145, h: 132 },
  coal: { x: 365, y: 118, w: 140, h: 132 },
  thorium: { x: 685, y: 110, w: 135, h: 150 },
};

const SheetCropIcon: React.FC<{
  rect: CropRect;
  size: number;
  label: string;
}> = ({ rect, size, label }) => {
  const uid = useId().replace(/:/g, '_');
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${rect.x} ${rect.y} ${rect.w} ${rect.h}`}
      role="img"
      aria-label={label}
      className="shrink-0 drop-shadow"
    >
      <defs>
        <clipPath id={`clip_${uid}`}>
          <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx="18" />
        </clipPath>
      </defs>
      <image
        href="/assets/aistudio/image_7dc345e9_570d100d.jpg"
        x="0"
        y="0"
        width="864"
        height="1152"
        clipPath={`url(#clip_${uid})`}
      />
    </svg>
  );
};

export const IronResourceSprite: React.FC<{
  type: IronResourceType;
  size?: number;
}> = ({ type, size = 22 }) => {
  const crop = SHEET_RESOURCE_CROPS[type];
  if (crop) {
    return <SheetCropIcon rect={crop} size={size} label={type} />;
  }

  // Bespoke pixel-medieval tokens for crafted & refined metals
  const styles: Record<
    IronResourceType,
    { fill: string; rim: string; accent: string; shape: 'ingot' | 'gem' | 'flame' }
  > = {
    copper: { fill: '#d97706', rim: '#78350f', accent: '#fde68a', shape: 'ingot' },
    lead: { fill: '#94a3b8', rim: '#334155', accent: '#e2e8f0', shape: 'ingot' },
    coal: { fill: '#334155', rim: '#0f172a', accent: '#64748b', shape: 'gem' },
    graphite: { fill: '#475569', rim: '#1e293b', accent: '#cbd5e1', shape: 'ingot' },
    silicon: { fill: '#e2e8f0', rim: '#475569', accent: '#ffffff', shape: 'gem' },
    titanium: { fill: '#38bdf8', rim: '#0369a1', accent: '#bae6fd', shape: 'gem' },
    thorium: { fill: '#a855f7', rim: '#581c87', accent: '#f3e8ff', shape: 'gem' },
    surge: { fill: '#facc15', rim: '#854d0e', accent: '#fef08a', shape: 'gem' },
    pyratite: { fill: '#f97316', rim: '#9a3412', accent: '#fef08a', shape: 'flame' },
  };
  const s = styles[type];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0"
      aria-label={type}
    >
      <circle cx="12" cy="12" r="10.5" fill="#1e150e" stroke={s.rim} strokeWidth="1.5" />
      {s.shape === 'ingot' && (
        <>
          <polygon points="5,15 9,9 19,9 15,15" fill={s.fill} stroke={s.rim} strokeWidth="1" />
          <polygon points="6,17 15,17 19,11 19,13 15,18 6,18" fill={s.rim} />
          <line x1="8" y1="11" x2="16" y2="11" stroke={s.accent} strokeWidth="1.2" />
        </>
      )}
      {s.shape === 'gem' && (
        <>
          <polygon points="12,4 18,9 16,18 8,18 6,9" fill={s.fill} stroke={s.rim} strokeWidth="1.2" />
          <polygon points="12,5 15,10 12,15 9,10" fill={s.accent} opacity="0.85" />
        </>
      )}
      {s.shape === 'flame' && (
        <>
          <path
            d="M12 4 C16 8, 17 12, 16 16 C14 19, 10 19, 8 16 C7 13, 9 9, 12 4 Z"
            fill={s.fill}
            stroke={s.rim}
            strokeWidth="1"
          />
          <path
            d="M12 9 C14 11, 14 14, 12 16 C10 14, 10 11, 12 9 Z"
            fill={s.accent}
          />
        </>
      )}
    </svg>
  );
};

function dirRotationDeg(dir: IronDirection): number {
  switch (dir) {
    case 'N':
      return -90;
    case 'E':
      return 0;
    case 'S':
      return 90;
    case 'W':
      return 180;
  }
}

export const IronBlockSprite: React.FC<{
  type: IronBuildingId;
  dir?: IronDirection;
  size?: number;
}> = ({ type, dir = 'S', size = 44 }) => {
  switch (type) {
    case 'conveyor': {
      const deg = dirRotationDeg(dir);
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Wooden Conveyor">
          <g transform={`rotate(${deg} 24 24)`}>
            <rect x="4" y="10" width="40" height="28" rx="3" fill="#6b4423" stroke="#2c190a" strokeWidth="2" />
            <rect x="6" y="14" width="36" height="20" fill="#8f5d32" />
            <line x1="14" y1="14" x2="14" y2="34" stroke="#4d2e14" strokeWidth="2" />
            <line x1="24" y1="14" x2="24" y2="34" stroke="#4d2e14" strokeWidth="2" />
            <line x1="34" y1="14" x2="34" y2="34" stroke="#4d2e14" strokeWidth="2" />
            {/* Brass gear wheels */}
            <circle cx="24" cy="9" r="4" fill="#c28e42" stroke="#2c190a" strokeWidth="1.2" />
            <circle cx="24" cy="39" r="4" fill="#c28e42" stroke="#2c190a" strokeWidth="1.2" />
            {/* Gold direction arrow */}
            <polygon points="16,21 28,21 28,17 37,24 28,31 28,27 16,27" fill="#fbbf24" stroke="#3c240a" strokeWidth="1.2" />
          </g>
        </svg>
      );
    }
    case 'drill':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Clockwork Drill">
          <rect x="7" y="10" width="34" height="30" rx="4" fill="#64748b" stroke="#1e293b" strokeWidth="2" />
          <rect x="11" y="14" width="26" height="22" rx="2" fill="#475569" />
          {/* Clockwork Brass Gears */}
          <circle cx="17" cy="17" r="7" fill="#d97706" stroke="#451a03" strokeWidth="1.5" />
          <circle cx="17" cy="17" r="3" fill="#fef08a" />
          <circle cx="31" cy="18" r="5" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
          {/* Steel Drill Bit */}
          <polygon points="24,19 33,31 24,42 15,31" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="18" y1="28" x2="30" y2="32" stroke="#64748b" strokeWidth="2" />
          <line x1="19" y1="33" x2="29" y2="36" stroke="#64748b" strokeWidth="2" />
        </svg>
      );
    case 'router':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Timber Router">
          <rect x="16" y="4" width="16" height="40" rx="2" fill="#8f5d32" stroke="#2c190a" strokeWidth="1.8" />
          <rect x="4" y="16" width="40" height="16" rx="2" fill="#8f5d32" stroke="#2c190a" strokeWidth="1.8" />
          <rect x="12" y="12" width="24" height="24" rx="4" fill="#6b4423" stroke="#2c190a" strokeWidth="2" />
          <circle cx="24" cy="24" r="7" fill="#d97706" stroke="#451a03" strokeWidth="1.6" />
          <circle cx="24" cy="24" r="2.8" fill="#fef08a" />
        </svg>
      );
    case 'steam_boiler':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Steam Boiler">
          <rect x="7" y="11" width="34" height="30" rx="4" fill="#475569" stroke="#1e293b" strokeWidth="2" />
          <ellipse cx="24" cy="19" rx="12" ry="7" fill="#b45309" stroke="#451a03" strokeWidth="1.6" />
          <rect x="14" y="25" width="20" height="12" rx="2" fill="#1e293b" />
          <path d="M18 35 C18 28, 22 26, 24 31 C26 26, 30 29, 30 35 Z" fill="#f97316" />
          <circle cx="24" cy="33" r="3" fill="#fef08a" />
          <rect x="33" y="5" width="6" height="10" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      );
    case 'rune_reactor':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Rune Reactor">
          <polygon points="24,4 42,14 42,36 24,44 6,36 6,14" fill="#312e81" stroke="#0f172a" strokeWidth="2" />
          <polygon points="24,9 36,16 36,33 24,39 12,33 12,16" fill="#4c1d95" stroke="#a855f7" strokeWidth="1.5" />
          <polygon points="24,11 31,24 24,35 17,24" fill="#e879f9" stroke="#ffffff" strokeWidth="1" />
          <circle cx="24" cy="24" r="3.5" fill="#fdf4ff" />
        </svg>
      );
    case 'forge_smelter':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Forge Smelter">
          <rect x="6" y="10" width="36" height="32" rx="4" fill="#57534e" stroke="#1c1917" strokeWidth="2" />
          <polygon points="10,12 18,5 30,5 38,12" fill="#78716c" stroke="#1c1917" strokeWidth="1.6" />
          <path d="M15 39 L15 24 C15 19, 33 19, 33 24 L33 39 Z" fill="#1c1917" />
          <ellipse cx="24" cy="31" rx="6" ry="7" fill="#f97316" />
          <ellipse cx="24" cy="33" rx="3.5" ry="4" fill="#fde047" />
        </svg>
      );
    case 'wall_copper':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Copper Bastion">
          <rect x="4" y="6" width="40" height="36" rx="2" fill="#b45309" stroke="#451a03" strokeWidth="2" />
          <rect x="6" y="6" width="8" height="7" fill="#d97706" stroke="#451a03" strokeWidth="1.4" />
          <rect x="20" y="6" width="8" height="7" fill="#d97706" stroke="#451a03" strokeWidth="1.4" />
          <rect x="34" y="6" width="8" height="7" fill="#d97706" stroke="#451a03" strokeWidth="1.4" />
          <line x1="4" y1="21" x2="44" y2="21" stroke="#451a03" strokeWidth="1.6" />
          <line x1="4" y1="31" x2="44" y2="31" stroke="#451a03" strokeWidth="1.6" />
          <line x1="24" y1="13" x2="24" y2="21" stroke="#451a03" strokeWidth="1.6" />
          <line x1="15" y1="21" x2="15" y2="31" stroke="#451a03" strokeWidth="1.6" />
          <line x1="33" y1="21" x2="33" y2="31" stroke="#451a03" strokeWidth="1.6" />
        </svg>
      );
    case 'wall_titanium':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Titanium Bastion">
          <rect x="4" y="6" width="40" height="36" rx="2" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <rect x="6" y="6" width="8" height="7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="20" y="6" width="8" height="7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="34" y="6" width="8" height="7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="9" y="17" width="30" height="20" rx="2" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
          <circle cx="14" cy="22" r="2" fill="#bae6fd" />
          <circle cx="34" cy="22" r="2" fill="#bae6fd" />
          <circle cx="14" cy="32" r="2" fill="#bae6fd" />
          <circle cx="34" cy="32" r="2" fill="#bae6fd" />
        </svg>
      );
    case 'wall_surge':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Runed Surge Bastion">
          <rect x="4" y="6" width="40" height="36" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="2" />
          <rect x="7" y="5" width="7" height="7" fill="#64748b" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="20" y="5" width="8" height="7" fill="#64748b" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="34" y="5" width="7" height="7" fill="#64748b" stroke="#1e293b" strokeWidth="1.4" />
          {/* Glowing Golden Runes matching Mindustry Medieval Reskin sprite sheet */}
          <path d="M11 22 L15 16 L19 22 M15 16 L15 24" stroke="#facc15" strokeWidth="2" fill="none" />
          <path d="M23 16 L27 20 L23 24 M23 16 L23 24" stroke="#facc15" strokeWidth="2" fill="none" />
          <path d="M31 24 L35 16 L39 24" stroke="#facc15" strokeWidth="2" fill="none" />
          <line x1="6" y1="30" x2="42" y2="30" stroke="#1e293b" strokeWidth="1.6" />
        </svg>
      );
    case 'duo':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Twin Repeater">
          <polygon points="10,20 24,14 38,20 38,38 24,44 10,38" fill="#64748b" stroke="#1e293b" strokeWidth="2" />
          <rect x="16" y="8" width="6" height="20" rx="2" fill="#d97706" stroke="#451a03" strokeWidth="1.5" />
          <rect x="26" y="8" width="6" height="20" rx="2" fill="#d97706" stroke="#451a03" strokeWidth="1.5" />
          <rect x="13" y="21" width="22" height="10" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.5" />
        </svg>
      );
    case 'scorch':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Dragonflame">
          <polygon points="9,24 24,18 39,24 39,39 24,44 9,39" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          {/* Golden dragon head */}
          <path
            d="M14 26 L18 12 L29 10 L39 16 L32 22 L38 25 L29 30 L16 30 Z"
            fill="#eab308"
            stroke="#451a03"
            strokeWidth="1.6"
          />
          <circle cx="28" cy="16" r="2" fill="#dc2626" />
          {/* Flame puff */}
          <path d="M36 17 C43 13, 46 21, 40 24 C37 22, 37 19, 36 17 Z" fill="#f97316" />
          <circle cx="40" cy="19" r="2" fill="#fef08a" />
        </svg>
      );
    case 'arc':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Storm Obelisk">
          <polygon points="12,42 15,18 33,18 36,42" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <path d="M21 25 L25 29 L21 34 M27 24 L27 35" stroke="#38bdf8" strokeWidth="2" fill="none" />
          <polygon points="24,4 31,13 24,20 17,13" fill="#7dd3fc" stroke="#0284c7" strokeWidth="1.6" />
          <path d="M12 10 L17 12 M36 10 L31 12" stroke="#bae6fd" strokeWidth="2" />
        </svg>
      );
    case 'lancer':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Prism Beam">
          <polygon points="8,24 24,15 40,24 40,39 24,45 8,39" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <polygon points="24,3 31,14 24,23 17,14" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.6" />
          <polygon points="12,18 15,10 18,18" fill="#7dd3fc" />
          <polygon points="30,18 33,10 36,18" fill="#7dd3fc" />
          <line x1="16" y1="26" x2="32" y2="38" stroke="#38bdf8" strokeWidth="1.8" />
          <line x1="32" y1="26" x2="16" y2="38" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      );
    case 'hail':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Siege Mortar">
          <polygon points="8,36 24,28 40,36 24,44" fill="#78350f" stroke="#291507" strokeWidth="2" />
          <g transform="rotate(-35 24 24)">
            <rect x="16" y="8" width="16" height="24" rx="4" fill="#475569" stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="24" cy="9" rx="7" ry="3" fill="#0f172a" />
          </g>
          <circle cx="35" cy="39" r="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
          <circle cx="40" cy="40" r="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        </svg>
      );
    case 'ripple':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Volley Battery">
          <polygon points="7,31 24,22 41,31 41,40 24,45 7,40" fill="#64748b" stroke="#1e293b" strokeWidth="2" />
          <rect x="13" y="10" width="22" height="16" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.8" />
          <circle cx="19" cy="15" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
          <circle cx="25" cy="15" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
          <circle cx="31" cy="15" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
          <circle cx="19" cy="21" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
          <circle cx="25" cy="21" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
          <circle cx="31" cy="21" r="2.6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1" />
        </svg>
      );
    case 'spectre':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Grand Gatling">
          <polygon points="6,27 24,18 42,27 42,40 24,46 6,40" fill="#64748b" stroke="#0f172a" strokeWidth="2" />
          <rect x="12" y="14" width="24" height="16" rx="3" fill="#475569" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="19" y="5" width="18" height="12" rx="2" fill="#d97706" stroke="#451a03" strokeWidth="1.6" />
          <line x1="22" y1="8" x2="38" y2="8" stroke="#fef08a" strokeWidth="1.6" />
          <line x1="22" y1="11" x2="38" y2="11" stroke="#fef08a" strokeWidth="1.6" />
          <line x1="22" y1="14" x2="38" y2="14" stroke="#fef08a" strokeWidth="1.6" />
        </svg>
      );
    case 'meltdown':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Solar Cannon">
          <polygon points="7,28 24,18 41,28 41,41 24,46 7,41" fill="#b45309" stroke="#451a03" strokeWidth="2" />
          {/* 4 solar reflector mirrors */}
          <circle cx="11" cy="21" r="4.5" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" />
          <circle cx="37" cy="21" r="4.5" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" />
          {/* Central Solar Crystal */}
          <polygon points="24,3 32,16 24,29 16,16" fill="#facc15" stroke="#ffffff" strokeWidth="1.5" />
          <polygon points="24,7 28,16 24,24 20,16" fill="#fef9c3" />
        </svg>
      );
    case 'bottomless_vault':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Bottomless Vault">
          <rect x="7" y="12" width="34" height="28" rx="4" fill="#78350f" stroke="#fbbf24" strokeWidth="2" />
          <path d="M7 20 L41 20" stroke="#fbbf24" strokeWidth="2" />
          <circle cx="24" cy="22" r="5" fill="#fde047" stroke="#451a03" strokeWidth="1.5" />
          <text x="24" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fef08a">
            ∞
          </text>
        </svg>
      );
    case 'aether_conduit':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Aether Conduit">
          <circle cx="24" cy="24" r="18" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2" />
          <polygon points="26,8 15,26 24,26 21,40 34,21 25,21" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1" />
        </svg>
      );
    case 'crimson_portal':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Crimson Portal">
          <circle cx="24" cy="24" r="19" fill="#450a0a" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="5 3" />
          <circle cx="24" cy="24" r="11" fill="#991b1b" />
          <circle cx="24" cy="24" r="5" fill="#fca5a5" />
        </svg>
      );
  }
};

export const IronEnemySprite: React.FC<{
  type: IronEnemyType;
  size?: number;
}> = ({ type, size = 38 }) => {
  switch (type) {
    case 'dagger':
      return (
        <svg width={size} height={size} viewBox="0 0 44 44" aria-label="Armored Mech">
          {/* Crimson Mech Knight (Dagger) */}
          <rect x="14" y="15" width="16" height="16" rx="3" fill="#64748b" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="16" y="7" width="12" height="9" rx="3" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
          <line x1="18" y1="11" x2="26" y2="11" stroke="#ef4444" strokeWidth="2.4" />
          {/* Twin Arm Cannons */}
          <rect x="8" y="17" width="5" height="13" rx="1.5" fill="#475569" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="31" y="17" width="5" height="13" rx="1.5" fill="#475569" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="14" y="31" width="6" height="8" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="24" y="31" width="6" height="8" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
        </svg>
      );
    case 'crawler':
      return (
        <svg width={size} height={size} viewBox="0 0 44 44" aria-label="Bomb Beetle">
          {/* Spider legs */}
          <path d="M12 20 L4 15 M11 25 L3 26 M13 29 L6 36" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 20 L40 15 M33 25 L41 26 M31 29 L38 36" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="22" cy="24" rx="10" ry="11" fill="#334155" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="22" cy="21" r="6" fill="#ef4444" />
          <circle cx="22" cy="20" r="3" fill="#fde047" />
          <circle cx="19" cy="31" r="2" fill="#f97316" />
          <circle cx="25" cy="31" r="2" fill="#f97316" />
        </svg>
      );
    case 'flare':
      return (
        <svg width={size} height={size} viewBox="0 0 44 44" aria-label="Ornithopter">
          {/* Wooden winged clockwork flyer */}
          <ellipse cx="22" cy="39" rx="10" ry="3" fill="#000000" opacity="0.35" />
          <polygon points="22,19 4,11 7,21 22,25" fill="#d4a373" stroke="#451a03" strokeWidth="1.6" />
          <polygon points="22,19 40,11 37,21 22,25" fill="#d4a373" stroke="#451a03" strokeWidth="1.6" />
          <ellipse cx="22" cy="20" rx="5" ry="11" fill="#92400e" stroke="#451a03" strokeWidth="1.6" />
          <polygon points="18,9 26,9 22,3" fill="#dc2626" />
        </svg>
      );
    case 'reign':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Siege Golem">
          {/* Massive Armored Boss Titan */}
          <path d="M14 10 L10 3 L17 7 M34 10 L38 3 L31 7" stroke="#eab308" strokeWidth="2.6" fill="none" />
          <rect x="11" y="13" width="26" height="20" rx="4" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <rect x="17" y="6" width="14" height="10" rx="3" fill="#64748b" stroke="#0f172a" strokeWidth="1.8" />
          <line x1="19" y1="11" x2="29" y2="11" stroke="#ef4444" strokeWidth="2.8" />
          <rect x="3" y="14" width="8" height="19" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="37" y="14" width="8" height="19" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="13" y="33" width="9" height="11" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="26" y="33" width="9" height="11" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />
        </svg>
      );
  }
};
