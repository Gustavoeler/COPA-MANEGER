import { Club, KitDesign } from '../types/game';
import { MatchAgent, MatchEngineState } from './liveMatchEngine';

export interface CrowdMember {
  u: number; // 0..1 along stand row
  row: number; // 0..2
  side: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT';
  color: string;
  phase: number;
}

export interface StadiumFlag {
  u: number;
  side: 'TOP' | 'LEFT' | 'RIGHT';
  colorA: string;
  colorB: string;
  phase: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface ReplayPlayerSnap {
  playerId: string;
  shortName: string;
  number: number;
  side: 'HOME' | 'AWAY';
  role: MatchAgent['role'];
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingAngle: number;
  animPhase: number;
  actionAnim: MatchAgent['actionAnim'];
  diveOffset: number;
  stamina: number;
  yellowCard: boolean;
  redCard: boolean;
  injured: boolean;
}

export interface ReplayFrame {
  players: ReplayPlayerSnap[];
  ball: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    carrierId: string | null;
    mode: MatchEngineState['ball']['mode'];
    trail: { x: number; y: number; z: number }[];
  };
  referee: {
    x: number;
    y: number;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function buildStadiumAtmosphere(
  homeColor: string,
  awayColor: string
): { crowd: CrowdMember[]; flags: StadiumFlag[] } {
  const crowd: CrowdMember[] = [];
  const flags: StadiumFlag[] = [];
  const palette = [homeColor, homeColor, '#FFFFFF', '#16A34A', awayColor, '#FACC15'];

  // Top grandstands (3 rows)
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i <= 54; i++) {
      const u = i / 54;
      const color =
        u < 0.65
          ? palette[(i * 3 + row) % 4]
          : palette[(i * 5 + row) % palette.length];
      crowd.push({ u, row, side: 'TOP', color, phase: i * 0.45 + row * 1.1 });
    }
  }

  // Left & right behind-goal stands
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      crowd.push({
        u,
        row,
        side: 'LEFT',
        color: i % 3 === 0 ? '#FFFFFF' : homeColor,
        phase: i * 0.6 + row,
      });
      crowd.push({
        u,
        row,
        side: 'RIGHT',
        color: i % 3 === 0 ? '#FFFFFF' : awayColor,
        phase: i * 0.6 + row + 2,
      });
    }
  }

  // Bottom edge crowd heads
  for (let i = 0; i <= 42; i++) {
    crowd.push({
      u: i / 42,
      row: 0,
      side: 'BOTTOM',
      color: palette[(i * 7) % palette.length],
      phase: i * 0.5,
    });
  }

  // Waving supporter flags
  [0.14, 0.28, 0.42, 0.58, 0.72, 0.86].forEach((u, idx) => {
    flags.push({
      u,
      side: 'TOP',
      colorA: idx < 4 ? homeColor : awayColor,
      colorB: '#FFFFFF',
      phase: idx * 1.3,
    });
  });
  [0.32, 0.68].forEach((u, idx) => {
    flags.push({ u, side: 'LEFT', colorA: homeColor, colorB: '#FFFFFF', phase: idx * 1.7 });
    flags.push({ u, side: 'RIGHT', colorA: awayColor, colorB: '#FFFFFF', phase: idx * 2.1 });
  });

  return { crowd, flags };
}

export function captureReplayFrame(sim: MatchEngineState): ReplayFrame {
  return {
    players: sim.players.map((p) => ({
      playerId: p.playerId,
      shortName: p.shortName,
      number: p.number,
      side: p.side,
      role: p.role,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facingAngle: p.facingAngle,
      animPhase: p.animPhase,
      actionAnim: p.actionAnim,
      diveOffset: p.diveOffset,
      stamina: p.stamina,
      yellowCard: p.yellowCard,
      redCard: p.redCard,
      injured: p.injured,
    })),
    ball: {
      x: sim.ball.x,
      y: sim.ball.y,
      z: sim.ball.z,
      vx: sim.ball.vx,
      vy: sim.ball.vy,
      carrierId: sim.ball.carrierId,
      mode: sim.ball.mode,
      trail: sim.ball.trail.slice(-8),
    },
    referee: {
      x: sim.referee.x,
      y: sim.referee.y,
    },
  };
}

function baseProject(
  wx: number,
  wy: number,
  W: number,
  H: number,
  wz = 0
): { px: number; py: number; perspScale: number } {
  const u = wx / 100;
  const v = wy / 64;
  // Smooth non-linear vertical perspective depth
  const vClamped = clamp(v, -0.15, 1.15);
  const vPersp = 0.87 * vClamped + 0.13 * vClamped * Math.abs(vClamped);

  const yTop = H * 0.185;
  const yBot = H * 0.895;
  const perspScale = lerp(0.77, 1.08, clamp(vPersp, 0, 1));
  const halfW = lerp(W * 0.355, W * 0.455, vPersp);
  const px = W * 0.5 + (u - 0.5) * 2 * halfW;
  const py = yTop + vPersp * (yBot - yTop) - wz * 15 * perspScale;

  return { px, py, perspScale };
}

