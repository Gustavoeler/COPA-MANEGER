import React, { useEffect, useMemo } from 'react';
import {
  Timer,
  FastForward,
  CheckCircle2,
  ArrowRight,
  SkipForward,
  Gavel,
  Wallet,
  Users,
} from 'lucide-react';
import { Club, PlayerRarity, Room } from '../types/game';
import {
  getClubRarityCounts,
  getPlayerRarity,
  RARITY_META,
} from '../engine/rarity';
import { CARD_AUCTION_SHOT_CLOCK } from '../engine/cardAuction';
import { getTeamModeRules } from '../engine/tactics';
import { CrestSvg } from './CrestSvg';
import { PlayerCard } from './PlayerCard';

interface DraftPacksViewProps {
  room: Room;
  userClub: Club;
  onPlaceBid: (roomId: number, clubId: string, incrementM: 1 | 5 | 10) => void;
  onTickAuctionTimer: (roomId: number) => void;
  onSkipAuctionCard: (roomId: number) => void;
  onFinishAuction: (roomId: number) => void;
  onGoToSquad: () => void;
  onGoToMarket: () => void;
  onGoToLeague: () => void;
}

export const DraftPacksView: React.FC<DraftPacksViewProps> = ({
  room,
  userClub,
  onPlaceBid,
  onTickAuctionTimer,
  onSkipAuctionCard,
  onFinishAuction,
  onGoToSquad,
  onGoToMarket,
  onGoToLeague,
}) => {
  const auction = room.auction;
  const modeRules = getTeamModeRules(userClub.teamMode ?? room.teamMode);
  const currentLot = auction.lots[auction.currentLotIndex] ?? null;

  useEffect(() => {
    if (auction.status !== 'ACTIVE') return;
    const id = window.setInterval(() => {
      onTickAuctionTimer(room.id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [auction.status, room.id, onTickAuctionTimer]);

  const userRarityCounts = useMemo(
    () => getClubRarityCounts(userClub.players),
    [userClub.players]
  );

  const posCounts = useMemo(
    () => ({
      GK: userClub.players.filter((p) => p.position === 'GK').length,
      DEF: userClub.players.filter((p) => p.position === 'DEF').length,
      MID: userClub.players.filter((p) => p.position === 'MID').length,
      ATT: userClub.players.filter((p) => p.position === 'ATT').length,
    }),
    [userClub.players]
  );

  if (auction.status === 'FINISHED' || !currentLot) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-screen-in">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Leilão de Cartinhas Concluído!
            </h1>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              Seu elenco para a {room.name} ({modeRules.shortLabel}) está pronto com{' '}
              <strong className="text-emerald-700">{userClub.players.length} jogadores</strong> (GOL {posCounts.GK}, DEF {posCounts.DEF}, MEI {posCounts.MID}, ATA {posCounts.ATT}) e R$ {userClub.budget.toFixed(1)}M em caixa.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 max-w-2xl mx-auto">
            {(['BRONZE', 'PRATA', 'OURO', 'OURO_ESPECIAL', 'LENDARIO'] as PlayerRarity[]).map((r) => {
              const meta = RARITY_META[r];
              return (
                <div
                  key={r}
                  className={`rounded-2xl border p-3 ${meta.badgeBg} ${meta.badgeText}`}
                >
                  <div className="text-[11px] font-bold">{meta.label}</div>
                  <div className="text-2xl font-mono font-extrabold tabular-nums">
                    {userRarityCounts[r]}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToSquad}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center gap-2 shadow-sm"
            >
              <span>Escalar Meu Time</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoToLeague}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold"
            >
              Ver Tabela & Jogos
            </button>
            <button
              type="button"
              onClick={onGoToMarket}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-extrabold"
            >
              Mercado de Lances
            </button>
          </div>
        </div>
      </div>
    );
  }

  const secs = Math.max(0, auction.lotRemainingSeconds);
  const timerPct = Math.round((secs / CARD_AUCTION_SHOT_CLOCK) * 100);
  const isUrgent = secs <= 1;
  const isUserWinning = currentLot.highestBidderClubId === userClub.id;
  const squadFull = userClub.players.length >= modeRules.maxSquadSize;
  const cardsPerPlayer = auction.cardsPerPlayer ?? room.auctionCardsPerPlayer ?? 11;
  const upcomingLots = auction.lots.slice(
    auction.currentLotIndex + 1,
    auction.currentLotIndex + 5
  );
  const currentRarity = RARITY_META[getPlayerRarity(currentLot.player)];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-screen-in">
      {/* Header summary */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-emerald-700">
            <span>{room.name}</span>
            <span>·</span>
            <span>{modeRules.shortLabel}</span>
            <span>·</span>
            <span>
              {room.clubs.length} clubes × {cardsPerPlayer} cartinhas = {auction.lots.length} jogadores
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <Gavel className="w-6 h-6 text-emerald-600 shrink-0" />
            <span>Leilão 1 a 1 de Cartinhas</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Cartinha{' '}
            <strong className="font-mono text-slate-900">
              {auction.currentLotIndex + 1} de {auction.lots.length}
            </strong>{' '}
            · Sem novo lance em <strong className="text-amber-700">3 segundos</strong>, fecha e troca de jogador!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-mono">
            <div className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
              <Wallet className="w-3 h-3" />
              <span>Seu Caixa</span>
            </div>
            <div className="text-sm font-extrabold text-emerald-900">
              R$ {userClub.budget.toFixed(1)}M
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-mono">
            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>Elenco ({modeRules.shortLabel})</span>
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              {userClub.players.length}/{modeRules.maxSquadSize}{' '}
              <span className="text-[11px] font-normal text-slate-500">
                ({posCounts.GK} GOL)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFinishAuction(room.id)}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
          >
            <FastForward className="w-4 h-4" />
            <span>Completar Leilão</span>
          </button>
        </div>
      </div>

      {/* Last card result flash banner */}
      {auction.lastSoldBanner && (
        <div
          className={`rounded-2xl px-4 py-3 border text-xs sm:text-sm font-extrabold flex flex-wrap items-center justify-between gap-2 ${
            auction.lastSoldBanner.sold
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <span>
            {auction.lastSoldBanner.sold
              ? `VENDIDO: ${auction.lastSoldBanner.playerName} fechado com ${auction.lastSoldBanner.winnerName} por R$ ${auction.lastSoldBanner.price}M!`
              : `SEM LANCE / PULADO: ${auction.lastSoldBanner.playerName} seguiu para o mercado livre.`}
          </span>
          <span className="font-mono text-xs opacity-75">
            Vendidos: {auction.completedLots} · Pulados: {auction.skippedCount ?? 0}
          </span>
        </div>
      )}

      {/* Main 2-column layout (1 column on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT/CENTER: 1-by-1 Card Spotlight + 3s Timer + +1M/+5M/+10M + Pular */}
        <section className="lg:col-span-7 bg-gradient-to-b from-slate-950 via-emerald-950 to-slate-950 text-white rounded-3xl p-5 sm:p-7 shadow-xl border border-emerald-500/30 space-y-5">
          {/* 3-second shot clock bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  {currentRarity.label} · {currentLot.player.position}
                </span>
              </div>

              <div
                data-testid="auction-shot-clock"
                className={`px-3.5 py-1.5 rounded-xl font-mono font-extrabold text-sm sm:text-base flex items-center gap-1.5 transition-colors ${
                  isUrgent
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                <Timer className="w-4 h-4" />
                <span>{secs}s</span>
              </div>
            </div>

            <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isUrgent ? 'bg-red-500' : 'bg-amber-400'
                }`}
                style={{ width: `${Math.max(8, timerPct)}%` }}
              />
            </div>
          </div>

          {/* Centered Brasileirão Card */}
          <div className="flex flex-col items-center justify-center py-2">
            <PlayerCard player={currentLot.player} size="lg" />
          </div>

          {/* Current Bid Status */}
          <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-emerald-200 uppercase tracking-wider">
                {currentLot.highestBidderClubId ? 'Lance Atual' : 'Lance Inicial'}
              </div>
              <div
                data-testid="current-auction-bid"
                className="text-2xl sm:text-3xl font-mono font-extrabold text-amber-300"
              >
                R$ {currentLot.currentBid}M
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                Liderando agora
              </div>
              <div
                className={`text-sm sm:text-base font-extrabold ${
                  isUserWinning ? 'text-emerald-300' : 'text-white'
                }`}
              >
                {currentLot.highestBidderName
                  ? isUserWinning
                    ? `${currentLot.highestBidderName} (Você!)`
                    : currentLot.highestBidderName
                  : 'Ninguém deu lance ainda'}
              </div>
            </div>
          </div>

          {/* Bid Increment Buttons (+1M, +5M, +10M) + Skip Button */}
          <div className="space-y-3">
            {squadFull && (
              <div className="p-3 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs font-bold text-center">
                Seu elenco atingiu o limite máximo de {modeRules.maxSquadSize} jogadores ({modeRules.shortLabel}). Você pode pular ou completar o leilão.
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {([1, 5, 10] as const).map((inc) => {
                const nextBid = Math.round((currentLot.currentBid + inc) * 10) / 10;
                const canAfford = !squadFull && userClub.budget >= nextBid;
                return (
                  <button
                    key={inc}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onPlaceBid(room.id, userClub.id, inc)}
                    className={`min-h-[56px] rounded-2xl px-3 py-2 font-extrabold transition-all flex flex-col items-center justify-center shadow-sm active:scale-95 ${
                      canAfford
                        ? inc === 10
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-base sm:text-lg font-mono leading-tight">+{inc}M</span>
                    <span className="text-[11px] font-mono opacity-85">
                      R$ {nextBid}M
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onSkipAuctionCard(room.id)}
              className="w-full min-h-[48px] rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <SkipForward className="w-4 h-4" />
              <span>Pular Jogador</span>
            </button>
          </div>
        </section>

        {/* RIGHT: Upcoming Queue + Your Acquired Squad + Auction Log */}
        <div className="lg:col-span-5 space-y-5">
          {/* Upcoming Cards */}
          <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">
              Próximas Cartinhas na Fila
            </h2>
            {upcomingLots.length === 0 ? (
              <p className="text-xs text-slate-500">Última cartinha do leilão!</p>
            ) : (
              <div className="space-y-2">
                {upcomingLots.map((lot, i) => {
                  const rm = RARITY_META[getPlayerRarity(lot.player)];
                  return (
                    <div
                      key={`${lot.player.id}-${i}`}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                          {lot.player.overall}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {lot.player.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {lot.player.position} · {rm.label}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-emerald-700 shrink-0">
                        Base R$ {lot.currentBid}M
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* My Club Progress */}
          <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CrestSvg crest={userClub.crest} tag={userClub.tag} size={28} />
                <h2 className="text-base font-extrabold text-slate-900">
                  Seu Elenco ({userClub.players.length}/{modeRules.maxSquadSize})
                </h2>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500">
                GOL {posCounts.GK} · DEF {posCounts.DEF} · MEI {posCounts.MID} · ATA {posCounts.ATT}
              </span>
            </div>

            {userClub.players.length === 0 ? (
              <p className="text-xs text-slate-500">
                Dê lances de +1M, +5M ou +10M na cartinha ao lado para contratar seus primeiros atletas!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {userClub.players.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{p.name}</div>
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        {p.position}
                      </div>
                    </div>
                    <span className="font-mono font-extrabold text-emerald-800 shrink-0">
                      {p.overall}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Live Auction Feed */}
          <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-2.5">
            <h2 className="text-sm font-extrabold text-slate-900">Lances Recentes</h2>
            <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs text-slate-600">
              {auction.log.slice(0, 12).map((line, idx) => (
                <div key={idx} className="py-1 border-b border-slate-100 last:border-0">
                  {line}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
