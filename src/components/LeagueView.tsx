import React, { useState } from 'react';
import { Play, FastForward, Calendar, Trophy, Clock, FileText } from 'lucide-react';
import { Club, Match, Room } from '../types/game';
import { sortLeagueStandings } from '../engine/schedule';
import { CrestSvg } from './CrestSvg';
import { MatchSummaryModal } from './MatchSummaryModal';

interface LeagueViewProps {
  rooms: Room[];
  activeRoomId: number;
  userClubId: string;
  onSelectRoomView: (roomId: number) => void;
  onLaunchLiveMatch: (match: Match) => void;
  onSimulateNextSlot: (roomId: number) => void;
  onSimulateFullRound: (roomId: number) => void;
  onSimulateAllPhase1: () => void;
  onGoToLibertadores: () => void;
}

export const LeagueView: React.FC<LeagueViewProps> = ({
  rooms,
  activeRoomId,
  userClubId,
  onSelectRoomView,
  onLaunchLiveMatch,
  onSimulateNextSlot,
  onSimulateFullRound,
  onSimulateAllPhase1,
  onGoToLibertadores,
}) => {
  const [viewedRoomId, setViewedRoomId] = useState(activeRoomId);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [summaryMatch, setSummaryMatch] = useState<Match | null>(null);

  const room = rooms.find((r) => r.id === viewedRoomId) || rooms[0];
  const standings = sortLeagueStandings(room.clubs, room.matches);
  const displayRound = selectedRound ?? Math.min(22, room.currentRound);
  const roundMatches = room.matches.filter((m) => m.round === displayRound);

  const getClub = (id: string): Club | undefined => room.clubs.find((c) => c.id === id);
  const allPhase1Done = rooms.every((r) => r.status === 'FINISHED');
  const summaryHome = summaryMatch ? getClub(summaryMatch.homeClubId) : undefined;
  const summaryAway = summaryMatch ? getClub(summaryMatch.awayClubId) : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-screen-in">
      {/* Room Selector & Simulation Controls */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl overflow-x-auto">
          {rooms.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setViewedRoomId(r.id);
                setSelectedRound(null);
                onSelectRoomView(r.id);
              }}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                viewedRoomId === r.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r.name}
              {r.id === activeRoomId ? ' ★' : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {room.status !== 'FINISHED' && (
            <>
              <button
                type="button"
                onClick={() => onSimulateNextSlot(room.id)}
                className="min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Clock className="w-4 h-4 text-emerald-600" />
                <span>Simular Horário</span>
              </button>
              <button
                type="button"
                onClick={() => onSimulateFullRound(room.id)}
                className="min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
              >
                <FastForward className="w-4 h-4" />
                <span>Avançar Rodada {room.currentRound}</span>
              </button>
            </>
          )}

          {!allPhase1Done ? (
            <button
              type="button"
              onClick={onSimulateAllPhase1}
              className="min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Trophy className="w-4 h-4" />
              <span>Ir p/ Libertadores</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToLibertadores}
              className="min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Trophy className="w-4 h-4" />
              <span>Abrir Libertadores</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Standings Table with Tall Rows & Big Crests */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Tabela da {room.name} (Turno e Returno)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Top 4 em verde avançam para a Copa Libertadores
              </p>
            </div>
            <span className="text-sm font-mono font-extrabold text-emerald-700">
              {room.status === 'FINISHED' ? 'Encerrada' : `Rodada ${room.currentRound}/22`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 text-xs text-left bg-slate-50/70">
                  <th className="py-3 pl-5 pr-2 font-bold">#</th>
                  <th className="py-3 px-2 font-bold">Clube</th>
                  <th className="py-3 px-2 text-right font-extrabold text-slate-900">PTS</th>
                  <th className="py-3 px-2 text-right font-bold">J</th>
                  <th className="py-3 px-2 text-right font-bold">V</th>
                  <th className="py-3 px-2 text-right font-bold">E</th>
                  <th className="py-3 px-2 text-right font-bold">D</th>
                  <th className="py-3 pr-5 pl-2 text-right font-bold">SG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standings.map((club, idx) => {
                  const pos = idx + 1;
                  const sg = club.goalsFor - club.goalsAgainst;
                  const isUser = club.id === userClubId;
                  const isG4 = pos <= 4;

                  return (
                    <tr
                      key={club.id}
                      className={`h-14 transition-colors ${
                        isUser
                          ? 'bg-emerald-100/80 text-slate-900'
                          : isG4
                          ? 'bg-emerald-50/40 hover:bg-emerald-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="pl-5 pr-2 font-mono font-extrabold tabular-nums">
                        <span className={isG4 ? 'text-emerald-700' : 'text-slate-400'}>{pos}º</span>
                      </td>
                      <td className="px-2">
                        <div className="flex items-center gap-3 min-w-[175px]">
                          <CrestSvg crest={club.crest} tag={club.tag} size={34} />
                          <div className="min-w-0">
                            <div className={`text-sm truncate ${isUser ? 'font-extrabold text-emerald-900' : 'font-bold text-slate-900'}`}>
                              {club.shortName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">{club.tag}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 text-right font-mono font-extrabold text-slate-900 tabular-nums text-base">
                        {club.points}
                      </td>
                      <td className="px-2 text-right font-mono text-slate-600 tabular-nums">{club.played}</td>
                      <td className="px-2 text-right font-mono text-slate-700 tabular-nums font-semibold">{club.wins}</td>
                      <td className="px-2 text-right font-mono text-slate-500 tabular-nums">{club.draws}</td>
                      <td className="px-2 text-right font-mono text-slate-500 tabular-nums">{club.losses}</td>
                      <td
                        className={`pr-5 pl-2 text-right font-mono font-bold tabular-nums ${
                          sg > 0 ? 'text-emerald-700' : sg < 0 ? 'text-red-600' : 'text-slate-400'
                        }`}
                      >
                        {sg > 0 ? `+${sg}` : sg}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Round Matches: Watch ANY match live or view summary */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Jogos · Rodada {displayRound}</h2>
            </div>
            <select
              value={displayRound}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              className="min-h-[38px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1 text-xs font-mono font-bold text-slate-900"
            >
              {Array.from({ length: 22 }, (_, i) => i + 1).map((r) => (
                <option key={r} value={r}>Rodada {r}</option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {roundMatches.map((m) => {
              const home = getClub(m.homeClubId);
              const away = getClub(m.awayClubId);
              if (!home || !away) return null;
              const involvesUser = home.id === userClubId || away.id === userClubId;

              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-2 ${
                    involvesUser ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="text-xs font-mono font-bold text-slate-500 w-11 shrink-0">
                    {m.slotTime}
                  </span>

                  <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center justify-end gap-2 flex-1 min-w-0">
                      <span className="text-xs font-bold text-slate-900 truncate">{home.tag}</span>
                      <CrestSvg crest={home.crest} tag={home.tag} size={28} />
                    </div>

                    <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-mono text-sm font-extrabold text-slate-900 tabular-nums shrink-0 shadow-2xs">
                      {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                    </div>

                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <CrestSvg crest={away.crest} tag={away.tag} size={28} />
                      <span className="text-xs font-bold text-slate-900 truncate">{away.tag}</span>
                    </div>
                  </div>

                  {!m.played ? (
                    <button
                      type="button"
                      onClick={() => onLaunchLiveMatch(m)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 ${
                        involvesUser
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{involvesUser ? 'Jogar' : 'Assistir'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSummaryMatch(m)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Resumo</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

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
