import React, { useEffect, useState } from 'react';
import {
  Home,
  Users,
  ArrowLeftRight,
  Table2,
  Menu,
  Shield,
  Gavel,
  Trophy,
  Palette,
  LogOut,
  X,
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
  MatchSlotTime,
  MatchStats,
  PlayingStyle,
  Room,
  SponsorDeal,
  TacticalInstructions,
} from './types/game';
import {
  allocateClubSlotInRoom,
  createInitialGameState,
  getClubAvailableBudget,
  isTransferMarketOpen,
  MARKET_WINDOW_SECONDS,
  MIN_SQUAD_SIZE,
} from './engine/gameInit';
import {
  createLibertadoresFromRooms,
  sortLibGroupStandings,
} from './engine/schedule';
import {
  advanceClubPostRound,
  applyMatchResultToStandings,
  simulateMatchInstant,
} from './engine/simulation';
import { autoPickLineup, isPlayerAvailable } from './engine/tactics';
import { MODO_TESTE } from './config/appConfig';
import { CrestSvg } from './components/CrestSvg';
import { LoginScreen } from './components/LoginScreen';
import { HomeView } from './components/HomeView';
import { TeamBuilder } from './components/TeamBuilder';
import { LeagueView } from './components/LeagueView';
import { AuctionView } from './components/AuctionView';
import { MarketView } from './components/MarketView';
import { TacticsView } from './components/TacticsView';
import { LiveMatchView } from './components/LiveMatchView';
import { LibertadoresView } from './components/LibertadoresView';
import { AdminModal } from './components/AdminModal';

type AppTab =
  | 'home'
  | 'tactics'
  | 'market'
  | 'league'
  | 'auction'
  | 'libertadores'
  | 'builder'
  | 'live';

const STORAGE_KEY = 'copamanager_state_v4';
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

