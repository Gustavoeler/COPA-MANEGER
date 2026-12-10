import { getBotPresetsForRoom } from '../data/botClubs';
import { createRoomPlayerPool } from '../data/realPlayers';
import {
  AdminConfig,
  AuctionLot,
  Club,
  GameState,
  Player,
  Room,
  SponsorDeal,
  TacticalInstructions,
  TransferListing,
  UserCodeEntry,
} from '../types/game';
import { generateRoomSchedule } from './schedule';
import { autoPickLineup, DEFAULT_INSTRUCTIONS } from './tactics';

export const MIN_SQUAD_SIZE = 18;
export const MARKET_WINDOW_SECONDS = 13 * 3600; // 20h às 09h = 13 horas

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
  initialBudget: 180, // R$ 180M
  matchDurationMinutes: 6, // 5-10 min configurable
  auctionDurationMinutes: 45, // 45 min auction
  prizes: {
    firstPlace: 25,
    secondPlace: 16,
    thirdPlace: 10,
    fourthPlace: 6,
  },
};

export const INITIAL_USER_CODES: UserCodeEntry[] = [
  { code: 'CRAQUE-101', playerName: 'Você (Técnico 1)', roomId: 1, clubId: 'r1-user', teamCreated: false },
  { code: 'MISTER-202', playerName: 'Convidado Sala 2', roomId: 2, clubId: 'r2-user', teamCreated: false },
  { code: 'TACTIC-303', playerName: 'Convidado Sala 3', roomId: 3, clubId: 'r3-user', teamCreated: false },
  { code: 'GOLACO-404', playerName: 'Convidado Sala 4', roomId: 4, clubId: 'r4-user', teamCreated: false },
  { code: 'LIBERTA-505', playerName: 'Convidado Sala 5', roomId: 5, clubId: 'r5-user', teamCreated: false },
  { code: 'CAMPEAO-606', playerName: 'Convidado Sala 6', roomId: 6, clubId: 'r6-user', teamCreated: false },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildBotInstructions(idx: number): TacticalInstructions {
  return {
    wingers: idx % 2 === 0 ? 'Por Fora' : 'Por Dentro',
    fullbacks: idx % 3 === 0 ? 'Ofensivo' : idx % 3 === 1 ? 'Equilibrado' : 'Defensivo',
    midfielders: idx % 3 === 0 ? 'Avançado' : idx % 3 === 1 ? 'Equilibrado' : 'Recuado',
    marking: idx % 2 === 0 ? 'Posicional' : 'Pressão',
  };
}

/**
 * Gives every club a balanced base squad of 15 real players for immediate playability,
 * while reserving 30 stars & bargains for the Initial Auction + Transfer Market pool.
 * At auction end, clubs with < MIN_SQUAD_SIZE automatically receive leftover players.
 */
function buildRoomWithPlayers(
  roomId: number,
  config: AdminConfig,
  startHourOffset: number
): Room {
  const pool = createRoomPlayerPool(roomId);
  const gks = shuffleArray(pool.filter((p) => p.position === 'GK'));
  const defs = shuffleArray(pool.filter((p) => p.position === 'DEF'));
  const mids = shuffleArray(pool.filter((p) => p.position === 'MID'));
  const atts = shuffleArray(pool.filter((p) => p.position === 'ATT'));

  // Reserve top stars & diverse players for the Initial Auction (30 players) and Market (remaining)
  const auctionPool: Player[] = [
    ...gks.splice(0, 4),
    ...defs.splice(0, 8),
    ...mids.splice(0, 9),
    ...atts.splice(0, 9),
  ].sort((a, b) => b.overall - a.overall);

  const botPresets = getBotPresetsForRoom(roomId);
  const clubs: Club[] = [];

  // User club slot (index 0)
  const userStarterBase: Player[] = [
    ...gks.splice(0, 1),
    ...defs.splice(0, 5),
    ...mids.splice(0, 5),
    ...atts.splice(0, 4),
  ];

  const userClubId = `r${roomId}-user`;
  userStarterBase.forEach((p) => (p.ownerClubId = userClubId));
  const userLineup = autoPickLineup(userStarterBase, '4-3-3');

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
    formation: '4-3-3',
    style: 'Equilibrado',
    instructions: { ...DEFAULT_INSTRUCTIONS },
    starters: userLineup.starters,
    bench: userLineup.bench,
    players: userStarterBase,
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

  // 11 Bot Clubs
  botPresets.forEach((preset, idx) => {
    const botId = `r${roomId}-bot${idx + 1}`;
    const squad: Player[] = [
      ...gks.splice(0, 1),
      ...defs.splice(0, 5),
      ...mids.splice(0, 5),
      ...atts.splice(0, 4),
    ];
    squad.forEach((p) => (p.ownerClubId = botId));
    const lineup = autoPickLineup(squad, preset.formation);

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
      formation: preset.formation,
      style: preset.style,
      instructions: buildBotInstructions(idx),
      starters: lineup.starters,
      bench: lineup.bench,
      players: squad,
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

  // Remaining unassigned players go to Transfer Market open auction pool
  const leftoverPlayers = [...gks, ...defs, ...mids, ...atts];
  const transferMarket: TransferListing[] = leftoverPlayers.map((p, i) => {
    const openingBid = Math.max(3, Math.round(p.marketValue * 0.85 * 10) / 10);
    return {
      id: `r${roomId}-mkt-${i + 1}`,
      player: p,
      sellerClubId: null,
      sellerClubName: 'Sem clube (Sistema)',
      askingPrice: openingBid,
      isUserListed: false,
      currentBid: openingBid,
      highestBidderClubId: null,
      highestBidderName: null,
      bidHistory: [],
    };
  });

  // Bot club players listed for offers
  clubs
    .filter((c) => c.isBot)
    .forEach((bot) => {
      const surplus = bot.players.find((p) => !bot.starters.includes(p.id));
      if (surplus) {
        const refPrice = Math.round(surplus.marketValue * 1.05 * 10) / 10;
        transferMarket.push({
          id: `r${roomId}-botlist-${bot.id}-${surplus.id}`,
          player: surplus,
          sellerClubId: bot.id,
          sellerClubName: bot.shortName,
          askingPrice: refPrice,
          isUserListed: true,
          currentBid: refPrice,
          highestBidderClubId: null,
          highestBidderName: null,
          bidHistory: [],
        });
      }
    });

  const lots: AuctionLot[] = auctionPool.map((p) => ({
    player: p,
    currentBid: Math.max(4, Math.round(p.marketValue * 0.55)),
    highestBidderClubId: null,
    highestBidderName: null,
    minIncrement: p.overall >= 87 ? 3 : 2,
    bidsCount: 0,
    bidHistory: [],
  }));

  const startHour = 10 + startHourOffset;
  const startLabel = `Hoje · ${String(startHour % 24).padStart(2, '0')}:00`;

  return {
    id: roomId,
    name: `Sala ${roomId}`,
    startTime: startLabel,
    auctionStartTime: `Hoje · ${String((startHour - 1 + 24) % 24).padStart(2, '0')}:15`,
    status: 'AUCTION',
    currentRound: 1,
    currentSlotIndex: 0,
    marketOpenOverride: null,
    marketRemainingSeconds: MARKET_WINDOW_SECONDS,
    clubs,
    matches: generateRoomSchedule(roomId, clubs),
    auction: {
      status: 'ACTIVE',
      remainingSeconds: config.auctionDurationMinutes * 60,
      lotRemainingSeconds: 5,
      currentLotIndex: 0,
      lots,
      unsoldLots: [],
      completedLots: 0,
      lastSoldBanner: null,
      log: [`Leilão aberto com ${lots.length} craques · Cronômetro de 5s por jogador!`],
    },
    transferMarket,
    marketOffers: [],
    chatMessages: [
      {
        id: `chat-init-${roomId}`,
        senderClubId: 'system',
        senderTag: 'SALA',
        senderName: `Sala ${roomId}`,
        text: `Bem-vindos à Sala ${roomId}! O leilão inicial já está aberto com cronômetro de 5s por jogador.`,
        timestamp: 'Agora',
        isSystem: true,
      },
    ],
  };
}

export function createInitialGameState(): GameState {
  const adminConfig = { ...DEFAULT_ADMIN_CONFIG, prizes: { ...DEFAULT_ADMIN_CONFIG.prizes } };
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
      playoffMatches: [],
      qfMatches: [],
      sfMatches: [],
      finalMatch: null,
      championClubId: null,
      championName: null,
    },
    activeCode: null,
    isAdminMode: false,
  };
}

export function isTransferMarketOpen(room: Room): boolean {
  if (room.marketOpenOverride !== null) return room.marketOpenOverride;
  return room.currentRound % 3 === 0;
}

/**
 * Finds an available club slot inside a room for a new or reassigned human access code.
 * Supports up to 12 distinct human managers per room without colliding on the same club.
 */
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
