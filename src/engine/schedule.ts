import {
  Club,
  LibGroup,
  LibGroupStanding,
  LibertadoresState,
  Match,
  MatchSlotTime,
  Room,
} from '../types/game';

const SLOT_TIMES: MatchSlotTime[] = ['10:00', '15:00', '19:00'];

/**
 * Generates a double round-robin (Turno e Returno) for 12 clubs -> 22 rounds, 6 matches/round.
 * Distributes the 6 matches across the 3 daily slots: 10h, 15h, 19h (2 matches per slot).
 */
export function generateRoomSchedule(roomId: number, clubs: Club[]): Match[] {
  const n = clubs.length; // 12
  const ids = clubs.map((c) => c.id);
  const matches: Match[] = [];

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
  const totalRounds = [...firstHalfRounds, ...firstHalfRounds.map((pairs) => pairs.map(([h, a]): [string, string] => [a, h]))];

  totalRounds.forEach((pairs, rIdx) => {
    const roundNumber = rIdx + 1;
    pairs.forEach(([homeClubId, awayClubId], mIdx) => {
      const slotTime = SLOT_TIMES[Math.floor(mIdx / 2) % 3];
      matches.push({
        id: `r${roomId}-m-rd${roundNumber}-${mIdx + 1}`,
        roomId,
        round: roundNumber,
        slotTime,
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

export function sortLibGroupStandings(standings: LibGroupStanding[], matches: Match[]): LibGroupStanding[] {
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

/**
 * Creates Libertadores Phase 2:
 * Top 4 from each of the 6 rooms (24 clubs total) -> 6 Groups of 4 clubs.
 * Pot distribution ensures 1st, 2nd, 3rd, 4th from different rooms mix cleanly.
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
    // Rotate pots across groups so teams from same room don't face each other in groups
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

    // 6-round double round-robin for 4 teams
    const [t0, t1, t2, t3] = groupClubs.map((c) => c.id);
    const pairings: [number, MatchSlotTime, string, string][] = [
      [1, '15:00', t0, t1],
      [1, '19:00', t2, t3],
      [2, '15:00', t0, t2],
      [2, '19:00', t1, t3],
      [3, '15:00', t0, t3],
      [3, '19:00', t1, t2],
      [4, '15:00', t1, t0],
      [4, '19:00', t3, t2],
      [5, '15:00', t2, t0],
      [5, '19:00', t3, t1],
      [6, '15:00', t3, t0],
      [6, '19:00', t2, t1],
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
    playoffMatches: [],
    qfMatches: [],
    sfMatches: [],
    finalMatch: null,
    championClubId: null,
    championName: null,
  };
}
