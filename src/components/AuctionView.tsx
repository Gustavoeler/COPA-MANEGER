import React, { useEffect, useMemo } from 'react';
import { Gavel, FastForward, CheckCircle2, AlertCircle, Clock, Timer, Users } from 'lucide-react';
import { Club, Room } from '../types/game';
import { CrestSvg } from './CrestSvg';

interface AuctionViewProps {
  room: Room;
  userClub: Club;
  onPlaceBid: (roomId: number, lotIndex: number, amount: number) => void;
  onResolveCurrentLot: (roomId: number) => void;
  onCompleteAllAuction: (roomId: number) => void;
  onTickAuctionTimer: (roomId: number) => void;
  onGoToLeague: () => void;
}

export const AuctionView: React.FC<AuctionViewProps> = ({
  room,
  userClub,
  onPlaceBid,
  onResolveCurrentLot,
  onCompleteAllAuction,
  onTickAuctionTimer,
  onGoToLeague,
}) => {
  const auction = room.auction;
  const currentLot = auction.lots[auction.currentLotIndex];
  const lotTimer = auction.lotRemainingSeconds ?? 5;
  const unsoldCount = auction.unsoldLots?.length ?? 0;

  useEffect(() => {
    if (auction.status !== 'ACTIVE') return;
    const id = window.setInterval(() => {
      onTickAuctionTimer(room.id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [auction.status, room.id, onTickAuctionTimer]);

  const formattedTotalTimer = useMemo(() => {
    const mins = Math.floor(auction.remainingSeconds / 60);
    const secs = auction.remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [auction.remainingSeconds]);

  if (auction.status === 'FINISHED' || !currentLot) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-screen-in">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-2xl font-extrabold text-slate-900">Leilão Inicial Encerrado</h2>
          {auction.lastSoldBanner && (
            <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-extrabold text-emerald-800 max-w-md mx-auto">
              {auction.lastSoldBanner.sold
                ? `Último arremate: ${auction.lastSoldBanner.playerName} → ${auction.lastSoldBanner.winnerName} por R$ ${auction.lastSoldBanner.price}M!`
                : `${auction.lastSoldBanner.playerName} ficou sem lance.`}
            </div>
          )}
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Elencos fechados na {room.name}! Times abaixo do elenco mínimo receberam atletas sem dono ao final. Seu caixa atual:{' '}
            <span className="font-mono font-extrabold text-emerald-700">
              R$ {userClub.budget.toFixed(1)}M
            </span>{' '}
            ({userClub.players.length} atletas).
          </p>
          <button
            type="button"
            onClick={onGoToLeague}
            className="min-h-[48px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
          >
            Ir para o Campeonato
          </button>
        </div>
      </div>
    );
  }

  const p = currentLot.player;
  const remainingPlayers = Math.max(0, auction.lots.length - auction.currentLotIndex);
  const minNextBid = currentLot.highestBidderClubId
    ? currentLot.currentBid + currentLot.minIncrement
    : currentLot.currentBid;
  const isUserWinning = currentLot.highestBidderClubId === userClub.id;
  const canAffordMin = userClub.budget >= minNextBid;

  const timerPct = Math.max(0, Math.min(100, (lotTimer / 5) * 100));
  const timerUrgent = lotTimer <= 2;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5 animate-screen-in">
      {/* Header: 45-min Total Timer, Remaining Players & Budget */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            {room.name} · Leilão 1 por vez · Cronômetro de 5s reinicia a cada lance
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Jogador {auction.currentLotIndex + 1} de {auction.lots.length}
            </h1>
            <span className="px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              Restam {remainingPlayers} atletas {unsoldCount > 0 ? `(${unsoldCount} sobras)` : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700" />
            <div>
              <div className="text-[10px] font-bold text-amber-700 leading-none">Tempo Total</div>
              <div className="text-lg font-mono font-extrabold text-amber-900 tabular-nums leading-tight">
                {formattedTotalTimer}
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-mono font-extrabold text-emerald-800 tabular-nums">
            Caixa: R$ {userClub.budget.toFixed(1)}M
          </div>

          <button
            type="button"
            onClick={() => onCompleteAllAuction(room.id)}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5"
          >
            <FastForward className="w-4 h-4 text-emerald-600" />
            <span>Encerrar Leilão (Teste)</span>
          </button>
        </div>
      </div>

      {/* Prominent Sold / Unsold Banner */}
      {auction.lastSoldBanner && (
        <div
          className={`rounded-2xl p-4 border-2 shadow-sm flex items-center justify-between gap-3 ${
            auction.lastSoldBanner.sold
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : 'bg-slate-100 border-slate-300 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <Gavel className="w-5 h-5 shrink-0" />
            <span className="text-sm sm:text-base font-extrabold">
              {auction.lastSoldBanner.sold
                ? `VENDIDO para ${auction.lastSoldBanner.winnerName} por R$ ${auction.lastSoldBanner.price}M! (${auction.lastSoldBanner.playerName})`
                : `SEM LANCE: ${auction.lastSoldBanner.playerName} foi para a reserva de sobras.`}
            </span>
          </div>
          <span className="text-xs font-mono font-bold opacity-90 shrink-0">Próximo em andamento</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Big Player Card + 5-Second Shot Clock */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-3xl flex items-center justify-center shadow-sm shrink-0">
                {p.overall}
              </div>
              <div>
                <div className="text-xs font-bold text-emerald-700">
                  {p.position} · {p.nationality} · {p.age} anos · {p.realClub}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">{p.name}</h2>
              </div>
            </div>

            {/* 5-Second Shot Clock */}
            <div
              className={`px-5 py-3 rounded-2xl border-2 text-center min-w-[128px] transition-colors ${
                timerUrgent
                  ? 'bg-red-50 border-red-500 text-red-700'
                  : 'bg-emerald-50 border-emerald-500 text-emerald-800'
              }`}
            >
              <div className="text-[11px] font-extrabold flex items-center justify-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                <span>CRONÔMETRO</span>
              </div>
              <div className="text-3xl font-mono font-extrabold tabular-nums leading-none mt-1">
                {lotTimer}s
              </div>
              <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    timerUrgent ? 'bg-red-600' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {[
              { label: 'VEL', val: p.attributes.pace },
              { label: 'FIN', val: p.attributes.shooting },
              { label: 'PAS', val: p.attributes.passing },
              { label: 'DRI', val: p.attributes.dribbling },
              { label: 'DEF', val: p.attributes.defending },
              { label: 'FIS', val: p.attributes.physical },
            ].map((attr) => (
              <div key={attr.label} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
                <div className="text-xs font-mono font-bold text-slate-500">{attr.label}</div>
                <div className="text-xl font-mono font-extrabold text-slate-900 mt-0.5 tabular-nums">
                  {attr.val}
                </div>
              </div>
            ))}
          </div>

          {/* Bid Box */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-emerald-800">
                  {currentLot.highestBidderClubId ? 'Lance Atual' : 'Lance Inicial Mínimo'}
                </div>
                <div className="text-3xl font-mono font-extrabold text-emerald-700 tabular-nums">
                  R$ {currentLot.currentBid.toFixed(1)}M
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Quem está ganhando</div>
                <div className="text-base font-extrabold text-slate-900">
                  {currentLot.highestBidderName ? (
                    <span className={isUserWinning ? 'text-emerald-700' : 'text-slate-900'}>
                      {currentLot.highestBidderName} {isUserWinning ? '(Você!)' : ''}
                    </span>
                  ) : (
                    'Nenhum lance ainda'
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {[0, 3, 6].map((extra) => {
                const bidVal = minNextBid + extra;
                const affordable = userClub.budget >= bidVal && !isUserWinning;
                return (
                  <button
                    key={extra}
                    type="button"
                    disabled={!affordable}
                    onClick={() => onPlaceBid(room.id, auction.currentLotIndex, bidVal)}
                    className={`flex-1 min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-mono font-extrabold transition-all active:scale-[0.98] ${
                      affordable
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {extra === 0 ? `Lance R$ ${bidVal}M` : `+${extra}M (R$ ${bidVal}M)`}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onResolveCurrentLot(room.id)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                title="Finalizar lote imediatamente"
              >
                <Gavel className="w-4 h-4" />
                <span>Bater Martelo</span>
              </button>
            </div>
          </div>

          {!canAffordMin && !isUserWinning && (
            <div className="flex items-center gap-2.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Saldo insuficiente. O leilão respeita seu orçamento de R$ {userClub.budget.toFixed(1)}M!</span>
            </div>
          )}

          {/* Current Lot Bid History */}
          {currentLot.bidHistory && currentLot.bidHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-extrabold text-slate-600">Lances neste jogador</div>
              <div className="flex flex-wrap gap-2">
                {currentLot.bidHistory.slice(0, 6).map((b, i) => (
                  <span
                    key={i}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                      b.clubId === userClub.id
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {b.clubName}: R$ {b.amount}M
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Budgets & Log */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">Caixa & Elenco na Sala</h3>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {room.clubs.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CrestSvg crest={c.crest} tag={c.tag} size={26} />
                    <div className="min-w-0">
                      <div className={`truncate ${c.id === userClub.id ? 'font-extrabold text-emerald-700' : 'font-bold text-slate-800'}`}>
                        {c.shortName}
                      </div>
                      <div className="text-[10px] text-slate-400">{c.players.length} atletas</div>
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-700 tabular-nums">
                    R$ {c.budget.toFixed(1)}M
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">Últimos Lances e Arremates</h3>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs text-slate-600">
              {auction.log.slice(0, 12).map((entry, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  {entry}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
