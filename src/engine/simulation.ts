import { Club, Match, MatchEvent, MatchStats, Player } from '../types/game';
import { calculateMarketValue, generateYouthProspect } from '../data/realPlayers';
import { autoPickLineup, computeClubStrength, getTeamModeRules, isPlayerAvailable, PLAYING_STYLES } from './tactics';

function pickWeightedPlayer(players: Player[], preferPositions: string[]): Player | undefined {
  const pool = players.filter((p) => preferPositions.includes(p.position));
  const candidates = pool.length > 0 ? pool : players;
  if (candidates.length === 0) return undefined;
  const totalWeight = candidates.reduce((acc, p) => acc + Math.max(10, p.overall - 50), 0);
  let r = Math.random() * totalWeight;
  for (const c of candidates) {
    r -= Math.max(10, c.overall - 50);
    if (r <= 0) return c;
  }
  return candidates[0];
}

export function getStyleMatchupMultiplier(styleA: Club['style'], styleB: Club['style']): number {
  const cfgA = PLAYING_STYLES[styleA];
  if (cfgA.counters.includes(styleB)) return 1.07;
  const cfgB = PLAYING_STYLES[styleB];
  if (cfgB.counters.includes(styleA)) return 0.94;
  return 1.0;
}

export interface SimulatedMatchOutput {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  stats: MatchStats;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
}

function resolveAvailableStarters(club: Club): Player[] {
  const { starterCount } = getTeamModeRules(club.teamMode);
  const active = club.starters
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p))
    .filter((p) => isPlayerAvailable(p));
  if (active.length >= starterCount) return active.slice(0, starterCount);

  const used = new Set(active.map((p) => p.id));
  const fallbackIds = autoPickLineup(club.players, club.formation, club.teamMode).starters;
  for (const id of fallbackIds) {
    if (active.length >= starterCount) break;
    if (!used.has(id)) {
      const pl = club.players.find((p) => p.id === id);
      if (pl && isPlayerAvailable(pl)) {
        used.add(id);
        active.push(pl);
      }
    }
  }
  if (active.length > 0) return active;
  return club.players.slice(0, Math.min(starterCount, club.players.length));
}

/**
 * Simulates a match analytically (used for bot matches or fast-forward),
 * reflecting overall, tactics, playing style, morale, stamina, injuries, and cards.
 */
