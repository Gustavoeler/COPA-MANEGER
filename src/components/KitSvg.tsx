import React, { useId } from 'react';
import { CrestConfig, KitDesign } from '../types/game';
import { CrestSvg } from './CrestSvg';

interface KitSvgProps {
  kit: KitDesign;
  crest?: CrestConfig;
  size?: number;
  label?: string;
}

export const KitSvg: React.FC<KitSvgProps> = ({ kit, crest, size = 140, label }) => {
  const uid = useId().replace(/:/g, '');
  const shirtClip = `shirt-clip-${uid}`;
  const shirtPath =
    'M26,14 L39,9 C44,16 56,16 61,9 L74,14 L92,30 L81,45 L70,38 L70,74 L30,74 L30,38 L19,45 L8,30 Z';

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex items-center justify-center">
        <svg width={size} height={size * 1.16} viewBox="0 0 100 116" aria-hidden="true">
          <defs>
            <clipPath id={shirtClip}>
              <path d={shirtPath} />
            </clipPath>
          </defs>

          {/* Jersey */}
          <g clipPath={`url(#${shirtClip})`}>
            <rect x="0" y="0" width="100" height="80" fill={kit.primaryColor} />
            {kit.pattern === 'stripes' && (
              <>
                <rect x="33" y="0" width="8" height="80" fill={kit.secondaryColor} />
                <rect x="49" y="0" width="8" height="80" fill={kit.secondaryColor} />
                <rect x="65" y="0" width="8" height="80" fill={kit.secondaryColor} />
              </>
            )}
            {kit.pattern === 'hoops' && (
              <>
                <rect x="0" y="21" width="100" height="10" fill={kit.secondaryColor} />
                <rect x="0" y="40" width="100" height="10" fill={kit.secondaryColor} />
                <rect x="0" y="59" width="100" height="10" fill={kit.secondaryColor} />
              </>
            )}
            {kit.pattern === 'sash' && (
              <polygon points="15,70 73,12 85,22 27,80" fill={kit.secondaryColor} />
            )}
            {kit.pattern === 'half' && (
              <rect x="50" y="0" width="50" height="80" fill={kit.secondaryColor} />
            )}
            {(kit.pattern === 'sleeves' || kit.pattern === 'collarSleeves') && (
              <>
                <rect x="0" y="0" width="30" height="52" fill={kit.secondaryColor} />
                <rect x="70" y="0" width="30" height="52" fill={kit.secondaryColor} />
              </>
            )}
            {kit.pattern === 'checkered' && (
              <>
                {[25, 42, 59].map((x, xi) =>
                  [12, 29, 46, 63].map((y, yi) =>
                    (xi + yi) % 2 === 1 ? (
                      <rect key={`${x}-${y}`} x={x} y={y} width="17" height="17" fill={kit.secondaryColor} />
                    ) : null
                  )
                )}
              </>
            )}

            {/* Subtle jersey seam */}
            <rect x="0" y="0" width="100" height="80" fill="url(#shade)" opacity="0.06" />
          </g>

          <path
            d={shirtPath}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Collar */}
          <path
            d="M39,9 C44,19 56,19 61,9"
            fill="none"
            stroke={kit.secondaryColor}
            strokeWidth={kit.pattern === 'collarSleeves' ? '4.5' : '3.2'}
          />

          {/* Shorts */}
          <path
            d="M32,77 L68,77 L72,98 L53,98 L50,87 L47,98 L28,98 Z"
            fill={kit.shortsColor}
            stroke="#CBD5E1"
            strokeWidth="1.4"
          />

          {/* Socks */}
          <rect x="34" y="102" width="10" height="12" rx="2.5" fill={kit.socksColor} stroke="#CBD5E1" strokeWidth="0.8" />
          <rect x="56" y="102" width="10" height="12" rx="2.5" fill={kit.socksColor} stroke="#CBD5E1" strokeWidth="0.8" />
        </svg>

        {crest && (
          <div
            className="absolute pointer-events-none"
            style={{ top: size * 0.28, left: size * 0.56 }}
          >
            <CrestSvg crest={crest} size={Math.max(18, Math.round(size * 0.17))} />
          </div>
        )}
      </div>

      {label && <span className="text-sm font-semibold text-slate-700">{label}</span>}
    </div>
  );
};
