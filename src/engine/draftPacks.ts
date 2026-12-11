import {
  Club,
  DraftConfig,
  DraftState,
  Player,
  PlayerRarity,
  Position,
  RarityWeights,
  Room,
  TransferListing,
} from '../types/game';
import { generateYouthProspect } from '../data/realPlayers';
import {
  canClubAddRarity,
  DEFAULT_RARITY_WEIGHTS,
  getPlayerRarity,
  pickWeightedRarity,
} from './rarity';
import { autoPickLineup } from './tactics';

export const DEFAULT_DRAFT_CONFIG: DraftConfig = {
  pickSeconds: 25,
  picksPerClub: 4,
  packsPerClub: 5,
  packSize: 6,
  rarityWeights: { ...DEFAULT_RARITY_WEIGHTS },
};

const TARGET_SQUAD_AFTER_PACKS = 18;

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialDraftState(
  clubs: Club[],
  pool: Player[],
  config: DraftConfig = DEFAULT_DRAFT_CONFIG
): DraftState {
  const turnOrderClubIds = shuffleIds(clubs.map((c) => c.id));
  const sortedPool = [...pool].sort((a, b) => b.overall - a.overall);
  const packsOpenedByClub: Record<string, number> = {};
  clubs.forEach((c) => {
    packsOpenedByClub[c.id] = 0;
  });

  return {
    phase: 'DRAFT',
    turnOrderClubIds,
    currentRound: 1,
    currentPickInRound: 0,
    picksPerClub: config.picksPerClub,
    packsPerClub: config.packsPerClub,
    packSize: 6,
    pickSeconds: config.pickSeconds,
    pickRemainingSeconds: config.pickSeconds,
    availablePool: sortedPool,
    picksHistory: [],
    packsOpenedByClub,
    pendingPackOffer: null,
    lastOpenedPack: null,
    log: [
      `Draft iniciado! Ordem sorteada para ${clubs.length} clubes (${config.picksPerClub} rodadas alternadas + ${config.packsPerClub} pacotes de 6 cartas, escolha 1 por pacote).`,
    ],
  };
}

/**
 * Retorna o ID do clube da vez respeitando a ordem alternada (Snake):
 * Rodadas ímpares: 0 -> N-1; Rodadas pares: N-1 -> 0.
 */
export function getActiveDraftClubId(draft: DraftState): string | null {
  if (draft.phase !== 'DRAFT') return null;
  const n = draft.turnOrderClubIds.length;
  if (n === 0 || draft.currentRound > draft.picksPerClub) return null;
  const isForward = draft.currentRound % 2 === 1;
  const idx = isForward ? draft.currentPickInRound : n - 1 - draft.currentPickInRound;
  return draft.turnOrderClubIds[idx] ?? null;
}

export function getDraftSequenceForRound(draft: DraftState, round: number): string[] {
  if (round % 2 === 1) return [...draft.turnOrderClubIds];
  return [...draft.turnOrderClubIds].reverse();
}