export function simulateMatchInstant(homeClub: Club, awayClub: Club): SimulatedMatchOutput {
  const homeStr = computeClubStrength(homeClub);
  const awayStr = computeClubStrength(awayClub);

  const homeStyle = PLAYING_STYLES[homeClub.style];
  const awayStyle = PLAYING_STYLES[awayClub.style];

  const homeMatchup = getStyleMatchupMultiplier(homeClub.style, awayClub.style);
  const awayMatchup = getStyleMatchupMultiplier(awayClub.style, homeClub.style);
  const homeMoraleMod = 0.96 + ((homeClub.morale ?? 78) / 100) * 0.08;
  const awayMoraleMod = 0.96 + ((awayClub.morale ?? 78) / 100) * 0.08;

  // Home advantage +3%
  const homeAtk = (homeStr.attack * 0.55 + homeStr.midfield * 0.45) * homeStyle.attackMod * homeMatchup * homeMoraleMod * 1.03;
  const homeDef = (homeStr.defense * 0.65 + homeStr.midfield * 0.35) * homeStyle.defenseMod * homeMoraleMod * 1.02;

  const awayAtk = (awayStr.attack * 0.55 + awayStr.midfield * 0.45) * awayStyle.attackMod * awayMatchup * awayMoraleMod;
  const awayDef = (awayStr.defense * 0.65 + awayStr.midfield * 0.35) * awayStyle.defenseMod * awayMoraleMod;

  const homeRatio = Math.max(0.45, Math.min(2.1, homeAtk / Math.max(40, awayDef)));
  const awayRatio = Math.max(0.45, Math.min(2.1, awayAtk / Math.max(40, homeDef)));

  const homeStarters = resolveAvailableStarters(homeClub);
  const awayStarters = resolveAvailableStarters(awayClub);

  const events: MatchEvent[] = [];
  let homeGoals = 0;
  let awayGoals = 0;
  let homeYellows = 0;
  let awayYellows = 0;
  let homeReds = 0;
  let awayReds = 0;

  // Simulate 18 five-minute segments
  for (let seg = 1; seg <= 18; seg++) {
    const minute = Math.min(90, seg * 5 - Math.floor(Math.random() * 4));
    const homeRedPenalty = Math.max(0.6, 1 - homeReds * 0.16);
    const awayRedPenalty = Math.max(0.6, 1 - awayReds * 0.16);

    const homeChanceProb = 0.088 * homeRatio * homeRedPenalty;
    const awayChanceProb = 0.078 * awayRatio * awayRedPenalty;

    if (Math.random() < homeChanceProb) {
      const scorer = pickWeightedPlayer(homeStarters, ['ATT', 'MID']);
      const assister = pickWeightedPlayer(
        homeStarters.filter((p) => p.id !== scorer?.id),
        ['MID', 'ATT', 'DEF']
      );
      if (scorer) {
        homeGoals++;
        scorer.goals++;
        if (assister) assister.assists++;
        events.push({
          minute,
          type: 'GOAL',
          clubId: homeClub.id,
          playerId: scorer.id,
          playerName: scorer.name,
          assistPlayerName: assister?.name,
          detail: `Gol de ${scorer.name}${assister ? ` (assist. ${assister.name})` : ''}`,
        });
      }
    }

    if (Math.random() < awayChanceProb) {
      const scorer = pickWeightedPlayer(awayStarters, ['ATT', 'MID']);
      const assister = pickWeightedPlayer(
        awayStarters.filter((p) => p.id !== scorer?.id),
        ['MID', 'ATT', 'DEF']
      );
      if (scorer) {
        awayGoals++;
        scorer.goals++;
        if (assister) assister.assists++;
        events.push({
          minute,
          type: 'GOAL',
          clubId: awayClub.id,
          playerId: scorer.id,
          playerName: scorer.name,
          assistPlayerName: assister?.name,
          detail: `Gol de ${scorer.name}${assister ? ` (assist. ${assister.name})` : ''}`,
        });
      }
    }

    // Cards & injuries
    if (Math.random() < 0.085 * homeStyle.cardRisk) {
      const p = pickWeightedPlayer(homeStarters, ['DEF', 'MID']);
      if (p) {
        homeYellows++;
        p.yellowCards++;
        homeClub.yellowCardsTotal++;
        if (p.yellowCards % 3 === 0) {
          p.suspendedMatches = Math.max(p.suspendedMatches, 1);
        }
        events.push({
          minute,
          type: 'YELLOW',
          clubId: homeClub.id,
          playerId: p.id,
          playerName: p.name,
          detail: `Cartão amarelo para ${p.name}`,
        });
      }
    }

    if (Math.random() < 0.085 * awayStyle.cardRisk) {
      const p = pickWeightedPlayer(awayStarters, ['DEF', 'MID']);
      if (p) {
        awayYellows++;
        p.yellowCards++;
        awayClub.yellowCardsTotal++;
        if (p.yellowCards % 3 === 0) {
          p.suspendedMatches = Math.max(p.suspendedMatches, 1);
        }
        events.push({
          minute,
          type: 'YELLOW',
          clubId: awayClub.id,
          playerId: p.id,
          playerName: p.name,
          detail: `Cartão amarelo para ${p.name}`,
        });
      }
    }

    if (Math.random() < 0.008 * homeStyle.cardRisk) {
      const p = pickWeightedPlayer(homeStarters, ['DEF', 'MID']);
      if (p) {
        homeReds++;
        p.redCardSuspended = true;
        p.suspendedMatches = Math.max(p.suspendedMatches, 1);
        homeClub.redCardsTotal++;
        events.push({
          minute,
          type: 'RED',
          clubId: homeClub.id,
          playerId: p.id,
          playerName: p.name,
          detail: `Cartão vermelho! ${p.name} expulso.`,
        });
      }
    }

    if (Math.random() < 0.008 * awayStyle.cardRisk) {
      const p = pickWeightedPlayer(awayStarters, ['DEF', 'MID']);
      if (p) {
        awayReds++;
        p.redCardSuspended = true;
        p.suspendedMatches = Math.max(p.suspendedMatches, 1);
        awayClub.redCardsTotal++;
        events.push({
          minute,
          type: 'RED',
          clubId: awayClub.id,
          playerId: p.id,
          playerName: p.name,
          detail: `Cartão vermelho! ${p.name} expulso.`,
        });
      }
    }

    // Rare injury
    if (Math.random() < 0.007) {
      const injuredClub = Math.random() < 0.5 ? homeClub : awayClub;
      const pool = injuredClub.id === homeClub.id ? homeStarters : awayStarters;
      const p = pickWeightedPlayer(pool, ['ATT', 'MID', 'DEF']);
      if (p && p.injuredMatches === 0) {
        const dur = 1 + Math.floor(Math.random() * 3);
        p.injuredMatches = dur;
        events.push({
          minute,
          type: 'INJURY',
          clubId: injuredClub.id,
          playerId: p.id,
          playerName: p.name,
          detail: `Lesão: ${p.name} (${dur} rodada${dur > 1 ? 's' : ''} fora)`,
        });
      }
    }
  }

  // Drain stamina on starters
  homeStarters.forEach((p) => {
    const drain = Math.round((12 + Math.random() * 8) * homeStyle.staminaDrain);
    p.stamina = Math.max(35, p.stamina - drain);
  });
  awayStarters.forEach((p) => {
    const drain = Math.round((12 + Math.random() * 8) * awayStyle.staminaDrain);
    p.stamina = Math.max(35, p.stamina - drain);
  });

  events.sort((a, b) => a.minute - b.minute);

  const possDiff = (homeStr.midfield - awayStr.midfield) * 0.6 + (homeStyle.possessionBonus - awayStyle.possessionBonus);
  const possessionHome = Math.max(32, Math.min(68, Math.round(50 + possDiff * 0.5)));
  const shotsHome = Math.max(homeGoals + 2, Math.round(5 + homeRatio * 4.5 + Math.random() * 4));
  const shotsAway = Math.max(awayGoals + 2, Math.round(4 + awayRatio * 4.2 + Math.random() * 4));
  const onTargetHome = Math.min(shotsHome, Math.max(homeGoals, Math.round(shotsHome * 0.46)));
  const onTargetAway = Math.min(shotsAway, Math.max(awayGoals, Math.round(shotsAway * 0.44)));

  return {
    homeGoals,
    awayGoals,
    events,
    stats: {
      possessionHome,
      shotsHome,
      shotsAway,
      onTargetHome,
      onTargetAway,
      cornersHome: Math.max(1, Math.round(shotsHome * 0.45)),
      cornersAway: Math.max(1, Math.round(shotsAway * 0.45)),
      foulsHome: Math.max(4, Math.round((8 + homeYellows * 2) * homeStyle.cardRisk)),
      foulsAway: Math.max(4, Math.round((8 + awayYellows * 2) * awayStyle.cardRisk)),
      offsidesHome: Math.floor(Math.random() * 4),
      offsidesAway: Math.floor(Math.random() * 4),
    },
    homeYellows,
    awayYellows,
    homeReds,
    awayReds,
  };
}

