import React, { useId } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Player, PlayerRarity, Position } from '../types/game';
import { getPlayerRarity, RARITY_META } from '../engine/rarity';
import { getClubOriginColors, PlayerAvatarSvg } from './PlayerAvatarSvg';

interface PlayerCardProps {
  player: Player;
  size?: 'md' | 'lg';
  actionLabel?: string;
  actionDisabled?: boolean;
  disabledReason?: string;
  onAction?: () => void;
  selected?: boolean;
  revealDelayMs?: number;
  animateReveal?: boolean;
}

const POSITION_PT: Record<Position, string> = {
  GK: 'GOL',
  DEF: 'DEF',
  MID: 'MEI',
  ATT: 'ATA',
};

interface CardPalette {
  gradTop: string;
  gradMid: string;
  gradBot: string;
  outerBorder: string;
  innerBorder: string;
  lineAccent: string;
  shardColor: string;
  diamondStroke: string;
  halftoneColor: string;
  textMain: string;
  textMuted: string;
  railBg: string;
  bottomLabel: string;
}

const BRASILEIRAO_PALETTES: Record<PlayerRarity, CardPalette> = {
  BRONZE: {
    gradTop: '#9A5B2D',
    gradMid: '#6E3B19',
    gradBot: '#1B2A20',
    outerBorder: '#E6A96E',
    innerBorder: '#43200B',
    lineAccent: '#F59E0B',
    shardColor: '#FDE68A',
    diamondStroke: '#22C55E',
    halftoneColor: '#1E1108',
    textMain: '#FFFBEB',
    textMuted: '#FDE68A',
    railBg: 'rgba(15, 23, 20, 0.28)',
    bottomLabel: 'BRASILEIRÃO · COMUM',
  },
  PRATA: {
    gradTop: '#F1F5F9',
    gradMid: '#CBD5E1',
    gradBot: '#94A3B8',
    outerBorder: '#38BDF8',
    innerBorder: '#1E293B',
    lineAccent: '#059669',
    shardColor: '#FFFFFF',
    diamondStroke: '#059669',
    halftoneColor: '#1E293B',
    textMain: '#0F172A',
    textMuted: '#1E293B',
    railBg: 'rgba(255, 255, 255, 0.42)',
    bottomLabel: 'BRASILEIRÃO · BOM',
  },
  OURO: {
    gradTop: '#FACC15',
    gradMid: '#CA8A04',
    gradBot: '#064E3B',
    outerBorder: '#FEF08A',
    innerBorder: '#022C22',
    lineAccent: '#4ADE80',
    shardColor: '#FEF9C3',
    diamondStroke: '#10B981',
    halftoneColor: '#052E16',
    textMain: '#FFFFFF',
    textMuted: '#FEF08A',
    railBg: 'rgba(6, 78, 59, 0.32)',
    bottomLabel: 'BRASILEIRÃO · OURO',
  },
  OURO_ESPECIAL: {
    gradTop: '#059669',
    gradMid: '#065F46',
    gradBot: '#1E3A8A',
    outerBorder: '#22D3EE',
    innerBorder: '#FACC15',
    lineAccent: '#FACC15',
    shardColor: '#FDE047',
    diamondStroke: '#34D399',
    halftoneColor: '#022C22',
    textMain: '#FFFFFF',
    textMuted: '#FDE047',
    railBg: 'rgba(2, 44, 34, 0.36)',
    bottomLabel: 'CRAQUE BRASILEIRÃO',
  },
  LENDARIO: {
    gradTop: '#16A34A',
    gradMid: '#064E3B',
    gradBot: '#0B1120',
    outerBorder: '#FACC15',
    innerBorder: '#34D399',
    lineAccent: '#FDE047',
    shardColor: '#FACC15',
    diamondStroke: '#FDE047',
    halftoneColor: '#020617',
    textMain: '#FFFFFF',
    textMuted: '#FDE047',
    railBg: 'rgba(2, 6, 23, 0.42)',
    bottomLabel: 'ESTRELA LENDÁRIA',
  },
};

