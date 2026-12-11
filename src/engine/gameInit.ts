import { getBotPresetsForRoom } from '../data/botClubs';
import { createRoomPlayerPool } from '../data/realPlayers';
import {
  AdminConfig,
  Club,
  GameState,
  Room,
  SponsorDeal,
  TacticalInstructions,
  TeamMode,
  UserCodeEntry,
} from '../types/game';
import { createCardAuctionState } from './cardAuction';
import { DEFAULT_DRAFT_CONFIG } from './draftPacks';
import { DEFAULT_ROUND_TIMES, generateRoomSchedule } from './schedule';
import { DEFAULT_INSTRUCTIONS, getTeamModeRules, normalizeFormationForMode } from './tactics';

export const MIN_SQUAD_SIZE = 18;
export const MARKET_WINDOW_SECONDS = 12 * 3600; // 20h às 08h do dia seguinte (Horário de Brasília) = 12 horas

export const AVAILABLE_SPONSORS: SponsorDeal[] = [
  {
    id: 'sp-verdebet',
    name: 'VerdeBet Brasil',
    perRound: 3.5,
    winBonus: 1.5,
    description: 'R$ 3,5M fixos por rodada + R$ 1,5M por vitória',
  },
  {
    id: 'sp-banco',
    name: 'Banco Brasilis',
    perRound: 2.0,
    winBonus: 4.5,
    description: 'R$ 2,0M fixos por rodada + R$ 4,5M por vitória',
  },
  {
    id: 'sp-agro',
    name: 'AgroForte Energia',
    perRound: 4.5,
    winBonus: 0.5,
    description: 'R$ 4,5M garantidos por rodada + R$ 0,5M por vitória',
  },
];

export const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  initialBudget: 180,
  matchDurationMinutes: 5,
  auctionDurationMinutes: 20,
  defaultTeamMode: '11v11',
  defaultMaxClubs: 12,
  auctionCardsPerPlayer: 11,
  roundsPerDay: 6,
  roundTimes: [...DEFAULT_ROUND_TIMES],
  marketOpenTime: '20:00',
  marketCloseTime: '08:00',
  marketFrequencyRounds: 6,
  trainingRoundsPerOvr: 2,
  whatsappLink: '',
  draftConfig: { ...DEFAULT_DRAFT_CONFIG },
  prizes: {
    firstPlace: 25,
    secondPlace: 16,
    thirdPlace: 10,
    fourthPlace: 6,
  },
};

export const INITIAL_USER_CODES: UserCodeEntry[] = [
  { code: 'CRA-101-BR1', playerName: 'Você (Técnico 1)', roomId: 1, clubId: 'r1-user', teamCreated: false },
  { code: 'MIS-202-BR2', playerName: 'Convidado Sala 2', roomId: 2, clubId: 'r2-user', teamCreated: false },
  { code: 'TAC-303-BR3', playerName: 'Convidado Sala 3', roomId: 3, clubId: 'r3-user', teamCreated: false },
  { code: 'GOL-404-BR4', playerName: 'Convidado Sala 4', roomId: 4, clubId: 'r4-user', teamCreated: false },
  { code: 'LIB-505-BR5', playerName: 'Convidado Sala 5', roomId: 5, clubId: 'r5-user', teamCreated: false },
  { code: 'CAM-606-BR6', playerName: 'Convidado Sala 6', roomId: 6, clubId: 'r6-user', teamCreated: false },
];

function buildBotInstructions(idx: number): TacticalInstructions {
  return {
    wingers: idx % 2 === 0 ? 'Por Fora' : 'Por Dentro',
    fullbacks: idx % 3 === 0 ? 'Ofensivo' : idx % 3 === 1 ? 'Equilibrado' : 'Defensivo',
    midfielders: idx % 3 === 0 ? 'Avançado' : idx % 3 === 1 ? 'Equilibrado' : 'Recuado',
    marking: idx % 2 === 0 ? 'Posicional' : 'Pressão',
  };
}

/**
 * Monta uma sala de 12 clubes pronta para a Formação de Elenco:
 * 1) Draft por turnos (Snake, 20-30s por escolha)
 * 2) Pacotes sorteados com garantia de posições e teto de raridades
 * 3) Mercado diário (20h às 08h Horário de Brasília) aberto após a última rodada do dia
 */
