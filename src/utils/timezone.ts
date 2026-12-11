// ============================================================================
// FORMATAÇÃO E CÁLCULOS NO FUSO OFICIAL DE BRASÍLIA (America/Sao_Paulo)
// ============================================================================

export const BRASILIA_TZ = 'America/Sao_Paulo';

export function formatBrasiliaDateTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return 'Data inválida';
  const fmt = new Intl.DateTimeFormat('pt-BR', {
    timeZone: BRASILIA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${fmt.format(d)} (Horário de Brasília)`;
}

export function formatBrasiliaDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return 'Data inválida';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: BRASILIA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatBrasiliaTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '--:--';
  const timeStr = new Intl.DateTimeFormat('pt-BR', {
    timeZone: BRASILIA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return `${timeStr} (Horário de Brasília)`;
}

/**
 * Converte data (YYYY-MM-DD) e hora (HH:MM) informadas pelo admin como
 * Horário de Brasília (UTC-03:00 fixo, sem horário de verão desde 2019).
 */
export function buildBrasiliaIso(dateYmd: string, timeHm: string): string {
  const cleanDate = dateYmd.trim();
  const cleanTime = timeHm.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !/^\d{2}:\d{2}$/.test(cleanTime)) {
    throw new Error('Data ou horário inválido. Use AAAA-MM-DD e HH:MM.');
  }
  const iso = `${cleanDate}T${cleanTime}:00-03:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Data/horário fora do calendário.');
  }
  return iso;
}

/**
 * Retorna a data YYYY-MM-DD atual em Brasília e o próximo dia caso passe da meia-noite.
 */
export function getBrasiliaTodayAndTomorrow(): {
  todayYmd: string;
  tomorrowYmd: string;
  nowTimeHm: string;
} {
  const now = new Date();
  const partsFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: BRASILIA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(partsFmt.formatToParts(now).map((p) => [p.type, p.value]));
  const todayYmd = `${parts.year}-${parts.month}-${parts.day}`;
  const nowTimeHm = `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`;

  const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
  const tomParts = Object.fromEntries(partsFmt.formatToParts(tomorrow).map((p) => [p.type, p.value]));
  const tomorrowYmd = `${tomParts.year}-${tomParts.month}-${tomParts.day}`;

  return { todayYmd, tomorrowYmd, nowTimeHm };
}

/**
 * Calcula a data e horário exatos em Brasília de um horário futuro adicionando minutos,
 * tratando corretamente virada de meia-noite e troca de dia.
 */
export function addMinutesBrasilia(baseIso: string, minutesToAdd: number): {
  iso: string;
  formatted: string;
  dateBr: string;
  timeBr: string;
} {
  const base = new Date(baseIso);
  const next = new Date(base.getTime() + minutesToAdd * 60 * 1000);
  return {
    iso: next.toISOString(),
    formatted: formatBrasiliaDateTime(next),
    dateBr: formatBrasiliaDate(next),
    timeBr: formatBrasiliaTime(next),
  };
}

export interface CalendarDaySchedule {
  dayIndex: number;
  dateBr: string;
  rounds: { round: number; time: string }[];
  marketWindow: string;
}

export interface SeasonCalendarPreview {
  draftBrasilia: string;
  brasileiraoStartDateBr: string;
  brasileiraoEndDateBr: string;
  totalDaysBrasileirao: number;
  dailySchedule: CalendarDaySchedule[];
  marketDailyWindow: string;
  libertadoresDateBr: string;
  libertadoresSchedule: { round: number; label: string; time: string }[];
}

export const LIBERTADORES_SCHEDULE_SLOTS: { round: number; label: string; time: string }[] = [
  { round: 1, label: 'Grupos · Rodada 1 (12 jogos)', time: '09:00' },
  { round: 2, label: 'Grupos · Rodada 2 (12 jogos)', time: '10:30' },
  { round: 3, label: 'Grupos · Rodada 3 (12 jogos)', time: '12:00' },
  { round: 4, label: 'Pré-Quartas (4 jogos · 2 piores 1ºs + 6 2ºs)', time: '13:30' },
  { round: 5, label: 'Quartas de Final (4 jogos · 4 melhores 1ºs + vencedores)', time: '15:00' },
  { round: 6, label: 'Semifinais (2 jogos)', time: '16:30' },
  { round: 7, label: 'Grande Final (Campeão)', time: '18:00' },
];

/**
 * Gera a previsão completa de datas e horários (Horário de Brasília) para os
 * 22 jogos do Brasileirão (~4 dias com 6 rodadas/dia), janela diária de mercado (20h às 08h)
 * e a Libertadores em 1 único dia (7 rodadas de 09:00 às 18:00).
 */
export function buildSeasonCalendarPreview(
  draftIso: string,
  roundsPerDay = 6,
  roundTimes: string[] = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'],
  marketOpenTime = '20:00',
  marketCloseTime = '08:00'
): SeasonCalendarPreview {
  const safeBase = Number.isNaN(new Date(draftIso).getTime()) ? new Date() : new Date(draftIso);
  const perDay = Math.max(1, Math.min(12, Math.round(roundsPerDay)));
  const times = (roundTimes.length > 0 ? roundTimes : ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00']).slice(
    0,
    perDay
  );
  while (times.length < perDay) {
    const lastHour = 9 + times.length * 2;
    times.push(`${String(lastHour % 24).padStart(2, '0')}:00`);
  }

  // Determine Brasília date parts of draft
  const partsFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: BRASILIA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(partsFmt.formatToParts(safeBase).map((p) => [p.type, p.value]));
  const draftHour = Number(parts.hour === '24' ? '0' : parts.hour);
  const firstSlotHour = Number(times[0].split(':')[0]) || 9;

  // If Draft starts before the first match time - 1h, Brasileirão can start same day; otherwise next day
  const startDayOffset = draftHour < firstSlotHour - 1 ? 0 : 1;
  const anchorNoon = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00-03:00`);
  const dayMs = 24 * 3600 * 1000;

  const totalDays = Math.ceil(22 / perDay);
  const dailySchedule: CalendarDaySchedule[] = [];

  for (let d = 0; d < totalDays; d++) {
    const dayDate = new Date(anchorNoon.getTime() + (startDayOffset + d) * dayMs);
    const dateBr = formatBrasiliaDate(dayDate);
    const rounds: { round: number; time: string }[] = [];
    for (let s = 0; s < perDay; s++) {
      const roundNum = d * perDay + s + 1;
      if (roundNum <= 22) {
        rounds.push({ round: roundNum, time: times[s] });
      }
    }
    dailySchedule.push({
      dayIndex: d + 1,
      dateBr,
      rounds,
      marketWindow: `${marketOpenTime} às ${marketCloseTime} (Horário de Brasília)`,
    });
  }

  const libDayDate = new Date(anchorNoon.getTime() + (startDayOffset + totalDays) * dayMs);

  return {
    draftBrasilia: formatBrasiliaDateTime(safeBase),
    brasileiraoStartDateBr: dailySchedule[0]?.dateBr || formatBrasiliaDate(anchorNoon),
    brasileiraoEndDateBr: dailySchedule[dailySchedule.length - 1]?.dateBr || formatBrasiliaDate(anchorNoon),
    totalDaysBrasileirao: totalDays,
    dailySchedule,
    marketDailyWindow: `${marketOpenTime} às ${marketCloseTime} do dia seguinte (Horário de Brasília)`,
    libertadoresDateBr: formatBrasiliaDate(libDayDate),
    libertadoresSchedule: LIBERTADORES_SCHEDULE_SLOTS,
  };
}
