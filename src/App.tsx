import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Users,
  CalendarDays,
  ArrowLeftRight,
  Table2,
  Menu,
  Shield,
  Gavel,
  Trophy,
  Palette,
  LogOut,
  X,
  Plus,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  AdminConfig,
  ChatMessage,
  Club,
  CrestConfig,
  Formation,
  GameNotification,
  GameState,
  KitConfig,
  LibertadoresState,
  MarketBidEntry,
  MarketOffer,
  Match,
  MatchEvent,
  MatchStats,
  PlayingStyle,
  Room,
  SponsorDeal,
  TacticalInstructions,
  TeamMode,
} from './types/game';
import {
  allocateClubSlotInRoom,
  buildRoomWithPlayers,
  createInitialGameState,
  getClubAvailableBudget,
  isTransferMarketOpen,
  MARKET_WINDOW_SECONDS,
} from './engine/gameInit';
import {
  finishRemainingCardAuction,
  placeAuctionCardBid,
  skipAuctionCard,
  tickCardAuctionTimer,
} from './engine/cardAuction';
import {
  buildLibertadoresPlayoffs,
  buildLibertadoresQuarterfinals,
  createLibertadoresFromRooms,
  getRoomTotalRounds,
  sortLibGroupStandings,
} from './engine/schedule';
import {
  advanceClubPostRound,
  applyMatchResultToStandings,
  simulateMatchInstant,
} from './engine/simulation';
import { autoPickLineup, getTeamModeRules, isPlayerAvailable } from './engine/tactics';
import { MODO_TESTE } from './config/appConfig';
import {
  AuthUserProfile,
  createFriendRoom,
  fetchPublicConfig,
  fetchSessionMe,
  joinPublicRoom,
  logoutAccount,
  PublicConfigResponse,
  PublicRoomSummary,
  saveUserTeamIdentity,
} from './services/api';
import { getCookieConsent } from './utils/consent';
import { CrestSvg } from './components/CrestSvg';
import { LoginScreen, QuickRoomModeOpts } from './components/LoginScreen';
import { HomeView } from './components/HomeView';
import { TeamBuilder } from './components/TeamBuilder';
import { LeagueView } from './components/LeagueView';
import { DraftPacksView } from './components/DraftPacksView';
import { MarketView } from './components/MarketView';
import { TacticsView } from './components/TacticsView';
import { LiveMatchView } from './components/LiveMatchView';
import { LibertadoresView } from './components/LibertadoresView';
import { AdminModal } from './components/AdminModal';
import { AdminAuthScreen } from './components/AdminAuthScreen';
import { CookieBanner } from './components/CookieBanner';
import { LegalDocKind, LegalModals } from './components/LegalModals';

type AppTab =
  | 'home'
  | 'tactics'
  | 'matches'
  | 'market'
  | 'league'
  | 'auction'
  | 'libertadores'
  | 'builder'
  | 'live';

const STORAGE_KEY = 'copamanager_state_v5';
const DEVICE_KEY = 'copamanager_device_id';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const created = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    return 'dev-local';
  }
}

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hash.toLowerCase().startsWith('#admin') ||
    window.location.pathname.toLowerCase() === '/admin'
  );
}

const DEFAULT_NOTIFICATIONS: GameNotification[] = [
  {
    id: 'n-1',
    title: 'Leilão 1 a 1 de Cartinhas Liberado',
    message: 'Cartinhas aparecem 1 a 1 com relógio de 3s. Dê lances de +1M, +5M ou +10M!',
    kind: 'auction',
    timestamp: 'Agora',
    read: false,
  },
  {
    id: 'n-2',
    title: 'Horários de Brasília',
    message: '6 rodadas por dia (09h, 11h, 13h, 15h, 17h e 19h). Mercado abre das 20h às 08h.',
    kind: 'match',
    timestamp: 'Hoje',
    read: false,
  },
];

function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length >= 6) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return {
    ...createInitialGameState(),
    testMode: MODO_TESTE,
    notifications: DEFAULT_NOTIFICATIONS,
  };
}

function generateRandomAccessCode(existingCodes: string[]): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let candidate = '';
  let guard = 0;
  do {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    candidate = `COPA-${suffix}`;
    guard++;
  } while (existingCodes.includes(candidate) && guard < 50);
  return candidate;
}

function resolveMarketWindowInRoom(r: Room): { room: Room; wonCount: number } {
  const clubs = r.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const resolvedIds = new Set<string>();
  let wonCount = 0;

  r.transferMarket.forEach((listing) => {
    if (!listing.sellerClubId && listing.highestBidderClubId) {
      const winner = clubs.find((c) => c.id === listing.highestBidderClubId);
      if (winner && winner.budget >= listing.currentBid) {
        winner.budget = Math.round((winner.budget - listing.currentBid) * 10) / 10;
        winner.players.push({ ...listing.player, ownerClubId: winner.id });
        if (winner.isBot) {
          const picked = autoPickLineup(winner.players, winner.formation, winner.teamMode);
          winner.starters = picked.starters;
          winner.bench = picked.bench;
        }
        if (!winner.isBot) wonCount++;
        resolvedIds.add(listing.id);
      }
    }
  });

  return {
    wonCount,
    room: {
      ...r,
      clubs,
      marketRemainingSeconds: MARKET_WINDOW_SECONDS,
      transferMarket: r.transferMarket.filter((l) => !resolvedIds.has(l.id)),
    },
  };
}

function pickSixRoomsForLibertadores(rooms: Room[], activeRoomId: number): Room[] {
  const base = rooms.slice(0, 6);
  if (activeRoomId > 6) {
    const custom = rooms.find((r) => r.id === activeRoomId);
    if (custom && base.length >= 6) {
      base[5] = custom;
    }
  }
  return base;
}

