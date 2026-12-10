import React, { useState } from 'react';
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
} from 'lucide-react';
import { AdminConfig, Room, UserCodeEntry } from '../types/game';

interface AdminModalProps {
  adminConfig: AdminConfig;
  rooms: Room[];
  userCodes: UserCodeEntry[];
  testMode: boolean;
  onToggleTestMode: (next: boolean) => void;
  onUpdateAdminConfig: (config: AdminConfig) => void;
  onUpdateRoomTimes: (roomId: number, startTime: string, auctionStartTime: string) => void;
  onAddUserCode: (code: string, playerName: string, roomId: number) => void;
  onGenerateBatchCodes: (count: number, roomId: number) => void;
  onAssignCodeRoom: (code: string, roomId: number) => void;
  onToggleBlockCode: (code: string) => void;
  onRegenerateCode: (code: string) => void;
  onResetSeason: () => void;
  onClose: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  adminConfig,
  rooms,
  userCodes,
  testMode,
  onToggleTestMode,
  onUpdateAdminConfig,
  onUpdateRoomTimes,
  onAddUserCode,
  onGenerateBatchCodes,
  onAssignCodeRoom,
  onToggleBlockCode,
  onRegenerateCode,
  onResetSeason,
  onClose,
}) => {
  const [cfg, setCfg] = useState<AdminConfig>(adminConfig);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newRoomId, setNewRoomId] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const p1 = Math.max(4, cfg.prizes.firstPlace);
    const p2 = Math.min(p1 - 1, Math.max(3, cfg.prizes.secondPlace));
    const p3 = Math.min(p2 - 1, Math.max(2, cfg.prizes.thirdPlace));
    const p4 = Math.min(p3 - 1, Math.max(1, cfg.prizes.fourthPlace));

    onUpdateAdminConfig({
      ...cfg,
      matchDurationMinutes: Math.max(5, Math.min(10, cfg.matchDurationMinutes)),
      prizes: { firstPlace: p1, secondPlace: p2, thirdPlace: p3, fourthPlace: p4 },
    });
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
      // ignore clipboard fallback errors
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-6 animate-screen-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Painel do Dono (Admin)</h2>
              <p className="text-xs text-slate-500">
                Modo de acesso, geração de códigos únicos para WhatsApp, atribuição de salas e regras.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODO TESTE vs MODO ORIGINAL Switch */}
        <section className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-extrabold text-emerald-950">
              Modo de Acesso na Capa ({testMode ? 'MODO TESTE ATIVO' : 'MODO ORIGINAL ATIVO'})
            </div>
            <p className="text-xs text-emerald-800 mt-0.5">
              {testMode
                ? 'A capa mostra o botão grande "COMEÇAR" direto para montar o time (sem código). Desligue para testar a entrada exclusiva por código.'
                : 'Botão "COMEÇAR" oculto. A capa pede exclusivamente um código válido gerado abaixo.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-emerald-200 shrink-0">
            <button
              type="button"
              onClick={() => onToggleTestMode(true)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                testMode ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modo Teste
            </button>
            <button
              type="button"
              onClick={() => onToggleTestMode(false)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                !testMode ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modo Original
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
                Gere um ou vários códigos, escolha a sala e envie a mensagem pronta pelo WhatsApp.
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

          {/* Optional Custom Code Form */}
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

          {/* Code Table / Cards */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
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
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${status.cls}`}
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
                Orçamento Inicial do Leilão (R$ M)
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
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Duração do Leilão (min)
              </label>
              <input
                type="number"
                min={5}
                max={90}
                value={cfg.auctionDurationMinutes}
                onChange={(e) => setCfg({ ...cfg, auctionDurationMinutes: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-mono font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Prêmios por Jogo na Libertadores (R$ M)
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
          <h3 className="text-sm font-extrabold text-slate-900">Horários das 6 Salas</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rooms.map((r) => (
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
