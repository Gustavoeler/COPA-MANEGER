import React, { useState } from 'react';
import { Shield, Lock, AlertCircle, ArrowLeft } from 'lucide-react';
import { adminLogin, adminSetupPassword } from '../services/api';

interface AdminAuthScreenProps {
  adminConfigured: boolean;
  onAuthenticated: () => void;
  onBackToSite: () => void;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({
  adminConfigured,
  onAuthenticated,
  onBackToSite,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [needsSetup, setNeedsSetup] = useState(!adminConfigured);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (needsSetup && password !== confirmPass) {
      setErrorMsg('As senhas digitadas não conferem.');
      return;
    }
    setLoading(true);
    try {
      if (needsSetup) {
        await adminSetupPassword({ email: email.trim(), password });
      } else {
        await adminLogin({ email: email.trim(), password });
      }
      onAuthenticated();
    } catch (err) {
      const e2 = err as Error & { needsSetup?: boolean };
      if (e2.needsSetup) setNeedsSetup(true);
      setErrorMsg(e2.message || 'Acesso negado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-7 shadow-md space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {needsSetup ? 'Configuração Inicial Protegida' : 'Acesso Restrito'}
            </h1>
            <p className="text-xs text-slate-500">
              {needsSetup
                ? 'Defina a senha da conta administradora autorizada.'
                : 'Autenticação obrigatória no servidor.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-bold text-slate-700 mb-1">
              E-mail autorizado
            </label>
            <input
              id="adm-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu-email@dominio.com"
              className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="adm-pass" className="block text-xs font-bold text-slate-700 mb-1">
              {needsSetup ? 'Nova senha (mínimo 8 caracteres)' : 'Senha'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="adm-pass"
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {needsSetup && (
            <div>
              <label htmlFor="adm-confirm" className="block text-xs font-bold text-slate-700 mb-1">
                Confirmar senha
              </label>
              <input
                id="adm-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold"
          >
            {loading ? 'Validando...' : needsSetup ? 'Salvar Senha e Entrar' : 'Entrar no Painel'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToSite}
          className="w-full min-h-[40px] text-xs font-bold text-slate-500 hover:text-slate-900 flex items-center justify-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar para o CopaManager</span>
        </button>
      </div>
    </div>
  );
};
