import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  RotateCcw,
  Shield,
  Copy,
  MessageCircle,
  Lock,
  Unlock,
  RefreshCw,
  Check,
  Sparkles,
  FastForward,
  Trophy,
  AlertCircle,
  LogOut,
  Banknote,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AdminRoomRecord,
  AuthUserProfile,
  createAdminRoom,
  deleteAdminRoom,
  fetchAdminOverview,
  PublicConfigResponse,
  updateAdminRoom,
  updateAdminServerSettings,
} from '../services/api';
import { getRoomTotalRounds } from '../engine/schedule';
import { AdminConfig, LibertadoresState, Room, TeamMode, UserCodeEntry } from '../types/game';

const OWNER_EMAIL = 'guhzin75@gmail.com';

interface AdminModalProps {
  adminConfig: AdminConfig;
  rooms: Room[];
  activeRoomId: number;
  userCodes: UserCodeEntry[];
  testMode: boolean;
  isAdminAuthenticated: boolean;
  libertadoresStatus: LibertadoresState['status'];
  onAdminLogout: () => void;
  onToggleTestMode: (next: boolean) => void;
  onUpdateAdminConfig: (config: AdminConfig) => void;
  onServerConfigSynced: (cfg: PublicConfigResponse) => void;
  onUpdateRoomTimes: (roomId: number, startTime: string, auctionStartTime: string) => void;
  onAddUserCode: (code: string, playerName: string, roomId: number) => void;
  onGenerateBatchCodes: (count: number, roomId: number) => void;
  onAssignCodeRoom: (code: string, roomId: number) => void;
  onToggleBlockCode: (code: string) => void;
  onRegenerateCode: (code: string) => void;
  onSimulateNextSlot: (roomId: number) => void;
  onSimulateFullRound: (roomId: number) => void;
  onSimulateAllPhase1: () => void;
  onSimulateLibRound: () => void;
  onSimulateLibStageAll: () => void;
  onResetSeason: () => void;
  onClose: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  adminConfig,
  rooms,
  activeRoomId,
  userCodes,
  testMode,
  isAdminAuthenticated,
  libertadoresStatus,
  onAdminLogout,
  onToggleTestMode,
  onUpdateAdminConfig,
  onServerConfigSynced,
  onUpdateRoomTimes,
  onAddUserCode,
  onGenerateBatchCodes,
  onAssignCodeRoom,
  onToggleBlockCode,
  onRegenerateCode,
  onSimulateNextSlot,
  onSimulateFullRound,
  onSimulateAllPhase1,
  onSimulateLibRound,
  onSimulateLibStageAll,
  onResetSeason,
  onClose,
}) => {
  const [serverLoading, setServerLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverNotice, setServerNotice] = useState('');

  // Server-backed fields
  const [realPrizeReais, setRealPrizeReais] = useState<number>(100);
  const [whatsappLink, setWhatsappLink] = useState<string>(adminConfig.whatsappLink || '');
  const [serverPlayers, setServerPlayers] = useState<AuthUserProfile[]>([]);
  const [serverRooms, setServerRooms] = useState<AdminRoomRecord[]>([]);

  // Admin Create Room form
  const [roomName, setRoomName] = useState('');
  const [roomDraftDate, setRoomDraftDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [roomMaxClubs, setRoomMaxClubs] = useState(12);
  const [roomTeamMode, setRoomTeamMode] = useState<TeamMode>('11v11');
  const [roomCardsPerPlayer, setRoomCardsPerPlayer] = useState(11);
  const [roomSelectedCodes, setRoomSelectedCodes] = useState<string[]>([]);
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Local league/simulation config
  const [cfg, setCfg] = useState<AdminConfig>(adminConfig);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newRoomId, setNewRoomId] = useState(activeRoomId || 1);
  const [simRoomId, setSimRoomId] = useState(activeRoomId || 1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  const loadServerOverview = async () => {
    setServerLoading(true);
    setServerError('');
    try {
      const data = await fetchAdminOverview();
      setRealPrizeReais(data.settings.realPrizeReais ?? 100);
      setWhatsappLink(data.settings.whatsappLink || '');
      setServerPlayers(data.players || []);
      setServerRooms(data.customRooms || []);
      setRoomTeamMode(data.settings.defaultTeamMode || '11v11');
      setRoomCardsPerPlayer(data.settings.auctionCardsPerPlayer || 11);
      setCfg((prev) => ({
        ...prev,
        defaultTeamMode: data.settings.defaultTeamMode || prev.defaultTeamMode || '11v11',
        defaultMaxClubs: data.settings.defaultMaxClubs || prev.defaultMaxClubs || 12,
        auctionCardsPerPlayer: data.settings.auctionCardsPerPlayer || prev.auctionCardsPerPlayer || 11,
      }));
      onServerConfigSynced(data.settings);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao carregar dados do servidor.');
    } finally {
      setServerLoading(false);
    }
  };

  useEffect(() => {
    if (isAdminAuthenticated) {
      loadServerOverview();
    }
  }, [isAdminAuthenticated]);

  if (!isAdminAuthenticated) {
    return null;
  }

  const showToast = (msg: string) => {
    setServerNotice(msg);
    window.setTimeout(() => setServerNotice(''), 2800);
  };

  const handleToggleServerTestMode = async (next: boolean) => {
    onToggleTestMode(next);
    try {
      const res = await updateAdminServerSettings({ testMode: next });
      onServerConfigSynced(res.settings);
      showToast(next ? 'Modo Teste ativado na capa.' : 'Modo Original ativado na capa.');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao atualizar modo no servidor.');
    }
  };

  const handleSavePrizeAndWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    try {
      const cleanPrize = Math.max(0, Math.round(Number(realPrizeReais) || 0));
      const res = await updateAdminServerSettings({
        realPrizeReais: cleanPrize,
        whatsappLink: whatsappLink.trim(),
      });
      onServerConfigSynced(res.settings);
      onUpdateAdminConfig({
        ...cfg,
        whatsappLink: res.settings.whatsappLink,
      });
      showToast(`Premiação (R$ ${cleanPrize} REAIS) e WhatsApp atualizados na capa!`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao salvar prêmio e WhatsApp.');
    }
  };

  const handleCreateOfficialRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setCreatingRoom(true);
    try {
      const isoWithBrOffset = roomDraftDate ? `${roomDraftDate}:00-03:00` : new Date().toISOString();
      const res = await createAdminRoom({
        name: roomName.trim(),
        draftDateTimeIso: isoWithBrOffset,
        playerCodes: roomSelectedCodes,
        maxClubs: roomMaxClubs,
        teamMode: roomTeamMode,
        auctionCardsPerPlayer: roomCardsPerPlayer,
        draftPickSeconds: cfg.draftConfig?.pickSeconds ?? 25,
        draftPicksPerClub: cfg.draftConfig?.picksPerClub ?? 4,
        packsPerClub: cfg.draftConfig?.packsPerClub ?? 5,
        matchSlots: cfg.roundTimes?.slice(0, cfg.roundsPerDay) || ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'],
      });
      setRoomName('');
      setRoomSelectedCodes([]);
      await loadServerOverview();
      showToast(`Sala "${res.room.name}" criada! Código: ${res.room.roomCode} — já visível para os usuários!`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao criar sala no servidor.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleChangeRoomStatus = async (id: number, status: AdminRoomRecord['status']) => {
    setServerError('');
    try {
      await updateAdminRoom(id, { status });
      await loadServerOverview();
      showToast('Status da sala atualizado.');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao atualizar sala.');
    }
  };

  const handleDeleteServerRoom = async (id: number) => {
    setServerError('');
    try {
      await deleteAdminRoom(id);
      await loadServerOverview();
      showToast('Sala removida.');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erro ao remover sala.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const p1 = Math.max(4, cfg.prizes.firstPlace);
    const p2 = Math.min(p1 - 1, Math.max(3, cfg.prizes.secondPlace));
    const p3 = Math.min(p2 - 1, Math.max(2, cfg.prizes.thirdPlace));
    const p4 = Math.min(p3 - 1, Math.max(1, cfg.prizes.fourthPlace));

    const updatedCfg: AdminConfig = {
      ...cfg,
      matchDurationMinutes: Math.max(5, Math.min(10, cfg.matchDurationMinutes)),
      prizes: { firstPlace: p1, secondPlace: p2, thirdPlace: p3, fourthPlace: p4 },
    };
    onUpdateAdminConfig(updatedCfg);
    try {
      const res = await updateAdminServerSettings({
        initialBudget: updatedCfg.initialBudget,
        matchDurationMinutes: updatedCfg.matchDurationMinutes,
        defaultTeamMode: updatedCfg.defaultTeamMode,
        defaultMaxClubs: updatedCfg.defaultMaxClubs,
        auctionCardsPerPlayer: updatedCfg.auctionCardsPerPlayer,
        prizes: updatedCfg.prizes,
        draftPickSeconds: updatedCfg.draftConfig?.pickSeconds,
        draftPicksPerClub: updatedCfg.draftConfig?.picksPerClub,
        packsPerClub: updatedCfg.draftConfig?.packsPerClub,
      });
      onServerConfigSynced(res.settings);
      showToast('Configurações do campeonato salvas!');
    } catch {
      showToast('Configurações locais salvas.');
    }
  };

  const handleCreateCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCode.trim().toUpperCase();
    if (!cleaned) return;
    onAddUserCode(cleaned, newName.trim() || `Técnico ${cleaned}`, newRoomId);
    setNewCode('');
    setNewName('');
  };

  const copyText = (text: string, id: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCopyWhatsApp = (uc: UserCodeEntry) => {
    const link = typeof window !== 'undefined' ? window.location.origin : 'https://copamanager.app';
    const msg = `Seu código de acesso no CopaManager é ${uc.code}. Entre em ${link} e monte seu time!`;
    copyText(msg, `wa-${uc.code}`);
  };

  const getClubNameForCode = (uc: UserCodeEntry): string => {
    if (!uc.teamCreated) return 'Aguardando montagem';
    const room = rooms.find((r) => r.id === uc.roomId);
    const club = room?.clubs.find((c) => c.id === uc.clubId);
    return club ? `${club.name} (${club.tag})` : 'Time criado';
  };

  const getCodeStatus = (uc: UserCodeEntry): { label: string; cls: string } => {
    if (uc.blocked) {
      return { label: 'Bloqueado', cls: 'bg-red-100 text-red-700 border-red-200' };
    }
    if (uc.teamCreated || uc.claimedByDeviceId) {
      return { label: 'Em uso', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    }
    return { label: 'Livre', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  };

  const triggerSim = (label: string, fn: () => void) => {
    fn();
    setSimFeedback(label);
    window.setTimeout(() => setSimFeedback(null), 2200);
  };

  const selectedSimRoom = rooms.find((r) => r.id === simRoomId) || rooms[0];
  const libActive = libertadoresStatus !== 'LOCKED' && libertadoresStatus !== 'FINISHED';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-xl space-y-6 animate-screen-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                Painel do Dono (Admin)
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Autenticado no servidor como {OWNER_EMAIL}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAdminLogout}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair Admin</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {serverError && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {serverNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold">
            {serverNotice}
          </div>
        )}

        {/* MODO TESTE vs MODO ORIGINAL Switch */}
        <section className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-extrabold text-emerald-950">
              Modo de Acesso na Capa ({testMode ? 'MODO TESTE ATIVO' : 'MODO ORIGINAL ATIVO'})
            </div>
            <p className="text-xs text-emerald-800 mt-0.5">
              {testMode
                ? 'A capa mostra o botão grande "COMEÇAR" direto para montar o time.'
                : 'Botão "COMEÇAR" oculto. Acesso apenas por conta, salas ou código.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-emerald-200 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => handleToggleServerTestMode(true)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                testMode ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modo Teste
            </button>
            <button
              type="button"
              onClick={() => handleToggleServerTestMode(false)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                !testMode ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modo Original
            </button>
          </div>
        </section>

        {/* PRÊMIO EM REAIS + WHATSAPP DA CAPA */}
        <form
          onSubmit={handleSavePrizeAndWhatsapp}
          className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-amber-950">
                Prêmio em Dinheiro na Capa (WhatsApp)
              </h3>
              <p className="text-xs text-amber-800">
                Defina o valor de &quot;CONCORRA A R$ X REAIS&quot; exibido com destaque e efeito de dinheiro caindo na tela inicial.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Valor do Prêmio (R$ REAIS)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                required
                value={realPrizeReais}
                onChange={(e) => setRealPrizeReais(Number(e.target.value))}
                className="w-full min-h-[44px] bg-white border border-amber-300 rounded-xl px-3.5 py-2 text-base font-mono font-extrabold text-slate-900"
              />
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Link do Grupo / Comunidade no WhatsApp
              </label>
              <input
                type="url"
                value={whatsappLink}
                onChange={(e) => setWhatsappLink(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="w-full min-h-[44px] bg-white border border-amber-300 rounded-xl px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={serverLoading}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            Salvar Prêmio (R$ {realPrizeReais} REAIS) e Link WhatsApp
          </button>
        </form>

        {/* CRIAR & GERENCIAR SALAS VISÍVEIS NO SERVIDOR */}
        <section className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-emerald-600" />
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Salas Oficiais e Salas com Amigos ({serverRooms.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Toda sala criada aqui aparece imediatamente na tela inicial para os jogadores entrarem.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadServerOverview}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${serverLoading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>

          {/* Create Official Room Form */}
          <form
            onSubmit={handleCreateOfficialRoom}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
          >
            <div className="text-sm font-extrabold text-slate-900">Criar Nova Sala Oficial</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nome da Sala</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Ex: Copa Oficial #01"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Início do Draft (Brasília)
                </label>
                <input
                  type="datetime-local"
                  value={roomDraftDate}
                  onChange={(e) => setRoomDraftDate(e.target.value)}
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Clubes na Sala</label>
                <select
                  value={roomMaxClubs}
                  onChange={(e) => setRoomMaxClubs(Number(e.target.value))}
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} clubes
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Modo da Sala</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRoomTeamMode('11v11')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${
                      roomTeamMode === '11v11'
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    Campo 11 (5 res.)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomTeamMode('5v5')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${
                      roomTeamMode === '5v5'
                        ? 'bg-blue-600 border-blue-700 text-white'
                        : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    Quadra 5 (2 res.)
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Cartinhas por Jogador
                </label>
                <input
                  type="number"
                  min={3}
                  max={25}
                  value={roomCardsPerPlayer}
                  onChange={(e) =>
                    setRoomCardsPerPlayer(Math.max(3, Math.min(25, Number(e.target.value) || 3)))
                  }
                  className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Cartas no Leilão
                </label>
                <div className="min-h-[40px] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-mono font-extrabold text-emerald-700 flex items-center">
                  {roomMaxClubs} × {roomCardsPerPlayer} = {roomMaxClubs * roomCardsPerPlayer} cards
                </div>
              </div>
            </div>

            {serverPlayers.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600">
                  Incluir jogadores cadastrados (opcional · maiores de 18 anos):
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {serverPlayers
                    .filter((p) => p.canWinPrizes)
                    .map((p) => {
                      const picked = roomSelectedCodes.includes(p.teamCode);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setRoomSelectedCodes((prev) =>
                              picked ? prev.filter((c) => c !== p.teamCode) : [...prev, p.teamCode].slice(0, 12)
                            )
                          }
                          className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                            picked
                              ? 'bg-emerald-600 border-emerald-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {p.name} ({p.teamCode})
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={creatingRoom}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{creatingRoom ? 'Criando...' : 'Criar Sala Pública Visível'}</span>
            </button>
          </form>

          {/* List of Server Rooms */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {serverRooms.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma sala criada ainda.</p>
            ) : (
              serverRooms.map((rm) => (
                <div
                  key={rm.id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-emerald-700">
                        {rm.kind === 'friends' ? 'Amigos' : 'Oficial Admin'}
                      </span>
                      <span className="font-mono font-extrabold text-slate-800">{rm.roomCode}</span>
                      <span className="font-mono text-slate-500">
                        {rm.playerCodes.length}/{rm.maxClubs} vagas ·{' '}
                        {rm.teamMode === '5v5' ? 'Quadra 5v5' : 'Campo 11v11'} ·{' '}
                        {(rm.auctionCardsPerPlayer || 11) * rm.maxClubs} cards
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 truncate">{rm.name}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Status de ${rm.name}`}
                      value={rm.status}
                      onChange={(e) =>
                        handleChangeRoomStatus(rm.id, e.target.value as AdminRoomRecord['status'])
                      }
                      className="min-h-[36px] bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold"
                    >
                      <option value="Aguardando jogadores">Aguardando jogadores</option>
                      <option value="Leilão agendado">Leilão agendado</option>
                      <option value="Campeonato em andamento">Campeonato em andamento</option>
                      <option value="Encerrada">Encerrada</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `Sala "${rm.name}" liberada no CopaManager! Código da sala: ${rm.roomCode} — Acesse: ${window.location.origin}`,
                          `srv-${rm.id}`
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1"
                    >
                      {copiedId === `srv-${rm.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <MessageCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === `srv-${rm.id}` ? 'Copiado!' : 'WhatsApp'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteServerRoom(rm.id)}
                      aria-label={`Excluir sala ${rm.name}`}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* ADMIN-ONLY SIMULATION / SPEED TEST CONTROLS */}
        <section className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Simulação de Rodadas (Exclusivo do Admin)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Avance rodadas da sala ou simule a Copa Libertadores rapidamente.
              </p>
            </div>
            <select
              aria-label="Sala para simular"
              value={simRoomId}
              onChange={(e) => setSimRoomId(Number(e.target.value))}
              className="min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
            >
              {rooms.map((r) => {
                const totalRds = getRoomTotalRounds(r);
                return (
                  <option key={r.id} value={r.id}>
                    {r.name} (Rodada {Math.min(totalRds, r.currentRound)}/{totalRds})
                  </option>
                );
              })}
            </select>
          </div>

          {simFeedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
              {simFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={selectedSimRoom?.status === 'FINISHED'}
              onClick={() =>
                triggerSim('Próximo horário simulado.', () => onSimulateNextSlot(simRoomId))
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 disabled:opacity-50 border border-slate-300 text-xs font-extrabold text-slate-900 flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-4 h-4 text-emerald-700" />
              <span>Simular Horário ({selectedSimRoom?.name})</span>
            </button>

            <button
              type="button"
              disabled={selectedSimRoom?.status === 'FINISHED'}
              onClick={() =>
                triggerSim('Rodada avançada.', () => onSimulateFullRound(simRoomId))
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 disabled:opacity-50 border border-slate-300 text-xs font-extrabold text-slate-900 flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-4 h-4 text-emerald-700" />
              <span>Avançar 1 Rodada</span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerSim('Fase 1 encerrada e Libertadores gerada!', onSimulateAllPhase1)
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Trophy className="w-4 h-4" />
              <span>Encerrar Fase 1 → Libertadores</span>
            </button>

            <button
              type="button"
              disabled={!libActive}
              onClick={() =>
                triggerSim('Rodada da Libertadores simulada.', onSimulateLibRound)
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 disabled:opacity-50 border border-slate-300 text-xs font-extrabold text-slate-900 flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-4 h-4 text-emerald-700" />
              <span>Simular Rodada Libertadores</span>
            </button>

            <button
              type="button"
              disabled={!libActive}
              onClick={() =>
                triggerSim('Libertadores simulada até o campeão!', onSimulateLibStageAll)
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Simular Libertadores Completa</span>
            </button>
          </div>
        </section>

        {/* CODES MANAGEMENT & WHATSAPP SECTION */}
        <section className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Códigos de Acesso Únicos ({userCodes.length})
              </h3>
              <p className="text-xs text-slate-500">
                Gere códigos para as salas locais e envie a mensagem pronta pelo WhatsApp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={newRoomId}
                onChange={(e) => setNewRoomId(Number(e.target.value))}
                className="min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onGenerateBatchCodes(1, newRoomId)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Gerar 1 Código</span>
              </button>

              <button
                type="button"
                onClick={() => onGenerateBatchCodes(5, newRoomId)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Gerar 5 Códigos</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateCode} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="Ou digite código personalizado (ex: CRAQUE-777)"
              className="flex-1 min-w-[200px] min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900"
            />
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome do jogador (opcional)"
              className="flex-1 min-w-[160px] min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Criar Personalizado</span>
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {userCodes.map((uc) => {
              const status = getCodeStatus(uc);
              const clubLabel = getClubNameForCode(uc);

              return (
                <div
                  key={uc.code}
                  className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <span className="font-mono font-extrabold text-sm text-emerald-700">
                      {uc.code}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${status.cls}`}
                    >
                      {status.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 truncate">
                      {clubLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label={`Sala para ${uc.code}`}
                      value={uc.roomId}
                      onChange={(e) => onAssignCodeRoom(uc.code, Number(e.target.value))}
                      className="min-h-[34px] bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => copyText(uc.code, `code-${uc.code}`)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                    >
                      {copiedId === `code-${uc.code}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyWhatsApp(uc)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1"
                    >
                      {copiedId === `wa-${uc.code}` ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Msg Copiada!</span>
                        </>
                      ) : (
                        <>
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleBlockCode(uc.code)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                        uc.blocked
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {uc.blocked ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Desbloquear</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Bloquear</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRegenerateCode(uc.code)}
                      title="Regenerar código"
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Room Settings & Libertadores Prizes */}
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Configurações das Salas</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Orçamento Inicial (R$ M)
              </label>
              <input
                type="number"
                min={50}
                max={500}
                value={cfg.initialBudget}
                onChange={(e) => setCfg({ ...cfg, initialBudget: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Duração da Partida (5 a 10 min)
              </label>
              <input
                type="number"
                min={5}
                max={10}
                value={cfg.matchDurationMinutes}
                onChange={(e) => setCfg({ ...cfg, matchDurationMinutes: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold text-slate-900"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Modo Padrão
                </label>
                <select
                  value={cfg.defaultTeamMode || '11v11'}
                  onChange={(e) =>
                    setCfg({ ...cfg, defaultTeamMode: e.target.value as TeamMode })
                  }
                  className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900"
                >
                  <option value="11v11">Campo 11 (5 res.)</option>
                  <option value="5v5">Quadra 5 (2 res.)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Clubes Padrão
                </label>
                <select
                  value={cfg.defaultMaxClubs || 12}
                  onChange={(e) => setCfg({ ...cfg, defaultMaxClubs: Number(e.target.value) })}
                  className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900"
                >
                  {[4, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} clubes
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cards / Jogador ({(cfg.defaultMaxClubs || 12) * (cfg.auctionCardsPerPlayer || 11)})
                </label>
                <input
                  type="number"
                  min={3}
                  max={25}
                  value={cfg.auctionCardsPerPlayer || 11}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      auctionCardsPerPlayer: Math.max(
                        3,
                        Math.min(25, Number(e.target.value) || 11)
                      ),
                    })
                  }
                  className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-sm font-mono font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Prêmios Virtuais na Libertadores (R$ M)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'firstPlace' as const, label: '1º Lugar' },
                { key: 'secondPlace' as const, label: '2º Lugar' },
                { key: 'thirdPlace' as const, label: '3º Lugar' },
                { key: 'fourthPlace' as const, label: '4º Lugar' },
              ].map((item) => (
                <div key={item.key}>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{item.label}</label>
                  <input
                    type="number"
                    value={cfg.prizes[item.key]}
                    onChange={(e) =>
                      setCfg({
                        ...cfg,
                        prizes: { ...cfg.prizes, [item.key]: Number(e.target.value) },
                      })
                    }
                    className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold text-slate-900"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              Salvar Configurações
            </button>
          </div>
        </form>

        <section className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">Horários das Salas Locais</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rooms.slice(0, 6).map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                <div className="font-extrabold text-slate-900">{r.name}</div>
                <input
                  type="text"
                  value={r.auctionStartTime}
                  onChange={(e) => onUpdateRoomTimes(r.id, r.startTime, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono text-slate-800"
                />
                <input
                  type="text"
                  value={r.startTime}
                  onChange={(e) => onUpdateRoomTimes(r.id, e.target.value, r.auctionStartTime)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono text-slate-800"
                />
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onResetSeason}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-extrabold flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar Temporada</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
