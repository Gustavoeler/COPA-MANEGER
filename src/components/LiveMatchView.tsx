import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  FastForward,
  ArrowLeftRight,
  Volume2,
  VolumeX,
  CheckCircle2,
  ArrowLeft,
  AlertTriangle,
  Eye,
  Shield,
  Flame,
  Bug,
  PlayCircle,
  Video,
  Mic,
  MicOff,
  RotateCcw,
  Trophy,
  Square,
} from 'lucide-react';
import {
  Club,
  Formation,
  Match,
  MatchEvent,
  MatchStats,
  Player,
  PlayingStyle,
  TacticalInstructions,
} from '../types/game';
import {
  DEFAULT_INSTRUCTIONS,
  getFormationsForMode,
  getTeamModeRules,
  STYLES_LIST,
} from '../engine/tactics';
import {
  buildAgentsForClub,
  createMatchEngineState,
  MatchEngineState,
  QuickOrder,
  resumeSecondHalf,
  runHeadlessTestMatch,
  setupDemoAttack,
  setupDemoCorner,
  setupDemoGoal,
  stepMatchEngine,
} from '../engine/liveMatchEngine';
import { createMatchAudio } from '../engine/matchAudio';
import {
  buildStadiumAtmosphere,
  CameraState,
  captureReplayFrame,
  drawBall25D,
  drawRefereeButton,
  drawStadiumAndPitch25D,
  drawSubbuteoPlayer,
  hitTestPlayer,
  projectPitchPoint,
  ReplayFrame,
  updateCamera,
} from '../engine/matchRenderer25D';
import { CrestSvg } from './CrestSvg';

interface LiveMatchViewProps {
  match: Match;
  homeClub: Club;
  awayClub: Club;
  userClubId: string;
  matchDurationMinutes: number;
  onFinishMatch: (
    matchId: string,
    homeGoals: number,
    awayGoals: number,
    events: MatchEvent[],
    updatedHome: Club,
    updatedAway: Club,
    stats: MatchStats
  ) => void;
  onCancelBack: () => void;
}

function getStaminaBgClass(stamina: number): string {
  if (stamina >= 70) return 'bg-emerald-500';
  if (stamina >= 45) return 'bg-amber-400';
  return 'bg-red-500';
}

function getMatchStageLabel(match: Match): string {
  if (match.stage === 'LIB_GROUP') return `Libertadores · ${match.groupName || 'Grupos'} · R${match.round}`;
  if (match.stage === 'LIB_PLAYOFF') return 'Libertadores · Oitavas de Final';
  if (match.stage === 'LIB_QF') return 'Libertadores · Quartas de Final';
  if (match.stage === 'LIB_SF') return 'Libertadores · Semifinal';
  if (match.stage === 'LIB_FINAL') return 'Libertadores · GRANDE FINAL';
  return `Campeonato · Rodada ${match.round} · ${match.slotTime}`;
}

const PHASE_PT_LABEL: Record<string, string> = {
  ATTACK_BUILD: 'Construção',
  ATTACK_FINAL: 'Último Terço',
  TRANSITION_ATTACK: 'Transição Ofensiva',
  DEFENSE_ORGANIZED: 'Defesa Compacta',
  TRANSITION_DEFENSE: 'Recomposição',
  SET_PIECE: 'Bola Parada',
};

const MOMENT_PT_LABEL: Record<string, string> = {
  BALANCED: 'Equilibrado',
  HOME_PRESSURE: 'Pressão Mandante',
  AWAY_PRESSURE: 'Pressão Visitante',
  HIGH_TEMPO_COUNTER: 'Ritmo Alto / Contra-ataques',
  CALM_POSSESSION: 'Cadenciado / Posse',
};

const QUICK_ORDERS: { id: QuickOrder; label: string }[] = [
  { id: 'NORMAL', label: 'Normal' },
  { id: 'PRESS_MORE', label: 'Pressionar mais' },
  { id: 'DROP_DEEP', label: 'Recuar time' },
  { id: 'USE_WINGS', label: 'Pelas pontas' },
  { id: 'COUNTER', label: 'Contra-ataque' },
  { id: 'ALL_OUT_ATTACK', label: 'Atacar com tudo' },
];

