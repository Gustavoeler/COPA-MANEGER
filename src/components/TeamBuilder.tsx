import React, { useState } from 'react';
import {
  Check,
  AlertTriangle,
  Shuffle,
  Shirt,
  ArrowRight,
  Shield,
  Palette,
  Sparkles,
  Grid,
  Type,
} from 'lucide-react';
import {
  Club,
  CrestBorderStyle,
  CrestConfig,
  KitConfig,
  KitPattern,
} from '../types/game';
import { checkProfanity } from '../data/profanityFilter';
import {
  CREST_PATTERNS_META,
  CREST_SHAPES_META,
  CREST_SYMBOLS_META,
  CrestSvg,
  HARMONIOUS_PALETTES,
  renderCrestSymbol,
} from './CrestSvg';
import { KitSvg } from './KitSvg';

interface TeamBuilderProps {
  club: Club;
  roomName: string;
  isFirstSetup?: boolean;
  onSaveTeam: (
    name: string,
    shortName: string,
    tag: string,
    crest: CrestConfig,
    kits: KitConfig
  ) => void;
}

type CrestEditorTab = 'shape' | 'symbol' | 'colors' | 'pattern' | 'tag';

const BORDER_STYLES: { id: CrestBorderStyle; label: string }[] = [
  { id: 'double', label: 'Dupla (Pro)' },
  { id: 'single', label: 'Simples' },
  { id: 'thick', label: 'Grossa' },
  { id: 'glow', label: 'Brilho Duplo' },
];

const KIT_PATTERNS: { id: KitPattern; label: string }[] = [
  { id: 'solid', label: 'Lisa' },
  { id: 'stripes', label: 'Listrada' },
  { id: 'hoops', label: 'Faixas Horiz.' },
  { id: 'sash', label: 'Faixa Diag.' },
  { id: 'half', label: 'Metades' },
  { id: 'sleeves', label: 'Mangas Color.' },
  { id: 'collarSleeves', label: 'Gola & Mangas' },
  { id: 'checkered', label: 'Xadrez' },
];

const COLOR_SWATCHES = [
  '#16A34A', '#15803D', '#052E16', '#DC2626', '#991B1B', '#1D4ED8',
  '#0C4A6E', '#0284C7', '#F59E0B', '#EA580C', '#7C3AED', '#4F46E5',
  '#DB2777', '#0F172A', '#334155', '#64748B', '#F8FAFC', '#FACC15',
];

