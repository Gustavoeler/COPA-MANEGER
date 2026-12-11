import React, { useState } from 'react';
import {
  Sparkles,
  Dumbbell,
  Compass,
  Wand2,
  ArrowLeftRight,
  X,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { Club, Formation, Player, PlayingStyle, TacticalInstructions } from '../types/game';
import {
  computeClubStrength,
  DEFAULT_INSTRUCTIONS,
  FORMATION_SLOTS,
  getFormationsForMode,
  getTeamModeRules,
  isPlayerAvailable,
  normalizeFormationForMode,
  PLAYING_STYLES,
  STYLES_LIST,
} from '../engine/tactics';

interface TacticsViewProps {
  club: Club;
  onChangeFormation: (formation: Formation) => void;
  onChangeStyle: (style: PlayingStyle) => void;
  onChangeInstructions: (instructions: TacticalInstructions) => void;
  onSwapPlayers: (playerIdA: string, playerIdB: string) => void;
  onAutoPick: () => void;
  onTrainPlayer: (playerId: string) => void;
  onHireScout: (tier: 'Nacional' | 'Sul-Americano' | 'Mundial') => void;
}

const MAX_CONCURRENT_TRAINING = 3;
const TRAINING_COST = 4;

function getStaminaBarColor(stamina: number): string {
  if (stamina >= 70) return 'bg-emerald-500';
  if (stamina >= 45) return 'bg-amber-400';
  return 'bg-red-500';
}

function getStaminaTextColor(stamina: number): string {
  if (stamina >= 70) return 'text-emerald-700';
  if (stamina >= 45) return 'text-amber-700';
  return 'text-red-600';
}

const StaminaBar: React.FC<{ stamina: number; compact?: boolean }> = ({ stamina, compact = false }) => {
  const pct = Math.max(0, Math.min(100, Math.round(stamina)));
  return (
    <div className={compact ? 'w-12 sm:w-16 mt-0.5' : 'w-full'}>
      {!compact && (
        <div className="flex items-center justify-between text-[11px] font-mono font-bold mb-1">
          <span className="text-slate-500">Estamina</span>
          <span className={getStaminaTextColor(pct)}>{pct}%</span>
        </div>
      )}
      <div
        className={`w-full rounded-full overflow-hidden ${
          compact ? 'h-1.5 bg-slate-900/70 border border-white/40' : 'h-2 bg-slate-200'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all ${getStaminaBarColor(pct)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {compact && (
        <div className="text-[9px] font-mono font-extrabold text-white drop-shadow text-center leading-tight mt-0.5">
          {pct}%
        </div>
      )}
    </div>
  );
};

export const TacticsView: React.FC<TacticsViewProps> = ({
  club,
  onChangeFormation,
  onChangeStyle,
  onChangeInstructions,
  onSwapPlayers,
  onAutoPick,
  onTrainPlayer,
  onHireScout,
}) => {
  const [inspectPlayerId, setInspectPlayerId] = useState<string | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'pitch' | 'squad' | 'tactics' | 'training' | 'scouts'>('pitch');

  const instructions = club.instructions || DEFAULT_INSTRUCTIONS;
  const modeRules = getTeamModeRules(club.teamMode);
  const isQuadra = modeRules.teamMode === '5v5';
  const validFormations = getFormationsForMode(club.teamMode);
  const activeFormation = normalizeFormationForMode(club.formation, club.teamMode);

  const strength = computeClubStrength(club);
  const slots = FORMATION_SLOTS[activeFormation];

  const starters = club.starters
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const bench = club.bench
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const reserves = club.players.filter(
    (p) => !club.starters.includes(p.id) && !club.bench.includes(p.id)
  );

  const activeTrainingCount = club.players.filter((p) => Boolean(p.trainingProgress)).length;
  const unavailableStarters = starters.filter((p) => !isPlayerAvailable(p));
  const lowStaminaStarters = starters.filter((p) => p.stamina < 50 && isPlayerAvailable(p));
  const inspectedPlayer = club.players.find((p) => p.id === inspectPlayerId) || null;

  const handlePlayerTap = (id: string) => {
    if (swapSourceId) {
      if (swapSourceId !== id) {
        onSwapPlayers(swapSourceId, id);
      }
      setSwapSourceId(null);
      setInspectPlayerId(null);
      return;
    }
    setInspectPlayerId(id);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-screen-in">
      {/* Header & Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            {club.name} · {modeRules.shortLabel} · Força {strength.overall} (ATA {strength.attack} · MEI {strength.midfield} · DEF {strength.defense})
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">Meu Time</h1>
        </div>

        <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl overflow-x-auto">
          {[
            { id: 'pitch' as const, label: 'Escalação' },
            { id: 'tactics' as const, label: 'Tática' },
            { id: 'squad' as const, label: 'Elenco' },
            { id: 'training' as const, label: 'Treino' },
            { id: 'scouts' as const, label: 'Olheiros' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-3.5 sm:px-4 py-2 text-xs font-extrabold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Swap Banner */}
      {swapSourceId && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-emerald-900">
            Toque em outro jogador (no campo, banco ou reservas) para concluir a troca com{' '}
            {club.players.find((p) => p.id === swapSourceId)?.name}.
          </span>
          <button
            type="button"
            onClick={() => setSwapSourceId(null)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-emerald-800"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* TAB 1: CARTOLA FC VISUAL PITCH */}
      {subTab === 'pitch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-sm font-bold text-slate-700">Formação:</label>
                <select
                  value={activeFormation}
                  onChange={(e) => onChangeFormation(e.target.value as Formation)}
                  className="min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {validFormations.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  {isQuadra ? '1 GOL + 4 Quadra' : '11 Titulares'}
                </span>
              </div>

              <button
                type="button"
                onClick={onAutoPick}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Wand2 className="w-4 h-4" />
                <span>Escalar Melhores</span>
              </button>
            </div>

            {unavailableStarters.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-300 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-red-800">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-red-600" />
                  <span>
                    Titular(es) indisponível(is) por lesão ou suspensão:{' '}
                    {unavailableStarters.map((p) => p.name.split(' ').slice(-1)[0]).join(', ')}. Substitua antes da partida!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onAutoPick}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold"
                >
                  Corrigir Agora
                </button>
              </div>
            )}

            {lowStaminaStarters.length > 0 && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs font-bold text-amber-800">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Sugestão de substituição: {lowStaminaStarters.map((p) => p.name.split(' ').slice(-1)[0]).join(', ')} com estamina abaixo de 50%.
                </span>
              </div>
            )}

            {/* Campo 11v11 (Verde) ou Quadra 5v5 (Futsal Azul) */}
            <div
              className={`relative w-full aspect-[4/5] sm:aspect-[5/6] rounded-3xl overflow-hidden border-2 shadow-inner ${
                isQuadra
                  ? 'border-blue-900 bg-gradient-to-b from-blue-700 via-blue-600 to-blue-700'
                  : 'border-emerald-800 bg-gradient-to-b from-emerald-700 via-emerald-600 to-emerald-700'
              }`}
            >
              {isQuadra ? (
                <svg viewBox="0 0 400 500" className="absolute inset-0 w-full h-full pointer-events-none">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <rect
                      key={i}
                      x="0"
                      y={i * 62.5}
                      width="400"
                      height="62.5"
                      fill={i % 2 === 0 ? '#1D4ED8' : '#1E40AF'}
                    />
                  ))}
                  <g stroke="rgba(255,255,255,0.75)" strokeWidth="2.4" fill="none">
                    <rect x="20" y="18" width="360" height="464" rx="6" />
                    <line x1="20" y1="250" x2="380" y2="250" />
                    <circle cx="200" cy="250" r="42" />
                    <circle cx="200" cy="250" r="3" fill="#FFFFFF" />
                    {/* D-shaped quadra keeper areas */}
                    <path d="M 110 18 A 90 74 0 0 0 290 18" />
                    <path d="M 110 482 A 90 74 0 0 1 290 482" />
                    <circle cx="200" cy="72" r="2.8" fill="#FFFFFF" />
                    <circle cx="200" cy="428" r="2.8" fill="#FFFFFF" />
                  </g>
                </svg>
              ) : (
                <svg viewBox="0 0 400 500" className="absolute inset-0 w-full h-full pointer-events-none">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <rect
                      key={i}
                      x="0"
                      y={i * 62.5}
                      width="400"
                      height="62.5"
                      fill={i % 2 === 0 ? '#15803D' : '#16A34A'}
                    />
                  ))}
                  <g stroke="rgba(255,255,255,0.65)" strokeWidth="2.2" fill="none">
                    <rect x="16" y="16" width="368" height="468" rx="6" />
                    <line x1="16" y1="250" x2="384" y2="250" />
                    <circle cx="200" cy="250" r="48" />
                    <circle cx="200" cy="250" r="3" fill="#FFFFFF" />
                    <rect x="104" y="16" width="192" height="72" />
                    <rect x="148" y="16" width="104" height="30" />
                    <rect x="104" y="412" width="192" height="72" />
                    <rect x="148" y="454" width="104" height="30" />
                  </g>
                </svg>
              )}

              {slots.map((slot, idx) => {
                const player = starters[idx];
                if (!player) return null;
                const topPct = 93 - slot.x * 160;
                const leftPct = slot.y * 100;
                const unavailable = !isPlayerAvailable(player);
                const isSwapTarget = swapSourceId === player.id;

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => handlePlayerTap(player.id)}
                    style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform active:scale-95 ${
                      isSwapTarget ? 'scale-115 z-20' : 'hover:scale-105 z-10'
                    }`}
                  >
                    <div className="relative">
                      <div
                        className={`w-10 h-10 sm:w-13 sm:h-13 rounded-full flex flex-col items-center justify-center border-2 shadow-md ${
                          isSwapTarget
                            ? 'ring-4 ring-amber-300 border-white'
                            : unavailable
                            ? 'border-red-400'
                            : 'border-white'
                        }`}
                        style={{ backgroundColor: club.kits.home.primaryColor }}
                      >
                        <span
                          className="text-xs sm:text-base font-mono font-extrabold leading-none"
                          style={{
                            color:
                              club.kits.home.primaryColor.toUpperCase() === '#F8FAFC'
                                ? '#0F172A'
                                : '#FFFFFF',
                          }}
                        >
                          {player.overall}
                        </span>
                        <span
                          className="text-[8px] sm:text-[9px] font-bold opacity-85"
                          style={{
                            color:
                              club.kits.home.primaryColor.toUpperCase() === '#F8FAFC'
                                ? '#0F172A'
                                : '#FFFFFF',
                          }}
                        >
                          {slot.label}
                        </span>
                      </div>

                      {unavailable && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border border-white">
                          !
                        </span>
                      )}
                    </div>

                    <span className="mt-1 px-1.5 sm:px-2 py-0.5 rounded-lg bg-white/95 text-slate-900 text-[9px] sm:text-[10px] font-bold shadow-sm whitespace-nowrap max-w-[66px] sm:max-w-[92px] truncate">
                      {player.name.split(' ').slice(-1)[0]}
                    </span>
                    <StaminaBar stamina={player.stamina} compact />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Bench & Reserves */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">Banco de Reservas</h2>
              <span className="text-xs font-mono font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                {bench.length}/{modeRules.maxReserves} reservas
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {modeRules.label}. Toque em qualquer jogador acima ou abaixo para ver detalhes ou fazer uma troca.
            </p>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {[
                ...bench.map((p) => ({ p, group: 'Banco' })),
                ...reserves.map((p) => ({ p, group: 'Reserva' })),
              ].map(({ p, group }) => {
                const unavailable = !isPlayerAvailable(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePlayerTap(p.id)}
                    className={`w-full min-h-[68px] p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                      swapSourceId === p.id
                        ? 'bg-emerald-50 border-emerald-500'
                        : 'bg-slate-50 hover:bg-emerald-50/50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                        {p.overall}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-slate-900 truncate">{p.name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5">
                          <span className="font-mono font-bold text-emerald-700">{p.position}</span>
                          <span>·</span>
                          <span>{group}</span>
                          {unavailable && (
                            <span className="text-red-600 font-bold">
                              · {p.injuredMatches > 0 ? `Lesão ${p.injuredMatches}j` : `Suspenso ${p.suspendedMatches}j`}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 max-w-[160px]">
                          <StaminaBar stamina={p.stamina} />
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono shrink-0">
                      <div className="text-xs font-bold text-emerald-700">R$ {p.marketValue}M</div>
                      {p.trainingProgress && (
                        <div className="text-[10px] font-bold text-sky-700 mt-0.5">
                          Treino {p.trainingProgress.roundsDone}/{p.trainingProgress.totalRounds}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 10 PLAYING STYLES + COACH TACTICAL INSTRUCTIONS */}
      {subTab === 'tactics' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Ordens do Treinador em Campo</h2>
              <p className="text-sm text-slate-500">
                Defina como seus pontas, laterais, meio-campistas e marcação se comportam durante a partida ao vivo.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-700">Movimentação dos Pontas</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['Por Fora', 'Por Dentro'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeInstructions({ ...instructions, wingers: opt })}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                        instructions.wingers === opt
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt === 'Por Fora' ? 'Aberto na Ponta' : 'Cortar p/ Dentro'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-700">Apoio dos Laterais</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Ofensivo', 'Equilibrado', 'Defensivo'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeInstructions({ ...instructions, fullbacks: opt })}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                        instructions.fullbacks === opt
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-700">Altura do Meio-Campo</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Recuado', 'Equilibrado', 'Avançado'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeInstructions({ ...instructions, midfielders: opt })}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                        instructions.midfielders === opt
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-700">Tipo de Marcação</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['Posicional', 'Pressão'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeInstructions({ ...instructions, marking: opt })}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                        instructions.marking === opt
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt === 'Posicional' ? 'Posicional (Zona)' : 'Pressão na Bola'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">10 Estilos de Jogo e Postura</h2>
                <p className="text-sm text-slate-500">
                  O estilo selecionado dita a postura tática e o desgaste de estamina dos {modeRules.starterCount * 2} jogadores em {isQuadra ? 'quadra' : 'campo'}.
                </p>
              </div>
              <span className="text-sm font-mono font-extrabold text-emerald-700">
                Ativo: {club.style}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {STYLES_LIST.map((st) => {
                const cfg = PLAYING_STYLES[st];
                const active = club.style === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onChangeStyle(st)}
                    className={`min-h-[104px] text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between ${
                      active
                        ? 'bg-emerald-50 border-emerald-600 shadow-sm'
                        : 'bg-slate-50 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    <div>
                      <div className="text-base font-extrabold text-slate-900">{cfg.name}</div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{cfg.description}</p>
                    </div>
                    <div className="text-[11px] font-mono font-bold text-emerald-700 mt-2">
                      ATA {Math.round(cfg.attackMod * 100)}% · DEF {Math.round(cfg.defenseMod * 100)}% · Desgaste {Math.round(cfg.staminaDrain * 100)}%
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: FULL SQUAD CARDS (CARTOLA STYLE) */}
      {subTab === 'squad' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {club.players.map((p) => {
            const isStarter = club.starters.includes(p.id);
            const injured = p.injuredMatches > 0;
            const suspended = p.suspendedMatches > 0;

            return (
              <div
                key={p.id}
                onClick={() => setInspectPlayerId(p.id)}
                className="bg-white border border-slate-200 hover:border-emerald-400 rounded-3xl p-5 shadow-sm cursor-pointer transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-xl flex items-center justify-center shrink-0 shadow-sm">
                      {p.overall}
                    </div>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs font-semibold text-slate-500">
                        {p.position} · {p.age}a · {p.realClub}
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-700">
                        {isStarter ? 'Titular' : 'Reserva / Suplente'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-sm font-extrabold text-emerald-700">R$ {p.marketValue}M</div>
                    <div className="text-[11px] text-slate-500">
                      {p.goals}G {p.assists}A
                    </div>
                  </div>
                </div>

                <StaminaBar stamina={p.stamina} />

                {p.trainingProgress && (
                  <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-sky-900">
                      <span>Em treino (+1 OVR → {p.trainingProgress.targetOverall})</span>
                      <span className="font-mono">
                        {p.trainingProgress.roundsDone}/{p.trainingProgress.totalRounds} rod.
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-sky-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-600 rounded-full"
                        style={{
                          width: `${Math.max(
                            18,
                            (p.trainingProgress.roundsDone / p.trainingProgress.totalRounds) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold">
                  {p.stamina < 50 && isStarter && (
                    <span className="text-red-600 font-bold">Substituição recomendada</span>
                  )}
                  {p.yellowCards > 0 && <span className="text-amber-700">Amarelos: {p.yellowCards}</span>}
                  {injured && (
                    <span className="text-red-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Lesionado ({p.injuredMatches}j)
                    </span>
                  )}
                  {suspended && (
                    <span className="text-red-600 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Suspenso ({p.suspendedMatches}j)
                    </span>
                  )}
                  {p.isProspect && (
                    <span className="text-sky-700">Promessa ({p.prospectRoundsLeft}r p/ evoluir)</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: GRADUAL TRAINING (2 ROUNDS PER +1 OVR, MAX 3 AT ONCE) */}
      {subTab === 'training' && (
        <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Dumbbell className="w-5 h-5 text-emerald-600" />
                <span>Centro de Treinamento</span>
              </h2>
              <p className="text-sm text-slate-500">
                Cada treino custa R$ {TRAINING_COST},0M e leva <strong className="text-slate-800">2 rodadas</strong> para elevar +1 OVR. Máximo de {MAX_CONCURRENT_TRAINING} jogadores treinando ao mesmo tempo.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-mono font-extrabold text-sky-900">
                Treinando: {activeTrainingCount}/{MAX_CONCURRENT_TRAINING}
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono font-extrabold text-emerald-800">
                Caixa: R$ {club.budget.toFixed(1)}M
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {club.players.map((p) => {
              const isTraining = Boolean(p.trainingProgress);
              const canTrain =
                !isTraining &&
                activeTrainingCount < MAX_CONCURRENT_TRAINING &&
                club.budget >= TRAINING_COST &&
                p.overall < 96;
              const roundsRemaining = p.trainingProgress
                ? p.trainingProgress.totalRounds - p.trainingProgress.roundsDone
                : 0;

              return (
                <div
                  key={p.id}
                  className={`rounded-2xl p-4 border space-y-3 ${
                    isTraining
                      ? 'bg-sky-50/70 border-sky-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        {p.position} · OVR {p.overall} / POT {p.potential} · {p.realClub}
                      </div>
                    </div>

                    {!isTraining && (
                      <button
                        type="button"
                        disabled={!canTrain}
                        onClick={() => onTrainPlayer(p.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                          canTrain
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Treinar · R${TRAINING_COST}M
                      </button>
                    )}
                  </div>

                  <StaminaBar stamina={p.stamina} />

                  {p.trainingProgress && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-sky-900">
                        <span>
                          Evoluindo p/ OVR {p.trainingProgress.targetOverall} (faltam {roundsRemaining} rod.)
                        </span>
                        <span className="font-mono">
                          {p.trainingProgress.roundsDone}/{p.trainingProgress.totalRounds}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-sky-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-600 rounded-full transition-all"
                          style={{
                            width: `${Math.max(
                              18,
                              (p.trainingProgress.roundsDone / p.trainingProgress.totalRounds) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: SCOUTS */}
      {subTab === 'scouts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { tier: 'Nacional' as const, cost: 6, pot: '77–81 OVR', desc: 'Captação na base brasileira.' },
              { tier: 'Sul-Americano' as const, cost: 12, pot: '80–85 OVR', desc: 'Joias da América do Sul.' },
              { tier: 'Mundial' as const, cost: 20, pot: '83–88 OVR', desc: 'Futuros craques de alto nível.' },
            ].map((s) => {
              const affordable = club.budget >= s.cost;
              return (
                <div
                  key={s.tier}
                  className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-emerald-700 text-sm font-extrabold">
                      <Compass className="w-5 h-5" />
                      <span>{s.tier}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                    <div className="text-xs font-mono font-bold text-slate-900">
                      Potencial: <span className="text-emerald-700">{s.pot}</span>
                    </div>
                    <div className="text-xs text-slate-500">Vira craque em 15–20 rodadas</div>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onHireScout(s.tier)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-colors ${
                      affordable
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    Enviar Olheiro (R$ {s.cost}M)
                  </button>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <span>Olheiros e Promessas</span>
            </h3>

            {club.activeScouts.map((sc) => (
              <div
                key={sc.id}
                className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs font-bold text-emerald-900"
              >
                <span>Olheiro {sc.tier}</span>
                <span className="font-mono">Chega em {sc.roundsRemaining} rod.</span>
              </div>
            ))}

            {club.players.filter((p) => p.isProspect).length === 0 ? (
              <p className="text-xs text-slate-500">
                Contrate um olheiro ao lado para revelar novas promessas.
              </p>
            ) : (
              club.players
                .filter((p) => p.isProspect)
                .map((pr) => (
                  <div
                    key={pr.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{pr.name}</span>
                      <span className="text-slate-500 ml-1.5">({pr.position})</span>
                    </div>
                    <div className="font-mono font-bold text-emerald-700">
                      OVR {pr.overall} → {pr.potential} ({pr.prospectRoundsLeft}r)
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* Player Detail & Swap Modal */}
      {inspectedPlayer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-xl space-y-5 animate-screen-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-2xl flex items-center justify-center">
                  {inspectedPlayer.overall}
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">{inspectedPlayer.name}</h3>
                  <p className="text-xs font-semibold text-slate-500">
                    {inspectedPlayer.position} · {inspectedPlayer.realClub} · {inspectedPlayer.age} anos
                  </p>
                  <p className="text-xs font-mono font-bold text-emerald-700 mt-0.5">
                    Valor: R$ {inspectedPlayer.marketValue}M
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectPlayerId(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <StaminaBar stamina={inspectedPlayer.stamina} />

            {inspectedPlayer.trainingProgress && (
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-sky-900">
                  <span>Treino em andamento (+1 OVR)</span>
                  <span className="font-mono">
                    {inspectedPlayer.trainingProgress.roundsDone}/
                    {inspectedPlayer.trainingProgress.totalRounds} rodadas
                  </span>
                </div>
                <div className="w-full h-2 bg-sky-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-600 rounded-full"
                    style={{
                      width: `${Math.max(
                        18,
                        (inspectedPlayer.trainingProgress.roundsDone /
                          inspectedPlayer.trainingProgress.totalRounds) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 text-center">
              {[
                { label: 'VEL', val: inspectedPlayer.attributes.pace },
                { label: 'FIN', val: inspectedPlayer.attributes.shooting },
                { label: 'PAS', val: inspectedPlayer.attributes.passing },
                { label: 'DRI', val: inspectedPlayer.attributes.dribbling },
                { label: 'DEF', val: inspectedPlayer.attributes.defending },
                { label: 'FIS', val: inspectedPlayer.attributes.physical },
              ].map((a) => (
                <div key={a.label} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <div className="text-[11px] font-mono text-slate-500">{a.label}</div>
                  <div className="text-base font-mono font-extrabold text-slate-900">{a.val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSwapSourceId(inspectedPlayer.id);
                  setInspectPlayerId(null);
                  setSubTab('pitch');
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>Trocar / Substituir</span>
              </button>
              <button
                type="button"
                disabled={
                  Boolean(inspectedPlayer.trainingProgress) ||
                  activeTrainingCount >= MAX_CONCURRENT_TRAINING ||
                  club.budget < TRAINING_COST ||
                  inspectedPlayer.overall >= 96
                }
                onClick={() => onTrainPlayer(inspectedPlayer.id)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Dumbbell className="w-4 h-4" />
                <span>
                  {inspectedPlayer.trainingProgress
                    ? `Treinando (${inspectedPlayer.trainingProgress.roundsDone}/2)`
                    : `Treinar (2r · R$${TRAINING_COST}M)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
