import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'guhzin75@gmail.com').trim().toLowerCase();

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'app-db.json');

interface RegisteredUserRecord {
  id: string;
  name: string;
  phone: string;
  age: number;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  teamCode: string; // XXX-XXX-XXX
  teamName: string | null;
  shortName: string | null;
  tag: string | null;
  roomId: number | null;
  canWinPrizes: boolean;
  consentAcceptedAt: string;
  createdAt: string;
  resetCodeHash?: string | null;
  resetCodeExpiresAt?: number | null;
}

interface AdminRoomSummary {
  id: number;
  name: string;
  kind: 'official' | 'friends';
  roomCode: string;
  createdByName?: string | null;
  draftDateTimeIso: string; // YYYY-MM-DDTHH:mm:00-03:00 (Horário de Brasília)
  status: 'Aguardando jogadores' | 'Leilão agendado' | 'Campeonato em andamento' | 'Encerrada';
  playerCodes: string[];
  maxClubs: number;
  teamMode: '11v11' | '5v5';
  auctionCardsPerPlayer: number;
  draftPickSeconds: number;
  draftPicksPerClub: number;
  packsPerClub: number;
  matchSlots: string[];
  createdAt: string;
}

interface PublicAppSettings {
  testMode: boolean;
  whatsappLink: string;
  realPrizeReais: number;
  defaultTeamMode: '11v11' | '5v5';
  defaultMaxClubs: number;
  auctionCardsPerPlayer: number;
  draftPickSeconds: number;
  draftPicksPerClub: number;
  packsPerClub: number;
  rarityWeights: {
    bronze: number;
    prata: number;
    ouro: number;
    ouroEspecial: number;
    lendario: number;
  };
  initialBudget: number;
  matchDurationMinutes: number;
  roundsPerDay: number;
  roundTimes: string[];
  marketOpenTime: string;
  marketCloseTime: string;
  marketFrequencyRounds: number;
  trainingRoundsPerOvr: number;
  prizes: {
    firstPlace: number;
    secondPlace: number;
    thirdPlace: number;
    fourthPlace: number;
  };
}

interface ServerDb {
  sessionSecret: string;
  adminPasswordHash: string | null;
  adminPasswordSalt: string | null;
  settings: PublicAppSettings;
  users: RegisteredUserRecord[];
  customRooms: AdminRoomSummary[];
}

function createDefaultDb(): ServerDb {
  return {
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    adminPasswordHash: null,
    adminPasswordSalt: null,
    settings: {
      testMode: true,
      whatsappLink: '',
      realPrizeReais: 100,
      defaultTeamMode: '11v11',
      defaultMaxClubs: 12,
      auctionCardsPerPlayer: 11,
      draftPickSeconds: 25,
      draftPicksPerClub: 4,
      packsPerClub: 5,
      rarityWeights: {
        bronze: 40,
        prata: 35,
        ouro: 17,
        ouroEspecial: 7,
        lendario: 1,
      },
      initialBudget: 180,
      matchDurationMinutes: 5,
      roundsPerDay: 6,
      roundTimes: ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'],
      marketOpenTime: '20:00',
      marketCloseTime: '08:00',
      marketFrequencyRounds: 6,
      trainingRoundsPerOvr: 2,
      prizes: {
        firstPlace: 25,
        secondPlace: 16,
        thirdPlace: 10,
        fourthPlace: 6,
      },
    },
    users: [],
    customRooms: [],
  };
}

function ensureSafeDbPath(): string {
  const resolved = path.resolve(DB_PATH);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid DB path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return resolved;
}

function loadDb(): ServerDb {
  const filePath = ensureSafeDbPath();
  if (!fs.existsSync(filePath)) {
    const fresh = createDefaultDb();
    fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDb>;
    const defaults = createDefaultDb();
    return {
      sessionSecret: parsed.sessionSecret || defaults.sessionSecret,
      adminPasswordHash: parsed.adminPasswordHash ?? null,
      adminPasswordSalt: parsed.adminPasswordSalt ?? null,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        rarityWeights: {
          ...defaults.settings.rarityWeights,
          ...(parsed.settings?.rarityWeights || {}),
        },
        prizes: {
          ...defaults.settings.prizes,
          ...(parsed.settings?.prizes || {}),
        },
      },
      users: Array.isArray(parsed.users) ? parsed.users : [],
      customRooms: Array.isArray(parsed.customRooms)
        ? parsed.customRooms.map((r) => ({
            ...r,
            kind: r.kind === 'friends' ? 'friends' : 'official',
            teamMode: r.teamMode === '5v5' ? '5v5' : '11v11',
            auctionCardsPerPlayer: Math.max(
              3,
              Math.min(25, Number(r.auctionCardsPerPlayer) || parsed.settings?.auctionCardsPerPlayer || 11)
            ),
            roomCode:
              typeof r.roomCode === 'string' && r.roomCode.trim()
                ? r.roomCode.trim().toUpperCase()
                : `${r.kind === 'friends' ? 'AMG' : 'OF'}-${String(r.id).padStart(4, '0')}`,
            createdByName: r.createdByName || (r.kind === 'friends' ? 'Organizador' : 'Administrador'),
          }))
        : [],
    };
  } catch {
    const fresh = createDefaultDb();
    fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
}