export function projectPitchPoint(
  wx: number,
  wy: number,
  W: number,
  H: number,
  cam: CameraState,
  wz = 0
): { sx: number; sy: number; scale: number } {
  const { px, py, perspScale } = baseProject(wx, wy, W, H, wz);
  const focus = baseProject(cam.x, cam.y, W, H, 0);
  const panWeight = clamp((cam.zoom - 1) / 0.25, 0, 1);

  const anchorX = lerp(W * 0.5, focus.px, panWeight * 0.68);
  const anchorY = lerp(H * 0.53, focus.py, panWeight * 0.68);

  const sx = W * 0.5 + (px - anchorX) * cam.zoom;
  const sy = H * 0.53 + (py - anchorY) * cam.zoom;
  return { sx, sy, scale: perspScale * cam.zoom };
}

export function updateCamera(
  cam: CameraState,
  targetX: number,
  targetY: number,
  mode: 'TV' | 'FULL',
  phase: MatchEngineState['phase'],
  isReplay: boolean
) {
  let targetZoom = mode === 'FULL' ? 1.0 : 1.24;
  if (isReplay) {
    targetZoom = 1.56;
  } else if (phase === 'GOAL_CELEBRATION') {
    targetZoom = mode === 'FULL' ? 1.14 : 1.45;
  } else if (phase === 'PENALTY' || phase === 'CORNER') {
    targetZoom = mode === 'FULL' ? 1.06 : 1.36;
  } else if (phase === 'FREE_KICK') {
    targetZoom = mode === 'FULL' ? 1.04 : 1.3;
  }

  const clampedX = clamp(targetX, 16, 84);
  const clampedY = clamp(targetY, 14, 50);

  cam.x += (clampedX - cam.x) * 0.08;
  cam.y += (clampedY - cam.y) * 0.08;
  cam.zoom += (targetZoom - cam.zoom) * 0.07;
}

export function hitTestPlayer(
  canvasX: number,
  canvasY: number,
  players: MatchAgent[],
  W: number,
  H: number,
  cam: CameraState
): string | null {
  let bestId: string | null = null;
  let bestDist = 26;
  for (const p of players) {
    if (p.redCard) continue;
    const { sx, sy, scale } = projectPitchPoint(p.x, p.y, W, H, cam);
    const d = Math.hypot(canvasX - sx, canvasY - sy);
    if (d < Math.max(18, 17 * scale) && d < bestDist) {
      bestDist = d;
      bestId = p.playerId;
    }
  }
  return bestId;
}

