import React from 'react';

interface ColorTokenProps {
  colorHex: string;
  x?: number;
  y?: number;
  disableFilter?: boolean;
}

function darkenHex(hex: string): string {
  switch (hex.toLowerCase()) {
    case '#9c2520':
      return '#681613';
    case '#204f87':
      return '#133157';
    case '#23613e':
      return '#143c25';
    case '#b8841e':
      return '#7d570f';
    default:
      return '#2a1d12';
  }
}

export const VillageToken: React.FC<ColorTokenProps> = ({
  colorHex,
  disableFilter = false,
}) => {
  const darkRoof = darkenHex(colorHex);
  return (
    <g filter={disableFilter ? undefined : 'url(#tokenDropShadow)'}>
      {/* Carved Oak & Brass Medallion Ring */}
      <circle cx="0" cy="0" r="18" fill="#efe2c4" stroke="#4f341b" strokeWidth="3.2" />
      <circle cx="0" cy="0" r="15.2" fill="#e5d3aa" stroke="#8a6437" strokeWidth="1.2" />
      {/* Mini Heraldic Pennant */}
      <path d="M-12,-10 L-7,-10 L-7,1 L-9.5,-1.5 L-12,1 Z" fill={colorHex} stroke="#24170c" strokeWidth="1" />
      {/* Half-Timbered Medieval Cottage */}
      <polygon points="-9,9 -9,-1 1,-1 1,9" fill="#d9c49e" stroke="#2a1d12" strokeWidth="1.3" />
      <polygon points="1,9 1,-1 10,-4 10,6" fill="#bda37c" stroke="#2a1d12" strokeWidth="1.3" />
      {/* Timber Framing & Door */}
      <rect x="-5.5" y="3" width="3.5" height="6" fill="#4f331a" />
      <line x1="-9" y1="2" x2="1" y2="2" stroke="#5b3c1f" strokeWidth="1.1" />
      <rect x="4" y="1" width="3" height="3" fill="#f6c959" stroke="#2a1d12" strokeWidth="0.8" />
      {/* Shingled Roof */}
      <polygon points="-11,-1 -4,-10 3,-1" fill={colorHex} stroke="#24170c" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="-4,-10 6,-12 12,-4 3,-1" fill={darkRoof} stroke="#24170c" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Chimney */}
      <rect x="4.5" y="-12.5" width="3" height="4.5" fill="#7c6d5c" stroke="#24170c" strokeWidth="1" />
    </g>
  );
};

export const StrongholdToken: React.FC<ColorTokenProps> = ({
  colorHex,
  disableFilter = false,
}) => {
  const darkRoof = darkenHex(colorHex);
  return (
    <g filter={disableFilter ? undefined : 'url(#tokenDropShadow)'}>
      {/* Carved Oak & Brass Medallion Ring */}
      <circle cx="0" cy="0" r="21.5" fill="#efe2c4" stroke="#4f341b" strokeWidth="3.4" />
      <circle cx="0" cy="0" r="18.2" fill="#e5d3aa" stroke="#8a6437" strokeWidth="1.2" />
      {/* Twin Banners */}
      <path d="M-14,-11 L-10,-11 L-10,-2 L-12,-4 L-14,-2 Z" fill={colorHex} stroke="#24170c" strokeWidth="0.9" />
      <path d="M10,-11 L14,-11 L14,-2 L12,-4 L10,-2 Z" fill={colorHex} stroke="#24170c" strokeWidth="0.9" />
      {/* Stone Curtain Wall & Gate */}
      <polygon points="-13,11 -13,-1 13,-1 13,11" fill="#a89e8f" stroke="#24170c" strokeWidth="1.4" />
      <path d="M-3,11 L-3,5 A3,3 0 0 1 3,5 L3,11 Z" fill="#3a2716" />
      {/* Left & Right Corner Turrets */}
      <rect x="-14" y="-6" width="6.5" height="15" fill="#b8aea0" stroke="#24170c" strokeWidth="1.3" />
      <polygon points="-15,-6 -10.75,-12 -6.5,-6" fill={colorHex} stroke="#24170c" strokeWidth="1.2" />
      <rect x="7.5" y="-6" width="6.5" height="15" fill="#9a9081" stroke="#24170c" strokeWidth="1.3" />
      <polygon points="6.5,-6 10.75,-12 15,-6" fill={darkRoof} stroke="#24170c" strokeWidth="1.2" />
      {/* Central Keep Tower */}
      <rect x="-5.5" y="-11" width="11" height="14" fill="#c7bdb0" stroke="#24170c" strokeWidth="1.4" />
      <polygon points="-6.5,-11 0,-18 6.5,-11" fill={colorHex} stroke="#24170c" strokeWidth="1.3" strokeLinejoin="round" />
    </g>
  );
};

