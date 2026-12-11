import React, { useId } from 'react';
import type { PortType, ResourceType } from '../types/game.ts';

interface ResourceIconProps {
  type: ResourceType | PortType;
  size?: number;
  className?: string;
}

export const ResourceIcon: React.FC<ResourceIconProps> = ({
  type,
  size = 18,
  className = '',
}) => {
  const uid = useId();
  switch (type) {
    case 'timber':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 2L6 10h4l-3 6h10l-3-6h4L12 2z" fill="#3a8a55" stroke="#182a1e" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="10.5" y="16" width="3" height="6" rx="0.6" fill="#7c4b27" stroke="#182a1e" strokeWidth="1.4" />
        </svg>
      );
    case 'brick':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="6" width="8.5" height="5" rx="0.8" fill="#c95b38" stroke="#261610" strokeWidth="1.5" />
          <rect x="12.5" y="6" width="8.5" height="5" rx="0.8" fill="#b34a2a" stroke="#261610" strokeWidth="1.5" />
          <rect x="7.5" y="12" width="9" height="5" rx="0.8" fill="#d96b47" stroke="#261610" strokeWidth="1.5" />
          <rect x="3" y="12" width="4" height="5" rx="0.6" fill="#9f3f22" stroke="#261610" strokeWidth="1.4" />
          <rect x="17" y="12" width="4" height="5" rx="0.6" fill="#9f3f22" stroke="#261610" strokeWidth="1.4" />
        </svg>
      );
    case 'wool':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 246 246"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`wool_${uid}`}>
              <circle cx="123" cy="123" r="120" />
            </clipPath>
          </defs>
          <g clipPath={`url(#wool_${uid})`}>
            <image
              href="/assets/aistudio/image_62d75aba_8be250d8.jpg"
              x={-312}
              y={-310}
              width={864}
              height={1152}
              preserveAspectRatio="none"
            />
          </g>
        </svg>
      );
    case 'grain':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 246 246"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`grain_${uid}`}>
              <circle cx="123" cy="123" r="120" />
            </clipPath>
          </defs>
          <g clipPath={`url(#grain_${uid})`}>
            <image
              href="/assets/aistudio/image_62d75aba_8be250d8.jpg"
              x={-169}
              y={-690}
              width={864}
              height={1152}
              preserveAspectRatio="none"
            />
          </g>
        </svg>
      );
    case 'iron':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 17l4.5-9.5L14 5l6 6.5L17.5 19H6.5L4 17z"
            fill="#8b99ab"
            stroke="#1b222c"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.5 7.5L13 13l-2.5 6M14 5l-1 8 7-1.5" stroke="#cbd5e1" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'generic_3_1':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke="#2c2217" strokeWidth="1.7" fill="#e8d6ad" />
          <path d="M12 4.5v15M4.5 12h15M6.7 6.7l10.6 10.6M17.3 6.7L6.7 17.3" stroke="#5b4428" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="2.2" fill="#8b5a2b" stroke="#2c2217" strokeWidth="1.2" />
        </svg>
      );
  }
};
