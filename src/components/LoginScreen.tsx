import React, { useState } from 'react';
import {
  ArrowRight,
  Play,
  AlertCircle,
  MessageCircle,
  Bot,
  Trophy,
  UserPlus,
  LogIn,
  KeyRound,
  CheckCircle2,
  Copy,
  Check,
  ShieldAlert,
  Users,
  Plus,
  CalendarClock,
  Banknote,
  Sparkles,
} from 'lucide-react';
import {
  AuthUserProfile,
  PublicRoomSummary,
  createFriendRoom,
  joinPublicRoom,
  loginPlayerAccount,
  registerPlayerAccount,
  requestPasswordRecovery,
  resetPasswordWithCode,
} from '../services/api';
import { TeamMode } from '../types/game';
import { CrestSvg } from './CrestSvg';
import { Footer } from './Footer';
import { LegalDocKind } from './LegalModals';

export interface QuickRoomModeOpts {
  teamMode: TeamMode;
  numClubs: number;
  auctionCardsPerPlayer: number;
}

interface LoginScreenProps {
  testMode: boolean;
  whatsappLink: string;
  prizeAmountReais: number;
  publicRooms: PublicRoomSummary[];
  currentUser: AuthUserProfile | null;
  errorMsg?: string;
  onAuthenticated: (user: AuthUserProfile) => void;
  onStartTrainingMode: (opts: QuickRoomModeOpts) => void;
  onStartTestMode: (opts: QuickRoomModeOpts) => void;
  onEnterOfficialRoomCode: (code: string) => void;
  onJoinPublicRoom: (room: PublicRoomSummary) => void;
  onRoomCreated: (room: PublicRoomSummary) => void;
  onLogout: () => void;
  onOpenLegal: (doc: Exclude<LegalDocKind, null>) => void;
}

type AuthTab = 'register' | 'login' | 'recover';

const MONEY_PARTICLES = [
  { posClass: 'left-[4%] [animation-duration:4.4s] [animation-delay:-0.5s]', kind: 'bill' as const },
  { posClass: 'left-[13%] [animation-duration:5.2s] [animation-delay:-2.1s]', kind: 'coin' as const },
  { posClass: 'left-[22%] [animation-duration:4.7s] [animation-delay:-1.4s]', kind: 'bill' as const },
  { posClass: 'left-[33%] [animation-duration:5.6s] [animation-delay:-3.2s]', kind: 'coin' as const },
  { posClass: 'left-[44%] [animation-duration:4.3s] [animation-delay:-0.9s]', kind: 'bill' as const },
  { posClass: 'left-[55%] [animation-duration:5.1s] [animation-delay:-2.7s]', kind: 'coin' as const },
  { posClass: 'left-[66%] [animation-duration:4.6s] [animation-delay:-1.8s]', kind: 'bill' as const },
  { posClass: 'left-[76%] [animation-duration:5.4s] [animation-delay:-0.3s]', kind: 'coin' as const },
  { posClass: 'left-[85%] [animation-duration:4.9s] [animation-delay:-2.5s]', kind: 'bill' as const },
  { posClass: 'left-[92%] [animation-duration:5.7s] [animation-delay:-1.1s]', kind: 'coin' as const },
];

function formatBrasiliaShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  testMode,
  whatsappLink,
  prizeAmountReais,
  publicRooms,
  currentUser,
  errorMsg,
  onAuthenticated,
  onStartTrainingMode,
  onStartTestMode,
  onEnterOfficialRoomCode,
  onJoinPublicRoom,
  onRoomCreated,
  onLogout,
  onOpenLegal,
}) => {
  const [authTab, setAuthTab] = useState<AuthTab>('register');

  // Register fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Recover fields
  const [recEmail, setRecEmail] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recCode, setRecCode] = useState('');
  const [recNewPass, setRecNewPass] = useState('');
  const [recStep, setRecStep] = useState<'request' | 'reset'>('request');
  const [recInfo, setRecInfo] = useState('');

  // Quick Setup (Test & Training Mode)
  const [quickTeamMode, setQuickTeamMode] = useState<TeamMode>('11v11');
  const [quickNumClubs, setQuickNumClubs] = useState<number>(12);
  const [quickCardsPerPlayer, setQuickCardsPerPlayer] = useState<number>(11);

  // Room creation & join controls
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [showCreateFriendForm, setShowCreateFriendForm] = useState(false);
  const [friendRoomName, setFriendRoomName] = useState('');
  const [friendCreatorName, setFriendCreatorName] = useState('');
  const [friendTeamMode, setFriendTeamMode] = useState<TeamMode>('11v11');
  const [friendMaxClubs, setFriendMaxClubs] = useState(12);
  const [friendCardsPerPlayer, setFriendCardsPerPlayer] = useState(11);
  const [friendPickSecs, setFriendPickSecs] = useState(25);
  const [createdFriendRoom, setCreatedFriendRoom] = useState<PublicRoomSummary | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedRoomCodeId, setCopiedRoomCodeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  const activeError = localError || errorMsg || '';
  const ageNum = Number(age);
  const isMinorWarning = age !== '' && !Number.isNaN(ageNum) && ageNum > 0 && ageNum < 18;
  const formattedPrize = Math.max(0, Math.round(prizeAmountReais)).toLocaleString('pt-BR');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!consentAccepted) {
      setLocalError(
        'Marque a caixa de consentimento concordando com a Política de Privacidade e os Termos de Uso.'
      );
      return;
    }
    setLoading(true);
    try {
      const res = await registerPlayerAccount({
        name: name.trim(),
        phone: phone.trim(),
        age: Number(age),
        email: regEmail.trim(),
        password: regPassword,
        consentAccepted: true,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setLoading(true);
    try {
      const res = await loginPlayerAccount({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'E-mail ou senha inválidos.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setRecInfo('');
    setLoading(true);
    try {
      const res = await requestPasswordRecovery({
        email: recEmail.trim(),
        phone: recPhone.trim(),
      });
      setRecInfo(
        res.verificationCodePreview
          ? `${res.message} Código de verificação (ambiente de testes): ${res.verificationCodePreview}`
          : res.message
      );
      setRecStep('reset');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Não foi possível iniciar a recuperação.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setLoading(true);
    try {
      const res = await resetPasswordWithCode({
        email: recEmail.trim(),
        verificationCode: recCode.trim(),
        newPassword: recNewPass,
      });
      setRecInfo(res.message);
      setRecStep('request');
      setAuthTab('login');
      setLoginEmail(recEmail.trim());
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erro ao redefinir a senha.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateFriendsRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomError('');
    setRoomBusy(true);
    try {
      const res = await createFriendRoom({
        name: friendRoomName.trim(),
        creatorName: friendCreatorName.trim() || currentUser?.name || undefined,
        maxClubs: friendMaxClubs,
        teamMode: friendTeamMode,
        auctionCardsPerPlayer: friendCardsPerPlayer,
        draftPickSeconds: friendPickSecs,
      });
      setCreatedFriendRoom(res.room);
      setFriendRoomName('');
      setShowCreateFriendForm(false);
      onRoomCreated(res.room);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Não foi possível criar a sala.');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleJoinRoomAction = async (room?: PublicRoomSummary, codeOverride?: string) => {
    setRoomError('');
    setRoomBusy(true);
    try {
      if (room) {
        const res = await joinPublicRoom({ roomId: room.id });
        onJoinPublicRoom(res.room);
        return;
      }
      const cleaned = (codeOverride ?? roomCodeInput).trim().toUpperCase();
      if (!cleaned) {
        setRoomError('Digite o código da sala ou da sua equipe.');
        return;
      }
      try {
        const res = await joinPublicRoom({ code: cleaned });
        onJoinPublicRoom(res.room);
      } catch {
        onEnterOfficialRoomCode(cleaned);
      }
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Erro ao entrar na sala.');
    } finally {
      setRoomBusy(false);
    }
  };

  const copyText = (text: string, id?: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    if (id) {
      setCopiedRoomCodeId(id);
      window.setTimeout(() => setCopiedRoomCodeId(null), 1800);
    } else {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col justify-between">
      {/* Top Minimal Brand + 3-Step Flow */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CrestSvg
              crest={{
                shape: 'modern',
                pattern: 'sash',
                symbol: 'trophy',
                primaryColor: '#16A34A',
                secondaryColor: '#052E16',
                accentColor: '#FACC15',
                borderStyle: 'double',
              }}
              size={38}
            />
            <div>
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-emerald-700 font-display leading-none block">
                CopaManager
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Brasileirão · Leilão 1 a 1 · Libertadores
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
            <div className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-mono text-xs">
                1
              </span>
              <span>Conta / Sala</span>
            </div>
            <span className="w-4 h-0.5 bg-slate-200" />
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-slate-600 flex items-center justify-center font-mono text-xs">
                2
              </span>
              <span>Montar Time</span>
            </div>
            <span className="w-4 h-0.5 bg-slate-200" />
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-slate-600 flex items-center justify-center font-mono text-xs">
                3
              </span>
              <span>Jogar</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-screen-in">
        {/* Test Mode Fast Launch Strip */}
        {testMode && (
          <div className="bg-white border border-emerald-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm sm:text-base font-extrabold text-slate-900">
                  Modo de Teste Rápido Ativo
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Escolha o formato (Campo 11v11 ou Quadra 5v5), total de clubes e cartinhas por jogador no leilão 1 a 1.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartTestMode({
                    teamMode: quickTeamMode,
                    numClubs: quickNumClubs,
                    auctionCardsPerPlayer: quickCardsPerPlayer,
                  })
                }
                className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm shrink-0 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>COMEÇAR</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Modo de Jogo
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuickTeamMode('11v11')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition-colors ${
                      quickTeamMode === '11v11'
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    Campo 11 (5 res.)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickTeamMode('5v5')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition-colors ${
                      quickTeamMode === '5v5'
                        ? 'bg-blue-600 border-blue-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    Quadra 5 (2 res.)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Jogadores / Clubes na Sala
                </label>
                <select
                  aria-label="Clubes no Modo Teste"
                  value={quickNumClubs}
                  onChange={(e) => setQuickNumClubs(Number(e.target.value))}
                  className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} jogadores / clubes
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Cartinhas por Jogador ({quickNumClubs} × {quickCardsPerPlayer} ={' '}
                  <span className="text-emerald-700 font-mono">
                    {quickNumClubs * quickCardsPerPlayer}
                  </span>
                  )
                </label>
                <input
                  type="number"
                  aria-label="Cartinhas por jogador no Modo Teste"
                  min={3}
                  max={25}
                  value={quickCardsPerPlayer}
                  onChange={(e) =>
                    setQuickCardsPerPlayer(Math.max(3, Math.min(25, Number(e.target.value) || 3)))
                  }
                  className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900"
                />
              </div>
            </div>
          </div>
        )}

        {/* Featured Prize & WhatsApp Hero Banner (Full Width Highlight Above Grid) */}
        <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white p-5 sm:p-8 shadow-lg border border-emerald-700/40">
          {/* Falling Money Notes & Gold Coins Animation Layer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 opacity-60 overflow-hidden select-none"
          >
            {MONEY_PARTICLES.map((p, idx) => (
              <div
                key={idx}
                className={`money-fall-item absolute -top-10 ${p.posClass}`}
              >
                {p.kind === 'bill' ? (
                  <div className="w-11 h-6 rounded-md bg-gradient-to-br from-emerald-400 to-emerald-600 border border-amber-300/70 shadow-md flex items-center justify-center text-[10px] font-mono font-extrabold text-emerald-950">
                    R$
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 border border-amber-100 shadow-md flex items-center justify-center text-[9px] font-mono font-extrabold text-amber-950">
                    $
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2.5 text-amber-300 text-xs font-extrabold tracking-wide">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>CAMPEONATO OFICIAL · HORÁRIO DE BRASÍLIA · 18+</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-display font-extrabold leading-tight text-white">
                Monte seu clube, vença a liga e{' '}
                <span className="text-amber-300">concorra a dinheiro de verdade.</span>
              </h1>

              {/* Highlighted Money Callout Box */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 p-4 sm:p-5 shadow-md border-2 border-amber-200 max-w-xl">
                <div
                  aria-hidden="true"
                  className="prize-sweep-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-white/45 blur-sm"
                />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-900 text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
                      <Banknote className="w-7 h-7" />
                    </div>
                    <div>
                      <div className="text-[11px] font-extrabold tracking-wider text-emerald-950 uppercase">
                        Premiação Atual do Campeonato
                      </div>
                      <div className="text-2xl sm:text-4xl font-display font-extrabold text-emerald-950 tabular-nums leading-none mt-0.5">
                        CONCORRA A R$ {formattedPrize} REAIS
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-extrabold text-emerald-950 bg-white/75 px-3 py-1.5 rounded-xl">
                    Pix / Comunidade Oficial
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed max-w-xl">
                1. Crie sua conta abaixo para gerar seu código da equipe · 2. Entre no grupo oficial do WhatsApp e envie seu código · 3. Acompanhe as salas oficiais liberadas pelo administrador.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3 bg-black/25 backdrop-blur-xs border border-white/15 rounded-2xl p-4 sm:p-5">
              <div className="text-sm font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Comunidade Oficial no WhatsApp</span>
              </div>
              <p className="text-xs text-emerald-100 leading-relaxed">
                Entre no grupo para receber a liberação das salas valendo{' '}
                <strong className="text-amber-300">R$ {formattedPrize} REAIS</strong>, horários do Draft e suporte direto.
              </p>

              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[54px] px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-green-400 hover:from-emerald-300 hover:to-green-300 text-slate-950 text-sm sm:text-base font-extrabold flex items-center justify-center gap-2.5 shadow-lg transition-transform active:scale-[0.98] text-center"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  <span>Concorrer a R$ {formattedPrize} REAIS no WhatsApp</span>
                </a>
              ) : (
                <div className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-white/10 border border-amber-300/40 text-xs font-bold text-amber-100 text-center flex flex-col items-center justify-center gap-1">
                  <span>CONCORRA A R$ {formattedPrize} REAIS NO WHATSAPP</span>
                  <span className="text-[11px] font-medium text-emerald-200">
                    Link do grupo será exibido aqui assim que configurado pelo administrador.
                  </span>
                </div>
              )}

              <div className="text-[11px] text-emerald-200/90 text-center">
                Proibido para menores de 18 anos em disputas com prêmios em dinheiro.
              </div>
            </div>
          </div>
        </section>

        {/* Main 2-Column Content: Account (Left) + Rooms & Training (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Account Sign-up / Login / Recovery OR Logged-in Summary */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            {currentUser ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-700">Conta Conectada</div>
                    <h2 className="text-xl font-extrabold text-slate-900 mt-0.5 truncate">
                      Olá, {currentUser.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">{currentUser.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0"
                  >
                    Sair
                  </button>
                </div>

                {/* Team Code Box */}
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <div className="text-xs font-extrabold text-emerald-900">
                    Seu código da equipe:
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white border border-emerald-300 rounded-xl px-3.5 py-2.5">
                    <span className="text-lg sm:text-xl font-mono font-extrabold text-emerald-700 tracking-wider">
                      {currentUser.teamCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(currentUser.teamCode)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    Envie este código no WhatsApp oficial para confirmar sua vaga nas salas premiadas.
                  </p>
                </div>

                {!currentUser.canWinPrizes && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-xs text-amber-900 font-semibold">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Cadastro menor de 18 anos ({currentUser.age} anos): liberado para Salas com Amigos e Modo Treino contra bots. Prêmios reais exigem 18+.
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <label htmlFor="official-room-code" className="block text-xs font-bold text-slate-700">
                    Entrar por código da sala ou da equipe:
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="official-room-code"
                      type="text"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="Ex: OF-1029 ou AMG-8841"
                      className="flex-1 min-w-0 min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={roomBusy}
                      onClick={() => handleJoinRoomAction(undefined, roomCodeInput)}
                      className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                    >
                      <span>Entrar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-2xl">
                  {[
                    { id: 'register' as const, label: 'Criar Conta', icon: UserPlus },
                    { id: 'login' as const, label: 'Entrar', icon: LogIn },
                    { id: 'recover' as const, label: 'Recuperar', icon: KeyRound },
                  ].map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setAuthTab(t.id);
                          setLocalError('');
                        }}
                        className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                          authTab === t.id
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                {authTab === 'register' && (
                  <form onSubmit={handleRegister} className="space-y-3.5">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">Criar Conta de Técnico</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Cadastre-se gratuitamente para gerar seu código e jogar nas salas.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1">
                        Nome completo
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Seu nome completo"
                        className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-8">
                        <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-700 mb-1">
                          WhatsApp com DDD
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="(11) 99999-9999"
                          className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label htmlFor="reg-age" className="block text-xs font-bold text-slate-700 mb-1">
                          Idade
                        </label>
                        <input
                          id="reg-age"
                          type="number"
                          required
                          min={10}
                          max={110}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder="Ex: 24"
                          className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                        />
                      </div>
                    </div>

                    {isMinorWarning && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900">
                        Aviso (18+): menores de 18 anos podem criar conta, jogar salas com amigos e o Modo Treino, mas não concorrem a prêmios reais.
                      </div>
                    )}

                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700 mb-1">
                        E-mail
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-pass" className="block text-xs font-bold text-slate-700 mb-1">
                        Senha (mínimo 6 caracteres)
                      </label>
                      <input
                        id="reg-pass"
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Crie uma senha segura"
                        className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                        className="w-5 h-5 mt-0.5 accent-emerald-600 rounded shrink-0 cursor-pointer"
                      />
                      <span className="leading-relaxed">
                        Li e concordo com a{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacy')}
                          className="font-bold text-emerald-700 underline"
                        >
                          Política de Privacidade
                        </button>{' '}
                        e os{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="font-bold text-emerald-700 underline"
                        >
                          Termos de Uso
                        </button>
                        . Autorizo o uso de nome, WhatsApp, idade e e-mail para identificar minha equipe, organizar salas e contatar sobre prêmios.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[50px] py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
                    >
                      <span>{loading ? 'Criando conta...' : 'Criar Conta e Gerar Código'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {authTab === 'login' && (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">Entrar na Conta</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Acesse sua conta para ver seu código e continuar com seu clube.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-bold text-slate-700 mb-1">
                        E-mail
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="login-pass" className="block text-xs font-bold text-slate-700 mb-1">
                        Senha
                      </label>
                      <input
                        id="login-pass"
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Sua senha"
                        className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[50px] py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2"
                    >
                      <span>{loading ? 'Entrando...' : 'Entrar'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {authTab === 'recover' && (
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">Recuperar Senha</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Confirme seu e-mail e WhatsApp cadastrado para gerar uma nova senha.
                      </p>
                    </div>

                    {recInfo && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{recInfo}</span>
                      </div>
                    )}

                    {recStep === 'request' ? (
                      <form onSubmit={handleRecoverRequest} className="space-y-3">
                        <div>
                          <label htmlFor="rec-email" className="block text-xs font-bold text-slate-700 mb-1">
                            E-mail cadastrado
                          </label>
                          <input
                            id="rec-email"
                            type="email"
                            required
                            value={recEmail}
                            onChange={(e) => setRecEmail(e.target.value)}
                            className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="rec-phone" className="block text-xs font-bold text-slate-700 mb-1">
                            WhatsApp com DDD cadastrado
                          </label>
                          <input
                            id="rec-phone"
                            type="tel"
                            required
                            value={recPhone}
                            onChange={(e) => setRecPhone(e.target.value)}
                            placeholder="(11) 99999-9999"
                            className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold"
                        >
                          {loading ? 'Verificando...' : 'Solicitar Código de Recuperação'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleRecoverReset} className="space-y-3">
                        <div>
                          <label htmlFor="rec-code" className="block text-xs font-bold text-slate-700 mb-1">
                            Código de 6 dígitos
                          </label>
                          <input
                            id="rec-code"
                            type="text"
                            required
                            value={recCode}
                            onChange={(e) => setRecCode(e.target.value)}
                            className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label htmlFor="rec-newpass" className="block text-xs font-bold text-slate-700 mb-1">
                            Nova senha (mínimo 6 caracteres)
                          </label>
                          <input
                            id="rec-newpass"
                            type="password"
                            required
                            minLength={6}
                            value={recNewPass}
                            onChange={(e) => setRecNewPass(e.target.value)}
                            className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold"
                        >
                          {loading ? 'Salvando...' : 'Definir Nova Senha'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {activeError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{activeError}</span>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Right Column: Public & Friends Rooms Lobby + Training Mode */}
          <div className="lg:col-span-7 space-y-5">
            {/* SALAS DISPONÍVEIS & CRIAR SALA COM AMIGOS */}
            <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                      Salas Abertas e Liga com Amigos
                    </h2>
                    <p className="text-xs text-slate-500">
                      Veja as salas criadas pelo Admin ou crie uma sala agora para jogar com amigos.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCreateFriendForm(!showCreateFriendForm)}
                  className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showCreateFriendForm ? 'Fechar' : 'Criar Sala com Amigos'}</span>
                </button>
              </div>

              {/* Create Friend Room Form */}
              {showCreateFriendForm && (
                <form
                  onSubmit={handleCreateFriendsRoom}
                  className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3 animate-screen-in"
                >
                  <div className="text-sm font-extrabold text-emerald-950">
                    Nova Sala Privada para Amigos
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nome da Sala
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={60}
                        value={friendRoomName}
                        onChange={(e) => setFriendRoomName(e.target.value)}
                        placeholder="Ex: Liga dos Parceiros"
                        className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Seu Nome (Anfitrião)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={friendCreatorName}
                        onChange={(e) => setFriendCreatorName(e.target.value)}
                        placeholder={currentUser?.name || 'Seu apelido'}
                        className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">Modo de Jogo</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFriendTeamMode('11v11')}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold transition-colors ${
                          friendTeamMode === '11v11'
                            ? 'bg-emerald-600 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        Campo 11v11 (5 reservas)
                      </button>
                      <button
                        type="button"
                        onClick={() => setFriendTeamMode('5v5')}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold transition-colors ${
                          friendTeamMode === '5v5'
                            ? 'bg-blue-600 border-blue-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        Quadra 5v5 (1 GOL + 4 · 2 res.)
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Clubes na Liga
                      </label>
                      <select
                        value={friendMaxClubs}
                        onChange={(e) => setFriendMaxClubs(Number(e.target.value))}
                        className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
                      >
                        {[4, 6, 8, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n} clubes
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Cartinhas / Jogador
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={25}
                        value={friendCardsPerPlayer}
                        onChange={(e) =>
                          setFriendCardsPerPlayer(
                            Math.max(3, Math.min(25, Number(e.target.value) || 3))
                          )
                        }
                        className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Total no Leilão
                      </label>
                      <div className="min-h-[42px] bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-mono font-extrabold text-emerald-700 flex items-center">
                        {friendMaxClubs} × {friendCardsPerPlayer} = {friendMaxClubs * friendCardsPerPlayer} cards
                      </div>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={roomBusy}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold"
                  >
                    {roomBusy ? 'Criando Sala...' : 'Criar Sala e Gerar Código de Convite'}
                  </button>
                </form>
              )}

              {/* Just-created room banner */}
              {createdFriendRoom && (
                <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-emerald-950">
                      Sala &quot;{createdFriendRoom.name}&quot; criada!
                    </div>
                    <span className="font-mono font-extrabold text-sm text-emerald-700 bg-white border border-emerald-300 px-3 py-1 rounded-xl">
                      {createdFriendRoom.roomCode}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900">
                    Envie o código <strong>{createdFriendRoom.roomCode}</strong> para seus amigos entrarem nesta mesma sala.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `Bora jogar no CopaManager! Entre na sala "${createdFriendRoom.name}" com o código ${createdFriendRoom.roomCode} em ${window.location.origin}`,
                          `inv-${createdFriendRoom.id}`
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-extrabold flex items-center gap-1.5"
                    >
                      {copiedRoomCodeId === `inv-${createdFriendRoom.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedRoomCodeId === `inv-${createdFriendRoom.id}`
                          ? 'Convite Copiado!'
                          : 'Copiar Convite'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onJoinPublicRoom(createdFriendRoom)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5"
                    >
                      <span>Entrar na Sala Agora</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Join by Room Code */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Tem código de sala ou equipe? Ex: AMG-4821 ou OF-1029"
                  className="flex-1 min-w-0 min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={() => handleJoinRoomAction(undefined, roomCodeInput)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>Entrar por Código</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {roomError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{roomError}</span>
                </div>
              )}

              {/* Visible List of Rooms Created by Admin & Friends */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Salas Disponíveis ({publicRooms.length})</span>
                  <span className="text-slate-400">Oficiais (Admin) & Amigos</span>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                    Nenhuma sala personalizada criada no momento. Clique em <strong>Criar Sala com Amigos</strong> acima ou aguarde a sala oficial do administrador.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {publicRooms.map((rm) => {
                      const isOfficial = rm.kind === 'official';
                      const isFull = rm.humanCount >= rm.maxClubs;
                      return (
                        <div
                          key={rm.id}
                          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`font-extrabold ${
                                  isOfficial ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                {isOfficial ? 'Sala Oficial (Admin)' : 'Sala com Amigos'}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono font-extrabold text-slate-700">
                                {rm.roomCode}
                              </span>
                            </div>

                            <div className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                              {rm.name}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 font-medium">
                              <span
                                className={`font-extrabold ${
                                  rm.teamMode === '5v5' ? 'text-blue-700' : 'text-emerald-700'
                                }`}
                              >
                                {rm.teamMode === '5v5' ? 'Quadra 5v5' : 'Campo 11v11'}
                              </span>
                              <span className="font-mono font-bold text-slate-700 tabular-nums">
                                {rm.humanCount}/{rm.maxClubs} vagas ·{' '}
                                {(rm.auctionCardsPerPlayer || 11) * rm.maxClubs} cards
                              </span>
                              <span className="flex items-center gap-1">
                                <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                                {formatBrasiliaShort(rm.draftDateTimeIso)}
                              </span>
                              <span>{rm.status}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => copyText(rm.roomCode, `rc-${rm.id}`)}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1"
                            >
                              {copiedRoomCodeId === `rc-${rm.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedRoomCodeId === `rc-${rm.id}` ? 'Copiado' : 'Código'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isFull || roomBusy}
                              onClick={() => handleJoinRoomAction(rm)}
                              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span>{isFull ? 'Lotada' : 'Entrar na Sala'}</span>
                              {!isFull && <ArrowRight className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Block: MODO TREINAR (Bots) */}
            <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    TREINAR: jogue contra bots e teste tudo
                  </h2>
                  <p className="text-xs font-semibold text-emerald-700">
                    Ambiente livre · Sem ranking oficial e sem prêmios
                  </p>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Personalize seu escudo, dispute o leilão 1 a 1 com cartinhas (+1M/+5M/+10M e relógio de 3s) e jogue no Campo 11v11 ou Quadra 5v5 contra robôs.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  aria-label="Modo do treino"
                  value={quickTeamMode}
                  onChange={(e) => setQuickTeamMode(e.target.value as TeamMode)}
                  className="min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  <option value="11v11">Campo 11v11 (5 res.)</option>
                  <option value="5v5">Quadra 5v5 (1+4 · 2 res.)</option>
                </select>
                <select
                  aria-label="Clubes no treino"
                  value={quickNumClubs}
                  onChange={(e) => setQuickNumClubs(Number(e.target.value))}
                  className="min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} clubes
                    </option>
                  ))}
                </select>
                <div className="min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                  <span>{quickCardsPerPlayer} cards/jog</span>
                  <span className="font-mono text-emerald-700 font-extrabold">
                    = {quickNumClubs * quickCardsPerPlayer}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartTrainingMode({
                    teamMode: quickTeamMode,
                    numClubs: quickNumClubs,
                    auctionCardsPerPlayer: quickCardsPerPlayer,
                  })
                }
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Entrar no Modo Treino (Bots)</span>
              </button>
            </section>
          </div>
        </div>
      </main>

      <Footer onOpenLegal={onOpenLegal} />
    </div>
  );
};
