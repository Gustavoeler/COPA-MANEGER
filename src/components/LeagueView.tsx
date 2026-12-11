import React, { useEffect, useState } from 'react';
import { Play, Calendar, Trophy, FileText, Radio, FastForward } from 'lucide-react';
import { Club, Match, Room } from '../types/game';
import { getRoomTotalRounds, sortLeagueStandings } from '../engine/schedule';
import { CrestSvg } from './CrestSvg';
import { MatchSummaryModal } from './MatchSummaryModal';
import { StandingsTable } from './StandingsTable';

interface LeagueViewProps {
  rooms: Room[];
  activeRoomId: number;
  userClubId: string;
  initialMobileTab?: 'standings' | 'matches';
  testMode?: boolean;
  onSelectRoomView: (roomId: number) => void;
  onLaunchLiveMatch: (match: Match) => void;
  onGoToLibertadores: () => void;
  onPreviewLibertadores?: () => void;
}

export const LeagueView: React.FC<LeagueViewProps> = ({
  rooms,
  activeRoomId,
  userClubId,
  initialMobileTab = 'standings',
  testMode = false,
  onSelectRoomView,
  onLaunchLiveMatch,
  onGoToLibertadores,
  onPreviewLibertadores,
}) => {
  const [viewedRoomId, setViewedRoomId] = useState(activeRoomId);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [summaryMatch, setSummaryMatch] = useState<Match | null>(null);
  const [mobileSection, setMobileSection] = useState<'standings' | 'matches'>(initialMobileTab);

  useEffect(() => {
    setMobileSection(initialMobileTab);
  }, [initialMobileTab]);

  const room = rooms.find((r) => r.id === viewedRoomId) || rooms[0];
  const totalRounds = getRoomTotalRounds(room);
  const standings = sortLeagueStandings(room.clubs, room.matches);
  const displayRound = selectedRound ?? Math.min(totalRounds, room.currentRound);

  // Sort live/unplayed matches first, user's match highlighted at top
  const roundMatches = [...room.matches.filter((m) => m.round === displayRound)].sort((a, b) => {
    const aLive = !a.played && displayRound === room.currentRound ? 0 : 1;
    const bLive = !b.played && displayRound === room.currentRound ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const aUser = a.homeClubId === userClubId || a.awayClubId === userClubId ? 0 : 1;
    const bUser = b.homeClubId === userClubId || b.awayClubId === userClubId ? 0 : 1;
    return aUser - bUser;
  });

  const getClub = (id: string): Club | undefined => room.clubs.find((c) => c.id === id);
  const allPhase1Done = rooms.every((r) => r.status === 'FINISHED');
  const summaryHome = summaryMatch ? getClub(summaryMatch.homeClubId) : undefined;
  const summaryAway = summaryMatch ? getClub(summaryMatch.awayClubId) : undefined;

  const standingsRows = standings.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    tag: c.tag,
    crest: c.crest,
    played: c.played,
    wins: c.wins,
    draws: c.draws,
    losses: c.losses,
    goalsFor: c.goalsFor,
    goalsAgainst: c.goalsAgainst,
    points: c.points,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-screen-in">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            {room.name} · Campeonato Pontos Corridos ({totalRounds} Rodadas)
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
            {mobileSection === 'matches' ? 'Jogos da Rodada' : 'Tabela do Campeonato'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allPhase1Done ? (
            <button
              type="button"
              onClick={onGoToLibertadores}
              className="min-h-[46px] px-5 py-2.5 text-sm font-extrabold rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 shadow-sm"
            >
              <Trophy className="w-4 h-4" />
              <span>Abrir Libertadores</span>
            </button>
          ) : (
            testMode &&
            onPreviewLibertadores && (
              <button
                type="button"
                onClick={onPreviewLibertadores}
                className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-extrabold rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 shadow-sm"
              >
                <FastForward className="w-4 h-4" />
                <span>Pular p/ Libertadores (Teste)</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Room Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-sm flex items-center gap-1.5 overflow-x-auto">
        {rooms.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              setViewedRoomId(r.id);
              setSelectedRound(null);
              onSelectRoomView(r.id);
            }}
            className={`min-h-[42px] px-3.5 py-2 text-xs font-extrabold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
              viewedRoomId === r.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {r.name}
            {r.id === activeRoomId ? ' ★' : ''}
          </button>
        ))}
      </div>

      {/* Mobile-only 2-tab switcher (Tabela vs Jogos) */}
      <div className="lg:hidden grid grid-cols-2 gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <button
          type="button"
          onClick={() => setMobileSection('standings')}
          className={`min-h-[44px] rounded-xl text-sm font-extrabold transition-colors ${
            mobileSection === 'standings'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Classificação
        </button>
        <button
          type="button"
          onClick={() => setMobileSection('matches')}
          className={`min-h-[44px] rounded-xl text-sm font-extrabold transition-colors ${
            mobileSection === 'matches'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Jogos (R{displayRound})
        </button>
      </div>

      {/* Main Content (Single-column focused on Mobile, 2-column side-by-side on Desktop LG+) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`lg:col-span-7 ${
            mobileSection === 'standings' ? 'block' : 'hidden lg:block'
          }`}
        >
          <StandingsTable
            title={`Classificação · ${room.name}`}
            subtitle="Turno e Returno · 4 primeiros avançam à Libertadores"
            rightLabel={
              room.status === 'FINISHED' ? 'Encerrada' : `Rodada ${room.currentRound}/${totalRounds}`
            }
            rows={standingsRows}
            matches={room.matches}
            userClubId={userClubId}
            variant="league"
            allClubsForLookup={room.clubs.map((c) => ({
              id: c.id,
              shortName: c.shortName,
              tag: c.tag,
            }))}
          />
        </div>

        {/* Round Matches */}
        <section
          className={`lg:col-span-5 bg-white border border-emerald-100 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 ${
            mobileSection === 'matches' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
              <h2 className="text-lg font-extrabold text-slate-900 truncate">
                Jogos · Rodada {displayRound}
              </h2>
            </div>
            <select
              aria-label="Selecionar rodada"
              value={displayRound}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              className="min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900 shrink-0"
            >
              {Array.from({ length: totalRounds }, (_, i) => i + 1).map((r) => (
                <option key={r} value={r}>
                  Rodada {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {roundMatches.map((m) => {
              const home = getClub(m.homeClubId);
              const away = getClub(m.awayClubId);
              if (!home || !away) return null;
              const involvesUser = home.id === userClubId || away.id === userClubId;
              const isLiveNow = !m.played && displayRound === room.currentRound;

              return (
                <div
                  key={m.id}
                  className={`p-4 rounded-2xl border transition-colors space-y-3 ${
                    involvesUser
                      ? 'bg-emerald-50/80 border-emerald-300'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  {/* Top meta line */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    {isLiveNow ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        AO VIVO
                      </span>
                    ) : m.played ? (
                      <span className="font-bold text-slate-500">Encerrado</span>
                    ) : (
                      <span className="font-bold text-amber-700">Agendado</span>
                    )}

                    <span className="font-mono text-xs font-bold text-slate-500">
                      {m.slotTime} (Horário de Brasília)
                    </span>
                  </div>

                  {/* Teams + Score row */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CrestSvg crest={home.crest} tag={home.tag} size={32} />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {home.shortName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{home.tag}</div>
                      </div>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-mono text-base font-extrabold text-slate-900 tabular-nums shrink-0 shadow-2xs">
                      {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                    </div>

                    <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {away.shortName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{away.tag}</div>
                      </div>
                      <CrestSvg crest={away.crest} tag={away.tag} size={32} />
                    </div>
                  </div>

                  {/* Full-width comfortable action button */}
                  {!m.played ? (
                    <button
                      type="button"
                      onClick={() => onLaunchLiveMatch(m)}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99]"
                    >
                      {isLiveNow ? (
                        <Radio className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 fill-white" />
                      )}
                      <span>{involvesUser ? 'JOGAR / ASSISTIR' : 'ASSISTIR'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSummaryMatch(m)}
                      className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2"
                    >
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <span>VER RESUMO</span>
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
