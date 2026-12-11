import {
  AuctionLot,
  AuctionState,
  Club,
  Player,
  Position,
  Room,
  TeamMode,
  TransferListing,
} from '../types/game';
import { generateYouthProspect } from '../data/realPlayers';
import { getPlayerRarity } from './rarity';
import { autoPickLineup, getTeamModeRules, normalizeFormationForMode } from './tactics';

export const CARD_AUCTION_SHOT_CLOCK = 3; // 3s sem lance fecha e troca jogador

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getInitialCardBid(player: Player): number {
  const raw = Math.round(player.marketValue * 0.4);
  return Math.max(1, Math.min(28, raw));
}

function selectBalancedAuctionPlayers(
  pool: Player[],
  totalCards: number,
  teamMode: TeamMode
): Player[] {
  const gkRatio = teamMode === '5v5' ? 0.22 : 0.14;
  const defRatio = teamMode === '5v5' ? 0.26 : 0.3;
  const midRatio = teamMode === '5v5' ? 0.26 : 0.3;

  const targetCounts: Record<Position, number> = {
    GK: Math.max(2, Math.round(totalCards * gkRatio)),
    DEF: Math.max(3, Math.round(totalCards * defRatio)),
    MID: Math.max(3, Math.round(totalCards * midRatio)),
    ATT: Math.max(3, totalCards),
  };
  targetCounts.ATT = Math.max(
    2,
    totalCards - targetCounts.GK - targetCounts.DEF - targetCounts.MID
  );

  const buckets: Record<Position, Player[]> = {
    GK: shuffleArray(pool.filter((p) => p.position === 'GK')),
    DEF: shuffleArray(pool.filter((p) => p.position === 'DEF')),
    MID: shuffleArray(pool.filter((p) => p.position === 'MID')),
    ATT: shuffleArray(pool.filter((p) => p.position === 'ATT')),
  };

  const picked: Player[] = [];
  const usedIds = new Set<string>();

  (['GK', 'DEF', 'MID', 'ATT'] as Position[]).forEach((pos) => {
    const list = buckets[pos];
    let added = 0;
    for (const p of list) {
      if (added >= targetCounts[pos] || picked.length >= totalCards) break;
      if (!usedIds.has(p.id)) {
        usedIds.add(p.id);
        picked.push(p);
        added++;
      }
    }
  });

  if (picked.length < totalCards) {
    for (const p of shuffleArray(pool)) {
      if (picked.length >= totalCards) break;
      if (!usedIds.has(p.id)) {
        usedIds.add(p.id);
        picked.push(p);
      }
    }
  }

  // Interleave positions and rarities cleanly while shuffling
  return shuffleArray(picked);
}

export function createCardAuctionState(
  clubs: Club[],
  pool: Player[],
  cardsPerPlayer: number,
  teamMode: TeamMode = '11v11'
): AuctionState {
  const numClubs = Math.max(2, clubs.length);
  const safeCardsPerPlayer = Math.max(3, Math.min(30, Math.round(cardsPerPlayer)));
  const totalCards = numClubs * safeCardsPerPlayer;

  const selected = selectBalancedAuctionPlayers(pool, totalCards, teamMode);
  const lots: AuctionLot[] = selected.map((player) => ({
    player,
    currentBid: getInitialCardBid(player),
    highestBidderClubId: null,
    highestBidderName: null,
    minIncrement: 1,
    bidsCount: 0,
    bidHistory: [],
  }));

  const modeLabel = teamMode === '5v5' ? 'Quadra 5v5 (1 GOL + 4)' : 'Campo 11v11';

  return {
    status: 'ACTIVE',
    remainingSeconds: totalCards * CARD_AUCTION_SHOT_CLOCK,
    lotRemainingSeconds: CARD_AUCTION_SHOT_CLOCK,
    currentLotIndex: 0,
    lots,
    unsoldLots: [],
    completedLots: 0,
    skippedCount: 0,
    cardsPerPlayer: safeCardsPerPlayer,
    botCounterBidsOnLot: 0,
    lastSoldBanner: null,
    log: [
      `Leilão 1 a 1 iniciado (${modeLabel}): ${numClubs} clubes × ${safeCardsPerPlayer} cartinhas = ${lots.length} jogadores.`,
      `Dê lances de +1M, +5M ou +10M. 3s sem novo lance encerra a cartinha atual!`,
    ],
  };
}

