import {
  Club,
  Formation,
  MatchEvent,
  MatchStats,
  Player,
  PlayingStyle,
  TacticalInstructions,
} from '../types/game';
import {
  autoPickLineup,
  DEFAULT_INSTRUCTIONS,
  FORMATION_SLOTS,
  getTeamModeRules,
  isPlayerAvailable,
  normalizeFormationForMode,
  PLAYING_STYLES,
  SlotTag,
} from './tactics';
import { getStyleMatchupMultiplier } from './simulation';

export type MatchPhase =
  | 'KICKOFF'
  | 'OPEN_PLAY'
  | 'THROW_IN'
  | 'CORNER'
  | 'GOAL_KICK'
  | 'FREE_KICK'
  | 'PENALTY'
  | 'OFFSIDE'
  | 'GOAL_CELEBRATION'
  | 'HALFTIME'
  | 'FULLTIME';

export type TeamPhase =
  | 'ATTACK_BUILD'
  | 'ATTACK_FINAL'
  | 'TRANSITION_ATTACK'
  | 'DEFENSE_ORGANIZED'
  | 'TRANSITION_DEFENSE'
  | 'SET_PIECE';

export type MatchMoment =
  | 'BALANCED'
  | 'HOME_PRESSURE'
  | 'AWAY_PRESSURE'
  | 'HIGH_TEMPO_COUNTER'
  | 'CALM_POSSESSION';

export type QuickOrder =
  | 'NORMAL'
  | 'PRESS_MORE'
  | 'DROP_DEEP'
  | 'USE_WINGS'
  | 'COUNTER'
  | 'ALL_OUT_ATTACK';

export type Flank = 'LEFT' | 'CENTER' | 'RIGHT';

export type AgentActionAnim = 'IDLE' | 'RUN' | 'PASS' | 'SHOOT' | 'TACKLE' | 'FALL' | 'DIVE' | 'CELEBRATE';

export interface LiveTacticalState {
  formation: Formation;
  style: PlayingStyle;
  instructions: TacticalInstructions;
  holdMatch: boolean;
  quickOrder: QuickOrder;
  setPieceTakerId?: string | null;
}

export interface MatchAgent {
  playerId: string;
  name: string;
  shortName: string;
  number: number;
  side: 'HOME' | 'AWAY';
  role: 'GK' | 'DEF' | 'MID' | 'ATT';
  slotTag: SlotTag;
  flank: Flank;
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  vision: number;
  positioning: number;
  stamina: number;
  morale: number;
  x: number; // 0..100
  y: number; // 0..64
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  facingAngle: number;
  animPhase: number;
  actionAnim: AgentActionAnim;
  actionAnimTimer: number;
  tackleCooldownTicks: number; // 180..360 (3s..6s) mandatory delay
  yellowCard: boolean;
  redCard: boolean;
  injured: boolean;
  diveOffset: number;
}

