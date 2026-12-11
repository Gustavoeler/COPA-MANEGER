import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles, Volume2, VolumeX, FastForward, ArrowRight, Check } from 'lucide-react';
import { Club, DraftState, Player } from '../types/game';
import { canClubAddRarity, getPlayerRarity, RARITY_META } from '../engine/rarity';
import {
  playCardPickedSound,
  playFoilRipSound,
  playPackRiseChime,
  playSixCardsRevealSound,
} from '../engine/packAudio';
import { PlayerCard } from './PlayerCard';

type PackStagePhase = 'READY' | 'RISING' | 'TEAR_READY' | 'TEARING' | 'REVEAL_6';

interface PackOpenerStageProps {
  roomId: number;
  draft: DraftState;
  userClub: Club;
  onPreparePackOffer: (roomId: number, clubId: string) => void;
  onChoosePackCard: (roomId: number, clubId: string, chosenPlayerId: string) => void;
  onSimulateFormationBots: (roomId: number, skipUserToo: boolean) => void;
}

const PACK_IMAGE_SRC = '/assets/aistudio/1796911104678_d257e265.jpg';

const PackVisualFallback: React.FC<{ packNumber: number }> = ({ packNumber }) => (
  <div className="w-full h-full bg-gradient-to-br from-[#0F2537] via-[#0B192C] to-[#06101E] text-white flex flex-col items-center justify-between p-5 border-2 border-amber-400/70 rounded-2xl">
    <div className="text-[11px] font-mono tracking-widest uppercase text-amber-300">
      CopaManager
    </div>
    <div className="text-center space-y-2">
      <div className="text-2xl font-display font-extrabold text-amber-300">COPA</div>
      <div className="text-xl font-display font-extrabold tracking-wide text-slate-100">
        MANAGER
      </div>
      <div className="text-[11px] text-emerald-300 font-bold">PACOTE #{packNumber}</div>
    </div>
    <div className="w-full flex items-center justify-between text-xs font-mono text-amber-300">
      <span>6 CARTAS</span>
      <span>BRASILEIRÃO</span>
    </div>
  </div>
);