export default function App() {
  const [game, setGame] = useState<GameState>(loadSavedState);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [liveMatch, setLiveMatch] = useState<Match | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showRoomsModal, setShowRoomsModal] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [deviceId] = useState<string>(getOrCreateDeviceId);

  // Server auth & public config state
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [serverAdminAuth, setServerAdminAuth] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isAdminLocation);

  // Legal & Cookie banner state
  const [legalDoc, setLegalDoc] = useState<LegalDocKind>(null);
  const [showCookieBanner, setShowCookieBanner] = useState<boolean>(() => !getCookieConsent());

  // In-app Friends Room modal state
  const [inAppFriendName, setInAppFriendName] = useState('');
  const [inAppTeamMode, setInAppTeamMode] = useState<TeamMode>('11v11');
  const [inAppMaxClubs, setInAppMaxClubs] = useState(12);
  const [inAppCardsPerPlayer, setInAppCardsPerPlayer] = useState(11);
  const [inAppJoinCode, setInAppJoinCode] = useState('');
  const [inAppRoomBusy, setInAppRoomBusy] = useState(false);
  const [inAppRoomMsg, setInAppRoomMsg] = useState('');
  const [copiedRoomId, setCopiedRoomId] = useState<number | null>(null);

  const isTestMode = publicConfig?.testMode ?? game.testMode ?? MODO_TESTE;
  const whatsappLink = publicConfig?.whatsappLink ?? game.adminConfig.whatsappLink ?? '';
  const prizeAmountReais = publicConfig?.realPrizeReais ?? 100;
  const publicRooms = publicConfig?.customRooms ?? [];

  const syncServerConfigIntoGame = useCallback((cfg: PublicConfigResponse) => {
    setPublicConfig(cfg);
    setGame((prev) => {
      const nextAdminConfig: AdminConfig = {
        ...prev.adminConfig,
        initialBudget: cfg.initialBudget ?? prev.adminConfig.initialBudget,
        matchDurationMinutes: cfg.matchDurationMinutes ?? prev.adminConfig.matchDurationMinutes,
        roundsPerDay: cfg.roundsPerDay ?? prev.adminConfig.roundsPerDay,
        roundTimes:
          cfg.roundTimes && cfg.roundTimes.length > 0
            ? cfg.roundTimes
            : prev.adminConfig.roundTimes,
        marketOpenTime: cfg.marketOpenTime ?? prev.adminConfig.marketOpenTime,
        marketCloseTime: cfg.marketCloseTime ?? prev.adminConfig.marketCloseTime,
        marketFrequencyRounds: cfg.marketFrequencyRounds ?? prev.adminConfig.marketFrequencyRounds,
        trainingRoundsPerOvr: cfg.trainingRoundsPerOvr ?? prev.adminConfig.trainingRoundsPerOvr,
        whatsappLink: cfg.whatsappLink ?? prev.adminConfig.whatsappLink,
        defaultTeamMode: cfg.defaultTeamMode ?? prev.adminConfig.defaultTeamMode ?? '11v11',
        defaultMaxClubs: cfg.defaultMaxClubs ?? prev.adminConfig.defaultMaxClubs ?? 12,
        auctionCardsPerPlayer:
          cfg.auctionCardsPerPlayer ?? prev.adminConfig.auctionCardsPerPlayer ?? 11,
        prizes: cfg.prizes ?? prev.adminConfig.prizes,
        draftConfig: {
          pickSeconds: cfg.draftPickSeconds ?? 25,
          picksPerClub: cfg.draftPicksPerClub ?? 4,
          packsPerClub: cfg.packsPerClub ?? 5,
          packSize: 6,
          rarityWeights: cfg.rarityWeights ?? prev.adminConfig.draftConfig?.rarityWeights ?? {
            bronze: 40,
            prata: 35,
            ouro: 17,
            ouroEspecial: 7,
            lendario: 1,
          },
        },
      };

      const nextRooms = [...prev.rooms];
      (cfg.customRooms || []).forEach((pubRoom) => {
        const existingIdx = nextRooms.findIndex((r) => r.id === pubRoom.id);
        if (existingIdx === -1) {
          nextRooms.push(
            buildRoomWithPlayers(
              pubRoom.id,
              nextAdminConfig,
              0,
              pubRoom.name,
              pubRoom.draftDateTimeIso,
              {
                numClubs: pubRoom.maxClubs,
                teamMode: pubRoom.teamMode ?? nextAdminConfig.defaultTeamMode,
                auctionCardsPerPlayer:
                  pubRoom.auctionCardsPerPlayer ?? nextAdminConfig.auctionCardsPerPlayer,
              }
            )
          );
        } else if (nextRooms[existingIdx].name !== pubRoom.name) {
          nextRooms[existingIdx] = {
            ...nextRooms[existingIdx],
            name: pubRoom.name,
            draftDateTimeIso: pubRoom.draftDateTimeIso,
          };
        }
      });

      return {
        ...prev,
        testMode: cfg.testMode,
        adminConfig: nextAdminConfig,
        rooms: nextRooms,
      };
    });
  }, []);

  const refreshPublicConfig = useCallback(async () => {
    try {
      const cfg = await fetchPublicConfig();
      syncServerConfigIntoGame(cfg);
    } catch {
      // Offline / fallback to local state
    }
  }, [syncServerConfigIntoGame]);

  useEffect(() => {
    refreshPublicConfig();
    fetchSessionMe()
      .then((res) => {
        if (res.authenticated && res.role === 'admin') {
          setServerAdminAuth(true);
        } else if (res.authenticated && res.role === 'player' && res.user) {
          setAuthUser(res.user);
        }
      })
      .catch(() => undefined);
  }, [refreshPublicConfig]);

  useEffect(() => {
    const onHashOrPop = () => {
      setIsAdminRoute(isAdminLocation());
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch {
      // Ignore quota
    }
  }, [game]);

  const findClubAcrossRooms = (clubId: string): Club | undefined => {
    for (const r of game.rooms) {
      const c = r.clubs.find((cl) => cl.id === clubId);
      if (c) return c;
    }
    return undefined;
  };

  const activeUserEntry = game.userCodes.find((u) => u.code === game.activeCode) || null;
  const activeRoom: Room =
    game.rooms.find((r) => r.id === (activeUserEntry?.roomId ?? 1)) || game.rooms[0];
  const userClub: Club =
    activeRoom.clubs.find((c) => c.id === activeUserEntry?.clubId) || activeRoom.clubs[0];

  const pushNotification = (
    prev: GameState,
    title: string,
    message: string,
    kind: GameNotification['kind']
  ): GameNotification[] => {
    const item: GameNotification = {
      id: `notif-${Date.now()}-${Math.random()}`,
      title,
      message,
      kind,
      timestamp: 'Agora',
      read: false,
    };
    return [item, ...(prev.notifications || [])].slice(0, 12);
  };

  useEffect(() => {
    if (activeUserEntry && !activeUserEntry.teamCreated) {
      setActiveTab('builder');
    }
  }, [activeUserEntry]);

  const enterCustomOrLocalRoom = (pubRoom: PublicRoomSummary) => {
    setLoginError('');
    setGame((prev) => {
      const hasRoom = prev.rooms.some((r) => r.id === pubRoom.id);
      const nextRooms = hasRoom
        ? prev.rooms
        : [
            ...prev.rooms,
            buildRoomWithPlayers(
              pubRoom.id,
              prev.adminConfig,
              0,
              pubRoom.name,
              pubRoom.draftDateTimeIso,
              {
                numClubs: pubRoom.maxClubs,
                teamMode: pubRoom.teamMode ?? prev.adminConfig.defaultTeamMode,
                auctionCardsPerPlayer:
                  pubRoom.auctionCardsPerPlayer ?? prev.adminConfig.auctionCardsPerPlayer,
              }
            ),
          ];

      const existingEntry = prev.userCodes.find(
        (u) => u.roomId === pubRoom.id || u.code === pubRoom.roomCode
      );
      if (existingEntry) {
        return {
          ...prev,
          rooms: nextRooms,
          activeCode: existingEntry.code,
          gameMode: pubRoom.kind === 'official' ? 'OFFICIAL' : 'TRAINING',
          isAdminMode: false,
        };
      }

      const targetRoom = nextRooms.find((r) => r.id === pubRoom.id) || nextRooms[0];
      const clubId = `r${targetRoom.id}-user`;
      const codeToUse = authUser?.teamCode || pubRoom.roomCode || `ROOM-${pubRoom.id}`;
      const filteredCodes = prev.userCodes.filter((u) => u.code !== codeToUse);

      return {
        ...prev,
        rooms: nextRooms,
        activeCode: codeToUse,
        gameMode: pubRoom.kind === 'official' ? 'OFFICIAL' : 'TRAINING',
        isAdminMode: false,
        userCodes: [
          {
            code: codeToUse,
            playerName: authUser?.name || pubRoom.createdByName || 'Técnico',
            roomId: targetRoom.id,
            clubId,
            teamCreated: Boolean(authUser?.teamName),
            blocked: false,
            claimedByDeviceId: deviceId,
          },
          ...filteredCodes,
        ],
      };
    });

    setShowRoomsModal(false);
    setShowMoreSheet(false);
    setActiveTab(authUser?.teamName ? 'home' : 'builder');
  };

  const handleStartTestMode = (opts?: QuickRoomModeOpts) => {
    const entry = game.userCodes[0];
    if (!entry) return;
    setLoginError('');
    setGame((prev) => {
      const nextRooms = opts
        ? prev.rooms.map((r) => {
            if (r.id !== entry.roomId) return r;
            const prevUserClub = r.clubs.find((c) => c.id === entry.clubId);
            const rebuilt = buildRoomWithPlayers(
              r.id,
              prev.adminConfig,
              0,
              opts.teamMode === '5v5' ? `Sala ${r.id} · Quadra 5v5` : `Sala ${r.id} · Campo 11v11`,
              undefined,
              {
                numClubs: opts.numClubs,
                teamMode: opts.teamMode,
                auctionCardsPerPlayer: opts.auctionCardsPerPlayer,
              }
            );
            if (prevUserClub && entry.teamCreated) {
              rebuilt.clubs = rebuilt.clubs.map((c) =>
                c.id === entry.clubId
                  ? {
                      ...c,
                      name: prevUserClub.name,
                      shortName: prevUserClub.shortName,
                      tag: prevUserClub.tag,
                      crest: prevUserClub.crest,
                      kits: prevUserClub.kits,
                    }
                  : c
              );
            }
            return rebuilt;
          })
        : prev.rooms;

      return {
        ...prev,
        rooms: nextRooms,
        activeCode: entry.code,
        gameMode: 'TRAINING',
        isAdminMode: false,
      };
    });
    setActiveTab(entry.teamCreated ? 'home' : 'builder');
  };

  const handleStartTrainingMode = (opts?: QuickRoomModeOpts) => {
    handleStartTestMode(opts);
  };

  const handleAuthenticatedPlayer = (user: AuthUserProfile) => {
    setAuthUser(user);
    setLoginError('');
    refreshPublicConfig();
    if (user.roomId) {
      const assigned = publicRooms.find((r) => r.id === user.roomId);
      if (assigned) {
        enterCustomOrLocalRoom(assigned);
      }
    }
  };

  const handleEnterOfficialRoomCode = async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) {
      setLoginError('Informe o código da sala ou da equipe.');
      return;
    }

    const matchedPublic = publicRooms.find((r) => r.roomCode.toUpperCase() === cleaned);
    if (matchedPublic) {
      try {
        const res = await joinPublicRoom({ roomId: matchedPublic.id });
        enterCustomOrLocalRoom(res.room);
      } catch (err) {
        setLoginError(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
      }
      return;
    }

    const entry = game.userCodes.find((u) => u.code.toUpperCase() === cleaned);
    if (!entry) {
      setLoginError('Código não encontrado. Confira o código da sala ou peça ao administrador.');
      return;
    }
    if (entry.blocked) {
      setLoginError('Este código foi bloqueado pelo administrador.');
      return;
    }
    if (entry.claimedByDeviceId && entry.claimedByDeviceId !== deviceId) {
      setLoginError('Este código já está em uso por outro jogador.');
      return;
    }

    setLoginError('');
    setGame((prev) => ({
      ...prev,
      activeCode: entry.code,
      gameMode: 'OFFICIAL',
      isAdminMode: false,
      userCodes: prev.userCodes.map((u) =>
        u.code === entry.code
          ? { ...u, claimedByDeviceId: u.claimedByDeviceId || deviceId }
          : u
      ),
    }));
    setActiveTab(entry.teamCreated ? 'home' : 'builder');
  };

  const handleLogoutPlayerAccount = async () => {
    await logoutAccount();
    setAuthUser(null);
    setServerAdminAuth(false);
    setLiveMatch(null);
    setShowMoreSheet(false);
    setLoginError('');
    setGame((prev) => ({ ...prev, activeCode: null, isAdminMode: false }));
  };

  const handleExitToLobby = () => {
    setLiveMatch(null);
    setShowMoreSheet(false);
    setLoginError('');
    setGame((prev) => ({ ...prev, activeCode: null, isAdminMode: false }));
  };

  const handleSaveTeam = (
    name: string,
    shortName: string,
    tag: string,
    crest: CrestConfig,
    kits: KitConfig
  ) => {
    if (!activeUserEntry) return;
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== activeUserEntry.roomId) return r;
        return {
          ...r,
          clubs: r.clubs.map((c) =>
            c.id === activeUserEntry.clubId
              ? { ...c, name, shortName, tag, crest, kits }
              : c
          ),
        };
      });
      const nextCodes = prev.userCodes.map((u) =>
        u.code === activeUserEntry.code ? { ...u, teamCreated: true } : u
      );
      return {
        ...prev,
        rooms: nextRooms,
        userCodes: nextCodes,
        notifications: pushNotification(
          prev,
          'Clube Oficializado',
          `${name} (${tag}) entrou em campo na ${activeRoom.name}.`,
          'info'
        ),
      };
    });
    if (authUser) {
      saveUserTeamIdentity({ teamName: name, shortName, tag })
        .then((res) => setAuthUser(res.user))
        .catch(() => undefined);
    }
    setActiveTab('home');
  };

  // --- 1-BY-1 CARD AUCTION ---
  const handlePlaceAuctionBid = useCallback(
    (roomId: number, clubId: string, incrementM: 1 | 5 | 10) => {
      setGame((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? placeAuctionCardBid(r, clubId, incrementM) : r
        ),
      }));
    },
    []
  );

  const handleTickAuctionTimer = useCallback((roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? tickCardAuctionTimer(r) : r)),
    }));
  }, []);

  const handleSkipAuctionCard = useCallback((roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? skipAuctionCard(r) : r)),
    }));
  }, []);

  const handleFinishAuction = useCallback((roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? finishRemainingCardAuction(r) : r)),
      notifications: pushNotification(
        prev,
        'Leilão Concluído!',
        'Elencos montados e Brasileirão liberado!',
        'auction'
      ),
    }));
  }, []);

  // --- LEAGUE ---
  const simulateRoomRoundOrSlot = (room: Room, _fullRound: boolean): Room => {
    if (room.status === 'FINISHED') return room;
    let clone: Room = JSON.parse(JSON.stringify(room));

    if (clone.auction && clone.auction.status !== 'FINISHED') {
      clone = finishRemainingCardAuction(clone);
    }

    const currentRdMatches = clone.matches.filter((m) => m.round === clone.currentRound);
    currentRdMatches
      .filter((m) => !m.played)
      .forEach((m) => {
        const home = clone.clubs.find((c) => c.id === m.homeClubId);
        const away = clone.clubs.find((c) => c.id === m.awayClubId);
        if (!home || !away) return;
        const res = simulateMatchInstant(home, away);
        applyMatchResultToStandings(
          m,
          home,
          away,
          res.homeGoals,
          res.awayGoals,
          res.events,
          res.stats
        );
      });

    clone.clubs.forEach((c) => advanceClubPostRound(c));
    if (isTransferMarketOpen(clone)) {
      const settled = resolveMarketWindowInRoom(clone).room;
      clone.clubs = settled.clubs;
      clone.transferMarket = settled.transferMarket;
      clone.marketRemainingSeconds = MARKET_WINDOW_SECONDS;
    }

    const totalRounds = getRoomTotalRounds(clone);
    if (clone.currentRound >= totalRounds) {
      clone.status = 'FINISHED';
    } else {
      clone.currentRound += 1;
      clone.currentSlotIndex = 0;
    }

    return clone;
  };

  const maybeUnlockLibertadores = (
    rooms: Room[],
    currentLib: LibertadoresState,
    currentRoomId: number
  ): LibertadoresState => {
    if (currentLib.status !== 'LOCKED') return currentLib;
    const baseSix = pickSixRoomsForLibertadores(rooms, currentRoomId);
    if (baseSix.every((r) => r.status === 'FINISHED')) {
      return createLibertadoresFromRooms(baseSix);
    }
    return currentLib;
  };

  const handleSimulateNextSlot = (roomId: number) => {
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) =>
        r.id === roomId ? simulateRoomRoundOrSlot(r, false) : r
      );
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: maybeUnlockLibertadores(nextRooms, prev.libertadores, activeRoom.id),
      };
    });
  };

  const handleSimulateFullRound = (roomId: number) => {
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) =>
        r.id === roomId ? simulateRoomRoundOrSlot(r, true) : r
      );
      const updatedRoom = nextRooms.find((r) => r.id === roomId);
      const marketOpened = updatedRoom && isTransferMarketOpen(updatedRoom);
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: maybeUnlockLibertadores(nextRooms, prev.libertadores, activeRoom.id),
        notifications: marketOpened
          ? pushNotification(
              prev,
              'Mercado Aberto',
              `Janela de transferências aberta na Rodada ${updatedRoom.currentRound} (20h às 08h)!`,
              'market'
            )
          : prev.notifications,
      };
    });
  };

  const handleSimulateAllPhase1 = () => {
    setGame((prev) => {
      const targetRooms = pickSixRoomsForLibertadores(prev.rooms, activeRoom.id);
      const targetIds = new Set(targetRooms.map((r) => r.id));

      const nextRooms = prev.rooms.map((r) => {
        if (!targetIds.has(r.id)) return r;
        let updated = r;
        let guard = 0;
        while (updated.status !== 'FINISHED' && guard < 30) {
          updated = simulateRoomRoundOrSlot(updated, true);
          guard++;
        }
        return updated;
      });

      const finishedSix = pickSixRoomsForLibertadores(nextRooms, activeRoom.id);
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: createLibertadoresFromRooms(finishedSix),
        notifications: pushNotification(
          prev,
          'Libertadores Liberada!',
          'Fase 1 encerrada nas 6 salas. Os 24 melhores já estão nos 6 grupos!',
          'match'
        ),
      };
    });
    setActiveTab('libertadores');
  };

  // --- LIVE MATCH ---
  const handleLaunchLiveMatch = (match: Match) => {
    const userHasUnavailable = userClub.starters.some((pid) => {
      const pl = userClub.players.find((p) => p.id === pid);
      return !pl || !isPlayerAvailable(pl);
    });
    if (userHasUnavailable && (match.homeClubId === userClub.id || match.awayClubId === userClub.id)) {
      setGame((prev) => {
        const nextRooms = prev.rooms.map((r) =>
          r.id === activeRoom.id
            ? {
                ...r,
                clubs: r.clubs.map((c) => {
                  if (c.id !== userClub.id) return c;
                  const picked = autoPickLineup(c.players, c.formation, c.teamMode);
                  return { ...c, starters: picked.starters, bench: picked.bench };
                }),
              }
            : r
        );
        return {
          ...prev,
          rooms: nextRooms,
          notifications: pushNotification(
            prev,
            'Escalação Ajustada',
            'Titular(es) lesionado(s) ou suspenso(s) foram substituídos automaticamente por atletas disponíveis.',
            'info'
          ),
        };
      });
    }
    setLiveMatch(match);
    setActiveTab('live');
  };

  const handleFinishLiveMatch = (
    matchId: string,
    homeGoals: number,
    awayGoals: number,
    events: MatchEvent[],
    updatedHome: Club,
    updatedAway: Club,
    stats: MatchStats
  ) => {
    const isLibertadoresMatch =
      Boolean(liveMatch?.stage && liveMatch.stage !== 'LEAGUE') || matchId.startsWith('lib-');

    setGame((prev) => {
      const nextRooms: Room[] = prev.rooms.map((r) => {
        const hasHome = r.clubs.some((c) => c.id === updatedHome.id);
        const hasAway = r.clubs.some((c) => c.id === updatedAway.id);
        if (!hasHome && !hasAway && (isLibertadoresMatch || r.id !== updatedHome.roomId)) {
          return r;
        }
        const clone: Room = JSON.parse(JSON.stringify(r));
        clone.clubs = clone.clubs.map((c) => {
          if (c.id === updatedHome.id) return updatedHome;
          if (c.id === updatedAway.id) return updatedAway;
          return c;
        });

        if (!isLibertadoresMatch && clone.id === updatedHome.roomId) {
          if (clone.auction.status === 'ACTIVE') {
            const finished = finishRemainingCardAuction(clone);
            clone.clubs = finished.clubs;
            clone.auction = finished.auction;
            clone.transferMarket = finished.transferMarket;
            clone.status = 'LEAGUE';
          }
          const matchObj = clone.matches.find((m) => m.id === matchId);
          const homeRef = clone.clubs.find((c) => c.id === updatedHome.id);
          const awayRef = clone.clubs.find((c) => c.id === updatedAway.id);
          if (matchObj && homeRef && awayRef && !matchObj.played) {
            applyMatchResultToStandings(
              matchObj,
              homeRef,
              awayRef,
              homeGoals,
              awayGoals,
              events,
              stats
            );
          }

          const allPlayed = clone.matches
            .filter((m) => m.round === clone.currentRound)
            .every((m) => m.played);
          if (allPlayed) {
            clone.clubs.forEach((c) => advanceClubPostRound(c));
            if (isTransferMarketOpen(clone)) {
              const settled = resolveMarketWindowInRoom(clone).room;
              clone.clubs = settled.clubs;
              clone.transferMarket = settled.transferMarket;
              clone.marketRemainingSeconds = MARKET_WINDOW_SECONDS;
            }
            if (clone.currentRound >= getRoomTotalRounds(clone)) clone.status = 'FINISHED';
            else {
              clone.currentRound += 1;
              clone.currentSlotIndex = 0;
            }
          }
        }
        return clone;
      });

      let nextLib = prev.libertadores;
      if (isLibertadoresMatch) {
        const lib: LibertadoresState = JSON.parse(JSON.stringify(prev.libertadores));
        const findClubInRooms = (id: string): Club | undefined => {
          for (const rm of nextRooms) {
            const found = rm.clubs.find((cl) => cl.id === id);
            if (found) return found;
          }
          return undefined;
        };
        const awardPrize = (clubId: string, rank: 1 | 2 | 3 | 4) => {
          const club = findClubInRooms(clubId);
          if (!club) return;
          const prizes = prev.adminConfig.prizes;
          const amount =
            rank === 1
              ? prizes.firstPlace
              : rank === 2
              ? prizes.secondPlace
              : rank === 3
              ? prizes.thirdPlace
              : prizes.fourthPlace;
          club.budget = Math.round((club.budget + amount) * 10) / 10;
        };

        if (lib.status === 'GROUP_STAGE') {
          let updatedGroupMatch = false;
          lib.groups.forEach((grp) => {
            const m = grp.matches.find((gm) => gm.id === matchId);
            if (m && !m.played) {
              m.homeGoals = homeGoals;
              m.awayGoals = awayGoals;
              m.events = events;
              m.stats = stats;
              m.played = true;
              updatedGroupMatch = true;

              const hSt = grp.standings.find((s) => s.clubId === m.homeClubId);
              const aSt = grp.standings.find((s) => s.clubId === m.awayClubId);
              if (hSt && aSt) {
                hSt.played += 1;
                aSt.played += 1;
                hSt.goalsFor += homeGoals;
                hSt.goalsAgainst += awayGoals;
                aSt.goalsFor += awayGoals;
                aSt.goalsAgainst += homeGoals;
                if (homeGoals > awayGoals) {
                  hSt.wins += 1;
                  hSt.points += 3;
                  aSt.losses += 1;
                } else if (homeGoals < awayGoals) {
                  aSt.wins += 1;
                  aSt.points += 3;
                  hSt.losses += 1;
                } else {
                  hSt.draws += 1;
                  aSt.draws += 1;
                  hSt.points += 1;
                  aSt.points += 1;
                }
              }
            }
          });

          if (updatedGroupMatch) {
            const roundAllPlayed = lib.groups.every((grp) =>
              grp.matches
                .filter((gm) => gm.round === lib.currentGroupRound)
                .every((gm) => gm.played)
            );
            if (roundAllPlayed) {
              lib.groups.forEach((grp) => {
                const ranked = sortLibGroupStandings(grp.standings, grp.matches);
                ranked.forEach((st, idx) => awardPrize(st.clubId, (idx + 1) as 1 | 2 | 3 | 4));
              });
              if (lib.currentGroupRound >= 3) {
                const { directQfClubIds, playoffMatches } = buildLibertadoresPlayoffs(lib.groups);
                lib.directQfClubIds = directQfClubIds;
                lib.playoffMatches = playoffMatches;
                lib.status = 'KNOCKOUT';
              } else {
                lib.currentGroupRound += 1;
              }
            }
          }
        } else if (lib.status === 'KNOCKOUT') {
          let finalHg = homeGoals;
          let finalAg = awayGoals;
          if (finalHg === finalAg) {
            if (Math.random() < 0.5) finalHg += 1;
            else finalAg += 1;
          }

          const allKnockoutMatches: Match[] = [
            ...lib.playoffMatches,
            ...lib.qfMatches,
            ...lib.sfMatches,
            ...(lib.finalMatch ? [lib.finalMatch] : []),
          ];
          const target = allKnockoutMatches.find((m) => m.id === matchId);
          if (target && !target.played) {
            target.homeGoals = finalHg;
            target.awayGoals = finalAg;
            target.events = events;
            target.stats = stats;
            target.played = true;

            const winnerId = finalHg > finalAg ? target.homeClubId : target.awayClubId;
            const loserId = finalHg > finalAg ? target.awayClubId : target.homeClubId;
            awardPrize(winnerId, 1);

            if (target.stage === 'LIB_PLAYOFF' && lib.playoffMatches.every((m) => m.played)) {
              const winners = lib.playoffMatches.map((m) =>
                m.homeGoals > m.awayGoals ? m.homeClubId : m.awayClubId
              );
              lib.qfMatches = buildLibertadoresQuarterfinals(
                lib.groups,
                lib.directQfClubIds || [],
                winners
              );
            } else if (target.stage === 'LIB_QF' && lib.qfMatches.every((m) => m.played)) {
              const winners = lib.qfMatches.map((m) =>
                m.homeGoals > m.awayGoals ? m.homeClubId : m.awayClubId
              );
              lib.sfMatches = [0, 2].map((i, idx) => ({
                id: `lib-sf-${idx + 1}`,
                roomId: 0,
                round: 6,
                slotTime: '16:30',
                homeClubId: winners[i],
                awayClubId: winners[i + 1],
                homeGoals: 0,
                awayGoals: 0,
                played: false,
                events: [],
                stage: 'LIB_SF',
              }));
            } else if (target.stage === 'LIB_SF' && lib.sfMatches.every((m) => m.played)) {
              const winners = lib.sfMatches.map((m) =>
                m.homeGoals > m.awayGoals ? m.homeClubId : m.awayClubId
              );
              lib.finalMatch = {
                id: 'lib-final',
                roomId: 0,
                round: 7,
                slotTime: '18:00',
                homeClubId: winners[0],
                awayClubId: winners[1],
                homeGoals: 0,
                awayGoals: 0,
                played: false,
                events: [],
                stage: 'LIB_FINAL',
              };
            } else if (target.stage === 'LIB_FINAL' && lib.finalMatch?.played) {
              awardPrize(loserId, 2);
              const champ = findClubInRooms(winnerId);
              lib.championClubId = winnerId;
              lib.championName = champ ? `${champ.name} (Sala ${champ.roomId})` : 'Campeão';
              lib.status = 'FINISHED';
            }
          }
        }
        nextLib = lib;
      } else {
        nextLib = maybeUnlockLibertadores(nextRooms, prev.libertadores, activeRoom.id);
      }

      return {
        ...prev,
        rooms: nextRooms,
        libertadores: nextLib,
        notifications: pushNotification(
          prev,
          isLibertadoresMatch ? 'Libertadores · Fim de Jogo' : 'Fim de Jogo',
          `${updatedHome.shortName} ${homeGoals} x ${awayGoals} ${updatedAway.shortName}`,
          'match'
        ),
      };
    });

    setLiveMatch(null);
    setActiveTab(isLibertadoresMatch ? 'libertadores' : 'league');
  };

  // --- CLUB TACTICS / TRAINING / SCOUTS / SPONSOR / CHAT ---
  const updateUserClubInRoom = (updater: (c: Club) => Club) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => {
        if (r.id !== activeRoom.id) return r;
        return {
          ...r,
          clubs: r.clubs.map((c) => (c.id === userClub.id ? updater(c) : c)),
        };
      }),
    }));
  };

  const handleChangeFormation = (formation: Formation) =>
    updateUserClubInRoom((c) => ({ ...c, formation }));
  const handleChangeStyle = (style: PlayingStyle) =>
    updateUserClubInRoom((c) => ({ ...c, style }));
  const handleChangeInstructions = (instructions: TacticalInstructions) =>
    updateUserClubInRoom((c) => ({ ...c, instructions }));

  const handleSelectSponsor = (sponsor: SponsorDeal) => {
    updateUserClubInRoom((c) => ({ ...c, sponsor }));
    setGame((prev) => ({
      ...prev,
      notifications: pushNotification(
        prev,
        'Patrocínio Assinado',
        `${sponsor.name}: ${sponsor.description}.`,
        'info'
      ),
    }));
  };

  const handleSendChat = (roomId: number, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const msg: ChatMessage = {
          id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderClubId: userClub.id,
          senderTag: userClub.tag,
          senderName: userClub.shortName,
          text: clean,
          timestamp: 'Agora',
        };
        const nextMessages = [...(r.chatMessages || []), msg];
        if (Math.random() < 0.4) {
          const bots = r.clubs.filter((c) => c.isBot);
          const bot = bots[Math.floor(Math.random() * bots.length)];
          if (bot) {
            const replies = [
              'Aqui o elenco tá fechado e focado no título!',
              'Bora pro jogo, quero ver se aguenta a pressão alta!',
              'Alguém aceita proposta no mercado de hoje?',
              'Essa rodada vai pegar fogo na tabela!',
            ];
            nextMessages.push({
              id: `chat-bot-${Date.now()}`,
              senderClubId: bot.id,
              senderTag: bot.tag,
              senderName: bot.shortName,
              text: replies[Math.floor(Math.random() * replies.length)],
              timestamp: 'Agora',
            });
          }
        }
        return { ...r, chatMessages: nextMessages.slice(-40) };
      }),
    }));
  };

  const handleSwapPlayers = (idA: string, idB: string) => {
    updateUserClubInRoom((c) => {
      const nextStarters = [...c.starters];
      const nextBench = [...c.bench];
      const inStartA = nextStarters.indexOf(idA);
      const inStartB = nextStarters.indexOf(idB);
      const inBenchA = nextBench.indexOf(idA);
      const inBenchB = nextBench.indexOf(idB);

      if (inStartA !== -1 && inStartB !== -1) {
        [nextStarters[inStartA], nextStarters[inStartB]] = [nextStarters[inStartB], nextStarters[inStartA]];
      } else if (inStartA !== -1 && inBenchB !== -1) {
        nextStarters[inStartA] = idB;
        nextBench[inBenchB] = idA;
      } else if (inBenchA !== -1 && inStartB !== -1) {
        nextBench[inBenchA] = idB;
        nextStarters[inStartB] = idA;
      } else if (inStartA !== -1 && inBenchB === -1 && inStartB === -1) {
        nextStarters[inStartA] = idB;
      } else if (inStartB !== -1 && inBenchA === -1 && inStartA === -1) {
        nextStarters[inStartB] = idA;
      } else if (inBenchA !== -1 && inBenchB === -1 && inStartB === -1) {
        nextBench[inBenchA] = idB;
      } else if (inBenchB !== -1 && inBenchA === -1 && inStartA === -1) {
        nextBench[inBenchB] = idA;
      }
      return { ...c, starters: nextStarters, bench: nextBench };
    });
  };

  const handleAutoPick = () => {
    updateUserClubInRoom((c) => {
      const picked = autoPickLineup(c.players, c.formation, c.teamMode);
      return { ...c, starters: picked.starters, bench: picked.bench };
    });
  };

  const handleTrainPlayer = (playerId: string) => {
    updateUserClubInRoom((c) => {
      const activeCount = c.players.filter((p) => Boolean(p.trainingProgress)).length;
      const target = c.players.find((p) => p.id === playerId);
      if (!target || target.overall >= 96 || target.trainingProgress || activeCount >= 3 || c.budget < 4) {
        return c;
      }
      return {
        ...c,
        budget: Math.round((c.budget - 4) * 10) / 10,
        players: c.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                trainingProgress: {
                  roundsDone: 0,
                  totalRounds: game.adminConfig.trainingRoundsPerOvr || 2,
                  targetOverall: Math.min(96, p.overall + 1),
                },
              }
            : p
        ),
      };
    });
  };

  const handleHireScout = (tier: 'Nacional' | 'Sul-Americano' | 'Mundial') => {
    const cost = tier === 'Mundial' ? 20 : tier === 'Sul-Americano' ? 12 : 6;
    const rounds = tier === 'Nacional' ? 1 : 2;
    updateUserClubInRoom((c) => {
      if (c.budget < cost) return c;
      return {
        ...c,
        budget: Math.round((c.budget - cost) * 10) / 10,
        activeScouts: [
          ...c.activeScouts,
          { id: `sc-${Date.now()}`, region: tier, cost, roundsRemaining: rounds, tier },
        ],
      };
    });
  };

  // --- MARKET (100% Lances e Propostas) ---
  const handleToggleMarketOverride = (roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, marketOpenOverride: !isTransferMarketOpen(r) } : r
      ),
    }));
  };

  const handleTickMarketTimer = (roomId: number) => {
    setGame((prev) => {
      let userWonCount = 0;
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId || !isTransferMarketOpen(r)) return r;
        const nextSecs = (r.marketRemainingSeconds ?? MARKET_WINDOW_SECONDS) - 1;
        if (nextSecs <= 0) {
          const { room: resolved, wonCount } = resolveMarketWindowInRoom(r);
          userWonCount += wonCount;
          return resolved;
        }
        return { ...r, marketRemainingSeconds: nextSecs };
      });
      return {
        ...prev,
        rooms: nextRooms,
        notifications:
          userWonCount > 0
            ? pushNotification(
                prev,
                'Leilão do Mercado Encerrado',
                `Você arrematou ${userWonCount} jogador(es) ao final do horário do mercado!`,
                'market'
              )
            : prev.notifications,
      };
    });
  };

  const handleResolveMarketWindow = (roomId: number) => {
    setGame((prev) => {
      let userWonCount = 0;
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const { room: resolved, wonCount } = resolveMarketWindowInRoom(r);
        userWonCount += wonCount;
        return resolved;
      });
      return {
        ...prev,
        rooms: nextRooms,
        notifications: pushNotification(
          prev,
          'Horário do Mercado Encerrado',
          userWonCount > 0
            ? `Parabéns! Você venceu ${userWonCount} lance(s) e reforçou o elenco.`
            : 'Os lances vencedores do sistema foram processados e novo horário iniciado.',
          'market'
        ),
      };
    });
  };

  const handleBidSystemPlayer = (roomId: number, listingId: string, amount: number) => {
    setGame((prev) => {
      const activeEntry = prev.userCodes.find((u) => u.code === prev.activeCode);
      const targetClubId = activeEntry?.clubId || userClub.id;
      return {
        ...prev,
        rooms: prev.rooms.map((r) => {
          if (r.id !== roomId) return r;
          const listing = r.transferMarket.find((l) => l.id === listingId);
          if (!listing || listing.sellerClubId) return r;
          const bidder = r.clubs.find((c) => c.id === targetClubId);
          if (!bidder) return r;

          const minBid = listing.highestBidderClubId
            ? listing.currentBid + 1
            : listing.currentBid;
          if (amount < minBid || getClubAvailableBudget(bidder, r) < amount) return r;

          const entry: MarketBidEntry = {
            clubId: bidder.id,
            clubName: bidder.shortName,
            amount,
            timestamp: 'Agora',
          };

          return {
            ...r,
            transferMarket: r.transferMarket.map((l) =>
              l.id === listingId
                ? {
                    ...l,
                    currentBid: amount,
                    highestBidderClubId: bidder.id,
                    highestBidderName: bidder.shortName,
                    bidHistory: [entry, ...(l.bidHistory || [])].slice(0, 12),
                  }
                : l
            ),
          };
        }),
      };
    });
  };

  const handleSendClubOffer = (roomId: number, listingId: string, amount: number) => {
    setGame((prev) => {
      let notifTitle: string | null = null;
      let notifMsg = '';
      const activeEntry = prev.userCodes.find((u) => u.code === prev.activeCode);
      const targetClubId = activeEntry?.clubId || userClub.id;

      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const listing = r.transferMarket.find((l) => l.id === listingId);
        if (!listing || !listing.sellerClubId || listing.sellerClubId === targetClubId) return r;
        const buyer = r.clubs.find((c) => c.id === targetClubId);
        const seller = r.clubs.find((c) => c.id === listing.sellerClubId);
        if (!buyer || !seller || getClubAvailableBudget(buyer, r) < amount) return r;

        const offerId = `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const sellerStarterCount = getTeamModeRules(seller.teamMode ?? r.teamMode).starterCount;
        const botAccepts =
          seller.isBot &&
          amount >= listing.askingPrice * 0.92 &&
          seller.players.length > sellerStarterCount;

        if (seller.isBot && botAccepts) {
          notifTitle = 'Proposta Aceita!';
          notifMsg = `${seller.shortName} aceitou R$ ${amount.toFixed(1)}M por ${listing.player.name}.`;
          const acceptedOffer: MarketOffer = {
            id: offerId,
            listingId,
            playerId: listing.player.id,
            playerName: listing.player.name,
            playerOverall: listing.player.overall,
            playerPosition: listing.player.position,
            fromClubId: buyer.id,
            fromClubName: buyer.shortName,
            toClubId: seller.id,
            toClubName: seller.shortName,
            amount,
            status: 'ACCEPTED',
            createdAt: 'Agora',
          };
          return {
            ...r,
            clubs: r.clubs.map((c) => {
              if (c.id === buyer.id) {
                return {
                  ...c,
                  budget: Math.round((c.budget - amount) * 10) / 10,
                  players: [...c.players, { ...listing.player, ownerClubId: buyer.id }],
                };
              }
              if (c.id === seller.id) {
                const remPlayers = c.players.filter((p) => p.id !== listing.player.id);
                const nextStarters = c.starters.filter((id) => id !== listing.player.id);
                const nextBench = c.bench.filter((id) => id !== listing.player.id);
                const cStarterCount = getTeamModeRules(c.teamMode ?? r.teamMode).starterCount;
                if (c.isBot && nextStarters.length < cStarterCount) {
                  const picked = autoPickLineup(remPlayers, c.formation, c.teamMode);
                  return {
                    ...c,
                    budget: Math.round((c.budget + amount) * 10) / 10,
                    players: remPlayers,
                    starters: picked.starters,
                    bench: picked.bench,
                  };
                }
                return {
                  ...c,
                  budget: Math.round((c.budget + amount) * 10) / 10,
                  players: remPlayers,
                  starters: nextStarters,
                  bench: nextBench,
                };
              }
              return c;
            }),
            transferMarket: r.transferMarket.filter((l) => l.id !== listingId),
            marketOffers: [acceptedOffer, ...(r.marketOffers || [])],
          };
        }

        if (seller.isBot) {
          notifTitle = 'Proposta Recusada';
          notifMsg = `${seller.shortName} recusou R$ ${amount.toFixed(1)}M por ${listing.player.name}. Tente um valor maior!`;
          const rejectedOffer: MarketOffer = {
            id: offerId,
            listingId,
            playerId: listing.player.id,
            playerName: listing.player.name,
            playerOverall: listing.player.overall,
            playerPosition: listing.player.position,
            fromClubId: buyer.id,
            fromClubName: buyer.shortName,
            toClubId: seller.id,
            toClubName: seller.shortName,
            amount,
            status: 'REJECTED',
            createdAt: 'Agora',
          };
          return {
            ...r,
            marketOffers: [rejectedOffer, ...(r.marketOffers || [])],
          };
        }

        notifTitle = 'Proposta Enviada';
        notifMsg = `Proposta de R$ ${amount.toFixed(1)}M por ${listing.player.name} enviada para ${seller.shortName}.`;
        const pendingOffer: MarketOffer = {
          id: offerId,
          listingId,
          playerId: listing.player.id,
          playerName: listing.player.name,
          playerOverall: listing.player.overall,
          playerPosition: listing.player.position,
          fromClubId: buyer.id,
          fromClubName: buyer.shortName,
          toClubId: seller.id,
          toClubName: seller.shortName,
          amount,
          status: 'PENDING',
          createdAt: 'Agora',
        };
        return {
          ...r,
          marketOffers: [pendingOffer, ...(r.marketOffers || [])],
        };
      });

      return {
        ...prev,
        rooms: nextRooms,
        notifications: notifTitle
          ? pushNotification(prev, notifTitle, notifMsg, 'market')
          : prev.notifications,
      };
    });
  };

  const handleRespondOffer = (roomId: number, offerId: string, accept: boolean) => {
    setGame((prev) => {
      let notifTitle: string | null = null;
      let notifMsg = '';

      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const offer = (r.marketOffers || []).find((o) => o.id === offerId && o.status === 'PENDING');
        if (!offer) return r;

        if (!accept) {
          notifTitle = 'Proposta Recusada';
          notifMsg = `Você recusou a proposta de ${offer.fromClubName} por ${offer.playerName}.`;
          return {
            ...r,
            marketOffers: (r.marketOffers || []).map((o) =>
              o.id === offerId ? { ...o, status: 'REJECTED' as const } : o
            ),
          };
        }

        const buyer = r.clubs.find((c) => c.id === offer.fromClubId);
        const seller = r.clubs.find((c) => c.id === offer.toClubId);
        const targetPlayer = seller?.players.find((p) => p.id === offer.playerId);
        if (!buyer || !seller || !targetPlayer || buyer.budget < offer.amount) {
          return {
            ...r,
            marketOffers: (r.marketOffers || []).map((o) =>
              o.id === offerId ? { ...o, status: 'REJECTED' as const } : o
            ),
          };
        }

        notifTitle = 'Venda Concluída!';
        notifMsg = `${offer.playerName} foi negociado com ${buyer.shortName} por R$ ${offer.amount.toFixed(1)}M!`;

        return {
          ...r,
          clubs: r.clubs.map((c) => {
            if (c.id === buyer.id) {
              const updatedPlayers = [...c.players, { ...targetPlayer, ownerClubId: buyer.id }];
              if (c.isBot) {
                const picked = autoPickLineup(updatedPlayers, c.formation, c.teamMode);
                return {
                  ...c,
                  budget: Math.round((c.budget - offer.amount) * 10) / 10,
                  players: updatedPlayers,
                  starters: picked.starters,
                  bench: picked.bench,
                };
              }
              return {
                ...c,
                budget: Math.round((c.budget - offer.amount) * 10) / 10,
                players: updatedPlayers,
              };
            }
            if (c.id === seller.id) {
              return {
                ...c,
                budget: Math.round((c.budget + offer.amount) * 10) / 10,
                players: c.players.filter((p) => p.id !== offer.playerId),
                starters: c.starters.filter((id) => id !== offer.playerId),
                bench: c.bench.filter((id) => id !== offer.playerId),
              };
            }
            return c;
          }),
          transferMarket: r.transferMarket.filter(
            (l) => l.id !== offer.listingId && l.player.id !== offer.playerId
          ),
          marketOffers: (r.marketOffers || []).map((o): MarketOffer => {
            if (o.id === offerId) return { ...o, status: 'ACCEPTED' };
            if (o.playerId === offer.playerId && o.status === 'PENDING') {
              return { ...o, status: 'REJECTED' };
            }
            return o;
          }),
        };
      });

      return {
        ...prev,
        rooms: nextRooms,
        notifications: notifTitle
          ? pushNotification(prev, notifTitle, notifMsg, 'market')
          : prev.notifications,
      };
    });
  };

  const handleCancelOffer = (roomId: number, offerId: string) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? { ...r, marketOffers: (r.marketOffers || []).filter((o) => o.id !== offerId) }
          : r
      ),
    }));
  };

  const handleListOwnPlayer = (roomId: number, playerId: string, askingPrice: number) => {
    setGame((prev) => {
      let botOfferNotice: string | null = null;
      const activeEntry = prev.userCodes.find((u) => u.code === prev.activeCode);
      const targetClubId = activeEntry?.clubId || userClub.id;
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const seller = r.clubs.find((c) => c.id === targetClubId);
        const player = seller?.players.find((p) => p.id === playerId);
        if (!seller || !player) return r;

        const listingId = `r${roomId}-userlist-${playerId}-${Date.now()}`;
        const nextOffers = [...(r.marketOffers || [])];

        const interestedBots = r.clubs.filter(
          (c) => c.isBot && getClubAvailableBudget(c, r) >= askingPrice * 0.9
        );
        if (interestedBots.length > 0) {
          const bot = interestedBots[Math.floor(Math.random() * interestedBots.length)];
          const offerAmount =
            Math.round(askingPrice * (0.9 + Math.random() * 0.14) * 10) / 10;
          nextOffers.unshift({
            id: `off-bot-${Date.now()}`,
            listingId,
            playerId: player.id,
            playerName: player.name,
            playerOverall: player.overall,
            playerPosition: player.position,
            fromClubId: bot.id,
            fromClubName: bot.shortName,
            toClubId: seller.id,
            toClubName: seller.shortName,
            amount: offerAmount,
            status: 'PENDING',
            createdAt: 'Agora',
          });
          botOfferNotice = `${bot.shortName} enviou uma proposta de R$ ${offerAmount.toFixed(1)}M por ${player.name}!`;
        }

        return {
          ...r,
          transferMarket: [
            {
              id: listingId,
              player,
              sellerClubId: seller.id,
              sellerClubName: seller.shortName,
              askingPrice,
              isUserListed: true,
              currentBid: askingPrice,
              highestBidderClubId: null,
              highestBidderName: null,
              bidHistory: [],
            },
            ...r.transferMarket,
          ],
          marketOffers: nextOffers,
        };
      });

      return {
        ...prev,
        rooms: nextRooms,
        notifications: botOfferNotice
          ? pushNotification(prev, 'Nova Proposta Recebida!', botOfferNotice, 'market')
          : prev.notifications,
      };
    });
  };

  const handleCancelOwnListing = (roomId: number, listingId: string) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? {
              ...r,
              transferMarket: r.transferMarket.filter((l) => l.id !== listingId),
              marketOffers: (r.marketOffers || []).filter(
                (o) => !(o.listingId === listingId && o.status === 'PENDING')
              ),
            }
          : r
      ),
    }));
  };

  // --- LIBERTADORES ---
  const stepLibertadores = (state: GameState): GameState => {
    const lib: LibertadoresState = JSON.parse(JSON.stringify(state.libertadores));
    const rooms: Room[] = JSON.parse(JSON.stringify(state.rooms));

    const findClub = (id: string): Club | undefined => {
      for (const r of rooms) {
        const c = r.clubs.find((cl) => cl.id === id);
        if (c) return c;
      }
      return undefined;
    };

    const awardPrize = (clubId: string, rank: 1 | 2 | 3 | 4) => {
      const club = findClub(clubId);
      if (!club) return;
      const prizes = state.adminConfig.prizes;
      const amount =
        rank === 1
          ? prizes.firstPlace
          : rank === 2
          ? prizes.secondPlace
          : rank === 3
          ? prizes.thirdPlace
          : prizes.fourthPlace;
      club.budget = Math.round((club.budget + amount) * 10) / 10;
    };

    if (lib.status === 'GROUP_STAGE') {
      const rd = lib.currentGroupRound;
      lib.groups.forEach((grp) => {
        grp.matches
          .filter((m) => m.round === rd && !m.played)
          .forEach((m) => {
            const h = findClub(m.homeClubId);
            const a = findClub(m.awayClubId);
            if (!h || !a) return;
            const res = simulateMatchInstant(h, a);
            m.homeGoals = res.homeGoals;
            m.awayGoals = res.awayGoals;
            m.events = res.events;
            m.stats = res.stats;
            m.played = true;

            const hSt = grp.standings.find((s) => s.clubId === h.id);
            const aSt = grp.standings.find((s) => s.clubId === a.id);
            if (hSt && aSt) {
              hSt.played += 1;
              aSt.played += 1;
              hSt.goalsFor += res.homeGoals;
              hSt.goalsAgainst += res.awayGoals;
              aSt.goalsFor += res.awayGoals;
              aSt.goalsAgainst += res.homeGoals;
              if (res.homeGoals > res.awayGoals) {
                hSt.wins += 1;
                hSt.points += 3;
                aSt.losses += 1;
              } else if (res.homeGoals < res.awayGoals) {
                aSt.wins += 1;
                aSt.points += 3;
                hSt.losses += 1;
              } else {
                hSt.draws += 1;
                aSt.draws += 1;
                hSt.points += 1;
                aSt.points += 1;
              }
            }
          });

        const ranked = sortLibGroupStandings(grp.standings, grp.matches);
        ranked.forEach((st, idx) => awardPrize(st.clubId, (idx + 1) as 1 | 2 | 3 | 4));
      });

      if (lib.currentGroupRound >= 3) {
        const { directQfClubIds, playoffMatches } = buildLibertadoresPlayoffs(lib.groups);
        lib.directQfClubIds = directQfClubIds;
        lib.playoffMatches = playoffMatches;
        lib.status = 'KNOCKOUT';
      } else {
        lib.currentGroupRound += 1;
      }
      return { ...state, rooms, libertadores: lib };
    }

    if (lib.status === 'KNOCKOUT') {
      const resolveTie = (m: Match) => {
        const h = findClub(m.homeClubId)!;
        const a = findClub(m.awayClubId)!;
        const res = simulateMatchInstant(h, a);
        let hg = res.homeGoals;
        let ag = res.awayGoals;
        if (hg === ag) {
          if (Math.random() < 0.5) hg += 1;
          else ag += 1;
        }
        m.homeGoals = hg;
        m.awayGoals = ag;
        m.events = res.events;
        m.stats = res.stats;
        m.played = true;
        return hg > ag ? { winnerId: h.id, loserId: a.id } : { winnerId: a.id, loserId: h.id };
      };

      if (lib.playoffMatches.some((m) => !m.played)) {
        const winners = lib.playoffMatches.map((m) => {
          const { winnerId } = resolveTie(m);
          awardPrize(winnerId, 1);
          return winnerId;
        });
        lib.qfMatches = buildLibertadoresQuarterfinals(
          lib.groups,
          lib.directQfClubIds || [],
          winners
        );
      } else if (lib.qfMatches.some((m) => !m.played)) {
        const winners = lib.qfMatches.map((m) => {
          const { winnerId } = resolveTie(m);
          awardPrize(winnerId, 1);
          return winnerId;
        });
        lib.sfMatches = [0, 2].map((i, idx) => ({
          id: `lib-sf-${idx + 1}`,
          roomId: 0,
          round: 6,
          slotTime: '16:30',
          homeClubId: winners[i],
          awayClubId: winners[i + 1],
          homeGoals: 0,
          awayGoals: 0,
          played: false,
          events: [],
          stage: 'LIB_SF',
        }));
      } else if (lib.sfMatches.some((m) => !m.played)) {
        const winners = lib.sfMatches.map((m) => {
          const { winnerId } = resolveTie(m);
          awardPrize(winnerId, 1);
          return winnerId;
        });
        lib.finalMatch = {
          id: 'lib-final',
          roomId: 0,
          round: 7,
          slotTime: '18:00',
          homeClubId: winners[0],
          awayClubId: winners[1],
          homeGoals: 0,
          awayGoals: 0,
          played: false,
          events: [],
          stage: 'LIB_FINAL',
        };
      } else if (lib.finalMatch && !lib.finalMatch.played) {
        const { winnerId, loserId } = resolveTie(lib.finalMatch);
        awardPrize(winnerId, 1);
        awardPrize(loserId, 2);
        const champ = findClub(winnerId);
        lib.championClubId = winnerId;
        lib.championName = champ ? `${champ.name} (Sala ${champ.roomId})` : 'Campeão';
        lib.status = 'FINISHED';
      }
    }

    return { ...state, rooms, libertadores: lib };
  };

  // --- ADMIN ---
  const handleToggleTestMode = (next: boolean) => {
    setGame((prev) => ({ ...prev, testMode: next }));
  };

  const handleUpdateAdminConfig = (config: AdminConfig) => {
    setGame((prev) => ({ ...prev, adminConfig: config }));
  };

  const handleUpdateRoomTimes = (roomId: number, startTime: string, auctionStartTime: string) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, startTime, auctionStartTime } : r
      ),
    }));
  };

  const handleAddUserCode = (code: string, playerName: string, roomId: number) => {
    setGame((prev) => {
      if (prev.userCodes.some((u) => u.code === code)) return prev;
      const targetRoom = prev.rooms.find((r) => r.id === roomId);
      if (!targetRoom) return prev;
      const slotClubId = allocateClubSlotInRoom(targetRoom, prev.userCodes);
      if (!slotClubId) {
        return {
          ...prev,
          notifications: pushNotification(
            prev,
            `Sala ${roomId} Lotada`,
            `Todos os 12 clubes da Sala ${roomId} já possuem códigos atribuídos.`,
            'info'
          ),
        };
      }
      return {
        ...prev,
        userCodes: [
          ...prev.userCodes,
          {
            code,
            playerName,
            roomId,
            clubId: slotClubId,
            teamCreated: false,
            blocked: false,
            claimedByDeviceId: null,
          },
        ],
        rooms: prev.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                clubs: r.clubs.map((c) =>
                  c.id === slotClubId ? { ...c, isBot: false, ownerCode: code } : c
                ),
              }
            : r
        ),
      };
    });
  };

  const handleGenerateBatchCodes = (count: number, roomId: number) => {
    setGame((prev) => {
      const targetRoom = prev.rooms.find((r) => r.id === roomId);
      if (!targetRoom) return prev;
      const existing = prev.userCodes.map((u) => u.code);
      const added: typeof prev.userCodes = [];
      let workingCodes = [...prev.userCodes];
      const claimedClubIds = new Set<string>();

      for (let i = 0; i < count; i++) {
        const slotClubId = allocateClubSlotInRoom(targetRoom, workingCodes);
        if (!slotClubId) break;
        const nextCode = generateRandomAccessCode([...existing, ...added.map((a) => a.code)]);
        const entry = {
          code: nextCode,
          playerName: `Técnico ${nextCode}`,
          roomId,
          clubId: slotClubId,
          teamCreated: false,
          blocked: false,
          claimedByDeviceId: null,
        };
        added.push(entry);
        workingCodes = [entry, ...workingCodes];
        claimedClubIds.add(slotClubId);
      }

      if (added.length === 0) {
        return {
          ...prev,
          notifications: pushNotification(
            prev,
            `Sala ${roomId} Lotada`,
            `Todos os 12 clubes da Sala ${roomId} já possuem códigos atribuídos.`,
            'info'
          ),
        };
      }

      const codeByClub = new Map(added.map((a) => [a.clubId, a.code]));
      return {
        ...prev,
        userCodes: [...added, ...prev.userCodes],
        rooms: prev.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                clubs: r.clubs.map((c) =>
                  claimedClubIds.has(c.id)
                    ? { ...c, isBot: false, ownerCode: codeByClub.get(c.id) }
                    : c
                ),
              }
            : r
        ),
      };
    });
  };

  const handleAssignCodeRoom = (code: string, roomId: number) => {
    setGame((prev) => {
      const entry = prev.userCodes.find((u) => u.code === code);
      const targetRoom = prev.rooms.find((r) => r.id === roomId);
      if (!entry || !targetRoom || entry.roomId === roomId) return prev;
      const nextClubId = allocateClubSlotInRoom(targetRoom, prev.userCodes, code);
      if (!nextClubId) {
        return {
          ...prev,
          notifications: pushNotification(
            prev,
            `Sala ${roomId} Lotada`,
            `Não há vagas livres na Sala ${roomId} (máximo 12 códigos por sala).`,
            'info'
          ),
        };
      }

      const nextUserCodes = prev.userCodes.map((u) =>
        u.code === code ? { ...u, roomId, clubId: nextClubId } : u
      );

      return {
        ...prev,
        userCodes: nextUserCodes,
        rooms: prev.rooms.map((r) => {
          if (r.id === entry.roomId) {
            const stillClaimed = nextUserCodes.some(
              (u) => u.roomId === r.id && u.clubId === entry.clubId
            );
            return {
              ...r,
              clubs: r.clubs.map((c) =>
                c.id === entry.clubId && !stillClaimed
                  ? { ...c, isBot: true, ownerCode: undefined }
                  : c
              ),
            };
          }
          if (r.id === roomId) {
            return {
              ...r,
              clubs: r.clubs.map((c) =>
                c.id === nextClubId ? { ...c, isBot: false, ownerCode: code } : c
              ),
            };
          }
          return r;
        }),
      };
    });
  };

  const handleToggleBlockCode = (code: string) => {
    setGame((prev) => ({
      ...prev,
      userCodes: prev.userCodes.map((u) =>
        u.code === code ? { ...u, blocked: !u.blocked } : u
      ),
    }));
  };

  const handleRegenerateCode = (oldCode: string) => {
    setGame((prev) => {
      const existing = prev.userCodes.map((u) => u.code);
      const freshCode = generateRandomAccessCode(existing);
      const entry = prev.userCodes.find((u) => u.code === oldCode);
      return {
        ...prev,
        activeCode: prev.activeCode === oldCode ? freshCode : prev.activeCode,
        userCodes: prev.userCodes.map((u) =>
          u.code === oldCode
            ? { ...u, code: freshCode, blocked: false, claimedByDeviceId: null, teamCreated: false }
            : u
        ),
        rooms: entry
          ? prev.rooms.map((r) =>
              r.id === entry.roomId
                ? {
                    ...r,
                    clubs: r.clubs.map((c) =>
                      c.id === entry.clubId ? { ...c, ownerCode: freshCode } : c
                    ),
                  }
                : r
            )
          : prev.rooms,
      };
    });
  };

  const handleResetSeason = () => {
    const fresh = createInitialGameState();
    setGame({
      ...fresh,
      testMode: isTestMode,
      activeCode: game.activeCode,
      isAdminMode: game.isAdminMode,
      notifications: DEFAULT_NOTIFICATIONS,
    });
    setLiveMatch(null);
    setShowAdminModal(false);
    setActiveTab('builder');
  };

  const handleInAppCreateFriendRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setInAppRoomMsg('');
    setInAppRoomBusy(true);
    try {
      const res = await createFriendRoom({
        name: inAppFriendName.trim(),
        creatorName: authUser?.name || userClub.shortName,
        maxClubs: inAppMaxClubs,
        teamMode: inAppTeamMode,
        auctionCardsPerPlayer: inAppCardsPerPlayer,
        draftPickSeconds: 25,
      });
      setInAppFriendName('');
      await refreshPublicConfig();
      enterCustomOrLocalRoom(res.room);
    } catch (err) {
      setInAppRoomMsg(err instanceof Error ? err.message : 'Erro ao criar sala.');
    } finally {
      setInAppRoomBusy(false);
    }
  };

  const handleInAppJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setInAppRoomMsg('');
    setInAppRoomBusy(true);
    try {
      const res = await joinPublicRoom({ code: inAppJoinCode.trim().toUpperCase() });
      setInAppJoinCode('');
      await refreshPublicConfig();
      enterCustomOrLocalRoom(res.room);
    } catch (err) {
      setInAppRoomMsg(err instanceof Error ? err.message : 'Código de sala não encontrado.');
    } finally {
      setInAppRoomBusy(false);
    }
  };

  const renderAdminModal = () =>
    showAdminModal && serverAdminAuth ? (
      <AdminModal
        adminConfig={game.adminConfig}
        rooms={game.rooms}
        activeRoomId={activeRoom.id}
        userCodes={game.userCodes}
        testMode={isTestMode}
        isAdminAuthenticated={serverAdminAuth}
        libertadoresStatus={game.libertadores.status}
        onAdminLogout={async () => {
          await logoutAccount();
          setServerAdminAuth(false);
          setShowAdminModal(false);
          if (isAdminLocation()) {
            window.history.replaceState(null, '', '/');
            setIsAdminRoute(false);
          }
        }}
        onToggleTestMode={handleToggleTestMode}
        onUpdateAdminConfig={handleUpdateAdminConfig}
        onServerConfigSynced={syncServerConfigIntoGame}
        onUpdateRoomTimes={handleUpdateRoomTimes}
        onAddUserCode={handleAddUserCode}
        onGenerateBatchCodes={handleGenerateBatchCodes}
        onAssignCodeRoom={handleAssignCodeRoom}
        onToggleBlockCode={handleToggleBlockCode}
        onRegenerateCode={handleRegenerateCode}
        onSimulateNextSlot={handleSimulateNextSlot}
        onSimulateFullRound={handleSimulateFullRound}
        onSimulateAllPhase1={handleSimulateAllPhase1}
        onSimulateLibRound={() => setGame((prev) => stepLibertadores(prev))}
        onSimulateLibStageAll={() =>
          setGame((prev) => {
            let curr = prev;
            let guard = 0;
            while (curr.libertadores.status !== 'FINISHED' && guard < 20) {
              curr = stepLibertadores(curr);
              guard++;
            }
            return curr;
          })
        }
        onResetSeason={handleResetSeason}
        onClose={() => setShowAdminModal(false)}
      />
    ) : null;

  // Protected #admin route (invisible to normal players)
  if (isAdminRoute && !serverAdminAuth) {
    return (
      <AdminAuthScreen
        adminConfigured={publicConfig?.adminConfigured ?? false}
        onAuthenticated={() => {
          setServerAdminAuth(true);
          setShowAdminModal(true);
        }}
        onBackToSite={() => {
          window.history.replaceState(null, '', '/');
          setIsAdminRoute(false);
        }}
      />
    );
  }

  if (isAdminRoute && serverAdminAuth) {
    return (
      <div className="min-h-screen bg-[#F4F7F5]">
        <AdminModal
          adminConfig={game.adminConfig}
          rooms={game.rooms}
          activeRoomId={activeRoom.id}
          userCodes={game.userCodes}
          testMode={isTestMode}
          isAdminAuthenticated={true}
          libertadoresStatus={game.libertadores.status}
          onAdminLogout={async () => {
            await logoutAccount();
            setServerAdminAuth(false);
            window.history.replaceState(null, '', '/');
            setIsAdminRoute(false);
          }}
          onToggleTestMode={handleToggleTestMode}
          onUpdateAdminConfig={handleUpdateAdminConfig}
          onServerConfigSynced={syncServerConfigIntoGame}
          onUpdateRoomTimes={handleUpdateRoomTimes}
          onAddUserCode={handleAddUserCode}
          onGenerateBatchCodes={handleGenerateBatchCodes}
          onAssignCodeRoom={handleAssignCodeRoom}
          onToggleBlockCode={handleToggleBlockCode}
          onRegenerateCode={handleRegenerateCode}
          onSimulateNextSlot={handleSimulateNextSlot}
          onSimulateFullRound={handleSimulateFullRound}
          onSimulateAllPhase1={handleSimulateAllPhase1}
          onSimulateLibRound={() => setGame((prev) => stepLibertadores(prev))}
          onSimulateLibStageAll={() =>
            setGame((prev) => {
              let curr = prev;
              let guard = 0;
              while (curr.libertadores.status !== 'FINISHED' && guard < 20) {
                curr = stepLibertadores(curr);
                guard++;
              }
              return curr;
            })
          }
          onResetSeason={handleResetSeason}
          onClose={() => {
            window.history.replaceState(null, '', '/');
            setIsAdminRoute(false);
          }}
        />
      </div>
    );
  }

  if (!game.activeCode) {
    return (
      <>
        <LoginScreen
          testMode={isTestMode}
          whatsappLink={whatsappLink}
          prizeAmountReais={prizeAmountReais}
          publicRooms={publicRooms}
          currentUser={authUser}
          errorMsg={loginError}
          onAuthenticated={handleAuthenticatedPlayer}
          onStartTrainingMode={handleStartTrainingMode}
          onStartTestMode={handleStartTestMode}
          onEnterOfficialRoomCode={handleEnterOfficialRoomCode}
          onJoinPublicRoom={(room) => enterCustomOrLocalRoom(room)}
          onRoomCreated={() => {
            refreshPublicConfig();
          }}
          onLogout={handleLogoutPlayerAccount}
          onOpenLegal={(doc) => setLegalDoc(doc)}
        />
        <LegalModals doc={legalDoc} onClose={() => setLegalDoc(null)} />
        {showCookieBanner && (
          <CookieBanner
            onResolved={() => setShowCookieBanner(false)}
            onOpenCookiePolicy={() => setLegalDoc('cookies')}
          />
        )}
      </>
    );
  }

  const isOnboardingBuilder = activeTab === 'builder' && !activeUserEntry?.teamCreated;

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col pb-20 md:pb-6">
      {/* Compact Sticky Header (Hidden during initial step-2 Team Setup) */}
      {!isOnboardingBuilder && (
        <header className="sticky top-0 [@media(max-height:480px)]:static z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 h-12 md:h-14 px-4 sm:px-6 flex items-center">
          <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <CrestSvg crest={userClub.crest} tag={userClub.tag} size={28} />
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-emerald-700 font-display">
                CopaManager
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
              {[
                { id: 'home' as const, label: 'Home' },
                { id: 'tactics' as const, label: 'Meu Time' },
                { id: 'market' as const, label: 'Mercado' },
                { id: 'league' as const, label: 'Tabela' },
                { id: 'auction' as const, label: 'Leilão de Cards' },
                { id: 'libertadores' as const, label: 'Libertadores' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                    activeTab === item.id || (item.id === 'league' && activeTab === 'matches')
                      ? 'text-emerald-700 border-b-2 border-emerald-600'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  refreshPublicConfig();
                  setShowRoomsModal(true);
                }}
                className="hidden sm:flex min-h-[34px] px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 items-center gap-1.5 whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>Salas</span>
              </button>

              <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono font-extrabold text-emerald-800 tabular-nums whitespace-nowrap">
                R$ {userClub.budget.toFixed(1)}M
              </div>

              {serverAdminAuth && (
                <button
                  type="button"
                  onClick={() => setShowAdminModal(true)}
                  className="hidden sm:flex min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold items-center gap-1.5 whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView
            room={activeRoom}
            userClub={userClub}
            notifications={game.notifications || DEFAULT_NOTIFICATIONS}
            onNavigate={(tab) => setActiveTab(tab)}
            onLaunchLiveMatch={handleLaunchLiveMatch}
            onEditClub={() => setActiveTab('builder')}
            onSelectSponsor={handleSelectSponsor}
            onSendChat={handleSendChat}
          />
        )}

        {activeTab === 'builder' && (
          <TeamBuilder
            club={userClub}
            roomName={activeRoom.name}
            isFirstSetup={!activeUserEntry?.teamCreated}
            onSaveTeam={handleSaveTeam}
          />
        )}

        {(activeTab === 'league' || activeTab === 'matches') && (
          <LeagueView
            rooms={game.rooms}
            activeRoomId={activeRoom.id}
            userClubId={userClub.id}
            initialMobileTab={activeTab === 'matches' ? 'matches' : 'standings'}
            testMode={isTestMode}
            onSelectRoomView={() => {}}
            onLaunchLiveMatch={handleLaunchLiveMatch}
            onGoToLibertadores={() => setActiveTab('libertadores')}
            onPreviewLibertadores={handleSimulateAllPhase1}
          />
        )}

        {activeTab === 'tactics' && (
          <TacticsView
            club={userClub}
            onChangeFormation={handleChangeFormation}
            onChangeStyle={handleChangeStyle}
            onChangeInstructions={handleChangeInstructions}
            onSwapPlayers={handleSwapPlayers}
            onAutoPick={handleAutoPick}
            onTrainPlayer={handleTrainPlayer}
            onHireScout={handleHireScout}
          />
        )}

        {activeTab === 'auction' && (
          <DraftPacksView
            room={activeRoom}
            userClub={userClub}
            onPlaceBid={handlePlaceAuctionBid}
            onTickAuctionTimer={handleTickAuctionTimer}
            onSkipAuctionCard={handleSkipAuctionCard}
            onFinishAuction={handleFinishAuction}
            onGoToSquad={() => setActiveTab('tactics')}
            onGoToMarket={() => setActiveTab('market')}
            onGoToLeague={() => setActiveTab('league')}
          />
        )}

        {activeTab === 'market' && (
          <MarketView
            room={activeRoom}
            userClub={userClub}
            onBidSystemPlayer={handleBidSystemPlayer}
            onSendClubOffer={handleSendClubOffer}
            onRespondOffer={handleRespondOffer}
            onCancelOffer={handleCancelOffer}
            onResolveMarketWindow={handleResolveMarketWindow}
            onTickMarketTimer={handleTickMarketTimer}
            onListOwnPlayer={handleListOwnPlayer}
            onCancelOwnListing={handleCancelOwnListing}
            onToggleMarketOverride={handleToggleMarketOverride}
          />
        )}

        {activeTab === 'libertadores' && (
          <LibertadoresView
            libertadores={game.libertadores}
            rooms={game.rooms}
            userClubId={userClub.id}
            adminConfig={game.adminConfig}
            testMode={isTestMode}
            onLaunchLiveMatch={handleLaunchLiveMatch}
            onPreviewLibertadores={handleSimulateAllPhase1}
            onPreviewLibKnockout={() =>
              setGame((prev) => {
                let curr = prev;
                let guard = 0;
                while (curr.libertadores.status === 'GROUP_STAGE' && guard < 10) {
                  curr = stepLibertadores(curr);
                  guard++;
                }
                return curr;
              })
            }
            onAdvanceLibKnockout={() =>
              setGame((prev) => stepLibertadores(prev))
            }
          />
        )}

        {activeTab === 'live' && liveMatch && (
          <LiveMatchView
            match={liveMatch}
            homeClub={findClubAcrossRooms(liveMatch.homeClubId) || activeRoom.clubs[0]}
            awayClub={findClubAcrossRooms(liveMatch.awayClubId) || activeRoom.clubs[1]}
            userClubId={userClub.id}
            matchDurationMinutes={game.adminConfig.matchDurationMinutes}
            onFinishMatch={handleFinishLiveMatch}
            onCancelBack={() => {
              const wasLib =
                Boolean(liveMatch.stage && liveMatch.stage !== 'LEAGUE') ||
                liveMatch.id.startsWith('lib-');
              setLiveMatch(null);
              setActiveTab(wasLib ? 'libertadores' : 'home');
            }}
          />
        )}
      </main>

      {/* Mobile-First Fixed Bottom Navigation Bar (5 large-icon tabs, hidden during initial setup) */}
      {!isOnboardingBuilder && (
        <nav
          aria-label="Navegação principal"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-[60px] [@media(max-height:480px)]:h-12 grid grid-cols-5 items-center"
        >
          {[
            { id: 'home' as const, label: 'Início', icon: Home },
            { id: 'tactics' as const, label: 'Meu Time', icon: Users },
            { id: 'matches' as const, label: 'Jogos', icon: CalendarDays },
            { id: 'league' as const, label: 'Tabela', icon: Table2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab(tab.id);
                }}
                className={`h-full flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <Icon className={`w-6 h-6 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[11px] font-bold tracking-tight leading-none">{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowMoreSheet(!showMoreSheet)}
            className={`h-full flex flex-col items-center justify-center gap-0.5 ${
              showMoreSheet ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <Menu className="w-6 h-6" />
            <span className="text-[11px] font-bold tracking-tight leading-none">Mais</span>
          </button>
        </nav>
      )}

      {/* "Mais" Bottom Sheet Drawer */}
      {showMoreSheet && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end justify-center md:items-center p-0 md:p-4">
          <div className="bg-white w-full md:max-w-sm rounded-t-3xl md:rounded-3xl p-6 shadow-xl space-y-4 animate-screen-in">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto md:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Mais Opções</h3>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                aria-label="Fechar menu"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  refreshPublicConfig();
                  setShowRoomsModal(true);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-3 text-sm font-bold text-emerald-900"
              >
                <Users className="w-5 h-5 text-emerald-600" />
                <span>Salas e Criar Liga com Amigos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab('market');
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <ArrowLeftRight className="w-5 h-5 text-emerald-600" />
                <span>Mercado de Lances</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab('auction');
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <Gavel className="w-5 h-5 text-emerald-600" />
                <span>Leilão de Cards</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab('libertadores');
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <Trophy className="w-5 h-5 text-amber-500" />
                <span>Libertadores</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab('builder');
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <Palette className="w-5 h-5 text-emerald-600" />
                <span>Editar Escudo e Uniformes</span>
              </button>
              {serverAdminAuth && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    setShowAdminModal(true);
                  }}
                  className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-3 text-sm font-bold text-emerald-900"
                >
                  <Shield className="w-5 h-5 text-emerald-600" />
                  <span>Painel Admin</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExitToLobby}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 flex items-center gap-3 text-sm font-bold text-red-700"
              >
                <LogOut className="w-5 h-5" />
                <span>Voltar à Tela Inicial</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Friends & Official Rooms Modal */}
      {showRoomsModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 shadow-xl space-y-5 animate-screen-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Salas Oficiais e Amigos
                </h3>
                <p className="text-xs text-slate-500">
                  Sala atual: <strong className="text-emerald-700">{activeRoom.name}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomsModal(false)}
                aria-label="Fechar salas"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleInAppCreateFriendRoom}
              className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3"
            >
              <div className="text-sm font-extrabold text-emerald-950">
                Criar Sala para Jogar com Amigos
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInAppTeamMode('11v11')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${
                    inAppTeamMode === '11v11'
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-white border-emerald-200 text-slate-700'
                  }`}
                >
                  Campo 11 (5 res.)
                </button>
                <button
                  type="button"
                  onClick={() => setInAppTeamMode('5v5')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${
                    inAppTeamMode === '5v5'
                      ? 'bg-blue-600 border-blue-700 text-white'
                      : 'bg-white border-emerald-200 text-slate-700'
                  }`}
                >
                  Quadra 5 (2 res.)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={inAppMaxClubs}
                  onChange={(e) => setInAppMaxClubs(Number(e.target.value))}
                  className="min-h-[38px] bg-white border border-emerald-300 rounded-xl px-2.5 py-1 text-xs font-bold"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} clubes
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={3}
                  max={25}
                  value={inAppCardsPerPlayer}
                  onChange={(e) =>
                    setInAppCardsPerPlayer(Math.max(3, Math.min(25, Number(e.target.value) || 3)))
                  }
                  placeholder="Cards/jog"
                  className="min-h-[38px] bg-white border border-emerald-300 rounded-xl px-2.5 py-1 text-xs font-mono font-bold"
                />
              </div>
              <div className="text-[11px] font-mono font-bold text-emerald-800">
                Total no leilão: {inAppMaxClubs} × {inAppCardsPerPlayer} ={' '}
                {inAppMaxClubs * inAppCardsPerPlayer} cartinhas
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={inAppFriendName}
                  onChange={(e) => setInAppFriendName(e.target.value)}
                  placeholder="Nome da sala (ex: Resenha FC)"
                  className="flex-1 min-w-0 min-h-[42px] bg-white border border-emerald-300 rounded-xl px-3 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={inAppRoomBusy}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Criar</span>
                </button>
              </div>
            </form>

            <form onSubmit={handleInAppJoinCode} className="flex gap-2">
              <input
                type="text"
                required
                value={inAppJoinCode}
                onChange={(e) => setInAppJoinCode(e.target.value.toUpperCase())}
                placeholder="Código da sala (AMG-XXXX ou OF-XXXX)"
                className="flex-1 min-w-0 min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-mono font-bold uppercase"
              />
              <button
                type="submit"
                disabled={inAppRoomBusy}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold shrink-0"
              >
                Entrar
              </button>
            </form>

            {inAppRoomMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {inAppRoomMsg}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600">
                Salas Disponíveis ({publicRooms.length})
              </div>
              {publicRooms.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhuma sala personalizada criada ainda. Crie uma acima!
                </p>
              ) : (
                publicRooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-700">
                        {rm.kind === 'official' ? 'Oficial Admin' : 'Amigos'} ·{' '}
                        <span className="font-mono">{rm.roomCode}</span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 truncate">
                        {rm.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {rm.teamMode === '5v5' ? 'Quadra 5v5' : 'Campo 11v11'} · {rm.humanCount}/
                        {rm.maxClubs} vagas · {(rm.auctionCardsPerPlayer || 11) * rm.maxClubs} cards
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            navigator.clipboard.writeText(rm.roomCode);
                          } catch {
                            // ignore
                          }
                          setCopiedRoomId(rm.id);
                          window.setTimeout(() => setCopiedRoomId(null), 1500);
                        }}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1"
                      >
                        {copiedRoomId === rm.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => enterCustomOrLocalRoom(rm)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1"
                      >
                        <span>Jogar</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <LegalModals doc={legalDoc} onClose={() => setLegalDoc(null)} />
      {renderAdminModal()}
    </div>
  );
}
