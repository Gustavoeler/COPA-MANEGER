import React, { useEffect, useState } from 'react';
import { Trophy, FastForward, Award, Table, Play, FileText, Clock, Copy, Check } from 'lucide-react';
import { AdminConfig, Club, LibertadoresState, Match, Room } from '../types/game';
import { sortLeagueStandings, sortLibGroupStandings } from '../engine/schedule';
import { CrestSvg } from './CrestSvg';
import { MatchSummaryModal } from './MatchSummaryModal';

interface LibertadoresViewProps {
  libertadores: LibertadoresState;
  rooms: Room[];
  userClubId: string;
  adminConfig: AdminConfig;
  onSimulateLibRound: () => void;
  onSimulateLibStageAll: () => void;
  onStartLibertadoresNow: () => void;
  onLaunchLiveMatch: (match: Match) => void;
}

function formatSlotCountdown(roundDelta: number, slotTime: string, tickSec: number): string {
  if (roundDelta <= 0) return 'Ao vivo agora';
  const baseSecs = roundDelta * 2700;
  const rem = Math.max(60, baseSecs - (tickSec % 2700));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `Hoje · ${slotTime} (em ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')})`;
}

export const LibertadoresView: React.FC<LibertadoresViewProps> = ({
  libertadores,
  rooms,
  userClubId,
  adminConfig,
  onSimulateLibRound,
  onSimulateLibStageAll,
  onStartLibertadoresNow,
  onLaunchLiveMatch,
}) => {
  const [showFinalReport, setShowFinalReport] = useState(false);
  const [selectedGroupRound, setSelectedGroupRound] = useState<number | 'ALL'>('ALL');
  const [summaryMatch, setSummaryMatch] = useState<Match | null>(null);
  const [tickSec, setTickSec] = useState(0);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setTickSec((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const findClub = (id: string): Club | undefined => {
    for (const r of rooms) {
      const c = r.clubs.find((cl) => cl.id === id);
      if (c) return c;
    }
    return undefined;
  };

  if (libertadores.status === 'LOCKED') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-screen-in">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-5">
          <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-2xl font-extrabold text-slate-900">Libertadores (Fase 2) Aguardando</h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            Os 4 primeiros colocados de cada uma das 6 salas (24 clubes) avançam para a Fase de Grupos da Libertadores, com transmissão ao vivo de todos os jogos.
          </p>
          <div className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 max-w-md mx-auto">
            Premiação por jogo: 1º R${adminConfig.prizes.firstPlace}M · 2º R${adminConfig.prizes.secondPlace}M · 3º R${adminConfig.prizes.thirdPlace}M · 4º R${adminConfig.prizes.fourthPlace}M
          </div>
          <button
            type="button"
            onClick={onStartLibertadoresNow}
            className="min-h-[48px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-sm"
          >
            Simular Restante da Fase 1 e Abrir Libertadores
          </button>
        </div>
      </div>
    );
  }

  const summaryHome = summaryMatch ? findClub(summaryMatch.homeClubId) : undefined;
  const summaryAway = summaryMatch ? findClub(summaryMatch.awayClubId) : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-screen-in">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            Fase 2 · 24 Clubes · Premiação: 1º R${adminConfig.prizes.firstPlace}M · 2º R${adminConfig.prizes.secondPlace}M · 3º R${adminConfig.prizes.thirdPlace}M · 4º R${adminConfig.prizes.fourthPlace}M
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Copa Libertadores · Ao Vivo e Resumos
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {libertadores.status !== 'FINISHED' ? (
            <>
              <button
                type="button"
                onClick={onSimulateLibRound}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
              >
                <FastForward className="w-4 h-4" />
                <span>
                  {libertadores.status === 'GROUP_STAGE'
                    ? `Simular Rodada ${libertadores.currentGroupRound}/6`
                    : 'Avançar Mata-Mata'}
                </span>
              </button>

              <button
                type="button"
                onClick={onSimulateLibStageAll}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Trophy className="w-4 h-4" />
                <span>Simular Até o Campeão</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowFinalReport(!showFinalReport)}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center gap-1.5"
            >
              <Table className="w-4 h-4" />
              <span>{showFinalReport ? 'Ocultar 6 Salas' : 'Ver Tabelas das 6 Salas'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Champion Banner */}
      {libertadores.status === 'FINISHED' && libertadores.championName && (
        <div className="bg-gradient-to-r from-emerald-700 to-emerald-900 text-white rounded-3xl p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Award className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-300">Campeão da Libertadores</div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">{libertadores.championName}</h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Clique em qualquer confronto abaixo para rever o resumo completo, gols e estatísticas.
              </p>
            </div>
          </div>
          {libertadores.championClubId && findClub(libertadores.championClubId) && (
            <CrestSvg crest={findClub(libertadores.championClubId)!.crest} size={72} />
          )}
        </div>
      )}

      {/* 6 Groups: Real-Time Standings Side-by-Side with Live & Finished Matches */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Fase de Grupos · Classificação e Jogos Ao Vivo
            </h2>
            <p className="text-xs text-slate-500">
              Qualquer técnico pode assistir aos jogos de qualquer grupo ou abrir o resumo das partidas encerradas.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedGroupRound('ALL')}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold ${
                selectedGroupRound === 'ALL' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Todas Rodadas
            </button>
            {[1, 2, 3, 4, 5, 6].map((rd) => (
              <button
                key={rd}
                type="button"
                onClick={() => setSelectedGroupRound(rd)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-mono font-bold ${
                  selectedGroupRound === rd ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                R{rd}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {libertadores.groups.map((grp) => {
            const sorted = sortLibGroupStandings(grp.standings, grp.matches);
            const visibleMatches =
              selectedGroupRound === 'ALL'
                ? grp.matches.filter(
                    (m) => m.played || m.round <= libertadores.currentGroupRound + 1
                  )
                : grp.matches.filter((m) => m.round === selectedGroupRound);

            return (
              <div
                key={grp.name}
                className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <span className="text-base font-extrabold text-slate-900">{grp.name}</span>
                  <span className="text-xs font-bold text-emerald-700">1º e 2º avançam · Tempo real</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  {/* Left: Group Table */}
                  <div className="md:col-span-5">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 text-[10px]">
                          <th className="py-2 pl-3 text-left">#</th>
                          <th className="py-2 px-1 text-left">Clube</th>
                          <th className="py-2 px-1 text-right">J</th>
                          <th className="py-2 px-1 text-right font-extrabold text-slate-700">PTS</th>
                          <th className="py-2 pr-3 text-right">SG</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sorted.map((st, idx) => {
                          const sg = st.goalsFor - st.goalsAgainst;
                          const isUser = st.clubId === userClubId;
                          return (
                            <tr
                              key={st.clubId}
                              className={`h-12 ${
                                isUser
                                  ? 'bg-emerald-100/80'
                                  : idx < 2
                                  ? 'bg-emerald-50/40'
                                  : ''
                              }`}
                            >
                              <td className="pl-3 pr-1 font-mono font-extrabold">
                                <span className={idx < 2 ? 'text-emerald-700' : 'text-slate-400'}>
                                  {idx + 1}º
                                </span>
                              </td>
                              <td className="px-1">
                                <div className="flex items-center gap-2">
                                  <CrestSvg crest={st.crest} tag={st.tag} size={24} />
                                  <span
                                    className={`truncate max-w-[92px] font-bold ${
                                      isUser ? 'text-emerald-900' : 'text-slate-900'
                                    }`}
                                  >
                                    {st.shortName}
                                  </span>
                                </div>
                              </td>
                              <td className="px-1 text-right font-mono text-slate-500">{st.played}</td>
                              <td className="px-1 text-right font-mono font-extrabold text-slate-900 tabular-nums">
                                {st.points}
                              </td>
                              <td className="pr-3 pl-1 text-right font-mono font-bold text-slate-500 tabular-nums">
                                {sg > 0 ? `+${sg}` : sg}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Right: Matches with ASSISTIR / VER RESUMO / Countdown */}
                  <div className="md:col-span-7 p-3.5 space-y-2 max-h-64 overflow-y-auto bg-slate-50/40">
                    {visibleMatches.map((m) => {
                      const home = findClub(m.homeClubId);
                      const away = findClub(m.awayClubId);
                      if (!home || !away) return null;
                      const isCurrentRoundLive = !m.played && m.round === libertadores.currentGroupRound;
                      const roundDelta = m.round - libertadores.currentGroupRound;
                      const involvesUser = home.id === userClubId || away.id === userClubId;

                      return (
                        <div
                          key={m.id}
                          className={`p-2.5 rounded-2xl border bg-white flex items-center justify-between gap-2 text-xs ${
                            involvesUser ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                              <span className="font-bold text-slate-400">Rodada {m.round}</span>
                              {m.played ? (
                                <span className="font-bold text-slate-500">Encerrado</span>
                              ) : isCurrentRoundLive ? (
                                <span className="font-extrabold text-red-600 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                                  AO VIVO · {m.slotTime}
                                </span>
                              ) : (
                                <span className="text-amber-700 font-semibold flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatSlotCountdown(roundDelta, m.slotTime, tickSec)}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                <CrestSvg crest={home.crest} tag={home.tag} size={20} />
                                <span className="font-bold text-slate-900 truncate">{home.tag}</span>
                              </div>
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-mono font-extrabold text-slate-900 tabular-nums shrink-0">
                                {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                              </span>
                              <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                                <span className="font-bold text-slate-900 truncate">{away.tag}</span>
                                <CrestSvg crest={away.crest} tag={away.tag} size={20} />
                              </div>
                            </div>
                          </div>

                          {m.played ? (
                            <button
                              type="button"
                              onClick={() => setSummaryMatch(m)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-600" />
                              <span>VER RESUMO</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onLaunchLiveMatch(m)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center gap-1 shrink-0 shadow-xs"
                            >
                              <Play className="w-3.5 h-3.5 fill-white" />
                              <span>ASSISTIR</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Knockout Bracket */}
      {libertadores.playoffMatches.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Chaveamento Mata-Mata (1º x 2º Cruzado)
            </h2>
            <p className="text-xs text-slate-500">
              Clique em qualquer confronto para assistir ao vivo ou abrir o resumo completo da partida.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-500">Oitavas (1º x 2º)</div>
              {libertadores.playoffMatches.map((m) => (
                <BracketMatchCard
                  key={m.id}
                  match={m}
                  findClub={findClub}
                  userClubId={userClubId}
                  onWatch={() => onLaunchLiveMatch(m)}
                  onSummary={() => setSummaryMatch(m)}
                />
              ))}
            </div>

            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-500">Quartas de Final</div>
              {libertadores.qfMatches.length === 0 ? (
                <p className="text-xs text-slate-400">Aguardando Oitavas...</p>
              ) : (
                libertadores.qfMatches.map((m) => (
                  <BracketMatchCard
                    key={m.id}
                    match={m}
                    findClub={findClub}
                    userClubId={userClubId}
                    onWatch={() => onLaunchLiveMatch(m)}
                    onSummary={() => setSummaryMatch(m)}
                  />
                ))
              )}
            </div>

            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-500">Semifinais</div>
              {libertadores.sfMatches.length === 0 ? (
                <p className="text-xs text-slate-400">Aguardando Quartas...</p>
              ) : (
                libertadores.sfMatches.map((m) => (
                  <BracketMatchCard
                    key={m.id}
                    match={m}
                    findClub={findClub}
                    userClubId={userClubId}
                    onWatch={() => onLaunchLiveMatch(m)}
                    onSummary={() => setSummaryMatch(m)}
                  />
                ))
              )}
            </div>

            <div className="space-y-3">
              <div className="text-xs font-extrabold text-emerald-700">Grande Final</div>
              {!libertadores.finalMatch ? (
                <p className="text-xs text-slate-400">Aguardando Semifinais...</p>
              ) : (
                <BracketMatchCard
                  match={libertadores.finalMatch}
                  findClub={findClub}
                  userClubId={userClubId}
                  highlight
                  onWatch={() => onLaunchLiveMatch(libertadores.finalMatch!)}
                  onSummary={() => setSummaryMatch(libertadores.finalMatch!)}
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* Final Complete Owner Report (Champion + 6 Rooms + Libertadores Groups & Knockout) */}
      {(showFinalReport || libertadores.status === 'FINISHED') && (() => {
        const buildCompleteReportText = () => {
          const lines: string[] = [];
          lines.push('=== RELATÓRIO FINAL · COPAMANAGER ===');
          if (libertadores.championName) {
            lines.push(`🏆 CAMPEÃO DA LIBERTADORES: ${libertadores.championName}`);
          }
          if (libertadores.finalMatch?.played) {
            const fh = findClub(libertadores.finalMatch.homeClubId);
            const fa = findClub(libertadores.finalMatch.awayClubId);
            lines.push(
              `Final: ${fh?.shortName || '?'} ${libertadores.finalMatch.homeGoals} x ${libertadores.finalMatch.awayGoals} ${fa?.shortName || '?'}`
            );
          }
          lines.push('');
          lines.push('--- CLASSIFICAÇÃO DAS 6 SALAS (BRASILEIRÃO) ---');
          rooms.forEach((r) => {
            const st = sortLeagueStandings(r.clubs, r.matches);
            lines.push(`${r.name}: 1º ${st[0]?.shortName} (${st[0]?.points}pts) | 2º ${st[1]?.shortName} (${st[1]?.points}pts) | 3º ${st[2]?.shortName} (${st[2]?.points}pts) | 4º ${st[3]?.shortName} (${st[3]?.points}pts)`);
          });
          lines.push('');
          lines.push('--- LIBERTADORES · GRUPOS (TOP 2 CLASSIFICADOS) ---');
          libertadores.groups.forEach((g) => {
            const gs = sortLibGroupStandings(g.standings, g.matches);
            lines.push(`${g.name}: 1º ${gs[0]?.shortName} (${gs[0]?.points}pts), 2º ${gs[1]?.shortName} (${gs[1]?.points}pts)`);
          });
          return lines.join('\n');
        };

        const handleCopyReport = () => {
          try {
            navigator.clipboard.writeText(buildCompleteReportText());
          } catch {
            // ignore clipboard error
          }
          setCopiedReport(true);
          window.setTimeout(() => setCopiedReport(false), 2000);
        };

        return (
          <section className="space-y-6 pt-6 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Relatório Final Completo do Campeonato
                </h2>
                <p className="text-xs text-slate-500">
                  Campeão, classificação final das 6 salas, grupos da Libertadores e chaveamento do mata-mata.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyReport}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
              >
                {copiedReport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedReport ? 'Relatório Copiado!' : 'Copiar Relatório do Dono'}</span>
              </button>
            </div>

            {/* 6 Rooms Final Standings */}
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-slate-700">Tabelas Finais das 6 Salas (Top 4 classificados)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {rooms.map((r) => {
                  const st = sortLeagueStandings(r.clubs, r.matches);
                  return (
                    <div key={r.id} className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2">
                      <div className="text-sm font-extrabold text-slate-900">{r.name}</div>
                      <div className="divide-y divide-slate-100 text-xs">
                        {st.map((c, idx) => (
                          <div key={c.id} className="py-2 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`font-mono font-bold w-5 ${idx < 4 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                {idx + 1}º
                              </span>
                              <CrestSvg crest={c.crest} tag={c.tag} size={22} />
                              <span className={c.id === userClubId ? 'font-extrabold text-emerald-700' : 'font-semibold text-slate-800'}>
                                {c.shortName}
                              </span>
                            </div>
                            <span className="font-mono font-extrabold text-slate-900 tabular-nums">
                              {c.points} pts · {c.wins}V
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Libertadores Groups & Knockout Recap */}
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-slate-700">Resumo da Libertadores · Grupos e Mata-Mata</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {libertadores.groups.map((grp) => {
                  const gs = sortLibGroupStandings(grp.standings, grp.matches);
                  return (
                    <div key={grp.name} className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2">
                      <div className="text-xs font-extrabold text-emerald-700">{grp.name}</div>
                      <div className="divide-y divide-slate-100 text-xs">
                        {gs.map((s, idx) => (
                          <div key={s.clubId} className="py-1.5 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`font-mono font-bold w-4 ${idx < 2 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                {idx + 1}º
                              </span>
                              <CrestSvg crest={s.crest} tag={s.tag} size={20} />
                              <span className="font-semibold text-slate-800">{s.shortName}</span>
                            </div>
                            <span className="font-mono font-bold text-slate-700">{s.points} pts</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {summaryMatch && summaryHome && summaryAway && (
        <MatchSummaryModal
          match={summaryMatch}
          homeClub={summaryHome}
          awayClub={summaryAway}
          onClose={() => setSummaryMatch(null)}
        />
      )}
    </div>
  );
};

interface BracketMatchCardProps {
  match: Match;
  findClub: (id: string) => Club | undefined;
  userClubId: string;
  highlight?: boolean;
  onWatch: () => void;
  onSummary: () => void;
}

const BracketMatchCard: React.FC<BracketMatchCardProps> = ({
  match,
  findClub,
  userClubId,
  highlight = false,
  onWatch,
  onSummary,
}) => {
  const home = findClub(match.homeClubId);
  const away = findClub(match.awayClubId);
  if (!home || !away) return null;

  return (
    <div
      onClick={() => (match.played ? onSummary() : onWatch())}
      className={`bg-white rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs border-2 cursor-pointer transition-all hover:border-emerald-400 ${
        highlight ? 'border-amber-400' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400">
        <span>{match.played ? 'Encerrado' : `Ao vivo · ${match.slotTime}`}</span>
        <span className={match.played ? 'text-slate-600' : 'text-emerald-700'}>
          {match.played ? 'VER RESUMO' : 'ASSISTIR'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CrestSvg crest={home.crest} tag={home.tag} size={24} />
          <span className={`truncate font-bold ${home.id === userClubId ? 'text-emerald-700' : 'text-slate-900'}`}>
            {home.shortName}
          </span>
        </div>
        <span className="font-mono font-extrabold text-base text-slate-900 tabular-nums">
          {match.played ? match.homeGoals : '-'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CrestSvg crest={away.crest} tag={away.tag} size={24} />
          <span className={`truncate font-bold ${away.id === userClubId ? 'text-emerald-700' : 'text-slate-900'}`}>
            {away.shortName}
          </span>
        </div>
        <span className="font-mono font-extrabold text-base text-slate-900 tabular-nums">
          {match.played ? match.awayGoals : '-'}
        </span>
      </div>
    </div>
  );
};