export const LiveMatchView: React.FC<LiveMatchViewProps> = ({
  match,
  homeClub,
  awayClub,
  userClubId,
  matchDurationMinutes,
  onFinishMatch,
  onCancelBack,
}) => {
  const [liveHome, setLiveHome] = useState<Club>(() => JSON.parse(JSON.stringify(homeClub)));
  const [liveAway, setLiveAway] = useState<Club>(() => JSON.parse(JSON.stringify(awayClub)));

  const ticksPerMin = Math.max(150, Math.round((matchDurationMinutes * 3600) / 90));
  const simRef = useRef<MatchEngineState>(createMatchEngineState(homeClub, awayClub, ticksPerMin));
  const audioRef = useRef<ReturnType<typeof createMatchAudio> | null>(null);
  if (!audioRef.current) {
    audioRef.current = createMatchAudio();
  }

  const [minute, setMinute] = useState(0);
  const [half, setHalf] = useState<1 | 2>(1);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [stats, setStats] = useState<MatchStats>(simRef.current.stats);
  const [phaseLabel, setPhaseLabel] = useState<string>('Início de Jogo');
  const [isHalftime, setIsHalftime] = useState(false);

  const [paused, setPaused] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [cameraMode, setCameraMode] = useState<'TV' | 'FULL'>('TV');
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [finished, setFinished] = useState(false);

  const [holdMatch, setHoldMatch] = useState(false);
  const [quickOrder, setQuickOrder] = useState<QuickOrder>('NORMAL');
  const [setPieceTakerId, setSetPieceTakerId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subsUsed, setSubsUsed] = useState(0);
  const [coachTab, setCoachTab] = useState<'TACTICS' | 'SUBS' | 'FEED'>('TACTICS');

  const [goalBanner, setGoalBanner] = useState<{
    side: 'HOME' | 'AWAY';
    scorerName: string;
    minute: number;
  } | null>(null);
  const [isReplayActive, setIsReplayActive] = useState(false);
  const [subBoardOverlay, setSubBoardOverlay] = useState<{
    outNum: number;
    outName: string;
    inNum: number;
    inName: string;
  } | null>(null);
  const [screenFlash, setScreenFlash] = useState(false);
  const [showFulltimeSummary, setShowFulltimeSummary] = useState(true);

  const [debugMode, setDebugMode] = useState(false);
  const [debugSnap, setDebugSnap] = useState({
    homePhase: 'SET_PIECE',
    awayPhase: 'SET_PIECE',
    moment: 'BALANCED',
    turnoversWindow: 0,
  });
  const [testMatchReport, setTestMatchReport] = useState<ReturnType<typeof runHeadlessTestMatch> | null>(
    null
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveHomeRef = useRef(liveHome);
  const liveAwayRef = useRef(liveAway);
  liveHomeRef.current = liveHome;
  liveAwayRef.current = liveAway;

  const speedRef = useRef(speedMultiplier);
  speedRef.current = speedMultiplier;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const debugRef = useRef(debugMode);
  debugRef.current = debugMode;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const finishedRef = useRef(finished);
  finishedRef.current = finished;

  const focusedPlayerIdRef = useRef<string | null>(null);
  const hoveredPlayerIdRef = useRef<string | null>(null);
  const cameraStateRef = useRef<CameraState>({ x: 50, y: 32, zoom: 1.2 });
  const replayRingRef = useRef<ReplayFrame[]>([]);
  const pendingReplayClipRef = useRef<ReplayFrame[] | null>(null);
  const replayPlaybackRef = useRef<{ frames: ReplayFrame[]; index: number; subTick: number } | null>(null);
  const pendingReplayFlagRef = useRef(false);
  const subbedOutStaminaRef = useRef<Record<string, number>>({});

  const atmosphereRef = useRef(
    buildStadiumAtmosphere(homeClub.kits.home.primaryColor, awayClub.kits.away.primaryColor)
  );

  const userIsHome = liveHome.id === userClubId;
  const userIsAway = liveAway.id === userClubId;
  const isSpectator = !userIsHome && !userIsAway;
  const controlledClub = userIsAway ? liveAway : liveHome;
  const controlledInstructions: TacticalInstructions =
    controlledClub.instructions || DEFAULT_INSTRUCTIONS;

  // Audio controls sync & cleanup
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    audioRef.current?.setVoiceEnabled(voiceEnabled);
  }, [voiceEnabled]);

  useEffect(() => {
    const audio = audioRef.current;
    audio?.playSound('whistle');
    return () => {
      audio?.dispose();
    };
  }, []);

  const ensureAudioStarted = () => {
    audioRef.current?.startCrowd();
  };

  // Sync tactical changes, substitutions & Hold Match straight into the live engine state
  useEffect(() => {
    const sim = simRef.current;
    sim.homeTactics = {
      formation: liveHome.formation,
      style: liveHome.style,
      instructions: { ...(liveHome.instructions || DEFAULT_INSTRUCTIONS) },
      holdMatch: userIsHome ? holdMatch : false,
      quickOrder: userIsHome ? quickOrder : 'NORMAL',
      setPieceTakerId: userIsHome && setPieceTakerId ? setPieceTakerId : undefined,
    };
    sim.awayTactics = {
      formation: liveAway.formation,
      style: liveAway.style,
      instructions: { ...(liveAway.instructions || DEFAULT_INSTRUCTIONS) },
      holdMatch: userIsAway ? holdMatch : false,
      quickOrder: userIsAway ? quickOrder : 'NORMAL',
      setPieceTakerId: userIsAway && setPieceTakerId ? setPieceTakerId : undefined,
    };
    const nextHomeAgents = buildAgentsForClub(liveHome, 'HOME', liveHome.formation, sim.players);
    const nextAwayAgents = buildAgentsForClub(liveAway, 'AWAY', liveAway.formation, sim.players);
    sim.players = [...nextHomeAgents, ...nextAwayAgents];
  }, [liveHome, liveAway, holdMatch, quickOrder, setPieceTakerId, userIsHome, userIsAway]);

  const syncClubFinalStats = (sim: MatchEngineState) => {
    const stamMap = new Map<string, number>([
      ...Object.entries(subbedOutStaminaRef.current).map(([k, v]) => [k, Math.round(v)] as [string, number]),
      ...sim.players.map((p) => [p.playerId, Math.round(p.stamina)] as [string, number]),
    ]);

    const applyClubEndStats = (prev: Club): Club => {
      const clubYellows = prev.players.reduce((sum, p) => sum + (sim.playerYellows[p.id] || 0), 0);
      const clubReds = prev.players.reduce((sum, p) => sum + (sim.playerReds[p.id] ? 1 : 0), 0);
      return {
        ...prev,
        yellowCardsTotal: prev.yellowCardsTotal + clubYellows,
        redCardsTotal: prev.redCardsTotal + clubReds,
        players: prev.players.map((p) => {
          const addedYellows = sim.playerYellows[p.id] || 0;
          const nextYellows = p.yellowCards + addedYellows;
          const hitThirdYellow = Math.floor(nextYellows / 3) > Math.floor(p.yellowCards / 3);
          const gotRed = Boolean(sim.playerReds[p.id]);
          return {
            ...p,
            stamina: stamMap.get(p.id) ?? p.stamina,
            goals: p.goals + (sim.playerGoals[p.id] || 0),
            assists: p.assists + (sim.playerAssists[p.id] || 0),
            yellowCards: nextYellows,
            redCardSuspended: p.redCardSuspended || gotRed,
            suspendedMatches: Math.max(p.suspendedMatches, gotRed || hitThirdYellow ? 1 : 0),
            injuredMatches: Math.max(p.injuredMatches, sim.playerInjuries[p.id] || 0),
          };
        }),
      };
    };

    setLiveHome((prev) => applyClubEndStats(prev));
    setLiveAway((prev) => applyClubEndStats(prev));
  };

  const triggerGoalCelebrationFX = (side: 'HOME' | 'AWAY', scorerName: string, min: number) => {
    setScreenFlash(true);
    window.setTimeout(() => setScreenFlash(false), 380);
    setGoalBanner({ side, scorerName, minute: min });
    window.setTimeout(() => setGoalBanner(null), 2600);
    pendingReplayFlagRef.current = true;
  };

  // Unified 60fps Engine Loop + 2.5D Subbuteo Canvas Renderer + Goal Replay
  useEffect(() => {
    let rafId = 0;
    let uiSyncTick = 0;

    const frame = (nowMs: number) => {
      const sim = simRef.current;
      const hc = liveHomeRef.current;
      const ac = liveAwayRef.current;
      const audio = audioRef.current;

      // 1. Replay Playback State OR Live Simulation Step
      const activeReplay = replayPlaybackRef.current;
      if (activeReplay) {
        activeReplay.subTick += 1;
        if (activeReplay.subTick % 2 === 0) {
          activeReplay.index += 1;
        }
        if (activeReplay.index >= activeReplay.frames.length) {
          replayPlaybackRef.current = null;
          setIsReplayActive(false);
        }
      } else if (
        !pausedRef.current &&
        !finishedRef.current &&
        sim.phase !== 'HALFTIME' &&
        sim.phase !== 'FULLTIME'
      ) {
        const steps = speedRef.current === 2 ? 2 : 1;

        for (let i = 0; i < steps; i++) {
          const prevPhase = sim.phase;
          const res = stepMatchEngine(sim, hc, ac);

          if (res.sound) {
            audio?.playSound(res.sound);
          }

          if (res.newEvents.length > 0 && audio) {
            const topEv = res.newEvents[0];
            if (
              topEv.type === 'GOAL' ||
              topEv.type === 'RED' ||
              topEv.type === 'SAVE' ||
              topEv.type === 'CHANCE'
            ) {
              audio.speakNarrator(topEv.detail);
            }
          }

          // Capture ring buffer frame ONLY outside celebration so replay shows the actual shot & goal
          if (sim.phase !== 'GOAL_CELEBRATION') {
            replayRingRef.current.push(captureReplayFrame(sim));
            if (replayRingRef.current.length > 96) {
              replayRingRef.current.shift();
            }
          }

          // Goal just scored -> snapshot build-up + shot clip immediately, then trigger celebration FX
          if (res.goalFlash) {
            replayRingRef.current.push(captureReplayFrame(sim));
            pendingReplayClipRef.current = replayRingRef.current.slice(-68);
            const lastGoalEv = sim.events.find((e) => e.type === 'GOAL');
            triggerGoalCelebrationFX(
              sim.celebrateSide || 'HOME',
              lastGoalEv?.playerName || 'Artilheiro',
              sim.minute
            );
          }

          // When GOAL_CELEBRATION finishes and we queued a replay, launch zoomed Replay!
          if (
            prevPhase === 'GOAL_CELEBRATION' &&
            sim.phase !== 'GOAL_CELEBRATION' &&
            pendingReplayFlagRef.current
          ) {
            pendingReplayFlagRef.current = false;
            const clip = pendingReplayClipRef.current || replayRingRef.current.slice(-68);
            pendingReplayClipRef.current = null;
            if (clip.length >= 16) {
              replayPlaybackRef.current = { frames: clip, index: 0, subTick: 0 };
              setIsReplayActive(true);
              break;
            }
          }

          if (res.enteredHalftime) {
            setIsHalftime(true);
            setPaused(true);
            setHalf(1);
            setMinute(45);
            setPhaseLabel('Intervalo');
            setStats({ ...sim.stats });
            setEvents([...sim.events]);
            break;
          }
          if (res.finishedMatch) {
            setFinished(true);
            setMinute(90);
            setPhaseLabel('Fim de Jogo');
            setStats({ ...sim.stats });
            setEvents([...sim.events]);
            setHomeGoals(sim.homeGoals);
            setAwayGoals(sim.awayGoals);
            syncClubFinalStats(sim);
            break;
          }
        }

        // Dynamic Crowd Excitement
        if (audio) {
          if (sim.phase === 'GOAL_CELEBRATION') {
            audio.setCrowdExcitement(1.0);
          } else if (sim.homeTeamPhase === 'ATTACK_FINAL' || sim.awayTeamPhase === 'ATTACK_FINAL') {
            audio.setCrowdExcitement(0.68);
          } else if (sim.phase === 'PENALTY' || sim.phase === 'CORNER' || sim.phase === 'FREE_KICK') {
            audio.setCrowdExcitement(0.56);
          } else {
            audio.setCrowdExcitement(0.24);
          }
        }

        uiSyncTick++;
        if (uiSyncTick % 12 === 0) {
          setMinute(sim.minute);
          setHalf(sim.half);
          setHomeGoals(sim.homeGoals);
          setAwayGoals(sim.awayGoals);
          setPhaseLabel(sim.phaseLabel);
          setStats({ ...sim.stats });
          setEvents([...sim.events]);
          if (debugRef.current) {
            setDebugSnap({
              homePhase: sim.homeTeamPhase,
              awayPhase: sim.awayTeamPhase,
              moment: sim.moment,
              turnoversWindow: sim.recentTurnoverTicks.length,
            });
          }
        }
      }

      // 2. Render 2.5D Subbuteo Pitch & Players
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const cam = cameraStateRef.current;
          const currentReplay = replayPlaybackRef.current;
          const replayFrame = currentReplay
            ? currentReplay.frames[Math.min(currentReplay.index, currentReplay.frames.length - 1)]
            : null;

          const renderBall = replayFrame ? replayFrame.ball : sim.ball;
          const renderPlayers = replayFrame ? replayFrame.players : sim.players;
          const renderRef = replayFrame ? replayFrame.referee : sim.referee;

          // Update damped camera
          updateCamera(
            cam,
            renderBall.x,
            renderBall.y,
            cameraModeRef.current,
            sim.phase,
            Boolean(replayFrame)
          );

          // Draw Stadium + Trapezoidal 2.5D Pitch
          drawStadiumAndPitch25D(
            ctx,
            W,
            H,
            sim,
            hc,
            ac,
            atmosphereRef.current.crowd,
            atmosphereRef.current.flags,
            cam,
            nowMs,
            Boolean(replayFrame)
          );

          // Draw Depth-sorted Players + Referee piece
          type RenderItem =
            | { kind: 'PLAYER'; y: number; p: (typeof renderPlayers)[number] }
            | { kind: 'REF'; y: number };

          const items: RenderItem[] = renderPlayers
            .filter((p) => !p.redCard)
            .map((p) => ({ kind: 'PLAYER' as const, y: p.y, p }));
          items.push({ kind: 'REF' as const, y: renderRef.y });
          items.sort((a, b) => a.y - b.y);

          const focusId = focusedPlayerIdRef.current || hoveredPlayerIdRef.current;

          items.forEach((item) => {
            if (item.kind === 'REF') {
              const rp = projectPitchPoint(renderRef.x, renderRef.y, W, H, cam);
              drawRefereeButton(
                ctx,
                rp.sx,
                rp.sy,
                rp.scale,
                replayFrame ? null : sim.referee.cardPopup
              );
            } else {
              const p = item.p;
              const pp = projectPitchPoint(p.x, p.y, W, H, cam);
              const kit = p.side === 'HOME' ? hc.kits.home : ac.kits.away;
              drawSubbuteoPlayer(
                ctx,
                pp.sx,
                pp.sy,
                pp.scale,
                kit,
                p,
                renderBall.carrierId === p.playerId,
                focusId === p.playerId,
                nowMs
              );
            }
          });

          // Draw 2.5D Ball with spin, height scaling, shadow & trail
          drawBall25D(ctx, renderBall, W, H, cam, nowMs);

          // Pitch floating event callouts (GOL, FALTA, DESARME, CRUZAMENTO)
          if (!replayFrame) {
            sim.fx.forEach((item) => {
              const fp = projectPitchPoint(item.x, item.y, W, H, cam, 1.4);
              ctx.font = `800 ${Math.round(13 * fp.scale)}px "Outfit", sans-serif`;
              ctx.textAlign = 'center';
              ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
              ctx.fillText(item.text, fp.sx + 1, fp.sy + 1);
              ctx.fillStyle = item.color;
              ctx.fillText(item.text, fp.sx, fp.sy);
            });
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const mapPointerToCanvas = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      W: canvas.width,
      H: canvas.height,
    };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    ensureAudioStarted();
    const pos = mapPointerToCanvas(e);
    if (!pos) return;
    const hitId = hitTestPlayer(
      pos.x,
      pos.y,
      simRef.current.players,
      pos.W,
      pos.H,
      cameraStateRef.current
    );
    focusedPlayerIdRef.current = focusedPlayerIdRef.current === hitId ? null : hitId;
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = mapPointerToCanvas(e);
    if (!pos) return;
    hoveredPlayerIdRef.current = hitTestPlayer(
      pos.x,
      pos.y,
      simRef.current.players,
      pos.W,
      pos.H,
      cameraStateRef.current
    );
  };

  const handleStartSecondHalf = () => {
    ensureAudioStarted();
    resumeSecondHalf(simRef.current);
    setIsHalftime(false);
    setPaused(false);
    setHalf(2);
    setMinute(45);
    setPhaseLabel('Início do 2º Tempo');
    audioRef.current?.playSound('whistle');
  };

  const handleInstantFinish = () => {
    ensureAudioStarted();
    replayPlaybackRef.current = null;
    setIsReplayActive(false);
    setPaused(true);
    const sim = simRef.current;
    let guard = 0;
    while (sim.phase !== 'FULLTIME' && guard < 40000) {
      const res = stepMatchEngine(sim, liveHome, liveAway);
      if (res.enteredHalftime) {
        resumeSecondHalf(sim);
      }
      guard++;
    }
    setIsHalftime(false);
    setFinished(true);
    setMinute(90);
    setHalf(2);
    setHomeGoals(sim.homeGoals);
    setAwayGoals(sim.awayGoals);
    setStats({ ...sim.stats });
    setEvents([...sim.events]);
    setPhaseLabel('Fim de Jogo');
    syncClubFinalStats(sim);
    audioRef.current?.playSound('fulltime_whistle');
  };

  const handleUserFormationChange = (f: Formation) => {
    if (userIsAway) setLiveAway((prev) => ({ ...prev, formation: f }));
    else setLiveHome((prev) => ({ ...prev, formation: f }));
  };

  const handleUserStyleChange = (s: PlayingStyle) => {
    if (userIsAway) setLiveAway((prev) => ({ ...prev, style: s }));
    else setLiveHome((prev) => ({ ...prev, style: s }));
  };

  const handleUserInstructionChange = (nextInstr: TacticalInstructions) => {
    if (userIsAway) setLiveAway((prev) => ({ ...prev, instructions: nextInstr }));
    else setLiveHome((prev) => ({ ...prev, instructions: nextInstr }));
  };

  const handleMakeSub = (benchPlayerId: string) => {
    ensureAudioStarted();
    const maxSubs = getTeamModeRules(controlledClub.teamMode).maxReserves;
    if (!subOutId || subsUsed >= maxSubs) return;
    const targetSetter = userIsAway ? setLiveAway : setLiveHome;
    const outIdx = controlledClub.starters.indexOf(subOutId);
    const outPlayer = controlledClub.players.find((p) => p.id === subOutId);
    const inPlayer = controlledClub.players.find((p) => p.id === benchPlayerId);
    if (!outPlayer || !inPlayer) return;

    const liveOutAgent = simRef.current.players.find((pl) => pl.playerId === subOutId);
    if (liveOutAgent) {
      subbedOutStaminaRef.current[subOutId] = liveOutAgent.stamina;
    }

    targetSetter((prev) => ({
      ...prev,
      starters: prev.starters.map((id) => (id === subOutId ? benchPlayerId : id)),
      bench: prev.bench.map((id) => (id === benchPlayerId ? subOutId : id)),
    }));

    const outNum = outIdx >= 0 ? outIdx + 1 : 9;
    const inNum = 12 + subsUsed;
    setSubBoardOverlay({
      outNum,
      outName: outPlayer.name.split(' ').slice(-1)[0],
      inNum,
      inName: inPlayer.name.split(' ').slice(-1)[0],
    });
    window.setTimeout(() => setSubBoardOverlay(null), 3500);

    const subEvent: MatchEvent = {
      minute,
      type: 'SUB',
      clubId: controlledClub.id,
      playerName: inPlayer.name,
      detail: `Substituição (${controlledClub.shortName}): entra ${inPlayer.name} (${inPlayer.stamina}%), sai ${outPlayer.name}.`,
    };
    simRef.current.events.unshift(subEvent);
    setEvents([...simRef.current.events]);
    setSubsUsed((c) => c + 1);
    setSubOutId('');
  };

  // 1-Click Scene Preview Helpers (for verifying Attack, Goal + Replay, and Corner)
  const handlePreviewAttack = () => {
    ensureAudioStarted();
    replayPlaybackRef.current = null;
    setIsReplayActive(false);
    setPaused(false);
    setupDemoAttack(simRef.current);
    setPhaseLabel('Ataque Organizado!');
  };

  const handlePreviewCorner = () => {
    ensureAudioStarted();
    replayPlaybackRef.current = null;
    setIsReplayActive(false);
    setPaused(false);
    setupDemoCorner(simRef.current);
    audioRef.current?.playSound('whistle');
    setPhaseLabel('Escanteio!');
  };

  const handlePreviewGoalReplay = () => {
    ensureAudioStarted();
    replayPlaybackRef.current = null;
    setIsReplayActive(false);
    setPaused(false);
    const sim = simRef.current;
    // Ensure ring buffer has frames leading up to the goal for an authentic instant replay
    if (replayRingRef.current.length < 30) {
      setupDemoAttack(sim);
      for (let i = 0; i < 45; i++) {
        stepMatchEngine(sim, liveHome, liveAway);
        replayRingRef.current.push(captureReplayFrame(sim));
      }
    }
    setupDemoGoal(sim, liveHome);
    replayRingRef.current.push(captureReplayFrame(sim));
    pendingReplayClipRef.current = replayRingRef.current.slice(-68);
    setHomeGoals(sim.homeGoals);
    setStats({ ...sim.stats });
    setEvents([...sim.events]);
    setPhaseLabel('GOOOOL!');
    audioRef.current?.playSound('goal');
    const goalEv = sim.events[0];
    triggerGoalCelebrationFX('HOME', goalEv?.playerName || 'Atacante', sim.minute);
  };

  const controlledStarters = controlledClub.starters
    .map((id) => controlledClub.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const controlledBench = controlledClub.bench
    .map((id) => controlledClub.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const getLiveStamina = (player: Player): number => {
    const anim = simRef.current.players.find((ap) => ap.playerId === player.id);
    return Math.round(anim ? anim.stamina : player.stamina);
  };

  const tiredStarters = controlledStarters.filter((p) => {
    const anim = simRef.current.players.find((ap) => ap.playerId === p.id);
    return (anim ? anim.stamina : p.stamina) < 52 || anim?.injured;
  });

  const homePassPct = stats.passesHome
    ? Math.round(((stats.passesCompletedHome || 0) / stats.passesHome) * 100)
    : 0;
  const awayPassPct = stats.passesAway
    ? Math.round(((stats.passesCompletedAway || 0) / stats.passesAway) * 100)
    : 0;

  const latestEvent = events[0];
  const bannerClub = goalBanner?.side === 'AWAY' ? liveAway : liveHome;
  const matchHighlights = [...events]
    .filter((ev) => ev.type === 'GOAL' || ev.type === 'YELLOW' || ev.type === 'RED' || ev.type === 'SAVE')
    .reverse();

  return (
    <div
      onPointerDown={ensureAudioStarted}
      className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-4 animate-screen-in"
    >
      {/* TV Broadcast Top Scoreboard Bar (White & Emerald Green) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-3.5 sm:p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-700">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              AO VIVO
            </span>
            <span>{getMatchStageLabel(match)}</span>
            {holdMatch && !isSpectator && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                Segurando o jogo
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isSpectator && (
              <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                Espectador
              </span>
            )}
            <button
              type="button"
              onClick={() => setCameraMode(cameraMode === 'TV' ? 'FULL' : 'TV')}
              className="px-2.5 py-1 rounded-lg border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold flex items-center gap-1"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{cameraMode === 'TV' ? 'Câmera TV' : 'Campo Inteiro'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDebugMode(!debugMode)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                debugMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Bug className="w-3.5 h-3.5" />
              <span>Depuração</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 w-full lg:flex-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5 justify-end text-right min-w-0">
              <div className="min-w-0">
                <div className="text-xs sm:text-base font-extrabold text-slate-900 truncate">
                  {liveHome.shortName}
                </div>
                <div className="hidden sm:block text-[11px] font-semibold text-slate-500">
                  {liveHome.formation} · {liveHome.style}
                </div>
              </div>
              <div className="shrink-0">
                <CrestSvg crest={liveHome.crest} tag={liveHome.tag} size={34} />
              </div>
            </div>

            <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-emerald-700 text-white text-center shrink-0 shadow-sm min-w-[84px] sm:min-w-[112px]">
              <div className="text-xl sm:text-3xl font-mono font-extrabold tabular-nums leading-none">
                {homeGoals} - {awayGoals}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono font-bold text-emerald-200 mt-1 tabular-nums">
                {finished
                  ? 'FIM DE JOGO'
                  : isHalftime
                  ? 'INTERVALO'
                  : `${half}ºT · ${Math.min(90, minute)}'`}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <div className="shrink-0">
                <CrestSvg crest={liveAway.crest} tag={liveAway.tag} size={34} />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-base font-extrabold text-slate-900 truncate">
                  {liveAway.shortName}
                </div>
                <div className="hidden sm:block text-[11px] font-semibold text-slate-500">
                  {liveAway.formation} · {liveAway.style}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-1.5 sm:gap-2">
            {!finished ? (
              <>
                <button
                  type="button"
                  onClick={() => setPaused(!paused)}
                  disabled={isHalftime}
                  className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-bold flex items-center gap-1.5"
                >
                  {paused ? (
                    <Play className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Pause className="w-4 h-4 text-amber-600" />
                  )}
                  <span>{paused ? 'Retomar' : 'Pausar'}</span>
                </button>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {([1, 2] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeedMultiplier(sp)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                        speedMultiplier === sp
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleInstantFinish}
                  className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <FastForward className="w-4 h-4" />
                  <span>Resumo</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onFinishMatch(match.id, homeGoals, awayGoals, events, liveHome, liveAway, stats)
                }
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center gap-2 shadow-sm"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Confirmar Placar</span>
              </button>
            )}

            {/* Audio Controls: Mute, Volume, Voice Narrator */}
            <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  ensureAudioStarted();
                  setMuted(!muted);
                }}
                aria-label="Ligar ou desligar som"
                className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                  muted ? 'bg-red-50 text-red-600' : 'bg-white text-emerald-700 shadow-2xs'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'Mudo' : 'Som'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                aria-label="Volume"
                className="w-12 sm:w-16 accent-emerald-600 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                title="Narrador em voz (PT-BR)"
                className={`p-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                  voiceEnabled ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-white'
                }`}
              >
                {voiceEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
            </div>

            {!finished && (
              <button
                type="button"
                onClick={onCancelBack}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Debug / Visual Preview Drawer */}
      {debugMode && (
        <div className="bg-slate-900 text-slate-100 rounded-3xl p-4 sm:p-5 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-emerald-400 flex items-center gap-2">
                <Bug className="w-4 h-4" />
                <span>Depuração & Teste Visual 2.5D</span>
              </h3>
              <p className="text-xs text-slate-400">
                Casa: <strong className="text-white">{PHASE_PT_LABEL[debugSnap.homePhase] || debugSnap.homePhase}</strong> ·{' '}
                Visitante: <strong className="text-white">{PHASE_PT_LABEL[debugSnap.awayPhase] || debugSnap.awayPhase}</strong> ·{' '}
                Ritmo: <strong className="text-amber-300">{MOMENT_PT_LABEL[debugSnap.moment] || debugSnap.moment}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewAttack}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                Testar Ataque
              </button>
              <button
                type="button"
                onClick={handlePreviewGoalReplay}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
              >
                Testar Gol + Replay
              </button>
              <button
                type="button"
                onClick={handlePreviewCorner}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
              >
                Testar Escanteio
              </button>
              <button
                type="button"
                onClick={() => setTestMatchReport(runHeadlessTestMatch(liveHome, liveAway))}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Partida Teste (90 min)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Passes (Certos)</div>
              <div className="font-mono font-bold text-white mt-0.5">
                {stats.passesCompletedHome || 0}/{stats.passesHome || 0} ({homePassPct}%) vs{' '}
                {stats.passesCompletedAway || 0}/{stats.passesAway || 0} ({awayPassPct}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Desarmes Ganhos</div>
              <div className="font-mono font-bold text-emerald-400 mt-0.5">
                {stats.tacklesHome || 0} - {stats.tacklesAway || 0}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Faltas</div>
              <div className="font-mono font-bold text-amber-300 mt-0.5">
                {stats.foulsHome} - {stats.foulsAway}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Laterais</div>
              <div className="font-mono font-bold text-white mt-0.5">
                {stats.throwInsHome || 0} - {stats.throwInsAway || 0}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Escanteios</div>
              <div className="font-mono font-bold text-white mt-0.5">
                {stats.cornersHome} - {stats.cornersAway}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800">
              <div className="text-slate-400">Trocas / 8s</div>
              <div className="font-mono font-bold text-sky-300 mt-0.5">{debugSnap.turnoversWindow} / 3</div>
            </div>
          </div>

          {testMatchReport && (
            <div className="p-3.5 rounded-2xl bg-slate-800/90 border border-slate-700 text-xs space-y-1.5">
              <div className="font-extrabold text-emerald-300">
                Resultado da Partida Teste: {liveHome.shortName} {testMatchReport.homeGoals} x{' '}
                {testMatchReport.awayGoals} {liveAway.shortName}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300 font-mono">
                <span>Posse: {testMatchReport.stats.possessionHome}%/{100 - testMatchReport.stats.possessionHome}%</span>
                <span>
                  Passes: {testMatchReport.stats.passesCompletedHome}/{testMatchReport.stats.passesHome} vs{' '}
                  {testMatchReport.stats.passesCompletedAway}/{testMatchReport.stats.passesAway}
                </span>
                <span>
                  Chutes: {testMatchReport.stats.shotsHome}({testMatchReport.stats.onTargetHome}) -{' '}
                  {testMatchReport.stats.shotsAway}({testMatchReport.stats.onTargetAway})
                </span>
                <span>
                  Desarmes: {testMatchReport.stats.tacklesHome}-{testMatchReport.stats.tacklesAway} · Faltas:{' '}
                  {testMatchReport.stats.foulsHome}-{testMatchReport.stats.foulsAway}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main 2.5D Stadium Pitch + Compact Coach Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="relative rounded-3xl overflow-hidden border-2 border-slate-200 shadow-md bg-slate-950">
            <canvas
              ref={canvasRef}
              width={980}
              height={580}
              onClick={handleCanvasClick}
              onMouseMove={handleCanvasMove}
              onMouseLeave={() => {
                hoveredPlayerIdRef.current = null;
              }}
              className="w-full h-auto block cursor-pointer"
            />

            {/* Screen flash on goal */}
            {screenFlash && (
              <div className="absolute inset-0 bg-white/45 pointer-events-none transition-opacity" />
            )}

            {/* Top-left TV phase pill */}
            <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
              <span className="px-3 py-1 rounded-xl bg-slate-950/80 text-white text-xs font-bold border border-white/15 backdrop-blur-xs">
                {phaseLabel}
              </span>
              {isReplayActive && (
                <span className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-lg">
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  REPLAY DO GOL
                </span>
              )}
            </div>

            {/* Subtle player hint */}
            <div className="hidden sm:block absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/70 text-slate-200 text-[10px] font-semibold border border-white/10 pointer-events-none">
              Toque em um botão para ver nome e estamina
            </div>

            {/* Big GOOOOL! Broadcast Banner with Crest */}
            {goalBanner && (
              <div className="absolute inset-x-0 top-10 flex justify-center px-4 pointer-events-none">
                <div className="bg-white/95 border-2 border-emerald-500 rounded-2xl px-5 py-3 shadow-2xl flex items-center gap-4">
                  <CrestSvg crest={bannerClub.crest} tag={bannerClub.tag} size={46} />
                  <div>
                    <div className="text-xl sm:text-2xl font-display font-extrabold text-emerald-700 leading-none">
                      GOOOOL!
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                      {bannerClub.shortName} · {goalBanner.scorerName} ({goalBanner.minute}')
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4th Official Electronic Substitution Board */}
            {subBoardOverlay && (
              <div className="absolute bottom-4 right-4 bg-slate-950/95 border border-slate-700 rounded-2xl px-3.5 py-2.5 shadow-xl text-xs font-mono space-y-1 pointer-events-none">
                <div className="text-[10px] font-sans font-bold text-slate-400 uppercase tracking-wider">
                  Placa de Substituição
                </div>
                <div className="flex items-center gap-2 text-red-400 font-extrabold">
                  <span>SAI #{subBoardOverlay.outNum}</span>
                  <span className="font-sans text-white font-semibold">{subBoardOverlay.outName}</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400 font-extrabold">
                  <span>ENTRA #{subBoardOverlay.inNum}</span>
                  <span className="font-sans text-white font-semibold">{subBoardOverlay.inName}</span>
                </div>
              </div>
            )}

            {/* Halftime Overlay */}
            {isHalftime && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 text-center shadow-2xl">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Intervalo · Fim do 1º Tempo
                  </div>
                  <div className="text-2xl font-display font-extrabold text-slate-900">
                    {liveHome.shortName} {homeGoals} x {awayGoals} {liveAway.shortName}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <div>
                      <div className="text-slate-500">Posse</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.possessionHome}% - {100 - stats.possessionHome}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Chutes</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.shotsHome} - {stats.shotsAway}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Passes</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.passesCompletedHome || 0} - {stats.passesCompletedAway || 0}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    Ajuste a tática, faça substituições no painel ao lado e retome o 2º tempo.
                  </p>
                  <button
                    type="button"
                    onClick={handleStartSecondHalf}
                    className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Iniciar 2º Tempo</span>
                  </button>
                </div>
              </div>
            )}

            {/* Fulltime Summary Overlay with Match Highlights (Goals, Cards, Saves) */}
            {finished && showFulltimeSummary && (
              <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
                <div className="bg-white rounded-3xl p-4 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl border border-slate-200 my-auto max-h-full overflow-y-auto">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
                      <Trophy className="w-3.5 h-3.5" />
                      Fim de Jogo · Resumo
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFulltimeSummary(false)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 px-2 py-1"
                    >
                      Ver campo
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl p-3 border border-slate-200">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <CrestSvg crest={liveHome.crest} tag={liveHome.tag} size={36} />
                      <span className="font-extrabold text-sm text-slate-900 truncate">
                        {liveHome.shortName}
                      </span>
                    </div>
                    <div className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white font-mono font-extrabold text-xl tabular-nums shrink-0">
                      {homeGoals} - {awayGoals}
                    </div>
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                      <span className="font-extrabold text-sm text-slate-900 truncate">
                        {liveAway.shortName}
                      </span>
                      <CrestSvg crest={liveAway.crest} tag={liveAway.tag} size={36} />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center text-[11px] bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
                    <div>
                      <div className="text-slate-500 font-semibold">Posse</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.possessionHome}%/{100 - stats.possessionHome}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold">Chutes</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.shotsHome}-{stats.shotsAway}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold">No Gol</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.onTargetHome}-{stats.onTargetAway}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold">Faltas</div>
                      <div className="font-mono font-bold text-slate-900">
                        {stats.foulsHome}-{stats.foulsAway}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-left">
                    <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Melhores Momentos (Gols, Cartões e Defesas)
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {matchHighlights.length === 0 ? (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-500 text-center">
                          Partida equilibrada sem gols, cartões ou defesas decisivas.
                        </div>
                      ) : (
                        matchHighlights.map((ev, idx) => (
                          <div
                            key={idx}
                            className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${
                              ev.type === 'GOAL'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-bold'
                                : ev.type === 'RED'
                                ? 'bg-red-50 border-red-200 text-red-900 font-semibold'
                                : ev.type === 'YELLOW'
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-sky-50 border-sky-200 text-sky-900'
                            }`}
                          >
                            <span className="font-mono font-extrabold text-emerald-700 shrink-0">
                              {ev.minute}'
                            </span>
                            {ev.type === 'GOAL' && <Flame className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            {ev.type === 'YELLOW' && <Square className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />}
                            {ev.type === 'RED' && <Square className="w-3.5 h-3.5 fill-red-500 text-red-600 shrink-0" />}
                            {ev.type === 'SAVE' && <Shield className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                            <span className="leading-snug">{ev.detail}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onFinishMatch(match.id, homeGoals, awayGoals, events, liveHome, liveAway, stats)
                    }
                    className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Confirmar Placar e Continuar</span>
                  </button>
                </div>
              </div>
            )}

            {finished && !showFulltimeSummary && (
              <button
                type="button"
                onClick={() => setShowFulltimeSummary(true)}
                className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-white/95 text-emerald-800 border border-emerald-300 text-xs font-extrabold shadow-md"
              >
                Abrir Resumo
              </button>
            )}
          </div>

          {/* TV Bottom Broadcast Ticker + Quick Stats */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white font-mono font-extrabold shrink-0">
                {latestEvent ? `${latestEvent.minute}'` : `${minute}'`}
              </span>
              <span className="font-bold text-emerald-950 truncate">
                {latestEvent
                  ? latestEvent.detail
                  : 'Partida em andamento! Toques curtos, movimentação e construção desde a defesa.'}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center pt-0.5">
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Posse</div>
                <div className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 tabular-nums">
                  {stats.possessionHome}% · {100 - stats.possessionHome}%
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Chutes</div>
                <div className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 tabular-nums">
                  {stats.shotsHome}({stats.onTargetHome}) - {stats.shotsAway}({stats.onTargetAway})
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Escanteios</div>
                <div className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 tabular-nums">
                  {stats.cornersHome} - {stats.cornersAway}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Faltas</div>
                <div className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 tabular-nums">
                  {stats.foulsHome} - {stats.foulsAway}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Imped.</div>
                <div className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 tabular-nums">
                  {stats.offsidesHome} - {stats.offsidesAway}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Compact Mini Coach Panel + Live Feed */}
        <div className="lg:col-span-4 space-y-3">
          {!isSpectator && !finished ? (
            <section className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3.5">
              {/* Prominent SEGURAR PARTIDA toggle button */}
              <button
                type="button"
                onClick={() => setHoldMatch(!holdMatch)}
                className={`w-full min-h-[44px] px-4 py-2 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border transition-all ${
                  holdMatch
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-600 shadow-sm'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                }`}
              >
                {holdMatch ? <Flame className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                <span>{holdMatch ? 'Voltar a Atacar' : 'Segurar Partida (Cadenciar)'}</span>
              </button>

              {/* Compact Coach Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCoachTab('TACTICS')}
                  className={`py-2 rounded-lg transition-colors ${
                    coachTab === 'TACTICS' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Tática
                </button>
                <button
                  type="button"
                  onClick={() => setCoachTab('SUBS')}
                  className={`py-2 rounded-lg transition-colors flex items-center justify-center gap-1 ${
                    coachTab === 'SUBS' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <span>Subs ({subsUsed}/{getTeamModeRules(controlledClub.teamMode).maxReserves})</span>
                  {tiredStarters.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setCoachTab('FEED')}
                  className={`py-2 rounded-lg transition-colors ${
                    coachTab === 'FEED' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Lances
                </button>
              </div>

              {coachTab === 'TACTICS' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Ordens Rápidas
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {QUICK_ORDERS.map((qo) => (
                        <button
                          key={qo.id}
                          type="button"
                          onClick={() => setQuickOrder(qo.id)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
                            quickOrder === qo.id
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {qo.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Formação</label>
                      <select
                        value={controlledClub.formation}
                        onChange={(e) => handleUserFormationChange(e.target.value as Formation)}
                        className="w-full min-h-[36px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 text-xs font-mono font-bold text-slate-900"
                      >
                        {getFormationsForMode(controlledClub.teamMode).map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Estilo</label>
                      <select
                        value={controlledClub.style}
                        onChange={(e) => handleUserStyleChange(e.target.value as PlayingStyle)}
                        className="w-full min-h-[36px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 text-xs font-bold text-slate-900"
                      >
                        {STYLES_LIST.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Pontas</label>
                      <select
                        value={controlledInstructions.wingers}
                        onChange={(e) =>
                          handleUserInstructionChange({
                            ...controlledInstructions,
                            wingers: e.target.value as TacticalInstructions['wingers'],
                          })
                        }
                        className="w-full min-h-[34px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 font-bold text-slate-900"
                      >
                        <option value="Por Fora">Por Fora</option>
                        <option value="Por Dentro">Por Dentro</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Laterais</label>
                      <select
                        value={controlledInstructions.fullbacks}
                        onChange={(e) =>
                          handleUserInstructionChange({
                            ...controlledInstructions,
                            fullbacks: e.target.value as TacticalInstructions['fullbacks'],
                          })
                        }
                        className="w-full min-h-[34px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 font-bold text-slate-900"
                      >
                        <option value="Ofensivo">Ofensivo</option>
                        <option value="Equilibrado">Equilibrado</option>
                        <option value="Defensivo">Defensivo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Meio-Campo</label>
                      <select
                        value={controlledInstructions.midfielders}
                        onChange={(e) =>
                          handleUserInstructionChange({
                            ...controlledInstructions,
                            midfielders: e.target.value as TacticalInstructions['midfielders'],
                          })
                        }
                        className="w-full min-h-[34px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 font-bold text-slate-900"
                      >
                        <option value="Avançado">Avançado</option>
                        <option value="Equilibrado">Equilibrado</option>
                        <option value="Recuado">Recuado</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Atacante</label>
                      <select
                        value={controlledInstructions.strikerRole || 'Profundidade'}
                        onChange={(e) =>
                          handleUserInstructionChange({
                            ...controlledInstructions,
                            strikerRole: e.target.value as TacticalInstructions['strikerRole'],
                          })
                        }
                        className="w-full min-h-[34px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 font-bold text-slate-900"
                      >
                        <option value="Profundidade">Profundidade</option>
                        <option value="Buscar Jogo">Buscar Jogo</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block font-semibold text-slate-600 mb-1">
                        Batedor Oficial (Faltas / Pênaltis)
                      </label>
                      <select
                        value={setPieceTakerId}
                        onChange={(e) => setSetPieceTakerId(e.target.value)}
                        className="w-full min-h-[34px] bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 font-bold text-slate-900"
                      >
                        <option value="">Automático (Melhor Finalizador)</option>
                        {controlledStarters
                          .filter((p) => p.position !== 'GK')
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (FIN {p.attributes.shooting})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {coachTab === 'SUBS' && (
                <div className="space-y-3">
                  {tiredStarters.length > 0 && subsUsed < getTeamModeRules(controlledClub.teamMode).maxReserves && (
                    <div className="p-2.5 rounded-2xl bg-red-50 border border-red-200 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-700">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Cansaço em campo:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tiredStarters.slice(0, 3).map((tp) => {
                          const stam = getLiveStamina(tp);
                          return (
                            <button
                              key={tp.id}
                              type="button"
                              onClick={() => setSubOutId(tp.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                subOutId === tp.id
                                  ? 'bg-red-600 text-white border-red-700'
                                  : 'bg-white text-red-800 border-red-200 hover:bg-red-100'
                              }`}
                            >
                              {tp.name.split(' ').slice(-1)[0]} ({stam}%)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <ArrowLeftRight className="w-4 h-4 text-emerald-600" />
                      <span>Toque em um titular p/ sair</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {controlledStarters.map((p) => {
                      const stam = getLiveStamina(p);
                      const isSelected = subOutId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSubOutId(isSelected ? '' : p.id)}
                          className={`p-2 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-emerald-50 border-emerald-500'
                              : 'bg-slate-50 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-900">
                            <span className="truncate">{p.name.split(' ').slice(-1)[0]}</span>
                            <span className="font-mono text-[10px]">{stam}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                            <div
                              className={`h-full rounded-full ${getStaminaBgClass(stam)}`}
                              style={{ width: `${stam}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {subOutId && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1 border-t border-slate-100">
                      <div className="text-[11px] font-bold text-emerald-700">Escolha quem entra:</div>
                      {controlledBench.map((bp) => (
                        <button
                          key={bp.id}
                          type="button"
                          disabled={subsUsed >= getTeamModeRules(controlledClub.teamMode).maxReserves}
                          onClick={() => handleMakeSub(bp.id)}
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-left text-xs font-bold text-emerald-950 flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            {bp.name} ({bp.position})
                          </span>
                          <span className="font-mono text-emerald-700 shrink-0">
                            OVR {bp.overall} · {bp.stamina}%
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {coachTab === 'FEED' && (
                <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                  {events.length === 0 ? (
                    <p className="text-slate-500">
                      Os {getTeamModeRules(controlledClub.teamMode).starterCount * 2} botões em movimento! Toque e jogadas reais acontecendo em {controlledClub.teamMode === '5v5' ? 'quadra' : 'campo'}.
                    </p>
                  ) : (
                    events.map((ev, i) => (
                      <div
                        key={i}
                        className={`p-2.5 rounded-xl border ${
                          ev.type === 'GOAL'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold'
                            : ev.type === 'RED'
                            ? 'bg-red-50 border-red-200 text-red-900 font-semibold'
                            : ev.type === 'YELLOW'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : ev.type === 'SAVE'
                            ? 'bg-sky-50 border-sky-200 text-sky-900 font-medium'
                            : 'bg-slate-50 border-slate-100 text-slate-700'
                        }`}
                      >
                        <span className="font-mono font-bold mr-2 text-emerald-700">{ev.minute}'</span>
                        <span>{ev.detail}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          ) : (
            <section className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Narração Lance a Lance</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                {events.length === 0 ? (
                  <p className="text-slate-500">Transmissão ao vivo em andamento.</p>
                ) : (
                  events.map((ev, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-xl border ${
                        ev.type === 'GOAL'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold'
                          : ev.type === 'RED'
                          ? 'bg-red-50 border-red-200 text-red-900 font-semibold'
                          : ev.type === 'YELLOW'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : ev.type === 'SAVE'
                          ? 'bg-sky-50 border-sky-200 text-sky-900 font-medium'
                          : 'bg-slate-50 border-slate-100 text-slate-700'
                      }`}
                    >
                      <span className="font-mono font-bold mr-2 text-emerald-700">{ev.minute}'</span>
                      <span>{ev.detail}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
