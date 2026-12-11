import {
  Club,
  LibGroup,
  LibGroupStanding,
  LibertadoresState,
  Match,
  Room,
} from '../types/game';

export const DEFAULT_ROUND_TIMES = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'];

export function getRoomTotalRounds(room: { clubs: Club[] }): number {
  const n = Math.max(2, room.clubs.length);
  return (n - 1) * 2;
}

/**
 * Generates a double round-robin (Turno e Returno) for N clubs -> (N-1)*2 rounds, N/2 simultaneous matches/round.
 * Each round kicks off at a single configurable Brasília time from `roundTimes`
 * (default 6 rounds/day: 09:00, 11:00, 13:00, 15:00, 17:00, 19:00).
 */
export function generateRoomSchedule(
  roomId: number,
  clubs: Club[],
  roundTimes: string[] = DEFAULT_ROUND_TIMES
): Match[] {
  const n = clubs.length;
  const ids = clubs.map((c) => c.id);
  const matches: Match[] = [];
  const validTimes = roundTimes.length > 0 ? roundTimes : DEFAULT_ROUND_TIMES;

  const firstHalfRounds: [string, string][][] = [];
  const arr = [...ids];

  for (let round = 0; round < n - 1; round++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const home = arr[i];
      const away = arr[n - 1 - i];
      if (round % 2 === 0) {
        pairs.push([home, away]);
      } else {
        pairs.push([away, home]);
      }
    }
    firstHalfRounds.push(pairs);

    // Rotate keeping arr[0] fixed
    const last = arr.pop()!;
    arr.splice(1, 0, last);
  }

  // Turno (Rounds 1..11) + Returno (Rounds 12..22)
  const totalRounds = [
    ...firstHalfRounds,
    ...firstHalfRounds.map((pairs) => pairs.map(([h, a]): [string, string] => [a, h])),
  ];

  totalRounds.forEach((pairs, rIdx) => {
    const roundNumber = rIdx + 1;
    const roundTime = validTimes[(roundNumber - 1) % validTimes.length];
    pairs.forEach(([homeClubId, awayClubId], mIdx) => {
      matches.push({
        id: `r${roomId}-m-rd${roundNumber}-${mIdx + 1}`,
        roomId,
        round: roundNumber,
        slotTime: roundTime,
        homeClubId,
        awayClubId,
        homeGoals: 0,
        awayGoals: 0,
        played: false,
        events: [],
        stage: 'LEAGUE',
      });
    });
  });

  return matches;
}

/**
 * Updates unplayed league matches to reflect newly configured roundTimes / roundsPerDay.
 */
export function applyRoundTimesToSchedule(
  matches: Match[],
  roundTimes: string[],
  roundsPerDay: number
): Match[] {
  const count = Math.max(1, Math.min(12, Math.round(roundsPerDay)));
  const activeTimes = (roundTimes.length > 0 ? roundTimes : DEFAULT_ROUND_TIMES).slice(0, count);
  while (activeTimes.length < count) {
    const hr = (9 + activeTimes.length * 2) % 24;
    activeTimes.push(`${String(hr).padStart(2, '0')}:00`);
  }
  return matches.map((m) => {
    if (m.played || (m.stage && m.stage !== 'LEAGUE')) return m;
    const slotTime = activeTimes[(m.round - 1) % activeTimes.length];
    return { ...m, slotTime };
  });
}

function getHeadToHeadPoints(aId: string, bId: string, matches: Match[]): number {
  let aPts = 0;
  let bPts = 0;
  let aDiff = 0;
  let bDiff = 0;

  for (const m of matches) {
    if (!m.played) continue;
    if (m.homeClubId === aId && m.awayClubId === bId) {
      aDiff += m.homeGoals - m.awayGoals;
      bDiff += m.awayGoals - m.homeGoals;
      if (m.homeGoals > m.awayGoals) aPts += 3;
      else if (m.homeGoals < m.awayGoals) bPts += 3;
      else {
        aPts += 1;
        bPts += 1;
      }
    } else if (m.homeClubId === bId && m.awayClubId === aId) {
      bDiff += m.homeGoals - m.awayGoals;
      aDiff += m.awayGoals - m.homeGoals;
      if (m.homeGoals > m.awayGoals) bPts += 3;
      else if (m.homeGoals < m.awayGoals) aPts += 3;
      else {
        aPts += 1;
        bPts += 1;
      }
    }
  }

  if (bPts !== aPts) return bPts - aPts;
  return bDiff - aDiff;
}

/**
 * Exact Brasileirão tiebreakers:
 * 1. Pontos (PTS)
 * 2. Vitórias (V)
 * 3. Saldo de Gols (SG)
 * 4. Gols Pró (GP)
 * 5. Confronto Direto
 * 6. Menos Cartões Vermelhos
 * 7. Menos Cartões Amarelos
 * 8. Ordem Alfabética
 */