export const PackOpenerStage: React.FC<PackOpenerStageProps> = ({
  roomId,
  draft,
  userClub,
  onPreparePackOffer,
  onChoosePackCard,
  onSimulateFormationBots,
}) => {
  const userOpened = draft.packsOpenedByClub[userClub.id] ?? 0;
  const packsLeft = Math.max(0, draft.packsPerClub - userOpened);
  const pendingOffer =
    draft.pendingPackOffer && draft.pendingPackOffer.clubId === userClub.id
      ? draft.pendingPackOffer
      : null;

  // Only start directly in REVEAL_6 if resuming an existing unfinished offer from storage
  const [phase, setPhase] = useState<PackStagePhase>(() =>
    pendingOffer && pendingOffer.cards.length > 0 ? 'REVEAL_6' : 'READY'
  );
  const [packCycleKey, setPackCycleKey] = useState(1);
  const [tearProgress, setTearProgress] = useState(0);
  const [isDraggingTear, setIsDraggingTear] = useState(false);
  const [pickedCardId, setPickedCardId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const tearZoneRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const pendingOfferRef = useRef(pendingOffer);
  pendingOfferRef.current = pendingOffer;

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Reset cleanly back to READY after choosing a card clears pendingOffer
  useEffect(() => {
    if (!pendingOffer && phase === 'REVEAL_6') {
      setPhase('READY');
      setPickedCardId(null);
      setTearProgress(0);
    }
  }, [pendingOffer, phase]);

  const handleStartRise = () => {
    if (packsLeft <= 0 || phase !== 'READY') return;
    clearTimers();
    onPreparePackOffer(roomId, userClub.id);
    playPackRiseChime(soundEnabled);
    setPackCycleKey((k) => k + 1);
    setTearProgress(0);
    setPickedCardId(null);
    setPhase('RISING');

    const t = window.setTimeout(() => {
      setPhase('TEAR_READY');
    }, 620);
    timersRef.current.push(t);
  };

  const triggerRipAnimation = () => {
    if (phase !== 'TEAR_READY') return;
    clearTimers();
    setIsDraggingTear(false);
    setTearProgress(100);
    setPhase('TEARING');
    playFoilRipSound(soundEnabled);

    const t = window.setTimeout(() => {
      const cards = pendingOfferRef.current?.cards || [];
      const hasHighlight = cards.some((c) => {
        const r = getPlayerRarity(c);
        return r === 'LENDARIO' || r === 'OURO_ESPECIAL';
      });
      playSixCardsRevealSound(soundEnabled, hasHighlight);
      setPhase('REVEAL_6');
    }, 760);
    timersRef.current.push(t);
  };

  const handlePointerDownTear = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'TEAR_READY') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingTear(true);
    dragStartXRef.current = e.clientX;
    setTearProgress(14);
  };

  const handlePointerMoveTear = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingTear || phase !== 'TEAR_READY' || dragStartXRef.current === null) return;
    const width = tearZoneRef.current?.clientWidth || 220;
    const delta = Math.abs(e.clientX - dragStartXRef.current);
    const pct = Math.min(100, Math.max(12, Math.round((delta / (width * 0.55)) * 100)));
    setTearProgress(pct);
    if (pct >= 70) {
      triggerRipAnimation();
    }
  };

  const handlePointerUpTear = () => {
    if (!isDraggingTear || phase !== 'TEAR_READY') return;
    setIsDraggingTear(false);
    triggerRipAnimation();
  };

  const handleSelectOneOfSix = (card: Player) => {
    if (phase !== 'REVEAL_6' || pickedCardId) return;
    const rarity = getPlayerRarity(card);
    if (!canClubAddRarity(userClub.players, rarity)) return;
    setPickedCardId(card.id);
    playCardPickedSound(soundEnabled);

    const t = window.setTimeout(() => {
      onChoosePackCard(roomId, userClub.id, card.id);
      setPickedCardId(null);
      setTearProgress(0);
      setPhase('READY');
    }, 420);
    timersRef.current.push(t);
  };

  const lastPickBanner =
    draft.lastOpenedPack &&
    draft.lastOpenedPack.clubId === userClub.id &&
    draft.lastOpenedPack.cards.length > 0
      ? draft.lastOpenedPack.cards[0]
      : null;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#081A14] via-[#0B291E] to-[#06130E] border border-emerald-900/60 p-5 sm:p-8 text-white shadow-xl">
        {/* Radial stadium spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_22%,rgba(250,204,21,0.16),transparent_60%)]"
        />

        {/* Top Bar inside Arena */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/10">
          <div>
            <div className="text-xs font-bold text-amber-300">
              Pacote {Math.min(draft.packsPerClub, userOpened + (packsLeft > 0 ? 1 : 0))} de{' '}
              {draft.packsPerClub} · Todos abrem ao mesmo tempo
            </div>
            <h2 className="text-lg sm:text-xl font-display font-extrabold text-white">
              {phase === 'READY' &&
                (packsLeft > 0
                  ? `Pacote #${userOpened + 1} pronto — toque para subir a embalagem!`
                  : 'Todos os seus pacotes foram abertos!')}
              {phase === 'RISING' && 'Subindo pacote na mesa...'}
              {phase === 'TEAR_READY' && 'Arraste ou clique no lacre acima para rasgar o pacote!'}
              {phase === 'TEARING' && 'Rasgando embalagem...'}
              {phase === 'REVEAL_6' && 'Escolha 1 das 6 cartas para seu elenco!'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Desligar som do pacote' : 'Ligar som do pacote'}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>{soundEnabled ? 'Som ligado' : 'Mudo'}</span>
          </button>
        </div>

        {/* Center Stage */}
        <div className="relative z-10 py-6 min-h-[420px] flex flex-col items-center justify-center">
          {/* STAGE A: READY — Pack Waiting Deck (NOT ripped yet; click triggers rising animation!) */}
          {phase === 'READY' && (
            <div className="flex flex-col items-center gap-5 w-full">
              {packsLeft > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={handleStartRise}
                    className="group relative w-[184px] sm:w-[206px] aspect-[3/4.35] rounded-2xl overflow-hidden shadow-[0_24px_45px_rgba(0,0,0,0.65)] ring-2 ring-amber-400/60 hover:ring-amber-300 transition-transform duration-200 hover:-translate-y-2 active:scale-95 cursor-pointer"
                  >
                    {imgFailed ? (
                      <PackVisualFallback packNumber={userOpened + 1} />
                    ) : (
                      <img
                        src={PACK_IMAGE_SRC}
                        alt={`Abrir Pacote CopaManager #${userOpened + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover select-none"
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 text-center">
                      <span className="text-xs font-extrabold text-amber-300 tracking-wide">
                        PACOTE #{userOpened + 1} DE {draft.packsPerClub}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleStartRise}
                    className="min-h-[54px] px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 text-base font-extrabold flex items-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
                  >
                    <Sparkles className="w-5 h-5" />
                    <span>Abrir Pacote #{userOpened + 1}</span>
                  </button>

                  {lastPickBanner && (
                    <div className="text-xs font-bold text-emerald-200 bg-white/10 border border-white/15 px-4 py-2 rounded-xl">
                      Última carta escolhida: {lastPickBanner.name} ({lastPickBanner.position} · OVR{' '}
                      {lastPickBanner.overall})
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center space-y-4 max-w-md py-6">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto">
                    <Check className="w-8 h-8 text-emerald-300" />
                  </div>
                  <p className="text-sm text-emerald-100 leading-relaxed">
                    Você concluiu seus {draft.packsPerClub} pacotes! Clique abaixo para fechar o elenco mínimo de 18 jogadores e abrir o Mercado.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSimulateFormationBots(roomId, true)}
                    className="min-h-[52px] px-7 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 shadow-lg"
                  >
                    <span>Completar Elenco (18 Atletas) e Abrir Mercado</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE B: RISING -> TEAR_READY -> TEARING (Animated every single pack!) */}
          {(phase === 'RISING' || phase === 'TEAR_READY' || phase === 'TEARING') && (
            <div key={packCycleKey} className="flex flex-col items-center gap-6 w-full">
              <div
                className={`relative w-[228px] sm:w-[258px] aspect-[3/4.35] select-none ${
                  phase === 'RISING'
                    ? 'animate-pack-rise'
                    : phase === 'TEAR_READY'
                    ? 'animate-pack-float'
                    : ''
                }`}
              >
                {/* Light Flash Burst on Rip */}
                {phase === 'TEARING' && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute -inset-14 rounded-full bg-[radial-gradient(circle,rgba(250,204,21,0.95)_0%,rgba(16,185,129,0.6)_45%,transparent_72%)] animate-pack-flash pointer-events-none z-20"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute top-[14%] left-0 right-0 h-2 bg-gradient-to-r from-amber-200 via-white to-emerald-300 blur-[2px] z-30"
                    />
                  </>
                )}

                {/* Top Peel Strip (upper 17% of pack image) */}
                <div
                  className={`absolute top-0 left-0 right-0 h-[17%] overflow-hidden rounded-t-2xl z-10 ${
                    phase === 'TEARING' ? 'animate-pack-top-rip' : ''
                  }`}
                >
                  {imgFailed ? (
                    <div className="w-full h-[588%] bg-[#0F2537] border-b-2 border-dashed border-amber-300" />
                  ) : (
                    <img
                      src={PACK_IMAGE_SRC}
                      alt="Lacre superior do pacote CopaManager"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-[588%] max-w-none object-cover object-top pointer-events-none select-none drop-shadow-xl"
                    />
                  )}
                </div>

                {/* Interactive Tear Perforation Line */}
                {(phase === 'TEAR_READY' || phase === 'TEARING') && (
                  <div
                    ref={tearZoneRef}
                    onPointerDown={handlePointerDownTear}
                    onPointerMove={handlePointerMoveTear}
                    onPointerUp={handlePointerUpTear}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerRipAnimation();
                      }
                    }}
                    aria-label="Arraste ou clique aqui para rasgar o pacote"
                    className="absolute top-[13%] -left-5 -right-5 h-12 z-30 cursor-grab active:cursor-grabbing flex items-center px-2 touch-none"
                  >
                    <div className="w-full h-2 rounded-full bg-black/60 border border-amber-300/80 overflow-hidden relative shadow-[0_0_20px_rgba(250,204,21,0.75)]">
                      <div
                        className="h-full bg-gradient-to-r from-amber-300 via-white to-emerald-400 transition-all duration-75"
                        style={{ width: `${Math.max(18, tearProgress)}%` }}
                      />
                    </div>
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow-md flex items-center gap-1.5 pointer-events-none">
                      <Scissors className="w-3.5 h-3.5" />
                      <span>Arraste ou toque para rasgar</span>
                    </div>
                  </div>
                )}

                {/* Lower Pack Body (bottom 83% of pack image) */}
                <div
                  onClick={phase === 'TEAR_READY' ? triggerRipAnimation : undefined}
                  className={`absolute bottom-0 left-0 right-0 h-[83%] overflow-hidden rounded-b-2xl shadow-[0_24px_48px_rgba(0,0,0,0.65)] ${
                    phase === 'TEAR_READY' ? 'cursor-pointer' : ''
                  } ${phase === 'TEARING' ? 'animate-pack-body-split' : ''}`}
                >
                  {imgFailed ? (
                    <PackVisualFallback packNumber={userOpened + 1} />
                  ) : (
                    <img
                      src={PACK_IMAGE_SRC}
                      alt={`Pacote CopaManager 6 Cartas #${userOpened + 1}`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-[120.5%] max-w-none object-cover object-bottom pointer-events-none select-none"
                    />
                  )}
                </div>
              </div>

              {phase === 'TEAR_READY' && (
                <button
                  type="button"
                  onClick={triggerRipAnimation}
                  className="min-h-[52px] px-8 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold flex items-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
                >
                  <Scissors className="w-4 h-4" />
                  <span>Rasgar Pacote Agora</span>
                </button>
              )}
            </div>
          )}

          {/* STAGE C: REVEAL 6 CARDS & PICK 1 */}
          {phase === 'REVEAL_6' && pendingOffer && (
            <div className="w-full space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
                <span>
                  Pacote #{pendingOffer.packNumber} rasgado! Cartas equilibradas (sem só craques) —{' '}
                  <strong>escolha 1 das 6 cartas</strong>:
                </span>
                <span className="font-mono text-amber-300 font-bold">
                  6 cartas reveladas · Escolha 1
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-center">
                {pendingOffer.cards.map((card, idx) => {
                  const rarity = getPlayerRarity(card);
                  const capOk = canClubAddRarity(userClub.players, rarity);
                  const isPicked = pickedCardId === card.id;
                  const meta = RARITY_META[rarity];

                  return (
                    <div
                      key={card.id}
                      className={`w-full max-w-[260px] flex flex-col items-center p-3 rounded-3xl transition-all ${
                        isPicked
                          ? 'bg-emerald-500/25 ring-2 ring-amber-300 scale-[1.03]'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <PlayerCard
                        player={card}
                        size="md"
                        selected={isPicked}
                        animateReveal
                        revealDelayMs={idx * 95}
                        actionLabel={
                          isPicked ? 'Carta Escolhida!' : `Escolher (${meta.label})`
                        }
                        actionDisabled={!capOk || Boolean(pickedCardId)}
                        disabledReason={
                          !capOk
                            ? rarity === 'LENDARIO'
                              ? 'Limite: 1 Estrela no time'
                              : 'Limite: 2 Craques no time'
                            : undefined
                        }
                        onAction={() => handleSelectOneOfSix(card)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer fast-forward */}
        {packsLeft > 0 && phase === 'READY' && (
          <div className="relative z-10 pt-4 border-t border-white/10 flex justify-center">
            <button
              type="button"
              onClick={() => onSimulateFormationBots(roomId, true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-emerald-100 flex items-center gap-1.5"
            >
              <FastForward className="w-4 h-4 text-amber-300" />
              <span>Abrir pacotes restantes automaticamente</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