/**
 * Post-round progression for a club:
 * - Recovers stamina for resting players (+18) and starters (+8)
 * - Ticks down injuries & suspensions
 * - Evolves youth prospects (15-20 rounds -> star)
 * - Ticks active scout missions -> delivers youth prospects when ready
 */
export function advanceClubPostRound(club: Club): void {
  const starterSet = new Set(club.starters);

  club.players.forEach((p) => {
    // Recovery: starters recover +14, bench/reserves recover +28
    const rec = starterSet.has(p.id) ? 14 : 28;
    p.stamina = Math.min(100, p.stamina + rec);

    // Tick down suspensions & injuries
    if (p.suspendedMatches > 0) {
      p.suspendedMatches = Math.max(0, p.suspendedMatches - 1);
      if (p.suspendedMatches === 0) p.redCardSuspended = false;
    }
    if (p.injuredMatches > 0) {
      p.injuredMatches = Math.max(0, p.injuredMatches - 1);
    }

    // Gradual Training progression (takes 2 rounds per +1 OVR)
    if (p.trainingProgress) {
      const nextDone = p.trainingProgress.roundsDone + 1;
      if (nextDone >= p.trainingProgress.totalRounds) {
        const nextOvr = Math.min(96, p.overall + 1);
        p.overall = nextOvr;
        p.potential = Math.max(p.potential, nextOvr);
        p.marketValue = calculateMarketValue(nextOvr, p.age);
        p.attributes = {
          pace: Math.min(97, p.attributes.pace + 1),
          shooting: Math.min(97, p.attributes.shooting + 1),
          passing: Math.min(97, p.attributes.passing + 1),
          dribbling: Math.min(97, p.attributes.dribbling + 1),
          defending: Math.min(97, p.attributes.defending + 1),
          physical: Math.min(97, p.attributes.physical + 1),
        };
        p.trainingProgress = null;
      } else {
        p.trainingProgress = {
          ...p.trainingProgress,
          roundsDone: nextDone,
        };
      }
    }

    // Prospect evolution over 15-20 rounds
    if (p.isProspect && p.prospectRoundsLeft !== undefined && p.prospectRoundsLeft > 0) {
      p.prospectRoundsLeft -= 1;
      if (p.prospectRoundsLeft % 3 === 0 && p.overall < p.potential) {
        p.overall = Math.min(p.potential, p.overall + 2);
        p.attributes.pace = Math.min(96, p.attributes.pace + 2);
        p.attributes.shooting = Math.min(96, p.attributes.shooting + 2);
        p.attributes.passing = Math.min(96, p.attributes.passing + 2);
        p.attributes.dribbling = Math.min(96, p.attributes.dribbling + 2);
        p.marketValue = calculateMarketValue(p.overall, p.age);
      }
      if (p.prospectRoundsLeft === 0) {
        p.overall = p.potential;
        p.isProspect = false;
        p.realClub = `${club.shortName} (Craque da Base)`;
        p.marketValue = calculateMarketValue(p.overall, p.age);
      }
    }
  });

  // Process scout missions
  const completedMissions: string[] = [];
  club.activeScouts.forEach((mission, idx) => {
    mission.roundsRemaining -= 1;
    if (mission.roundsRemaining <= 0) {
      const prospect = generateYouthProspect(club.roomId, mission.tier, idx + club.players.length);
      prospect.ownerClubId = club.id;
      club.players.push(prospect);
      completedMissions.push(mission.id);
    }
  });
  club.activeScouts = club.activeScouts.filter((m) => !completedMissions.includes(m.id));

  // Re-pick valid lineup automatically for bots (and ensure user lineup has no suspended/injured if possible)
  if (club.isBot) {
    const picked = autoPickLineup(club.players, club.formation, club.teamMode);
    club.starters = picked.starters;
    club.bench = picked.bench;
  }
}