function awardPlayerToClub(club: Club, player: Player, price: number): void {
  club.budget = Math.max(0, Math.round((club.budget - price) * 10) / 10);
  club.players.push({ ...player, ownerClubId: club.id });
  const lineup = autoPickLineup(club.players, club.formation, club.teamMode);
  club.starters = lineup.starters;
  club.bench = lineup.bench;
}

function getClubNeedScoreForLot(club: Club, lot: AuctionLot): number {
  const rules = getTeamModeRules(club.teamMode);
  if (club.players.length >= rules.maxSquadSize) return -999;

  const gkCount = club.players.filter((p) => p.position === 'GK').length;
  const defCount = club.players.filter((p) => p.position === 'DEF').length;
  const midCount = club.players.filter((p) => p.position === 'MID').length;
  const attCount = club.players.filter((p) => p.position === 'ATT').length;
  const pos = lot.player.position;

  let urgency = 0;
  if (pos === 'GK' && gkCount === 0) urgency += 45;
  else if (pos === 'GK' && gkCount >= (club.teamMode === '5v5' ? 1 : 2)) urgency -= 30;

  if (club.players.length < rules.starterCount) {
    urgency += 20;
    if (pos === 'DEF' && defCount < (club.teamMode === '5v5' ? 1 : 3)) urgency += 14;
    if (pos === 'MID' && midCount < (club.teamMode === '5v5' ? 1 : 3)) urgency += 12;
    if (pos === 'ATT' && attCount < (club.teamMode === '5v5' ? 1 : 2)) urgency += 12;
  }

  const rarity = getPlayerRarity(lot.player);
  const rarityBoost =
    rarity === 'LENDARIO' ? 18 : rarity === 'OURO_ESPECIAL' ? 12 : rarity === 'OURO' ? 6 : 0;

  return lot.player.overall + urgency + rarityBoost;
}