export function drawStadiumAndPitch25D(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sim: MatchEngineState,
  homeClub: Club,
  awayClub: Club,
  crowd: CrowdMember[],
  flags: StadiumFlag[],
  cam: CameraState,
  nowMs: number,
  isReplay: boolean
) {
  // 1. Stadium Night Sky & Bowl Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#09111E');
  bgGrad.addColorStop(0.25, '#0F172A');
  bgGrad.addColorStop(1, '#0B1320');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Corner stadium floodlight towers & soft ambient beams
  const towers = [
    { x: W * 0.08, y: H * 0.05 },
    { x: W * 0.92, y: H * 0.05 },
  ];
  towers.forEach((tw) => {
    const beam = ctx.createRadialGradient(tw.x, tw.y, 4, tw.x, tw.y, W * 0.38);
    beam.addColorStop(0, 'rgba(255, 252, 235, 0.28)');
    beam.addColorStop(0.25, 'rgba(226, 242, 255, 0.08)');
    beam.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, W, H * 0.65);

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(tw.x - 16, tw.y - 6, 32, 10);
    ctx.fillStyle = '#FEF9C3';
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.arc(tw.x - 11 + b * 7.5, tw.y - 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 2. Trapezoidal Stadium Concrete Apron & Stands
  const tl = projectPitchPoint(-7, -9, W, H, cam);
  const tr = projectPitchPoint(107, -9, W, H, cam);
  const br = projectPitchPoint(107, 71, W, H, cam);
  const bl = projectPitchPoint(-7, 71, W, H, cam);

  const isQuadra = homeClub.teamMode === '5v5' || awayClub.teamMode === '5v5';

  // Outer floor/grass apron
  ctx.beginPath();
  ctx.moveTo(tl.sx, tl.sy);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.closePath();
  ctx.fillStyle = isQuadra ? '#0F2744' : '#114424';
  ctx.fill();

  // Top Grandstand tiers behind ad boards
  const standTopL = projectPitchPoint(-9, -18, W, H, cam);
  const standTopR = projectPitchPoint(109, -18, W, H, cam);
  const standBotL = projectPitchPoint(-7, -4.5, W, H, cam);
  const standBotR = projectPitchPoint(107, -4.5, W, H, cam);

  ctx.beginPath();
  ctx.moveTo(standTopL.sx, standTopL.sy);
  ctx.lineTo(standTopR.sx, standTopR.sy);
  ctx.lineTo(standBotR.sx, standBotR.sy);
  ctx.lineTo(standBotL.sx, standBotL.sy);
  ctx.closePath();
  ctx.fillStyle = '#1E293B';
  ctx.fill();

  // Animated Crowd & Waving Flags
  const isGoal = sim.phase === 'GOAL_CELEBRATION';
  const isAttack =
    sim.homeTeamPhase === 'ATTACK_FINAL' ||
    sim.awayTeamPhase === 'ATTACK_FINAL' ||
    sim.phase === 'PENALTY' ||
    sim.phase === 'CORNER';
  const bounceAmp = isGoal ? 5.2 : isAttack ? 2.6 : 0.7;

  crowd.forEach((cm) => {
    let wx = 50;
    let wy = -8;
    if (cm.side === 'TOP') {
      wx = lerp(-4, 104, cm.u);
      wy = -7.5 - cm.row * 3.1;
    } else if (cm.side === 'LEFT') {
      wx = -6.5 - cm.row * 2.5;
      wy = lerp(6, 58, cm.u);
    } else if (cm.side === 'RIGHT') {
      wx = 106.5 + cm.row * 2.5;
      wy = lerp(6, 58, cm.u);
    } else {
      wx = lerp(-2, 102, cm.u);
      wy = 69.5;
    }
    const { sx, sy, scale } = projectPitchPoint(wx, wy, W, H, cam);
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
    const waveOffset = isGoal ? cm.u * 9 + cm.row * 0.8 : isAttack ? cm.u * 6 : 0;
    const bounce =
      Math.sin(nowMs * (isGoal ? 0.02 : isAttack ? 0.011 : 0.0065) + cm.phase + waveOffset) *
      bounceAmp *
      scale;
    ctx.fillStyle = cm.color;
    ctx.beginPath();
    ctx.arc(sx, sy + bounce, 3.1 * scale, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lightweight crowd confetti/spark explosion on goal (no per-frame allocations)
  if (isGoal) {
    const celebColor =
      sim.celebrateSide === 'AWAY' ? awayClub.kits.away.primaryColor : homeClub.kits.home.primaryColor;
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.5) / 16;
      const wx = sim.celebrateSide === 'AWAY' ? lerp(-8, 46, u) : lerp(54, 108, u);
      const lift = ((nowMs * 0.04 + i * 19) % 14) * 0.6;
      const wy = -6 - lift;
      const sp = projectPitchPoint(wx, wy, W, H, cam);
      ctx.fillStyle = i % 3 === 0 ? '#FDE047' : i % 3 === 1 ? '#FFFFFF' : celebColor;
      ctx.fillRect(sp.sx - 2 * sp.scale, sp.sy - 2 * sp.scale, 4 * sp.scale, 4 * sp.scale);
    }
  }

  flags.forEach((fl) => {
    const wx = fl.side === 'TOP' ? lerp(4, 96, fl.u) : fl.side === 'LEFT' ? -6.5 : 106.5;
    const wy = fl.side === 'TOP' ? -14.5 : lerp(14, 50, fl.u);
    const { sx, sy, scale } = projectPitchPoint(wx, wy, W, H, cam);
    const wave = Math.sin(nowMs * (isGoal ? 0.018 : 0.009) + fl.phase) * (isGoal ? 10 : isAttack ? 6 : 4) * scale;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 6 * scale);
    ctx.lineTo(sx, sy - 14 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sx, sy - 14 * scale);
    ctx.quadraticCurveTo(sx + 9 * scale, sy - 12 * scale + wave, sx + 16 * scale, sy - 10 * scale + wave * 0.6);
    ctx.lineTo(sx + 15 * scale, sy - 3 * scale + wave * 0.5);
    ctx.lineTo(sx, sy - 5 * scale);
    ctx.closePath();
    ctx.fillStyle = fl.colorA;
    ctx.fill();
  });

  // LED Advertising Boards along top touchline
  const ads = [
    { label: 'COPAMANAGER', bg: '#064E3B', fg: '#6EE7B7' },
    { label: homeClub.shortName.toUpperCase(), bg: '#0F172A', fg: '#FFFFFF' },
    { label: isReplay ? 'REPLAY AO VIVO' : isQuadra ? 'QUADRA 5v5 AO VIVO' : 'SÉRIE A AO VIVO', bg: isQuadra ? '#1E3A8A' : '#14532D', fg: '#FDE047' },
    { label: awayClub.shortName.toUpperCase(), bg: '#0F172A', fg: '#FFFFFF' },
    { label: isQuadra ? 'FUTSAL DE BOTÃO' : 'FUTEBOL DE BOTÃO', bg: '#064E3B', fg: '#A7F3D0' },
  ];
  ads.forEach((ad, i) => {
    const x0 = i * 20;
    const x1 = (i + 1) * 20;
    const p0 = projectPitchPoint(x0, -3.5, W, H, cam);
    const p1 = projectPitchPoint(x1, -3.5, W, H, cam);
    const p2 = projectPitchPoint(x1, -1.6, W, H, cam);
    const p3 = projectPitchPoint(x0, -1.6, W, H, cam);

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    ctx.fillStyle = ad.bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const cx = (p0.sx + p1.sx) * 0.5;
    const cy = (p0.sy + p2.sy) * 0.5;
    ctx.fillStyle = ad.fg;
    ctx.font = `800 ${Math.round(8.2 * p0.scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.label, cx, cy);
  });

  // 3. Mowed Turf Stripes (Campo) or Futsal Court Boards (Quadra)
  const stripes = isQuadra ? 10 : 14;
  for (let i = 0; i < stripes; i++) {
    const x0 = (i / stripes) * 100;
    const x1 = ((i + 1) / stripes) * 100;
    const s0 = projectPitchPoint(x0, 0, W, H, cam);
    const s1 = projectPitchPoint(x1, 0, W, H, cam);
    const s2 = projectPitchPoint(x1, 64, W, H, cam);
    const s3 = projectPitchPoint(x0, 64, W, H, cam);

    ctx.beginPath();
    ctx.moveTo(s0.sx, s0.sy);
    ctx.lineTo(s1.sx, s1.sy);
    ctx.lineTo(s2.sx, s2.sy);
    ctx.lineTo(s3.sx, s3.sy);
    ctx.closePath();
    if (isQuadra) {
      ctx.fillStyle = i % 2 === 0 ? '#1D4ED8' : '#1E40AF';
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#15803D' : '#189347';
    }
    ctx.fill();
  }

  // Subtle turf / court radial spotlight sheen
  const cMid = projectPitchPoint(50, 32, W, H, cam);
  const turfGlow = ctx.createRadialGradient(cMid.sx, cMid.sy, 20, cMid.sx, cMid.sy, W * 0.48);
  turfGlow.addColorStop(0, 'rgba(255,255,255,0.08)');
  turfGlow.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = turfGlow;
  ctx.fillRect(0, 0, W, H);

  // 4. Perspective Pitch / Court Markings
  const drawPoly = (pts: [number, number][], close = false) => {
    ctx.beginPath();
    pts.forEach(([x, y], idx) => {
      const p = projectPitchPoint(x, y, W, H, cam);
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    if (close) ctx.closePath();
    ctx.stroke();
  };

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.1 * cam.zoom;

  // Outer pitch/court boundary
  drawPoly([[0, 0], [100, 0], [100, 64], [0, 64]], true);
  // Halfway line
  drawPoly([[50, 0], [50, 64]]);

  // Center circle in perspective
  const circleRadius = isQuadra ? 7.8 : 9.5;
  const circlePts: [number, number][] = [];
  for (let a = 0; a <= 32; a++) {
    const ang = (a / 32) * Math.PI * 2;
    circlePts.push([50 + Math.cos(ang) * circleRadius, 32 + Math.sin(ang) * circleRadius]);
  }
  drawPoly(circlePts, true);

  // Center spot
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cMid.sx, cMid.sy, 3.6 * cMid.scale, 2.4 * cMid.scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isQuadra) {
    // Quadra D-shaped goalkeeper areas
    const leftQuadraArc: [number, number][] = [[0, 14]];
    const rightQuadraArc: [number, number][] = [[100, 14]];
    for (let i = -10; i <= 10; i++) {
      const ang = (i / 10) * (Math.PI / 2);
      leftQuadraArc.push([Math.cos(ang) * 14.5, 32 + Math.sin(ang) * 18]);
      rightQuadraArc.push([100 - Math.cos(ang) * 14.5, 32 + Math.sin(ang) * 18]);
    }
    leftQuadraArc.push([0, 50]);
    rightQuadraArc.push([100, 50]);
    drawPoly(leftQuadraArc);
    drawPoly(rightQuadraArc);

    const pSpotL = projectPitchPoint(12, 32, W, H, cam);
    const pSpotR = projectPitchPoint(88, 32, W, H, cam);
    const pSecL = projectPitchPoint(20, 32, W, H, cam);
    const pSecR = projectPitchPoint(80, 32, W, H, cam);
    [pSpotL, pSpotR, pSecL, pSecR].forEach((sp) => {
      ctx.beginPath();
      ctx.ellipse(sp.sx, sp.sy, 2.8 * sp.scale, 1.9 * sp.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Left & Right Penalty Boxes + 6-yard Boxes + Penalty Spots + Arcs
    drawPoly([[0, 13.8], [16.5, 13.8], [16.5, 50.2], [0, 50.2]]);
    drawPoly([[100, 13.8], [83.5, 13.8], [83.5, 50.2], [100, 50.2]]);
    drawPoly([[0, 22.8], [5.5, 22.8], [5.5, 41.2], [0, 41.2]]);
    drawPoly([[100, 22.8], [94.5, 22.8], [94.5, 41.2], [100, 41.2]]);

    const pSpotL = projectPitchPoint(11.5, 32, W, H, cam);
    const pSpotR = projectPitchPoint(88.5, 32, W, H, cam);
    [pSpotL, pSpotR].forEach((sp) => {
      ctx.beginPath();
      ctx.ellipse(sp.sx, sp.sy, 3 * sp.scale, 2 * sp.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Penalty D-arcs
    const leftArc: [number, number][] = [];
    const rightArc: [number, number][] = [];
    for (let i = -8; i <= 8; i++) {
      const ang = (i / 8) * 0.92;
      leftArc.push([11.5 + Math.cos(ang) * 9.2, 32 + Math.sin(ang) * 9.2]);
      rightArc.push([88.5 - Math.cos(ang) * 9.2, 32 + Math.sin(ang) * 9.2]);
    }
    drawPoly(leftArc.filter(([x]) => x >= 16.5));
    drawPoly(rightArc.filter(([x]) => x <= 83.5));

    // Corner arcs
    [
      [0, 0, 0, Math.PI / 2],
      [100, 0, Math.PI / 2, Math.PI],
      [100, 64, Math.PI, Math.PI * 1.5],
      [0, 64, Math.PI * 1.5, Math.PI * 2],
    ].forEach(([cx, cy, a0, a1]) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 6; i++) {
        const a = lerp(a0, a1, i / 6);
        pts.push([cx + Math.cos(a) * 1.8, cy + Math.sin(a) * 1.8]);
      }
      drawPoly(pts);
    });
  }

  // 5. 2.5D Shadowed Goals & Nets
  drawGoal25D(ctx, 'LEFT', W, H, cam);
  drawGoal25D(ctx, 'RIGHT', W, H, cam);

  // 6. Set Piece Indicator Ring
  if (
    sim.phase === 'FREE_KICK' ||
    sim.phase === 'PENALTY' ||
    sim.phase === 'CORNER' ||
    sim.phase === 'THROW_IN'
  ) {
    const sp = projectPitchPoint(sim.setPieceSpot.x, sim.setPieceSpot.y, W, H, cam);
    const pulse = 1 + Math.sin(nowMs * 0.008) * 0.14;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sp.sx, sp.sy, 15 * sp.scale * pulse, 9.5 * sp.scale * pulse, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawGoal25D(
  ctx: CanvasRenderingContext2D,
  side: 'LEFT' | 'RIGHT',
  W: number,
  H: number,
  cam: CameraState
) {
  const gx = side === 'LEFT' ? 0 : 100;
  const backX = side === 'LEFT' ? -2.8 : 102.8;
  const postTop = 25.5;
  const postBot = 38.5;
  const heightZ = 2.6;

  const fTopBase = projectPitchPoint(gx, postTop, W, H, cam, 0);
  const fBotBase = projectPitchPoint(gx, postBot, W, H, cam, 0);
  const fTopTop = projectPitchPoint(gx, postTop, W, H, cam, heightZ);
  const fBotTop = projectPitchPoint(gx, postBot, W, H, cam, heightZ);

  const bTopBase = projectPitchPoint(backX, postTop, W, H, cam, 0);
  const bBotBase = projectPitchPoint(backX, postBot, W, H, cam, 0);
  const bTopTop = projectPitchPoint(backX, postTop, W, H, cam, heightZ * 0.85);
  const bBotTop = projectPitchPoint(backX, postBot, W, H, cam, heightZ * 0.85);

  // Ground shadow inside goal
  ctx.beginPath();
  ctx.moveTo(fTopBase.sx, fTopBase.sy);
  ctx.lineTo(bTopBase.sx, bTopBase.sy);
  ctx.lineTo(bBotBase.sx, bBotBase.sy);
  ctx.lineTo(fBotBase.sx, fBotBase.sy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fill();

  // Net mesh fill
  ctx.beginPath();
  ctx.moveTo(fTopTop.sx, fTopTop.sy);
  ctx.lineTo(bTopTop.sx, bTopTop.sy);
  ctx.lineTo(bBotTop.sx, bBotTop.sy);
  ctx.lineTo(bBotBase.sx, bBotBase.sy);
  ctx.lineTo(bTopBase.sx, bTopBase.sy);
  ctx.lineTo(fTopBase.sx, fTopBase.sy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();

  // Net lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 0.9;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(lerp(fTopTop.sx, fBotTop.sx, t), lerp(fTopTop.sy, fBotTop.sy, t));
    ctx.lineTo(lerp(bTopTop.sx, bBotTop.sx, t), lerp(bTopTop.sy, bBotTop.sy, t));
    ctx.lineTo(lerp(bTopBase.sx, bBotBase.sx, t), lerp(bTopBase.sy, bBotBase.sy, t));
    ctx.stroke();
  }

  // White Goal Frame (posts + crossbar)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6 * fBotBase.scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(fTopBase.sx, fTopBase.sy);
  ctx.lineTo(fTopTop.sx, fTopTop.sy);
  ctx.lineTo(fBotTop.sx, fBotTop.sy);
  ctx.lineTo(fBotBase.sx, fBotBase.sy);
  ctx.stroke();

  // Back frame support bars
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.lineWidth = 1.6 * fBotBase.scale;
  ctx.beginPath();
  ctx.moveTo(fTopTop.sx, fTopTop.sy);
  ctx.lineTo(bTopTop.sx, bTopTop.sy);
  ctx.lineTo(bTopBase.sx, bTopBase.sy);
  ctx.moveTo(fBotTop.sx, fBotTop.sy);
  ctx.lineTo(bBotTop.sx, bBotTop.sy);
  ctx.lineTo(bBotBase.sx, bBotBase.sy);
  ctx.stroke();
}

function drawKitPatternOnButton(
  ctx: CanvasRenderingContext2D,
  r: number,
  kit: KitDesign,
  isGK: boolean
) {
  if (isGK) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
    return;
  }

  ctx.fillStyle = kit.primaryColor;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  if (kit.pattern === 'stripes') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(-r * 0.66, -r, r * 0.34, r * 2);
    ctx.fillRect(-r * 0.04, -r, r * 0.34, r * 2);
    ctx.fillRect(r * 0.54, -r, r * 0.34, r * 2);
  } else if (kit.pattern === 'hoops') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(-r, -r * 0.55, r * 2, r * 0.32);
    ctx.fillRect(-r, r * 0.16, r * 2, r * 0.32);
  } else if (kit.pattern === 'half') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(0, -r, r, r * 2);
  } else if (kit.pattern === 'sash') {
    ctx.strokeStyle = kit.secondaryColor;
    ctx.lineWidth = r * 0.44;
    ctx.beginPath();
    ctx.moveTo(-r, r);
    ctx.lineTo(r, -r);
    ctx.stroke();
  } else if (kit.pattern === 'sleeves') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(-r, -r, r * 0.44, r * 2);
    ctx.fillRect(r * 0.56, -r, r * 0.44, r * 2);
  } else if (kit.pattern === 'collarSleeves') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(-r, -r, r * 0.38, r * 2);
    ctx.fillRect(r * 0.62, -r, r * 0.38, r * 2);
    ctx.beginPath();
    ctx.arc(0, -r * 0.72, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (kit.pattern === 'checkered') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(-r, -r, r, r);
    ctx.fillRect(0, 0, r, r);
  }
}

export function drawSubbuteoPlayer(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  kit: KitDesign,
  agent: ReplayPlayerSnap,
  hasBall: boolean,
  isFocused: boolean,
  nowMs: number
) {
  const baseR = 13.5 * scale;
  const baseH = 9.2 * scale;
  const spd = Math.hypot(agent.vx, agent.vy);
  const wobble =
    agent.actionAnim === 'RUN'
      ? Math.sin(agent.animPhase) * Math.min(0.16, spd * 0.48)
      : agent.actionAnim === 'CELEBRATE'
      ? Math.sin(nowMs * 0.02 + agent.number) * 0.22
      : 0;
  const bounceY =
    agent.actionAnim === 'SHOOT' || agent.actionAnim === 'PASS'
      ? -3.5 * scale
      : agent.actionAnim === 'CELEBRATE'
      ? -Math.abs(Math.sin(nowMs * 0.015 + agent.number)) * 6.5 * scale
      : Math.abs(Math.sin(agent.animPhase)) * Math.min(1.8, spd * 6) * -scale;

  ctx.save();
  ctx.translate(sx, sy);

  // 1. Soft elliptical shadow on turf
  ctx.beginPath();
  ctx.ellipse(1.5 * scale, 4.2 * scale, baseR * 1.05, baseH * 0.78, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();

  // 2. Carrier glowing emerald ring on turf
  if (hasBall) {
    const pulse = 1 + Math.sin(nowMs * 0.012) * 0.08;
    ctx.beginPath();
    ctx.ellipse(0, 1.5 * scale, (baseR + 5.5 * scale) * pulse, (baseH + 4 * scale) * pulse, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.6 * scale;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 1.5 * scale, (baseR + 8.5 * scale) * pulse, (baseH + 6 * scale) * pulse, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 1.6 * scale;
    ctx.stroke();
  } else if (isFocused) {
    ctx.beginPath();
    ctx.ellipse(0, 1.5 * scale, baseR + 4 * scale, baseH + 3 * scale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
  }

  // 3. Action tilt & dive
  let rot = wobble;
  if (agent.actionAnim === 'FALL' || agent.injured) rot = 0.62;
  else if (agent.actionAnim === 'TACKLE') rot = -0.36;
  else if (agent.actionAnim === 'DIVE') rot = agent.diveOffset >= 0 ? 0.65 : -0.65;

  ctx.translate(0, bounceY);
  ctx.rotate(rot);

  // 4. Subbuteo 2.5D Beveled Circular Base (bottom skirt + polished top rim)
  // Base side wall (3D thickness)
  ctx.beginPath();
  ctx.ellipse(0, 2.8 * scale, baseR, baseH, 0, 0, Math.PI * 2);
  ctx.fillStyle = agent.role === 'GK' ? '#0284C7' : kit.shortsColor || '#0F172A';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 1.2 * scale;
  ctx.stroke();

  // Base upper deck
  ctx.beginPath();
  ctx.ellipse(0, 0, baseR * 0.96, baseH * 0.94, 0, 0, Math.PI * 2);
  const deckGrad = ctx.createLinearGradient(-baseR, -baseH, baseR, baseH);
  deckGrad.addColorStop(0, '#FFFFFF');
  deckGrad.addColorStop(0.55, '#E2E8F0');
  deckGrad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = deckGrad;
  ctx.fill();

  // Inner kit dome disc
  const domeR = baseR * 0.77;
  ctx.save();
  ctx.translate(0, -2.5 * scale);
  ctx.beginPath();
  ctx.arc(0, 0, domeR, 0, Math.PI * 2);
  ctx.clip();

  if (hasBall && spd > 0.08) {
    ctx.rotate(Math.sin(nowMs * 0.022) * 0.28);
  }
  drawKitPatternOnButton(ctx, domeR, kit, agent.role === 'GK');

  // Subtle top glossy highlight arc on button dome
  const gloss = ctx.createRadialGradient(-domeR * 0.32, -domeR * 0.35, 1, 0, 0, domeR);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
  gloss.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = gloss;
  ctx.fillRect(-domeR, -domeR, domeR * 2, domeR * 2);
  ctx.restore();

  // Crisp white rim around button dome
  ctx.beginPath();
  ctx.arc(0, -2.5 * scale, domeR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.3 * scale;
  ctx.stroke();

  // Shirt Number centered on the button
  const lightBase =
    agent.role !== 'GK' &&
    (kit.primaryColor.toUpperCase() === '#FFFFFF' ||
      kit.primaryColor.toUpperCase() === '#F8FAFC' ||
      kit.primaryColor.toUpperCase() === '#FACC15');
  ctx.fillStyle = lightBase ? '#0F172A' : '#FFFFFF';
  ctx.font = `800 ${Math.max(8, Math.round(9.5 * scale))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = lightBase ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 2;
  ctx.fillText(String(agent.number), 0, -2.2 * scale);
  ctx.shadowBlur = 0;

  // Facing indicator notch on acrylic base
  const fx = Math.cos(agent.facingAngle) * (baseR * 0.86);
  const fy = Math.sin(agent.facingAngle) * (baseH * 0.86);
  ctx.beginPath();
  ctx.arc(fx, fy, 2 * scale, 0, Math.PI * 2);
  ctx.fillStyle = hasBall ? '#22C55E' : '#FFFFFF';
  ctx.fill();

  ctx.restore();

  // 5. Status Badges: Yellow card / Injury Medical Cross
  if (agent.yellowCard) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(sx + 9 * scale, sy - 16 * scale, 4.5 * scale, 6.5 * scale);
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx + 9 * scale, sy - 16 * scale, 4.5 * scale, 6.5 * scale);
  }
  if (agent.injured) {
    // Mini stretcher + red/white medical badge
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx - 15 * scale, sy - 17 * scale, 9.5 * scale, 9.5 * scale);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - 15 * scale, sy - 17 * scale, 9.5 * scale, 9.5 * scale);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(sx - 11.4 * scale, sy - 15.5 * scale, 2.4 * scale, 6.5 * scale);
    ctx.fillRect(sx - 13.5 * scale, sy - 13.4 * scale, 6.5 * scale, 2.4 * scale);
  }

  // 6. Discreet Overhead Name + Stamina Bar (ONLY on ball carrier or touched/hovered player!)
  if (hasBall || isFocused) {
    const labelW = Math.max(54, 58 * scale);
    const labelH = 19 * scale;
    const lx = sx - labelW / 2;
    const ly = sy - baseR - 23 * scale;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(lx, ly, labelW, labelH, 5 * scale);
    ctx.fill();
    ctx.strokeStyle = hasBall ? 'rgba(34, 197, 94, 0.9)' : 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.max(8, Math.round(8.5 * scale))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(agent.shortName.slice(0, 10), sx, ly + 6.5 * scale);

    // Compact stamina bar inside the tag
    const barW = labelW - 10 * scale;
    const barH = 3 * scale;
    const bx = sx - barW / 2;
    const by = ly + 12.5 * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = agent.stamina >= 70 ? '#22C55E' : agent.stamina >= 45 ? '#FACC15' : '#EF4444';
    ctx.fillRect(bx, by, barW * clamp(agent.stamina / 100, 0.05, 1), barH);
  }
}

export function drawRefereeButton(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  cardPopup: { color: 'YELLOW' | 'RED'; ttl: number } | null
) {
  const baseR = 11.5 * scale;
  const baseH = 7.8 * scale;

  ctx.save();
  ctx.translate(sx, sy);

  // Shadow
  ctx.beginPath();
  ctx.ellipse(1 * scale, 3.5 * scale, baseR, baseH * 0.78, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fill();

  // Black base
  ctx.beginPath();
  ctx.ellipse(0, 2 * scale, baseR, baseH, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#090D16';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, baseR * 0.94, baseH * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();

  // Referee dark jersey disc + crisp white collar
  const domeR = baseR * 0.76;
  ctx.beginPath();
  ctx.arc(0, -2 * scale, domeR, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2 * scale;
  ctx.stroke();

  // White whistle/collar accent
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-domeR * 0.35, -domeR * 0.55 - 2 * scale, domeR * 0.7, domeR * 0.25);

  ctx.restore();

  // Raised Yellow/Red Card Graphic above referee
  if (cardPopup) {
    const floatY = sy - 26 * scale - Math.sin(cardPopup.ttl * 0.14) * 2.5;
    ctx.save();
    ctx.translate(sx, floatY);
    ctx.rotate(-0.12);
    ctx.fillStyle = cardPopup.color === 'RED' ? '#EF4444' : '#FACC15';
    ctx.fillRect(-5.5 * scale, -8.5 * scale, 11 * scale, 15 * scale);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-5.5 * scale, -8.5 * scale, 11 * scale, 15 * scale);
    ctx.restore();
  }
}

export function drawBall25D(
  ctx: CanvasRenderingContext2D,
  ball: ReplayFrame['ball'],
  W: number,
  H: number,
  cam: CameraState,
  nowMs: number
) {
  // Trail
  if (ball.trail.length > 1) {
    ctx.beginPath();
    ball.trail.forEach((pt, idx) => {
      const p = projectPitchPoint(pt.x, pt.y, W, H, cam, pt.z * 0.65);
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    ctx.strokeStyle =
      ball.mode === 'SHOT' ? 'rgba(251, 146, 60, 0.75)' : 'rgba(253, 224, 71, 0.52)';
    ctx.lineWidth = (ball.mode === 'SHOT' ? 3.5 : 2.1) * cam.zoom;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  const shadowP = projectPitchPoint(ball.x, ball.y, W, H, cam, 0);
  const airP = projectPitchPoint(ball.x, ball.y, W, H, cam, ball.z * 0.78);

  // Ground shadow shrinks subtly as ball climbs into the air
  const shadowShrink = clamp(1 - ball.z * 0.12, 0.45, 1);
  ctx.beginPath();
  ctx.ellipse(
    shadowP.sx,
    shadowP.sy + 2.5 * shadowP.scale,
    6.4 * shadowP.scale * shadowShrink,
    3.8 * shadowP.scale * shadowShrink,
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowShrink})`;
  ctx.fill();

  // Ball sphere scaled up smoothly by height z
  const ballR = (6.0 + Math.min(3.4, ball.z * 1.15)) * airP.scale;
  const spd = Math.hypot(ball.vx, ball.vy);
  const spin = nowMs * 0.008 * (spd > 0.05 ? 1 + spd * 1.5 : 0.2);

  ctx.save();
  ctx.translate(airP.sx, airP.sy);

  // Base white leather gradient
  const bGrad = ctx.createRadialGradient(-ballR * 0.3, -ballR * 0.35, 1, 0, 0, ballR);
  bGrad.addColorStop(0, '#FFFFFF');
  bGrad.addColorStop(0.7, '#E2E8F0');
  bGrad.addColorStop(1, '#94A3B8');
  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, Math.PI * 2);
  ctx.fillStyle = bGrad;
  ctx.fill();

  // Rotating pentagon spots clipped inside ball
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0F172A';
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * ballR * 0.52, Math.sin(a) * ballR * 0.52, ballR * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, Math.PI * 2);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2 * airP.scale;
  ctx.stroke();

  ctx.restore();
}