function getClubShortCode(realClub: string): string {
  const clean = realClub.replace(/^RB\s+/i, '').trim();
  const words = clean.split(/[\s-]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  }
  return clean.slice(0, 3).toUpperCase();
}

const MiniCountryFlag: React.FC<{ nationality: string }> = ({ nationality }) => {
  const nat = nationality.toLowerCase();
  if (nat.includes('brasil')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="19" fill="#009C3B" />
        <polygon points="14,2.2 25.2,9.5 14,16.8 2.8,9.5" fill="#FFDF00" />
        <circle cx="14" cy="9.5" r="4.1" fill="#002776" />
        <path d="M10.2 8.7 Q14 10.6 17.8 9.2" stroke="#FFFFFF" strokeWidth="1" fill="none" />
      </svg>
    );
  }
  if (nat.includes('argentin')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="6.3" y="0" fill="#74ACDF" />
        <rect width="28" height="6.4" y="6.3" fill="#FFFFFF" />
        <rect width="28" height="6.3" y="12.7" fill="#74ACDF" />
        <circle cx="14" cy="9.5" r="2.1" fill="#F6B40E" />
      </svg>
    );
  }
  if (nat.includes('urugu')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="19" fill="#FFFFFF" />
        <rect y="3" width="28" height="2.4" fill="#0038A8" />
        <rect y="8" width="28" height="2.4" fill="#0038A8" />
        <rect y="13" width="28" height="2.4" fill="#0038A8" />
        <rect width="10" height="9" fill="#FFFFFF" />
        <circle cx="5" cy="4.5" r="2.2" fill="#FCD116" />
      </svg>
    );
  }
  if (nat.includes('col')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="9.5" y="0" fill="#FCD116" />
        <rect width="28" height="4.75" y="9.5" fill="#003893" />
        <rect width="28" height="4.75" y="14.25" fill="#CE1126" />
      </svg>
    );
  }
  if (nat.includes('paragu')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="6.3" y="0" fill="#D52B1E" />
        <rect width="28" height="6.4" y="6.3" fill="#FFFFFF" />
        <rect width="28" height="6.3" y="12.7" fill="#0038A8" />
        <circle cx="14" cy="9.5" r="1.8" fill="#FACC15" />
      </svg>
    );
  }
  if (nat.includes('chil')) {
    return (
      <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
        <rect width="28" height="9.5" y="0" fill="#FFFFFF" />
        <rect width="28" height="9.5" y="9.5" fill="#D52B1E" />
        <rect width="10" height="9.5" fill="#0039A6" />
        <circle cx="5" cy="4.75" r="1.8" fill="#FFFFFF" />
      </svg>
    );
  }
  // Equador / other South American triband
  return (
    <svg viewBox="0 0 28 19" className="w-7 h-[18px] rounded-[2px] shadow-2xs border border-white/40">
      <rect width="28" height="9" y="0" fill="#FFD100" />
      <rect width="28" height="5" y="9" fill="#0072CE" />
      <rect width="28" height="5" y="14" fill="#EF3340" />
    </svg>
  );
};

// Classic FUT Shield Silhouette matching user reference cards (viewBox 0 0 240 336)
const SHIELD_PATH =
  'M 14 44 C 44 38, 66 24, 82 14 C 94 24, 106 24, 120 8 C 134 24, 146 24, 158 14 C 174 24, 196 38, 226 44 L 226 280 C 226 298, 172 308, 120 330 C 68 308, 14 298, 14 280 Z';

