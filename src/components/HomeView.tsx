import React from 'react';
import {
  Play,
  Users,
  Sliders,
  Dumbbell,
  Compass,
  Gavel,
  ArrowLeftRight,
  Calendar,
  Trophy,
  Bell,
  TrendingUp,
  Flame,
  FastForward,
  HeartHandshake,
  MessageSquare,
  Send,
  Smile,
  AlertTriangle,
} from 'lucide-react';
import { Club, GameNotification, Match, Room, SponsorDeal } from '../types/game';
import { AVAILABLE_SPONSORS } from '../engine/gameInit';
import { sortLeagueStandings } from '../engine/schedule';
import { computeClubStrength, isPlayerAvailable } from '../engine/tactics';
import { CrestSvg } from './CrestSvg';

interface HomeViewProps {
  room: Room;
  userClub: Club;
  notifications: GameNotification[];
  onNavigate: (tab: 'league' | 'tactics' | 'auction' | 'market' | 'libertadores' | 'builder', sub?: string) => void;
  onLaunchLiveMatch: (match: Match) => void;
  onSimulateNextSlot: (roomId: number) => void;
  onEditClub: () => void;
  onSelectSponsor: (sponsor: SponsorDeal) => void;
  onSendChat: (roomId: number, text: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  room,
  userClub,
  notifications,
  onNavigate,
  onLaunchLiveMatch,
  onSimulateNextSlot,
  onEditClub,
  onSelectSponsor,
  onSendChat,
}) => {
  const [chatInput, setChatInput] = React.useState('');
  const morale = userClub.morale ?? 80;
  const standings = sortLeagueStandings(room.clubs, room.matches);
  const rank = standings.findIndex((c) => c.id === userClub.id) + 1;
  const strength = computeClubStrength(userClub);
  const unavailableStarters = userClub.starters
    .map((id) => userClub.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .filter((p) => !isPlayerAvailable(p));

  // Next match for userClub
  const nextMatch = room.matches.find(
    (m) => !m.played && (m.homeClubId === userClub.id || m.awayClubId === userClub.id)
  );
  const nextHome = nextMatch ? room.clubs.find((c) => c.id === nextMatch.homeClubId) : undefined;
  const nextAway = nextMatch ? room.clubs.find((c) => c.id === nextMatch.awayClubId) : undefined;

  // Recent played matches for userClub
  const recentMatches = room.matches
    .filter((m) => m.played && (m.homeClubId === userClub.id || m.awayClubId === userClub.id))
    .slice(-4)
    .reverse();

  // "Mitou" / Top Performers in Room
  const topStars = room.clubs
    .flatMap((c) => c.players.map((p) => ({ player: p, club: c })))
    .sort(
      (a, b) =>
        b.player.goals * 8 +
        b.player.assists * 5 +
        b.player.overall -
        (a.player.goals * 8 + a.player.assists * 5 + a.player.overall)
    )
    .slice(0, 5);

  const osmCards = [
    { id: 'tactics' as const, label: 'Escalação', desc: 'Campo visual Cartola', icon: Users },
    { id: 'tactics' as const, label: 'Tática', desc: `${userClub.formation} · ${userClub.style}`, icon: Sliders },
    { id: 'tactics' as const, label: 'Treinamento', desc: 'Evoluir overall', icon: Dumbbell },
    { id: 'tactics' as const, label: 'Olheiros', desc: `${userClub.activeScouts.length} missões ativas`, icon: Compass },
    { id: 'auction' as const, label: 'Leilão', desc: room.auction.status === 'ACTIVE' ? 'Aberto agora!' : 'Encerrado', icon: Gavel },
    { id: 'market' as const, label: 'Transferências', desc: 'Comprar e vender', icon: ArrowLeftRight },
    { id: 'league' as const, label: 'Calendário', desc: `Rodada ${room.currentRound}/22`, icon: Calendar },
    { id: 'libertadores' as const, label: 'Libertadores', desc: 'Top 4 de 6 salas', icon: Trophy },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-screen-in">
      {/* Row 1: Club Hero + Next Match Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Club Overview Card (OSM + Cartola) */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <CrestSvg crest={userClub.crest} tag={userClub.tag} size={84} />
              <div>
                <p className="text-xs font-bold text-emerald-700">{room.name} · Seu Clube</p>
                <h1 className="text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
                  {userClub.name}
                </h1>
                <p className="text-sm font-mono font-bold text-slate-500 mt-0.5">
                  {userClub.shortName} · {userClub.tag}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onEditClub}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0 transition-colors"
            >
              Editar
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5 pt-4 border-t border-slate-100">
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-2.5 text-center">
              <div className="text-[11px] font-semibold text-emerald-800">Posição</div>
              <div className="text-xl font-mono font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {rank}º
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 text-center">
              <div className="text-[11px] font-semibold text-slate-600">Força OVR</div>
              <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums mt-0.5">
                {strength.overall}
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-2.5 text-center">
              <div className="text-[11px] font-semibold text-emerald-800 flex items-center justify-center gap-1">
                <Smile className="w-3 h-3" />
                Moral
              </div>
              <div className="text-xl font-mono font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {morale}%
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-2.5 text-center">
              <div className="text-[11px] font-semibold text-emerald-800">Caixa</div>
              <div className="text-lg font-mono font-extrabold text-emerald-700 tabular-nums mt-0.5">
                R${userClub.budget.toFixed(0)}M
              </div>
            </div>
          </div>

          {/* Last Results */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-500">Últimos Resultados</div>
            {recentMatches.length === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhuma partida disputada ainda. Inicie o próximo jogo ao lado!
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recentMatches.map((m) => {
                  const isHome = m.homeClubId === userClub.id;
                  const myG = isHome ? m.homeGoals : m.awayGoals;
                  const oppG = isHome ? m.awayGoals : m.homeGoals;
                  const opp = room.clubs.find(
                    (c) => c.id === (isHome ? m.awayClubId : m.homeClubId)
                  );
                  const won = myG > oppG;
                  const draw = myG === oppG;
                  return (
                    <div
                      key={m.id}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                        won
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : draw
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {myG}-{oppG} vs {opp?.tag}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Next Match Hero Card */}
        <section className="lg:col-span-7 bg-gradient-to-br from-emerald-700 via-emerald-800 to-emerald-950 text-white rounded-3xl p-6 sm:p-7 shadow-md flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-emerald-200">
                {nextMatch
                  ? `Próxima Partida · Rodada ${nextMatch.round}/22 · ${nextMatch.slotTime}`
                  : 'Fase 1 Concluída'}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {nextMatch ? 'Dia de Jogo no Estádio' : 'Rumo à Copa Libertadores'}
              </h2>
            </div>

            {room.auction.status === 'ACTIVE' && (
              <button
                type="button"
                onClick={() => onNavigate('auction')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors"
              >
                Leilão Aberto · Dar Lance
              </button>
            )}
          </div>

          {nextMatch && nextHome && nextAway ? (
            <>
              <div className="grid grid-cols-3 items-center gap-4 bg-white/10 border border-white/15 rounded-2xl p-5">
                <div className="flex flex-col items-center text-center gap-2">
                  <CrestSvg crest={nextHome.crest} tag={nextHome.tag} size={72} />
                  <div className="text-sm sm:text-base font-extrabold truncate max-w-full">
                    {nextHome.shortName}
                  </div>
                  <div className="text-xs font-mono text-emerald-200">Casa</div>
                </div>

                <div className="text-center space-y-1">
                  <div className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight">
                    VS
                  </div>
                  <div className="text-xs font-mono text-emerald-200">{nextMatch.slotTime}</div>
                </div>

                <div className="flex flex-col items-center text-center gap-2">
                  <CrestSvg crest={nextAway.crest} tag={nextAway.tag} size={72} />
                  <div className="text-sm sm:text-base font-extrabold truncate max-w-full">
                    {nextAway.shortName}
                  </div>
                  <div className="text-xs font-mono text-emerald-200">Visitante</div>
                </div>
              </div>

              {unavailableStarters.length > 0 && (
                <div className="p-3 rounded-2xl bg-red-500/20 border border-red-300/40 text-xs font-bold text-red-100 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>
                      Atenção: {unavailableStarters.length} titular(es) lesionado(s) ou suspenso(s) serão substituídos automaticamente ou ajuste em Meu Time.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('tactics')}
                    className="px-2.5 py-1 rounded-lg bg-white text-emerald-900 text-[11px] font-extrabold shrink-0"
                  >
                    Escalar
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onLaunchLiveMatch(nextMatch)}
                  className="flex-1 min-h-[52px] px-6 py-3.5 rounded-2xl bg-white hover:bg-emerald-50 text-emerald-900 text-base font-extrabold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
                >
                  <Play className="w-5 h-5 fill-emerald-700 text-emerald-700" />
                  <span>Assistir / Jogar Partida Ao Vivo</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSimulateNextSlot(room.id)}
                  className="min-h-[52px] px-5 py-3.5 rounded-2xl bg-emerald-600/60 hover:bg-emerald-600 border border-white/20 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <FastForward className="w-4 h-4" />
                  <span>Simular Horário</span>
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white/10 rounded-2xl p-6 text-center space-y-4">
              <p className="text-sm text-emerald-100">
                Todas as 22 rodadas da {room.name} foram concluídas. Confira os classificados na Libertadores!
              </p>
              <button
                type="button"
                onClick={() => onNavigate('libertadores')}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm"
              >
                Abrir Fase 2 — Libertadores
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: OSM Big Icon Management Menu */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">Central do Técnico (OSM)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {osmCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="min-h-[96px] bg-white hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 shadow-sm text-left flex flex-col justify-between transition-all active:scale-[0.98]"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="mt-3">
                  <div className="text-base font-bold text-slate-900">{item.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Row 3: Cartola "Mitou / Destaques" + Event Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Mitou na {room.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('league')}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Ver Tabela Completa
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {topStars.map(({ player, club }, i) => (
              <div key={player.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm font-mono font-extrabold text-emerald-700 w-5">{i + 1}</span>
                  <CrestSvg crest={club.crest} tag={club.tag} size={34} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{player.name}</div>
                    <div className="text-xs text-slate-500">
                      {club.shortName} · {player.position} · OVR {player.overall}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="text-sm font-extrabold text-emerald-700 tabular-nums">
                    {player.goals}G · {player.assists}A
                  </div>
                  <div className="text-[11px] text-slate-500">R$ {player.marketValue}M</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-slate-900">Notícias e Alertas</h2>
          </div>
          <div className="space-y-3">
            {notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {n.title}
                  </span>
                  <span className="font-mono text-slate-400">{n.timestamp}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 4: Patrocínios & Chat da Sala */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Patrocínio do Clube</h2>
            </div>
            {userClub.sponsor && (
              <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                Ativo: {userClub.sponsor.name}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Escolha um patrocinador para receber receita fixa por rodada e bônus por vitória.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {AVAILABLE_SPONSORS.map((sp) => {
              const active = userClub.sponsor?.id === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSelectSponsor(sp)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                    active
                      ? 'bg-emerald-50 border-emerald-600 shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="text-sm font-extrabold text-slate-900">{sp.name}</div>
                  <p className="text-[11px] text-slate-600 mt-1">{sp.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Chat da {room.name}</h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">12 técnicos na sala</span>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {(room.chatMessages || []).slice(-12).map((msg) => (
              <div
                key={msg.id}
                className={`p-2.5 rounded-2xl text-xs ${
                  msg.isSystem
                    ? 'bg-amber-50 border border-amber-200 text-amber-900'
                    : msg.senderClubId === userClub.id
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-950'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold mb-0.5">
                  <span className="text-emerald-700">
                    [{msg.senderTag}] {msg.senderName}
                  </span>
                  <span className="font-mono text-slate-400">{msg.timestamp}</span>
                </div>
                <p>{msg.text}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              onSendChat(room.id, chatInput.trim());
              setChatInput('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Escreva uma mensagem para a sala..."
              className="flex-1 min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
