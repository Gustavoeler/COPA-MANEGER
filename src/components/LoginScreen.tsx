import React, { useState } from 'react';
import { KeyRound, ArrowRight, Play, Shield, AlertCircle } from 'lucide-react';
import { CrestSvg } from './CrestSvg';

interface LoginScreenProps {
  testMode: boolean;
  errorMsg?: string;
  onStartTestMode: () => void;
  onLoginCode: (code: string) => void;
  onEnterAdmin: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  testMode,
  errorMsg,
  onStartTestMode,
  onLoginCode,
  onEnterAdmin,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [localError, setLocalError] = useState('');

  const activeError = localError || errorMsg || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setLocalError('Digite o código de acesso enviado pelo administrador.');
      return;
    }
    setLocalError('');
    onLoginCode(cleaned);
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col justify-between">
      {/* Top Minimal Brand + Step Progress (1, 2, 3) */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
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
            <span className="text-2xl font-extrabold tracking-tight text-emerald-700 font-display">
              CopaManager
            </span>
          </div>

          {/* 3-Step Flow Progress Indicator */}
          <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
            <div className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-mono text-xs">
                1
              </span>
              <span>Acesso</span>
            </div>
            <span className="w-5 h-0.5 bg-slate-200" />
            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-slate-500 flex items-center justify-center font-mono text-xs">
                2
              </span>
              <span>Montar Time</span>
            </div>
            <span className="w-5 h-0.5 bg-slate-200" />
            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-slate-500 flex items-center justify-center font-mono text-xs">
                3
              </span>
              <span>Entrar no Jogo</span>
            </div>
          </div>
        </div>
      </header>

      {/* Clean Centered Action Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 animate-screen-in">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-7 sm:p-9 shadow-sm space-y-6 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CrestSvg
              crest={{
                shape: 'classic',
                pattern: 'vertical',
                symbol: 'star',
                primaryColor: '#16A34A',
                secondaryColor: '#15803D',
                accentColor: '#FDE047',
                borderStyle: 'double',
              }}
              size={48}
            />
          </div>

          {testMode ? (
            <>
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Monte seu Clube
                </h1>
                <p className="text-sm text-slate-500">
                  Modo de teste ativo: entre direto para criar seu escudo, uniforme e começar a jogar.
                </p>
              </div>

              <button
                type="button"
                onClick={onStartTestMode}
                className="w-full min-h-[56px] py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-extrabold flex items-center justify-center gap-2.5 shadow-md transition-all active:scale-[0.98]"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>COMEÇAR</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Acesso ao Campeonato
                </h1>
                <p className="text-sm text-slate-500">
                  Acesso exclusivo por código pessoal enviado pelo administrador.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div>
                  <label
                    htmlFor="access-code"
                    className="block text-sm font-bold text-slate-700 mb-2"
                  >
                    Digite seu código de acesso
                  </label>
                  <div className="relative">
                    <KeyRound className="w-5 h-5 text-emerald-600 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="access-code"
                      type="text"
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value.toUpperCase());
                        if (localError) setLocalError('');
                      }}
                      placeholder="Ex: COPA-4829"
                      autoComplete="off"
                      className="w-full min-h-[52px] bg-slate-50 border border-slate-300 rounded-2xl pl-12 pr-4 py-3 text-base font-mono font-extrabold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>
                </div>

                {activeError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{activeError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[54px] py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
                >
                  <span>Entrar</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            </>
          )}
        </div>
      </main>

      {/* Discreet Footer with Admin Access Only */}
      <footer className="px-6 py-4 text-center">
        <button
          type="button"
          onClick={onEnterAdmin}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-emerald-700 transition-colors"
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Painel Admin</span>
        </button>
      </footer>
    </div>
  );
};