export function applyMatchResultToStandings(
  match: Match,
  homeClub: Club,
  awayClub: Club,
  homeGoals: number,
  awayGoals: number,
  events: MatchEvent[],
  stats?: MatchStats
): void {
  match.homeGoals = homeGoals;
  match.awayGoals = awayGoals;
  match.events = events;
  if (stats) match.stats = stats;
  match.played = true;

  homeClub.played += 1;
  awayClub.played += 1;
  homeClub.goalsFor += homeGoals;
  homeClub.goalsAgainst += awayGoals;
  awayClub.goalsFor += awayGoals;
  awayClub.goalsAgainst += homeGoals;

  // Sponsor per-round payout + Morale updates
  if (homeClub.sponsor) {
    homeClub.budget = Math.round((homeClub.budget + homeClub.sponsor.perRound) * 10) / 10;
  }
  if (awayClub.sponsor) {
    awayClub.budget = Math.round((awayClub.budget + awayClub.sponsor.perRound) * 10) / 10;
  }

  const hMorale = homeClub.morale ?? 78;
  const aMorale = awayClub.morale ?? 78;

  if (homeGoals > awayGoals) {
    homeClub.wins += 1;
    homeClub.points += 3;
    awayClub.losses += 1;
    homeClub.morale = Math.min(100, hMorale + 6);
    awayClub.morale = Math.max(25, aMorale - 5);
    if (homeClub.sponsor) {
      homeClub.budget = Math.round((homeClub.budget + homeClub.sponsor.winBonus) * 10) / 10;
    }
  } else if (homeGoals < awayGoals) {
    awayClub.wins += 1;
    awayClub.points += 3;
    homeClub.losses += 1;
    awayClub.morale = Math.min(100, aMorale + 6);
    homeClub.morale = Math.max(25, hMorale - 5);
    if (awayClub.sponsor) {
      awayClub.budget = Math.round((awayClub.budget + awayClub.sponsor.winBonus) * 10) / 10;
    }
  } else {
    homeClub.draws += 1;
    awayClub.draws += 1;
    homeClub.points += 1;
    awayClub.points += 1;
    homeClub.morale = Math.min(100, hMorale + 1);
    awayClub.morale = Math.min(100, aMorale + 1);
  }
}