function pickBotBidder(clubs: Club[], lot: AuctionLot): { club: Club; increment: 1 | 5 } | null {
  const candidates: { club: Club; score: number; increment: 1 | 5 }[] = [];

  for (const club of clubs) {
    if (!club.isBot) continue;
    if (club.id === lot.highestBidderClubId) continue;

    const rules = getTeamModeRules(club.teamMode);
    if (club.players.length >= rules.maxSquadSize) continue;

    // Reserve at least 1M per missing starter so bots don't bankrupt too early
    const missingStarters = Math.max(0, rules.starterCount - club.players.length - 1);
    const maxSpendable = Math.max(0, club.budget - missingStarters);
    const valuation = Math.round(
      lot.player.marketValue * (0.72 + ((club.players.length < rules.starterCount ? 0.28 : 0.08)))
    );

    const score = getClubNeedScoreForLot(club, lot);
    if (score < 60) continue;

    const inc: 1 | 5 =
      lot.player.overall >= 83 && lot.currentBid + 5 <= Math.min(maxSpendable, valuation) && Math.random() < 0.25
        ? 5
        : 1;
    const nextBid = lot.currentBid + inc;

    if (nextBid <= maxSpendable && nextBid <= Math.max(lot.currentBid + 1, valuation)) {
      candidates.push({ club, score: score + Math.random() * 14, increment: inc });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { club: candidates[0].club, increment: candidates[0].increment };
}

export function placeAuctionCardBid(
  room: Room,
  clubId: string,
  incrementM: 1 | 5 | 10
): Room {
  const auction = room.auction;
  if (!auction || auction.status !== 'ACTIVE') return room;

  const lot = auction.lots[auction.currentLotIndex];
  if (!lot) return room;

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const club = clubs.find((c) => c.id === clubId);
  if (!club) return room;

  const rules = getTeamModeRules(club.teamMode ?? room.teamMode);
  if (club.players.length >= rules.maxSquadSize) return room;

  const nextBid = Math.round((lot.currentBid + incrementM) * 10) / 10;
  if (club.budget < nextBid) return room;

  const nextLots = [...auction.lots];
  nextLots[auction.currentLotIndex] = {
    ...lot,
    currentBid: nextBid,
    highestBidderClubId: club.id,
    highestBidderName: club.shortName,
    bidsCount: lot.bidsCount + 1,
    bidHistory: [
      {
        clubId: club.id,
        clubName: club.shortName,
        amount: nextBid,
        timestamp: `${CARD_AUCTION_SHOT_CLOCK}s`,
      },
      ...(lot.bidHistory || []),
    ].slice(0, 10),
  };

  const remainingLots = Math.max(1, auction.lots.length - auction.currentLotIndex);

  return {
    ...room,
    clubs,
    auction: {
      ...auction,
      lots: nextLots,
      lotRemainingSeconds: CARD_AUCTION_SHOT_CLOCK,
      remainingSeconds: remainingLots * CARD_AUCTION_SHOT_CLOCK,
      log: [
        `LANCE (+${incrementM}M): ${club.shortName} ofereceu R$ ${nextBid}M por ${lot.player.name} (${lot.player.overall}) · 3s!`,
        ...auction.log,
      ].slice(0, 40),
    },
  };
}

function buildMarketFromUnsoldAndBots(
  roomId: number,
  clubs: Club[],
  unsoldLots: AuctionLot[]
): TransferListing[] {
  const listings: TransferListing[] = unsoldLots.map((lot, i) => {
    const openingBid = Math.max(2, Math.round(lot.player.marketValue * 0.75 * 10) / 10);
    return {
      id: `r${roomId}-mkt-${i + 1}`,
      player: lot.player,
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

  clubs
    .filter((c) => c.isBot)
    .forEach((bot) => {
      const surplus = bot.players.find((p) => !bot.starters.includes(p.id));
      if (surplus) {
        const refPrice = Math.round(surplus.marketValue * 1.05 * 10) / 10;
        listings.push({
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

  return listings;
}

export function finalizeCardAuctionToLeague(
  room: Room,
  clubsInput: Club[],
  unsoldLotsInput: AuctionLot[],
  auctionLog: string[],
  completedLots: number,
  skippedCount: number,
  lastSoldBanner: AuctionState['lastSoldBanner']
): Room {
  const clubs = clubsInput.map((c) => ({ ...c, players: [...c.players] }));
  const teamMode: TeamMode = room.teamMode ?? clubs[0]?.teamMode ?? '11v11';
  const rules = getTeamModeRules(teamMode);
  const remainingUnsold = [...unsoldLotsInput];
  let youthSeed = 1;

  // Ensure every club has at least 1 GK and `starterCount` players so matches always work smoothly
  for (const club of clubs) {
    club.teamMode = club.teamMode ?? teamMode;
    club.formation = normalizeFormationForMode(club.formation, club.teamMode);

    if (!club.players.some((p) => p.position === 'GK')) {
      const gkIdx = remainingUnsold.findIndex((l) => l.player.position === 'GK');
      if (gkIdx !== -1) {
        const pulled = remainingUnsold.splice(gkIdx, 1)[0];
        club.players.push({ ...pulled.player, ownerClubId: club.id });
      } else {
        const gk = generateYouthProspect(room.id, 'Nacional', youthSeed++);
        gk.position = 'GK';
        gk.isProspect = false;
        gk.ownerClubId = club.id;
        club.players.push(gk);
      }
    }

    let guard = 0;
    while (club.players.length < rules.starterCount && guard < 20) {
      const outfieldIdx = remainingUnsold.findIndex((l) => l.player.position !== 'GK');
      if (outfieldIdx !== -1) {
        const pulled = remainingUnsold.splice(outfieldIdx, 1)[0];
        club.players.push({ ...pulled.player, ownerClubId: club.id });
      } else if (remainingUnsold.length > 0) {
        const pulled = remainingUnsold.shift()!;
        club.players.push({ ...pulled.player, ownerClubId: club.id });
      } else {
        const prospect = generateYouthProspect(room.id, 'Nacional', youthSeed++);
        const positions: Position[] = ['DEF', 'MID', 'ATT'];
        prospect.position = positions[(youthSeed + club.players.length) % positions.length];
        prospect.isProspect = false;
        prospect.ownerClubId = club.id;
        club.players.push(prospect);
      }
      guard++;
    }

    const lineup = autoPickLineup(club.players, club.formation, club.teamMode);
    club.starters = lineup.starters;
    club.bench = lineup.bench;
  }

  const transferMarket = buildMarketFromUnsoldAndBots(room.id, clubs, remainingUnsold);

  return {
    ...room,
    status: 'LEAGUE',
    wizardStatus: 'Campeonato em andamento',
    clubs,
    transferMarket,
    auction: {
      ...room.auction,
      status: 'FINISHED',
      remainingSeconds: 0,
      lotRemainingSeconds: 0,
      unsoldLots: remainingUnsold,
      completedLots,
      skippedCount,
      lastSoldBanner,
      log: [
        `Leilão finalizado! Elencos montados (${rules.shortLabel}). Campeonato e Mercado liberados!`,
        ...auctionLog,
      ].slice(0, 40),
    },
  };
}

function settleCurrentAuctionLot(room: Room, wasSkipped: boolean): Room {
  const auction = room.auction;
  if (!auction || auction.status !== 'ACTIVE') return room;

  const lot = auction.lots[auction.currentLotIndex];
  if (!lot) {
    return finalizeCardAuctionToLeague(
      room,
      room.clubs,
      auction.unsoldLots,
      auction.log,
      auction.completedLots,
      auction.skippedCount ?? 0,
      auction.lastSoldBanner
    );
  }

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const nextUnsold = [...auction.unsoldLots];
  let nextCompleted = auction.completedLots;
  let nextSkipped = auction.skippedCount ?? 0;
  let banner: AuctionState['lastSoldBanner'];
  let logLine: string;

  if (lot.highestBidderClubId) {
    const winner = clubs.find((c) => c.id === lot.highestBidderClubId);
    if (winner) {
      awardPlayerToClub(winner, lot.player, lot.currentBid);
      nextCompleted += 1;
      banner = {
        playerName: lot.player.name,
        winnerName: winner.shortName,
        price: lot.currentBid,
        sold: true,
      };
      logLine = `VENDIDO${wasSkipped ? ' (Fechado)' : ''}: ${lot.player.name} (${lot.player.overall}) -> ${winner.shortName} por R$ ${lot.currentBid}M!`;
    } else {
      nextUnsold.push(lot);
      if (wasSkipped) nextSkipped += 1;
      banner = {
        playerName: lot.player.name,
        winnerName: null,
        price: lot.currentBid,
        sold: false,
      };
      logLine = `PULADO: ${lot.player.name} não recebeu lance e foi para a lista de espera.`;
    }
  } else {
    nextUnsold.push(lot);
    if (wasSkipped) nextSkipped += 1;
    banner = {
      playerName: lot.player.name,
      winnerName: null,
      price: lot.currentBid,
      sold: false,
    };
    logLine = wasSkipped
      ? `PULADO: ${lot.player.name} (${lot.player.overall}) pulado sem lance.`
      : `SEM LANCE (3s): ${lot.player.name} (${lot.player.overall}) passou sem comprador.`;
  }

  const nextIndex = auction.currentLotIndex + 1;
  const nextLog = [logLine, ...auction.log].slice(0, 40);

  if (nextIndex >= auction.lots.length) {
    return finalizeCardAuctionToLeague(
      room,
      clubs,
      nextUnsold,
      nextLog,
      nextCompleted,
      nextSkipped,
      banner
    );
  }

  const remainingLots = auction.lots.length - nextIndex;

  return {
    ...room,
    clubs,
    auction: {
      ...auction,
      currentLotIndex: nextIndex,
      lotRemainingSeconds: CARD_AUCTION_SHOT_CLOCK,
      remainingSeconds: remainingLots * CARD_AUCTION_SHOT_CLOCK,
      unsoldLots: nextUnsold,
      completedLots: nextCompleted,
      skippedCount: nextSkipped,
      botCounterBidsOnLot: 0,
      lastSoldBanner: banner,
      log: nextLog,
    },
  };
}

export function tickCardAuctionTimer(room: Room): Room {
  const auction = room.auction;
  if (!auction || auction.status !== 'ACTIVE') return room;

  const lot = auction.lots[auction.currentLotIndex];
  if (!lot) return settleCurrentAuctionLot(room, false);

  const botCounterBids = auction.botCounterBidsOnLot ?? 0;
  // Bots respond naturally when clock hits 2s (or 1s if nobody has bid yet), max 2 bot raises per card
  const shouldBotAttempt =
    botCounterBids < 2 &&
    ((auction.lotRemainingSeconds === 2 && Math.random() < 0.78) ||
      (auction.lotRemainingSeconds === 1 && !lot.highestBidderClubId && Math.random() < 0.75));

  if (shouldBotAttempt) {
    const botPick = pickBotBidder(room.clubs, lot);
    if (botPick) {
      const updated = placeAuctionCardBid(room, botPick.club.id, botPick.increment);
      if (updated !== room) {
        return {
          ...updated,
          auction: {
            ...updated.auction,
            botCounterBidsOnLot: botCounterBids + 1,
          },
        };
      }
    }
  }

  const nextRemaining = auction.lotRemainingSeconds - 1;
  if (nextRemaining <= 0) {
    return settleCurrentAuctionLot(room, false);
  }

  const remainingLots = Math.max(1, auction.lots.length - auction.currentLotIndex);
  return {
    ...room,
    auction: {
      ...auction,
      lotRemainingSeconds: nextRemaining,
      remainingSeconds: (remainingLots - 1) * CARD_AUCTION_SHOT_CLOCK + nextRemaining,
    },
  };
}

export function skipAuctionCard(room: Room): Room {
  const auction = room.auction;
  if (!auction || auction.status !== 'ACTIVE') return room;
  return settleCurrentAuctionLot(room, true);
}

/**
 * Conclui rapidamente as cartinhas restantes do leilão distribuindo de forma equilibrada
 * entre clubes humanos e bots para iniciar o campeonato imediatamente.
 */
export function finishRemainingCardAuction(room: Room): Room {
  const auction = room.auction;
  if (!auction || auction.status !== 'ACTIVE') return room;

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const nextUnsold = [...auction.unsoldLots];
  let nextCompleted = auction.completedLots;
  let banner = auction.lastSoldBanner;
  const log = [...auction.log];

  for (let i = auction.currentLotIndex; i < auction.lots.length; i++) {
    const lot = auction.lots[i];
    if (lot.highestBidderClubId) {
      const winner = clubs.find((c) => c.id === lot.highestBidderClubId);
      if (winner) {
        awardPlayerToClub(winner, lot.player, lot.currentBid);
        nextCompleted += 1;
        banner = {
          playerName: lot.player.name,
          winnerName: winner.shortName,
          price: lot.currentBid,
          sold: true,
        };
        continue;
      }
    }

    // Find club with smallest squad that can afford the card
    const eligible = clubs
      .filter((c) => {
        const rules = getTeamModeRules(c.teamMode ?? room.teamMode);
        return c.players.length < rules.maxSquadSize && c.budget >= lot.currentBid;
      })
      .sort((a, b) => a.players.length - b.players.length || b.budget - a.budget);

    if (eligible.length > 0) {
      const chosen = eligible[0];
      awardPlayerToClub(chosen, lot.player, lot.currentBid);
      nextCompleted += 1;
      banner = {
        playerName: lot.player.name,
        winnerName: chosen.shortName,
        price: lot.currentBid,
        sold: true,
      };
    } else {
      nextUnsold.push(lot);
    }
  }

  log.unshift(`Leilão concluído rapidamente (${nextCompleted} cartinhas contratadas).`);
  return finalizeCardAuctionToLeague(
    room,
    clubs,
    nextUnsold,
    log,
    nextCompleted,
    auction.skippedCount ?? 0,
    banner
  );
}
