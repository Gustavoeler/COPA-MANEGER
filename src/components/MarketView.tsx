import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Gavel,
  Lock,
  Unlock,
  Clock,
  Check,
  X,
  History,
  Send,
  Inbox,
  FastForward,
} from 'lucide-react';
import { Club, Player, Position, Room } from '../types/game';
import {
  getClubAvailableBudget,
  getClubReservedBudget,
  isTransferMarketOpen,
} from '../engine/gameInit';
import { getTeamModeRules } from '../engine/tactics';

interface MarketViewProps {
  room: Room;
  userClub: Club;
  onBidSystemPlayer: (roomId: number, listingId: string, amount: number) => void;
  onSendClubOffer: (roomId: number, listingId: string, amount: number) => void;
  onRespondOffer: (roomId: number, offerId: string, accept: boolean) => void;
  onCancelOffer: (roomId: number, offerId: string) => void;
  onResolveMarketWindow: (roomId: number) => void;
  onTickMarketTimer: (roomId: number) => void;
  onListOwnPlayer: (roomId: number, playerId: string, askingPrice: number) => void;
  onCancelOwnListing: (roomId: number, listingId: string) => void;
  onToggleMarketOverride: (roomId: number) => void;
}

export const MarketView: React.FC<MarketViewProps> = ({
  room,
  userClub,
  onBidSystemPlayer,
  onSendClubOffer,
  onRespondOffer,
  onCancelOffer,
  onResolveMarketWindow,
  onTickMarketTimer,
  onListOwnPlayer,
  onCancelOwnListing,
  onToggleMarketOverride,
}) => {
  const [marketScope, setMarketScope] = useState<'ALL' | 'SYSTEM' | 'CLUBS' | 'OFFERS'>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [sortBy, setSortBy] = useState<'ovr' | 'price_asc' | 'price_desc'>('ovr');
  const [query, setQuery] = useState('');
  const [selectedSellId, setSelectedSellId] = useState<string>('');
  const [sellPrice, setSellPrice] = useState<string>('');
  const [customBids, setCustomBids] = useState<Record<string, string>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const marketOpen = isTransferMarketOpen(room);
  const reservedBudget = getClubReservedBudget(userClub.id, room);
  const availableBudget = getClubAvailableBudget(userClub, room);
  const modeRules = getTeamModeRules(userClub.teamMode ?? room.teamMode);
  const squadFull = userClub.players.length >= modeRules.maxSquadSize;

  useEffect(() => {
    if (!marketOpen) return;
    const id = window.setInterval(() => {
      onTickMarketTimer(room.id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [marketOpen, room.id, onTickMarketTimer]);

  const formattedRemaining = useMemo(() => {
    const secs = room.marketRemainingSeconds ?? 0;
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }, [room.marketRemainingSeconds]);

  const filteredListings = useMemo(() => {
    const base = room.transferMarket
      .filter((l) => {
        if (marketScope === 'SYSTEM') return !l.sellerClubId;
        if (marketScope === 'CLUBS') return Boolean(l.sellerClubId);
        return true;
      })
      .filter((l) => (posFilter === 'ALL' ? true : l.player.position === posFilter))
      .filter((l) =>
        query.trim()
          ? l.player.name.toLowerCase().includes(query.toLowerCase()) ||
            l.sellerClubName.toLowerCase().includes(query.toLowerCase())
          : true
      );

    return base.sort((a, b) => {
      if (sortBy === 'price_asc') return a.currentBid - b.currentBid;
      if (sortBy === 'price_desc') return b.currentBid - a.currentBid;
      return b.player.overall - a.player.overall;
    });
  }, [room.transferMarket, marketScope, posFilter, sortBy, query]);

  const incomingOffers = (room.marketOffers || []).filter((o) => o.toClubId === userClub.id);
  const pendingIncomingCount = incomingOffers.filter((o) => o.status === 'PENDING').length;
  const outgoingOffers = (room.marketOffers || []).filter((o) => o.fromClubId === userClub.id);

  const sellablePlayers: Player[] = userClub.players.filter(
    (p) => !room.transferMarket.some((l) => l.player.id === p.id) && userClub.players.length > modeRules.starterCount
  );

  const handleSellSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = userClub.players.find((p) => p.id === selectedSellId);
    if (!target) return;
    const price = Math.max(1, Number(sellPrice) || target.marketValue);
    onListOwnPlayer(room.id, target.id, Math.round(price * 10) / 10);
    setSelectedSellId('');
    setSellPrice('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-screen-in">
      {/* Header: Available Budget, Reserved Bids & Market Window Countdown */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-emerald-700">
            {room.name} · 100% por Lances · Horário 20h às 09h
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">Mercado de Lances</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {marketOpen && (
            <div className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700" />
              <div>
                <div className="text-[10px] font-bold text-amber-700 leading-none">Fecha às 09h</div>
                <div className="text-xs font-mono font-extrabold text-amber-900 tabular-nums">
                  {formattedRemaining}
                </div>
              </div>
            </div>
          )}

          <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-mono">
            <div className="font-extrabold text-emerald-800">
              Disponível: R$ {availableBudget.toFixed(1)}M · Elenco {userClub.players.length}/{modeRules.maxSquadSize}
            </div>
            {reservedBudget > 0 && (
              <div className="text-[10px] text-emerald-700">
                Reservado em lances: R$ {reservedBudget.toFixed(1)}M
              </div>
            )}
            {squadFull && (
              <div className="text-[10px] text-amber-700 font-bold">
                Elenco no limite ({modeRules.shortLabel})
              </div>
            )}
          </div>

          {marketOpen && (
            <button
              type="button"
              onClick={() => onResolveMarketWindow(room.id)}
              className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
            >
              <FastForward className="w-4 h-4" />
              <span>Encerrar Horário</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleMarketOverride(room.id)}
            className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5"
          >
            {marketOpen ? (
              <>
                <Unlock className="w-4 h-4 text-emerald-600" />
                <span>Alternar</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-600" />
                <span>Abrir Mercado (Teste)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!marketOpen ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-3">
          <Lock className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-xl font-extrabold text-slate-900">
            Mercado Fechado na Rodada {room.currentRound}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            O mercado funciona por lances entre 20h e 09h. Clique em "Abrir Mercado (Teste)" acima para enviar lances ou aceitar propostas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Market Listings or Offers Inbox */}
          <div className="lg:col-span-8 space-y-4">
            {/* Scope Switcher */}
            <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-3xl p-3 shadow-sm">
              {[
                { id: 'ALL' as const, label: 'Todos no Mercado' },
                { id: 'SYSTEM' as const, label: 'Sem Dono (Leilão até 09h)' },
                { id: 'CLUBS' as const, label: 'De Outros Clubes (Proposta)' },
                { id: 'OFFERS' as const, label: `Propostas (${pendingIncomingCount} novas)` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMarketScope(t.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-2xl text-xs font-extrabold transition-colors whitespace-nowrap ${
                    marketScope === t.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {marketScope === 'OFFERS' ? (
              <div className="space-y-4">
                {/* Propostas Recebidas */}
                <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Inbox className="w-5 h-5 text-emerald-600" />
                    <span>Propostas Recebidas ({pendingIncomingCount} pendentes)</span>
                  </h2>
                  {incomingOffers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Nenhuma proposta recebida ainda. Anuncie atletas ao lado para receber lances dos outros clubes.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {incomingOffers.map((offer) => (
                        <div
                          key={offer.id}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {offer.playerName} ({offer.playerPosition} · OVR {offer.playerOverall})
                            </div>
                            <div className="text-xs text-slate-600">
                              Lance de <strong className="text-slate-900">{offer.fromClubName}</strong> ·{' '}
                              <span className="font-mono font-extrabold text-emerald-700">
                                R$ {offer.amount.toFixed(1)}M
                              </span>
                            </div>
                          </div>

                          {offer.status === 'PENDING' ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onRespondOffer(room.id, offer.id, true)}
                                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1"
                              >
                                <Check className="w-4 h-4" />
                                <span>Aceitar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onRespondOffer(room.id, offer.id, false)}
                                className="min-h-[40px] px-4 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-800 text-xs font-extrabold flex items-center gap-1"
                              >
                                <X className="w-4 h-4" />
                                <span>Recusar</span>
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`px-3 py-1 rounded-xl text-xs font-bold ${
                                offer.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {offer.status === 'ACCEPTED' ? 'Aceita' : 'Recusada'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Minhas Propostas Enviadas */}
                <section className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Send className="w-5 h-5 text-emerald-600" />
                    <span>Minhas Propostas Enviadas ({outgoingOffers.length})</span>
                  </h2>
                  {outgoingOffers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Você ainda não enviou propostas para atletas de outros clubes.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {outgoingOffers.map((offer) => (
                        <div
                          key={offer.id}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {offer.playerName} → de {offer.toClubName}
                            </div>
                            <div className="text-xs font-mono font-bold text-emerald-700">
                              Valor do lance: R$ {offer.amount.toFixed(1)}M · {offer.createdAt}
                            </div>
                          </div>
                          {offer.status === 'PENDING' ? (
                            <button
                              type="button"
                              onClick={() => onCancelOffer(room.id, offer.id)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800"
                            >
                              Cancelar (Liberar R$)
                            </button>
                          ) : (
                            <span
                              className={`px-3 py-1 rounded-xl text-xs font-bold ${
                                offer.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {offer.status === 'ACCEPTED' ? 'Aceita! Atleta no elenco' : 'Recusada'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <>
                {/* Top Filter & Sort Bar */}
                <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl overflow-x-auto">
                    {(['ALL', 'GK', 'DEF', 'MID', 'ATT'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setPosFilter(pos)}
                        className={`min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                          posFilter === pos ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {pos === 'ALL' ? 'Todos' : pos}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'ovr' | 'price_asc' | 'price_desc')}
                      className="min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800"
                    >
                      <option value="ovr">Maior Overall</option>
                      <option value="price_asc">Menor Lance</option>
                      <option value="price_desc">Maior Lance</option>
                    </select>

                    <div className="relative flex-1 sm:w-52">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar atleta ou clube..."
                        className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Bid Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[640px] overflow-y-auto pr-1">
                  {filteredListings.slice(0, 60).map((listing) => {
                    const p = listing.player;
                    const isSystem = !listing.sellerClubId;
                    const isOwn = listing.sellerClubId === userClub.id;
                    const isUserWinning = isSystem && listing.highestBidderClubId === userClub.id;
                    const minSystemBid = listing.highestBidderClubId
                      ? Math.round((listing.currentBid + 1) * 10) / 10
                      : listing.currentBid;
                    const defaultOfferVal = isSystem ? minSystemBid : listing.askingPrice;
                    const inputVal = Number(customBids[listing.id] ?? defaultOfferVal);
                    const validBid =
                      !isNaN(inputVal) &&
                      inputVal >= (isSystem ? minSystemBid : 1) &&
                      availableBudget >= inputVal;
                    const historyOpen = expandedHistoryId === listing.id;

                    return (
                      <div
                        key={listing.id}
                        className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-lg flex items-center justify-center shrink-0">
                              {p.overall}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-slate-900 truncate">{p.name}</div>
                              <div className="text-xs font-semibold text-slate-500 truncate">
                                {p.position} · {p.age}a · {isSystem ? p.realClub : listing.sellerClubName}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                              isSystem
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-sky-50 text-sky-800 border border-sky-200'
                            }`}
                          >
                            {isSystem ? 'Leilão até 09h' : `Clube: ${listing.sellerClubName}`}
                          </span>
                        </div>

                        {isSystem ? (
                          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold">
                                {listing.highestBidderClubId ? 'Maior lance:' : 'Lance inicial:'}
                              </span>
                              <span className="font-mono font-extrabold text-emerald-700 text-sm">
                                R$ {listing.currentBid.toFixed(1)}M
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-500">Vencendo:</span>
                              <span className={`font-bold ${isUserWinning ? 'text-emerald-700' : 'text-slate-800'}`}>
                                {listing.highestBidderName
                                  ? `${listing.highestBidderName}${isUserWinning ? ' (Você)' : ''}`
                                  : 'Sem lances ainda'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="number"
                                step="0.5"
                                min={minSystemBid}
                                value={customBids[listing.id] ?? String(minSystemBid)}
                                onChange={(e) =>
                                  setCustomBids((prev) => ({ ...prev, [listing.id]: e.target.value }))
                                }
                                className="w-24 min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 py-1 text-xs font-mono font-bold text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={!validBid || isUserWinning}
                                onClick={() => onBidSystemPlayer(room.id, listing.id, inputVal)}
                                className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ${
                                  validBid && !isUserWinning
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                <Gavel className="w-3.5 h-3.5" />
                                <span>{isUserWinning ? 'Liderando' : 'Dar Lance'}</span>
                              </button>
                            </div>

                            {listing.bidHistory.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistoryId(historyOpen ? null : listing.id)}
                                className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 pt-0.5"
                              >
                                <History className="w-3 h-3" />
                                <span>
                                  {historyOpen
                                    ? 'Ocultar histórico'
                                    : `Histórico de lances (${listing.bidHistory.length})`}
                                </span>
                              </button>
                            )}

                            {historyOpen && listing.bidHistory.length > 0 && (
                              <div className="space-y-1 pt-1 border-t border-slate-200 text-[11px]">
                                {listing.bidHistory.slice(0, 5).map((h, i) => (
                                  <div key={i} className="flex justify-between text-slate-600">
                                    <span className="font-semibold">{h.clubName}</span>
                                    <span className="font-mono font-bold">R$ {h.amount.toFixed(1)}M</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : isOwn ? (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-xs font-mono font-bold text-emerald-700">
                              Pedida: R$ {listing.askingPrice.toFixed(1)}M
                            </span>
                            <button
                              type="button"
                              onClick={() => onCancelOwnListing(room.id, listing.id)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
                            >
                              Retirar Anúncio
                            </button>
                          </div>
                        ) : (
                          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold">Pedida do clube:</span>
                              <span className="font-mono font-extrabold text-slate-900">
                                R$ {listing.askingPrice.toFixed(1)}M
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                value={customBids[listing.id] ?? String(listing.askingPrice)}
                                onChange={(e) =>
                                  setCustomBids((prev) => ({ ...prev, [listing.id]: e.target.value }))
                                }
                                className="w-24 min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 py-1 text-xs font-mono font-bold text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={!validBid}
                                onClick={() => onSendClubOffer(room.id, listing.id, inputVal)}
                                className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ${
                                  validBid
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Enviar Proposta</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Right 4 Cols: List Own Player + Quick Proposals Summary */}
          <div className="lg:col-span-4 space-y-5">
            <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Gavel className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-extrabold text-slate-900">Anunciar para Lances</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Coloque um atleta do seu elenco no mercado. Outros clubes enviam propostas e você escolhe aceitar ou recusar.
              </p>

              <form onSubmit={handleSellSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Atleta</label>
                  <select
                    value={selectedSellId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedSellId(id);
                      const found = userClub.players.find((pl) => pl.id === id);
                      if (found) setSellPrice(String(found.marketValue));
                    }}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="">Escolha um jogador...</option>
                    {sellablePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.position}] {p.name} (OVR {p.overall}) — R$ {p.marketValue}M
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Valor pedido (R$ Milhões)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    placeholder="Ex: 18.5"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!selectedSellId}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-extrabold transition-colors"
                >
                  Anunciar para Propostas
                </button>
              </form>
            </section>

            {pendingIncomingCount > 0 && marketScope !== 'OFFERS' && (
              <button
                type="button"
                onClick={() => setMarketScope('OFFERS')}
                className="w-full p-4 rounded-3xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center justify-between text-sm font-extrabold"
              >
                <span className="flex items-center gap-2">
                  <Inbox className="w-5 h-5" />
                  <span>{pendingIncomingCount} proposta(s) recebida(s)!</span>
                </span>
                <span className="text-xs underline">Ver</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