function chooseBotDraftPlayer(club: Club, availablePool: Player[]): Player | null {
  const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  club.players.forEach((p) => (counts[p.position] += 1));

  const eligible = availablePool.filter((p) =>
    canClubAddRarity(club.players, getPlayerRarity(p))
  );
  const source = eligible.length > 0 ? eligible : availablePool;
  if (source.length === 0) return null;

  const scored = source.map((p) => {
    let score = p.overall * 10;
    if (p.position === 'GK' && counts.GK >= 1) score -= 55;
    if (p.position === 'ATT' && counts.ATT === 0) score += 12;
    if (p.position === 'MID' && counts.MID === 0) score += 10;
    if (p.position === 'DEF' && counts.DEF === 0) score += 8;
    score += Math.random() * 6;
    return { player: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].player;
}

export function pickPlayerInDraft(
  room: Room,
  clubId: string,
  playerId?: string,
  autoPicked = false
): Room {
  const draft = room.draft;
  if (!draft || draft.phase !== 'DRAFT') return room;

  const expectedClubId = getActiveDraftClubId(draft);
  if (expectedClubId !== clubId) return room;

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const club = clubs.find((c) => c.id === clubId);
  if (!club) return room;

  const pool = [...draft.availablePool];
  let chosen: Player | null = null;

  if (playerId) {
    const candidate = pool.find((p) => p.id === playerId);
    if (candidate && canClubAddRarity(club.players, getPlayerRarity(candidate))) {
      chosen = candidate;
    } else if (candidate && !autoPicked) {
      return room;
    }
  }
  if (!chosen) {
    chosen = chooseBotDraftPlayer(club, pool);
  }
  if (!chosen) return room;

  const chosenIdx = pool.findIndex((p) => p.id === chosen!.id);
  if (chosenIdx !== -1) pool.splice(chosenIdx, 1);

  const assignedPlayer: Player = { ...chosen, ownerClubId: club.id };
  club.players.push(assignedPlayer);
  const lineup = autoPickLineup(club.players, club.formation);
  club.starters = lineup.starters;
  club.bench = lineup.bench;

  const nextPickNum = draft.picksHistory.length + 1;
  const pickRecord = {
    round: draft.currentRound,
    pickNumber: nextPickNum,
    clubId: club.id,
    clubShortName: club.shortName,
    player: assignedPlayer,
    autoPicked,
  };

  let nextPickInRound = draft.currentPickInRound + 1;
  let nextRound = draft.currentRound;
  let nextPhase: DraftState['phase'] = 'DRAFT';

  if (nextPickInRound >= draft.turnOrderClubIds.length) {
    nextPickInRound = 0;
    nextRound += 1;
    if (nextRound > draft.picksPerClub) {
      nextPhase = 'PACKS';
    }
  }

  const nextLog = [
    `PICK #${nextPickNum} (R${draft.currentRound}): ${club.shortName} escolheu ${assignedPlayer.name} (${assignedPlayer.position} · ${assignedPlayer.overall})${
      autoPicked ? ' [Auto]' : ''
    }.`,
    ...(nextPhase === 'PACKS'
      ? [
          `Draft encerrado! Agora cada técnico rasga ${draft.packsPerClub} pacotes de 6 cartas e escolhe 1 por pacote.`,
        ]
      : []),
    ...draft.log,
  ].slice(0, 50);

  return {
    ...room,
    clubs,
    draft: {
      ...draft,
      phase: nextPhase,
      currentRound: nextRound,
      currentPickInRound: nextPickInRound,
      pickRemainingSeconds: draft.pickSeconds,
      availablePool: pool,
      picksHistory: [...draft.picksHistory, pickRecord],
      log: nextLog,
    },
  };
}

/**
 * Escolha SIMULTÂNEA da rodada: o técnico humano e todos os outros clubes escolhem
 * ao mesmo tempo na mesma rodada, sem fila nem espera por turnos individuais.
 */
export function pickSimultaneousDraftRound(
  room: Room,
  userClubId: string,
  playerId?: string,
  autoPicked = false
): Room {
  const draft = room.draft;
  if (!draft || draft.phase !== 'DRAFT') return room;

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const userClub = clubs.find((c) => c.id === userClubId);
  if (!userClub) return room;

  const pool = [...draft.availablePool];
  const round = draft.currentRound;
  let pickNum = draft.picksHistory.length;
  const newHistory = [...draft.picksHistory];
  const roundLogs: string[] = [];

  // 1. User club gets its chosen card (or smart auto-pick if timer expired)
  let userChosen: Player | null = null;
  if (playerId) {
    const candidate = pool.find((p) => p.id === playerId);
    if (candidate && canClubAddRarity(userClub.players, getPlayerRarity(candidate))) {
      userChosen = candidate;
    } else if (candidate && !autoPicked) {
      return room;
    }
  }
  if (!userChosen) {
    userChosen = chooseBotDraftPlayer(userClub, pool);
  }
  if (userChosen) {
    const idx = pool.findIndex((p) => p.id === userChosen!.id);
    if (idx !== -1) pool.splice(idx, 1);
    const assigned: Player = { ...userChosen, ownerClubId: userClub.id };
    userClub.players.push(assigned);
    const lineup = autoPickLineup(userClub.players, userClub.formation);
    userClub.starters = lineup.starters;
    userClub.bench = lineup.bench;
    pickNum += 1;
    newHistory.push({
      round,
      pickNumber: pickNum,
      clubId: userClub.id,
      clubShortName: userClub.shortName,
      player: assigned,
      autoPicked,
    });
    roundLogs.push(
      `R${round}: ${userClub.shortName} escolheu ${assigned.name} (${assigned.position} · ${assigned.overall})${
        autoPicked ? ' [Auto]' : ''
      }.`
    );
  }

  // 2. All other clubs pick simultaneously in shuffled priority order
  const otherClubIds = shuffleIds(
    clubs.filter((c) => c.id !== userClubId).map((c) => c.id)
  );
  for (const cid of otherClubIds) {
    const club = clubs.find((c) => c.id === cid);
    if (!club) continue;
    const chosen = chooseBotDraftPlayer(club, pool);
    if (!chosen) continue;
    const idx = pool.findIndex((p) => p.id === chosen.id);
    if (idx !== -1) pool.splice(idx, 1);
    const assigned: Player = { ...chosen, ownerClubId: club.id };
    club.players.push(assigned);
    const lineup = autoPickLineup(club.players, club.formation);
    club.starters = lineup.starters;
    club.bench = lineup.bench;
    pickNum += 1;
    newHistory.push({
      round,
      pickNumber: pickNum,
      clubId: club.id,
      clubShortName: club.shortName,
      player: assigned,
      autoPicked: true,
    });
    roundLogs.push(
      `R${round}: ${club.shortName} escolheu ${assigned.name} (${assigned.position} · ${assigned.overall}).`
    );
  }

  const nextRound = round + 1;
  const nextPhase: DraftState['phase'] = nextRound > draft.picksPerClub ? 'PACKS' : 'DRAFT';

  const nextLog = [
    ...(nextPhase === 'PACKS'
      ? [
          `Draft simultâneo concluído! Agora rasgue seus ${draft.packsPerClub} pacotes de 6 cartas (todos abrem ao mesmo tempo).`,
        ]
      : []),
    `Rodada ${round} concluída simultaneamente pelos ${clubs.length} clubes!`,
    ...roundLogs.slice(0, 4),
    ...draft.log,
  ].slice(0, 50);

  return {
    ...room,
    clubs,
    draft: {
      ...draft,
      phase: nextPhase,
      currentRound: nextRound,
      currentPickInRound: 0,
      pickRemainingSeconds: draft.pickSeconds,
      availablePool: pool,
      picksHistory: newHistory,
      log: nextLog,
    },
  };
}

/**
 * Conclui imediatamente as rodadas restantes do Draft de forma simultânea e leva direto à abertura de pacotes.
 */
export function skipDraftToPacks(room: Room, userClubId: string): Room {
  let working = room;
  let guard = 0;
  while (working.draft && working.draft.phase === 'DRAFT' && guard < 12) {
    working = pickSimultaneousDraftRound(working, userClubId, undefined, true);
    guard++;
  }
  return working;
}

const FALLBACK_RARITY_ORDER: Record<PlayerRarity, PlayerRarity[]> = {
  LENDARIO: ['LENDARIO', 'OURO_ESPECIAL', 'OURO', 'PRATA', 'BRONZE'],
  OURO_ESPECIAL: ['OURO_ESPECIAL', 'OURO', 'PRATA', 'BRONZE'],
  OURO: ['OURO', 'PRATA', 'BRONZE', 'OURO_ESPECIAL'],
  PRATA: ['PRATA', 'BRONZE', 'OURO'],
  BRONZE: ['BRONZE', 'PRATA', 'OURO'],
};

function pullSingleBalancedCard(
  pool: Player[],
  allowedRarities: PlayerRarity[],
  weights: RarityWeights,
  requiredPositions?: Position[],
  forcedRarity?: PlayerRarity
): Player | null {
  if (pool.length === 0) return null;

  const safeAllowed: PlayerRarity[] =
    allowedRarities.length > 0 ? allowedRarities : ['BRONZE', 'PRATA', 'OURO'];

  const targetRarity =
    forcedRarity && safeAllowed.includes(forcedRarity)
      ? forcedRarity
      : pickWeightedRarity(weights, safeAllowed);

  const searchOrder = FALLBACK_RARITY_ORDER[targetRarity].filter((r) => safeAllowed.includes(r));
  const finalOrder: PlayerRarity[] =
    searchOrder.length > 0 ? searchOrder : ['BRONZE', 'PRATA', 'OURO'];

  for (const r of finalOrder) {
    const matches = pool.filter(
      (p) =>
        getPlayerRarity(p) === r &&
        (!requiredPositions || requiredPositions.includes(p.position))
    );
    if (matches.length > 0) {
      const picked = matches[Math.floor(Math.random() * matches.length)];
      const idx = pool.findIndex((x) => x.id === picked.id);
      if (idx !== -1) pool.splice(idx, 1);
      return picked;
    }
  }

  if (requiredPositions) {
    const posMatches = pool.filter(
      (p) =>
        requiredPositions.includes(p.position) && safeAllowed.includes(getPlayerRarity(p))
    );
    const fallbackPos =
      posMatches.length > 0 ? posMatches : pool.filter((p) => requiredPositions.includes(p.position));
    if (fallbackPos.length > 0) {
      const picked = fallbackPos[Math.floor(Math.random() * fallbackPos.length)];
      const idx = pool.findIndex((x) => x.id === picked.id);
      if (idx !== -1) pool.splice(idx, 1);
      return picked;
    }
  }

  const safeMatches = pool.filter((p) => safeAllowed.includes(getPlayerRarity(p)));
  const finalPool = safeMatches.length > 0 ? safeMatches : pool;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  const idx = pool.findIndex((x) => x.id === picked.id);
  if (idx !== -1) pool.splice(idx, 1);
  return picked;
}

function getMissingPositionsForClub(players: Player[]): Position[] {
  const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  players.forEach((p) => (counts[p.position] += 1));
  const missing: Position[] = [];
  if (counts.GK < 1) missing.push('GK');
  if (counts.DEF < 4) missing.push('DEF');
  if (counts.MID < 4) missing.push('MID');
  if (counts.ATT < 3) missing.push('ATT');
  return missing;
}

/**
 * Prepara um pacote com exatamente 6 cartas para o técnico rasgar e escolher 1.
 * Regra anti-exagero: NUNCA vêm apenas craques — no máximo 1 carta Craque/Estrela no pacote
 * e pelo menos 4-5 cartas Comum (Bronze) / Bom (Prata) / Muito bom (Ouro).
 */
export function preparePackOfferForClub(
  room: Room,
  clubId: string,
  weights: RarityWeights = DEFAULT_RARITY_WEIGHTS
): Room {
  const draft = room.draft;
  if (!draft || draft.phase !== 'PACKS') return room;

  if (draft.pendingPackOffer && draft.pendingPackOffer.clubId === clubId && draft.pendingPackOffer.cards.length > 0) {
    return room;
  }

  const alreadyOpened = draft.packsOpenedByClub[clubId] ?? 0;
  if (alreadyOpened >= draft.packsPerClub) return room;

  const club = room.clubs.find((c) => c.id === clubId);
  if (!club) return room;

  const pool = [...draft.availablePool];
  const cards: Player[] = [];
  const needGk = club.players.filter((p) => p.position === 'GK').length === 0;
  const gkInPool = pool.some((p) => p.position === 'GK');

  // Slot positional plan across 6 cards so every pack offers tactical variety
  const slotPositions: (Position[] | undefined)[] = [
    ['BRONZE'].length ? (needGk && gkInPool ? ['GK'] : ['DEF']) : undefined,
    ['DEF', 'MID'],
    ['MID'],
    ['ATT'],
    ['DEF', 'MID', 'ATT'],
    ['MID', 'ATT', 'DEF'],
  ];

  // Guarantee strict rarity diversity across the 6 cards (never all Craques!)
  let highTierCount = 0; // LENDARIO or OURO_ESPECIAL count in this 6-card offer
  const canClubTakeStar = canClubAddRarity(club.players, 'LENDARIO');
  const canClubTakeCraque = canClubAddRarity(club.players, 'OURO_ESPECIAL');

  for (let slot = 0; slot < 6; slot++) {
    let allowedForSlot: PlayerRarity[];
    let forcedRarity: PlayerRarity | undefined;

    if (slot === 0 || slot === 1) {
      // Slots 1 & 2: guaranteed Comum (Bronze) or Bom (Prata) base
      allowedForSlot = ['BRONZE', 'PRATA'];
      forcedRarity = slot === 0 ? 'BRONZE' : Math.random() < 0.55 ? 'BRONZE' : 'PRATA';
    } else if (slot === 2 || slot === 3) {
      // Slots 3 & 4: mix of Comum, Bom & Muito bom (never Craque/Estrela)
      allowedForSlot = ['BRONZE', 'PRATA', 'OURO'];
    } else if (slot === 4) {
      // Slot 5: Bom or Muito bom (keeps pack grounded)
      allowedForSlot = ['PRATA', 'OURO', 'BRONZE'];
      forcedRarity = Math.random() < 0.55 ? 'PRATA' : 'OURO';
    } else {
      // Slot 6 (highlight slot): weighted roll, at most 1 Craque or Estrela per pack
      allowedForSlot = ['BRONZE', 'PRATA', 'OURO'];
      if (highTierCount === 0) {
        if (canClubTakeCraque) allowedForSlot.push('OURO_ESPECIAL');
        if (canClubTakeStar) allowedForSlot.push('LENDARIO');
      }
    }

    const drawn = pullSingleBalancedCard(
      pool,
      allowedForSlot,
      weights,
      slotPositions[slot],
      forcedRarity
    );
    if (!drawn) break;

    const r = getPlayerRarity(drawn);
    if (r === 'OURO_ESPECIAL' || r === 'LENDARIO') {
      highTierCount += 1;
    }
    cards.push(drawn);
  }

  // Shuffle display order of the 6 cards so the highlight card isn't always last
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }

  return {
    ...room,
    draft: {
      ...draft,
      availablePool: pool,
      pendingPackOffer: {
        clubId,
        packNumber: alreadyOpened + 1,
        cards,
      },
    },
  };
}

/**
 * Completa os elencos para 18 jogadores após todos abrirem seus pacotes Escolha (1 de 6),
 * garantindo 1+ goleiro e cobertura mínima de zaga, meio e ataque sem passar do teto de raridades.
 */
function finalizeClubSquadsAfterPacks(
  clubs: Club[],
  pool: Player[],
  roomId: number
): { clubs: Club[]; remainingPool: Player[] } {
  const workingPool = [...pool];
  let youthSeed = 1;

  for (const club of clubs) {
    // 1. Fill missing core positions first
    let guard = 0;
    while (guard < 24) {
      const missing = getMissingPositionsForClub(club.players);
      if (missing.length === 0) break;
      const allowedRarities = (['BRONZE', 'PRATA', 'OURO'] as PlayerRarity[]).filter((r) =>
        canClubAddRarity(club.players, r)
      );
      const picked = pullSingleBalancedCard(
        workingPool,
        allowedRarities.length > 0 ? allowedRarities : ['BRONZE', 'PRATA'],
        { bronze: 50, prata: 35, ouro: 15, ouroEspecial: 0, lendario: 0 },
        [missing[0]]
      );
      if (picked) {
        club.players.push({ ...picked, ownerClubId: club.id });
      } else {
        const youth = generateYouthProspect(roomId, 'Nacional', youthSeed++);
        youth.position = missing[0];
        youth.isProspect = false;
        youth.ownerClubId = club.id;
        club.players.push(youth);
      }
      guard++;
    }

    // 2. Top up squad to MIN_SQUAD_SIZE (18) with Comum/Bom/Muito bom reserves
    while (club.players.length < TARGET_SQUAD_AFTER_PACKS && guard < 40) {
      const gkCount = club.players.filter((p) => p.position === 'GK').length;
      const reqPos: Position[] = gkCount < 2 && Math.random() < 0.25 ? ['GK'] : ['DEF', 'MID', 'ATT'];
      const picked = pullSingleBalancedCard(
        workingPool,
        ['BRONZE', 'PRATA', 'OURO'],
        { bronze: 55, prata: 33, ouro: 12, ouroEspecial: 0, lendario: 0 },
        reqPos
      );
      if (picked) {
        club.players.push({ ...picked, ownerClubId: club.id });
      } else {
        const youth = generateYouthProspect(roomId, 'Nacional', youthSeed++);
        youth.isProspect = false;
        youth.ownerClubId = club.id;
        club.players.push(youth);
      }
      guard++;
    }

    const lineup = autoPickLineup(club.players, club.formation);
    club.starters = lineup.starters;
    club.bench = lineup.bench;
  }

  workingPool.sort((a, b) => b.overall - a.overall);
  return { clubs, remainingPool: workingPool };
}

/**
 * Confirma a escolha de 1 entre as 6 cartas do pacote rasgado.
 * As outras 5 cartas voltam ao pool disponível da sala.
 */
export function chooseCardFromPackOffer(
  room: Room,
  clubId: string,
  chosenPlayerId?: string,
  recordAsLastOpened = true
): Room {
  const draft = room.draft;
  if (!draft || draft.phase !== 'PACKS') return room;

  const offer = draft.pendingPackOffer;
  if (!offer || offer.clubId !== clubId || offer.cards.length === 0) {
    return room;
  }

  const clubs = room.clubs.map((c) => ({ ...c, players: [...c.players] }));
  const club = clubs.find((c) => c.id === clubId);
  if (!club) return room;

  let chosen: Player | undefined = chosenPlayerId
    ? offer.cards.find((c) => c.id === chosenPlayerId)
    : undefined;

  if (!chosen) {
    // Smart pick for bot / auto: respect rarity cap and positional needs
    const missing = getMissingPositionsForClub(club.players);
    const candidates = offer.cards.filter((c) =>
      canClubAddRarity(club.players, getPlayerRarity(c))
    );
    const valid = candidates.length > 0 ? candidates : offer.cards;
    const scored = valid.map((c) => {
      let s = c.overall * 10;
      if (missing.includes(c.position)) s += 28;
      if (c.position === 'GK' && club.players.filter((p) => p.position === 'GK').length >= 2) {
        s -= 40;
      }
      return { card: c, s };
    });
    scored.sort((a, b) => b.s - a.s);
    chosen = scored[0].card;
  } else if (!canClubAddRarity(club.players, getPlayerRarity(chosen))) {
    // Allow user to pick within cap; if cap exceeded, block picking a 2nd Estrela or 3rd Craque
    return room;
  }

  const unchosen = offer.cards.filter((c) => c.id !== chosen!.id);
  const nextPool = [...draft.availablePool, ...unchosen].sort((a, b) => b.overall - a.overall);

  const owned: Player = { ...chosen, ownerClubId: club.id };
  club.players.push(owned);
  const lineup = autoPickLineup(club.players, club.formation);
  club.starters = lineup.starters;
  club.bench = lineup.bench;

  const alreadyOpened = draft.packsOpenedByClub[clubId] ?? 0;
  const nextPacksOpened = {
    ...draft.packsOpenedByClub,
    [clubId]: alreadyOpened + 1,
  };

  const allClubsDone = clubs.every(
    (c) => (nextPacksOpened[c.id] ?? 0) >= draft.packsPerClub
  );

  let finalClubs = clubs;
  let finalPool = nextPool;
  let nextTransferMarket = [...room.transferMarket];

  if (allClubsDone) {
    const finalized = finalizeClubSquadsAfterPacks(clubs, nextPool, room.id);
    finalClubs = finalized.clubs;
    finalPool = finalized.remainingPool;
    nextTransferMarket = buildPostFormationTransferMarket(room.id, finalClubs, finalPool);
  }

  const newPackLog = `PACOTE #${alreadyOpened + 1} (${club.shortName}): escolheu ${owned.name} (${owned.position} · ${owned.overall}) entre 6 cartas.`;

  let updatedRoom: Room = {
    ...room,
    clubs: finalClubs,
    status: allClubsDone ? 'LEAGUE' : room.status,
    auction: {
      ...room.auction,
      status: allClubsDone ? 'FINISHED' : room.auction.status,
    },
    transferMarket: nextTransferMarket,
    draft: {
      ...draft,
      phase: allClubsDone ? 'FINISHED' : 'PACKS',
      availablePool: allClubsDone ? [] : finalPool,
      packsOpenedByClub: nextPacksOpened,
      pendingPackOffer: null,
      lastOpenedPack: recordAsLastOpened
        ? {
            clubId,
            packNumber: alreadyOpened + 1,
            cards: [owned],
            offeredCards: offer.cards,
            chosenPlayerId: owned.id,
          }
        : draft.lastOpenedPack,
      log: [
        newPackLog,
        ...(allClubsDone
          ? ['Todos os elencos completados com 18 atletas! Mercado e Campeonato liberados.']
          : []),
        ...draft.log,
      ].slice(0, 50),
    },
  };

  // Todos os clubes abrem o mesmo número de pacotes ao mesmo tempo (sem espera!)
  if (!club.isBot && updatedRoom.draft && updatedRoom.draft.phase === 'PACKS') {
    const targetOpened = alreadyOpened + 1;
    for (const bot of updatedRoom.clubs.filter((c) => c.isBot)) {
      let guard = 0;
      while (
        updatedRoom.draft &&
        updatedRoom.draft.phase === 'PACKS' &&
        (updatedRoom.draft.packsOpenedByClub[bot.id] ?? 0) < targetOpened &&
        guard < 10
      ) {
        updatedRoom = openSinglePackForClub(updatedRoom, bot.id, DEFAULT_RARITY_WEIGHTS, false);
        guard++;
      }
    }
  }

  return updatedRoom;
}

export function openSinglePackForClub(
  room: Room,
  clubId: string,
  weights: RarityWeights = DEFAULT_RARITY_WEIGHTS,
  recordAsLastOpened = true
): Room {
  const prepared = preparePackOfferForClub(room, clubId, weights);
  return chooseCardFromPackOffer(prepared, clubId, undefined, recordAsLastOpened);
}

export function buildPostFormationTransferMarket(
  roomId: number,
  clubs: Club[],
  leftoverPool: Player[]
): TransferListing[] {
  const listings: TransferListing[] = leftoverPool.map((p, i) => {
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

/**
 * Completa todas as escolhas de bots (ou todas as escolhas restantes) do Draft e Pacotes.
 */
export function simulateBotsAndFinalizeFormation(
  room: Room,
  weights: RarityWeights = DEFAULT_RARITY_WEIGHTS,
  skipUserToo = false,
  userClubId?: string
): Room {
  let working = room;
  let guard = 0;

  while (working.draft && working.draft.phase === 'DRAFT' && guard < 200) {
    const activeClubId = getActiveDraftClubId(working.draft);
    if (!activeClubId) break;
    const isHumanTurn =
      !skipUserToo &&
      ((userClubId && activeClubId === userClubId) ||
        !working.clubs.find((c) => c.id === activeClubId)?.isBot);
    if (isHumanTurn) break;
    working = pickPlayerInDraft(working, activeClubId, undefined, true);
    guard++;
  }

  if (working.draft && working.draft.phase === 'PACKS') {
    for (const c of working.clubs) {
      const isHumanClub = userClubId ? c.id === userClubId : !c.isBot;
      if (!skipUserToo && isHumanClub) continue;
      let pGuard = 0;
      while (
        working.draft &&
        working.draft.phase === 'PACKS' &&
        (working.draft.packsOpenedByClub[c.id] ?? 0) < working.draft.packsPerClub &&
        pGuard < 20
      ) {
        working = openSinglePackForClub(working, c.id, weights, false);
        pGuard++;
      }
    }
  }

  return working;
}
