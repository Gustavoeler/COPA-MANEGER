import { RarityWeights, TeamMode } from '../types/game';

export interface AuthUserProfile {
  id: string;
  name: string;
  phone: string;
  age: number;
  email: string;
  teamCode: string;
  teamName: string | null;
  shortName: string | null;
  tag: string | null;
  roomId: number | null;
  canWinPrizes: boolean;
  createdAt: string;
}

export interface PublicRoomSummary {
  id: number;
  name: string;
  kind: 'official' | 'friends';
  roomCode: string;
  createdByName?: string | null;
  draftDateTimeIso: string;
  status: 'Aguardando jogadores' | 'Leilão agendado' | 'Campeonato em andamento' | 'Encerrada';
  humanCount: number;
  maxClubs: number;
  teamMode?: TeamMode;
  auctionCardsPerPlayer?: number;
  matchSlots: string[];
}

export interface PublicConfigResponse {
  testMode: boolean;
  whatsappLink: string;
  realPrizeReais: number;
  defaultTeamMode?: TeamMode;
  defaultMaxClubs?: number;
  auctionCardsPerPlayer?: number;
  draftPickSeconds: number;
  draftPicksPerClub: number;
  packsPerClub: number;
  rarityWeights: RarityWeights;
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
  adminConfigured: boolean;
  customRooms: PublicRoomSummary[];
}

export interface AdminRoomRecord extends PublicRoomSummary {
  playerCodes: string[];
  draftPickSeconds: number;
  draftPicksPerClub: number;
  packsPerClub: number;
  createdAt: string;
}

// Session token held ONLY in JS memory (plus HttpOnly cookie on server) — never in localStorage.
let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'CopaManager',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Erro ao comunicar com o servidor.') as Error & {
      status?: number;
      needsSetup?: boolean;
    };
    err.status = res.status;
    err.needsSetup = Boolean(data.needsSetup);
    throw err;
  }
  return data as T;
}

export async function fetchPublicConfig(): Promise<PublicConfigResponse> {
  return apiFetch<PublicConfigResponse>('/api/public/config');
}

export async function createFriendRoom(payload: {
  name: string;
  creatorName?: string;
  maxClubs?: number;
  teamMode?: TeamMode;
  auctionCardsPerPlayer?: number;
  draftPickSeconds?: number;
}): Promise<{ ok: boolean; room: PublicRoomSummary }> {
  return apiFetch('/api/rooms/friends', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function joinPublicRoom(payload: {
  code?: string;
  roomId?: number;
}): Promise<{ ok: boolean; room: PublicRoomSummary }> {
  return apiFetch('/api/rooms/join', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSessionMe(): Promise<{
  authenticated: boolean;
  role: 'player' | 'admin' | null;
  email?: string;
  user: AuthUserProfile | null;
}> {
  return apiFetch('/api/auth/me');
}

export async function registerPlayerAccount(payload: {
  name: string;
  phone: string;
  age: number;
  email: string;
  password: string;
  consentAccepted: boolean;
}): Promise<{ token: string; user: AuthUserProfile }> {
  const res = await apiFetch<{ token: string; user: AuthUserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function loginPlayerAccount(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUserProfile }> {
  const res = await apiFetch<{ token: string; user: AuthUserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function requestPasswordRecovery(payload: {
  email: string;
  phone: string;
}): Promise<{ ok: boolean; message: string; verificationCodePreview?: string }> {
  return apiFetch('/api/auth/recover-request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function resetPasswordWithCode(payload: {
  email: string;
  verificationCode: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiFetch('/api/auth/recover-reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveUserTeamIdentity(payload: {
  teamName: string;
  shortName: string;
  tag: string;
}): Promise<{ ok: boolean; user: AuthUserProfile }> {
  return apiFetch('/api/auth/team', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutAccount(): Promise<void> {
  setMemoryAuthToken(null);
  await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
}

export async function adminSetupPassword(payload: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; token: string; email: string }> {
  const res = await apiFetch<{ ok: boolean; token: string; email: string }>(
    '/api/auth/admin-setup',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  setMemoryAuthToken(res.token);
  return res;
}

export async function adminLogin(payload: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; token: string; email: string }> {
  const res = await apiFetch<{ ok: boolean; token: string; email: string }>(
    '/api/auth/admin-login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  setMemoryAuthToken(res.token);
  return res;
}

export async function fetchAdminOverview(): Promise<{
  settings: PublicConfigResponse;
  players: AuthUserProfile[];
  customRooms: AdminRoomRecord[];
}> {
  return apiFetch('/api/admin/overview');
}

export async function searchAdminPlayers(query: string): Promise<{ players: AuthUserProfile[] }> {
  return apiFetch(`/api/admin/players?q=${encodeURIComponent(query)}`);
}

export async function updateAdminServerSettings(
  patch: Partial<{
    testMode: boolean;
    whatsappLink: string;
    realPrizeReais: number;
    defaultTeamMode: TeamMode;
    defaultMaxClubs: number;
    auctionCardsPerPlayer: number;
    draftPickSeconds: number;
    draftPicksPerClub: number;
    packsPerClub: number;
    rarityWeights: RarityWeights;
    initialBudget: number;
    matchDurationMinutes: number;
    roundsPerDay: number;
    roundTimes: string[];
    marketOpenTime: string;
    marketCloseTime: string;
    marketFrequencyRounds: number;
    trainingRoundsPerOvr: number;
    prizes: PublicConfigResponse['prizes'];
  }>
): Promise<{ ok: boolean; settings: PublicConfigResponse }> {
  return apiFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function createAdminRoom(payload: {
  name: string;
  draftDateTimeIso: string;
  playerCodes: string[];
  maxClubs: number;
  teamMode?: TeamMode;
  auctionCardsPerPlayer?: number;
  draftPickSeconds: number;
  draftPicksPerClub: number;
  packsPerClub: number;
  matchSlots: string[];
}): Promise<{ ok: boolean; room: AdminRoomRecord }> {
  return apiFetch('/api/admin/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminRoom(
  id: number,
  patch: Partial<{
    name: string;
    draftDateTimeIso: string;
    status: AdminRoomRecord['status'];
  }>
): Promise<{ ok: boolean; room: AdminRoomRecord }> {
  return apiFetch(`/api/admin/rooms/${id}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function deleteAdminRoom(id: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/admin/rooms/${id}`, {
    method: 'DELETE',
  });
}
