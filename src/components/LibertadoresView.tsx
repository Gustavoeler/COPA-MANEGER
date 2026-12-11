import React, { useEffect, useState } from 'react';
import { Trophy, Award, Play, FileText, Clock, Copy, Check, Table, FastForward } from 'lucide-react';
import { AdminConfig, Club, LibertadoresState, Match, Room } from '../types/game';
import { sortLeagueStandings, sortLibGroupStandings } from '../engine/schedule';
import { CrestSvg } from './CrestSvg';
import { MatchSummaryModal } from './MatchSummaryModal';
import { StandingsTable } from './StandingsTable';

interface LibertadoresViewProps {
  libertadores: LibertadoresState;
  rooms: Room[];
  userClubId: string;
  adminConfig: AdminConfig;
  testMode?: boolean;
  onLaunchLiveMatch: (match: Match) => void;
  onPreviewLibertadores?: () => void;
  onPreviewLibKnockout?: () => void;
  onAdvanceLibKnockout?: () => void;
}

type LibMainTab = 'groups' | 'knockout' | 'my_matches';

function formatSlotCountdown(roundDelta: number, slotTime: string, tickSec: number): string {
  if (roundDelta <= 0) return `Hoje · ${slotTime} (Horário de Brasília)`;
  const baseSecs = roundDelta * 2700;
  const rem = Math.max(60, baseSecs - (tickSec % 2700));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${slotTime} Brasília · em ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LibertadoresView: React.FC<LibertadoresViewProps> = ({
  libertadores,
  rooms,
  userClubId,
  adminConfig,
  testMode = false,
  onLaunchLiveMatch,
  onPreviewLibertadores,
  onPreviewLibKnockout,
  onAdvanceLibKnockout,
}) => {
  const [activeTab, setActiveTab] = useState<LibMainTab>(() =>
    libertadores.status === 'KNOCKOUT' ? 'knockout' : 'groups'
  );
  const [selectedGroupRound, setSelectedGroupRound] = useState<number | 'ALL'>('ALL');
  const [showFinalReport, setShowFinalReport] = useState(false);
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

  const allClubsLookup = rooms.flatMap((r) =>
    r.clubs.map((c) => ({ id: c.id, shortName: c.shortName, tag: c.tag }))
  );

  if (libertadores.status === 'LOCKED') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 animate-screen-in">
        <div className="bg-white border border-emerald-100 rounded-3xl p-6 sm:p-8 text-center shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8 text-emerald-600" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Copa Libertadores (Fase 2)
            </h1>
            <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              Os 4 primeiros colocados de cada uma das 6 salas (24 clubes) avançam para a Fase de Grupos da Libertadores após o fim das 22 rodadas do campeonato.
            </p>
          </div>
          <div className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 max-w-md mx-auto">
            Premiação por jogo: 1º R${adminConfig.prizes.firstPlace}M · 2º R${adminConfig.prizes.secondPlace}M · 3º R${adminConfig.prizes.thirdPlace}M · 4º R${adminConfig.prizes.fourthPlace}M
          </div>
          {testMode && onPreviewLibertadores && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onPreviewLibertadores}
                className="w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
              >
                <FastForward className="w-4 h-4" />
                <span>Pular e Ir para a Libertadores (Teste)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const allGroupMatches = libertadores.groups.flatMap((g) => g.matches);
  const allKnockoutMatches: Match[] = [
    ...libertadores.playoffMatches,
    ...libertadores.qfMatches,
    ...libertadores.sfMatches,
    ...(libertadores.finalMatch ? [libertadores.finalMatch] : []),
  ];
  const allLibMatches = [...allGroupMatches, ...allKnockoutMatches];

  const isMatchLive = (m: Match): boolean => {
    if (m.played) return false;
    if (m.stage === 'LIB_GROUP') {
      return libertadores.status === 'GROUP_STAGE' && m.round === libertadores.currentGroupRound;
    }
    return libertadores.status === 'KNOCKOUT';
  };

  const sortMatchesLiveFirst = (list: Match[]): Match[] => {
    return [...list].sort((a, b) => {
      const aLive = isMatchLive(a) ? 0 : a.played ? 2 : 1;
      const bLive = isMatchLive(b) ? 0 : b.played ? 2 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const aUser = a.homeClubId === userClubId || a.awayClubId === userClubId ? 0 : 1;
      const bUser = b.homeClubId === userClubId || b.awayClubId === userClubId ? 0 : 1;
      if (aUser !== bUser) return aUser - bUser;
      return a.round - b.round;
    });
  };

  const userMatches = sortMatchesLiveFirst(
    allLibMatches.filter((m) => m.homeClubId === userClubId || m.awayClubId === userClubId)
  );
  const liveMatchesEverywhere = sortMatchesLiveFirst(allLibMatches.filter((m) => isMatchLive(m)));

  const summaryHome = summaryMatch ? findClub(summaryMatch.homeClubId) : undefined;
  const summaryAway = summaryMatch ? findClub(summaryMatch.awayClubId) : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-screen-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            Fase 2 · 24 Clubes · Premiação 1º R${adminConfig.prizes.firstPlace}M / 2º R${adminConfig.prizes.secondPlace}M
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
            Copa Libertadores
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {testMode && libertadores.status === 'GROUP_STAGE' && onPreviewLibKnockout && (
            <button
              type="button"
              onClick={() => {
                onPreviewLibKnockout();
                setActiveTab('knockout');
              }}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <FastForward className="w-4 h-4" />
              <span>Ir para o Mata-mata (Teste)</span>
            </button>
          )}

          {testMode && libertadores.status === 'KNOCKOUT' && onAdvanceLibKnockout && (
            <button
              type="button"
              onClick={onAdvanceLibKnockout}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <FastForward className="w-4 h-4" />
              <span>Avançar Fase do Mata-mata (Teste)</span>
            </button>
          )}

          {libertadores.status === 'FINISHED' && (
            <button
              type="button"
              onClick={() => setShowFinalReport(!showFinalReport)}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Table className="w-4 h-4" />
              <span>{showFinalReport ? 'Ocultar Relatório Final' : 'Ver Relatório das 6 Salas'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Champion Banner */}
      {libertadores.status === 'FINISHED' && libertadores.championName && (
        <div className="bg-gradient-to-r from-emerald-700 to-emerald-900 text-white rounded-3xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Award className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-300">Campeão da Libertadores</div>
              <h2 className="text-xl sm:text-3xl font-extrabold truncate">{libertadores.championName}</h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Confira os confrontos e resumos nas abas abaixo.
              </p>
            </div>
          </div>
          {libertadores.championClubId && findClub(libertadores.championClubId) && (
            <CrestSvg crest={findClub(libertadores.championClubId)!.crest} size={64} />
          )}
        </div>
      )}

      {/* Simple 3-Tab Navigation: Grupos | Mata-mata | Meus jogos */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-white border border-emerald-100 rounded-2xl shadow-xs">
        {[
          { id: 'groups' as const, label: 'Grupos' },
          { id: 'knockout' as const, label: 'Mata-mata' },
          { id: 'my_matches' as const, label: 'Meus jogos' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GRUPOS */}
      {activeTab === 'groups' && (
        <section className="space-y-5">
          {/* Round Filter */}
          <div className="flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedGroupRound('ALL')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 ${
                selectedGroupRound === 'ALL'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Todas
            </button>
            {[1, 2, 3, 4, 5, 6].map((rd) => (
              <button
                key={rd}
                type="button"
                onClick={() => setSelectedGroupRound(rd)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-extrabold whitespace-nowrap shrink-0 ${
                  selectedGroupRound === rd
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Rodada {rd}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
            {libertadores.groups.map((grp) => {
              const sorted = sortLibGroupStandings(grp.standings, grp.matches);
              const rawMatches =
                selectedGroupRound === 'ALL'
                  ? grp.matches.filter(
                      (m) => m.played || m.round <= libertadores.currentGroupRound + 1
                    )
                  : grp.matches.filter((m) => m.round === selectedGroupRound);
              const visibleMatches = sortMatchesLiveFirst(rawMatches);

              const tableRows = sorted.map((s) => ({
                id: s.clubId,
                name: s.name,
                shortName: s.shortName,
                tag: s.tag,
                crest: s.crest,
                played: s.played,
                wins: s.wins,
                draws: s.draws,
                losses: s.losses,
                goalsFor: s.goalsFor,
                goalsAgainst: s.goalsAgainst,
                points: s.points,
              }));

              return (
                <div key={grp.name} className="space-y-3">
                  {/* Group Standings Card (Unified White & Green Identity) */}
                  <StandingsTable
                    title={grp.name}
                    subtitle="1º e 2º avançam para o Mata-mata"
                    rightLabel={
                      libertadores.status === 'GROUP_STAGE'
                        ? `Rodada ${libertadores.currentGroupRound}/3`
                        : 'Encerrado'
                    }
                    rows={tableRows}
                    matches={grp.matches}
                    userClubId={userClubId}
                    variant="libertadores"
                    compact
                    allClubsForLookup={allClubsLookup}
                  />

                  {/* Group Matches as Stacked Mobile-Friendly Cards */}
                  <div className="bg-white border border-emerald-100 rounded-3xl p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
                      <span>Jogos do {grp.name}</span>
                      <span className="text-emerald-700">{visibleMatches.length} partidas</span>
                    </div>

                    <div className="space-y-2.5">
                      {visibleMatches.map((m) => (
                        <LibMatchCard
                          key={m.id}
                          match={m}
                          isLive={isMatchLive(m)}
                          roundDelta={m.round - libertadores.currentGroupRound}
                          tickSec={tickSec}
                          findClub={findClub}
                          userClubId={userClubId}
                          onWatch={() => onLaunchLiveMatch(m)}
                          onSummary={() => setSummaryMatch(m)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: MATA-MATA (Vertical Phase-by-Phase Cards — Zero Wide Horizontal Scrolling) */}
      {activeTab === 'knockout' && (
        <section className="space-y-6">
          {allKnockoutMatches.length === 0 ? (
            <div className="bg-white border border-emerald-100 rounded-3xl p-8 text-center shadow-sm space-y-4">
              <Trophy className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Mata-mata inicia após a 6ª rodada dos grupos
                </h2>
                <p className="text-xs text-slate-500">
                  Os 2 primeiros colocados de cada grupo garantem vaga no chaveamento eliminatório.
                </p>
              </div>
              {testMode && onPreviewLibKnockout && (
                <button
                  type="button"
                  onClick={onPreviewLibKnockout}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <FastForward className="w-4 h-4" />
                  <span>Ir para o Mata-mata (Teste)</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {[
                {
                  title: 'Grande Final',
                  subtitle: 'Título da Copa Libertadores',
                  matches: libertadores.finalMatch ? [libertadores.finalMatch] : [],
                  highlight: true,
                },
                {
                  title: 'Semifinais',
                  subtitle: 'Vencedores avançam à Final',
                  matches: libertadores.sfMatches,
                  highlight: false,
                },
                {
                  title: 'Quartas de Final',
                  subtitle: '8 melhores clubes da América',
                  matches: libertadores.qfMatches,
                  highlight: false,
                },
                {
                  title: 'Oitavas de Final (1º x 2º)',
                  subtitle: 'Cruzamento dos 6 grupos',
                  matches: libertadores.playoffMatches,
                  highlight: false,
                },
              ]
                .filter((stage) => stage.matches.length > 0)
                .map((stage) => {
                  const ordered = sortMatchesLiveFirst(stage.matches);
                  return (
                    <div
                      key={stage.title}
                      className={`bg-white rounded-3xl p-4 sm:p-5 shadow-sm border space-y-3.5 ${
                        stage.highlight ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-emerald-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div>
                          <h2 className="text-lg font-extrabold text-slate-900">{stage.title}</h2>
                          <p className="text-xs text-slate-500">{stage.subtitle}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-mono font-extrabold">
                          {ordered.length} {ordered.length === 1 ? 'jogo' : 'jogos'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {ordered.map((m) => (
                          <LibMatchCard
                            key={m.id}
                            match={m}
                            isLive={isMatchLive(m)}
                            roundDelta={0}
                            tickSec={tickSec}
                            findClub={findClub}
                            userClubId={userClubId}
                            onWatch={() => onLaunchLiveMatch(m)}
                            onSummary={() => setSummaryMatch(m)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: MEUS JOGOS */}
      {activeTab === 'my_matches' && (
        <section className="space-y-4">
          {userMatches.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Jogos do Seu Clube na Libertadores
                </h2>
                <span className="text-xs font-mono font-bold text-emerald-700">
                  {userMatches.length} partidas
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {userMatches.map((m) => (
                  <LibMatchCard
                    key={m.id}
                    match={m}
                    isLive={isMatchLive(m)}
                    roundDelta={m.round - libertadores.currentGroupRound}
                    tickSec={tickSec}
                    findClub={findClub}
                    userClubId={userClubId}
                    showStageLabel
                    onWatch={() => onLaunchLiveMatch(m)}
                    onSummary={() => setSummaryMatch(m)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-1.5">
                <h2 className="text-base font-extrabold text-slate-900">
                  Seu clube não está disputando esta edição da Libertadores
                </h2>
                <p className="text-xs text-slate-600">
                  Você pode assistir aos jogos ao vivo dos classificados abaixo em tempo real!
                </p>
              </div>

              {liveMatchesEverywhere.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold text-emerald-800">
                    Ao Vivo Agora na Libertadores
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {liveMatchesEverywhere.map((m) => (
                      <LibMatchCard
                        key={m.id}
                        match={m}
                        isLive
                        roundDelta={0}
                        tickSec={tickSec}
                        findClub={findClub}
                        userClubId={userClubId}
                        showStageLabel
                        onWatch={() => onLaunchLiveMatch(m)}
                        onSummary={() => setSummaryMatch(m)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Optional Final Report for Finished Libertadores */}
      {showFinalReport && libertadores.status === 'FINISHED' && (
        <section className="space-y-5 pt-4 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Resumo Final das 6 Salas (Fase 1)
              </h2>
              <p className="text-xs text-slate-500">Top 4 classificados de cada sala.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const lines = rooms.map((r) => {
                  const st = sortLeagueStandings(r.clubs, r.matches);
                  return `${r.name}: 1º ${st[0]?.shortName} (${st[0]?.points}pts), 2º ${st[1]?.shortName} (${st[1]?.points}pts)`;
                });
                try {
                  navigator.clipboard.writeText(lines.join('\n'));
                } catch {
                  // ignore clipboard error
                }
                setCopiedReport(true);
                window.setTimeout(() => setCopiedReport(false), 1800);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              {copiedReport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedReport ? 'Copiado!' : 'Copiar Resumo'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((r) => {
              const st = sortLeagueStandings(r.clubs, r.matches).slice(0, 4);
              return (
                <div
                  key={r.id}
                  className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2"
                >
                  <div className="text-sm font-extrabold text-slate-900">{r.name}</div>
                  {st.map((c, idx) => (
                    <div key={c.id} className="flex items-center justify-between text-xs py-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-extrabold text-emerald-700">{idx + 1}º</span>
                        <CrestSvg crest={c.crest} tag={c.tag} size={22} />
                        <span className="font-bold text-slate-800 truncate">{c.shortName}</span>
                      </div>
                      <span className="font-mono font-extrabold text-slate-900">{c.points} pts</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      )}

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

interface LibMatchCardProps {
  match: Match;
  isLive: boolean;
  roundDelta: number;
  tickSec: number;
  findClub: (id: string) => Club | undefined;
  userClubId: string;
  showStageLabel?: boolean;
  onWatch: () => void;
  onSummary: () => void;
}

const LibMatchCard: React.FC<LibMatchCardProps> = ({
  match,
  isLive,
  roundDelta,
  tickSec,
  findClub,
  userClubId,
  showStageLabel = false,
  onWatch,
  onSummary,
}) => {
  const home = findClub(match.homeClubId);
  const away = findClub(match.awayClubId);
  if (!home || !away) return null;

  const involvesUser = home.id === userClubId || away.id === userClubId;
  const stageText =
    match.stage === 'LIB_GROUP'
      ? `${match.groupName || 'Grupos'} · R${match.round}`
      : match.stage === 'LIB_PLAYOFF'
      ? 'Oitavas de Final'
      : match.stage === 'LIB_QF'
      ? 'Quartas de Final'
      : match.stage === 'LIB_SF'
      ? 'Semifinal'
      : 'Grande Final';

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 transition-colors ${
        involvesUser
          ? 'bg-emerald-50/75 border-emerald-300'
          : isLive
          ? 'bg-white border-emerald-200 shadow-xs'
          : 'bg-slate-50/70 border-slate-200'
      }`}
    >
      {/* Top Status & Time Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              AO VIVO
            </span>
          ) : match.played ? (
            <span className="font-bold text-slate-500">Encerrado</span>
          ) : (
            <span className="font-bold text-amber-700 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Agendado
            </span>
          )}
          <span className="font-mono font-bold text-slate-500">
            {showStageLabel ? stageText : `Rodada ${match.round}`}
          </span>
        </div>

        <span className="font-mono text-[11px] font-bold text-slate-500">
          {match.played
            ? `${match.slotTime} Brasília`
            : isLive
            ? `${match.slotTime} (Horário de Brasília)`
            : formatSlotCountdown(roundDelta, match.slotTime, tickSec)}
        </span>
      </div>

      {/* Crests & Scoreboard */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CrestSvg crest={home.crest} tag={home.tag} size={34} />
          <div className="min-w-0">
            <div
              className={`text-sm truncate ${
                home.id === userClubId
                  ? 'font-extrabold text-emerald-900'
                  : 'font-bold text-slate-900'
              }`}
            >
              {home.shortName}
            </div>
            <div className="text-[11px] font-mono text-slate-500">{home.tag}</div>
          </div>
        </div>

        <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-mono text-base font-extrabold text-slate-900 tabular-nums shrink-0 shadow-2xs">
          {match.played ? `${match.homeGoals} - ${match.awayGoals}` : 'vs'}
        </div>

        <div className="flex items-center justify-end gap-2 min-w-0 text-right">
          <div className="min-w-0">
            <div
              className={`text-sm truncate ${
                away.id === userClubId
                  ? 'font-extrabold text-emerald-900'
                  : 'font-bold text-slate-900'
              }`}
            >
              {away.shortName}
            </div>
            <div className="text-[11px] font-mono text-slate-500">{away.tag}</div>
          </div>
          <CrestSvg crest={away.crest} tag={away.tag} size={34} />
        </div>
      </div>

      {/* Large Primary Touch Action */}
      {match.played ? (
        <button
          type="button"
          onClick={onSummary}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4 text-emerald-600" />
          <span>VER RESUMO</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onWatch}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99]"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>ASSISTIR</span>
        </button>
      )}
    </div>
  );
};
