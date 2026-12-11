import { Player, PlayerRarity, RarityWeights } from '../types/game';

export const DEFAULT_RARITY_WEIGHTS: RarityWeights = {
  bronze: 40,
  prata: 35,
  ouro: 17,
  ouroEspecial: 7,
  lendario: 1,
};

export interface RarityMeta {
  id: PlayerRarity;
  label: string;
  tierName: string;
  targetPct: number;
  badgeBg: string;
  badgeText: string;
  frameGradient: string;
  frameBorder: string;
  accentHex: string;
  textPrimary: string;
  textSecondary: string;
  shimmer: boolean;
}

export const RARITY_META: Record<PlayerRarity, RarityMeta> = {
  BRONZE: {
    id: 'BRONZE',
    label: 'Comum',
    tierName: 'Bronze',
    targetPct: 40,
    badgeBg: 'bg-amber-900/15 border-amber-700/40',
    badgeText: 'text-amber-900',
    frameGradient: 'from-[#F6ECE1] via-[#E8D2BD] to-[#D6B496]',
    frameBorder: 'border-[#B68259]',
    accentHex: '#9A633A',
    textPrimary: 'text-[#3F2312]',
    textSecondary: 'text-[#6B4226]',
    shimmer: false,
  },
  PRATA: {
    id: 'PRATA',
    label: 'Bom',
    tierName: 'Prata',
    targetPct: 35,
    badgeBg: 'bg-slate-200 border-slate-400',
    badgeText: 'text-slate-800',
    frameGradient: 'from-[#F8FAFC] via-[#E2E8F0] to-[#CBD5E1]',
    frameBorder: 'border-[#94A3B8]',
    accentHex: '#475569',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-slate-600',
    shimmer: false,
  },
  OURO: {
    id: 'OURO',
    label: 'Muito bom',
    tierName: 'Ouro',
    targetPct: 17,
    badgeBg: 'bg-amber-100 border-amber-400',
    badgeText: 'text-amber-900',
    frameGradient: 'from-[#FEF9C3] via-[#FDE047] to-[#EAB308]',
    frameBorder: 'border-[#CA8A04]',
    accentHex: '#A16207',
    textPrimary: 'text-[#422006]',
    textSecondary: 'text-[#713F12]',
    shimmer: false,
  },
  OURO_ESPECIAL: {
    id: 'OURO_ESPECIAL',
    label: 'Craque',
    tierName: 'Ouro Especial',
    targetPct: 7,
    badgeBg: 'bg-amber-500/20 border-amber-500',
    badgeText: 'text-amber-950',
    frameGradient: 'from-[#FFFBEB] via-[#F59E0B] to-[#B45309]',
    frameBorder: 'border-[#D97706]',
    accentHex: '#D97706',
    textPrimary: 'text-[#271102]',
    textSecondary: 'text-[#602604]',
    shimmer: true,
  },
  LENDARIO: {
    id: 'LENDARIO',
    label: 'Estrela',
    tierName: 'Lendário',
    targetPct: 1,
    badgeBg: 'bg-emerald-950/90 border-amber-300',
    badgeText: 'text-amber-200',
    frameGradient: 'from-[#064E3B] via-[#059669] to-[#022C22]',
    frameBorder: 'border-[#FACC15]',
    accentHex: '#FACC15',
    textPrimary: 'text-white',
    textSecondary: 'text-emerald-100',
    shimmer: true,
  },
};

export const RARITY_ORDER: PlayerRarity[] = [
  'LENDARIO',
  'OURO_ESPECIAL',
  'OURO',
  'PRATA',
  'BRONZE',
];

export function getPlayerRarity(player: Pick<Player, 'overall' | 'rarity'>): PlayerRarity {
  if (player.rarity) return player.rarity;
  return getRarityFromOverall(player.overall);
}

export function getRarityFromOverall(overall: number): PlayerRarity {
  if (overall >= 85) return 'LENDARIO';
  if (overall >= 82) return 'OURO_ESPECIAL';
  if (overall >= 80) return 'OURO';
  if (overall >= 77) return 'PRATA';
  return 'BRONZE';
}

export function getClubRarityCounts(players: Player[]): Record<PlayerRarity, number> {
  const counts: Record<PlayerRarity, number> = {
    BRONZE: 0,
    PRATA: 0,
    OURO: 0,
    OURO_ESPECIAL: 0,
    LENDARIO: 0,
  };
  players.forEach((p) => {
    const r = getPlayerRarity(p);
    counts[r] += 1;
  });
  return counts;
}

export const MAX_STARS_PER_CLUB = 1; // Máximo 1 Estrela (Lendário) na formação inicial
export const MAX_CRAQUES_PER_CLUB = 2; // Máximo 2 Craques (Ouro Especial) na formação inicial

export function canClubAddRarity(
  existingPlayers: Player[],
  rarity: PlayerRarity
): boolean {
  const counts = getClubRarityCounts(existingPlayers);
  if (rarity === 'LENDARIO' && counts.LENDARIO >= MAX_STARS_PER_CLUB) return false;
  if (rarity === 'OURO_ESPECIAL' && counts.OURO_ESPECIAL >= MAX_CRAQUES_PER_CLUB) return false;
  return true;
}

export function pickWeightedRarity(
  weights: RarityWeights,
  allowedRarities: PlayerRarity[]
): PlayerRarity {
  const mapWeight: Record<PlayerRarity, number> = {
    BRONZE: weights.bronze,
    PRATA: weights.prata,
    OURO: weights.ouro,
    OURO_ESPECIAL: weights.ouroEspecial,
    LENDARIO: weights.lendario,
  };
  const candidates = allowedRarities.filter((r) => mapWeight[r] > 0);
  const pool = candidates.length > 0 ? candidates : allowedRarities;
  const total = pool.reduce((sum, r) => sum + Math.max(0.1, mapWeight[r]), 0);
  let roll = Math.random() * total;
  for (const r of pool) {
    roll -= Math.max(0.1, mapWeight[r]);
    if (roll <= 0) return r;
  }
  return pool[0];
}