function saveDb(db: ServerDb): void {
  const filePath = ensureSafeDbPath();
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8');
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function hasConfiguredAdminCredentials(db: ServerDb): boolean {
  const envHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envHash.includes(':') || envPass.length >= 6) return true;
  return Boolean(db.adminPasswordHash && db.adminPasswordSalt);
}

function verifyAdminPassword(db: ServerDb, candidate: string): boolean {
  const envHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  if (envHash && envHash.includes(':')) {
    const [salt, hash] = envHash.split(':');
    if (salt && hash) return verifyPassword(candidate, hash, salt);
  }
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPass) {
    const a = Buffer.from(candidate, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (db.adminPasswordHash && db.adminPasswordSalt) {
    return verifyPassword(candidate, db.adminPasswordHash, db.adminPasswordSalt);
  }
  return false;
}

interface SessionPayload {
  sub: string;
  email: string;
  role: 'player' | 'admin';
  exp: number;
}

function getSessionSecret(db: ServerDb): string {
  const envSec = (process.env.SESSION_SECRET || '').trim();
  if (envSec.length >= 16) return envSec;
  return db.sessionSecret;
}

function signSessionToken(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string, secret: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  });
  return out;
}

const SESSION_COOKIE = 'copamanager_sid';

function setSessionCookie(res: Response, token: string, maxAgeMs: number): void {
  const maxAgeSec = Math.floor(maxAgeMs / 1000);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    'SameSite=None',
    'Secure',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure; Partitioned`
  );
}

// Rate limiting & temporary lockout
interface RateEntry {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const rateBuckets = new Map<string, RateEntry>();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkLockout(keys: string[]): { locked: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  let maxRemaining = 0;
  for (const k of keys) {
    const entry = rateBuckets.get(k);
    if (!entry) continue;
    if (entry.lockedUntil > now) {
      maxRemaining = Math.max(maxRemaining, Math.ceil((entry.lockedUntil - now) / 1000));
    } else if (now - entry.firstFailureAt > WINDOW_MS) {
      rateBuckets.delete(k);
    }
  }
  return { locked: maxRemaining > 0, retryAfterSeconds: maxRemaining };
}

function recordFailure(keys: string[]): { lockedNow: boolean; remainingAttempts: number } {
  const now = Date.now();
  let minRemaining = MAX_ATTEMPTS;
  let lockedNow = false;
  for (const k of keys) {
    const cur = rateBuckets.get(k);
    if (!cur || now - cur.firstFailureAt > WINDOW_MS) {
      rateBuckets.set(k, { failures: 1, firstFailureAt: now, lockedUntil: 0 });
      minRemaining = Math.min(minRemaining, MAX_ATTEMPTS - 1);
    } else {
      const nextFailures = cur.failures + 1;
      const lockedUntil = nextFailures >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0;
      if (lockedUntil > 0) lockedNow = true;
      rateBuckets.set(k, {
        failures: nextFailures,
        firstFailureAt: cur.firstFailureAt,
        lockedUntil,
      });
      minRemaining = Math.min(minRemaining, Math.max(0, MAX_ATTEMPTS - nextFailures));
    }
  }
  return { lockedNow, remainingAttempts: minRemaining };
}

function clearFailures(keys: string[]): void {
  keys.forEach((k) => rateBuckets.delete(k));
}

function generateUniqueTeamCode(existing: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = () => {
    let out = '';
    for (let i = 0; i < 3; i++) {
      out += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    return out;
  };
  let candidate = '';
  let guard = 0;
  do {
    candidate = `${seg()}-${seg()}-${seg()}`;
    guard++;
  } while (existing.has(candidate) && guard < 200);
  return candidate;
}

function generateUniqueRoomCode(existing: Set<string>, prefix: 'OF' | 'AMG'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let candidate = '';
  let guard = 0;
  do {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    candidate = `${prefix}-${suffix}`;
    guard++;
  } while (existing.has(candidate) && guard < 200);
  return candidate;
}

function isValidBrazilianPhone(raw: string): { valid: boolean; normalized: string } {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) {
    return { valid: false, normalized: digits };
  }
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) {
    return { valid: false, normalized: digits };
  }
  return { valid: true, normalized: digits };
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

function sanitizeUserForClient(u: RegisteredUserRecord) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    age: u.age,
    email: u.email,
    teamCode: u.teamCode,
    teamName: u.teamName,
    shortName: u.shortName,
    tag: u.tag,
    roomId: u.roomId,
    canWinPrizes: u.canWinPrizes,
    createdAt: u.createdAt,
  };
}

function extractSession(req: Request, db: ServerDb): SessionPayload | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    const verified = verifySessionToken(token, getSessionSecret(db));
    if (verified) return verified;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE];
  if (cookieToken) {
    return verifySessionToken(cookieToken, getSessionSecret(db));
  }
  return null;
}

export async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic CSRF custom header guard when cookie auth is used on state-changing routes
  const requireCsrfHeaderOnCookie = (req: Request, res: Response, next: NextFunction) => {
    const hasBearer =
      typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
    if (hasBearer) {
      next();
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE] && req.headers['x-requested-with'] !== 'CopaManager') {
      res.status(403).json({ error: 'Cabeçalho de proteção ausente.' });
      return;
    }
    next();
  };

  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const db = loadDb();
    const session = extractSession(req, db);
    if (!session || session.role !== 'admin' || session.email.toLowerCase() !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Acesso negado' });
      return;
    }
    next();
  };

  // --- PUBLIC CONFIG (NO SECRETS, NO USER PII) ---
  app.get('/api/public/config', (_req, res) => {
    const db = loadDb();
    res.json({
      testMode: db.settings.testMode,
      whatsappLink: db.settings.whatsappLink,
      realPrizeReais: db.settings.realPrizeReais ?? 100,
      defaultTeamMode: db.settings.defaultTeamMode || '11v11',
      defaultMaxClubs: db.settings.defaultMaxClubs || 12,
      auctionCardsPerPlayer: db.settings.auctionCardsPerPlayer || 11,
      draftPickSeconds: db.settings.draftPickSeconds,
      draftPicksPerClub: db.settings.draftPicksPerClub,
      packsPerClub: db.settings.packsPerClub,
      rarityWeights: db.settings.rarityWeights,
      initialBudget: db.settings.initialBudget,
      matchDurationMinutes: db.settings.matchDurationMinutes,
      roundsPerDay: db.settings.roundsPerDay,
      roundTimes: db.settings.roundTimes,
      marketOpenTime: db.settings.marketOpenTime,
      marketCloseTime: db.settings.marketCloseTime,
      marketFrequencyRounds: db.settings.marketFrequencyRounds,
      trainingRoundsPerOvr: db.settings.trainingRoundsPerOvr,
      prizes: db.settings.prizes,
      adminConfigured: hasConfiguredAdminCredentials(db),
      customRooms: db.customRooms.map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind || 'official',
        roomCode: r.roomCode,
        createdByName: r.createdByName || null,
        draftDateTimeIso: r.draftDateTimeIso,
        status: r.status,
        humanCount: r.playerCodes.length,
        maxClubs: r.maxClubs,
        teamMode: r.teamMode || '11v11',
        auctionCardsPerPlayer: r.auctionCardsPerPlayer || db.settings.auctionCardsPerPlayer || 11,
        matchSlots: r.matchSlots,
      })),
    });
  });

  // --- ANY USER CAN CREATE A FRIENDS ROOM ---
  app.post('/api/rooms/friends', requireCsrfHeaderOnCookie, (req, res) => {
    const db = loadDb();
    const session = extractSession(req, db);
    const { name, creatorName, maxClubs, draftPickSeconds, teamMode, auctionCardsPerPlayer } = req.body || {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (cleanName.length < 3 || cleanName.length > 60) {
      res.status(400).json({ error: 'Informe um nome para a sala (mínimo 3 caracteres).' });
      return;
    }

    const sessionUser =
      session && session.role === 'player'
        ? db.users.find((u) => u.id === session.sub)
        : undefined;

    const cleanCreator =
      typeof creatorName === 'string' && creatorName.trim()
        ? creatorName.trim().slice(0, 40)
        : sessionUser?.name || 'Técnico Anfitrião';

    const existingRoomCodes = new Set(db.customRooms.map((r) => r.roomCode));
    const roomCode = generateUniqueRoomCode(existingRoomCodes, 'AMG');
    const nextRoomId = db.customRooms.reduce((m, r) => Math.max(m, r.id), 6) + 1;

    const initialPlayerCodes: string[] = [];
    if (sessionUser) {
      initialPlayerCodes.push(sessionUser.teamCode);
      sessionUser.roomId = nextRoomId;
    }

    const cleanTeamMode: '11v11' | '5v5' = teamMode === '5v5' ? '5v5' : '11v11';
    const cleanCardsPerPlayer = Math.max(
      3,
      Math.min(25, Number(auctionCardsPerPlayer) || db.settings.auctionCardsPerPlayer || 11)
    );
    const cleanMaxClubs = Math.max(4, Math.min(12, Number(maxClubs) || db.settings.defaultMaxClubs || 12));

    const roomRecord: AdminRoomSummary = {
      id: nextRoomId,
      name: cleanName,
      kind: 'friends',
      roomCode,
      createdByName: cleanCreator,
      draftDateTimeIso: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      status: 'Aguardando jogadores',
      playerCodes: initialPlayerCodes,
      maxClubs: cleanMaxClubs,
      teamMode: cleanTeamMode,
      auctionCardsPerPlayer: cleanCardsPerPlayer,
      draftPickSeconds: Math.max(
        20,
        Math.min(30, Number(draftPickSeconds) || db.settings.draftPickSeconds)
      ),
      draftPicksPerClub: db.settings.draftPicksPerClub,
      packsPerClub: db.settings.packsPerClub,
      matchSlots: db.settings.roundTimes.slice(0, db.settings.roundsPerDay),
      createdAt: new Date().toISOString(),
    };

    db.customRooms.unshift(roomRecord);
    saveDb(db);

    res.status(201).json({
      ok: true,
      room: {
        id: roomRecord.id,
        name: roomRecord.name,
        kind: roomRecord.kind,
        roomCode: roomRecord.roomCode,
        createdByName: roomRecord.createdByName,
        draftDateTimeIso: roomRecord.draftDateTimeIso,
        status: roomRecord.status,
        humanCount: roomRecord.playerCodes.length,
        maxClubs: roomRecord.maxClubs,
        teamMode: roomRecord.teamMode,
        auctionCardsPerPlayer: roomRecord.auctionCardsPerPlayer,
        matchSlots: roomRecord.matchSlots,
      },
    });
  });

  // --- JOIN ROOM BY CODE (ROOM CODE OR PLAYER CODE) OR ROOM ID ---
  app.post('/api/rooms/join', requireCsrfHeaderOnCookie, (req, res) => {
    const db = loadDb();
    const session = extractSession(req, db);
    const { code, roomId } = req.body || {};
    const cleanCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const numericRoomId = Number(roomId);

    const sessionUser =
      session && session.role === 'player'
        ? db.users.find((u) => u.id === session.sub)
        : undefined;

    let room: AdminRoomSummary | undefined;
    if (Number.isInteger(numericRoomId) && numericRoomId > 0) {
      room = db.customRooms.find((r) => r.id === numericRoomId);
    }
    if (!room && cleanCode) {
      room = db.customRooms.find(
        (r) =>
          r.roomCode.toUpperCase() === cleanCode ||
          r.playerCodes.some((pc) => pc.toUpperCase() === cleanCode)
      );
    }

    if (!room) {
      res.status(404).json({
        error: 'Sala ou código não encontrado. Confira o código da sala (ex: AMG-XXXX ou OF-XXXX).',
      });
      return;
    }

    if (room.kind === 'official' && sessionUser && !sessionUser.canWinPrizes) {
      res.status(403).json({
        error: 'Menores de 18 anos não podem entrar em salas oficiais com prêmios reais. Use uma sala com amigos ou o Modo Treino.',
      });
      return;
    }

    const alreadyInRoom =
      sessionUser && room.playerCodes.includes(sessionUser.teamCode);
    if (!alreadyInRoom && room.playerCodes.length >= room.maxClubs) {
      res.status(400).json({ error: 'Esta sala já atingiu o limite máximo de jogadores.' });
      return;
    }

    if (sessionUser) {
      if (!alreadyInRoom) {
        room.playerCodes.push(sessionUser.teamCode);
      }
      sessionUser.roomId = room.id;
      saveDb(db);
    }

    res.json({
      ok: true,
      room: {
        id: room.id,
        name: room.name,
        kind: room.kind,
        roomCode: room.roomCode,
        createdByName: room.createdByName || null,
        draftDateTimeIso: room.draftDateTimeIso,
        status: room.status,
        humanCount: room.playerCodes.length,
        maxClubs: room.maxClubs,
        teamMode: room.teamMode || '11v11',
        auctionCardsPerPlayer: room.auctionCardsPerPlayer || db.settings.auctionCardsPerPlayer || 11,
        matchSlots: room.matchSlots,
      },
    });
  });

  // --- SESSION INSPECTION ---
  app.get('/api/auth/me', (req, res) => {
    const db = loadDb();
    const session = extractSession(req, db);
    if (!session) {
      res.json({ authenticated: false, role: null, user: null });
      return;
    }
    if (session.role === 'admin' && session.email.toLowerCase() === ADMIN_EMAIL) {
      res.json({
        authenticated: true,
        role: 'admin',
        email: session.email,
        user: null,
      });
      return;
    }
    const found = db.users.find((u) => u.id === session.sub);
    if (!found) {
      res.json({ authenticated: false, role: null, user: null });
      return;
    }
    res.json({
      authenticated: true,
      role: 'player',
      user: sanitizeUserForClient(found),
    });
  });

  // --- PLAYER REGISTRATION ---
  app.post('/api/auth/register', (req, res) => {
    const { name, phone, age, email, password, consentAccepted } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const numAge = Number(age);
    const rawPassword = typeof password === 'string' ? password : '';

    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'Informe seu nome completo (mínimo 2 caracteres).' });
      return;
    }
    const phoneCheck = isValidBrazilianPhone(cleanPhone);
    if (!phoneCheck.valid) {
      res.status(400).json({ error: 'Informe um número de WhatsApp/telefone válido com DDD (10 ou 11 dígitos).' });
      return;
    }
    if (!Number.isInteger(numAge) || numAge < 10 || numAge > 110) {
      res.status(400).json({ error: 'Informe uma idade numérica válida (10 a 110).' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (cleanEmail === ADMIN_EMAIL) {
      res.status(400).json({ error: 'Este e-mail não está disponível para cadastro comum.' });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
      return;
    }
    if (consentAccepted !== true) {
      res.status(400).json({
        error: 'É obrigatório aceitar a Política de Privacidade e os Termos de Uso para criar a conta.',
      });
      return;
    }

    const db = loadDb();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
      return;
    }

    const existingCodes = new Set(db.users.map((u) => u.teamCode));
    const teamCode = generateUniqueTeamCode(existingCodes);
    const { hash, salt } = hashPassword(rawPassword);

    const record: RegisteredUserRecord = {
      id: `usr-${crypto.randomUUID()}`,
      name: cleanName,
      phone: phoneCheck.normalized,
      age: numAge,
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      teamCode,
      teamName: null,
      shortName: null,
      tag: null,
      roomId: null,
      canWinPrizes: numAge >= 18,
      consentAcceptedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      resetCodeHash: null,
      resetCodeExpiresAt: null,
    };

    db.users.unshift(record);
    saveDb(db);

    const ttlMs = 24 * 3600 * 1000;
    const token = signSessionToken(
      { sub: record.id, email: record.email, role: 'player', exp: Date.now() + ttlMs },
      getSessionSecret(db)
    );
    setSessionCookie(res, token, ttlMs);

    res.status(201).json({
      token,
      user: sanitizeUserForClient(record),
    });
  });

  // --- PLAYER LOGIN (RATE LIMITED + LOCKOUT) ---
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const ip = getClientIp(req);
    const limitKeys = [`player-ip:${ip}`, `player-email:${cleanEmail}`];

    const lock = checkLockout(limitKeys);
    if (lock.locked) {
      res.status(429).json({
        error: `Muitas tentativas incorretas. Aguarde ${Math.ceil(lock.retryAfterSeconds / 60)} minuto(s) e tente novamente.`,
        retryAfterSeconds: lock.retryAfterSeconds,
      });
      return;
    }

    if (!cleanEmail || !rawPassword || cleanEmail === ADMIN_EMAIL) {
      recordFailure(limitKeys);
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !verifyPassword(rawPassword, user.passwordHash, user.passwordSalt)) {
      const fail = recordFailure(limitKeys);
      res.status(fail.lockedNow ? 429 : 401).json({
        error: fail.lockedNow
          ? 'Muitas tentativas incorretas. Acesso temporariamente bloqueado por 15 minutos.'
          : `E-mail ou senha inválidos. Restam ${fail.remainingAttempts} tentativa(s).`,
      });
      return;
    }

    clearFailures(limitKeys);
    const ttlMs = 24 * 3600 * 1000;
    const token = signSessionToken(
      { sub: user.id, email: user.email, role: 'player', exp: Date.now() + ttlMs },
      getSessionSecret(db)
    );
    setSessionCookie(res, token, ttlMs);
    res.json({ token, user: sanitizeUserForClient(user) });
  });

  // --- PASSWORD RECOVERY ---
  app.post('/api/auth/recover-request', (req, res) => {
    const { email, phone } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanDigits = typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
    const ip = getClientIp(req);
    const limitKeys = [`recover-ip:${ip}`];

    const lock = checkLockout(limitKeys);
    if (lock.locked) {
      res.status(429).json({
        error: 'Limite de solicitações atingido. Aguarde alguns minutos.',
      });
      return;
    }

    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.phone === cleanDigits
    );
    if (!user) {
      recordFailure(limitKeys);
      res.status(400).json({
        error: 'Não foi possível validar e-mail e telefone com DDD informados.',
      });
      return;
    }

    clearFailures(limitKeys);
    const code = String(crypto.randomInt(100000, 999999));
    const hashed = hashPassword(code, user.id);
    user.resetCodeHash = hashed.hash;
    user.resetCodeExpiresAt = Date.now() + 15 * 60 * 1000;
    saveDb(db);

    res.json({
      ok: true,
      message: 'Código de recuperação gerado com validade de 15 minutos.',
      ...(IS_PROD ? {} : { verificationCodePreview: code }),
    });
  });

  app.post('/api/auth/recover-reset', (req, res) => {
    const { email, verificationCode, newPassword } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const code = typeof verificationCode === 'string' ? verificationCode.trim() : '';
    const rawPassword = typeof newPassword === 'string' ? newPassword : '';
    const ip = getClientIp(req);
    const limitKeys = [`reset-ip:${ip}`, `reset-email:${cleanEmail}`];

    const lock = checkLockout(limitKeys);
    if (lock.locked) {
      res.status(429).json({ error: 'Muitas tentativas incorretas. Tente novamente em 15 minutos.' });
      return;
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetCodeExpiresAt ||
      Date.now() > user.resetCodeExpiresAt ||
      !verifyPassword(code, user.resetCodeHash, user.id)
    ) {
      recordFailure(limitKeys);
      res.status(400).json({ error: 'Código de verificação inválido ou expirado.' });
      return;
    }

    clearFailures(limitKeys);
    const { hash, salt } = hashPassword(rawPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.resetCodeHash = null;
    user.resetCodeExpiresAt = null;
    saveDb(db);

    res.json({ ok: true, message: 'Senha redefinida com sucesso! Você já pode entrar.' });
  });

  // --- PLAYER UPDATE TEAM INFO (LINKS CODE XXX-XXX-XXX TO CLUB NAME) ---
  app.post('/api/auth/team', requireCsrfHeaderOnCookie, (req, res) => {
    const db = loadDb();
    const session = extractSession(req, db);
    if (!session || session.role !== 'player') {
      res.status(401).json({ error: 'Faça login para salvar os dados do time.' });
      return;
    }
    const user = db.users.find((u) => u.id === session.sub);
    if (!user) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    const { teamName, shortName, tag } = req.body || {};
    if (typeof teamName === 'string' && teamName.trim()) user.teamName = teamName.trim().slice(0, 40);
    if (typeof shortName === 'string' && shortName.trim()) user.shortName = shortName.trim().toUpperCase().slice(0, 18);
    if (typeof tag === 'string' && tag.trim()) user.tag = tag.trim().toUpperCase().slice(0, 3);
    saveDb(db);
    res.json({ ok: true, user: sanitizeUserForClient(user) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // --- ADMIN AUTH (ONLY guhzin75@gmail.com + ENV OR FIRST-RUN CLAIM) ---
  app.post('/api/auth/admin-setup', (req, res) => {
    const db = loadDb();
    if (hasConfiguredAdminCredentials(db)) {
      res.status(403).json({ error: 'Acesso negado' });
      return;
    }
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    if (cleanEmail !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Acesso negado' });
      return;
    }
    if (rawPassword.length < 8) {
      res.status(400).json({ error: 'A senha de administrador deve ter pelo menos 8 caracteres.' });
      return;
    }
    const { hash, salt } = hashPassword(rawPassword);
    db.adminPasswordHash = hash;
    db.adminPasswordSalt = salt;
    saveDb(db);

    const ttlMs = 8 * 3600 * 1000;
    const token = signSessionToken(
      { sub: 'admin-owner', email: ADMIN_EMAIL, role: 'admin', exp: Date.now() + ttlMs },
      getSessionSecret(db)
    );
    setSessionCookie(res, token, ttlMs);
    res.json({ ok: true, token, email: ADMIN_EMAIL });
  });

  app.post('/api/auth/admin-login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const ip = getClientIp(req);
    const limitKeys = [`admin-ip:${ip}`, `admin-email:${cleanEmail}`];

    const lock = checkLockout(limitKeys);
    if (lock.locked) {
      res.status(429).json({
        error: `Muitas tentativas de acesso administrativo. Bloqueado por ${Math.ceil(
          lock.retryAfterSeconds / 60
        )} minuto(s).`,
        retryAfterSeconds: lock.retryAfterSeconds,
      });
      return;
    }

    const db = loadDb();
    if (!hasConfiguredAdminCredentials(db)) {
      res.status(409).json({
        error: 'Senha de administrador ainda não configurada.',
        needsSetup: true,
      });
      return;
    }

    if (cleanEmail !== ADMIN_EMAIL || !verifyAdminPassword(db, rawPassword)) {
      const fail = recordFailure(limitKeys);
      res.status(fail.lockedNow ? 429 : 403).json({
        error: fail.lockedNow
          ? 'Acesso negado. Muitas tentativas incorretas — bloqueado temporariamente por 15 minutos.'
          : 'Acesso negado. Credenciais de administrador inválidas.',
      });
      return;
    }

    clearFailures(limitKeys);
    const ttlMs = 8 * 3600 * 1000;
    const token = signSessionToken(
      { sub: 'admin-owner', email: ADMIN_EMAIL, role: 'admin', exp: Date.now() + ttlMs },
      getSessionSecret(db)
    );
    setSessionCookie(res, token, ttlMs);
    res.json({ ok: true, token, email: ADMIN_EMAIL });
  });

  // --- PROTECTED ADMIN ROUTES (ALWAYS ENFORCED ON SERVER) ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = loadDb();
    res.json({
      settings: db.settings,
      players: db.users.map(sanitizeUserForClient),
      customRooms: db.customRooms,
    });
  });

  app.get('/api/admin/players', requireAdmin, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const db = loadDb();
    const matched = db.users.filter((u) => {
      if (!q) return true;
      return (
        u.teamCode.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.teamName || '').toLowerCase().includes(q)
      );
    });
    res.json({ players: matched.map(sanitizeUserForClient) });
  });

  app.put('/api/admin/settings', requireAdmin, requireCsrfHeaderOnCookie, (req, res) => {
    const db = loadDb();
    const body = req.body || {};

    if (typeof body.testMode === 'boolean') {
      db.settings.testMode = body.testMode;
    }
    if (typeof body.realPrizeReais === 'number' && Number.isFinite(body.realPrizeReais)) {
      db.settings.realPrizeReais = Math.max(0, Math.min(1000000, Math.round(body.realPrizeReais)));
    }
    if (body.defaultTeamMode === '11v11' || body.defaultTeamMode === '5v5') {
      db.settings.defaultTeamMode = body.defaultTeamMode;
    }
    if (typeof body.defaultMaxClubs === 'number') {
      db.settings.defaultMaxClubs = Math.max(4, Math.min(12, Math.round(body.defaultMaxClubs)));
    }
    if (typeof body.auctionCardsPerPlayer === 'number') {
      db.settings.auctionCardsPerPlayer = Math.max(3, Math.min(25, Math.round(body.auctionCardsPerPlayer)));
    }
    if (typeof body.whatsappLink === 'string') {
      const trimmed = body.whatsappLink.trim();
      if (trimmed && !/^https?:\/\//i.test(trimmed)) {
        res.status(400).json({ error: 'O link do WhatsApp deve começar com https:// ou http://' });
        return;
      }
      db.settings.whatsappLink = trimmed.slice(0, 300);
    }
    if (typeof body.draftPickSeconds === 'number') {
      db.settings.draftPickSeconds = Math.max(20, Math.min(30, Math.round(body.draftPickSeconds)));
    }
    if (typeof body.draftPicksPerClub === 'number') {
      db.settings.draftPicksPerClub = Math.max(2, Math.min(8, Math.round(body.draftPicksPerClub)));
    }
    if (typeof body.packsPerClub === 'number') {
      db.settings.packsPerClub = Math.max(2, Math.min(8, Math.round(body.packsPerClub)));
    }
    if (typeof body.initialBudget === 'number') {
      db.settings.initialBudget = Math.max(50, Math.min(500, Math.round(body.initialBudget)));
    }
    if (typeof body.matchDurationMinutes === 'number') {
      db.settings.matchDurationMinutes = Math.max(5, Math.min(10, Math.round(body.matchDurationMinutes)));
    }
    if (typeof body.roundsPerDay === 'number') {
      db.settings.roundsPerDay = Math.max(1, Math.min(10, Math.round(body.roundsPerDay)));
    }
    if (Array.isArray(body.roundTimes)) {
      const cleanedTimes = body.roundTimes
        .map((t: unknown) => String(t || '').trim())
        .filter((t: string) => /^\d{2}:\d{2}$/.test(t));
      if (cleanedTimes.length > 0) {
        db.settings.roundTimes = cleanedTimes.slice(0, 12);
      }
    }
    if (typeof body.marketOpenTime === 'string' && /^\d{2}:\d{2}$/.test(body.marketOpenTime.trim())) {
      db.settings.marketOpenTime = body.marketOpenTime.trim();
    }
    if (typeof body.marketCloseTime === 'string' && /^\d{2}:\d{2}$/.test(body.marketCloseTime.trim())) {
      db.settings.marketCloseTime = body.marketCloseTime.trim();
    }
    if (typeof body.marketFrequencyRounds === 'number') {
      db.settings.marketFrequencyRounds = Math.max(1, Math.min(12, Math.round(body.marketFrequencyRounds)));
    }
    if (typeof body.trainingRoundsPerOvr === 'number') {
      db.settings.trainingRoundsPerOvr = Math.max(1, Math.min(6, Math.round(body.trainingRoundsPerOvr)));
    }
    if (body.rarityWeights && typeof body.rarityWeights === 'object') {
      const rw = body.rarityWeights;
      db.settings.rarityWeights = {
        bronze: Math.max(5, Math.min(80, Number(rw.bronze) || 40)),
        prata: Math.max(5, Math.min(70, Number(rw.prata) || 35)),
        ouro: Math.max(1, Math.min(50, Number(rw.ouro) || 17)),
        ouroEspecial: Math.max(1, Math.min(30, Number(rw.ouroEspecial) || 7)),
        lendario: Math.max(1, Math.min(15, Number(rw.lendario) || 1)),
      };
    }
    if (body.prizes && typeof body.prizes === 'object') {
      const p1 = Math.max(4, Number(body.prizes.firstPlace) || 25);
      const p2 = Math.min(p1 - 1, Math.max(3, Number(body.prizes.secondPlace) || 16));
      const p3 = Math.min(p2 - 1, Math.max(2, Number(body.prizes.thirdPlace) || 10));
      const p4 = Math.min(p3 - 1, Math.max(1, Number(body.prizes.fourthPlace) || 6));
      db.settings.prizes = { firstPlace: p1, secondPlace: p2, thirdPlace: p3, fourthPlace: p4 };
    }

    saveDb(db);
    res.json({ ok: true, settings: db.settings });
  });

  app.post('/api/admin/rooms', requireAdmin, requireCsrfHeaderOnCookie, (req, res) => {
    const db = loadDb();
    const {
      name,
      draftDateTimeIso,
      playerCodes,
      maxClubs,
      teamMode,
      auctionCardsPerPlayer,
      draftPickSeconds,
      draftPicksPerClub,
      packsPerClub,
      matchSlots,
      status,
    } = req.body || {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (cleanName.length < 3 || cleanName.length > 60) {
      res.status(400).json({ error: 'Informe o nome da sala (mínimo 3 caracteres).' });
      return;
    }

    const codesInput: string[] = Array.isArray(playerCodes)
      ? Array.from(
          new Set(
            playerCodes
              .map((c: unknown) => String(c || '').trim().toUpperCase())
              .filter((c: string) => /^[A-Z0-9]{3}-[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(c))
          )
        ).slice(0, 12)
      : [];

    // Block under-18 players from official prize rooms
    const underage = codesInput.filter((code) => {
      const usr = db.users.find((u) => u.teamCode === code);
      return usr && !usr.canWinPrizes;
    });
    if (underage.length > 0) {
      res.status(400).json({
        error: `Jogadores menores de 18 anos não podem entrar em salas oficiais com prêmios (${underage.join(', ')}).`,
      });
      return;
    }

    const nextRoomId =
      db.customRooms.reduce((m, r) => Math.max(m, r.id), 6) + 1;

    codesInput.forEach((code) => {
      const usr = db.users.find((u) => u.teamCode === code);
      if (usr) {
        usr.roomId = nextRoomId;
      }
    });

    const existingRoomCodes = new Set(db.customRooms.map((r) => r.roomCode));
    const roomCode = generateUniqueRoomCode(existingRoomCodes, 'OF');
    const cleanTeamMode: '11v11' | '5v5' = teamMode === '5v5' ? '5v5' : db.settings.defaultTeamMode || '11v11';
    const cleanCardsPerPlayer = Math.max(
      3,
      Math.min(25, Number(auctionCardsPerPlayer) || db.settings.auctionCardsPerPlayer || 11)
    );

    const roomRecord: AdminRoomSummary = {
      id: nextRoomId,
      name: cleanName,
      kind: 'official',
      roomCode,
      createdByName: 'Administrador Oficial',
      draftDateTimeIso:
        typeof draftDateTimeIso === 'string' && draftDateTimeIso
          ? draftDateTimeIso
          : new Date(Date.now() + 3600 * 1000).toISOString(),
      status:
        status === 'Leilão agendado' ||
        status === 'Campeonato em andamento' ||
        status === 'Encerrada'
          ? status
          : codesInput.length > 0
          ? 'Leilão agendado'
          : 'Aguardando jogadores',
      playerCodes: codesInput,
      maxClubs: Math.max(4, Math.min(12, Number(maxClubs) || db.settings.defaultMaxClubs || 12)),
      teamMode: cleanTeamMode,
      auctionCardsPerPlayer: cleanCardsPerPlayer,
      draftPickSeconds: Math.max(20, Math.min(30, Number(draftPickSeconds) || db.settings.draftPickSeconds)),
      draftPicksPerClub: Math.max(2, Math.min(8, Number(draftPicksPerClub) || db.settings.draftPicksPerClub)),
      packsPerClub: Math.max(2, Math.min(8, Number(packsPerClub) || db.settings.packsPerClub)),
      matchSlots:
        Array.isArray(matchSlots) && matchSlots.length > 0
          ? matchSlots
          : db.settings.roundTimes.slice(0, db.settings.roundsPerDay),
      createdAt: new Date().toISOString(),
    };

    db.customRooms.unshift(roomRecord);
    saveDb(db);
    res.status(201).json({ ok: true, room: roomRecord });
  });

  app.put('/api/admin/rooms/:id', requireAdmin, requireCsrfHeaderOnCookie, (req, res) => {
    const roomId = Number(req.params.id);
    const db = loadDb();
    const room = db.customRooms.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ error: 'Sala não encontrada.' });
      return;
    }
    const { status, draftDateTimeIso, name } = req.body || {};
    if (typeof name === 'string' && name.trim().length >= 3) {
      room.name = name.trim().slice(0, 60);
    }
    if (typeof draftDateTimeIso === 'string' && draftDateTimeIso) {
      room.draftDateTimeIso = draftDateTimeIso;
    }
    if (
      status === 'Aguardando jogadores' ||
      status === 'Leilão agendado' ||
      status === 'Campeonato em andamento' ||
      status === 'Encerrada'
    ) {
      room.status = status;
    }
    saveDb(db);
    res.json({ ok: true, room });
  });

  app.delete('/api/admin/rooms/:id', requireAdmin, requireCsrfHeaderOnCookie, (req, res) => {
    const roomId = Number(req.params.id);
    const db = loadDb();
    const before = db.customRooms.length;
    db.customRooms = db.customRooms.filter((r) => r.id !== roomId);
    if (db.customRooms.length === before) {
      res.status(404).json({ error: 'Sala não encontrada.' });
      return;
    }
    db.users.forEach((u) => {
      if (u.roomId === roomId) u.roomId = null;
    });
    saveDb(db);
    res.json({ ok: true });
  });

  // Mount Vite middlewares in dev OR static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const app = await createApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CopaManager server listening on http://0.0.0.0:${PORT}`);
  });
}