export const CitadelToken: React.FC<ColorTokenProps> = ({
  colorHex,
  disableFilter = false,
}) => {
  return (
    <g filter={disableFilter ? undefined : 'url(#tokenDropShadow)'}>
      <circle cx="0" cy="0" r="24" fill="none" stroke="#f6c959" strokeWidth="2.4" strokeDasharray="5 3" />
      <StrongholdToken colorHex={colorHex} disableFilter />
      <polygon points="0,-24 -4.5,-17 4.5,-17" fill="#f6c959" stroke="#24170c" strokeWidth="1.2" />
    </g>
  );
};

export const CobbleRoadSegment: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  colorHex: string;
}> = ({ x1, y1, x2, y2, colorHex }) => {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Banner post offset slightly perpendicular to the cobblestone road
  const bx1 = x1 + dx * 0.3 + nx * 7.5;
  const by1 = y1 + dy * 0.3 + ny * 7.5;
  const bx2 = x1 + dx * 0.7 - nx * 7.5;
  const by2 = y1 + dy * 0.7 - ny * 7.5;

  return (
    <g>
      {/* Stone Road Edge */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#2f2113"
        strokeWidth="13.5"
        strokeLinecap="round"
      />
      {/* Cobblestone Fill */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#b5ab99"
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      {/* Cobble Stone Pattern */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#6d6253"
        strokeWidth="8.5"
        strokeDasharray="3 5"
      />
      {/* Player Colored Banner Strip & Twin Pennants */}
      <line
        x1={x1 + dx * 0.14}
        y1={y1 + dy * 0.14}
        x2={x2 - dx * 0.14}
        y2={y2 - dy * 0.14}
        stroke={colorHex}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <circle cx={bx1} cy={by1} r="3.4" fill={colorHex} stroke="#24170c" strokeWidth="1.2" />
      <circle cx={bx2} cy={by2} r="3.4" fill={colorHex} stroke="#24170c" strokeWidth="1.2" />
      <circle cx={mx} cy={my} r="2.6" fill="#f4e6c3" stroke={colorHex} strokeWidth="1.8" />
    </g>
  );
};

export const OutlawBaronToken: React.FC = () => (
  <g filter="url(#tokenDropShadow)" pointerEvents="none">
    {/* Iron Spiked Ring */}
    <polygon
      points="0,-24 5,-17 14,-19 14,-10 23,-9 18,-1 23,8 14,10 14,19 5,17 0,24 -5,17 -14,19 -14,10 -23,8 -18,-1 -23,-9 -14,-10 -14,-19 -5,-17"
      fill="#7f858d"
      stroke="#1e1712"
      strokeWidth="1.8"
    />
    <circle cx="0" cy="0" r="16.5" fill="#d9cbb0" stroke="#2b1e15" strokeWidth="2.2" />
    {/* Cloaked Outlaw Figure with Staff & Glowing Lantern */}
    <path d="M-8,14 L-6,-3 L0,-11 L6,-3 L8,14 Z" fill="#2c2a2c" stroke="#14110f" strokeWidth="1.4" />
    <circle cx="0" cy="-7" r="4.5" fill="#181618" stroke="#2c2a2c" strokeWidth="1.2" />
    {/* Staff */}
    <line x1="8" y1="-11" x2="9" y2="14" stroke="#5b3c1f" strokeWidth="2" strokeLinecap="round" />
    {/* Glowing Amber Lantern */}
    <line x1="-8" y1="2" x2="-10" y2="6" stroke="#2b1e15" strokeWidth="1.2" />
    <rect x="-12.5" y="6" width="5" height="6.5" rx="1" fill="#f5b83d" stroke="#2b1e15" strokeWidth="1.2" />
  </g>
);

export const LongestRoadCrestIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" className="shrink-0" aria-hidden="true">
    <circle cx="14" cy="14" r="12.5" fill="#f2e1b6" stroke="#7d5816" strokeWidth="2" />
    <ellipse cx="14" cy="18.5" rx="7" ry="3.2" fill="#7d1e1a" stroke="#2b1610" strokeWidth="1.2" />
    <path
      d="M7 16l2-7 5 3.5L19 9l2 7z"
      fill="#eab308"
      stroke="#3b2609"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="8.5" r="1.5" fill="#b91c1c" />
  </svg>
);

export const LordProtectorCrestIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" className="shrink-0" aria-hidden="true">
    <circle cx="14" cy="14" r="12.5" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
    <line x1="7.5" y1="20.5" x2="20.5" y2="7.5" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="20.5" y1="20.5" x2="7.5" y2="7.5" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
    <path
      d="M9 9.5h10v5.5c0 3.5-5 6.2-5 6.2s-5-2.7-5-6.2V9.5z"
      fill="#cbd5e1"
      stroke="#1e293b"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);