export const TeamBuilder: React.FC<TeamBuilderProps> = ({
  club,
  roomName,
  isFirstSetup = true,
  onSaveTeam,
}) => {
  const [name, setName] = useState(club.name);
  const [shortName, setShortName] = useState(club.shortName);
  const [tag, setTag] = useState(club.tag);
  const [crest, setCrest] = useState<CrestConfig>({
    ...club.crest,
    borderStyle: club.crest.borderStyle || 'double',
    showTag: club.crest.showTag ?? true,
  });
  const [kits, setKits] = useState<KitConfig>(club.kits);
  const [crestTab, setCrestTab] = useState<CrestEditorTab>('shape');
  const [activeKitTab, setActiveKitTab] = useState<'home' | 'away'>('home');
  const [symbolSearch, setSymbolSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const cleanTagPreview = (tag || 'CHA').toUpperCase().slice(0, 3);

  const handleRandomCrest = () => {
    const randShape = CREST_SHAPES_META[Math.floor(Math.random() * CREST_SHAPES_META.length)].id;
    const randPattern =
      CREST_PATTERNS_META[Math.floor(Math.random() * CREST_PATTERNS_META.length)].id;
    const randSymbol =
      CREST_SYMBOLS_META[Math.floor(Math.random() * CREST_SYMBOLS_META.length)].id;
    const palette =
      HARMONIOUS_PALETTES[Math.floor(Math.random() * HARMONIOUS_PALETTES.length)];

    setCrest({
      shape: randShape,
      pattern: randPattern,
      symbol: randSymbol,
      primaryColor: palette.primaryColor,
      secondaryColor: palette.secondaryColor,
      accentColor: palette.accentColor,
      borderStyle: 'double',
      showTag: crest.showTag ?? true,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nCheck = checkProfanity(name);
    if (!nCheck.valid) {
      setErrorMsg(`Nome do time: ${nCheck.reason}`);
      return;
    }
    const sCheck = checkProfanity(shortName);
    if (!sCheck.valid) {
      setErrorMsg(`Nome do clube: ${sCheck.reason}`);
      return;
    }
    const cleanTag = tag.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (cleanTag.length !== 3) {
      setErrorMsg('A sigla deve conter exatamente 3 letras ou números (ex: CHA).');
      return;
    }
    const tCheck = checkProfanity(cleanTag);
    if (!tCheck.valid) {
      setErrorMsg(`Sigla: ${tCheck.reason}`);
      return;
    }

    setErrorMsg('');
    onSaveTeam(name.trim(), shortName.trim().toUpperCase(), cleanTag, crest, kits);
  };

  const currentKit = activeKitTab === 'home' ? kits.home : kits.away;
  const updateCurrentKit = (patch: Partial<KitConfig['home']>) => {
    setKits((prev) => ({
      ...prev,
      [activeKitTab]: { ...prev[activeKitTab], ...patch },
    }));
  };

  const filteredSymbols = CREST_SYMBOLS_META.filter((s) =>
    s.label.toLowerCase().includes(symbolSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-screen-in">
      {/* 3-Step Flow Progress Header */}
      {isFirstSetup && (
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-lg font-extrabold text-emerald-700 font-display">CopaManager</span>
            <span className="text-xs font-semibold text-slate-400">· {roomName}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
            <div className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-6 h-6 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-700 flex items-center justify-center">
                <Check className="w-3.5 h-3.5" />
              </span>
              <span>Acesso</span>
            </div>
            <span className="w-5 h-0.5 bg-emerald-500" />
            <div className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-mono text-xs">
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
      )}

      {/* TOP LIVE PREVIEW BANNER: Large Crest + Both Uniforms + Name & Table Tag */}
      <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Crest + Club Info + How it looks in the League Table */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-50 to-slate-50 border border-emerald-200 shrink-0">
              <CrestSvg crest={crest} tag={cleanTagPreview} size={138} />
            </div>

            <div className="space-y-3 min-w-0 flex-1">
              <div>
                <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                  Prévia ao Vivo · {roomName}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
                  {name || 'Nome do Time'}
                </h1>
                <p className="text-sm font-mono font-bold text-slate-500 mt-0.5">
                  {(shortName || 'CLUBE').toUpperCase()} · {cleanTagPreview}
                </p>
              </div>

              {/* Live Table Row Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 max-w-md mx-auto sm:mx-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-mono font-extrabold text-emerald-700">1º</span>
                  <CrestSvg crest={crest} tag={cleanTagPreview} size={28} />
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {(shortName || 'CLUBE').toUpperCase()}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-400">
                    ({cleanTagPreview})
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-500 shrink-0">
                  Prévia na Tabela
                </span>
              </div>
            </div>
          </div>

          {/* Uniforms Live Preview + Randomize Button */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end gap-3">
            <div className="w-full flex items-center justify-around bg-slate-50 border border-slate-200 rounded-2xl py-4 px-4">
              <KitSvg kit={kits.home} crest={crest} size={118} label="Camisa 1" />
              <KitSvg kit={kits.away} crest={crest} size={118} label="Camisa 2" />
            </div>
            <button
              type="button"
              onClick={handleRandomCrest}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Shuffle className="w-4 h-4" />
              <span>Sugerir Escudo Aleatório</span>
            </button>
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Club Names + Tabbed Crest Studio */}
        <div className="lg:col-span-7 space-y-6">
          {/* Names & Tag */}
          <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">Dados do Time</h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-12">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Nome do Time
                </label>
                <input
                  type="text"
                  maxLength={36}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Champions Futebol Clube"
                  className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-8">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Nome do Clube (Tabela)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  placeholder="Ex: CHAMPIONS"
                  className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-base font-bold text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Sigla (3 letras)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={tag}
                  onChange={(e) => setTag(e.target.value.toUpperCase())}
                  placeholder="CHA"
                  className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-base font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Tabbed Crest Studio with Visual SVG Thumbnails */}
          <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-600" />
                <span>Editor de Escudo</span>
              </h2>
            </div>

            {/* 5 Clear Tabs: Formato, Símbolo, Cores, Padrão, Sigla */}
            <div className="grid grid-cols-5 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
              {[
                { id: 'shape' as const, label: 'Formato', icon: Shield },
                { id: 'symbol' as const, label: 'Símbolo', icon: Sparkles },
                { id: 'colors' as const, label: 'Cores', icon: Palette },
                { id: 'pattern' as const, label: 'Padrão', icon: Grid },
                { id: 'tag' as const, label: 'Sigla', icon: Type },
              ].map((t) => {
                const Icon = t.icon;
                const active = crestTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCrestTab(t.id)}
                    className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition-all ${
                      active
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

            {/* TAB 1: FORMATO (21 Shapes with Visual SVG Thumbnails) */}
            {crestTab === 'shape' && (
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {CREST_SHAPES_META.map((s) => {
                  const active = crest.shape === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setCrest({ ...crest, shape: s.id })}
                      className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                        active
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/30'
                          : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      <CrestSvg
                        crest={{ ...crest, shape: s.id, showTag: false }}
                        size={42}
                      />
                      <span className="text-[11px] font-bold text-slate-700 leading-tight text-center truncate w-full">
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB 2: SÍMBOLO (42 Vector Symbols with Visual SVG Thumbnails) */}
            {crestTab === 'symbol' && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={symbolSearch}
                  onChange={(e) => setSymbolSearch(e.target.value)}
                  placeholder="Buscar símbolo (ex: leão, águia, estrela)..."
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-2 max-h-64 overflow-y-auto pr-1">
                  {filteredSymbols.map((sym) => {
                    const active = crest.symbol === sym.id;
                    return (
                      <button
                        key={sym.id}
                        type="button"
                        onClick={() => setCrest({ ...crest, symbol: sym.id })}
                        className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/30'
                            : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center">
                          <svg viewBox="0 0 100 100" className="w-9 h-9">
                            {renderCrestSymbol(sym.id, crest.accentColor)}
                          </svg>
                        </div>
                        <span className="text-[10px] font-bold text-slate-700 truncate w-full text-center">
                          {sym.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: CORES (Harmonious Palettes + Custom Swatches) */}
            {crestTab === 'colors' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-2">
                    Paletas Prontas Harmônicas
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {HARMONIOUS_PALETTES.map((pal) => (
                      <button
                        key={pal.name}
                        type="button"
                        onClick={() =>
                          setCrest({
                            ...crest,
                            primaryColor: pal.primaryColor,
                            secondaryColor: pal.secondaryColor,
                            accentColor: pal.accentColor,
                          })
                        }
                        className="p-2.5 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 text-left space-y-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="w-5 h-5 rounded-full border border-slate-300"
                            style={{ backgroundColor: pal.primaryColor }}
                          />
                          <span
                            className="w-5 h-5 rounded-full border border-slate-300"
                            style={{ backgroundColor: pal.secondaryColor }}
                          />
                          <span
                            className="w-5 h-5 rounded-full border border-slate-300"
                            style={{ backgroundColor: pal.accentColor }}
                          />
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">
                          {pal.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
                  {[
                    {
                      label: 'Cor Principal',
                      val: crest.primaryColor,
                      set: (c: string) => setCrest({ ...crest, primaryColor: c }),
                    },
                    {
                      label: 'Cor Secundária',
                      val: crest.secondaryColor,
                      set: (c: string) => setCrest({ ...crest, secondaryColor: c }),
                    },
                    {
                      label: 'Símbolo e Borda',
                      val: crest.accentColor,
                      set: (c: string) => setCrest({ ...crest, accentColor: c }),
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-bold text-slate-700">{item.label}</label>
                        <input
                          type="color"
                          value={item.val}
                          onChange={(e) => item.set(e.target.value)}
                          className="w-6 h-6 rounded cursor-pointer border-0"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_SWATCHES.map((c) => (
                          <button
                            key={`${item.label}-${c}`}
                            type="button"
                            onClick={() => item.set(c)}
                            className={`w-6 h-6 rounded-lg border ${
                              item.val === c
                                ? 'border-slate-900 ring-2 ring-emerald-500 scale-110'
                                : 'border-slate-300'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: PADRÃO (9 Patterns with Mini Crest Previews + Contour Styles) */}
            {crestTab === 'pattern' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-2">
                    Padrão Interno do Escudo
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {CREST_PATTERNS_META.map((p) => {
                      const active = crest.pattern === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setCrest({ ...crest, pattern: p.id })}
                          className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                            active
                              ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/30'
                              : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          <CrestSvg
                            crest={{ ...crest, pattern: p.id, showTag: false }}
                            size={40}
                          />
                          <span className="text-[11px] font-bold text-slate-700">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <label className="block text-xs font-extrabold text-slate-700 mb-2">
                    Acabamento de Contorno
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {BORDER_STYLES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setCrest({ ...crest, borderStyle: b.id })}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          (crest.borderStyle || 'double') === b.id
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SIGLA */}
            {crestTab === 'tag' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-sm font-bold text-slate-900">Exibir sigla no escudo</div>
                    <div className="text-xs text-slate-500">
                      Faixa atlética com as 3 letras do clube na parte inferior do brasão.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={crest.showTag ?? true}
                    onChange={(e) => setCrest({ ...crest, showTag: e.target.checked })}
                    className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Sigla de 3 Letras
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={tag}
                    onChange={(e) => setTag(e.target.value.toUpperCase())}
                    placeholder="CHA"
                    className="w-40 min-h-[48px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-lg font-mono font-extrabold text-slate-900 uppercase text-center focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Uniform Customizer + Big "Entrar no jogo" Button */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shirt className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-extrabold text-slate-900">Uniforme do Time</h2>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveKitTab('home')}
                  className={`min-h-[38px] px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                    activeKitTab === 'home'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Camisa 1
                </button>
                <button
                  type="button"
                  onClick={() => setActiveKitTab('away')}
                  className={`min-h-[38px] px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                    activeKitTab === 'away'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Camisa 2
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Estilo da Camisa ({activeKitTab === 'home' ? '1' : '2'})
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {KIT_PATTERNS.map((kp) => (
                  <button
                    key={kp.id}
                    type="button"
                    onClick={() => updateCurrentKit({ pattern: kp.id })}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      currentKit.pattern === kp.id
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {kp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Cor da Camisa</label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.slice(0, 12).concat(['#0F172A', '#F8FAFC']).map((c) => (
                    <button
                      key={`kp-${c}`}
                      type="button"
                      onClick={() => updateCurrentKit({ primaryColor: c })}
                      className={`w-6 h-6 rounded-lg border ${
                        currentKit.primaryColor === c
                          ? 'border-slate-900 ring-2 ring-emerald-500 scale-110'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Detalhe / Mangas
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.slice(0, 12).concat(['#0F172A', '#F8FAFC']).map((c) => (
                    <button
                      key={`ks-${c}`}
                      type="button"
                      onClick={() => updateCurrentKit({ secondaryColor: c })}
                      className={`w-6 h-6 rounded-lg border ${
                        currentKit.secondaryColor === c
                          ? 'border-slate-900 ring-2 ring-emerald-500 scale-110'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Calção</label>
                <div className="flex flex-wrap gap-1.5">
                  {['#0F172A', '#F8FAFC', '#16A34A', '#DC2626', '#1D4ED8', '#F59E0B'].map((c) => (
                    <button
                      key={`ksh-${c}`}
                      type="button"
                      onClick={() => updateCurrentKit({ shortsColor: c })}
                      className={`w-6 h-6 rounded-lg border ${
                        currentKit.shortsColor === c
                          ? 'border-slate-900 ring-2 ring-emerald-500 scale-110'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Meiões</label>
                <div className="flex flex-wrap gap-1.5">
                  {['#16A34A', '#0F172A', '#F8FAFC', '#DC2626', '#1D4ED8', '#F59E0B'].map((c) => (
                    <button
                      key={`kso-${c}`}
                      type="button"
                      onClick={() => updateCurrentKit({ socksColor: c })}
                      className={`w-6 h-6 rounded-lg border ${
                        currentKit.socksColor === c
                          ? 'border-slate-900 ring-2 ring-emerald-500 scale-110'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {errorMsg && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[58px] py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-extrabold flex items-center justify-center gap-2.5 shadow-md transition-all active:scale-[0.98]"
          >
            <span>Entrar no jogo</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};
