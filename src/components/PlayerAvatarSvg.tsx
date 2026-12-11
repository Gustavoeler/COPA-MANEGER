import React from 'react';
import { Position } from '../types/game';

interface PlayerAvatarSvgProps {
  seedKey: string;
  playerName: string;
  position: Position;
  realClub: string;
  size?: number;
}

const SKIN_TONES = ['#F7D7C4', '#EDB99A', '#D69973', '#AE714B', '#7B4B2D', '#52301C'];
const HAIR_COLORS = ['#18181B', '#3F2718', '#5C3A21', '#B4833E', '#27272A', '#71717A'];

const CLUB_COLOR_MAP: Record<string, [string, string]> = {
  Flamengo: ['#DC2626', '#111827'],
  Palmeiras: ['#15803D', '#FFFFFF'],
  Botafogo: ['#111827', '#F8FAFC'],
  Corinthians: ['#F8FAFC', '#111827'],
  'São Paulo': ['#FFFFFF', '#DC2626'],
  'Atlético-MG': ['#111827', '#FFFFFF'],
  Internacional: ['#DC2626', '#FFFFFF'],
  Fluminense: ['#7F1D1D', '#15803D'],
  Grêmio: ['#0284C7', '#111827'],
  Cruzeiro: ['#1D4ED8', '#FFFFFF'],
  Vasco: ['#F8FAFC', '#111827'],
  Bahia: ['#1D4ED8', '#DC2626'],
  Fortaleza: ['#1D4ED8', '#DC2626'],
  Santos: ['#FFFFFF', '#FACC15'],
  'RB Bragantino': ['#F8FAFC', '#DC2626'],
  Vitória: ['#DC2626', '#111827'],
  Sport: ['#DC2626', '#111827'],
  Ceará: ['#111827', '#F8FAFC'],
  Juventude: ['#16A34A', '#FFFFFF'],
  Mirassol: ['#FACC15', '#15803D'],
  'Base do Clube': ['#16A34A', '#052E16'],
};

export function getClubOriginColors(realClub: string): [string, string] {
  return CLUB_COLOR_MAP[realClub] || ['#16A34A', '#0F172A'];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const PlayerAvatarSvg: React.FC<PlayerAvatarSvgProps> = ({
  seedKey,
  playerName,
  position,
  realClub,
  size = 86,
}) => {
  const h = hashSeed(seedKey + playerName);
  const skin = SKIN_TONES[h % SKIN_TONES.length];
  const hairColor = HAIR_COLORS[(h >> 3) % HAIR_COLORS.length];
  const hairStyle = (h >> 6) % 6; // 0..5 distinct cartoon styles
  const hasBeard = ((h >> 9) % 4) === 0;
  const smileWide = ((h >> 11) % 2) === 0;
  const [c1, c2] =
    position === 'GK' ? ['#F59E0B', '#0F172A'] : getClubOriginColors(realClub);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Ilustração estilizada do jogador ${playerName}, posição ${position}`}
      className="select-none shrink-0"
    >
      <defs>
        <clipPath id={`av-clip-${h}`}>
          <rect x="0" y="0" width="120" height="120" rx="18" />
        </clipPath>
      </defs>

      <g clipPath={`url(#av-clip-${h})`}>
        {/* Soft jersey shoulder silhouette */}
        <path
          d="M16 122 C16 90 36 82 60 82 C84 82 104 90 104 122 Z"
          fill={c1}
          stroke="rgba(15,23,42,0.22)"
          strokeWidth="2"
        />
        {/* Vertical center stripe */}
        <path d="M51 82 L69 82 L71 122 L49 122 Z" fill={c2} opacity="0.88" />
        {/* Collar */}
        <path
          d="M46 82 Q60 94 74 82"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Neck */}
        <rect x="51" y="68" width="18" height="18" rx="6" fill={skin} />
        <path d="M51 74 Q60 79 69 74 L69 68 L51 68 Z" fill="rgba(0,0,0,0.12)" />

        {/* Ears */}
        <circle cx="35" cy="52" r="5.5" fill={skin} />
        <circle cx="85" cy="52" r="5.5" fill={skin} />

        {/* Cartoon Head */}
        <rect x="36" y="25" width="48" height="52" rx="22" fill={skin} />

        {/* Hair Styles */}
        {hairStyle === 0 && (
          <path
            d="M35 44 C35 23 48 18 60 18 C72 18 85 23 85 44 C82 33 73 29 60 29 C47 29 38 33 35 44 Z"
            fill={hairColor}
          />
        )}
        {hairStyle === 1 && (
          <path
            d="M36 42 C34 22 47 14 62 15 C78 16 86 26 84 42 L78 33 C70 29 48 31 36 42 Z"
            fill={hairColor}
          />
        )}
        {hairStyle === 2 && (
          <path
            d="M37 40 C38 24 49 17 60 17 C71 17 82 24 83 40 C75 30 45 30 37 40 Z"
            fill={hairColor}
          />
        )}
        {hairStyle === 3 && (
          <path
            d="M35 42 C33 17 47 12 60 12 C73 12 87 17 85 42 L80 35 L73 27 L60 32 L47 27 L40 35 Z"
            fill={hairColor}
          />
        )}
        {hairStyle === 4 && (
          <path
            d="M38 36 C42 23 50 20 60 20 C70 20 78 23 82 36 C73 30 47 30 38 36 Z"
            fill={hairColor}
          />
        )}
        {hairStyle === 5 && (
          <path
            d="M36 39 Q60 14 84 39 L80 30 Q60 21 40 30 Z"
            fill={hairColor}
          />
        )}

        {/* Eyebrows */}
        <path d="M43 43 Q48 40 53 43" stroke={hairColor} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M67 43 Q72 40 77 43" stroke={hairColor} strokeWidth="2.5" strokeLinecap="round" fill="none" />

        {/* Friendly Cartoon Eyes */}
        <circle cx="48" cy="50" r="3" fill="#0F172A" />
        <circle cx="72" cy="50" r="3" fill="#0F172A" />
        <circle cx="49" cy="49" r="1" fill="#FFFFFF" />
        <circle cx="73" cy="49" r="1" fill="#FFFFFF" />

        {/* Nose */}
        <path d="M60 51 L58 58 L62 59" stroke="rgba(0,0,0,0.22)" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Optional Beard */}
        {hasBeard && (
          <path
            d="M39 58 C39 74 50 79 60 79 C70 79 81 74 81 58 C78 65 70 70 60 70 C50 70 42 65 39 58 Z"
            fill={hairColor}
            opacity="0.72"
          />
        )}

        {/* Smile */}
        {smileWide ? (
          <path d="M51 64 Q60 70 69 64" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M53 65 Q60 69 67 65" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
};
