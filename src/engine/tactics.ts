import { Club, Formation, Player, PlayingStyle, Position, TacticalInstructions } from '../types/game';

export const DEFAULT_INSTRUCTIONS: TacticalInstructions = {
  wingers: 'Por Fora',
  fullbacks: 'Equilibrado',
  midfielders: 'Equilibrado',
  marking: 'Posicional',
};

export interface StyleConfig {
  name: PlayingStyle;
  description: string;
  attackMod: number;
  defenseMod: number;
  possessionBonus: number;
  staminaDrain: number; // multiplier around 1.0
  cardRisk: number; // multiplier around 1.0
  counters: PlayingStyle[];
}

export const PLAYING_STYLES: Record<PlayingStyle, StyleConfig> = {
  Equilibrado: {
    name: 'Equilibrado',
    description: 'Distribuição balanceada entre criação no meio e proteção defensiva.',
    attackMod: 1.0,
    defenseMod: 1.0,
    possessionBonus: 0,
    staminaDrain: 1.0,
    cardRisk: 1.0,
    counters: [],
  },
  Ofensivo: {
    name: 'Ofensivo',
    description: 'Linhas adiantadas buscando o gol com agressividade e volume ofensivo.',
    attackMod: 1.14,
    defenseMod: 0.9,
    possessionBonus: 4,
    staminaDrain: 1.15,
    cardRisk: 1.1,
    counters: ['Defensivo', 'Retranca'],
  },
  Defensivo: {
    name: 'Defensivo',
    description: 'Bloco baixo compacto protegendo a área e reduzindo espaços.',
    attackMod: 0.88,
    defenseMod: 1.15,
    possessionBonus: -8,
    staminaDrain: 0.9,
    cardRisk: 1.05,
    counters: ['Jogo pelas Pontas', 'Bola Longa'],
  },
  'Contra-Ataque': {
    name: 'Contra-Ataque',
    description: 'Recuperação rápida e transições verticais em velocidade após roubada.',
    attackMod: 1.06,
    defenseMod: 1.05,
    possessionBonus: -6,
    staminaDrain: 1.02,
    cardRisk: 0.95,
    counters: ['Ofensivo', 'Pressão Alta', 'Posse de Bola'],
  },
  'Posse de Bola': {
    name: 'Posse de Bola',
    description: 'Triangulações curtas, controle do ritmo e desgaste do adversário.',
    attackMod: 1.04,
    defenseMod: 1.04,
    possessionBonus: 12,
    staminaDrain: 0.94,
    cardRisk: 0.85,
    counters: ['Gegenpress', 'Bola Longa'],
  },
  'Pressão Alta': {
    name: 'Pressão Alta',
    description: 'Marcação adiantada na saída de bola adversária desde o ataque.',
    attackMod: 1.1,
    defenseMod: 0.95,
    possessionBonus: 6,
    staminaDrain: 1.25,
    cardRisk: 1.25,
    counters: ['Posse de Bola', 'Equilibrado'],
  },
  Retranca: {
    name: 'Retranca',
    description: 'Ferrolho defensivo máximo para segurar placares contra elencos fortes.',
    attackMod: 0.78,
    defenseMod: 1.24,
    possessionBonus: -14,
    staminaDrain: 0.88,
    cardRisk: 1.2,
    counters: ['Bola Longa', 'Contra-Ataque'],
  },
  'Jogo pelas Pontas': {
    name: 'Jogo pelas Pontas',
    description: 'Amplitude máxima com laterais e pontas cruzando na área.',
    attackMod: 1.09,
    defenseMod: 0.96,
    possessionBonus: 2,
    staminaDrain: 1.1,
    cardRisk: 0.95,
    counters: ['Retranca', 'Posse de Bola'],
  },
  'Bola Longa': {
    name: 'Bola Longa',
    description: 'Ligação direta da defesa para atacantes físicos e velocidade.',
    attackMod: 1.03,
    defenseMod: 1.02,
    possessionBonus: -10,
    staminaDrain: 0.96,
    cardRisk: 1.05,
    counters: ['Pressão Alta', 'Gegenpress'],
  },
  Gegenpress: {
    name: 'Gegenpress',
    description: 'Pressão imediata pós-perda por 6 segundos buscando finalização curta.',
    attackMod: 1.13,
    defenseMod: 0.97,
    possessionBonus: 5,
    staminaDrain: 1.3,
    cardRisk: 1.3,
    counters: ['Jogo pelas Pontas', 'Equilibrado'],
  },
};

