import React from 'react';
import { LegalDocKind } from './LegalModals';

interface FooterProps {
  onOpenLegal: (doc: Exclude<LegalDocKind, null>) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  return (
    <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-6 text-xs text-slate-600">
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-extrabold text-slate-900">
              CopaManager — Simulação Esportiva · Horário Oficial de Brasília (UTC-3)
            </div>
            <p className="text-slate-500">
              Participação gratuita no aplicativo. Disputa de prêmios reais permitida somente para maiores de 18 anos.
            </p>
          </div>

          <nav aria-label="Links legais e contato" className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline py-1"
            >
              Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline py-1"
            >
              Termos de Uso
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('cookies')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline py-1"
            >
              Cookies
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('refund')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline py-1"
            >
              Gratuicidade & Regras de Nomes
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('contact')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline py-1"
            >
              Contato (suporte@copamanager.com.br)
            </button>
          </nav>
        </div>

        <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3 leading-relaxed">
          Aviso legal: CopaManager é um jogo de estratégia fictício sem afiliação, patrocínio ou vínculo oficial com clubes de futebol, ligas, confederações ou atletas. Cartas utilizam apenas ilustrações abstratas geradas por código e faixas cromáticas genéricas, sem fotos reais ou escudos oficiais.
        </p>
      </div>
    </footer>
  );
};
