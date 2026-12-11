import React, { useState } from 'react';
import { Cookie, Settings2 } from 'lucide-react';
import { CookieConsentPreferences, saveCookieConsent } from '../utils/consent';

interface CookieBannerProps {
  onResolved: (prefs: CookieConsentPreferences) => void;
  onOpenCookiePolicy: () => void;
}

export const CookieBanner: React.FC<CookieBannerProps> = ({
  onResolved,
  onOpenCookiePolicy,
}) => {
  const [manageMode, setManageMode] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  return (
    <div
      role="region"
      aria-label="Aviso de privacidade e cookies"
      className="fixed bottom-4 left-4 right-4 z-50 max-w-3xl mx-auto bg-white border border-slate-300 rounded-3xl p-5 shadow-xl space-y-4 animate-screen-in"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
          <Cookie className="w-5 h-5" />
        </div>
        <div className="space-y-1 flex-1">
          <h2 className="text-sm font-extrabold text-slate-900">
            Privacidade e Cookies (LGPD)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Usamos cookies essenciais para manter sua conta protegida. Cookies opcionais de análise só são ativados se você concordar.{' '}
            <button
              type="button"
              onClick={onOpenCookiePolicy}
              className="font-bold text-emerald-700 underline hover:text-emerald-800"
            >
              Ver Política de Cookies
            </button>
            .
          </p>
        </div>
      </div>

      {manageMode && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-slate-900">Cookies Essenciais</div>
              <div className="text-slate-500">Necessários para login seguro e funcionamento do jogo.</div>
            </div>
            <span className="font-mono font-bold text-emerald-700">Sempre ativo</span>
          </div>
          <label className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 cursor-pointer">
            <div>
              <div className="font-bold text-slate-900">Análise e Métricas Opcionais</div>
              <div className="text-slate-500">Ajuda a medir melhorias do jogo sem identificar dados pessoais.</div>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setManageMode(!manageMode)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>{manageMode ? 'Ocultar Preferências' : 'Preferências'}</span>
        </button>

        {manageMode ? (
          <button
            type="button"
            onClick={() => onResolved(saveCookieConsent(analyticsEnabled))}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            Salvar Preferências
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onResolved(saveCookieConsent(false))}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-extrabold"
            >
              Rejeitar Não Essenciais
            </button>
            <button
              type="button"
              onClick={() => onResolved(saveCookieConsent(true))}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              Aceitar Tudo
            </button>
          </>
        )}
      </div>
    </div>
  );
};