export type SlotTag = 'GOL' | 'CB' | 'FB' | 'DM' | 'CM' | 'WG' | 'ST';

export interface FormationSlot {
  role: Position;
  slotTag: SlotTag;
  label: string;
  // Normalized pitch coords for home team attacking left->right (x: 0.05..0.49, y: 0.1..0.9)
  x: number;
  y: number;
}

export const FORMATION_SLOTS: Record<Formation, FormationSlot[]> = {
  '4-3-3': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'FB', label: 'LD', x: 0.22, y: 0.88 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.62 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.38 },
    { role: 'DEF', slotTag: 'FB', label: 'LE', x: 0.22, y: 0.12 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.33, y: 0.5 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.4, y: 0.72 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.4, y: 0.28 },
    { role: 'ATT', slotTag: 'WG', label: 'PD', x: 0.48, y: 0.87 },
    { role: 'ATT', slotTag: 'ST', label: 'CA', x: 0.49, y: 0.5 },
    { role: 'ATT', slotTag: 'WG', label: 'PE', x: 0.48, y: 0.13 },
  ],
  '4-4-2': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'FB', label: 'LD', x: 0.21, y: 0.88 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.62 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.38 },
    { role: 'DEF', slotTag: 'FB', label: 'LE', x: 0.21, y: 0.12 },
    { role: 'MID', slotTag: 'WG', label: 'MD', x: 0.37, y: 0.86 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.35, y: 0.6 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.35, y: 0.4 },
    { role: 'MID', slotTag: 'WG', label: 'ME', x: 0.37, y: 0.14 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.48, y: 0.63 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.48, y: 0.37 },
  ],
  '3-5-2': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.19, y: 0.72 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.17, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.19, y: 0.28 },
    { role: 'MID', slotTag: 'FB', label: 'ALD', x: 0.34, y: 0.89 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.31, y: 0.62 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.31, y: 0.38 },
    { role: 'MID', slotTag: 'FB', label: 'ALE', x: 0.34, y: 0.11 },
    { role: 'MID', slotTag: 'CM', label: 'MEI', x: 0.41, y: 0.5 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.49, y: 0.64 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.49, y: 0.36 },
  ],
  '4-2-3-1': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'FB', label: 'LD', x: 0.21, y: 0.88 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.62 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.38 },
    { role: 'DEF', slotTag: 'FB', label: 'LE', x: 0.21, y: 0.12 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.3, y: 0.63 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.3, y: 0.37 },
    { role: 'MID', slotTag: 'WG', label: 'PD', x: 0.42, y: 0.86 },
    { role: 'MID', slotTag: 'CM', label: 'MEI', x: 0.41, y: 0.5 },
    { role: 'MID', slotTag: 'WG', label: 'PE', x: 0.42, y: 0.14 },
    { role: 'ATT', slotTag: 'ST', label: 'CA', x: 0.49, y: 0.5 },
  ],
  '5-3-2': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'FB', label: 'ALD', x: 0.24, y: 0.89 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.68 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.17, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.32 },
    { role: 'DEF', slotTag: 'FB', label: 'ALE', x: 0.24, y: 0.11 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.35, y: 0.7 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.32, y: 0.5 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.35, y: 0.3 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.48, y: 0.64 },
    { role: 'ATT', slotTag: 'ST', label: 'ATA', x: 0.48, y: 0.36 },
  ],
  '4-1-4-1': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.06, y: 0.5 },
    { role: 'DEF', slotTag: 'FB', label: 'LD', x: 0.21, y: 0.88 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.62 },
    { role: 'DEF', slotTag: 'CB', label: 'ZAG', x: 0.18, y: 0.38 },
    { role: 'DEF', slotTag: 'FB', label: 'LE', x: 0.21, y: 0.12 },
    { role: 'MID', slotTag: 'DM', label: 'VOL', x: 0.29, y: 0.5 },
    { role: 'MID', slotTag: 'WG', label: 'MD', x: 0.39, y: 0.86 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.38, y: 0.62 },
    { role: 'MID', slotTag: 'CM', label: 'MC', x: 0.38, y: 0.38 },
    { role: 'MID', slotTag: 'WG', label: 'ME', x: 0.39, y: 0.14 },
    { role: 'ATT', slotTag: 'ST', label: 'CA', x: 0.49, y: 0.5 },
  ],
  // --- MODO QUADRA 5v5 (1 GOLEIRO + 4 JOGADORES) ---
  '1-2-1': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.08, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.22, y: 0.5 },
    { role: 'MID', slotTag: 'WG', label: 'ALD', x: 0.34, y: 0.8 },
    { role: 'MID', slotTag: 'WG', label: 'ALE', x: 0.34, y: 0.2 },
    { role: 'ATT', slotTag: 'ST', label: 'PIV', x: 0.47, y: 0.5 },
  ],
  '2-2': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.08, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.23, y: 0.68 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.23, y: 0.32 },
    { role: 'ATT', slotTag: 'WG', label: 'ALA', x: 0.43, y: 0.74 },
    { role: 'ATT', slotTag: 'ST', label: 'PIV', x: 0.43, y: 0.26 },
  ],
  '1-1-2': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.08, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.21, y: 0.5 },
    { role: 'MID', slotTag: 'CM', label: 'ALA', x: 0.32, y: 0.5 },
    { role: 'ATT', slotTag: 'WG', label: 'PIV', x: 0.46, y: 0.72 },
    { role: 'ATT', slotTag: 'ST', label: 'PIV', x: 0.46, y: 0.28 },
  ],
  '2-1-1': [
    { role: 'GK', slotTag: 'GOL', label: 'GOL', x: 0.08, y: 0.5 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.22, y: 0.68 },
    { role: 'DEF', slotTag: 'CB', label: 'FIX', x: 0.22, y: 0.32 },
    { role: 'MID', slotTag: 'CM', label: 'ALA', x: 0.35, y: 0.5 },
    { role: 'ATT', slotTag: 'ST', label: 'PIV', x: 0.47, y: 0.5 },
  ],
};

