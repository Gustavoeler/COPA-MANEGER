import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { ChevronUp, ChevronDown, X, Trophy, Shield } from 'lucide-react';
import { CrestConfig, Match } from '../types/game';
import { CrestSvg } from './CrestSvg';

export interface StandingsRowInput {
  id: string;
  name: string;
  shortName: string;
  tag: string;
  crest: CrestConfig;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

interface RecentMatchSnapshot {
  matchId: string;
  round: number;
  outcome: 'W' | 'D' | 'L';
  scoreLabel: string;
  opponentTag: string;
}

interface StandingsTableProps {
  title: string;
  subtitle?: string;
  rightLabel?: string;
  rows: StandingsRowInput[];
  matches: Match[];
  userClubId: string;
  variant: 'league' | 'libertadores';
  compact?: boolean;
  allClubsForLookup?: { id: string; shortName: string; tag: string }[];
}

function getRecentForm(
  clubId: string,
  matches: Match[],
  lookup: Map<string, { shortName: string; tag: string }>
): RecentMatchSnapshot[] {
  const played = matches
    .filter((m) => m.played && (m.homeClubId === clubId || m.awayClubId === clubId))
    .slice(-5);

  return played.map((m) => {
    const isHome = m.homeClubId === clubId;
    const myG = isHome ? m.homeGoals : m.awayGoals;
    const oppG = isHome ? m.awayGoals : m.homeGoals;
    const oppId = isHome ? m.awayClubId : m.homeClubId;
    const opp = lookup.get(oppId);
    const outcome: 'W' | 'D' | 'L' = myG > oppG ? 'W' : myG === oppG ? 'D' : 'L';
    return {
      matchId: m.id,
      round: m.round,
      outcome,
      scoreLabel: `${myG} x ${oppG}`,
      opponentTag: opp?.tag || 'ADV',
    };
  });
}

function getZoneInfo(
  pos: number,
  total: number,
  variant: 'league' | 'libertadores'
): {
  label: string;
  rowBg: string;
  rankBadgeCls: string;
  zoneBadgeCls: string;
} {
  if (variant === 'libertadores') {
    if (pos <= 2) {
      return {
        label: 'Classificado (Mata-mata)',
        rowBg: 'bg-emerald-50/75 hover:bg-emerald-50',
        rankBadgeCls: 'bg-emerald-600 text-white',
        zoneBadgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    }
    if (pos === total && total >= 4) {
      return {
        label: 'Zona de Eliminação',
        rowBg: 'bg-red-50/65 hover:bg-red-50',
        rankBadgeCls: 'bg-red-100 text-red-700',
        zoneBadgeCls: 'bg-red-100 text-red-700 border-red-200',
      };
    }
    return {
      label: 'Fora da zona de classificação',
      rowBg: 'bg-white hover:bg-slate-50',
      rankBadgeCls: 'bg-slate-100 text-slate-600',
      zoneBadgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  }

  // Brasileirão (12 clubs)
  if (pos <= 4) {
    return {
      label: 'G-4 · Zona da Libertadores',
      rowBg: 'bg-emerald-50/75 hover:bg-emerald-50',
      rankBadgeCls: 'bg-emerald-600 text-white',
      zoneBadgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (pos >= Math.max(10, total - 2)) {
    return {
      label: 'Zona de Rebaixamento',
      rowBg: 'bg-red-50/65 hover:bg-red-50',
      rankBadgeCls: 'bg-red-100 text-red-700',
      zoneBadgeCls: 'bg-red-100 text-red-700 border-red-200',
    };
  }
  return {
    label: 'Meio da Tabela',
    rowBg: 'bg-white hover:bg-slate-50',
    rankBadgeCls: 'bg-slate-100 text-slate-700',
    zoneBadgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

const FormDots: React.FC<{ form: RecentMatchSnapshot[]; size?: 'sm' | 'md' }> = ({
  form,
  size = 'sm',
}) => {
  const dotCls = size === 'sm' ? 'w-2 h-2' : 'w-3 h-3';
  const slots = Array.from({ length: 5 }, (_, i) => form[i] || null);
  return (
    <span className="inline-flex items-center gap-1" aria-label="Últimos 5 jogos">
      {slots.map((item, idx) => (
        <span
          key={idx}
          title={
            item
              ? `R${item.round}: ${item.scoreLabel} vs ${item.opponentTag}`
              : 'Sem jogo disputado'
          }
          className={`${dotCls} rounded-full inline-block ${
            !item
              ? 'bg-slate-200'
              : item.outcome === 'W'
              ? 'bg-emerald-500'
              : item.outcome === 'D'
              ? 'bg-slate-400'
              : 'bg-red-500'
          }`}
        />
      ))}
    </span>
  );
};

export const StandingsTable: React.FC<StandingsTableProps> = ({
  title,
  subtitle,
  rightLabel,
  rows,
  matches,
  userClubId,
  variant,
  compact = false,
  allClubsForLookup,
}) => {
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const prevRanksRef = useRef<Record<string, number>>({});
  const [rankDeltas, setRankDeltas] = useState<Record<string, number>>({});

  useEffect(() => {
    const nextRanks: Record<string, number> = {};
    const deltas: Record<string, number> = {};
    const hadPrevious = Object.keys(prevRanksRef.current).length > 0;

    rows.forEach((r, idx) => {
      const rank = idx + 1;
      nextRanks[r.id] = rank;
      if (hadPrevious && prevRanksRef.current[r.id] !== undefined) {
        const diff = prevRanksRef.current[r.id] - rank;
        if (diff !== 0) deltas[r.id] = diff;
      }
    });

    prevRanksRef.current = nextRanks;
    if (Object.keys(deltas).length > 0) {
      setRankDeltas(deltas);
      const t = window.setTimeout(() => setRankDeltas({}), 1800);
      return () => window.clearTimeout(t);
    }
  }, [rows]);

  const clubLookup = useMemo(() => {
    const map = new Map<string, { shortName: string; tag: string }>();
    rows.forEach((r) => map.set(r.id, { shortName: r.shortName, tag: r.tag }));
    allClubsForLookup?.forEach((c) => map.set(c.id, { shortName: c.shortName, tag: c.tag }));
    return map;
  }, [rows, allClubsForLookup]);

  const formByClub = useMemo(() => {
    const map = new Map<string, RecentMatchSnapshot[]>();
    rows.forEach((r) => {
      map.set(r.id, getRecentForm(r.id, matches, clubLookup));
    });
    return map;
  }, [rows, matches, clubLookup]);

  const selectedIndex = selectedRowId ? rows.findIndex((r) => r.id === selectedRowId) : -1;
  const selectedRow = selectedIndex >= 0 ? rows[selectedIndex] : null;
  const selectedForm = selectedRow ? formByClub.get(selectedRow.id) || [] : [];
  const selectedZone =
    selectedRow && selectedIndex >= 0
      ? getZoneInfo(selectedIndex + 1, rows.length, variant)
      : null;

  return (
    <>
      <section className="bg-white border border-emerald-100 rounded-3xl shadow-sm overflow-hidden">
        {/* Header */}
        <div
          className={`${
            compact ? 'px-4 py-3.5' : 'px-4 sm:px-6 py-4'
          } bg-gradient-to-r from-emerald-700 to-emerald-600 text-white flex items-center justify-between gap-2`}
        >
          <div className="min-w-0">
            <h2 className={`${compact ? 'text-base' : 'text-lg sm:text-xl'} font-extrabold truncate`}>
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] sm:text-xs text-emerald-100 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          {rightLabel && (
            <span className="px-2.5 py-1 rounded-xl bg-white/15 text-white text-xs font-mono font-extrabold whitespace-nowrap shrink-0">
              {rightLabel}
            </span>
          )}
        </div>

        {/* Table (Fits 100% on 360px mobile with zero horizontal scroll!) */}
        <div className="w-full">
          <table className="w-full table-fixed sm:table-auto text-sm border-collapse">
            <thead>
              <tr className="border-b border-emerald-100 text-slate-500 text-[11px] bg-emerald-50/40">
                <th className="py-2.5 pl-2.5 sm:pl-5 pr-1 text-left font-extrabold w-9 sm:w-14">#</th>
                <th className="py-2.5 px-1 text-left font-extrabold">Clube</th>
                <th className="py-2.5 px-1 text-center font-bold w-7 sm:w-11 md:hidden">J</th>
                <th className="py-2.5 px-1 text-center font-extrabold text-emerald-800 w-10 sm:w-14">
                  PTS
                </th>
                <th className="hidden md:table-cell py-2.5 px-2 text-center font-bold">J</th>
                <th className="hidden md:table-cell py-2.5 px-2 text-center font-bold">V</th>
                <th className="hidden md:table-cell py-2.5 px-2 text-center font-bold">E</th>
                <th className="hidden md:table-cell py-2.5 px-2 text-center font-bold">D</th>
                <th className="py-2.5 pl-1 pr-2.5 sm:pr-5 text-center font-bold w-9 sm:w-14">SG</th>
                <th className="hidden xl:table-cell py-2.5 pr-5 pl-2 text-right font-bold">
                  Últ. 5
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((club, idx) => {
                const pos = idx + 1;
                const sg = club.goalsFor - club.goalsAgainst;
                const isUser = club.id === userClubId;
                const zone = getZoneInfo(pos, rows.length, variant);
                const form = formByClub.get(club.id) || [];
                const delta = rankDeltas[club.id] || 0;

                return (
                  <motion.tr
                    key={club.id}
                    layout
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    onClick={() => setSelectedRowId(club.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRowId(club.id);
                      }
                    }}
                    aria-label={`${pos}º ${club.shortName}, ${club.points} pontos. Toque para ver detalhes.`}
                    className={`min-h-[60px] h-[60px] cursor-pointer transition-colors ${
                      isUser
                        ? 'bg-emerald-100/90 hover:bg-emerald-100 ring-1 ring-inset ring-emerald-400'
                        : zone.rowBg
                    } ${delta > 0 ? 'animate-rank-up' : delta < 0 ? 'animate-rank-down' : ''}`}
                  >
                    {/* Posição em destaque */}
                    <td className="pl-2.5 sm:pl-5 pr-1 align-middle">
                      <div className="flex items-center gap-0.5">
                        <span
                          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg font-mono text-xs font-extrabold flex items-center justify-center tabular-nums ${
                            isUser ? 'bg-emerald-700 text-white shadow-2xs' : zone.rankBadgeCls
                          }`}
                        >
                          {pos}
                        </span>
                        {delta > 0 && (
                          <ChevronUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                        {delta < 0 && (
                          <ChevronDown className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        )}
                      </div>
                    </td>

                    {/* Escudo grande + Nome + Sigla + Últimos 5 */}
                    <td className="px-1 py-2 align-middle min-w-0">
                      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        <div className="shrink-0">
                          <CrestSvg
                            crest={club.crest}
                            tag={club.tag}
                            size={compact ? 30 : 34}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`text-[13px] sm:text-sm leading-tight truncate ${
                                isUser
                                  ? 'font-extrabold text-emerald-950'
                                  : 'font-bold text-slate-900'
                              }`}
                            >
                              {club.shortName}
                            </span>
                            {isUser && (
                              <span className="text-[10px] font-extrabold text-emerald-800 shrink-0">
                                · Você
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] font-mono font-bold text-slate-500">
                              {club.tag}
                            </span>
                            <span className="xl:hidden">
                              <FormDots form={form} size="sm" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Jogos (Mobile) */}
                    <td className="px-1.5 text-center font-mono text-xs font-semibold text-slate-600 tabular-nums md:hidden">
                      {club.played}
                    </td>

                    {/* Pontos em destaque */}
                    <td className="px-1.5 text-center font-mono font-extrabold text-slate-900 tabular-nums text-base">
                      {club.points}
                    </td>

                    {/* Desktop Columns */}
                    <td className="hidden md:table-cell px-2 text-center font-mono text-slate-600 tabular-nums">
                      {club.played}
                    </td>
                    <td className="hidden md:table-cell px-2 text-center font-mono font-semibold text-slate-700 tabular-nums">
                      {club.wins}
                    </td>
                    <td className="hidden md:table-cell px-2 text-center font-mono text-slate-500 tabular-nums">
                      {club.draws}
                    </td>
                    <td className="hidden md:table-cell px-2 text-center font-mono text-slate-500 tabular-nums">
                      {club.losses}
                    </td>

                    {/* Saldo de Gols */}
                    <td
                      className={`pl-1 pr-3 sm:pr-5 text-center font-mono text-xs sm:text-sm font-extrabold tabular-nums ${
                        sg > 0
                          ? 'text-emerald-700'
                          : sg < 0
                          ? 'text-red-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {sg > 0 ? `+${sg}` : sg}
                    </td>

                    {/* Últimos 5 (Desktop XL) */}
                    <td className="hidden xl:table-cell pr-5 pl-2 text-right align-middle">
                      <FormDots form={form} size="sm" />
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Zone Legend & Tap Hint */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
              {variant === 'libertadores' ? 'Classificados (1º–2º)' : 'Libertadores (G-4)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-400 inline-block" />
              {variant === 'libertadores' ? 'Lanterna (4º)' : 'Últimos (Z-3)'}
            </span>
          </div>
          <span className="text-emerald-700 font-bold">Toque em um clube para detalhes</span>
        </div>
      </section>

      {/* Club Row Detail Bottom Sheet / Modal (Portaled to body) */}
      {selectedRow &&
        selectedZone &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedRowId(null)}
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 animate-screen-in border border-emerald-100"
          >
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <CrestSvg crest={selectedRow.crest} tag={selectedRow.tag} size={56} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono text-xs font-extrabold">
                      {selectedIndex + 1}º
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500">
                      {selectedRow.tag}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900 truncate mt-0.5">
                    {selectedRow.name}
                  </h3>
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold mt-1 ${selectedZone.zoneBadgeCls}`}
                  >
                    {selectedIndex < (variant === 'libertadores' ? 2 : 4) ? (
                      <Trophy className="w-3 h-3" />
                    ) : (
                      <Shield className="w-3 h-3" />
                    )}
                    <span>{selectedZone.label}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRowId(null)}
                aria-label="Fechar detalhes do clube"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Full Metrics Grid */}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'PTS', val: selectedRow.points, highlight: true },
                { label: 'Jogos', val: selectedRow.played },
                { label: 'Vitórias', val: selectedRow.wins },
                { label: 'Empates', val: selectedRow.draws },
                { label: 'Derrotas', val: selectedRow.losses },
                { label: 'Gols Pró', val: selectedRow.goalsFor },
                { label: 'Gols Contra', val: selectedRow.goalsAgainst },
                {
                  label: 'Saldo',
                  val:
                    selectedRow.goalsFor - selectedRow.goalsAgainst > 0
                      ? `+${selectedRow.goalsFor - selectedRow.goalsAgainst}`
                      : selectedRow.goalsFor - selectedRow.goalsAgainst,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`rounded-2xl p-2.5 border ${
                    stat.highlight
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-500">{stat.label}</div>
                  <div className="text-lg font-mono font-extrabold tabular-nums mt-0.5">
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Last 5 Matches */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700">Últimos 5 Jogos</span>
                <FormDots form={selectedForm} size="md" />
              </div>

              {selectedForm.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhuma partida disputada ainda.</p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5">
                  {selectedForm.map((item) => (
                    <div
                      key={item.matchId}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-3 h-3 rounded-full shrink-0 ${
                            item.outcome === 'W'
                              ? 'bg-emerald-500'
                              : item.outcome === 'D'
                              ? 'bg-slate-400'
                              : 'bg-red-500'
                          }`}
                        />
                        <span className="font-mono font-bold text-slate-500">R{item.round}</span>
                        <span className="font-bold text-slate-800">
                          {item.outcome === 'W'
                            ? 'Vitória'
                            : item.outcome === 'D'
                            ? 'Empate'
                            : 'Derrota'}
                        </span>
                      </div>
                      <span className="font-mono font-extrabold text-slate-900">
                        {item.scoreLabel} vs {item.opponentTag}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedRowId(null)}
              className="w-full min-h-[48px] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold"
            >
              Fechar
            </button>
          </div>
        </div>,
          document.body
        )}
    </>
  );
};
