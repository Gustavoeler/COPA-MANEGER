import React from 'react';
import { X, Trophy, ShieldAlert, AlertTriangle, Goal } from 'lucide-react';
import { Club, Match } from '../types/game';
import { CrestSvg } from './CrestSvg';

interface MatchSummaryModalProps {
  match: Match;
  homeClub: Club;
  awayClub: Club;
  onClose: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  match,
  homeClub,
  awayClub,
  onClose,
}) => {
  const st = match.stats || {
    possessionHome: 50,
    shotsHome: Math.max(match.homeGoals + 3, 7),
    shotsAway: Math.max(match.awayGoals + 3, 6),
    onTargetHome: Math.max(match.homeGoals + 1, 3),
    onTargetAway: Math.max(match.awayGoals + 1, 3),
    cornersHome: 4,
    cornersAway: 3,
    foulsHome: 11,
    foulsAway: 12,
    offsidesHome: 2,
    offsidesAway: 1,
  };

  const stageLabel =
    match.stage === 'LIB_GROUP'
      ? `Libertadores · ${match.groupName || 'Fase de Grupos'} · Rodada ${match.round}`
      : match.stage === 'LIB_PLAYOFF'
      ? 'Libertadores · Oitavas de Final'
      : match.stage === 'LIB_QF'
      ? 'Libertadores · Quartas de Final'
      : match.stage === 'LIB_SF'
      ? 'Libertadores · Semifinal'
      : match.stage === 'LIB_FINAL'
      ? 'Libertadores · Grande Final'
      : `Campeonato · Rodada ${match.round} (${match.slotTime})`;

  const statRows = [
    { label: 'Posse de Bola', home: `${st.possessionHome}%`, away: `${100 - st.possessionHome}%`, hPct: st.possessionHome },
    {
      label: 'Finalizações (No Gol)',
      home: `${st.shotsHome} (${st.onTargetHome})`,
      away: `${st.shotsAway} (${st.onTargetAway})`,
      hPct: Math.round((st.shotsHome / Math.max(1, st.shotsHome + st.shotsAway)) * 100),
    },
    {
      label: 'Escanteios',
      home: String(st.cornersHome),
      away: String(st.cornersAway),
      hPct: Math.round((st.cornersHome / Math.max(1, st.cornersHome + st.cornersAway)) * 100),
    },
    {
      label: 'Faltas Cometidas',
      home: String(st.foulsHome),
      away: String(st.foulsAway),
      hPct: Math.round((st.foulsHome / Math.max(1, st.foulsHome + st.foulsAway)) * 100),
    },
  ];

  const keyEvents = match.events.filter(
    (e) => e.type === 'GOAL' || e.type === 'RED' || e.type === 'YELLOW' || e.type === 'SAVE' || e.type === 'CHANCE'
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5 animate-screen-in">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700">
            <Trophy className="w-4 h-4" />
            <span>{stageLabel} · Resumo Oficial</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scoreboard */}
        <div className="bg-gradient-to-br from-emerald-700 to-emerald-900 text-white rounded-3xl p-5 grid grid-cols-3 items-center gap-3">
          <div className="flex flex-col items-center text-center gap-2">
            <CrestSvg crest={homeClub.crest} tag={homeClub.tag} size={58} />
            <span className="text-sm font-extrabold truncate max-w-full">{homeClub.shortName}</span>
          </div>

          <div className="text-center">
            <div className="text-3xl sm:text-4xl font-mono font-extrabold tabular-nums">
              {match.homeGoals} - {match.awayGoals}
            </div>
            <div className="text-[11px] font-bold text-emerald-200 mt-1">ENCERRADA</div>
          </div>

          <div className="flex flex-col items-center text-center gap-2">
            <CrestSvg crest={awayClub.crest} tag={awayClub.tag} size={58} />
            <span className="text-sm font-extrabold truncate max-w-full">{awayClub.shortName}</span>
          </div>
        </div>

        {/* Match Statistics */}
        <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <h3 className="text-xs font-extrabold text-slate-600">Estatísticas da Partida</h3>
          {statRows.map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-800">
                <span>{row.home}</span>
                <span className="font-sans text-slate-500">{row.label}</span>
                <span>{row.away}</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden flex">
                <div className="h-full bg-emerald-600" style={{ width: `${row.hPct}%` }} />
                <div className="h-full bg-slate-400 flex-1" />
              </div>
            </div>
          ))}
        </div>

        {/* Highlights, Goals, Cards */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900">Gols, Cartões e Melhores Lances</h3>
          {keyEvents.length === 0 ? (
            <p className="text-xs text-slate-500">Partida equilibrada sem lances capitais registrados.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {keyEvents.map((ev, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl border text-xs flex items-center gap-2.5 ${
                    ev.type === 'GOAL'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-bold'
                      : ev.type === 'RED'
                      ? 'bg-red-50 border-red-200 text-red-900 font-semibold'
                      : ev.type === 'YELLOW'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span className="font-mono font-extrabold text-emerald-700 w-8 shrink-0">
                    {ev.minute}'
                  </span>
                  {ev.type === 'GOAL' && <Goal className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {ev.type === 'YELLOW' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                  {ev.type === 'RED' && <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />}
                  <span>{ev.detail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