export interface PitchFX {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

export interface MatchBall {
  x: number;
  y: number;
  z: number; // height above grass (0..5)
  vx: number;
  vy: number;
  vz: number;
  carrierId: string | null;
  lastTouchSide: 'HOME' | 'AWAY';
  lastTouchId: string | null;
  assistCandidateId: string | null;
  passTargetId: string | null;
  mode: 'DRIBBLE' | 'PASS' | 'LONG_PASS' | 'CROSS' | 'SHOT' | 'CLEARANCE' | 'SET_PIECE';
  shotSide: 'HOME' | 'AWAY' | null;
  shotResolved: boolean;
  trail: { x: number; y: number; z: number }[];
}

export interface MatchEngineState {
  tick: number;
  ticksPerMinute: number;
  minute: number;
  half: 1 | 2;
  stoppageHalf1: number;
  stoppageHalf2: number;
  phase: MatchPhase;
  phaseTimer: number;
  homeTeamPhase: TeamPhase;
  awayTeamPhase: TeamPhase;
  transitionTimerHome: number;
  transitionTimerAway: number;
  moment: MatchMoment;
  momentTimer: number;
  possessionSide: 'HOME' | 'AWAY';
  setPieceSide: 'HOME' | 'AWAY';
  setPieceSpot: { x: number; y: number };
  setPieceTakerId: string | null;
  wallSpots: { x: number; y: number }[];
  celebrateSide: 'HOME' | 'AWAY' | null;
  carrierProtectionTicks: number;
  actionDecisionTicks: number;
  recentTurnoverTicks: number[];
  homeGoals: number;
  awayGoals: number;
  homePossFrames: number;
  awayPossFrames: number;
  stats: MatchStats;
  players: MatchAgent[];
  ball: MatchBall;
  fx: PitchFX[];
  phaseLabel: string;
  goalFlashText: string | null;
  halftimeTriggered: boolean;
  homeTactics: LiveTacticalState;
  awayTactics: LiveTacticalState;
  events: MatchEvent[];
  playerGoals: Record<string, number>;
  playerAssists: Record<string, number>;
  playerYellows: Record<string, number>;
  playerReds: Record<string, boolean>;
  playerInjuries: Record<string, number>;
  referee: {
    x: number;
    y: number;
    cardPopup: { color: 'YELLOW' | 'RED'; ttl: number } | null;
  };
}

export interface StepResult {
  newEvents: MatchEvent[];
  sound: 'whistle' | 'fulltime_whistle' | 'goal' | 'kick' | 'post' | 'net' | null;
  goalFlash: string | null;
  enteredHalftime: boolean;
  finishedMatch: boolean;
}

export function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function buildAgentsForClub(
  club: Club,
  side: 'HOME' | 'AWAY',
  formation: Formation,
  existing: MatchAgent[]
): MatchAgent[] {
  const rules = getTeamModeRules(club.teamMode);
  const safeFormation = normalizeFormationForMode(formation, club.teamMode);
  const slots = FORMATION_SLOTS[safeFormation];
  const morale = club.morale ?? 78;

  // At match start (existing.length === 0), filter out injured/suspended players and backfill via autoPickLineup
  let starterIds = club.starters.slice(0, rules.starterCount);
  if (existing.length === 0) {
    const validIds = starterIds.filter((pid) => {
      const pl = club.players.find((p) => p.id === pid);
      return pl && isPlayerAvailable(pl);
    });
    if (validIds.length < Math.min(rules.starterCount, club.players.length)) {
      const picked = autoPickLineup(club.players, safeFormation, club.teamMode).starters;
      const seen = new Set(validIds);
      for (const pid of picked) {
        if (validIds.length >= rules.starterCount) break;
        if (!seen.has(pid)) {
          seen.add(pid);
          validIds.push(pid);
        }
      }
      starterIds = validIds;
    }
  }

  return starterIds.map((pid, idx) => {
    const pl: Player | undefined = club.players.find((p) => p.id === pid);
    const slot = slots[idx] || slots[0];
    const baseX = side === 'HOME' ? slot.x * 100 : (1 - slot.x) * 100;
    const baseY = slot.y * 64;
    const flank: Flank = slot.y < 0.34 ? 'LEFT' : slot.y > 0.66 ? 'RIGHT' : 'CENTER';
    const prev = existing.find((e) => e.playerId === pid);
    const fullName = pl?.name || `Jogador ${idx + 1}`;
    const overall = pl?.overall ?? 75;
    const passing = pl?.attributes.passing ?? 74;
    const defending = pl?.attributes.defending ?? 70;
    const vision = Math.round(passing * 0.65 + overall * 0.35);
    const positioning = Math.round(
      (slot.role === 'GK' || slot.role === 'DEF' ? defending : overall) * 0.55 + overall * 0.45
    );

    return {
      playerId: pid,
      name: fullName,
      shortName: fullName.split(' ').slice(-1)[0],
      number: idx + 1,
      side,
      role: slot.role,
      slotTag: slot.slotTag,
      flank,
      overall,
      pace: pl?.attributes.pace ?? 74,
      shooting: pl?.attributes.shooting ?? 70,
      passing,
      dribbling: pl?.attributes.dribbling ?? 74,
      defending,
      physical: pl?.attributes.physical ?? 72,
      vision,
      positioning,
      stamina: prev ? prev.stamina : pl?.stamina ?? 100,
      morale,
      x: prev ? prev.x : side === 'HOME' ? Math.min(48, baseX) : Math.max(52, baseX),
      y: prev ? prev.y : baseY,
      vx: prev?.vx ?? 0,
      vy: prev?.vy ?? 0,
      baseX,
      baseY,
      facingAngle: prev ? prev.facingAngle : side === 'HOME' ? 0 : Math.PI,
      animPhase: prev?.animPhase ?? idx * 0.65,
      actionAnim: prev?.actionAnim ?? 'IDLE',
      actionAnimTimer: prev?.actionAnimTimer ?? 0,
      tackleCooldownTicks: prev?.tackleCooldownTicks ?? 0,
      yellowCard: prev?.yellowCard ?? false,
      redCard: prev?.redCard ?? false,
      injured: prev?.injured ?? false,
      diveOffset: prev?.diveOffset ?? 0,
    };
  });
}

export function createMatchEngineState(
  homeClub: Club,
  awayClub: Club,
  ticksPerMinute = 220
): MatchEngineState {
  const homeFormation = normalizeFormationForMode(homeClub.formation, homeClub.teamMode);
  const awayFormation = normalizeFormationForMode(awayClub.formation, awayClub.teamMode);
  const homeAgents = buildAgentsForClub(homeClub, 'HOME', homeFormation, []);
  const awayAgents = buildAgentsForClub(awayClub, 'AWAY', awayFormation, []);

  const homeAtt = homeAgents.find((a) => a.role === 'ATT') || homeAgents[homeAgents.length - 1] || homeAgents[1];

  return {
    tick: 0,
    ticksPerMinute,
    minute: 0,
    half: 1,
    stoppageHalf1: 1 + Math.floor(Math.random() * 2),
    stoppageHalf2: 2 + Math.floor(Math.random() * 3),
    phase: 'KICKOFF',
    phaseTimer: 36,
    homeTeamPhase: 'SET_PIECE',
    awayTeamPhase: 'SET_PIECE',
    transitionTimerHome: 0,
    transitionTimerAway: 0,
    moment: 'BALANCED',
    momentTimer: 600 + Math.floor(Math.random() * 500),
    possessionSide: 'HOME',
    setPieceSide: 'HOME',
    setPieceSpot: { x: 50, y: 32 },
    setPieceTakerId: homeAtt?.playerId ?? null,
    wallSpots: [],
    celebrateSide: null,
    carrierProtectionTicks: 90,
    actionDecisionTicks: 40,
    recentTurnoverTicks: [],
    homeGoals: 0,
    awayGoals: 0,
    homePossFrames: 30,
    awayPossFrames: 30,
    stats: {
      possessionHome: 50,
      shotsHome: 0,
      shotsAway: 0,
      onTargetHome: 0,
      onTargetAway: 0,
      cornersHome: 0,
      cornersAway: 0,
      foulsHome: 0,
      foulsAway: 0,
      offsidesHome: 0,
      offsidesAway: 0,
      passesHome: 0,
      passesAway: 0,
      passesCompletedHome: 0,
      passesCompletedAway: 0,
      tacklesHome: 0,
      tacklesAway: 0,
      throwInsHome: 0,
      throwInsAway: 0,
    },
    players: [...homeAgents, ...awayAgents],
    ball: {
      x: 50,
      y: 32,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      carrierId: null,
      lastTouchSide: 'HOME',
      lastTouchId: null,
      assistCandidateId: null,
      passTargetId: null,
      mode: 'SET_PIECE',
      shotSide: null,
      shotResolved: false,
      trail: [],
    },
    fx: [],
    phaseLabel: 'Início de Jogo',
    goalFlashText: null,
    halftimeTriggered: false,
    homeTactics: {
      formation: homeFormation,
      style: homeClub.style,
      instructions: { ...(homeClub.instructions || DEFAULT_INSTRUCTIONS) },
      holdMatch: false,
      quickOrder: 'NORMAL',
    },
    awayTactics: {
      formation: awayFormation,
      style: awayClub.style,
      instructions: { ...(awayClub.instructions || DEFAULT_INSTRUCTIONS) },
      holdMatch: false,
      quickOrder: 'NORMAL',
    },
    events: [],
    playerGoals: {},
    playerAssists: {},
    playerYellows: {},
    playerReds: {},
    playerInjuries: {},
    referee: {
      x: 47,
      y: 22,
      cardPopup: null,
    },
  };
}

function getEffectiveAgentFactor(p: MatchAgent): number {
  const stam = 0.56 + (p.stamina / 100) * 0.44;
  const morale = 0.9 + (p.morale / 100) * 0.14;
  const inj = p.injured ? 0.62 : 1.0;
  return stam * morale * inj;
}

function triggerSetPiece(
  sim: MatchEngineState,
  phase: Exclude<MatchPhase, 'OPEN_PLAY' | 'GOAL_CELEBRATION' | 'HALFTIME' | 'FULLTIME'>,
  side: 'HOME' | 'AWAY',
  spotX: number,
  spotY: number,
  label: string
) {
  sim.phase = phase;
  sim.homeTeamPhase = 'SET_PIECE';
  sim.awayTeamPhase = 'SET_PIECE';
  sim.setPieceSide = side;
  sim.setPieceSpot = { x: spotX, y: spotY };
  sim.ball.x = spotX;
  sim.ball.y = spotY;
  sim.ball.z = 0;
  sim.ball.vx = 0;
  sim.ball.vy = 0;
  sim.ball.vz = 0;
  sim.ball.carrierId = null;
  sim.ball.passTargetId = null;
  sim.ball.mode = 'SET_PIECE';
  sim.ball.shotSide = null;
  sim.ball.shotResolved = false;
  sim.ball.trail = [];
  sim.possessionSide = side;

  const tactics = side === 'HOME' ? sim.homeTactics : sim.awayTactics;
  const holdDelay = tactics.holdMatch ? 22 : 0;

  sim.phaseTimer =
    (phase === 'PENALTY'
      ? 68
      : phase === 'FREE_KICK'
      ? 58
      : phase === 'CORNER'
      ? 52
      : phase === 'KICKOFF'
      ? 36
      : 38) + holdDelay;

  const candidates = sim.players.filter((p) => !p.redCard && p.side === side);
  let taker: MatchAgent | undefined;
  if (phase === 'GOAL_KICK') {
    taker = candidates.find((p) => p.role === 'GK') || candidates[0];
  } else if (phase === 'PENALTY' || phase === 'FREE_KICK') {
    if (tactics.setPieceTakerId) {
      taker = candidates.find((p) => p.playerId === tactics.setPieceTakerId);
    }
    if (!taker) {
      taker =
        [...candidates]
          .filter((p) => p.role !== 'GK')
          .sort((a, b) => b.shooting + b.passing - (a.shooting + a.passing))[0] || candidates[0];
    }
  } else {
    taker =
      [...candidates]
        .filter((p) => p.role !== 'GK')
        .sort(
          (a, b) => Math.hypot(a.x - spotX, a.y - spotY) - Math.hypot(b.x - spotX, b.y - spotY)
        )[0] || candidates[0];
  }
  sim.setPieceTakerId = taker?.playerId || null;

  if (phase === 'FREE_KICK') {
    const goalX = side === 'HOME' ? 99 : 1;
    const dx = goalX - spotX;
    const dy = 32 - spotY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    if (dist < 38) {
      const wallDist = Math.min(9.5, dist * 0.42);
      const wx = spotX + (dx / dist) * wallDist;
      const wy = spotY + (dy / dist) * wallDist;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      sim.wallSpots = [-2.2, 0, 2.2].map((off) => ({
        x: clamp(wx + perpX * off, 3, 97),
        y: clamp(wy + perpY * off, 4, 60),
      }));
    } else {
      sim.wallSpots = [];
    }
  } else {
    sim.wallSpots = [];
  }

  sim.phaseLabel = label;
}

function getEffectiveStyleValues(tactics: LiveTacticalState, sim: MatchEngineState, side: 'HOME' | 'AWAY') {
  const base = PLAYING_STYLES[tactics.style];
  let attackMod = base.attackMod;
  let defenseMod = base.defenseMod;
  let tempoBoost = 1.0;

  if (tactics.holdMatch) {
    attackMod *= 0.65;
    defenseMod *= 1.12;
    tempoBoost = 0.72;
  } else {
    if (tactics.quickOrder === 'PRESS_MORE') {
      attackMod *= 1.06;
      defenseMod *= 0.96;
      tempoBoost = 1.15;
    } else if (tactics.quickOrder === 'DROP_DEEP') {
      attackMod *= 0.84;
      defenseMod *= 1.16;
      tempoBoost = 0.9;
    } else if (tactics.quickOrder === 'USE_WINGS') {
      attackMod *= 1.05;
    } else if (tactics.quickOrder === 'COUNTER') {
      attackMod *= 1.04;
      defenseMod *= 1.05;
      tempoBoost = 1.12;
    } else if (tactics.quickOrder === 'ALL_OUT_ATTACK') {
      attackMod *= 1.2;
      defenseMod *= 0.82;
      tempoBoost = 1.2;
    }
  }

  // Late-game scoreline adaptation
  const goalDiff = side === 'HOME' ? sim.homeGoals - sim.awayGoals : sim.awayGoals - sim.homeGoals;
  if (!tactics.holdMatch && sim.minute >= 62) {
    if (goalDiff < 0) {
      attackMod *= 1.08;
      defenseMod *= 0.94;
      tempoBoost *= 1.08;
    } else if (goalDiff > 0 && sim.minute >= 75) {
      attackMod *= 0.9;
      defenseMod *= 1.08;
      tempoBoost *= 0.92;
    }
  }

  // Match rhythm influence
  if (sim.moment === 'HOME_PRESSURE' && side === 'HOME') attackMod *= 1.08;
  if (sim.moment === 'AWAY_PRESSURE' && side === 'AWAY') attackMod *= 1.08;
  if (sim.moment === 'HIGH_TEMPO_COUNTER') tempoBoost *= 1.15;
  if (sim.moment === 'CALM_POSSESSION') tempoBoost *= 0.86;

  return { base, attackMod, defenseMod, tempoBoost };
}

function getTacticalAnchor(
  p: MatchAgent,
  sim: MatchEngineState,
  tactics: LiveTacticalState,
  teamPhase: TeamPhase,
  teamHasBall: boolean,
  attackMod: number,
  defenseMod: number
): { tx: number; ty: number } {
  const isHome = p.side === 'HOME';
  const ballProg = isHome ? sim.ball.x / 100 : (100 - sim.ball.x) / 100;
  const toWorldX = (prog: number) => (isHome ? prog * 100 : (1 - prog) * 100);
  const flankSign = p.flank === 'LEFT' ? -1 : p.flank === 'RIGHT' ? 1 : 0;
  const instr = tactics.instructions;

  // Goalkeeper positioning: tracks ball height & steps slightly out when team builds up
  if (p.slotTag === 'GOL') {
    const gkProg = teamHasBall && !tactics.holdMatch ? 0.065 : tactics.holdMatch ? 0.055 : 0.04;
    // Sweep out if loose ball is inside the box ahead of defenders
    if (!sim.ball.carrierId && ballProg < 0.16 && Math.abs(sim.ball.y - 32) < 15) {
      return { tx: sim.ball.x, ty: sim.ball.y };
    }
    return {
      tx: toWorldX(gkProg),
      ty: clamp(32 + (sim.ball.y - 32) * 0.36 + p.diveOffset, 24, 40),
    };
  }

  const holdShift = tactics.holdMatch && teamHasBall ? -0.14 : 0;
  const wingOrderWidth = tactics.quickOrder === 'USE_WINGS' ? 1.15 : 1.0;
  const postureBias = teamHasBall
    ? (attackMod - 0.98) * 0.16 + holdShift
    : -(defenseMod - 0.98) * 0.14;
  const ballYPull = (sim.ball.y - 32) * 0.22;

  let xProg = 0.25;
  let ty = p.baseY;

  if (!teamHasBall) {
    // ORGANIZED DEFENSE OR DEFENSIVE TRANSITION (Compact lines + coordinated defensive line)
    const compactLow =
      tactics.quickOrder === 'DROP_DEEP' || tactics.style === 'Retranca' || tactics.style === 'Defensivo'
        ? -0.07
        : tactics.quickOrder === 'PRESS_MORE' || instr.marking === 'Pressão'
        ? 0.06
        : 0;
    const defLineProg = clamp(0.14 + ballProg * 0.28 + compactLow, 0.09, 0.44);

    if (p.slotTag === 'CB') {
      xProg = defLineProg;
      ty = clamp(32 + (p.baseY - 32) * 0.72 + ballYPull * 0.85, 16, 48);
    } else if (p.slotTag === 'FB') {
      xProg = defLineProg + 0.02;
      ty =
        p.flank === 'LEFT'
          ? clamp(12 + ballYPull * 0.45, 7, 22)
          : p.flank === 'RIGHT'
          ? clamp(52 + ballYPull * 0.45, 42, 57)
          : p.baseY;
    } else if (p.slotTag === 'DM') {
      xProg = defLineProg + 0.1;
      ty = clamp(p.baseY + ballYPull * 0.9, 14, 50);
    } else if (p.slotTag === 'CM') {
      xProg = defLineProg + (instr.midfielders === 'Avançado' ? 0.2 : 0.14);
      ty = clamp(32 + flankSign * 10 + ballYPull * 0.85, 11, 53);
    } else if (p.slotTag === 'WG') {
      xProg = defLineProg + 0.22;
      ty = p.flank === 'LEFT' ? clamp(14 + ballYPull * 0.5, 8, 26) : clamp(50 + ballYPull * 0.5, 38, 56);
    } else {
      // Strikers stay ahead for counter outlet or press high if pressing
      xProg = defLineProg + (instr.marking === 'Pressão' || tactics.style === 'Pressão Alta' ? 0.34 : 0.27);
      ty = clamp(p.baseY + ballYPull * 0.5, 18, 46);
    }
  } else {
    // IN POSSESSION: ATTACK BUILD, ATTACK FINAL, TRANSITION ATTACK, OR HOLD MATCH
    const isCounter = teamPhase === 'TRANSITION_ATTACK' || tactics.quickOrder === 'COUNTER';
    const counterBoost = isCounter && !tactics.holdMatch ? 0.09 : 0;
    const carrier = sim.players.find((pl) => pl.playerId === sim.ball.carrierId);
    const carrierSameSide = carrier?.side === p.side ? carrier : null;

    if (p.slotTag === 'CB') {
      // Spread slightly wide in own half during build-up so GK/DM have clean triangles
      xProg = clamp(0.13 + ballProg * 0.28 + postureBias * 0.45, 0.1, 0.48);
      ty = clamp(
        32 + (p.flank === 'LEFT' ? -11 : p.flank === 'RIGHT' ? 11 : 0) + ballYPull * 0.5,
        15,
        49
      );
    } else if (p.slotTag === 'FB') {
      const fbPush =
        tactics.holdMatch
          ? 0.18 + ballProg * 0.22
          : instr.fullbacks === 'Ofensivo'
          ? 0.28 + ballProg * 0.52
          : instr.fullbacks === 'Defensivo'
          ? 0.14 + ballProg * 0.24
          : 0.2 + ballProg * 0.38;
      xProg = fbPush + postureBias * 0.6 + counterBoost * 0.5;
      ty =
        p.flank === 'LEFT'
          ? clamp(7.5 / wingOrderWidth + ballYPull * 0.25, 4.5, 16)
          : p.flank === 'RIGHT'
          ? clamp(64 - 7.5 / wingOrderWidth + ballYPull * 0.25, 48, 59.5)
          : p.baseY;
    } else if (p.slotTag === 'DM') {
      const dmBase = tactics.holdMatch
        ? 0.22 + ballProg * 0.22
        : instr.midfielders === 'Avançado'
        ? 0.33 + ballProg * 0.36
        : instr.midfielders === 'Recuado'
        ? 0.2 + ballProg * 0.25
        : 0.27 + ballProg * 0.31;
      xProg = dmBase + postureBias * 0.5;
      // Check toward ball side to offer a safe passing outlet
      ty = clamp(p.baseY * 0.6 + sim.ball.y * 0.4, 14, 50);
    } else if (p.slotTag === 'CM') {
      const cmBase = tactics.holdMatch
        ? 0.29 + ballProg * 0.24
        : instr.midfielders === 'Avançado'
        ? 0.41 + ballProg * 0.42
        : instr.midfielders === 'Recuado'
        ? 0.27 + ballProg * 0.3
        : 0.35 + ballProg * 0.37;
      xProg = cmBase + postureBias * 0.7 + counterBoost * 0.6;
      ty = clamp(32 + flankSign * 11.5 + ballYPull * 0.65, 11, 53);

      // Triangle support: if teammate has ball nearby, shift into open pocket between lines
      if (carrierSameSide && Math.hypot(carrierSameSide.x - p.x, carrierSameSide.y - p.y) < 18) {
        ty = clamp(ty + (p.y >= carrierSameSide.y ? 6 : -6), 10, 54);
      }
    } else if (p.slotTag === 'WG') {
      const wgPush = tactics.holdMatch ? 0.38 + ballProg * 0.28 : 0.46 + ballProg * 0.44;
      xProg = wgPush + postureBias * 0.75 + counterBoost;
      if (instr.wingers === 'Por Dentro' && tactics.quickOrder !== 'USE_WINGS') {
        ty = p.flank === 'LEFT' ? clamp(20 + ballYPull * 0.35, 14, 28) : clamp(44 + ballYPull * 0.35, 36, 50);
      } else {
        ty = p.flank === 'LEFT' ? 6.8 : 57.2;
      }
      // Diagonal run when central mid has ball near final third
      if (
        !tactics.holdMatch &&
        carrierSameSide &&
        carrierSameSide.role === 'MID' &&
        ballProg > 0.48
      ) {
        xProg = Math.min(0.89, xProg + 0.08);
      }
    } else {
      // Striker: either drops to link ("Buscar Jogo") or attacks depth ("Profundidade")
      const dropDeep = instr.strikerRole === 'Buscar Jogo' || tactics.holdMatch;
      xProg = dropDeep
        ? 0.42 + ballProg * 0.34 + postureBias * 0.6
        : 0.52 + ballProg * 0.4 + postureBias * 0.8 + counterBoost;
      ty = clamp((p.flank === 'CENTER' ? 32 : p.baseY) + ballYPull * 0.45, 15, 49);
    }
  }

  xProg = clamp(xProg, 0.08, 0.91);
  return {
    tx: toWorldX(xProg),
    ty: clamp(ty, 4.5, 59.5),
  };
}

export function stepMatchEngine(
  sim: MatchEngineState,
  homeClub: Club,
  awayClub: Club
): StepResult {
  const newEvents: MatchEvent[] = [];
  let sound: StepResult['sound'] = null;
  let goalFlash: string | null = null;
  let enteredHalftime = false;
  let finishedMatch = false;

  if (sim.phase === 'HALFTIME' || sim.phase === 'FULLTIME') {
    return { newEvents, sound, goalFlash, enteredHalftime, finishedMatch };
  }

  const pushEvent = (ev: MatchEvent) => {
    sim.events.unshift(ev);
    if (sim.events.length > 80) sim.events.length = 80;
    newEvents.push(ev);
  };

  sim.tick += 1;

  // Advance minute clock synced to unified ticks
  const newMinute = Math.floor(sim.tick / sim.ticksPerMinute);
  if (newMinute > sim.minute) {
    sim.minute = newMinute;

    // Drain stamina once per match minute based on tactical style & hold/press orders
    const hStyle = PLAYING_STYLES[sim.homeTactics.style];
    const aStyle = PLAYING_STYLES[sim.awayTactics.style];

    sim.players.forEach((p) => {
      if (p.redCard) return;
      const tactics = p.side === 'HOME' ? sim.homeTactics : sim.awayTactics;
      const baseStyle = p.side === 'HOME' ? hStyle : aStyle;
      const pressMult =
        (tactics.instructions.marking === 'Pressão' || tactics.quickOrder === 'PRESS_MORE') &&
        sim.possessionSide !== p.side
          ? 1.18
          : 1.0;
      const holdMult = tactics.holdMatch ? 0.82 : 1.0;
      const momentMult = sim.moment === 'HIGH_TEMPO_COUNTER' ? 1.1 : sim.moment === 'CALM_POSSESSION' ? 0.88 : 1.0;
      const roleBase =
        p.role === 'GK' ? 0.04 : p.role === 'DEF' ? 0.21 : p.role === 'MID' ? 0.3 : 0.27;
      p.stamina = Math.max(18, p.stamina - roleBase * baseStyle.staminaDrain * pressMult * holdMult * momentMult);
    });

    // Live possession sync
    const totalFrames = Math.max(1, sim.homePossFrames + sim.awayPossFrames);
    sim.stats.possessionHome = clamp(Math.round((sim.homePossFrames / totalFrames) * 100), 26, 74);

    // Occasional realistic muscle injury when stamina drops low
    if (sim.minute > 15 && Math.random() < 0.0038) {
      const activeOutfield = sim.players.filter((p) => !p.redCard && !p.injured && p.role !== 'GK');
      const tired = activeOutfield.filter((p) => p.stamina < 58);
      const pool = tired.length > 0 ? tired : activeOutfield;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (chosen) {
        chosen.injured = true;
        chosen.stamina = Math.max(18, chosen.stamina - 12);
        const dur = 1 + Math.floor(Math.random() * 2);
        sim.playerInjuries[chosen.playerId] = dur;
        sim.fx.push({ x: chosen.x, y: chosen.y - 3, text: 'LESÃO!', color: '#F87171', ttl: 80 });
        const clubRef = chosen.side === 'HOME' ? homeClub : awayClub;
        pushEvent({
          minute: sim.minute,
          type: 'INJURY',
          clubId: clubRef.id,
          playerId: chosen.playerId,
          playerName: chosen.name,
          detail: `Lesão: ${chosen.name} (${clubRef.shortName}) sente a coxa em campo.`,
        });
      }
    }

    // Halftime check at 45 + stoppageHalf1
    if (sim.half === 1 && !sim.halftimeTriggered && sim.minute >= 45 + sim.stoppageHalf1) {
      sim.halftimeTriggered = true;
      sim.phase = 'HALFTIME';
      sim.phaseLabel = 'Intervalo';
      sound = 'whistle';
      enteredHalftime = true;
      return { newEvents, sound, goalFlash, enteredHalftime, finishedMatch };
    }

    // Fulltime check at 90 + stoppageHalf2
    if (sim.half === 2 && sim.minute >= 90 + sim.stoppageHalf2) {
      sim.minute = 90;
      sim.phase = 'FULLTIME';
      sim.phaseLabel = 'Fim de Jogo';
      sound = 'fulltime_whistle';
      finishedMatch = true;
      return { newEvents, sound, goalFlash, enteredHalftime, finishedMatch };
    }
  }

  // Update match rhythm moments
  sim.momentTimer -= 1;
  if (sim.momentTimer <= 0) {
    const moments: MatchMoment[] = [
      'BALANCED',
      'HOME_PRESSURE',
      'AWAY_PRESSURE',
      'HIGH_TEMPO_COUNTER',
      'CALM_POSSESSION',
    ];
    sim.moment = moments[Math.floor(Math.random() * moments.length)];
    sim.momentTimer = 900 + Math.floor(Math.random() * 900);
  }

  // Decrement global & per-player cooldowns
  if (sim.carrierProtectionTicks > 0) sim.carrierProtectionTicks -= 1;
  if (sim.transitionTimerHome > 0) sim.transitionTimerHome -= 1;
  if (sim.transitionTimerAway > 0) sim.transitionTimerAway -= 1;
  sim.recentTurnoverTicks = sim.recentTurnoverTicks.filter((t) => sim.tick - t < 480);

  const activePlayers = sim.players.filter((p) => !p.redCard);
  activePlayers.forEach((p) => {
    if (p.tackleCooldownTicks > 0) p.tackleCooldownTicks -= 1;
    if (p.actionAnimTimer > 0) {
      p.actionAnimTimer -= 1;
      if (p.actionAnimTimer === 0) p.actionAnim = 'IDLE';
    }
    p.diveOffset *= 0.89;
  });

  // Update Referee position & card popup timer
  if (sim.referee.cardPopup) {
    sim.referee.cardPopup.ttl -= 1;
    if (sim.referee.cardPopup.ttl <= 0) sim.referee.cardPopup = null;
  }
  const refTargetX = clamp(sim.ball.x + (sim.ball.x > 50 ? -11 : 11), 14, 86);
  const refTargetY = clamp(sim.ball.y + (sim.ball.y > 32 ? -10 : 10), 8, 56);
  sim.referee.x += (refTargetX - sim.referee.x) * 0.04;
  sim.referee.y += (refTargetY - sim.referee.y) * 0.04;

  const ball = sim.ball;
  const hStyleEff = getEffectiveStyleValues(sim.homeTactics, sim, 'HOME');
  const aStyleEff = getEffectiveStyleValues(sim.awayTactics, sim, 'AWAY');
  const hMatchup = getStyleMatchupMultiplier(sim.homeTactics.style, sim.awayTactics.style);
  const aMatchup = getStyleMatchupMultiplier(sim.awayTactics.style, sim.homeTactics.style);

  const awardGoal = (
    scoringSide: 'HOME' | 'AWAY',
    scorer: MatchAgent | null,
    assistName?: string,
    viaPenalty = false
  ) => {
    const scoringClub = scoringSide === 'HOME' ? homeClub : awayClub;
    const resolvedScorer =
      scorer ||
      activePlayers.find((p) => p.side === scoringSide && p.role === 'ATT') ||
      activePlayers.find((p) => p.side === scoringSide);

    if (scoringSide === 'HOME') sim.homeGoals += 1;
    else sim.awayGoals += 1;

    if (resolvedScorer) {
      sim.playerGoals[resolvedScorer.playerId] = (sim.playerGoals[resolvedScorer.playerId] || 0) + 1;
      if (assistName) {
        const assister = activePlayers.find((p) => p.side === scoringSide && p.name === assistName);
        if (assister) {
          sim.playerAssists[assister.playerId] = (sim.playerAssists[assister.playerId] || 0) + 1;
        }
      }
    }

    sim.ball.x = scoringSide === 'HOME' ? 99.2 : 0.8;
    sim.ball.z = 0.6;
    sim.ball.vx = 0;
    sim.ball.vy = 0;
    sim.ball.vz = 0;
    sim.ball.carrierId = null;
    sim.ball.passTargetId = null;
    sim.phase = 'GOAL_CELEBRATION';
    sim.phaseTimer = 85;
    sim.celebrateSide = scoringSide;
    sim.phaseLabel = 'GOOOOL!';

    const sName = resolvedScorer?.name || scoringClub.shortName;
    sim.fx.push({ x: scoringSide === 'HOME' ? 91 : 9, y: 32, text: 'GOOOOL!', color: '#FDE047', ttl: 85 });
    goalFlash = `GOOOOL! ${scoringClub.shortName} · ${sName} (${sim.minute}')`;
    sim.goalFlashText = goalFlash;
    sound = 'goal';

    pushEvent({
      minute: sim.minute,
      type: 'GOAL',
      clubId: scoringClub.id,
      playerId: resolvedScorer?.playerId,
      playerName: sName,
      assistPlayerName: assistName,
      detail: viaPenalty
        ? `GOOOOL DE PÊNALTI! ${sName} converte para o ${scoringClub.shortName}!`
        : `GOOOOL de ${sName}${assistName ? ` (assist. ${assistName})` : ''} para o ${scoringClub.shortName}!`,
    });
  };

  // --- PHASE A: GOAL CELEBRATION ---
  if (sim.phase === 'GOAL_CELEBRATION') {
    sim.phaseTimer -= 1;
    const celebX = sim.celebrateSide === 'HOME' ? 88 : 12;
    activePlayers.forEach((p) => {
      if (p.side === sim.celebrateSide && p.role !== 'GK') {
        p.vx = (celebX - p.x) * 0.05;
        p.vy = (32 - p.y) * 0.05;
        p.x = clamp(p.x + p.vx, 3, 97);
        p.y = clamp(p.y + p.vy, 3, 61);
        p.actionAnim = 'CELEBRATE';
        p.animPhase += 0.35;
      }
    });
    if (sim.phaseTimer <= 0) {
      const concedeSide = sim.celebrateSide === 'HOME' ? 'AWAY' : 'HOME';
      triggerSetPiece(sim, 'KICKOFF', concedeSide, 50, 32, 'Reinício no Centro');
    }
  }

  // --- PHASE B: SET PIECES (Kickoff, Throw-in, Corner, Goal Kick, Free Kick, Penalty, Offside) ---
  else if (sim.phase !== 'OPEN_PLAY') {
    sim.phaseTimer -= 1;
    const taker =
      activePlayers.find((p) => p.playerId === sim.setPieceTakerId) ||
      activePlayers.find((p) => p.side === sim.setPieceSide) ||
      activePlayers[0];

    activePlayers.forEach((p, idx) => {
      const isHome = p.side === 'HOME';
      const atkDir = isHome ? 1 : -1;
      let tx = p.baseX;
      let ty = p.baseY;

      if (p.playerId === taker?.playerId) {
        tx = sim.setPieceSpot.x - (sim.phase === 'PENALTY' ? atkDir * 3.5 : 0);
        ty = sim.setPieceSpot.y;
      } else if (sim.phase === 'KICKOFF') {
        tx = isHome ? Math.min(47, p.baseX) : Math.max(53, p.baseX);
        ty = p.baseY;
      } else if (sim.phase === 'PENALTY') {
        const penGoalX = sim.setPieceSide === 'HOME' ? 98.5 : 1.5;
        const boxLineX = sim.setPieceSide === 'HOME' ? 80 : 20;
        if (p.role === 'GK' && p.side !== sim.setPieceSide) {
          tx = penGoalX;
          ty = 32 + Math.sin(sim.phaseTimer * 0.25) * 2.4;
        } else if (p.role === 'GK') {
          tx = isHome ? 4.5 : 95.5;
          ty = 32;
        } else {
          tx = boxLineX + (sim.setPieceSide === 'HOME' ? -2.5 - (idx % 4) : 2.5 + (idx % 4));
          ty = 12 + ((idx * 17) % 40);
        }
      } else if (sim.phase === 'CORNER') {
        const targetBoxX = sim.setPieceSide === 'HOME' ? 90 : 10;
        if (p.role === 'GK' && p.side !== sim.setPieceSide) {
          tx = sim.setPieceSide === 'HOME' ? 98 : 2;
          ty = 32;
        } else if (p.role === 'GK') {
          tx = isHome ? 5 : 95;
          ty = 32;
        } else if (p.role === 'ATT' || p.role === 'MID') {
          tx = targetBoxX + ((idx % 3) - 1) * 3.2;
          ty = 23 + ((idx * 11) % 18);
        } else {
          tx = sim.setPieceSide === 'HOME' ? 54 : 46;
          ty = p.baseY;
        }
      } else if (sim.phase === 'FREE_KICK') {
        const wallDefenders = activePlayers
          .filter((pl) => pl.side !== sim.setPieceSide && pl.role !== 'GK')
          .slice(0, sim.wallSpots.length);
        const wIdx = wallDefenders.findIndex((w) => w.playerId === p.playerId);
        if (wIdx !== -1 && sim.wallSpots[wIdx]) {
          tx = sim.wallSpots[wIdx].x;
          ty = sim.wallSpots[wIdx].y;
        } else if (p.role === 'GK') {
          tx = isHome ? 4.5 : 95.5;
          ty = 32;
        } else {
          tx = sim.setPieceSide === 'HOME' ? Math.min(92, p.baseX + 18) : Math.max(8, p.baseX - 18);
          ty = p.baseY;
        }
      } else {
        if (p.role === 'GK') {
          tx = isHome ? 4.5 : 95.5;
          ty = 32;
        } else {
          tx = clamp(p.baseX * 0.62 + sim.setPieceSpot.x * 0.38, 8, 92);
          ty = clamp(p.baseY * 0.65 + sim.setPieceSpot.y * 0.35, 6, 58);
        }
      }

      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      const spd = Math.min(0.45, d * 0.14);
      if (d > 0.2) {
        p.vx = (dx / d) * spd;
        p.vy = (dy / d) * spd;
        p.x += p.vx;
        p.y += p.vy;
        p.facingAngle = Math.atan2(sim.setPieceSpot.y - p.y, sim.setPieceSpot.x - p.x);
        p.actionAnim = 'RUN';
        p.animPhase += 0.18;
      }
    });

    if (sim.phaseTimer <= 0 && taker) {
      const eff = getEffectiveAgentFactor(taker);
      const sideClub = sim.setPieceSide === 'HOME' ? homeClub : awayClub;
      const oppClub = sim.setPieceSide === 'HOME' ? awayClub : homeClub;
      const setTactics = sim.setPieceSide === 'HOME' ? sim.homeTactics : sim.awayTactics;
      const mates = activePlayers.filter(
        (p) => p.side === sim.setPieceSide && p.playerId !== taker.playerId && p.role !== 'GK'
      );

      sound = 'kick';
      taker.actionAnim = 'PASS';
      taker.actionAnimTimer = 18;

      if (sim.phase === 'KICKOFF' || sim.phase === 'THROW_IN' || sim.phase === 'GOAL_KICK' || sim.phase === 'OFFSIDE') {
        const target =
          sim.phase === 'GOAL_KICK'
            ? (setTactics.holdMatch || setTactics.style === 'Posse de Bola'
                ? mates.find((m) => m.slotTag === 'CB' || m.slotTag === 'FB' || m.slotTag === 'DM')
                : mates.find((m) => m.slotTag === 'DM' || m.slotTag === 'CM' || m.slotTag === 'ST')) || mates[0]
            : [...mates].sort(
                (a, b) => Math.hypot(a.x - taker.x, a.y - taker.y) - Math.hypot(b.x - taker.x, b.y - taker.y)
              )[0];

        if (target) {
          const err = (1 - (taker.passing / 100) * eff) * 4.2;
          const tx = target.x + (Math.random() - 0.5) * err;
          const ty = target.y + (Math.random() - 0.5) * err;
          const dx = tx - ball.x;
          const dy = ty - ball.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const isLoftedGK = sim.phase === 'GOAL_KICK' && d > 28;
          const spd = isLoftedGK ? 1.4 : 0.98;
          ball.vx = (dx / d) * spd;
          ball.vy = (dy / d) * spd;
          ball.vz = isLoftedGK ? 0.24 : 0;
          ball.z = 0;
          ball.mode = isLoftedGK ? 'LONG_PASS' : 'PASS';
          ball.passTargetId = target.playerId;
          ball.carrierId = null;
          ball.lastTouchSide = sim.setPieceSide;
          ball.lastTouchId = taker.playerId;
          if (sim.setPieceSide === 'HOME') sim.stats.passesHome = (sim.stats.passesHome || 0) + 1;
          else sim.stats.passesAway = (sim.stats.passesAway || 0) + 1;
        }
        sim.phase = 'OPEN_PLAY';
        sim.homeTeamPhase = sim.setPieceSide === 'HOME' ? 'ATTACK_BUILD' : 'DEFENSE_ORGANIZED';
        sim.awayTeamPhase = sim.setPieceSide === 'AWAY' ? 'ATTACK_BUILD' : 'DEFENSE_ORGANIZED';
        sim.carrierProtectionTicks = 80;
        sim.phaseLabel = setTactics.holdMatch ? 'Segurando o Jogo' : 'Bola Rolando';
      } else if (sim.phase === 'CORNER') {
        const boxTargetX = sim.setPieceSide === 'HOME' ? 89 + Math.random() * 4 : 11 - Math.random() * 4;
        const boxTargetY = 26 + Math.random() * 12;
        const dx = boxTargetX - ball.x;
        const dy = boxTargetY - ball.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        ball.vx = (dx / d) * 1.32;
        ball.vy = (dy / d) * 1.32;
        ball.vz = 0.22;
        ball.mode = 'CROSS';
        ball.carrierId = null;
        ball.lastTouchSide = sim.setPieceSide;
        ball.lastTouchId = taker.playerId;
        ball.assistCandidateId = taker.playerId;
        sim.phase = 'OPEN_PLAY';
        sim.carrierProtectionTicks = 30;
        sim.phaseLabel = 'Cruzamento na Área!';
        pushEvent({
          minute: sim.minute,
          type: 'CHANCE',
          clubId: sideClub.id,
          playerName: taker.name,
          detail: `Escanteio para o ${sideClub.shortName}! ${taker.name} levanta na área.`,
        });
      } else if (sim.phase === 'FREE_KICK') {
        const goalX = sim.setPieceSide === 'HOME' ? 99 : 1;
        const distToGoal = Math.hypot(goalX - ball.x, 32 - ball.y);
        if (distToGoal < 33 && !setTactics.holdMatch) {
          taker.actionAnim = 'SHOOT';
          if (sim.setPieceSide === 'HOME') sim.stats.shotsHome += 1;
          else sim.stats.shotsAway += 1;

          const aimY = 25.5 + Math.random() * 13;
          const dx = goalX - ball.x;
          const dy = aimY - ball.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          ball.vx = (dx / d) * 2.1;
          ball.vy = (dy / d) * 2.1;
          ball.vz = 0.14;
          ball.mode = 'SHOT';
          ball.shotSide = sim.setPieceSide;
          ball.shotResolved = false;
          ball.carrierId = null;
          ball.lastTouchSide = sim.setPieceSide;
          ball.lastTouchId = taker.playerId;
          sim.phase = 'OPEN_PLAY';
          sim.phaseLabel = 'Cobrança Direta!';
          pushEvent({
            minute: sim.minute,
            type: 'CHANCE',
            clubId: sideClub.id,
            playerName: taker.name,
            detail: `Falta perigosa! ${taker.name} (${sideClub.shortName}) bate por cima da barreira!`,
          });
        } else {
          const target =
            mates.find((m) => (sim.setPieceSide === 'HOME' ? m.x > ball.x - 6 : m.x < ball.x + 6)) || mates[0];
          if (target) {
            const dx = target.x - ball.x;
            const dy = target.y - ball.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            ball.vx = (dx / d) * 1.2;
            ball.vy = (dy / d) * 1.2;
            ball.vz = d > 25 ? 0.18 : 0;
            ball.mode = d > 25 ? 'LONG_PASS' : 'PASS';
            ball.passTargetId = target.playerId;
            ball.carrierId = null;
            ball.lastTouchSide = sim.setPieceSide;
            ball.lastTouchId = taker.playerId;
            if (sim.setPieceSide === 'HOME') sim.stats.passesHome = (sim.stats.passesHome || 0) + 1;
            else sim.stats.passesAway = (sim.stats.passesAway || 0) + 1;
          }
          sim.phase = 'OPEN_PLAY';
          sim.carrierProtectionTicks = 70;
          sim.phaseLabel = 'Bola Rolando';
        }
      } else if (sim.phase === 'PENALTY') {
        taker.actionAnim = 'SHOOT';
        const penGoalX = sim.setPieceSide === 'HOME' ? 99 : 1;
        const oppGK = activePlayers.find((p) => p.side !== sim.setPieceSide && p.role === 'GK');
        if (sim.setPieceSide === 'HOME') {
          sim.stats.shotsHome += 1;
          sim.stats.onTargetHome += 1;
        } else {
          sim.stats.shotsAway += 1;
          sim.stats.onTargetAway += 1;
        }

        const cornerY = Math.random() < 0.5 ? 27.2 : 36.8;
        const gkSkill = oppGK ? (oppGK.overall / 100) * getEffectiveAgentFactor(oppGK) : 0.72;
        const takerSkill = (taker.shooting / 100) * eff;
        const roll = Math.random();

        if (roll < 0.76 + (takerSkill - gkSkill) * 0.15) {
          if (oppGK) oppGK.diveOffset = cornerY < 32 ? 4 : -4;
          awardGoal(sim.setPieceSide, taker, undefined, true);
        } else if (roll < 0.91) {
          if (oppGK) oppGK.diveOffset = cornerY < 32 ? -5 : 5;
          sim.fx.push({ x: penGoalX, y: 32, text: 'DEFENDEU!', color: '#38BDF8', ttl: 80 });
          pushEvent({
            minute: sim.minute,
            type: 'SAVE',
            clubId: oppClub.id,
            playerName: oppGK?.name || 'Goleiro',
            detail: `PEGOU! ${oppGK?.name || 'O goleiro'} defende o pênalti de ${taker.name}!`,
          });
          triggerSetPiece(
            sim,
            'CORNER',
            sim.setPieceSide,
            sim.setPieceSide === 'HOME' ? 98.5 : 1.5,
            cornerY < 32 ? 1.8 : 62.2,
            'Escanteio!'
          );
        } else {
          sound = 'post';
          sim.fx.push({ x: penGoalX, y: cornerY, text: 'NA TRAVE!', color: '#FB923C', ttl: 75 });
          pushEvent({
            minute: sim.minute,
            type: 'CHANCE',
            clubId: sideClub.id,
            playerName: taker.name,
            detail: `NA TRAVE! ${taker.name} acerta o travessão na cobrança de pênalti!`,
          });
          ball.vx = sim.setPieceSide === 'HOME' ? -0.9 : 0.9;
          ball.vy = (Math.random() - 0.5) * 0.8;
          ball.mode = 'CLEARANCE';
          sim.phase = 'OPEN_PLAY';
          sim.phaseLabel = 'Bola Rolando';
        }
      }
    }
  }

  // --- PHASE C: OPEN PLAY ---
  else {
    // Update Team Phases dynamically
    if (sim.possessionSide === 'HOME') {
      sim.homePossFrames += 1;
      sim.homeTeamPhase =
        sim.transitionTimerHome > 0
          ? 'TRANSITION_ATTACK'
          : sim.ball.x > 66
          ? 'ATTACK_FINAL'
          : 'ATTACK_BUILD';
      sim.awayTeamPhase =
        sim.transitionTimerAway > 0 ? 'TRANSITION_DEFENSE' : 'DEFENSE_ORGANIZED';
    } else {
      sim.awayPossFrames += 1;
      sim.awayTeamPhase =
        sim.transitionTimerAway > 0
          ? 'TRANSITION_ATTACK'
          : sim.ball.x < 34
          ? 'ATTACK_FINAL'
          : 'ATTACK_BUILD';
      sim.homeTeamPhase =
        sim.transitionTimerHome > 0 ? 'TRANSITION_DEFENSE' : 'DEFENSE_ORGANIZED';
    }

    sim.actionDecisionTicks = Math.max(0, sim.actionDecisionTicks - 1);
    const carrier = activePlayers.find((p) => p.playerId === ball.carrierId) || null;

    if (!carrier) {
      // BALL IN FLIGHT (PASS, LONG_PASS, CROSS, SHOT, CLEARANCE)
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.z = Math.max(0, ball.z + ball.vz);
      if (ball.z > 0) ball.vz -= 0.011;
      else ball.vz = 0;

      const friction = ball.mode === 'SHOT' ? 0.988 : ball.z > 0.2 ? 0.993 : 0.986;
      ball.vx *= friction;
      ball.vy *= friction;
      ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (ball.trail.length > 12) ball.trail.shift();

      const inGoalY = ball.y >= 25.5 && ball.y <= 38.5;
      const nearPostY = (ball.y >= 24.0 && ball.y < 25.5) || (ball.y > 38.5 && ball.y <= 40.0);

      // Endline / Goal check
      if (ball.x >= 97.4 || ball.x <= 2.6) {
        const defendingSide: 'HOME' | 'AWAY' = ball.x >= 97.4 ? 'AWAY' : 'HOME';
        const attackingSide: 'HOME' | 'AWAY' = defendingSide === 'AWAY' ? 'HOME' : 'AWAY';
        const oppGK = activePlayers.find((p) => p.side === defendingSide && p.role === 'GK');
        const shooter = activePlayers.find((p) => p.playerId === ball.lastTouchId) || null;
        const assistPl = activePlayers.find((p) => p.playerId === ball.assistCandidateId);

        if (ball.mode === 'SHOT' && inGoalY && !ball.shotResolved) {
          ball.shotResolved = true;
          const atkEff = attackingSide === 'HOME' ? hStyleEff : aStyleEff;
          const defEff = defendingSide === 'HOME' ? hStyleEff : aStyleEff;
          const matchup = attackingSide === 'HOME' ? hMatchup : aMatchup;

          const shooterSkill = shooter
            ? ((shooter.shooting * 0.65 + shooter.overall * 0.35) / 100) * getEffectiveAgentFactor(shooter)
            : 0.74;
          const gkSkill = oppGK ? (oppGK.overall / 100) * getEffectiveAgentFactor(oppGK) : 0.75;

          if (attackingSide === 'HOME') sim.stats.onTargetHome += 1;
          else sim.stats.onTargetAway += 1;

          // Realistic conversion rate (produces natural 0-4 goal matches)
          const goalProb = clamp(
            0.28 +
              (shooterSkill - gkSkill) * 0.34 +
              (atkEff.attackMod * matchup - defEff.defenseMod) * 0.12,
            0.14,
            0.5
          );

          if (oppGK) {
            oppGK.diveOffset = ball.y < oppGK.y ? -4.5 : 4.5;
            oppGK.actionAnim = 'DIVE';
            oppGK.actionAnimTimer = 24;
          }

          if (Math.random() < goalProb) {
            awardGoal(
              attackingSide,
              shooter,
              assistPl && assistPl.playerId !== shooter?.playerId ? assistPl.name : undefined
            );
          } else {
            const defClub = defendingSide === 'HOME' ? homeClub : awayClub;
            sim.fx.push({
              x: defendingSide === 'AWAY' ? 93 : 7,
              y: ball.y,
              text: 'DEFENDEU!',
              color: '#38BDF8',
              ttl: 65,
            });
            sound = 'kick';
            pushEvent({
              minute: sim.minute,
              type: 'SAVE',
              clubId: defClub.id,
              playerName: oppGK?.name || 'Goleiro',
              detail: `DEFESA! ${oppGK?.name || 'Goleiro'} evita o gol do ${
                attackingSide === 'HOME' ? homeClub.shortName : awayClub.shortName
              }!`,
            });

            const saveRoll = Math.random();
            if (saveRoll < 0.48) {
              // Parry out for corner
              if (attackingSide === 'HOME') sim.stats.cornersHome += 1;
              else sim.stats.cornersAway += 1;
              triggerSetPiece(
                sim,
                'CORNER',
                attackingSide,
                attackingSide === 'HOME' ? 98.5 : 1.5,
                ball.y < 32 ? 1.8 : 62.2,
                'Escanteio!'
              );
            } else if (saveRoll < 0.85 && oppGK) {
              // Clean catch by GK -> distributes to teammates!
              ball.carrierId = oppGK.playerId;
              ball.lastTouchSide = oppGK.side;
              ball.lastTouchId = oppGK.playerId;
              ball.assistCandidateId = null;
              ball.passTargetId = null;
              ball.mode = 'DRIBBLE';
              ball.z = 0;
              ball.vx = 0;
              ball.vy = 0;
              ball.trail = [];
              sim.possessionSide = oppGK.side;
              sim.carrierProtectionTicks = 120;
              sim.actionDecisionTicks = 44;
              sim.phaseLabel = 'Goleiro Encaixa';
            } else {
              triggerSetPiece(
                sim,
                'GOAL_KICK',
                defendingSide,
                defendingSide === 'HOME' ? 5.5 : 94.5,
                32,
                'Tiro de Meta'
              );
            }
          }
        } else if (ball.mode === 'SHOT' && nearPostY && !ball.shotResolved) {
          ball.shotResolved = true;
          sound = 'post';
          const atkClub = attackingSide === 'HOME' ? homeClub : awayClub;
          sim.fx.push({ x: ball.x > 50 ? 94 : 6, y: ball.y, text: 'NA TRAVE!', color: '#FB923C', ttl: 70 });
          pushEvent({
            minute: sim.minute,
            type: 'CHANCE',
            clubId: atkClub.id,
            playerName: shooter?.name || atkClub.shortName,
            detail: `NA TRAVE! ${shooter?.name || atkClub.shortName} carimba o poste!`,
          });
          ball.vx = ball.x > 50 ? -0.9 : 0.9;
          ball.vy = (32 - ball.y) * 0.08 + (Math.random() - 0.5) * 0.5;
          ball.mode = 'CLEARANCE';
          ball.x = clamp(ball.x, 4, 96);
        } else if (ball.x >= 99.4 || ball.x <= 0.6) {
          const defSide: 'HOME' | 'AWAY' = ball.x >= 99.4 ? 'AWAY' : 'HOME';
          const atkSide: 'HOME' | 'AWAY' = defSide === 'AWAY' ? 'HOME' : 'AWAY';
          if (ball.lastTouchSide === defSide) {
            if (atkSide === 'HOME') sim.stats.cornersHome += 1;
            else sim.stats.cornersAway += 1;
            triggerSetPiece(
              sim,
              'CORNER',
              atkSide,
              atkSide === 'HOME' ? 98.5 : 1.5,
              ball.y < 32 ? 1.8 : 62.2,
              'Escanteio!'
            );
          } else {
            triggerSetPiece(
              sim,
              'GOAL_KICK',
              defSide,
              defSide === 'HOME' ? 5.5 : 94.5,
              32,
              'Tiro de Meta'
            );
          }
        }
      }

      // Sideline check -> Throw-in
      if (sim.phase === 'OPEN_PLAY' && (ball.y <= 0.7 || ball.y >= 63.3)) {
        const throwSide: 'HOME' | 'AWAY' = ball.lastTouchSide === 'HOME' ? 'AWAY' : 'HOME';
        if (throwSide === 'HOME') sim.stats.throwInsHome = (sim.stats.throwInsHome || 0) + 1;
        else sim.stats.throwInsAway = (sim.stats.throwInsAway || 0) + 1;
        triggerSetPiece(
          sim,
          'THROW_IN',
          throwSide,
          clamp(ball.x, 6, 94),
          ball.y <= 0.7 ? 1.2 : 62.8,
          'Lateral'
        );
      }

      // Ball Reception / Interception in flight (when low enough to control)
      if (sim.phase === 'OPEN_PLAY' && !ball.carrierId && ball.z < 1.35) {
        const speed = Math.hypot(ball.vx, ball.vy);
        let receiver: MatchAgent | null = null;
        let bestScoreDist = 999;

        for (const pl of activePlayers) {
          if (sim.carrierProtectionTicks > 15 && pl.playerId === ball.lastTouchId) continue;
          const d = Math.hypot(pl.x - ball.x, pl.y - ball.y);
          const isMate = pl.side === ball.lastTouchSide;
          // Teammate receives smoothly within 3.0u; opponent needs tighter intercept within 1.85u
          const maxReach = ball.mode === 'SHOT' ? (isMate ? 1.4 : 2.1) : isMate ? 3.1 : 1.85;
          if (d <= maxReach || (speed < 0.22 && d < 4.8)) {
            if (d < bestScoreDist) {
              bestScoreDist = d;
              receiver = pl;
            }
          }
        }

        if (receiver) {
          // Interception probability check for opponents on crisp passes
          const isInterception =
            receiver.side !== ball.lastTouchSide && (ball.mode === 'PASS' || ball.mode === 'LONG_PASS');
          if (isInterception) {
            const interceptChance = clamp(
              0.24 + (receiver.positioning / 100) * 0.28 * getEffectiveAgentFactor(receiver),
              0.18,
              0.55
            );
            if (Math.random() > interceptChance) {
              receiver = null;
            }
          }

          if (receiver) {
            // Offside check on forward passes to strikers/wingers
            if (
              (ball.mode === 'PASS' || ball.mode === 'LONG_PASS') &&
              ball.lastTouchSide === receiver.side &&
              (receiver.role === 'ATT' || receiver.slotTag === 'WG')
            ) {
              const oppDefs = activePlayers.filter((p) => p.side !== receiver!.side && p.role !== 'GK');
              const lastDefX =
                receiver.side === 'HOME'
                  ? Math.max(...oppDefs.map((d) => d.x), 50)
                  : Math.min(...oppDefs.map((d) => d.x), 50);
              const isOffside =
                receiver.side === 'HOME'
                  ? receiver.x > Math.max(58, lastDefX + 2.8)
                  : receiver.x < Math.min(42, lastDefX - 2.8);
              if (isOffside && Math.random() < 0.34) {
                const oppSide = receiver.side === 'HOME' ? 'AWAY' : 'HOME';
                if (receiver.side === 'HOME') sim.stats.offsidesHome += 1;
                else sim.stats.offsidesAway += 1;
                sim.fx.push({ x: receiver.x, y: receiver.y - 3, text: 'IMPEDIMENTO!', color: '#FBBF24', ttl: 70 });
                const atkClub = receiver.side === 'HOME' ? homeClub : awayClub;
                pushEvent({
                  minute: sim.minute,
                  type: 'CHANCE',
                  clubId: atkClub.id,
                  playerName: receiver.name,
                  detail: `Impedimento marcado para ${receiver.name} (${atkClub.shortName}).`,
                });
                triggerSetPiece(
                  sim,
                  'OFFSIDE',
                  oppSide,
                  clamp(receiver.x, 12, 88),
                  clamp(receiver.y, 6, 58),
                  'Impedimento'
                );
              }
            }

            if (sim.phase === 'OPEN_PLAY') {
              // First-time header / volley from a Cross!
              if (ball.mode === 'CROSS' && receiver.side === ball.lastTouchSide && Math.random() < 0.68) {
                const goalX = receiver.side === 'HOME' ? 99 : 1;
                if (receiver.side === 'HOME') sim.stats.shotsHome += 1;
                else sim.stats.shotsAway += 1;

                const aimY = 26 + Math.random() * 12;
                const dx = goalX - receiver.x;
                const dy = aimY - receiver.y;
                const d = Math.max(1, Math.hypot(dx, dy));
                ball.vx = (dx / d) * 2.2;
                ball.vy = (dy / d) * 2.2;
                ball.vz = 0.08;
                ball.mode = 'SHOT';
                ball.shotSide = receiver.side;
                ball.shotResolved = false;
                ball.carrierId = null;
                ball.lastTouchId = receiver.playerId;
                ball.lastTouchSide = receiver.side;
                receiver.actionAnim = 'SHOOT';
                receiver.actionAnimTimer = 18;
                sim.fx.push({ x: receiver.x, y: receiver.y - 2, text: 'CABEÇADA!', color: '#FDE047', ttl: 45 });
                sound = 'kick';
              } else {
                // Player controls the ball!
                const changedPossession = receiver.side !== sim.possessionSide;
                if (changedPossession) {
                  sim.recentTurnoverTicks.push(sim.tick);
                  if (receiver.side === 'HOME') {
                    sim.transitionTimerHome = 210;
                    sim.transitionTimerAway = 160;
                  } else {
                    sim.transitionTimerAway = 210;
                    sim.transitionTimerHome = 160;
                  }
                } else if (ball.mode === 'PASS' || ball.mode === 'LONG_PASS') {
                  if (receiver.side === 'HOME') {
                    sim.stats.passesCompletedHome = (sim.stats.passesCompletedHome || 0) + 1;
                  } else {
                    sim.stats.passesCompletedAway = (sim.stats.passesCompletedAway || 0) + 1;
                  }
                }

                ball.carrierId = receiver.playerId;
                if (receiver.side === ball.lastTouchSide && ball.lastTouchId !== receiver.playerId) {
                  ball.assistCandidateId = ball.lastTouchId;
                } else {
                  ball.assistCandidateId = null;
                }
                ball.lastTouchSide = receiver.side;
                ball.lastTouchId = receiver.playerId;
                ball.passTargetId = null;
                ball.z = 0;
                ball.vz = 0;
                ball.mode = 'DRIBBLE';
                ball.trail = [];
                sim.possessionSide = receiver.side;
                // Short first-touch protection (~0.5s) on pass receive; longer (~1.8s) on interception!
                sim.carrierProtectionTicks = changedPossession ? 95 : 28;

                const recTactics = receiver.side === 'HOME' ? sim.homeTactics : sim.awayTactics;
                const recEff = receiver.side === 'HOME' ? hStyleEff : aStyleEff;
                const baseHoldTicks = recTactics.holdMatch
                  ? 68 + Math.floor(Math.random() * 40)
                  : receiver.role === 'GK'
                  ? 42
                  : Math.round((40 + Math.random() * 32) / recEff.tempoBoost);
                sim.actionDecisionTicks = baseHoldTicks;
                sim.phaseLabel = recTactics.holdMatch
                  ? `Segurando (${receiver.side === 'HOME' ? homeClub.shortName : awayClub.shortName})`
                  : sim.transitionTimerHome > 0 || sim.transitionTimerAway > 0
                  ? 'Transição Rápida!'
                  : 'Bola Rolando';
              }
            }
          }
        }
      }
    } else {
      // CARRIER HAS THE BALL: REALISTIC SPACE DRIBBLING, TACKLE WITH 3-6s DELAY & WEIGHTED DECISION
      const isHome = carrier.side === 'HOME';
      const tactics = isHome ? sim.homeTactics : sim.awayTactics;
      const oppTactics = isHome ? sim.awayTactics : sim.homeTactics;
      const styleEff = isHome ? hStyleEff : aStyleEff;
      const oppStyleEff = isHome ? aStyleEff : hStyleEff;
      const carrierEff = getEffectiveAgentFactor(carrier);
      const goalX = isHome ? 98.5 : 1.5;
      const distToGoal = Math.hypot(goalX - carrier.x, 32 - carrier.y);
      const carrierProg = isHome ? carrier.x / 100 : (100 - carrier.x) / 100;
      const teamPhase = isHome ? sim.homeTeamPhase : sim.awayTeamPhase;

      const opps = activePlayers.filter((p) => p.side !== carrier.side && p.role !== 'GK');
      let nearestOpp: MatchAgent | null = null;
      let minOppDist = 999;
      for (const opp of opps) {
        const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
        if (d < minOppDist) {
          minOppDist = d;
          nearestOpp = opp;
        }
      }

      // Role-specific carrier movement (CBs & GKs DO NOT sprint down the pitch like strikers!)
      let targetX = carrier.x;
      let targetY = carrier.y;
      if (carrier.slotTag === 'GOL') {
        targetX = isHome ? 7.5 : 92.5;
        targetY = 32;
      } else if (tactics.holdMatch) {
        // Holding match: stay calm in safe pocket, shield away from nearest opponent
        targetX = carrier.x + (isHome ? 2.5 : -2.5);
        targetY = carrier.y;
      } else if (carrier.slotTag === 'CB') {
        targetX = isHome ? Math.min(46, carrier.x + 6) : Math.max(54, carrier.x - 6);
        targetY = carrier.baseY;
      } else if (carrier.slotTag === 'DM') {
        targetX = isHome ? Math.min(60, carrier.x + 8) : Math.max(40, carrier.x - 8);
        targetY = 32 + (carrier.baseY - 32) * 0.6;
      } else if (carrier.slotTag === 'FB') {
        targetX = isHome ? Math.min(82, carrier.x + 11) : Math.max(18, carrier.x - 11);
        targetY = carrier.flank === 'LEFT' ? 8 : 56;
      } else if (carrier.slotTag === 'WG') {
        targetX = isHome ? Math.min(90, carrier.x + 14) : Math.max(10, carrier.x - 14);
        targetY =
          tactics.instructions.wingers === 'Por Dentro'
            ? carrier.flank === 'LEFT'
              ? 22
              : 42
            : carrier.flank === 'LEFT'
            ? 7.5
            : 56.5;
      } else {
        targetX = isHome ? Math.min(91, carrier.x + 13) : Math.max(9, carrier.x - 13);
        targetY = 32 + (carrier.baseY - 32) * 0.45;
      }

      if (nearestOpp && minOppDist < 9) {
        targetY += carrier.y - nearestOpp.y >= 0 ? 5.5 : -5.5;
        if (tactics.holdMatch || carrier.slotTag === 'CB') {
          targetX += isHome ? -4 : 4;
        }
      }

      const dx = targetX - carrier.x;
      const dy = targetY - carrier.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const baseDribbleSpd =
        carrier.slotTag === 'GOL'
          ? 0.08
          : tactics.holdMatch
          ? 0.11
          : 0.145 + (carrier.pace / 100) * 0.08;
      const dribbleSpd = baseDribbleSpd * carrierEff;
      carrier.vx = (dx / d) * dribbleSpd;
      carrier.vy = (dy / d) * dribbleSpd;
      carrier.facingAngle = Math.atan2(dy, dx);
      carrier.actionAnim = 'RUN';
      ball.x = carrier.x + Math.cos(carrier.facingAngle) * 1.4;
      ball.y = carrier.y + Math.sin(carrier.facingAngle) * 1.4;
      ball.z = 0;
      ball.trail = [];

      // Immediate safety pass trigger if tightly pressed and protection expired
      if (minOppDist < 3.4 && sim.carrierProtectionTicks < 10 && sim.actionDecisionTicks > 18) {
        sim.actionDecisionTicks = 16;
      }

      // CALCULATED TACKLE DUEL WITH 3-6 SECOND COOLDOWN & TURNOVER LIMITER
      const tooManyRecentTurnovers = sim.recentTurnoverTicks.length >= 3;
      if (
        sim.carrierProtectionTicks === 0 &&
        !tooManyRecentTurnovers &&
        carrier.role !== 'GK' &&
        nearestOpp &&
        nearestOpp.tackleCooldownTicks === 0 &&
        minOppDist < 3.0
      ) {
        const oppEff = getEffectiveAgentFactor(nearestOpp);
        const defPower =
          ((nearestOpp.defending * 0.55 + nearestOpp.physical * 0.25 + nearestOpp.positioning * 0.2) /
            100) *
          oppEff;
        const attPower =
          ((carrier.dribbling * 0.5 + carrier.physical * 0.25 + carrier.pace * 0.25) / 100) *
          carrierEff;
        const pressBonus =
          oppTactics.instructions.marking === 'Pressão' || oppTactics.quickOrder === 'PRESS_MORE'
            ? 0.05
            : 0;
        const holdShield = tactics.holdMatch ? -0.07 : 0;

        // Roll duel outcome once, then enforce mandatory 3-6s cooldown on loser!
        const winRoll = Math.random();
        const defWinThreshold = clamp(
          0.26 + (defPower - attPower) * 0.28 + pressBonus + holdShield,
          0.14,
          0.42
        );
        const looseBallThreshold = defWinThreshold + 0.13;
        const foulThreshold = looseBallThreshold + 0.11 * oppStyleEff.base.cardRisk;
        const clearOutThreshold = foulThreshold + 0.06;

        const oppClub = nearestOpp.side === 'HOME' ? homeClub : awayClub;
        const carClub = carrier.side === 'HOME' ? homeClub : awayClub;
        nearestOpp.actionAnim = 'TACKLE';
        nearestOpp.actionAnimTimer = 20;

        if (winRoll < defWinThreshold) {
          // 1) Defender wins possession cleanly -> former carrier gets 3.5-6s tackle cooldown!
          carrier.tackleCooldownTicks = 210 + Math.floor(Math.random() * 150);
          carrier.actionAnim = 'FALL';
          carrier.actionAnimTimer = 24;
          sim.recentTurnoverTicks.push(sim.tick);

          if (nearestOpp.side === 'HOME') {
            sim.stats.tacklesHome = (sim.stats.tacklesHome || 0) + 1;
            sim.transitionTimerHome = 220;
            sim.transitionTimerAway = 170;
          } else {
            sim.stats.tacklesAway = (sim.stats.tacklesAway || 0) + 1;
            sim.transitionTimerAway = 220;
            sim.transitionTimerHome = 170;
          }

          ball.carrierId = nearestOpp.playerId;
          ball.lastTouchSide = nearestOpp.side;
          ball.lastTouchId = nearestOpp.playerId;
          ball.assistCandidateId = null;
          sim.possessionSide = nearestOpp.side;
          sim.carrierProtectionTicks = 115; // ~1.9s protection for new ball-winner!
          sim.actionDecisionTicks = 28;
          sim.fx.push({ x: nearestOpp.x, y: nearestOpp.y - 2, text: 'DESARME!', color: '#34D399', ttl: 40 });
          sound = 'kick';
        } else if (winRoll < looseBallThreshold) {
          // 2) Loose ball deflection -> both dueling players get 3-4s cooldown
          carrier.tackleCooldownTicks = 190;
          nearestOpp.tackleCooldownTicks = 210;
          ball.carrierId = null;
          ball.vx = (Math.random() - 0.5) * 1.1;
          ball.vy = (Math.random() - 0.5) * 1.1;
          ball.mode = 'CLEARANCE';
          sim.carrierProtectionTicks = 45;
          sound = 'kick';
        } else if (winRoll < foulThreshold) {
          // 3) Foul / Card / Penalty!
          nearestOpp.tackleCooldownTicks = 240;
          if (nearestOpp.side === 'HOME') sim.stats.foulsHome += 1;
          else sim.stats.foulsAway += 1;

          const inBox =
            (carrier.side === 'HOME' && carrier.x >= 83 && carrier.y >= 13 && carrier.y <= 51) ||
            (carrier.side === 'AWAY' && carrier.x <= 17 && carrier.y >= 13 && carrier.y <= 51);

          if (Math.random() < 0.28 * oppStyleEff.base.cardRisk) {
            if (nearestOpp.yellowCard) {
              nearestOpp.redCard = true;
              sim.playerReds[nearestOpp.playerId] = true;
              sim.referee.cardPopup = { color: 'RED', ttl: 135 };
              sim.fx.push({ x: nearestOpp.x, y: nearestOpp.y - 3, text: 'VERMELHO!', color: '#EF4444', ttl: 75 });
              pushEvent({
                minute: sim.minute,
                type: 'RED',
                clubId: oppClub.id,
                playerId: nearestOpp.playerId,
                playerName: nearestOpp.name,
                detail: `EXPULSO! Cartão vermelho para ${nearestOpp.name} (${oppClub.shortName})!`,
              });
            } else {
              nearestOpp.yellowCard = true;
              sim.playerYellows[nearestOpp.playerId] = (sim.playerYellows[nearestOpp.playerId] || 0) + 1;
              sim.referee.cardPopup = { color: 'YELLOW', ttl: 135 };
              sim.fx.push({ x: nearestOpp.x, y: nearestOpp.y - 3, text: 'AMARELO', color: '#FACC15', ttl: 65 });
              pushEvent({
                minute: sim.minute,
                type: 'YELLOW',
                clubId: oppClub.id,
                playerId: nearestOpp.playerId,
                playerName: nearestOpp.name,
                detail: `Cartão amarelo para ${nearestOpp.name} (${oppClub.shortName}).`,
              });
            }
          }

          sound = 'whistle';
          if (inBox) {
            sim.fx.push({ x: carrier.x, y: carrier.y - 3, text: 'PÊNALTI!', color: '#FDE047', ttl: 85 });
            pushEvent({
              minute: sim.minute,
              type: 'CHANCE',
              clubId: carClub.id,
              playerName: carrier.name,
              detail: `PÊNALTI para o ${carClub.shortName}! ${nearestOpp.name} derruba ${carrier.name}!`,
            });
            triggerSetPiece(
              sim,
              'PENALTY',
              carrier.side,
              carrier.side === 'HOME' ? 88.5 : 11.5,
              32,
              'Pênalti!'
            );
          } else {
            sim.fx.push({ x: carrier.x, y: carrier.y - 2, text: 'FALTA!', color: '#F87171', ttl: 55 });
            pushEvent({
              minute: sim.minute,
              type: 'CHANCE',
              clubId: carClub.id,
              playerName: carrier.name,
              detail: `Falta marcada em ${carrier.name} (${carClub.shortName}).`,
            });
            triggerSetPiece(
              sim,
              'FREE_KICK',
              carrier.side,
              clamp(carrier.x, 8, 92),
              clamp(carrier.y, 5, 59),
              'Falta'
            );
          }
        } else if (winRoll < clearOutThreshold) {
          // 4) Ball poked out for Throw-in so play breathes naturally
          nearestOpp.tackleCooldownTicks = 210;
          if (carrier.side === 'HOME') sim.stats.throwInsHome = (sim.stats.throwInsHome || 0) + 1;
          else sim.stats.throwInsAway = (sim.stats.throwInsAway || 0) + 1;
          triggerSetPiece(
            sim,
            'THROW_IN',
            carrier.side,
            clamp(carrier.x, 6, 94),
            carrier.y < 32 ? 1.2 : 62.8,
            'Lateral'
          );
        } else {
          // 5) Carrier beats the defender -> defender gets 3.5-5.5s cooldown & carrier keeps moving/passes!
          nearestOpp.tackleCooldownTicks = 210 + Math.floor(Math.random() * 120);
          sim.carrierProtectionTicks = 75;
          sim.fx.push({ x: carrier.x, y: carrier.y - 2, text: 'DRIBLE!', color: '#A7F3D0', ttl: 32 });
        }
      }

      // WEIGHTED BUILD-UP DECISION (Pass, Backpass, Switch, Cross, Dribble or Real Shot)
      if (sim.phase === 'OPEN_PLAY' && sim.actionDecisionTicks <= 0 && ball.carrierId === carrier.playerId) {
        const centralAngle = Math.abs(carrier.y - 32);
        const inBoxShoot =
          carrier.role !== 'GK' &&
          carrierProg > 0.77 &&
          distToGoal < (centralAngle < 15 ? 23 : 16) &&
          (!tactics.holdMatch || (distToGoal < 12.5 && minOppDist > 3.5));

        const rareLongShot =
          !tactics.holdMatch &&
          carrier.role !== 'GK' &&
          carrier.shooting >= 74 &&
          carrierProg > 0.68 &&
          distToGoal < 30 &&
          centralAngle < 14 &&
          minOppDist > 4.2 &&
          Math.random() < 0.14;

        const onWingCross =
          !tactics.holdMatch &&
          carrier.role !== 'GK' &&
          carrierProg > 0.72 &&
          (carrier.y < 14.5 || carrier.y > 49.5);

        // A) Shot (Only when genuinely in shooting range & angle)
        if ((inBoxShoot && Math.random() < (tactics.holdMatch ? 0.35 : 0.62)) || rareLongShot) {
          carrier.actionAnim = 'SHOOT';
          carrier.actionAnimTimer = 20;
          if (isHome) sim.stats.shotsHome += 1;
          else sim.stats.shotsAway += 1;

          const scatter = (1 - (carrier.shooting / 100) * carrierEff) * 9.5;
          const aimY = 32 + (Math.random() - 0.5) * (8.5 + scatter);
          const sdx = goalX - ball.x;
          const sdy = aimY - ball.y;
          const sd = Math.max(1, Math.hypot(sdx, sdy));
          const shotSpd = 2.0 + carrierEff * 0.42;
          ball.vx = (sdx / sd) * shotSpd;
          ball.vy = (sdy / sd) * shotSpd;
          ball.vz = 0.08;
          ball.mode = 'SHOT';
          ball.shotSide = carrier.side;
          ball.shotResolved = false;
          ball.carrierId = null;
          ball.passTargetId = null;
          ball.lastTouchId = carrier.playerId;
          ball.lastTouchSide = carrier.side;
          sim.carrierProtectionTicks = 30;
          sound = 'kick';

          if (distToGoal > 22) {
            const cClub = isHome ? homeClub : awayClub;
            pushEvent({
              minute: sim.minute,
              type: 'CHANCE',
              clubId: cClub.id,
              playerName: carrier.name,
              detail: `Arriscou de fora! ${carrier.name} (${cClub.shortName}) finaliza buscando o canto!`,
            });
          }
        }
        // B) Cross from wide flank into the box
        else if (onWingCross && Math.random() < (tactics.quickOrder === 'USE_WINGS' ? 0.72 : 0.52)) {
          carrier.actionAnim = 'PASS';
          carrier.actionAnimTimer = 18;
          const boxX = isHome ? 88 + Math.random() * 4 : 12 - Math.random() * 4;
          const boxY = 25 + Math.random() * 14;
          const cdx = boxX - ball.x;
          const cdy = boxY - ball.y;
          const cd = Math.max(1, Math.hypot(cdx, cdy));
          ball.vx = (cdx / cd) * 1.36;
          ball.vy = (cdy / cd) * 1.36;
          ball.vz = 0.2;
          ball.mode = 'CROSS';
          ball.carrierId = null;
          ball.passTargetId = null;
          ball.lastTouchId = carrier.playerId;
          ball.lastTouchSide = carrier.side;
          ball.assistCandidateId = carrier.playerId;
          sim.carrierProtectionTicks = 30;
          sound = 'kick';
          sim.fx.push({ x: carrier.x, y: carrier.y - 2, text: 'CRUZAMENTO!', color: '#A7F3D0', ttl: 34 });
        }
        // C) Continue short dribble into open space (~18% if space ahead and not CB/GK and not holding)
        else if (
          !tactics.holdMatch &&
          carrier.role !== 'GK' &&
          carrier.slotTag !== 'CB' &&
          minOppDist > 6.5 &&
          carrierProg < 0.75 &&
          Math.random() < 0.18
        ) {
          sim.actionDecisionTicks = 36;
        }
        // D) Weighted Passing Network (GK -> CB -> FB/DM -> CM -> WG/ST, Backpasses, Switches!)
        else {
          const mates = activePlayers.filter((p) => p.side === carrier.side && p.playerId !== carrier.playerId);
          const preferLong =
            !tactics.holdMatch &&
            (tactics.style === 'Bola Longa' ||
              tactics.style === 'Contra-Ataque' ||
              tactics.quickOrder === 'COUNTER' ||
              teamPhase === 'TRANSITION_ATTACK');
          const preferSafe =
            tactics.holdMatch || tactics.style === 'Posse de Bola' || tactics.style === 'Equilibrado';

          const scoredMates = mates
            .map((m) => {
              const dist = Math.hypot(m.x - carrier.x, m.y - carrier.y);
              const fwdProgress = isHome ? m.x - carrier.x : carrier.x - m.x;

              let minLaneClear = 99;
              for (const opp of opps) {
                const segD = pointToSegmentDist(opp.x, opp.y, carrier.x, carrier.y, m.x, m.y);
                if (segD < minLaneClear) minLaneClear = segD;
              }
              const laneBonus = minLaneClear > 5.0 ? 28 : minLaneClear < 3.2 ? -48 : 6;

              let minOppToMate = 99;
              for (const opp of opps) {
                const md = Math.hypot(opp.x - m.x, opp.y - m.y);
                if (md < minOppToMate) minOppToMate = md;
              }
              const spaceBonus = Math.min(20, minOppToMate * 2.4);

              let stageBonus = 0;
              if (tactics.holdMatch) {
                // Holding match: circulate among GK, CB, FB, DM, CM safely and waste time!
                if (m.slotTag === 'CB' || m.slotTag === 'DM' || m.slotTag === 'FB' || m.slotTag === 'GOL') {
                  stageBonus += 28;
                }
                if (fwdProgress < 6 && minOppToMate > 5) stageBonus += 18;
                if (fwdProgress > 22) stageBonus -= 26;
              } else {
                if (carrierProg < 0.34) {
                  // Build out cleanly from defense -> FB/DM/CM (and allow CB-to-CB switches)
                  if (m.slotTag === 'CB' || m.slotTag === 'FB' || m.slotTag === 'DM') stageBonus += 20;
                  if (m.slotTag === 'CM') stageBonus += 14;
                  if (preferLong && (m.slotTag === 'ST' || m.slotTag === 'WG')) stageBonus += 18;
                  if (m.slotTag === 'ST' && !preferLong) stageBonus -= 18; // Prevent CB skipping midfield!
                } else if (carrierProg < 0.68) {
                  // Midfield circulation, triangles, and wing switches
                  if (m.slotTag === 'CM' || m.slotTag === 'DM' || m.slotTag === 'WG') stageBonus += 17;
                  if (m.slotTag === 'FB' && tactics.instructions.fullbacks === 'Ofensivo') stageBonus += 14;
                  if (Math.abs(m.y - carrier.y) > 22 && minOppToMate > 6) stageBonus += 20; // Switch flank!
                  if (tactics.quickOrder === 'USE_WINGS' && (m.slotTag === 'WG' || m.slotTag === 'FB')) {
                    stageBonus += 18;
                  }
                } else {
                  // Final third link-up & cutbacks
                  if (m.slotTag === 'ST' || m.slotTag === 'WG' || m.slotTag === 'CM') stageBonus += 18;
                  if (fwdProgress < 0 && minOppDist < 5.5) stageBonus += 15; // Backpass under pressure
                }

                // Allow GK backpass if pressed in own half
                if (m.role === 'GK') {
                  stageBonus += carrierProg < 0.36 && minOppDist < 6 ? 16 : -28;
                }
              }

              if (preferSafe && dist >= 8 && dist <= 24) stageBonus += 14;
              if (dist < 5.5) stageBonus -= 22;

              const score =
                (tactics.holdMatch ? -Math.abs(fwdProgress) * 0.3 : fwdProgress * (preferLong ? 0.9 : 0.42)) +
                laneBonus +
                spaceBonus +
                stageBonus +
                (carrier.vision / 100) * 6 +
                Math.random() * 11;

              return { mate: m, score, dist };
            })
            .sort((a, b) => b.score - a.score);

          const chosen = scoredMates[0]?.mate || mates[0];
          if (chosen) {
            carrier.actionAnim = 'PASS';
            carrier.actionAnimTimer = 16;
            const passAcc = ((carrier.passing * 0.7 + carrier.vision * 0.3) / 100) * carrierEff;
            const errMargin = (1 - passAcc) * (tactics.holdMatch ? 2.8 : 4.6);
            const leadX = chosen.x + chosen.vx * 4 + (Math.random() - 0.5) * errMargin;
            const leadY = chosen.y + chosen.vy * 4 + (Math.random() - 0.5) * errMargin;
            const pdx = leadX - ball.x;
            const pdy = leadY - ball.y;
            const pdist = Math.max(1, Math.hypot(pdx, pdy));
            const isLong = pdist > 28;
            const passSpd = clamp(pdist * 0.056, 1.05, 1.72);

            ball.vx = (pdx / pdist) * passSpd;
            ball.vy = (pdy / pdist) * passSpd;
            ball.vz = isLong ? 0.2 : 0;
            ball.mode = isLong ? 'LONG_PASS' : 'PASS';
            ball.passTargetId = chosen.playerId;
            ball.carrierId = null;
            ball.lastTouchId = carrier.playerId;
            ball.lastTouchSide = carrier.side;
            sim.carrierProtectionTicks = 28;
            if (isHome) sim.stats.passesHome = (sim.stats.passesHome || 0) + 1;
            else sim.stats.passesAway = (sim.stats.passesAway || 0) + 1;
            sound = 'kick';
          }
        }
      }
    }

    // MOVEMENT OF ALL 22 AGENTS (Constant motion, zero clumping, 1-2 pressers, off-ball runs)
    const pickPressers = (side: 'HOME' | 'AWAY') => {
      const tactics = side === 'HOME' ? sim.homeTactics : sim.awayTactics;
      const transDef = side === 'HOME' ? sim.transitionTimerHome > 0 : sim.transitionTimerAway > 0;
      const sorted = activePlayers
        .filter((pl) => pl.side === side && pl.role !== 'GK' && pl.tackleCooldownTicks === 0)
        .map((pl) => {
          const d = Math.hypot(pl.x - ball.x, pl.y - ball.y);
          const cbPenalty = pl.slotTag === 'CB' && d > 17 ? 16 : 0;
          return { pl, score: d + cbPenalty };
        })
        .sort((a, b) => a.score - b.score);

      const allowTwo =
        !transDef &&
        (tactics.instructions.marking === 'Pressão' ||
          tactics.quickOrder === 'PRESS_MORE' ||
          tactics.style === 'Pressão Alta' ||
          tactics.style === 'Gegenpress');

      return {
        primary: sorted[0]?.pl ?? null,
        secondary: allowTwo ? sorted[1]?.pl ?? null : null,
      };
    };

    const homePressers = pickPressers('HOME');
    const awayPressers = pickPressers('AWAY');

    sim.players.forEach((p, idx) => {
      if (p.redCard) return;

      if (ball.carrierId === p.playerId) {
        p.x = clamp(p.x + p.vx, 3.5, 96.5);
        p.y = clamp(p.y + p.vy, 2.5, 61.5);
        p.animPhase += 0.25;
        return;
      }

      const isHome = p.side === 'HOME';
      const tactics = isHome ? sim.homeTactics : sim.awayTactics;
      const styleEff = isHome ? hStyleEff : aStyleEff;
      const teamPhase = isHome ? sim.homeTeamPhase : sim.awayTeamPhase;
      const teamHasBall = sim.possessionSide === p.side;
      const eff = getEffectiveAgentFactor(p);

      const isReceiverTarget = ball.passTargetId === p.playerId && teamHasBall;
      const isPrimaryPresser =
        (isHome && homePressers.primary?.playerId === p.playerId) ||
        (!isHome && awayPressers.primary?.playerId === p.playerId);
      const isSecondaryPresser =
        (isHome && homePressers.secondary?.playerId === p.playerId) ||
        (!isHome && awayPressers.secondary?.playerId === p.playerId);

      let tx: number;
      let ty: number;

      if (isReceiverTarget || ((isPrimaryPresser || isSecondaryPresser) && (!teamHasBall || !ball.carrierId))) {
        if (isReceiverTarget && !ball.carrierId) {
          tx = ball.x + ball.vx * 4;
          ty = ball.y + ball.vy * 4;
        } else if (isSecondaryPresser && ball.carrierId) {
          // Cover passing lane slightly offset instead of colliding with primary presser
          tx = ball.x + (isHome ? -5 : 5);
          ty = ball.y + (p.y >= ball.y ? 5 : -5);
        } else {
          tx = ball.x + (teamHasBall ? 0 : isHome ? -1.4 : 1.4);
          ty = ball.y;
        }
      } else {
        const anchor = getTacticalAnchor(
          p,
          sim,
          tactics,
          teamPhase,
          teamHasBall,
          styleEff.attackMod,
          styleEff.defenseMod
        );
        tx = anchor.tx;
        ty = anchor.ty;

        if (p.role !== 'GK') {
          // Subtle constant off-ball adjustments so no player ever looks frozen
          tx += Math.sin(sim.tick * 0.035 + idx * 1.1) * 1.6;
          ty += Math.cos(sim.tick * 0.031 + idx * 1.4) * 1.6;
        }
      }

      // Soft anti-clumping repulsion between teammates
      if (p.role !== 'GK') {
        for (const mate of activePlayers) {
          if (mate.side !== p.side || mate.playerId === p.playerId || mate.role === 'GK') continue;
          const mdx = p.x - mate.x;
          const mdy = p.y - mate.y;
          const md = Math.hypot(mdx, mdy);
          if (md > 0.01 && md < 6.2) {
            const push = (6.2 - md) * 0.58;
            tx += (mdx / md) * push;
            ty += (mdy / md) * push;
          }
        }
      }

      tx = clamp(tx, 3.5, 96.5);
      ty = clamp(ty, 2.5, 61.5);

      const sprintBonus =
        teamPhase === 'TRANSITION_ATTACK' || teamPhase === 'TRANSITION_DEFENSE' || isPrimaryPresser
          ? 1.12
          : 1.0;
      const baseSpd =
        p.role === 'GK' ? 0.22 : (0.17 + (p.pace / 100) * 0.09) * sprintBonus;
      const maxSpd = baseSpd * eff;
      const ddx = tx - p.x;
      const ddy = ty - p.y;
      const dd = Math.hypot(ddx, ddy);

      if (dd > 0.14) {
        const step = Math.min(maxSpd, dd * 0.09);
        p.vx = (ddx / dd) * step;
        p.vy = (ddy / dd) * step;
        p.x += p.vx;
        p.y += p.vy;
        p.facingAngle = Math.atan2(ball.y - p.y, ball.x - p.x);
        p.actionAnim = 'RUN';
        p.animPhase += 0.13 + step * 0.72;
      } else {
        p.vx *= 0.75;
        p.vy *= 0.75;
        p.facingAngle = Math.atan2(ball.y - p.y, ball.x - p.x);
      }
    });
  }

  sim.fx = sim.fx
    .map((item) => ({ ...item, ttl: item.ttl - 1, y: item.y - 0.035 }))
    .filter((item) => item.ttl > 0);

  return { newEvents, sound, goalFlash, enteredHalftime, finishedMatch };
}

export function resumeSecondHalf(sim: MatchEngineState) {
  if (sim.phase !== 'HALFTIME') return;
  sim.half = 2;
  sim.minute = 45;
  sim.tick = 45 * sim.ticksPerMinute;
  // Players recover a small halftime breath (+8% stamina)
  sim.players.forEach((p) => {
    if (!p.redCard) p.stamina = Math.min(100, p.stamina + 8);
  });
  triggerSetPiece(sim, 'KICKOFF', 'AWAY', 50, 32, 'Início do 2º Tempo');
}

/**
 * Headless 90-minute match runner using the exact live engine for balance debugging & testing.
 */
export function runHeadlessTestMatch(homeClub: Club, awayClub: Club): {
  homeGoals: number;
  awayGoals: number;
  stats: MatchStats;
  eventsCount: number;
  yellowCards: number;
  redCards: number;
  keyEvents: MatchEvent[];
} {
  const sim = createMatchEngineState(homeClub, awayClub, 200);
  let guard = 0;
  while (sim.phase !== 'FULLTIME' && guard < 40000) {
    const res = stepMatchEngine(sim, homeClub, awayClub);
    if (res.enteredHalftime) {
      resumeSecondHalf(sim);
    }
    guard++;
  }

  return {
    homeGoals: sim.homeGoals,
    awayGoals: sim.awayGoals,
    stats: { ...sim.stats },
    eventsCount: sim.events.length,
    yellowCards: Object.values(sim.playerYellows).reduce((a, b) => a + b, 0),
    redCards: Object.values(sim.playerReds).filter(Boolean).length,
    keyEvents: sim.events.slice(0, 12),
  };
}

/**
 * 1-click visual preview helpers for testing Attack, Goal (+ Replay), and Corner scenes.
 */
export function setupDemoAttack(sim: MatchEngineState) {
  const homeMid = sim.players.find((p) => p.side === 'HOME' && !p.redCard && p.role === 'MID') ||
    sim.players.find((p) => p.side === 'HOME' && !p.redCard && p.role !== 'GK');
  const homeAtt = sim.players.find((p) => p.side === 'HOME' && !p.redCard && p.role === 'ATT') || homeMid;
  if (!homeMid) return;

  sim.players.forEach((p) => {
    if (p.redCard) return;
    if (p.role === 'GK') {
      p.x = p.side === 'HOME' ? 5 : 95;
      p.y = 32;
    } else if (p.side === 'HOME') {
      p.x = clamp(p.baseX + 24, 34, 86);
      p.y = p.baseY;
    } else {
      p.x = clamp(p.baseX - 10, 56, 92);
      p.y = clamp(32 + (p.baseY - 32) * 0.78, 12, 52);
    }
  });

  homeMid.x = 68;
  homeMid.y = 26;
  if (homeAtt && homeAtt.playerId !== homeMid.playerId) {
    homeAtt.x = 79;
    homeAtt.y = 35;
  }

  sim.phase = 'OPEN_PLAY';
  sim.homeTeamPhase = 'ATTACK_FINAL';
  sim.awayTeamPhase = 'DEFENSE_ORGANIZED';
  sim.possessionSide = 'HOME';
  sim.carrierProtectionTicks = 60;
  sim.actionDecisionTicks = 28;
  sim.ball.carrierId = homeMid.playerId;
  sim.ball.x = homeMid.x + 1.2;
  sim.ball.y = homeMid.y;
  sim.ball.z = 0;
  sim.ball.vx = 0;
  sim.ball.vy = 0;
  sim.ball.vz = 0;
  sim.ball.trail = [];
  sim.phaseLabel = 'Ataque Organizado!';
}

export function setupDemoCorner(sim: MatchEngineState) {
  triggerSetPiece(sim, 'CORNER', 'HOME', 98.5, 2.2, 'Escanteio!');
  sim.phaseTimer = 46;
}

export function setupDemoGoal(sim: MatchEngineState, homeClub: Club) {
  const shooter =
    sim.players.find((p) => p.side === 'HOME' && !p.redCard && p.role === 'ATT') ||
    sim.players.find((p) => p.side === 'HOME' && !p.redCard && p.role !== 'GK');
  const oppGK = sim.players.find((p) => p.side === 'AWAY' && p.role === 'GK');
  if (!shooter) return;

  sim.players.forEach((p) => {
    if (p.redCard) return;
    if (p.role === 'GK') {
      p.x = p.side === 'HOME' ? 5 : 95.5;
      p.y = 32;
    } else if (p.side === 'HOME') {
      p.x = clamp(p.baseX + 26, 40, 88);
      p.y = p.baseY;
    } else {
      p.x = clamp(p.baseX - 12, 62, 92);
      p.y = clamp(32 + (p.baseY - 32) * 0.72, 14, 50);
    }
  });

  shooter.x = 88;
  shooter.y = 31;
  shooter.actionAnim = 'SHOOT';
  shooter.actionAnimTimer = 20;
  if (oppGK) {
    oppGK.x = 95.5;
    oppGK.y = 34;
    oppGK.diveOffset = -5;
    oppGK.actionAnim = 'DIVE';
    oppGK.actionAnimTimer = 28;
  }

  sim.homeGoals += 1;
  sim.stats.shotsHome += 1;
  sim.stats.onTargetHome += 1;
  sim.playerGoals[shooter.playerId] = (sim.playerGoals[shooter.playerId] || 0) + 1;

  sim.ball.x = 99.1;
  sim.ball.y = 29.2;
  sim.ball.z = 0.7;
  sim.ball.vx = 0;
  sim.ball.vy = 0;
  sim.ball.vz = 0;
  sim.ball.carrierId = null;
  sim.ball.trail = [
    { x: 88, y: 31, z: 0 },
    { x: 92, y: 30.2, z: 0.4 },
    { x: 96, y: 29.6, z: 0.7 },
    { x: 99.1, y: 29.2, z: 0.7 },
  ];
  sim.phase = 'GOAL_CELEBRATION';
  sim.phaseTimer = 85;
  sim.celebrateSide = 'HOME';
  sim.phaseLabel = 'GOOOOL!';
  sim.goalFlashText = `GOOOOL! ${homeClub.shortName} · ${shooter.name} (${sim.minute}')`;
  sim.fx.push({ x: 91, y: 32, text: 'GOOOOL!', color: '#FDE047', ttl: 85 });
  sim.events.unshift({
    minute: sim.minute,
    type: 'GOAL',
    clubId: homeClub.id,
    playerId: shooter.playerId,
    playerName: shooter.name,
    detail: `GOOOOL de ${shooter.name} para o ${homeClub.shortName}!`,
  });
}