const INNER_SHIELD_PATH =
  'M 19 48 C 47 42, 68 29, 83 19 C 95 29, 106 29, 120 14 C 134 29, 145 29, 157 19 C 172 29, 193 42, 221 48 L 221 278 C 221 293, 170 303, 120 324 C 70 303, 19 293, 19 278 Z';

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  size = 'md',
  actionLabel,
  actionDisabled = false,
  disabledReason,
  onAction,
  selected = false,
  revealDelayMs = 0,
  animateReveal = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const rarity = getPlayerRarity(player);
  const meta = RARITY_META[rarity];
  const palette = BRASILEIRAO_PALETTES[rarity];
  const [clubColorA, clubColorB] = getClubOriginColors(player.realClub);

  const isLarge = size === 'lg';
  const isSilver = rarity === 'PRATA';

  const leftStats = [
    { label: 'VEL', val: player.attributes.pace },
    { label: 'FIN', val: player.attributes.shooting },
    { label: 'PAS', val: player.attributes.passing },
  ];
  const rightStats = [
    { label: 'DRI', val: player.attributes.dribbling },
    { label: 'DEF', val: player.attributes.defending },
    { label: 'FIS', val: player.attributes.physical },
  ];

  const textShadowStyle = isSilver
    ? undefined
    : { textShadow: '0 1px 3px rgba(0,0,0,0.42)' };

  return (
    <article
      style={animateReveal ? { animationDelay: `${revealDelayMs}ms` } : undefined}
      className={`flex flex-col items-center gap-2 ${
        animateReveal ? 'animate-card-reveal' : ''
      }`}
    >
      {/* FUT Shield Card Container */}
      <div
        onClick={!actionDisabled && onAction ? onAction : undefined}
        className={`relative w-full select-none transition-transform duration-200 ${
          isLarge ? 'max-w-[295px]' : 'max-w-[248px]'
        } aspect-[240/336] ${
          !actionDisabled && onAction ? 'cursor-pointer hover:-translate-y-1.5 active:scale-[0.98]' : ''
        } ${
          selected ? 'ring-4 ring-emerald-400 rounded-3xl drop-shadow-[0_12px_24px_rgba(16,185,129,0.45)]' : 'drop-shadow-[0_10px_18px_rgba(15,23,42,0.22)]'
        }`}
      >
        {/* Layered SVG Shield + Brasileirão Geometric Background */}
        <svg
          viewBox="0 0 240 336"
          className="absolute inset-0 w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor={palette.gradTop} />
              <stop offset="52%" stopColor={palette.gradMid} />
              <stop offset="100%" stopColor={palette.gradBot} />
            </linearGradient>

            <radialGradient id={`glow-${uid}`} cx="62%" cy="32%" r="55%">
              <stop offset="0%" stopColor="#FACC15" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#10B981" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>

            <pattern id={`dots-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.25" fill={palette.halftoneColor} opacity="0.24" />
            </pattern>

            <clipPath id={`clip-${uid}`}>
              <path d={INNER_SHIELD_PATH} />
            </clipPath>
          </defs>

          {/* Outer luminous shield rim */}
          <path
            d={SHIELD_PATH}
            fill={palette.innerBorder}
            stroke={palette.outerBorder}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Clipped Brasileirão interior artwork */}
          <g clipPath={`url(#clip-${uid})`}>
            <rect x="0" y="0" width="240" height="336" fill={`url(#bg-${uid})`} />
            <rect x="0" y="0" width="240" height="336" fill={`url(#glow-${uid})`} />

            {/* Diagonal faceted shards (upper-right & center) */}
            <polygon points="118,10 230,30 165,112" fill={palette.shardColor} opacity="0.16" />
            <polygon points="165,112 232,68 232,162 128,158" fill={palette.shardColor} opacity="0.11" />
            <polygon points="88,168 188,118 228,142 104,190" fill="#FFFFFF" opacity="0.16" />

            {/* Brasileirão Losango (Diamond) Geometric Pattern */}
            <g stroke={palette.diamondStroke} strokeWidth="1.2" fill="none" opacity="0.28">
              <polygon points="154,38 196,80 154,122 112,80" />
              <polygon points="154,50 184,80 154,110 124,80" />
              <circle cx="154" cy="80" r="16" />
              <polygon points="75,180 120,225 75,270 30,225" opacity="0.4" />
            </g>

            {/* Stadium Turf Arc & Sunburst Stripes */}
            <g stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" fill="none">
              <line x1="120" y1="8" x2="20" y2="290" />
              <line x1="120" y1="8" x2="220" y2="290" />
              <path d="M 22 204 Q 120 182 218 204" strokeWidth="1.4" />
            </g>

            {/* Halftone Dot Pattern along bottom-left & bottom tip */}
            <path d="M 12 100 L 130 160 L 140 326 L 12 310 Z" fill={`url(#dots-${uid})`} />
            <path d="M 140 250 L 228 215 L 228 330 L 120 332 Z" fill={`url(#dots-${uid})`} />

            {/* Left Translucent Stat Rail (exact FUT proportion) */}
            <rect x="23" y="20" width="52" height="176" rx="6" fill={palette.railBg} />

            {/* Horizontal Name Divider + Center Vertical Stats Divider + Bottom Accent Line */}
            <line
              x1="44"
              y1="223"
              x2="196"
              y2="223"
              stroke={palette.lineAccent}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="120"
              y1="234"
              x2="120"
              y2="294"
              stroke={palette.lineAccent}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            <line
              x1="96"
              y1="302"
              x2="144"
              y2="302"
              stroke={palette.lineAccent}
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Top Center Brasileirão Trophy Star Emblem */}
            <g transform="translate(120, 24)">
              <circle r="7.5" fill="rgba(0,0,0,0.28)" stroke={palette.lineAccent} strokeWidth="1.1" />
              <polygon
                points="0,-5 1.4,-1.5 5,-1.5 2.1,0.8 3.2,4.5 0,2.3 -3.2,4.5 -2.1,0.8 -5,-1.5 -1.4,-1.5"
                fill={palette.lineAccent}
              />
            </g>
          </g>

          {/* Inner crisp metallic border */}
          <path
            d={INNER_SHIELD_PATH}
            fill="none"
            stroke={palette.innerBorder}
            strokeWidth="1.4"
            opacity="0.8"
          />
        </svg>

        {/* Animated Foil Shimmer Overlay for Craque & Estrela */}
        {meta.shimmer && (
          <div
            className="absolute inset-0 pointer-events-none card-shimmer-layer"
            style={{
              clipPath: 'polygon(6% 13%, 34% 4%, 50% 2.5%, 66% 4%, 94% 13%, 94% 83%, 50% 98%, 6% 83%)',
            }}
          />
        )}

        {/* Card Foreground Content */}
        <div className="relative z-10 w-full h-full flex flex-col justify-between px-[8%] pt-[7%] pb-[5%]">
          {/* Upper Section: Left Info Column + Right/Center Player Avatar */}
          <div className="relative flex items-start justify-between h-[56%]">
            {/* Left Vertical Column: OVR / POS / Flag / Origin Club Badge */}
            <div className="w-[26%] flex flex-col items-center text-center pt-5 space-y-1">
              <div
                style={textShadowStyle}
                className={`font-display font-extrabold tabular-nums leading-none tracking-tight ${
                  isLarge ? 'text-[34px]' : 'text-[29px]'
                }`}
              >
                <span style={{ color: palette.textMain }}>{player.overall}</span>
              </div>

              <div
                style={{ color: palette.textMuted, ...textShadowStyle }}
                className="text-[11px] font-mono font-extrabold tracking-wider leading-none"
              >
                {POSITION_PT[player.position]}
              </div>

              <div className="w-7 h-[1px] opacity-40" style={{ backgroundColor: palette.lineAccent }} />

              <MiniCountryFlag nationality={player.nationality} />

              <div className="w-7 h-[1px] opacity-40" style={{ backgroundColor: palette.lineAccent }} />

              {/* Stylized Origin Club Color Emblem */}
              <div
                title={`Clube de origem: ${player.realClub}`}
                className="w-7 h-7 rounded-full border border-white/60 shadow-xs flex items-center justify-center overflow-hidden relative"
                style={{
                  background: `linear-gradient(135deg, ${clubColorA} 50%, ${clubColorB} 50%)`,
                }}
              >
                <span className="px-1 py-0.5 rounded bg-black/60 text-white text-[8px] font-mono font-extrabold leading-none">
                  {getClubShortCode(player.realClub)}
                </span>
              </div>
            </div>

            {/* Center-Right Player Portrait */}
            <div className="w-[74%] h-full flex items-end justify-center pb-1 pr-1 relative">
              {/* Top-Right Status Icons if injured/carded */}
              {(player.injuredMatches > 0 || player.suspendedMatches > 0 || player.yellowCards > 0) && (
                <div className="absolute top-1 right-1 flex items-center gap-1 z-20">
                  {player.yellowCards > 0 && (
                    <span
                      title={`${player.yellowCards} cartão(ões) amarelo(s)`}
                      className="w-3 h-3.5 rounded-[2px] bg-amber-400 border border-amber-800 inline-block shadow-xs"
                    />
                  )}
                  {player.injuredMatches > 0 && (
                    <span
                      title={`Lesionado (${player.injuredMatches} jogos)`}
                      className="w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs"
                    >
                      <AlertTriangle className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {player.suspendedMatches > 0 && (
                    <span
                      title={`Suspenso (${player.suspendedMatches} jogos)`}
                      className="w-4 h-4 rounded-full bg-red-700 text-white flex items-center justify-center shadow-xs"
                    >
                      <ShieldAlert className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
              )}

              <div className="transform translate-y-1">
                <PlayerAvatarSvg
                  seedKey={player.id}
                  playerName={player.name}
                  position={player.position}
                  realClub={player.realClub}
                  size={isLarge ? 128 : 108}
                />
              </div>
            </div>
          </div>

          {/* Lower Section: Centered Name + 2x3 Stats Grid + Brasileirão Footer */}
          <div className="h-[41%] flex flex-col justify-between pt-1">
            {/* Bold Uppercase Player Name */}
            <div className="text-center px-2">
              <div
                style={{ color: palette.textMain, ...textShadowStyle }}
                className={`font-display font-extrabold uppercase tracking-wide truncate leading-tight ${
                  isLarge ? 'text-[17px]' : 'text-[14px]'
                }`}
              >
                {player.name}
              </div>
            </div>

            {/* 2-Column 6-Stat Grid */}
            <div className="grid grid-cols-2 gap-x-4 px-4 pt-1">
              <div className="space-y-0.5">
                {leftStats.map((s) => (
                  <div
                    key={s.label}
                    style={textShadowStyle}
                    className="flex items-center justify-end gap-1.5 text-[12px] sm:text-[13px] font-mono leading-tight"
                  >
                    <span
                      style={{ color: palette.textMain }}
                      className="font-extrabold tabular-nums"
                    >
                      {s.val}
                    </span>
                    <span
                      style={{ color: palette.textMuted }}
                      className="font-semibold text-[11px] w-7 text-left"
                    >
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-0.5">
                {rightStats.map((s) => (
                  <div
                    key={s.label}
                    style={textShadowStyle}
                    className="flex items-center justify-start gap-1.5 text-[12px] sm:text-[13px] font-mono leading-tight"
                  >
                    <span
                      style={{ color: palette.textMain }}
                      className="font-extrabold tabular-nums"
                    >
                      {s.val}
                    </span>
                    <span
                      style={{ color: palette.textMuted }}
                      className="font-semibold text-[11px] w-7 text-left"
                    >
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Brasileirão Tier Label */}
            <div className="text-center pt-1 pb-0.5">
              <span
                style={{ color: palette.textMuted, ...textShadowStyle }}
                className="text-[8.5px] font-mono font-extrabold tracking-widest uppercase"
              >
                {palette.bottomLabel}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet metadata line under card (club, value, rarity) */}
      <div className="text-[11px] text-slate-500 font-medium text-center truncate max-w-[240px]">
        {player.realClub} · {meta.label} · R$ {player.marketValue}M
      </div>

      {/* Action Button (Select / Draft) */}
      {actionLabel && onAction && (
        <button
          type="button"
          disabled={actionDisabled}
          onClick={onAction}
          title={disabledReason || actionLabel}
          className={`w-full max-w-[236px] min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
            actionDisabled
              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
          }`}
        >
          {actionDisabled && disabledReason ? disabledReason : actionLabel}
        </button>
      )}
    </article>
  );
};