export const FORMATIONS_LIST: Formation[] = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2', '4-1-4-1'];
export const QUADRA_FORMATIONS_LIST: Formation[] = ['1-2-1', '2-2', '1-1-2', '2-1-1'];
export const STYLES_LIST: PlayingStyle[] = Object.keys(PLAYING_STYLES) as PlayingStyle[];

export interface TeamModeRules {
  teamMode: '11v11' | '5v5';
  label: string;
  shortLabel: string;
  starterCount: number;
  maxReserves: number;
  maxSquadSize: number;
  defaultFormation: Formation;
  formations: Formation[];
}

export function getTeamModeRules(teamMode?: '11v11' | '5v5'): TeamModeRules {
  if (teamMode === '5v5') {
    return {
      teamMode: '5v5',
      label: 'Quadra (1 GOL + 4 · até 2 reservas)',
      shortLabel: 'Quadra 5v5',
      starterCount: 5,
      maxReserves: 2,
      maxSquadSize: 7,
      defaultFormation: '1-2-1',
      formations: QUADRA_FORMATIONS_LIST,
    };
  }
  return {
    teamMode: '11v11',
    label: 'Campo (11 titulares · até 5 reservas)',
    shortLabel: 'Campo 11v11',
    starterCount: 11,
    maxReserves: 5,
    maxSquadSize: 16,
    defaultFormation: '4-3-3',
    formations: FORMATIONS_LIST,
  };
}

