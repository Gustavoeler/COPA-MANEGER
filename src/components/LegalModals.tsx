import React from 'react';
import { X, ShieldCheck, FileText, Cookie, Scale, Mail } from 'lucide-react';

export type LegalDocKind = 'privacy' | 'terms' | 'cookies' | 'refund' | 'contact' | null;

interface LegalModalsProps {
  doc: LegalDocKind;
  onClose: () => void;
}

export const LegalModals: React.FC<LegalModalsProps> = ({ doc, onClose }) => {
  if (!doc) return null;

  const titles: Record<Exclude<LegalDocKind, null>, { title: string; icon: React.ReactNode }> = {
    privacy: {
      title: 'Política de Privacidade (LGPD)',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
    },
    terms: {
      title: 'Termos de Uso e Elegibilidade',
      icon: <FileText className="w-5 h-5 text-emerald-600" />,
    },
    cookies: {
      title: 'Política de Cookies e Consentimento',
      icon: <Cookie className="w-5 h-5 text-emerald-600" />,
    },
    refund: {
      title: 'Política de Gratuicidade / Reembolso e Uso de Nomes',
      icon: <Scale className="w-5 h-5 text-emerald-600" />,
    },
    contact: {
      title: 'Responsável e Canal de Contato (Encarregado LGPD)',
      icon: <Mail className="w-5 h-5 text-emerald-600" />,
    },
  };

  const current = titles[doc];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-7 shadow-xl space-y-5 animate-screen-in">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            {current.icon}
            <h2 id="legal-modal-title" className="text-lg sm:text-xl font-extrabold text-slate-900">
              {current.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela legal"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          {doc === 'privacy' && (
            <>
              <p>
                Esta Política descreve como o <strong>CopaManager</strong> trata os dados pessoais em conformidade com a{' '}
                <strong>Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD)</strong>.
              </p>
              <h3 className="font-extrabold text-slate-900">1. Quais dados coletamos e por quê</h3>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Nome completo:</strong> identificar o participante na conta e nas salas organizadas.
                </li>
                <li>
                  <strong>Telefone / WhatsApp com DDD:</strong> confirmar participação na comunidade, organizar as salas e viabilizar contato sobre prêmios.
                </li>
                <li>
                  <strong>Idade:</strong> verificar elegibilidade legal para campeonatos com premiação (<strong>proibido para menores de 18 anos para prêmios</strong>; menores de 18 podem acessar apenas o Modo Treino com robôs).
                </li>
                <li>
                  <strong>E-mail e senha criptografada:</strong> autenticação segura da conta e recuperação de senha.
                </li>
                <li>
                  <strong>Código da equipe (XXX-XXX-XXX):</strong> identificador único da equipe para alocação em salas.
                </li>
              </ul>
              <h3 className="font-extrabold text-slate-900">2. Armazenamento e Segurança</h3>
              <p>
                Senhas nunca são gravadas em texto puro; aplicamos criptografia de derivação com sal único (<code>scrypt</code>) e tokens assinados no servidor. O consentimento do titular é registrado com data e hora.
              </p>
              <h3 className="font-extrabold text-slate-900">3. Direitos do Titular (Art. 18 da LGPD)</h3>
              <p>
                Você pode solicitar acesso, correção, anonimização, portabilidade ou exclusão definitiva da sua conta e dos seus dados enviando solicitação ao canal de atendimento informado na aba Contato / Rodapé.
              </p>
            </>
          )}

          {doc === 'terms' && (
            <>
              <p>
                Ao criar uma conta no <strong>CopaManager</strong>, você concorda com estes Termos de Uso:
              </p>
              <h3 className="font-extrabold text-slate-900">1. Modos de Jogo e Elegibilidade (18+)</h3>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Modo Treino (Bots):</strong> ambiente recreativo contra inteligência artificial, sem ranking oficial e sem premiação real.
                </li>
                <li>
                  <strong>Campeonatos com Prêmios Reais:</strong> restritos exclusivamente a participantes com <strong>18 anos ou mais</strong>, liberados apenas após entrada na comunidade oficial e validação do código da equipe pelo administrador.
                </li>
              </ul>
              <h3 className="font-extrabold text-slate-900">2. Conduta e Regras das Salas</h3>
              <p>
                É proibido usar múltiplas contas, combinar resultados, usar nomes ofensivos ou tentar automatizar ações. O administrador reserva-se o direito de bloquear códigos ou contas em caso de violação.
              </p>
              <h3 className="font-extrabold text-slate-900">3. Horário Oficial</h3>
              <p>
                Todos os prazos de Draft, pacotes e horários de partida (09:00, 11:00, 13:00, 15:00, 17:00 e 19:00) seguem o <strong>Horário Oficial de Brasília (America/Sao_Paulo)</strong>.
              </p>
            </>
          )}

          {doc === 'cookies' && (
            <>
              <p>
                Utilizamos cookies e armazenamento local estritamente conforme sua escolha no aviso de cookies:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Cookies Essenciais de Sessão (Obrigatórios):</strong> mantêm seu login ativo de forma protegida (<code>HttpOnly; Secure; SameSite=None</code>) e salvam o estado local da simulação.
                </li>
                <li>
                  <strong>Medição / Análise Opcional:</strong> permanece desativada por padrão até que você clique em <em>Aceitar tudo</em> ou habilite em <em>Preferências</em>.
                </li>
              </ul>
            </>
          )}

          {doc === 'refund' && (
            <>
              <h3 className="font-extrabold text-slate-900">Política de Gratuicidade / Reembolso</h3>
              <p>
                O cadastro e a utilização do aplicativo <strong>CopaManager</strong> são gratuitos e não realizam cobranças financeiras diretas dentro do sistema. Moedas virtuais internas (<code>R$ M</code>) são fictícias e válidas apenas para simulação esportiva dentro da partida. Caso existam premiações organizadas na comunidade, seus critérios devem ser consultados diretamente no regulamento divulgado pelo organizador.
              </p>
              <h3 className="font-extrabold text-slate-900">Aviso sobre Nomes, Imagens e Dados Esportivos</h3>
              <p>
                Este aplicativo é um jogo de estratégia e simulação esportiva sem fins oficiais, <strong>sem afiliação, patrocínio ou vínculo</strong> com clubes, ligas, confederações ou atletas. As cartas exibem exclusivamente avatares ilustrados originais gerados por algoritmo e faixas cromáticas genéricas — não utilizamos fotografias reais de atletas nem escudos oficiais de clubes reais.
              </p>
            </>
          )}

          {doc === 'contact' && (
            <>
              <p>
                <strong>Operador Responsável:</strong> Organização CopaManager (Simulador Esportivo)
              </p>
              <p>
                <strong>E-mail de Suporte e Encarregado de Dados (DPO / LGPD):</strong>{' '}
                <span className="font-mono font-bold text-emerald-700">suporte@copamanager.com.br</span>
              </p>
              <p>
                Para dúvidas sobre salas, exclusão de conta, atualização de telefone ou exercício dos direitos previstos na LGPD, entre em contato pelo e-mail acima informando seu nome e código da equipe (<code>XXX-XXX-XXX</code>).
              </p>
            </>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold"
          >
            Entendi e Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