export function buildRoomWithPlayers(
  roomId: number,
  config: AdminConfig,
  startHourOffset: number,
  customName?: string,
  draftDateTimeIso?: string,
  opts?: {
    numClubs?: number;
    teamMode?: TeamMode;
    auctionCardsPerPlayer?: number;
  }
): Room {
  const numClubs = Math.min(12, Math.max(4, Math.round(opts?.numClubs ?? config.defaultMaxClubs ?? 12)));
  const teamMode: TeamMode = opts?.teamMode ?? config.defaultTeamMode ?? '11v11';
  const cardsPerPlayer = Math.max(
    3,
    Math.min(25, Math.round(opts?.auctionCardsPerPlayer ?? config.auctionCardsPerPlayer ?? 11))
  );
  const modeRules = getTeamModeRules(teamMode);

  const pool = createRoomPlayerPool(roomId, numClubs * cardsPerPlayer + 24);
  const botPresets = getBotPresetsForRoom(roomId).slice(0, numClubs - 1);
  const clubs: Club[] = [];

  const userClubId = `r${roomId}-user`;
  clubs.push({
    id: userClubId,
    roomId,
    isBot: false,
    ownerCode: INITIAL_USER_CODES[roomId - 1]?.code,
    name: `Champions Futebol Clube`,
    shortName: `CHAMPIONS`,
    tag: `CHA`,
    crest: {
      shape: 'classic',
      pattern: 'sash',
      symbol: 'crown',
      primaryColor: '#10B981',
      secondaryColor: '#0F172A',
      accentColor: '#F59E0B',
    },
    kits: {
      home: {
        pattern: 'sash',
        primaryColor: '#10B981',
        secondaryColor: '#0F172A',
        shortsColor: '#0F172A',
        socksColor: '#10B981',
      },
      away: {
        pattern: 'solid',
        primaryColor: '#F8FAFC',
        secondaryColor: '#10B981',
        shortsColor: '#10B981',
        socksColor: '#F8FAFC',
      },
    },
    budget: config.initialBudget,
    morale: 80,
    sponsor: null,
    teamMode,
    formation: modeRules.defaultFormation,
    style: 'Equilibrado',
    instructions: { ...DEFAULT_INSTRUCTIONS },
    starters: [],
    bench: [],
    players: [],
    activeScouts: [],
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    yellowCardsTotal: 0,
    redCardsTotal: 0,
  });

  botPresets.forEach((preset, idx) => {
    const botId = `r${roomId}-bot${idx + 1}`;
    clubs.push({
      id: botId,
      roomId,
      isBot: true,
      name: preset.name,
      shortName: preset.shortName,
      tag: preset.tag,
      crest: preset.crest,
      kits: preset.kits,
      budget: config.initialBudget,
      morale: 76,
      sponsor: AVAILABLE_SPONSORS[idx % AVAILABLE_SPONSORS.length],
      teamMode,
      formation: normalizeFormationForMode(preset.formation, teamMode),
      style: preset.style,
      instructions: buildBotInstructions(idx),
      starters: [],
      bench: [],
      players: [],
      activeScouts: [],
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      yellowCardsTotal: 0,
      redCardsTotal: 0,
    });
  });

  const auction = createCardAuctionState(clubs, pool, cardsPerPlayer, teamMode);
  const roundTimes =
    config.roundTimes && config.roundTimes.length > 0 ? config.roundTimes : DEFAULT_ROUND_TIMES;
  const roundsPerDay = Math.max(1, config.roundsPerDay || 6);
  const activeTimes = roundTimes.slice(0, roundsPerDay);

  const startLabel = `${activeTimes[0] || '09:00'}–${activeTimes[activeTimes.length - 1] || '19:00'} (Horário de Brasília)`;
  const draftStartLabel = `${String((20 + startHourOffset) % 24).padStart(2, '0')}:00 (Horário de Brasília)`;

  return {
    id: roomId,
    name: customName || `Sala ${roomId}`,
    teamMode,
    maxClubs: numClubs,
    auctionCardsPerPlayer: cardsPerPlayer,
    startTime: startLabel,
    auctionStartTime: draftStartLabel,
    draftDateTimeIso: draftDateTimeIso || new Date(Date.now() + startHourOffset * 3600 * 1000).toISOString(),
    wizardStatus: 'Leilão agendado',
    status: 'AUCTION',
    currentRound: 1,
    currentSlotIndex: 0,
    marketOpenOverride: null,
    marketRemainingSeconds: MARKET_WINDOW_SECONDS,
    clubs,
    matches: generateRoomSchedule(roomId, clubs, activeTimes),
    auction,
    transferMarket: [],
    marketOffers: [],
    chatMessages: [
      {
        id: `chat-init-${roomId}`,
        senderClubId: 'system',
        senderTag: 'SALA',
        senderName: customName || `Sala ${roomId}`,
        text: `Bem-vindos à ${customName || `Sala ${roomId}`}! Modo ${modeRules.shortLabel} · ${clubs.length} clubes × ${cardsPerPlayer} cartinhas = ${auction.lots.length} jogadores no leilão 1 a 1!`,
        timestamp: 'Agora',
        isSystem: true,
      },
    ],
  };
}

