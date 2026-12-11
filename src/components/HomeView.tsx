import React, { useState } from 'react';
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
  HeartHandshake,
  MessageSquare,
  Send,
  Smile,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Club, GameNotification, Match, Room, SponsorDeal } from '../types/game';
import { AVAILABLE_SPONSORS } from '../engine/gameInit';
import { getRoomTotalRounds, sortLeagueStandings } from '../engine/schedule';
import { computeClubStrength, getTeamModeRules, isPlayerAvailable } from '../engine/tactics';
import { CrestSvg } from './CrestSvg';

interface HomeViewProps {
  room: Room;
  userClub: Club;
  notifications: GameNotification[];
  onNavigate: (
    tab: 'league' | 'matches' | 'tactics' | 'auction' | 'market' | 'libertadores' | 'builder'
  ) => void;
  onLaunchLiveMatch: (match: Match) => void;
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
  onEditClub,
  onSelectSponsor,
  onSendChat,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [mobileSecondaryTab, setMobileSecondaryTab] = useState<
    'highlights' | 'news' | 'sponsor' | 'chat'
  >('highlights');
  const [showAllOsmMobile, setShowAllOsmMobile] = useState(false);

  const morale = userClub.morale ?? 80;
  const standings = sortLeagueStandings(room.clubs, room.matches);
  const rank = standings.findIndex((c) => c.id === userClub.id) + 1;
  const strength = computeClubStrength(userClub);
  const unavailableStarters = userClub.starters
    .map((id) => userClub.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .filter((p) => !isPlayerAvailable(p));

  const nextMatch = room.matches.find(
    (m) => !m.played && (m.homeClubId === userClub.id || m.awayClubId === userClub.id)
  );
  const nextHome = nextMatch ? room.clubs.find((c) => c.id === nextMatch.homeClubId) : undefined;
  const nextAway = nextMatch ? room.clubs.find((c) => c.id === nextMatch.awayClubId) : undefined;

  const recentMatches = room.matches
    .filter((m) => m.played && (m.homeClubId === userClub.id || m.awayClubId === userClub.id))
    .slice(-4)
    .reverse();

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

  const totalRounds = getRoomTotalRounds(room);
  const modeRules = getTeamModeRules(userClub.teamMode ?? room.teamMode);
  const auctionOpen = room.auction?.status !== 'FINISHED';

  const osmCards = [
    { id: 'tactics' as const, label: 'Escalação', desc: modeRules.shortLabel, icon: Users },
    { id: 'matches' as const, label: 'Jogos', desc: `Rodada ${room.currentRound}/${totalRounds}`, icon: Calendar },
    { id: 'libertadores' as const, label: 'Libertadores', desc: 'Top 4 de 6 salas', icon: Trophy },
    { id: 'market' as const, label: 'Mercado', desc: 'Comprar e vender', icon: ArrowLeftRight },
    { id: 'tactics' as const, label: 'Tática', desc: `${userClub.formation} · ${userClub.style}`, icon: Sliders },
    { id: 'tactics' as const, label: 'Treinamento', desc: 'Evoluir overall', icon: Dumbbell },
    { id: 'tactics' as const, label: 'Olheiros', desc: `${userClub.activeScouts.length} missões`, icon: Compass },
    { id: 'auction' as const, label: 'Leilão de Cards', desc: auctionOpen ? 'Aberto agora!' : 'Encerrado', icon: Gavel },
  ];

  const visibleMobileOsm = showAllOsmMobile ? osmCards : osmCards.slice(0, 4);

  const renderHighlightsBlock = () => (
    <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-extrabold text-slate-900">Destaques · {room.name}</h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('league')}
          className="text-xs font-bold text-emerald-700 hover:underline"
        >
          Ver Tabela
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
                <div className="text-xs text-slate-500 truncate">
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
  );

  const renderNewsBlock = () => (
    <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <Bell className="w-5 h-5 text-emerald-600" />
        <h2 className="text-lg font-extrabold text-slate-900">Notícias e Alertas</h2>
      </div>
      <div className="space-y-3">
        {notifications.slice(0, 4).map((n) => (
          <div
            key={n.id}
            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-bold text-emerald-800 flex items-center gap-1.5 min-w-0 truncate">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{n.title}</span>
              </span>
              <span className="font-mono text-slate-400 shrink-0">{n.timestamp}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
          </div>
        ))}
      </div>
    </section>
  );

  const renderSponsorBlock = () => (
    <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
        Receba receita fixa por rodada e bônus por vitória.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {AVAILABLE_SPONSORS.map((sp) => {
          const active = userClub.sponsor?.id === sp.id;
          return (
            <button
              key={sp.id}
              type="button"
              onClick={() => onSelectSponsor(sp)}
              className={`min-h-[76px] p-3.5 rounded-2xl border-2 text-left transition-all ${
                active
                  ? 'bg-emerald-50 border-emerald-600 shadow-xs'
                  : 'bg-slate-50 border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div className="text-sm font-extrabold text-slate-900">{sp.name}</div>
              <p className="text-xs text-slate-600 mt-1">{sp.description}</p>
            </button>
          );
        })}
      </div>
    </section>
  );

  const renderChatBlock = () => (
    <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-extrabold text-slate-900">Chat da {room.name}</h2>
        </div>
        <span className="text-xs font-semibold text-slate-400">12 técnicos</span>
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {(room.chatMessages || []).slice(-10).map((msg) => (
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
            <div className="flex items-center justify-between text-[11px] font-bold mb-0.5">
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
          placeholder="Mensagem para a sala..."
          className="flex-1 min-w-0 min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
        />
        <button
          type="submit"
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Enviar</span>
        </button>
      </form>
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6 animate-screen-in">
      {/* Row 1: Next Match (Featured First on Mobile!) + Club Hero Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Club Overview Card */}
        <section className="order-2 lg:order-1 lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <CrestSvg crest={userClub.crest} tag={userClub.tag} size={72} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-700">{room.name} · Seu Clube</p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
                  {userClub.name}
                </h1>
                <p className="text-xs sm:text-sm font-mono font-bold text-slate-500 mt-0.5">
                  {userClub.shortName} · {userClub.tag}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onEditClub}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0 transition-colors"
            >
              Editar
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-100">
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center">
              <div className="text-xs font-semibold text-emerald-800">Posição</div>
              <div className="text-xl font-mono font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {rank}º
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
              <div className="text-xs font-semibold text-slate-600">Força OVR</div>
              <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums mt-0.5">
                {strength.overall}
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center">
              <div className="text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1">
                <Smile className="w-3.5 h-3.5" />
                Moral
              </div>
              <div className="text-xl font-mono font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {morale}%
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center">
              <div className="text-xs font-semibold text-emerald-800">Caixa</div>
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
                Nenhuma partida disputada ainda. Entre em campo no jogo em destaque!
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

        {/* Next Match Hero Card (First on Mobile!) */}
        <section className="order-1 lg:order-2 lg:col-span-7 bg-white border border-emerald-200 rounded-3xl p-5 sm:p-7 shadow-sm flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-emerald-700">
                {nextMatch
                  ? `Próximo Jogo · Rodada ${nextMatch.round}/${totalRounds} · ${nextMatch.slotTime}`
                  : 'Fase 1 Concluída'}
              </span>
              <h2 className="text-2xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                {nextMatch ? 'Dia de Jogo no Estádio' : 'Rumo à Copa Libertadores'}
              </h2>
            </div>

            {auctionOpen && (
              <button
                type="button"
                onClick={() => onNavigate('auction')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors"
              >
                Leilão de Cartinhas · Montar Elenco
              </button>
            )}
          </div>

          {nextMatch && nextHome && nextAway ? (
            <>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 bg-gradient-to-br from-emerald-700 via-emerald-800 to-emerald-950 text-white rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col items-center text-center gap-2 min-w-0">
                  <CrestSvg crest={nextHome.crest} tag={nextHome.tag} size={64} />
                  <div className="text-sm sm:text-base font-extrabold truncate max-w-full">
                    {nextHome.shortName}
                  </div>
                  <div className="text-xs font-mono text-emerald-200">Casa</div>
                </div>

                <div className="text-center space-y-1 px-1">
                  <div className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
                    VS
                  </div>
                  <div className="text-xs font-mono text-emerald-200">{nextMatch.slotTime}</div>
                </div>

                <div className="flex flex-col items-center text-center gap-2 min-w-0">
                  <CrestSvg crest={nextAway.crest} tag={nextAway.tag} size={64} />
                  <div className="text-sm sm:text-base font-extrabold truncate max-w-full">
                    {nextAway.shortName}
                  </div>
                  <div className="text-xs font-mono text-emerald-200">Visitante</div>
                </div>
              </div>

              {unavailableStarters.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>
                      {unavailableStarters.length} titular(es) indisponível(is). Ajuste em Meu Time.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('tactics')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-extrabold shrink-0"
                  >
                    Escalar
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onLaunchLiveMatch(nextMatch)}
                className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-[0.98]"
              >
                <Play className="w-5 h-5 fill-white text-white" />
                <span>Assistir / Jogar Partida Ao Vivo</span>
              </button>
            </>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-4">
              <p className="text-sm text-emerald-950 font-medium">
                Todas as {totalRounds} rodadas da {room.name} foram concluídas. Acompanhe a Copa Libertadores!
              </p>
              <button
                type="button"
                onClick={() => onNavigate('libertadores')}
                className="w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm"
              >
                Abrir Fase 2 — Libertadores
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Quick Management Menu (Compact + "Ver mais" on Mobile, Full 4x2 Grid on PC) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Acesso Rápido</h2>
          <button
            type="button"
            onClick={() => setShowAllOsmMobile(!showAllOsmMobile)}
            className="sm:hidden min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-emerald-700 flex items-center gap-1"
          >
            <span>{showAllOsmMobile ? 'Ver menos' : 'Ver mais'}</span>
            {showAllOsmMobile ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Mobile Grid (4 primary items by default, expandable via "Ver mais") */}
        <div className="grid grid-cols-2 gap-3 sm:hidden">
          {visibleMobileOsm.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="min-h-[92px] bg-white hover:bg-emerald-50/70 border border-slate-200 rounded-2xl p-4 shadow-sm text-left flex flex-col justify-between transition-all active:scale-[0.98]"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="mt-2.5">
                  <div className="text-sm font-extrabold text-slate-900">{item.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop & Tablet Full 4-Col Grid */}
        <div className="hidden sm:grid sm:grid-cols-4 gap-3.5">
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

      {/* Mobile Secondary Section Tabs (Reduces screen clutter on phones!) */}
      <div className="lg:hidden space-y-3">
        <div className="grid grid-cols-4 gap-1 p-1 bg-white border border-slate-200 rounded-2xl shadow-xs">
          {[
            { id: 'highlights' as const, label: 'Mitou' },
            { id: 'news' as const, label: 'Notícias' },
            { id: 'sponsor' as const, label: 'Patrocínio' },
            { id: 'chat' as const, label: 'Chat' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileSecondaryTab(t.id)}
              className={`min-h-[42px] px-2 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                mobileSecondaryTab === t.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {mobileSecondaryTab === 'highlights' && renderHighlightsBlock()}
        {mobileSecondaryTab === 'news' && renderNewsBlock()}
        {mobileSecondaryTab === 'sponsor' && renderSponsorBlock()}
        {mobileSecondaryTab === 'chat' && renderChatBlock()}
      </div>

      {/* Desktop LG+ Full Rows (Preserved PC Experience) */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">{renderHighlightsBlock()}</div>
        <div className="lg:col-span-5">{renderNewsBlock()}</div>
      </div>

      <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">{renderSponsorBlock()}</div>
        <div className="lg:col-span-6">{renderChatBlock()}</div>
      </div>
    </div>
  );
};