const DEFAULT_NOTIFICATIONS: GameNotification[] = [
  {
    id: 'n-1',
    title: 'Leilão Inicial Aberto',
    message: 'Dê lances nos craques antes que os bots fechem os melhores negócios.',
    kind: 'auction',
    timestamp: 'Agora',
    read: false,
  },
  {
    id: 'n-2',
    title: 'Horários das Partidas',
    message: 'Os jogos acontecem em 3 faixas diárias: 10h, 15h e 19h (ou simule para testar).',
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
      if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length === 6) {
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
          const picked = autoPickLineup(winner.players, winner.formation);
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

export default function App() {
  const [game, setGame] = useState<GameState>(loadSavedState);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [liveMatch, setLiveMatch] = useState<Match | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [deviceId] = useState<string>(getOrCreateDeviceId);

  const isTestMode = game.testMode ?? MODO_TESTE;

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

  const handleStartTestMode = () => {
    const entry = game.userCodes[0];
    if (!entry) return;
    setLoginError('');
    setGame((prev) => ({
      ...prev,
      activeCode: entry.code,
      isAdminMode: false,
    }));
    setActiveTab('builder');
  };

  const handleLoginCode = (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    const entry = game.userCodes.find((u) => u.code.toUpperCase() === cleaned);
    if (!entry) {
      setLoginError('Código inválido. Verifique o código enviado pelo administrador.');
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
      isAdminMode: false,
      userCodes: prev.userCodes.map((u) =>
        u.code === entry.code
          ? { ...u, claimedByDeviceId: u.claimedByDeviceId || deviceId }
          : u
      ),
    }));
    setActiveTab(entry.teamCreated ? 'home' : 'builder');
  };

  const handleEnterAdmin = () => {
    setShowAdminModal(true);
  };

  const handleLogout = () => {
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
    setActiveTab('home');
  };

  // --- AUCTION (5s shot clock, unsold queue, min squad fill) ---
  const fillMinimumSquadsFromUnsold = (
    roomId: number,
    clubs: Club[],
    unsoldLots: Room['auction']['unsoldLots'],
    transferMarket: Room['transferMarket'],
    logs: string[]
  ) => {
    const remainingPool = [...unsoldLots];
    // Assign unsold players round-robin to clubs below MIN_SQUAD_SIZE
    let assignedAny = true;
    while (remainingPool.length > 0 && assignedAny) {
      assignedAny = false;
      const needy = clubs
        .filter((c) => c.players.length < MIN_SQUAD_SIZE)
        .sort((a, b) => a.players.length - b.players.length);
      if (needy.length === 0) break;
      for (const club of needy) {
        if (remainingPool.length === 0) break;
        const lot = remainingPool.shift()!;
        club.players.push({ ...lot.player, ownerClubId: club.id });
        if (club.isBot) {
          const picked = autoPickLineup(club.players, club.formation);
          club.starters = picked.starters;
          club.bench = picked.bench;
        }
        logs.unshift(
          `ELENCO MÍNIMO: ${lot.player.name} (${lot.player.overall}) → ${club.shortName} sem custo.`
        );
        assignedAny = true;
      }
    }

    // Fallback: if auction unsold pool ran out and any club is still below MIN_SQUAD_SIZE,
    // pull unassigned free-agent listings from transferMarket so all 12 clubs reach 18+ players.
    let stillNeedy = true;
    while (stillNeedy) {
      stillNeedy = false;
      const needy = clubs
        .filter((c) => c.players.length < MIN_SQUAD_SIZE)
        .sort((a, b) => a.players.length - b.players.length);
      if (needy.length === 0) break;
      for (const club of needy) {
        const freeIdx = transferMarket.findIndex(
          (l) => !l.sellerClubId && !l.highestBidderClubId
        );
        if (freeIdx === -1) break;
        const [listing] = transferMarket.splice(freeIdx, 1);
        club.players.push({ ...listing.player, ownerClubId: club.id });
        if (club.isBot) {
          const picked = autoPickLineup(club.players, club.formation);
          club.starters = picked.starters;
          club.bench = picked.bench;
        }
        logs.unshift(
          `ELENCO MÍNIMO (SOBRAS): ${listing.player.name} (${listing.player.overall}) → ${club.shortName} sem custo.`
        );
        stillNeedy = true;
      }
    }

    // Remaining unsold players go to Transfer Market open auction
    remainingPool.forEach((lot, idx) => {
      const openingBid = Math.max(3, Math.round(lot.player.marketValue * 0.75 * 10) / 10);
      transferMarket.push({
        id: `r${roomId}-unsold-${lot.player.id}-${idx}`,
        player: lot.player,
        sellerClubId: null,
        sellerClubName: 'Sem clube (Sistema)',
        askingPrice: openingBid,
        isUserListed: false,
        currentBid: openingBid,
        highestBidderClubId: null,
        highestBidderName: null,
        bidHistory: [],
      });
    });
  };

  const resolveSingleLotInRoom = (r: Room, simulateBotInterest = false): Room => {
    const idx = r.auction.currentLotIndex;
    const lot = r.auction.lots[idx];
    if (!lot) return r;

    const clubs = r.clubs.map((c) => ({ ...c, players: [...c.players] }));
    const logs = [...r.auction.log];
    const unsoldLots = [...(r.auction.unsoldLots || [])];
    const transferMarket = [...r.transferMarket];
    let winnerId = lot.highestBidderClubId;
    const finalPrice = lot.currentBid;

    if (!winnerId && simulateBotInterest) {
      const eligibleBots = clubs.filter(
        (c) =>
          c.isBot &&
          c.budget >= finalPrice + Math.max(0, 16 - c.players.length) * 4 &&
          finalPrice <= Math.round(lot.player.marketValue * 1.15)
      );
      if (eligibleBots.length > 0 && Math.random() < 0.65) {
        winnerId = eligibleBots[Math.floor(Math.random() * eligibleBots.length)].id;
      }
    }

    let lastSoldBanner = {
      playerName: lot.player.name,
      winnerName: null as string | null,
      price: finalPrice,
      sold: false,
    };

    if (winnerId) {
      const winner = clubs.find((c) => c.id === winnerId);
      if (winner && winner.budget >= finalPrice) {
        winner.budget = Math.round((winner.budget - finalPrice) * 10) / 10;
        winner.players.push({ ...lot.player, ownerClubId: winner.id });
        if (winner.isBot) {
          const picked = autoPickLineup(winner.players, winner.formation);
          winner.starters = picked.starters;
          winner.bench = picked.bench;
        }
        lastSoldBanner = {
          playerName: lot.player.name,
          winnerName: winner.shortName,
          price: finalPrice,
          sold: true,
        };
        logs.unshift(`VENDIDO: ${lot.player.name} → ${winner.shortName} por R$ ${finalPrice}M.`);
      } else {
        unsoldLots.push(lot);
        logs.unshift(`SEM LANCE VÁLIDO: ${lot.player.name} foi para a fila de sobras.`);
      }
    } else {
      unsoldLots.push(lot);
      logs.unshift(`SEM LANCE: ${lot.player.name} ficou sem time (fila final).`);
    }

    const nextIdx = idx + 1;
    const finished = nextIdx >= r.auction.lots.length;
    if (finished) {
      fillMinimumSquadsFromUnsold(r.id, clubs, unsoldLots, transferMarket, logs);
    }

    return {
      ...r,
      clubs,
      transferMarket,
      status: finished ? 'LEAGUE' : r.status,
      auction: {
        ...r.auction,
        currentLotIndex: nextIdx,
        lotRemainingSeconds: 5,
        completedLots: r.auction.completedLots + 1,
        unsoldLots: finished ? [] : unsoldLots,
        lastSoldBanner,
        status: finished ? 'FINISHED' : 'ACTIVE',
        log: logs.slice(0, 40),
      },
    };
  };

  const handleTickAuctionTimer = (roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => {
        if (r.id !== roomId || r.auction.status !== 'ACTIVE') return r;

        const nextTotal = Math.max(0, r.auction.remainingSeconds - 1);
        if (nextTotal <= 0) {
          let finalized = { ...r, auction: { ...r.auction, remainingSeconds: 0 } };
          while (finalized.auction.status === 'ACTIVE') {
            finalized = resolveSingleLotInRoom(finalized, true);
          }
          return finalized;
        }

        const currentLotTimer = r.auction.lotRemainingSeconds ?? 5;
        const nextLotTimer = currentLotTimer - 1;
        if (nextLotTimer <= 0) {
          const resolved = resolveSingleLotInRoom(r, false);
          return {
            ...resolved,
            auction: { ...resolved.auction, remainingSeconds: nextTotal },
          };
        }

        // Bot competition inside the 5s window
        const lots = [...r.auction.lots];
        const idx = r.auction.currentLotIndex;
        const lot = lots[idx] ? { ...lots[idx] } : null;
        const logs = [...r.auction.log];
        let updatedLotTimer = nextLotTimer;

        if (lot && nextLotTimer <= 4) {
          const nextBid = lot.highestBidderClubId
            ? lot.currentBid + lot.minIncrement
            : lot.currentBid;
          const maxBotWilling = Math.round(lot.player.marketValue * 1.18);
          const eligibleBots = r.clubs.filter(
            (c) =>
              c.isBot &&
              c.id !== lot.highestBidderClubId &&
              c.budget >= nextBid + Math.max(0, 16 - c.players.length) * 4
          );

          const bidChance = !lot.highestBidderClubId
            ? nextLotTimer <= 2
              ? 0.55
              : 0.25
            : nextLotTimer <= 2
            ? 0.28
            : 0.14;

          if (eligibleBots.length > 0 && nextBid <= maxBotWilling && Math.random() < bidChance) {
            const bot = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
            const entry: MarketBidEntry = {
              clubId: bot.id,
              clubName: bot.shortName,
              amount: nextBid,
              timestamp: 'Agora',
            };
            lot.currentBid = nextBid;
            lot.highestBidderClubId = bot.id;
            lot.highestBidderName = bot.shortName;
            lot.bidsCount += 1;
            lot.bidHistory = [entry, ...(lot.bidHistory || [])].slice(0, 10);
            lots[idx] = lot;
            logs.unshift(`${bot.shortName} deu lance de R$ ${nextBid}M em ${lot.player.name}!`);
            updatedLotTimer = 5; // Reinicia cronômetro para 5s
          }
        }

        return {
          ...r,
          auction: {
            ...r.auction,
            lots,
            remainingSeconds: nextTotal,
            lotRemainingSeconds: updatedLotTimer,
            log: logs.slice(0, 40),
          },
        };
      }),
    }));
  };

  const handlePlaceBid = (roomId: number, lotIndex: number, amount: number) => {
    setGame((prev) => {
      const activeEntry = prev.userCodes.find((u) => u.code === prev.activeCode);
      const targetClubId = activeEntry?.clubId || userClub.id;
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId || r.auction.status !== 'ACTIVE') return r;
        if (lotIndex !== r.auction.currentLotIndex) return r;
        const lots = [...r.auction.lots];
        const lot = { ...lots[lotIndex] };
        const bidder = r.clubs.find((c) => c.id === targetClubId);
        if (!bidder || bidder.budget < amount || lot.highestBidderClubId === bidder.id) return r;

        const minRequired = lot.highestBidderClubId
          ? lot.currentBid + lot.minIncrement
          : lot.currentBid;
        if (amount < minRequired) return r;

        const entry: MarketBidEntry = {
          clubId: bidder.id,
          clubName: bidder.shortName,
          amount,
          timestamp: 'Agora',
        };

        lot.currentBid = amount;
        lot.highestBidderClubId = bidder.id;
        lot.highestBidderName = bidder.shortName;
        lot.bidsCount += 1;
        lot.bidHistory = [entry, ...(lot.bidHistory || [])].slice(0, 10);

        const logs = [
          `${bidder.shortName} deu lance de R$ ${amount}M em ${lot.player.name}.`,
          ...r.auction.log,
        ];

        lots[lotIndex] = lot;
        return {
          ...r,
          auction: {
            ...r.auction,
            lots,
            lotRemainingSeconds: 5, // Reinicia cronômetro para 5s
            log: logs.slice(0, 40),
          },
        };
      });
      return { ...prev, rooms: nextRooms };
    });
  };

  const handleResolveCurrentLot = (roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? resolveSingleLotInRoom(r, false) : r)),
    }));
  };

  const handleCompleteAllAuction = (roomId: number) => {
    setGame((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        let updated = r;
        while (updated.auction.status === 'ACTIVE') {
          updated = resolveSingleLotInRoom(updated, true);
        }
        return updated;
      }),
      notifications: pushNotification(
        prev,
        'Leilão Finalizado',
        'O leilão inicial foi concluído e os elencos foram fechados!',
        'auction'
      ),
    }));
  };

  // --- LEAGUE ---
  const simulateRoomRoundOrSlot = (room: Room, fullRound: boolean): Room => {
    if (room.status === 'FINISHED') return room;
    const clone: Room = JSON.parse(JSON.stringify(room));
    if (clone.auction.status === 'ACTIVE') {
      clone.auction.status = 'FINISHED';
      clone.status = 'LEAGUE';
    }

    const slots: MatchSlotTime[] = ['10:00', '15:00', '19:00'];
    const currentRdMatches = clone.matches.filter((m) => m.round === clone.currentRound);
    const slotsToRun = fullRound ? slots : [slots[clone.currentSlotIndex] || '10:00'];

    slotsToRun.forEach((slot) => {
      currentRdMatches
        .filter((m) => m.slotTime === slot && !m.played)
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
    });

    const allPlayedInRound = clone.matches
      .filter((m) => m.round === clone.currentRound)
      .every((m) => m.played);

    if (allPlayedInRound) {
      clone.clubs.forEach((c) => advanceClubPostRound(c));
      if (isTransferMarketOpen(clone)) {
        const settled = resolveMarketWindowInRoom(clone).room;
        clone.clubs = settled.clubs;
        clone.transferMarket = settled.transferMarket;
        clone.marketRemainingSeconds = MARKET_WINDOW_SECONDS;
      }
      if (clone.currentRound >= 22) clone.status = 'FINISHED';
      else {
        clone.currentRound += 1;
        clone.currentSlotIndex = 0;
      }
    } else {
      clone.currentSlotIndex = (clone.currentSlotIndex + 1) % 3;
    }

    return clone;
  };

  const maybeUnlockLibertadores = (rooms: Room[], currentLib: LibertadoresState): LibertadoresState => {
    if (currentLib.status !== 'LOCKED') return currentLib;
    if (rooms.every((r) => r.status === 'FINISHED')) {
      return createLibertadoresFromRooms(rooms);
    }
    return currentLib;
  };

  const handleSimulateNextSlot = (roomId: number) => {
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) => (r.id === roomId ? simulateRoomRoundOrSlot(r, false) : r));
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: maybeUnlockLibertadores(nextRooms, prev.libertadores),
      };
    });
  };

  const handleSimulateFullRound = (roomId: number) => {
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) => (r.id === roomId ? simulateRoomRoundOrSlot(r, true) : r));
      const updatedRoom = nextRooms.find((r) => r.id === roomId);
      const marketOpened = updatedRoom && isTransferMarketOpen(updatedRoom);
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: maybeUnlockLibertadores(nextRooms, prev.libertadores),
        notifications: marketOpened
          ? pushNotification(
              prev,
              'Mercado Aberto',
              `Janela de transferências aberta na Rodada ${updatedRoom.currentRound} (20h às 09h)!`,
              'market'
            )
          : prev.notifications,
      };
    });
  };

  const handleSimulateAllPhase1 = () => {
    setGame((prev) => {
      const nextRooms = prev.rooms.map((r) => {
        let updated = r;
        while (updated.status !== 'FINISHED') {
          updated = simulateRoomRoundOrSlot(updated, true);
        }
        return updated;
      });
      return {
        ...prev,
        rooms: nextRooms,
        libertadores: createLibertadoresFromRooms(nextRooms),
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
                  const picked = autoPickLineup(c.players, c.formation);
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
      // Update both clubs in whichever rooms they belong (Libertadores pairs clubs across all 6 rooms)
      let nextRooms: Room[] = prev.rooms.map((r) => {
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
            clone.auction.status = 'FINISHED';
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
            if (clone.currentRound >= 22) clone.status = 'FINISHED';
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
              if (lib.currentGroupRound >= 6) {
                const rankedGroups = lib.groups.map((g) =>
                  sortLibGroupStandings(g.standings, g.matches)
                );
                const pairs: [number, number][] = [
                  [0, 1],
                  [1, 0],
                  [2, 3],
                  [3, 2],
                  [4, 5],
                  [5, 4],
                ];
                lib.playoffMatches = pairs.map(([g1, g2], i) => ({
                  id: `lib-po-${i + 1}`,
                  roomId: 0,
                  round: 1,
                  slotTime: '19:00',
                  homeClubId: rankedGroups[g1][0].clubId,
                  awayClubId: rankedGroups[g2][1].clubId,
                  homeGoals: 0,
                  awayGoals: 0,
                  played: false,
                  events: [],
                  stage: 'LIB_PLAYOFF',
                }));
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
              const losers = lib.playoffMatches.map((m) => {
                const lId = m.homeGoals > m.awayGoals ? m.awayClubId : m.homeClubId;
                const st = lib.groups.flatMap((g) => g.standings).find((s) => s.clubId === lId);
                return {
                  id: lId,
                  pts: st?.points ?? 0,
                  wins: st?.wins ?? 0,
                  sg: (st?.goalsFor ?? 0) - (st?.goalsAgainst ?? 0),
                  gf: st?.goalsFor ?? 0,
                };
              });
              losers.sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.sg - a.sg || b.gf - a.gf);
              const qfClubs = [...winners, losers[0].id, losers[1].id];
              lib.qfMatches = [0, 2, 4, 6].map((i, idx) => ({
                id: `lib-qf-${idx + 1}`,
                roomId: 0,
                round: 2,
                slotTime: '19:00',
                homeClubId: qfClubs[i],
                awayClubId: qfClubs[i + 1],
                homeGoals: 0,
                awayGoals: 0,
                played: false,
                events: [],
                stage: 'LIB_QF',
              }));
            } else if (target.stage === 'LIB_QF' && lib.qfMatches.every((m) => m.played)) {
              const winners = lib.qfMatches.map((m) =>
                m.homeGoals > m.awayGoals ? m.homeClubId : m.awayClubId
              );
              lib.sfMatches = [0, 2].map((i, idx) => ({
                id: `lib-sf-${idx + 1}`,
                roomId: 0,
                round: 3,
                slotTime: '19:00',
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
                round: 4,
                slotTime: '19:00',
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
        nextLib = maybeUnlockLibertadores(nextRooms, prev.libertadores);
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
      const picked = autoPickLineup(c.players, c.formation);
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
                  totalRounds: 2,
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
        const botAccepts =
          seller.isBot && amount >= listing.askingPrice * 0.92 && seller.players.length > 14;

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
                if (c.isBot && nextStarters.length < 11) {
                  const picked = autoPickLineup(remPlayers, c.formation);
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
                const picked = autoPickLineup(updatedPlayers, c.formation);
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

        // Trigger an incoming club offer from an interested bot so owner can Accept/Refuse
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

      if (lib.currentGroupRound >= 6) {
        const rankedGroups = lib.groups.map((g) => sortLibGroupStandings(g.standings, g.matches));
        const pairs: [number, number][] = [
          [0, 1],
          [1, 0],
          [2, 3],
          [3, 2],
          [4, 5],
          [5, 4],
        ];
        lib.playoffMatches = pairs.map(([g1, g2], i) => ({
          id: `lib-po-${i + 1}`,
          roomId: 0,
          round: 1,
          slotTime: '19:00',
          homeClubId: rankedGroups[g1][0].clubId,
          awayClubId: rankedGroups[g2][1].clubId,
          homeGoals: 0,
          awayGoals: 0,
          played: false,
          events: [],
          stage: 'LIB_PLAYOFF',
        }));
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
        const winners: string[] = [];
        const losers: { id: string; pts: number; wins: number; sg: number; gf: number }[] = [];
        lib.playoffMatches.forEach((m) => {
          const { winnerId, loserId } = resolveTie(m);
          winners.push(winnerId);
          awardPrize(winnerId, 1);
          const loserSt = lib.groups.flatMap((g) => g.standings).find((s) => s.clubId === loserId);
          losers.push({
            id: loserId,
            pts: loserSt?.points ?? 0,
            wins: loserSt?.wins ?? 0,
            sg: (loserSt?.goalsFor ?? 0) - (loserSt?.goalsAgainst ?? 0),
            gf: loserSt?.goalsFor ?? 0,
          });
        });
        losers.sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.sg - a.sg || b.gf - a.gf);
        const qfClubs = [...winners, losers[0].id, losers[1].id];
        lib.qfMatches = [0, 2, 4, 6].map((i, idx) => ({
          id: `lib-qf-${idx + 1}`,
          roomId: 0,
          round: 2,
          slotTime: '19:00',
          homeClubId: qfClubs[i],
          awayClubId: qfClubs[i + 1],
          homeGoals: 0,
          awayGoals: 0,
          played: false,
          events: [],
          stage: 'LIB_QF',
        }));
      } else if (lib.qfMatches.some((m) => !m.played)) {
        const winners = lib.qfMatches.map((m) => {
          const { winnerId } = resolveTie(m);
          awardPrize(winnerId, 1);
          return winnerId;
        });
        lib.sfMatches = [0, 2].map((i, idx) => ({
          id: `lib-sf-${idx + 1}`,
          roomId: 0,
          round: 3,
          slotTime: '19:00',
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
          round: 4,
          slotTime: '19:00',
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
    setShowAdminModal(false);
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

  const renderAdminModal = () =>
    showAdminModal ? (
      <AdminModal
        adminConfig={game.adminConfig}
        rooms={game.rooms}
        userCodes={game.userCodes}
        testMode={isTestMode}
        onToggleTestMode={handleToggleTestMode}
        onUpdateAdminConfig={handleUpdateAdminConfig}
        onUpdateRoomTimes={handleUpdateRoomTimes}
        onAddUserCode={handleAddUserCode}
        onGenerateBatchCodes={handleGenerateBatchCodes}
        onAssignCodeRoom={handleAssignCodeRoom}
        onToggleBlockCode={handleToggleBlockCode}
        onRegenerateCode={handleRegenerateCode}
        onResetSeason={handleResetSeason}
        onClose={() => setShowAdminModal(false)}
      />
    ) : null;

  if (!game.activeCode) {
    return (
      <>
        <LoginScreen
          testMode={isTestMode}
          errorMsg={loginError}
          onStartTestMode={handleStartTestMode}
          onLoginCode={handleLoginCode}
          onEnterAdmin={handleEnterAdmin}
        />
        {renderAdminModal()}
      </>
    );
  }

  const isOnboardingBuilder = activeTab === 'builder' && !activeUserEntry?.teamCreated;

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col pb-20 md:pb-6">
      {/* Compact Sticky Header (Hidden during initial step-2 Team Setup) */}
      {!isOnboardingBuilder && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 px-4 sm:px-6 flex items-center">
          <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <CrestSvg crest={userClub.crest} tag={userClub.tag} size={30} />
              <span className="text-lg font-extrabold tracking-tight text-emerald-700 font-display">
                CopaManager
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
              {[
                { id: 'home' as const, label: 'Home' },
                { id: 'tactics' as const, label: 'Meu Time' },
                { id: 'market' as const, label: 'Mercado' },
                { id: 'league' as const, label: 'Tabela' },
                { id: 'auction' as const, label: 'Leilão' },
                { id: 'libertadores' as const, label: 'Libertadores' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                    activeTab === item.id
                      ? 'text-emerald-700 border-b-2 border-emerald-600'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono font-extrabold text-emerald-800 tabular-nums whitespace-nowrap">
                R$ {userClub.budget.toFixed(1)}M
              </div>
              <button
                type="button"
                onClick={() => setShowAdminModal(true)}
                className="hidden sm:flex min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold items-center gap-1.5 whitespace-nowrap"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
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
            onSimulateNextSlot={handleSimulateNextSlot}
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

        {activeTab === 'league' && (
          <LeagueView
            rooms={game.rooms}
            activeRoomId={activeRoom.id}
            userClubId={userClub.id}
            onSelectRoomView={() => {}}
            onLaunchLiveMatch={handleLaunchLiveMatch}
            onSimulateNextSlot={handleSimulateNextSlot}
            onSimulateFullRound={handleSimulateFullRound}
            onSimulateAllPhase1={handleSimulateAllPhase1}
            onGoToLibertadores={() => setActiveTab('libertadores')}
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
          <AuctionView
            room={activeRoom}
            userClub={userClub}
            onPlaceBid={handlePlaceBid}
            onResolveCurrentLot={handleResolveCurrentLot}
            onCompleteAllAuction={handleCompleteAllAuction}
            onTickAuctionTimer={handleTickAuctionTimer}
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
            onStartLibertadoresNow={handleSimulateAllPhase1}
            onLaunchLiveMatch={handleLaunchLiveMatch}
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

      {/* Mobile-First Fixed Bottom Navigation Bar (Hidden during first-time Team Setup) */}
      {!isOnboardingBuilder && (
        <nav
          aria-label="Navegação principal"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-16 grid grid-cols-5 items-center"
        >
          {[
            { id: 'home' as const, label: 'Home', icon: Home },
            { id: 'tactics' as const, label: 'Meu Time', icon: Users },
            { id: 'market' as const, label: 'Mercado', icon: ArrowLeftRight },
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
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px] font-bold tracking-tight">{tab.label}</span>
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
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-bold tracking-tight">Mais</span>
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
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setActiveTab('auction');
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <Gavel className="w-5 h-5 text-emerald-600" />
                <span>Leilão Inicial</span>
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
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setShowAdminModal(true);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center gap-3 text-sm font-bold text-slate-900"
              >
                <Shield className="w-5 h-5 text-emerald-600" />
                <span>Painel Admin</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 flex items-center gap-3 text-sm font-bold text-red-700"
              >
                <LogOut className="w-5 h-5" />
                <span>Trocar Código de Acesso</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {renderAdminModal()}
    </div>
  );
}