export function createInitialGameState(): GameState {
  const adminConfig: AdminConfig = {
    ...DEFAULT_ADMIN_CONFIG,
    roundTimes: [...DEFAULT_ADMIN_CONFIG.roundTimes],
    draftConfig: {
      ...DEFAULT_DRAFT_CONFIG,
      rarityWeights: { ...DEFAULT_DRAFT_CONFIG.rarityWeights },
    },
    prizes: { ...DEFAULT_ADMIN_CONFIG.prizes },
  };
  const rooms: Room[] = [1, 2, 3, 4, 5, 6].map((roomId) =>
    buildRoomWithPlayers(roomId, adminConfig, roomId - 1)
  );

  return {
    adminConfig,
    userCodes: INITIAL_USER_CODES.map((c) => ({ ...c })),
    rooms,
    libertadores: {
      status: 'LOCKED',
      currentGroupRound: 1,
      groups: [],
      directQfClubIds: [],
      playoffMatches: [],
      qfMatches: [],
      sfMatches: [],
      finalMatch: null,
      championClubId: null,
      championName: null,
    },
    activeCode: null,
    isAdminMode: false,
    gameMode: 'OFFICIAL',
  };
}

/**
 * Mercado abre 1x por dia após a última rodada do dia (padrão a cada 6 rodadas, das 20h às 08h Brasília).
 * Ou seja, após concluir a rodada 6 (quando currentRound avança para 7), rodada 12 (avanca p/ 13), rodada 18 (19), etc.
 */
export function isTransferMarketOpen(room: Room, adminConfig?: AdminConfig): boolean {
  if (room.auction && room.auction.status !== 'FINISHED') return false;
  if (room.draft && room.draft.phase !== 'FINISHED') return false;
  if (room.marketOpenOverride !== null) return room.marketOpenOverride;
  if (room.status === 'FINISHED') return false;
  const freq = Math.max(1, adminConfig?.marketFrequencyRounds ?? adminConfig?.roundsPerDay ?? 6);
  if (freq === 1) return true;
  return room.currentRound > 1 && (room.currentRound - 1) % freq === 0;
}

export function allocateClubSlotInRoom(
  room: Room,
  userCodes: UserCodeEntry[],
  excludeCode?: string
): string | null {
  const takenIds = new Set(
    userCodes
      .filter((u) => u.roomId === room.id && u.code !== excludeCode)
      .map((u) => u.clubId)
  );
  const availableClub = room.clubs.find((c) => !takenIds.has(c.id));
  return availableClub ? availableClub.id : null;
}

export function getClubReservedBudget(clubId: string, room: Room): number {
  const systemBids = room.transferMarket
    .filter((l) => !l.sellerClubId && l.highestBidderClubId === clubId)
    .reduce((sum, l) => sum + l.currentBid, 0);

  const pendingOffers = (room.marketOffers || [])
    .filter((o) => o.fromClubId === clubId && o.status === 'PENDING')
    .reduce((sum, o) => sum + o.amount, 0);

  return Math.round((systemBids + pendingOffers) * 10) / 10;
}

export function getClubAvailableBudget(club: Club, room: Room): number {
  const reserved = getClubReservedBudget(club.id, room);
  return Math.max(0, Math.round((club.budget - reserved) * 10) / 10);
}
