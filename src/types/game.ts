export type Position = 'GK' | 'DEF' | 'MID' | 'ATT';

export type TeamMode = '11v11' | '5v5';

export type Formation =
  | '4-3-3'
  | '4-4-2'
  | '3-5-2'
  | '4-2-3-1'
  | '5-3-2'
  | '4-1-4-1'
  | '1-2-1'
  | '2-2'
  | '1-1-2'
  | '2-1-1';

export type PlayingStyle =
  | 'Equilibrado'
  | 'Ofensivo'
  | 'Defensivo'
  | 'Contra-Ataque'
  | 'Posse de Bola'
  | 'Pressão Alta'
  | 'Retranca'
  | 'Jogo pelas Pontas'
  | 'Bola Longa'
  | 'Gegenpress';

export type CrestShape =
  | 'classic'
  | 'modern'
  | 'diamond'
  | 'rounded'
  | 'hex'
  | 'circle'
  | 'royal'
  | 'retro'
  | 'banner'
  | 'chalice'
  | 'oval'
  | 'vanguard'
  | 'armor'
  | 'pointed'
  | 'pentagon'
  | 'octagonal'
  | 'winged'
  | 'kite'
  | 'crest2'
  | 'heraldic'
  | 'spade';

export type CrestPattern =
  | 'solid'
  | 'vertical'
  | 'horizontal'
  | 'diagonal'
  | 'sash'
  | 'half'
  | 'checkered'
  | 'quarters'
  | 'chevron';

export type CrestSymbol =
  | 'lion'
  | 'eagle'
  | 'shark'
  | 'wolf'
  | 'dragon'
  | 'bull'
  | 'panther'
  | 'falcon'
  | 'bear'
  | 'cobra'
  | 'horse'
  | 'phoenix'
  | 'tiger'
  | 'star'
  | 'stars3'
  | 'crown'
  | 'sword'
  | 'swords'
  | 'ball'
  | 'bolt'
  | 'flame'
  | 'anchor'
  | 'trophy'
  | 'shield'
  | 'trident'
  | 'cross'
  | 'sun'
  | 'moon'
  | 'wings'
  | 'arrow'
  | 'hammer'
  | 'key'
  | 'clover'
  | 'diamondGem'
  | 'compass'
  | 'tower'
  | 'ship'
  | 'mountain'
  | 'target'
  | 'boot'
  | 'glove'
  | 'whistle';

export type CrestBorderStyle = 'single' | 'double' | 'glow' | 'thick';

export interface CrestConfig {
  shape: CrestShape;
  pattern: CrestPattern;
  symbol: CrestSymbol;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  borderStyle?: CrestBorderStyle;
  showTag?: boolean;
}

export type KitPattern =
  | 'solid'
  | 'stripes'
  | 'hoops'
  | 'sash'
  | 'half'
  | 'sleeves'
  | 'collarSleeves'
  | 'checkered';

export interface KitDesign {
  pattern: KitPattern;
  primaryColor: string;
  secondaryColor: string;
  shortsColor: string;
  socksColor: string;
}

export interface KitConfig {
  home: KitDesign;
  away: KitDesign;
}

export interface PlayerAttributes {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
}

export type PlayerRarity = 'BRONZE' | 'PRATA' | 'OURO' | 'OURO_ESPECIAL' | 'LENDARIO';

export interface RarityWeights {
  bronze: number;
  prata: number;
  ouro: number;
  ouroEspecial: number;
  lendario: number;
}

export interface Player {
  id: string;
  name: string;
  nationality: string;
  realClub: string;
  position: Position;
  age: number;
  overall: number;
  potential: number;
  marketValue: number;
  rarity?: PlayerRarity;
  attributes: PlayerAttributes;
  stamina: number;
  yellowCards: number;
  redCardSuspended: boolean;
  suspendedMatches: number;
  injuredMatches: number;
  goals: number;
  assists: number;
  isProspect?: boolean;
  prospectRoundsLeft?: number;
  ownerClubId?: string;
  trainingProgress?: {
    roundsDone: number;
    totalRounds: number;
    targetOverall: number;
  } | null;
}

export interface ScoutMission {
  id: string;
  region: string;
  cost: number;
  roundsRemaining: number;
  tier: 'Nacional' | 'Sul-Americano' | 'Mundial';
}

