import React from 'react';

interface CircuitNodeDieFaceProps {
  value: number;
  variant: 'cyan' | 'magenta';
  size?: number;
  windUp?: boolean;
  slamming?: boolean;
  lockedFlash?: boolean;
}

const NODE_COORDS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const CircuitNodeDieFace: React.FC<CircuitNodeDieFaceProps> = ({
  value,
  variant,
  size = 38,
  windUp = false,
  slamming = false,
  lockedFlash = false,
}) => {
  const primary = variant === 'cyan' ? '#38bdf8' : '#ec4899';
  const bright = variant === 'cyan' ? '#bae6fd' : '#fbcfe8';
  const nodes = NODE_COORDS[value] ?? NODE_COORDS[1];

  const animClass = slamming
    ? 'cyber-die-slam'
    : windUp
    ? variant === 'cyan'
      ? 'cyber-die-hover-a'
      : 'cyber-die-hover-b'
    : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${animClass}`}
      aria-label={`${variant} circuit die showing ${value}`}
    >
      <defs>
        <linearGradient id={`obs_${variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1b2638" />
          <stop offset="50%" stopColor="#090e17" />
          <stop offset="100%" stopColor="#131c2b" />
        </linearGradient>
      </defs>

      {/* Chamfered Obsidian Body */}
      <polygon
        points="16,4 84,4 96,16 96,84 84,96 16,96 4,84 4,16"
        fill={`url(#obs_${variant})`}
        stroke="#475569"
        strokeWidth="3.5"
      />
      <polygon
        points="20,10 80,10 90,20 90,80 80,90 20,90 10,80 10,20"
        fill="#050912"
        stroke={primary}
        strokeWidth="1.6"
        strokeOpacity="0.65"
      />

      {/* Micro Circuit Traces */}
      <g stroke={primary} strokeWidth="1.3" strokeOpacity="0.45" fill="none">
        <path d="M50 10v16M50 74v16M10 50h16M74 50h16" />
        {nodes.map(([nx, ny], idx) =>
          idx > 0 ? (
            <line
              key={`tr_${idx}`}
              x1={nodes[idx - 1][0]}
              y1={nodes[idx - 1][1]}
              x2={nx}
              y2={ny}
            />
          ) : null
        )}
      </g>

      {/* Extruded Hexagonal Circuit Nodes */}
      {nodes.map(([nx, ny], idx) => (
        <g key={`hex_${idx}`}>
          <polygon
            points={hexPoints(nx, ny, 9.2)}
            fill={primary}
            fillOpacity={lockedFlash ? 0.45 : 0.22}
            stroke={lockedFlash ? '#ffffff' : primary}
            strokeWidth="2.2"
          />
          <polygon
            points={hexPoints(nx, ny, 4.4)}
            fill={lockedFlash ? '#ffffff' : bright}
          />
        </g>
      ))}
    </svg>
  );
};

export const CircuitDicePreviewThumb: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <div
    className="relative rounded overflow-hidden border border-[#2a4a73] bg-[#070f1d] shrink-0"
    style={{ width: size * 1.33, height: size }}
  >
    <img
      src="/assets/aistudio/image_16cf6f7_7e934db3.jpg"
      alt="Circuit-Node Obsidian Dice"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover"
    />
  </div>
);

export const OBSIDIAN_SHEET_W = 1152;
export const OBSIDIAN_SHEET_H = 864;

export const OBSIDIAN_CUBE_CROPS = {
  cyan: { x: 145, y: 230, w: 475, h: 475 },
  magenta: { x: 565, y: 135, w: 430, h: 430 },
} as const;

export const ObsidianCubeToken: React.FC<{
  variant: 'cyan' | 'magenta';
  x: number;
  y: number;
  size: number;
  ringColor?: string;
  label?: string;
}> = ({ variant, x, y, size, ringColor, label }) => {
  const crop = OBSIDIAN_CUBE_CROPS[variant];
  const clipId = `obs_cube_clip_${variant}_${crop.w}`;
  const half = size / 2;
  const strokeCol = ringColor ?? (variant === 'cyan' ? '#38bdf8' : '#ec4899');

  return (
    <g transform={`translate(${x - half}, ${y - half})`} className="pointer-events-none">
      <svg width={size} height={size} viewBox={`0 0 ${crop.w} ${crop.h}`}>
        <defs>
          <clipPath id={clipId}>
            <polygon
              points={`${crop.w * 0.16},0 ${crop.w * 0.84},0 ${crop.w},${crop.h * 0.16} ${crop.w},${crop.h * 0.84} ${crop.w * 0.84},${crop.h} ${crop.w * 0.16},${crop.h} 0,${crop.h * 0.84} 0,${crop.h * 0.16}`}
            />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <image
            href="/assets/aistudio/image_16cf6f7_7e934db3.jpg"
            x={-crop.x}
            y={-crop.y}
            width={OBSIDIAN_SHEET_W}
            height={OBSIDIAN_SHEET_H}
            preserveAspectRatio="none"
          />
        </g>
        <polygon
          points={`${crop.w * 0.16},4 ${crop.w * 0.84},4 ${crop.w - 4},${crop.h * 0.16} ${crop.w - 4},${crop.h * 0.84} ${crop.w * 0.84},${crop.h - 4} ${crop.w * 0.16},${crop.h - 4} 4,${crop.h * 0.84} 4,${crop.h * 0.16}`}
          fill="none"
          stroke={strokeCol}
          strokeWidth={Math.max(18, crop.w * 0.055)}
        />
      </svg>
      {label && (
        <text
          x={half}
          y={half + 3.5}
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="900"
          fill="#ffffff"
          stroke="#040914"
          strokeWidth="2.5"
          paintOrder="stroke"
          fontFamily="JetBrains Mono, monospace"
        >
          {label}
        </text>
      )}
    </g>
  );
};