export function sortLeagueStandings(clubs: Club[], matches: Match[]): Club[] {
  return [...clubs].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const sgA = a.goalsFor - a.goalsAgainst;
    const sgB = b.goalsFor - b.goalsAgainst;
    if (sgB !== sgA) return sgB - sgA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const h2h = getHeadToHeadPoints(a.id, b.id, matches);
    if (h2h !== 0) return h2h;
    if (a.redCardsTotal !== b.redCardsTotal) return a.redCardsTotal - b.redCardsTotal;
    if (a.yellowCardsTotal !== b.yellowCardsTotal) return a.yellowCardsTotal - b.yellowCardsTotal;
    return a.name.localeCompare(b.name);
  });
}

export function sortLibGroupStandings(
  standings: LibGroupStanding[],
  matches: Match[]
): LibGroupStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const sgA = a.goalsFor - a.goalsAgainst;
    const sgB = b.goalsFor - b.goalsAgainst;
    if (sgB !== sgA) return sgB - sgA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const h2h = getHeadToHeadPoints(a.clubId, b.clubId, matches);
    if (h2h !== 0) return h2h;
    return a.name.localeCompare(b.name);
  });
}

function compareOverallLibStanding(a: LibGroupStanding, b: LibGroupStanding): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.wins !== a.wins) return b.wins - a.wins;
  const sgA = a.goalsFor - a.goalsAgainst;
  const sgB = b.goalsFor - b.goalsAgainst;
  if (sgB !== sgA) return sgB - sgA;
  if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
  return a.name.localeCompare(b.name);
}

/**
 * Creates Libertadores Phase 2 (1-day fast edition, 7 rounds from 09:00 to 18:00 Horário de Brasília):
 * - Top 4 from each of the 6 rooms (24 clubs) -> 6 Groups of 4 clubs.
 * - Single round-robin group stage = 3 rounds (09:00, 10:30, 12:00).
 * - 1st and 2nd of each group advance (12 clubs).
 */
export function createLibertadoresFromRooms(rooms: Room[]): LibertadoresState {
  const pots: [Club[], Club[], Club[], Club[]] = [[], [], [], []];

  rooms.forEach((room) => {
    const sorted = sortLeagueStandings(room.clubs, room.matches);
    for (let i = 0; i < 4; i++) {
      if (sorted[i]) {
        pots[i].push(sorted[i]);
      }
    }
  });

  const groupNames = ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D', 'Grupo E', 'Grupo F'];
  const groups: LibGroup[] = groupNames.map((name, gIdx) => {
    const groupClubs: Club[] = [
      pots[0][gIdx],
      pots[1][(gIdx + 1) % 6],
      pots[2][(gIdx + 2) % 6],
      pots[3][(gIdx + 3) % 6],
    ].filter(Boolean);

    const standings: LibGroupStanding[] = groupClubs.map((c) => ({
      clubId: c.id,
      roomId: c.roomId,
      name: c.name,
      shortName: c.shortName,
      tag: c.tag,
      crest: c.crest,
      isBot: c.isBot,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
    }));

    // 3-round single round-robin for 4 teams (09:00, 10:30, 12:00 Horário de Brasília)
    const [t0, t1, t2, t3] = groupClubs.map((c) => c.id);
    const pairings: [number, string, string, string][] = [
      [1, '09:00', t0, t1],
      [1, '09:00', t2, t3],
      [2, '10:30', t0, t2],
      [2, '10:30', t3, t1],
      [3, '12:00', t0, t3],
      [3, '12:00', t1, t2],
    ];

    const matches: Match[] = pairings.map(([round, slotTime, homeClubId, awayClubId], idx) => ({
      id: `lib-${name.replace(/\s+/g, '')}-r${round}-${idx}`,
      roomId: 0,
      round,
      slotTime,
      homeClubId,
      awayClubId,
      homeGoals: 0,
      awayGoals: 0,
      played: false,
      events: [],
      stage: 'LIB_GROUP',
      groupName: name,
    }));

    return {
      name,
      standings,
      matches,
    };
  });

  return {
    status: 'GROUP_STAGE',
    currentGroupRound: 1,
    groups,
    directQfClubIds: [],
    playoffMatches: [],
    qfMatches: [],
    sfMatches: [],
    finalMatch: null,
    championClubId: null,
    championName: null,
  };
}

/**
 * Seeds the 12 Libertadores group qualifiers after Round 3:
 * - Top 4 best 1st-place clubs go straight to Quarterfinals (Round 5 · 15:00).
 * - Remaining 2 1st-place clubs + all 6 2nd-place clubs (8 clubs) play
 *   4 cross-group Pré-Quartas matches (Round 4 · 13:30), never facing a club from the same group.
 */