export interface TacticalInstructions {
  wingers: 'Por Fora' | 'Por Dentro';
  fullbacks: 'Ofensivo' | 'Equilibrado' | 'Defensivo';
  midfielders: 'Avançado' | 'Equilibrado' | 'Recuado';
  marking: 'Posicional' | 'Pressão';
  strikerRole?: 'Profundidade' | 'Buscar Jogo';
}

export interface SponsorDeal {
  id: string;
  name: string;
  perRound: number;
  winBonus: number;
  description: string;
}

export interface ChatMessage {
  id: string;
  senderClubId: string;
  senderTag: string;
  senderName: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
}

export interface MatchStats {
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  onTargetHome: number;
  onTargetAway: number;
  cornersHome: number;
  cornersAway: number;
  foulsHome: number;
  foulsAway: number;
  offsidesHome: number;
  offsidesAway: number;
  passesHome?: number;
  passesAway?: number;
  passesCompletedHome?: number;
  passesCompletedAway?: number;
  tacklesHome?: number;
  tacklesAway?: number;
  throwInsHome?: number;
  throwInsAway?: number;
}

export interface Club {
  id: string;
  roomId: number;
  isBot: boolean;
  ownerCode?: string;
  name: string;
  shortName: string;
  tag: string;
  crest: CrestConfig;
  kits: KitConfig;
  budget: number;
  morale?: number;
  sponsor?: SponsorDeal | null;
  teamMode?: TeamMode;
  formation: Formation;
  style: PlayingStyle;
  instructions?: TacticalInstructions;
  starters: string[];
  bench: string[];
  players: Player[];
  activeScouts: ScoutMission[];
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  yellowCardsTotal: number;
  redCardsTotal: number;
}

export type MatchSlotTime = string;

export interface MatchEvent {
  minute: number;
  type: 'GOAL' | 'YELLOW' | 'RED' | 'INJURY' | 'SUB' | 'SAVE' | 'CHANCE';
  clubId: string;
  playerId?: string;
  playerName: string;
  assistPlayerName?: string;
  detail: string;
}

export interface Match {
  id: string;
  roomId: number;
  round: number;
  slotTime: MatchSlotTime;
  homeClubId: string;
  awayClubId: string;
  homeGoals: number;
  awayGoals: number;
  played: boolean;
  events: MatchEvent[];
  stats?: MatchStats;
  stage?: 'LEAGUE' | 'LIB_GROUP' | 'LIB_PLAYOFF' | 'LIB_QF' | 'LIB_SF' | 'LIB_FINAL';
  groupName?: string;
}

export interface MarketBidEntry {
  clubId: string;
  clubName: string;
  amount: number;
  timestamp: string;
}

export interface AuctionLot {
  player: Player;
  currentBid: number;
  highestBidderClubId: string | null;
  highestBidderName: string | null;
  minIncrement: number;
  bidsCount: number;
  bidHistory?: MarketBidEntry[];
}

export interface AuctionSoldBanner {
  playerName: string;
  winnerName: string | null;
  price: number;
  sold: boolean;
}

export interface AuctionState {
  status: 'PENDING' | 'ACTIVE' | 'FINISHED';
  remainingSeconds: number;
  lotRemainingSeconds: number;
  currentLotIndex: number;
  lots: AuctionLot[];
  unsoldLots: AuctionLot[];
  completedLots: number;
  skippedCount?: number;
  cardsPerPlayer?: number;
  botCounterBidsOnLot?: number;
  lastSoldBanner: AuctionSoldBanner | null;
  log: string[];
}

export interface DraftPickRecord {
  round: number;
  pickNumber: number;
  clubId: string;
  clubShortName: string;
  player: Player;
  autoPicked?: boolean;
}

export interface PendingPackOffer {
  clubId: string;
  packNumber: number;
  cards: Player[];
}