export function getFormationsForMode(teamMode?: '11v11' | '5v5'): Formation[] {
  return getTeamModeRules(teamMode).formations;
}

export function normalizeFormationForMode(formation: Formation, teamMode?: '11v11' | '5v5'): Formation {
  const valid = getFormationsForMode(teamMode);
  return valid.includes(formation) ? formation : getTeamModeRules(teamMode).defaultFormation;
}

export function isPlayerAvailable(p: Player): boolean {
  return p.suspendedMatches === 0 && p.injuredMatches === 0;
}

export function autoPickLineup(
  players: Player[],
  formation: Formation,
  teamMode?: '11v11' | '5v5'
): { starters: string[]; bench: string[] } {
  const inferredMode: '11v11' | '5v5' =
    teamMode || (QUADRA_FORMATIONS_LIST.includes(formation) ? '5v5' : '11v11');
  const rules = getTeamModeRules(inferredMode);
  const safeFormation = normalizeFormationForMode(formation, inferredMode);
  const slots = FORMATION_SLOTS[safeFormation];

  const available = [...players]
    .filter(isPlayerAvailable)
    .sort((a, b) => b.overall * (0.5 + b.stamina / 200) - a.overall * (0.5 + a.stamina / 200));

  const used = new Set<string>();
  const starters: string[] = [];

  for (const slot of slots) {
    let pick = available.find((p) => !used.has(p.id) && p.position === slot.role);
    if (!pick) {
      // Fallback to closest outfield position or any available
      pick = available.find((p) => !used.has(p.id) && (slot.role === 'GK' ? true : p.position !== 'GK'));
    }
    if (!pick) {
      pick = available.find((p) => !used.has(p.id));
    }
    if (pick) {
      used.add(pick.id);
      starters.push(pick.id);
    }
  }

  // If still short due to massive injuries/suspensions, pull from rest
  if (starters.length < rules.starterCount) {
    for (const p of players) {
      if (starters.length >= rules.starterCount) break;
      if (!used.has(p.id) && isPlayerAvailable(p)) {
        used.add(p.id);
        starters.push(p.id);
      }
    }
  }

  const bench = available
    .filter((p) => !used.has(p.id))
    .slice(0, rules.maxReserves)
    .map((p) => p.id);

  return { starters, bench };
}

export function computeClubStrength(club: Club): {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
} {
  const rules = getTeamModeRules(club.teamMode);
  const starterPlayers = club.starters
    .slice(0, rules.starterCount)
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  if (starterPlayers.length === 0) {
    return { overall: 70, attack: 70, midfield: 70, defense: 70 };
  }

  const slots = FORMATION_SLOTS[normalizeFormationForMode(club.formation, club.teamMode)];
  let total = 0;
  let attSum = 0;
  let attCount = 0;
  let midSum = 0;
  let midCount = 0;
  let defSum = 0;
  let defCount = 0;

  starterPlayers.forEach((p, idx) => {
    const slot = slots[idx];
    const outOfPosPenalty = slot && p.position !== slot.role ? 0.91 : 1.0;
    const staminaFactor = 0.55 + (p.stamina / 100) * 0.45;
    const eff = p.overall * outOfPosPenalty * staminaFactor;
    total += eff;

    if (p.position === 'ATT') {
      attSum += eff;
      attCount++;
    } else if (p.position === 'MID') {
      midSum += eff;
      midCount++;
    } else {
      defSum += eff;
      defCount++;
    }
  });

  const avgOvr = Math.round(total / starterPlayers.length);
  return {
    overall: avgOvr,
    attack: attCount ? Math.round(attSum / attCount) : avgOvr,
    midfield: midCount ? Math.round(midSum / midCount) : avgOvr,
    defense: defCount ? Math.round(defSum / defCount) : avgOvr,
  };
}