export function buildLibertadoresPlayoffs(groups: LibGroup[]): {
  directQfClubIds: string[];
  playoffMatches: Match[];
} {
  interface SeededEntry {
    standing: LibGroupStanding;
    groupIndex: number;
    place: 1 | 2;
  }

  const firsts: SeededEntry[] = [];
  const seconds: SeededEntry[] = [];

  groups.forEach((g, idx) => {
    const ranked = sortLibGroupStandings(g.standings, g.matches);
    if (ranked[0]) firsts.push({ standing: ranked[0], groupIndex: idx, place: 1 });
    if (ranked[1]) seconds.push({ standing: ranked[1], groupIndex: idx, place: 2 });
  });

  firsts.sort((a, b) => compareOverallLibStanding(a.standing, b.standing));
  seconds.sort((a, b) => compareOverallLibStanding(a.standing, b.standing));

  // Top 4 1st-place clubs advance directly to Quarterfinals
  const directQfClubIds = firsts.slice(0, 4).map((e) => e.standing.clubId);

  // Remaining 2 1st-place clubs + 6 2nd-place clubs enter Pré-Quartas (4 matches)
  const lowerFirsts = firsts.slice(4); // 2 clubs
  const poolSeconds = [...seconds]; // 6 clubs sorted best -> worst

  const playoffPairs: { home: SeededEntry; away: SeededEntry }[] = [];

  // Pair the 2 remaining 1st-place clubs vs lowest 2nd-place clubs from a DIFFERENT group
  lowerFirsts.forEach((f) => {
    let pickIdx = -1;
    for (let i = poolSeconds.length - 1; i >= 0; i--) {
      if (poolSeconds[i].groupIndex !== f.groupIndex) {
        pickIdx = i;
        break;
      }
    }
    if (pickIdx === -1) pickIdx = poolSeconds.length - 1;
    const opp = poolSeconds.splice(pickIdx, 1)[0];
    playoffPairs.push({ home: f, away: opp });
  });

  // Pair remaining 4 2nd-place clubs cross-group (all guaranteed from different groups)
  const used = new Set<number>();
  for (let i = 0; i < poolSeconds.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const a = poolSeconds[i];
    let partnerIdx = -1;
    for (let j = poolSeconds.length - 1; j > i; j--) {
      if (!used.has(j) && poolSeconds[j].groupIndex !== a.groupIndex) {
        partnerIdx = j;
        break;
      }
    }
    if (partnerIdx === -1) {
      partnerIdx = poolSeconds.findIndex((_, j) => j > i && !used.has(j));
    }
    used.add(partnerIdx);
    playoffPairs.push({ home: a, away: poolSeconds[partnerIdx] });
  }

  const playoffMatches: Match[] = playoffPairs.map((pair, idx) => ({
    id: `lib-po-${idx + 1}`,
    roomId: 0,
    round: 4,
    slotTime: '13:30',
    homeClubId: pair.home.standing.clubId,
    awayClubId: pair.away.standing.clubId,
    homeGoals: 0,
    awayGoals: 0,
    played: false,
    events: [],
    stage: 'LIB_PLAYOFF',
  }));

  return { directQfClubIds, playoffMatches };
}

/**
 * Builds Round 5 Quarterfinals (4 matches at 15:00 Horário de Brasília):
 * pairs the 4 best 1st-place clubs (seeds 1..4) against the 4 winners of Pré-Quartas,
 * preferring cross-group opponents whenever possible.
 */
export function buildLibertadoresQuarterfinals(
  groups: LibGroup[],
  directQfClubIds: string[],
  playoffWinners: string[]
): Match[] {
  const clubGroupMap = new Map<string, number>();
  groups.forEach((g, idx) => {
    g.standings.forEach((s) => clubGroupMap.set(s.clubId, idx));
  });

  const remainingWinners = [...playoffWinners];
  const qfMatches: Match[] = [];

  directQfClubIds.forEach((top1Id, idx) => {
    const g1 = clubGroupMap.get(top1Id);
    let pickIdx = remainingWinners.findIndex((wid) => clubGroupMap.get(wid) !== g1);
    if (pickIdx === -1) pickIdx = 0;
    const oppId = remainingWinners.splice(pickIdx, 1)[0];
    qfMatches.push({
      id: `lib-qf-${idx + 1}`,
      roomId: 0,
      round: 5,
      slotTime: '15:00',
      homeClubId: top1Id,
      awayClubId: oppId,
      homeGoals: 0,
      awayGoals: 0,
      played: false,
      events: [],
      stage: 'LIB_QF',
    });
  });

  return qfMatches;
}