export interface DraftState {
  phase: 'DRAFT' | 'PACKS' | 'FINISHED';
  turnOrderClubIds: string[];
  currentRound: number;
  currentPickInRound: number;
  picksPerClub: number;
  packsPerClub: number;
  packSize: number;
  pickSeconds: number;
  pickRemainingSeconds: number;
  availablePool: Player[];
  picksHistory: DraftPickRecord[];
  packsOpenedByClub: Record<string, number>;
  pendingPackOffer?: PendingPackOffer | null;
  lastOpenedPack: {
    clubId: string;
    packNumber: number;
    cards: Player[];
    offeredCards?: Player[];
    chosenPlayerId?: string;
  } | null;
  log: string[];
}

export interface TransferListing {
  id: string;
  player: Player;
  sellerClubId: string | null;
  sellerClubName: string;
  askingPrice: number;
  isUserListed: boolean;
  currentBid: number;
  highestBidderClubId: string | null;
  highestBidderName: string | null;
  bidHistory: MarketBidEntry[];
}

export interface MarketOffer {
  id: string;
  listingId: string;
  playerId: string;
  playerName: string;
  playerOverall: number;
  playerPosition: Position;
  fromClubId: string;
  fromClubName: string;
  toClubId: string;
  toClubName: string;
  amount: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
}

export type WizardRoomStatus =
  | 'Aguardando jogadores'
  | 'Leilão agendado'
  | 'Campeonato em andamento'
  | 'Encerrada';

export interface Room {
  id: number;
  name: string;
  teamMode?: TeamMode;
  maxClubs?: number;
  auctionCardsPerPlayer?: number;
  startTime: string;
  auctionStartTime: string;
  draftDateTimeIso?: string;
  wizardStatus?: WizardRoomStatus;
  status: 'AUCTION' | 'LEAGUE' | 'FINISHED';
  currentRound: number;
  currentSlotIndex: number;
  marketOpenOverride: boolean | null;
  marketRemainingSeconds: number;
  clubs: Club[];
  matches: Match[];
  auction: AuctionState;
  draft?: DraftState;
  transferMarket: TransferListing[];
  marketOffers: MarketOffer[];
  chatMessages?: ChatMessage[];
}

export interface UserCodeEntry {
  code: string;
  playerName: string;
  roomId: number;
  clubId: string | null;
  teamCreated: boolean;
  blocked?: boolean;
  claimedByDeviceId?: string | null;
  createdAt?: string;
}

export interface LibertadoresPrizeConfig {
  firstPlace: number;
  secondPlace: number;
  thirdPlace: number;
  fourthPlace: number;
}

export interface DraftConfig {
  pickSeconds: number;
  picksPerClub: number;
  packsPerClub: number;
  packSize: number;
  rarityWeights: RarityWeights;
}

export interface AdminConfig {
  initialBudget: number;
  matchDurationMinutes: number;
  auctionDurationMinutes: number;
  defaultTeamMode?: TeamMode;
  defaultMaxClubs?: number;
  auctionCardsPerPlayer?: number;
  roundsPerDay: number;
  roundTimes: string[];
  marketOpenTime: string;
  marketCloseTime: string;
  marketFrequencyRounds: number;
  trainingRoundsPerOvr: number;
  prizes: LibertadoresPrizeConfig;
  whatsappLink?: string;
  draftConfig?: DraftConfig;
}

export interface LibGroupStanding {
  clubId: string;
  roomId: number;
  name: string;
  shortName: string;
  tag: string;
  crest: CrestConfig;
  isBot: boolean;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface LibGroup {
  name: string;
  standings: LibGroupStanding[];
  matches: Match[];
}

export interface LibertadoresState {
  status: 'LOCKED' | 'GROUP_STAGE' | 'KNOCKOUT' | 'FINISHED';
  currentGroupRound: number;
  groups: LibGroup[];
  directQfClubIds?: string[];
  playoffMatches: Match[];
  qfMatches: Match[];
  sfMatches: Match[];
  finalMatch: Match | null;
  championClubId: string | null;
  championName: string | null;
}

export interface GameNotification {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'auction' | 'match' | 'injury' | 'market';
  timestamp: string;
  read: boolean;
}

export interface GameState {
  adminConfig: AdminConfig;
  userCodes: UserCodeEntry[];
  rooms: Room[];
  libertadores: LibertadoresState;
  activeCode: string | null;
  isAdminMode: boolean;
  gameMode?: 'TRAINING' | 'OFFICIAL';
  testMode?: boolean;
  notifications?: GameNotification[];
}
