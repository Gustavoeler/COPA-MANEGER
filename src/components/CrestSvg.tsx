import React, { useId } from 'react';
import { CrestConfig, CrestPattern, CrestShape, CrestSymbol } from '../types/game';

interface CrestSvgProps {
  crest: CrestConfig;
  tag?: string;
  size?: number;
  className?: string;
}

export const CREST_SHAPES_META: { id: CrestShape; label: string }[] = [
  { id: 'classic', label: 'Clássico' },
  { id: 'modern', label: 'Moderno' },
  { id: 'royal', label: 'Brasão Real' },
  { id: 'circle', label: 'Redondo' },
  { id: 'diamond', label: 'Losango' },
  { id: 'hex', label: 'Hexagonal' },
  { id: 'rounded', label: 'Suíço' },
  { id: 'retro', label: 'Retrô' },
  { id: 'banner', label: 'Flâmula' },
  { id: 'chalice', label: 'Cálice' },
  { id: 'oval', label: 'Oval' },
  { id: 'vanguard', label: 'Vanguard' },
  { id: 'armor', label: 'Armadura' },
  { id: 'pointed', label: 'Pontiagudo' },
  { id: 'pentagon', label: 'Pentágono' },
  { id: 'octagonal', label: 'Octogonal' },
  { id: 'winged', label: 'Alado' },
  { id: 'kite', label: 'Pipa' },
  { id: 'crest2', label: 'Brasão Duplo' },
  { id: 'heraldic', label: 'Heráldico' },
  { id: 'spade', label: 'Ás' },
];

export const CREST_PATTERNS_META: { id: CrestPattern; label: string }[] = [
  { id: 'solid', label: 'Liso' },
  { id: 'vertical', label: 'Verticais' },
  { id: 'horizontal', label: 'Horizontais' },
  { id: 'diagonal', label: 'Diagonais' },
  { id: 'sash', label: 'Faixa' },
  { id: 'half', label: 'Metades' },
  { id: 'quarters', label: 'Quartos' },
  { id: 'checkered', label: 'Xadrez' },
  { id: 'chevron', label: 'V / Divisa' },
];

export const HARMONIOUS_PALETTES: {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}[] = [
  { name: 'Verdão Real', primaryColor: '#15803D', secondaryColor: '#052E16', accentColor: '#FACC15' },
  { name: 'Esmeralda & Branco', primaryColor: '#16A34A', secondaryColor: '#F8FAFC', accentColor: '#0F172A' },
  { name: 'Rubro-Negro', primaryColor: '#DC2626', secondaryColor: '#0F172A', accentColor: '#F8FAFC' },
  { name: 'Celeste Ouro', primaryColor: '#1D4ED8', secondaryColor: '#0F172A', accentColor: '#FBBF24' },
  { name: 'Alvinegro Clássico', primaryColor: '#0F172A', secondaryColor: '#F8FAFC', accentColor: '#16A34A' },
  { name: 'Tricolor Nobre', primaryColor: '#991B1B', secondaryColor: '#1E293B', accentColor: '#FDE047' },
  { name: 'Ouro & Ébano', primaryColor: '#18181B', secondaryColor: '#B45309', accentColor: '#FDE047' },
  { name: 'Marinho & Gelo', primaryColor: '#0C4A6E', secondaryColor: '#38BDF8', accentColor: '#F8FAFC' },
];

export const CREST_SYMBOLS_META: { id: CrestSymbol; label: string }[] = [
  { id: 'lion', label: 'Leão' },
  { id: 'eagle', label: 'Águia' },
  { id: 'shark', label: 'Tubarão' },
  { id: 'wolf', label: 'Lobo' },
  { id: 'dragon', label: 'Dragão' },
  { id: 'bull', label: 'Touro' },
  { id: 'panther', label: 'Pantera' },
  { id: 'falcon', label: 'Falcão' },
  { id: 'bear', label: 'Urso' },
  { id: 'cobra', label: 'Cobra' },
  { id: 'horse', label: 'Cavalo' },
  { id: 'phoenix', label: 'Fênix' },
  { id: 'tiger', label: 'Tigre' },
  { id: 'star', label: 'Estrela' },
  { id: 'stars3', label: '3 Estrelas' },
  { id: 'crown', label: 'Coroa' },
  { id: 'sword', label: 'Espada' },
  { id: 'swords', label: '2 Espadas' },
  { id: 'ball', label: 'Bola' },
  { id: 'bolt', label: 'Raio' },
  { id: 'flame', label: 'Chama' },
  { id: 'anchor', label: 'Âncora' },
  { id: 'trophy', label: 'Troféu' },
  { id: 'shield', label: 'Escudo' },
  { id: 'trident', label: 'Tridente' },
  { id: 'cross', label: 'Cruz' },
  { id: 'sun', label: 'Sol' },
  { id: 'moon', label: 'Lua' },
  { id: 'wings', label: 'Asas' },
  { id: 'arrow', label: 'Flecha' },
  { id: 'hammer', label: 'Martelo' },
  { id: 'key', label: 'Chave' },
  { id: 'clover', label: 'Trevo' },
  { id: 'diamondGem', label: 'Diamante' },
  { id: 'compass', label: 'Bússola' },
  { id: 'tower', label: 'Torre' },
  { id: 'ship', label: 'Caravela' },
  { id: 'mountain', label: 'Montanha' },
  { id: 'target', label: 'Alvo' },
  { id: 'boot', label: 'Chuteira' },
  { id: 'glove', label: 'Luva' },
  { id: 'whistle', label: 'Apito' },
];

export function getShapePath(shape: CrestShape): string {
  switch (shape) {
    case 'classic':
      return 'M15,12 L85,12 L85,51 C85,73 66,85 50,92 C34,85 15,73 15,51 Z';
    case 'modern':
      return 'M16,16 L50,8 L84,16 L81,56 C78,74 63,85 50,92 C37,85 22,74 19,56 Z';
    case 'royal':
      return 'M16,18 L34,11 L50,17 L66,11 L84,18 L82,55 C79,74 63,85 50,92 C37,85 21,74 18,55 Z';
    case 'circle':
      return 'M50,8 A42,42 0 1,1 49.99,8 Z';
    case 'diamond':
      return 'M50,7 L89,50 L50,93 L11,50 Z';
    case 'hex':
      return 'M50,8 L86,28 L86,68 L50,92 L14,68 L14,28 Z';
    case 'rounded':
      return 'M18,14 Q50,9 82,14 L82,55 C82,74 65,86 50,92 C35,86 18,74 18,55 Z';
    case 'retro':
      return 'M20,14 Q50,22 80,14 L84,48 C82,73 66,85 50,92 C34,85 18,73 16,48 Z';
    case 'banner':
      return 'M17,11 L83,11 L83,72 L50,91 L17,72 Z';
    case 'chalice':
      return 'M15,13 L85,13 L75,49 C70,69 61,84 50,92 C39,84 30,69 25,49 Z';
    case 'oval':
      return 'M50,8 C74,8 86,26 86,50 C86,74 74,92 50,92 C26,92 14,74 14,50 C14,26 26,8 50,8 Z';
    case 'vanguard':
      return 'M14,19 L50,8 L86,19 L74,73 L50,92 L26,73 Z';
    case 'armor':
      return 'M22,11 L78,11 L87,28 L76,68 L50,92 L24,68 L13,28 Z';
    case 'pointed':
      return 'M18,10 L82,10 L85,45 L50,93 L15,45 Z';
    case 'pentagon':
      return 'M50,8 L89,37 L74,87 L26,87 L11,37 Z';
    case 'octagonal':
      return 'M33,10 L67,10 L88,31 L88,65 L67,89 L33,89 L12,65 L12,31 Z';
    case 'winged':
      return 'M12,21 L34,15 L50,9 L66,15 L88,21 L79,59 L50,92 L21,59 Z';
    case 'kite':
      return 'M50,8 L84,35 L50,93 L16,35 Z';
    case 'crest2':
      return 'M16,14 Q50,7 84,14 L81,56 C77,74 63,85 50,92 C37,85 23,74 19,56 Z';
    case 'heraldic':
      return 'M16,13 L37,13 L50,21 L63,13 L84,13 L81,57 C77,74 63,85 50,92 C37,85 23,74 19,57 Z';
    case 'spade':
      return 'M50,8 C72,23 86,42 82,61 C78,75 64,84 50,92 C36,84 22,75 18,61 C14,42 28,23 50,8 Z';
  }
}

export function renderCrestSymbol(symbol: CrestSymbol, color: string) {
  const detailDark = '#0F172A';
  const detailLight = '#FFFFFF';
  switch (symbol) {
    case 'lion':
      return (
        <g>
          {/* Mane */}
          <path
            d="M50,23 L56,27 L63,25 L65,32 L71,36 L68,43 L71,50 L65,55 L64,62 L56,62 L50,67 L44,62 L36,62 L35,55 L29,50 L32,43 L29,36 L35,32 L37,25 L44,27 Z"
            fill={color}
          />
          {/* Face Plate */}
          <path
            d="M40,37 C40,33 60,33 60,37 L58,52 C56,57 53,59 50,59 C47,59 44,57 42,52 Z"
            fill={detailDark}
            fillOpacity="0.32"
          />
          <circle cx="44" cy="43" r="2.1" fill={detailLight} />
          <circle cx="56" cy="43" r="2.1" fill={detailLight} />
          <polygon points="50,47 46.5,51 53.5,51" fill={color} />
          <path d="M45,54 Q50,57 55,54" stroke={detailLight} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'eagle':
      return (
        <g fill={color}>
          <path d="M50,23 L54,31 L77,26 L68,38 L74,44 L61,46 L65,54 L54,53 L50,68 L46,53 L35,54 L39,46 L26,44 L32,38 L23,26 L46,31 Z" />
          <path d="M47,33 L53,33 L50,49 Z" fill={detailDark} fillOpacity="0.35" />
          <circle cx="50" cy="30" r="2" fill={detailLight} />
        </g>
      );
    case 'shark':
      return (
        <g fill={color}>
          <path d="M24,54 C30,38 45,28 63,27 L58,36 L76,44 C68,54 55,58 39,57 L30,66 L32,57 Z" />
          <path d="M42,46 C50,48 60,48 69,45" stroke={detailDark} strokeOpacity="0.55" strokeWidth="2.2" fill="none" />
          <circle cx="62" cy="40" r="1.8" fill={detailLight} />
        </g>
      );
    case 'wolf':
      return (
        <g fill={color}>
          <path d="M33,24 L43,33 L57,33 L67,24 L70,45 L50,68 L30,45 Z" />
          <polygon points="50,35 58,45 50,62 42,45" fill={detailDark} fillOpacity="0.28" />
          <polygon points="40,42 46,44 42,47" fill={detailLight} />
          <polygon points="60,42 54,44 58,47" fill={detailLight} />
          <polygon points="50,55 47,58 53,58" fill={detailLight} />
        </g>
      );
    case 'dragon':
      return (
        <g fill={color}>
          <path d="M33,64 C33,50 40,45 40,37 C40,31 35,28 32,24 C42,22 52,25 56,33 C63,31 70,34 72,40 C64,41 61,45 63,51 C67,56 64,64 55,67 L44,60 Z" />
          <path d="M48,34 L55,27 L57,35 Z" fill={detailLight} fillOpacity="0.7" />
          <circle cx="57" cy="37" r="1.6" fill={detailDark} />
        </g>
      );
    case 'bull':
      return (
        <g fill={color}>
          <path d="M24,25 C28,34 35,36 40,36 L60,36 C65,36 72,34 76,25 C78,36 71,43 65,45 L58,64 L42,64 L35,45 C29,43 22,36 24,25 Z" />
          <circle cx="50" cy="60" r="4.5" fill="none" stroke={detailLight} strokeWidth="2.2" />
          <circle cx="43" cy="44" r="1.8" fill={detailDark} />
          <circle cx="57" cy="44" r="1.8" fill={detailDark} />
        </g>
      );
    case 'panther':
      return (
        <g fill={color}>
          <path d="M32,28 L42,34 L58,34 L68,28 L66,49 L50,67 L34,49 Z" />
          <polygon points="40,43 46,45 41,48" fill={detailLight} />
          <polygon points="60,43 54,45 59,48" fill={detailLight} />
          <path d="M45,54 L50,57 L55,54" stroke={detailDark} strokeWidth="2" fill="none" />
        </g>
      );
    case 'falcon':
      return (
        <g fill={color}>
          <path d="M22,35 L43,37 L50,24 L57,37 L78,35 L62,49 L50,69 L38,49 Z" />
          <polygon points="50,31 55,44 50,59 45,44" fill={detailDark} fillOpacity="0.28" />
        </g>
      );
    case 'bear':
      return (
        <g fill={color}>
          <circle cx="36" cy="32" r="5.5" />
          <circle cx="64" cy="32" r="5.5" />
          <path d="M33,44 C33,33 67,33 67,44 C67,58 58,66 50,66 C42,66 33,58 33,44 Z" />
          <ellipse cx="50" cy="54" rx="7" ry="5.5" fill={detailDark} fillOpacity="0.35" />
          <circle cx="43" cy="44" r="2" fill={detailLight} />
          <circle cx="57" cy="44" r="2" fill={detailLight} />
          <polygon points="50,51 47,54 53,54" fill={detailLight} />
        </g>
      );
    case 'cobra':
      return (
        <g fill={color}>
          <path d="M44,67 C34,64 33,55 41,51 C51,46 39,38 41,30 C44,24 57,24 59,32 C61,40 48,45 56,53 C63,59 56,67 44,67 Z" />
          <path d="M36,33 C40,26 60,26 64,33 C62,41 56,43 50,43 C44,43 38,41 36,33 Z" />
          <circle cx="46" cy="33" r="1.7" fill={detailDark} />
          <circle cx="54" cy="33" r="1.7" fill={detailDark} />
        </g>
      );
    case 'horse':
      return (
        <g fill={color}>
          <path d="M40,67 L40,48 L30,45 L35,32 L48,24 L60,28 L57,41 L66,52 L59,67 Z" />
          <path d="M48,24 L37,33 L42,36 Z" fill={detailLight} fillOpacity="0.45" />
          <circle cx="52" cy="34" r="1.8" fill={detailDark} />
        </g>
      );
    case 'phoenix':
      return (
        <g fill={color}>
          <path d="M50,22 L56,33 L77,26 L65,45 L74,56 L55,54 L50,69 L45,54 L26,56 L35,45 L23,26 L44,33 Z" />
          <path d="M50,28 L54,43 L50,58 L46,43 Z" fill={detailLight} fillOpacity="0.4" />
        </g>
      );
    case 'tiger':
      return (
        <g fill={color}>
          <path d="M31,32 L42,30 L50,36 L58,30 L69,32 L65,56 L50,67 L35,56 Z" />
          <rect x="37" y="40" width="7" height="2.6" rx="1" fill={detailDark} />
          <rect x="56" y="40" width="7" height="2.6" rx="1" fill={detailDark} />
          <rect x="46" y="37" width="8" height="2.4" rx="1" fill={detailDark} />
          <circle cx="43" cy="46" r="1.9" fill={detailLight} />
          <circle cx="57" cy="46" r="1.9" fill={detailLight} />
        </g>
      );
    case 'star':
      return (
        <g>
          <polygon
            points="50,23 56.5,40 75,40 60,51 65.5,68 50,57.5 34.5,68 40,51 25,40 43.5,40"
            fill={color}
          />
          <polygon
            points="50,23 50,48 65.5,68 60,51 75,40 56.5,40"
            fill={detailLight}
            fillOpacity="0.22"
          />
        </g>
      );
    case 'stars3':
      return (
        <g fill={color}>
          <polygon points="50,22 53.5,31 63,31 55.5,36.5 58,45.5 50,40 42,45.5 44.5,36.5 37,31 46.5,31" />
          <polygon points="34,43 37,50 45,50 38.5,54.5 41,62 34,57.5 27,62 29.5,54.5 23,50 31,50" />
          <polygon points="66,43 69,50 77,50 70.5,54.5 73,62 66,57.5 59,62 61.5,54.5 55,50 63,50" />
        </g>
      );
    case 'crown':
      return (
        <g fill={color}>
          <path d="M27,59 L31,34 L43,45 L50,26 L57,45 L69,34 L73,59 Z" />
          <rect x="27" y="62" width="46" height="5.5" rx="2" />
          <circle cx="31" cy="32" r="2.5" fill={detailLight} />
          <circle cx="50" cy="24" r="3" fill={detailLight} />
          <circle cx="69" cy="32" r="2.5" fill={detailLight} />
        </g>
      );
    case 'sword':
      return (
        <g fill={color}>
          <path d="M50,21 L54.5,31 L54,53 L64,53 L64,57.5 L53,57.5 L53,68 L47,68 L47,57.5 L36,57.5 L36,53 L46,53 L45.5,31 Z" />
          <line x1="50" y1="25" x2="50" y2="52" stroke={detailDark} strokeOpacity="0.4" strokeWidth="1.5" />
        </g>
      );
    case 'swords':
      return (
        <g stroke={color} strokeWidth="4.4" strokeLinecap="round">
          <line x1="32" y1="64" x2="68" y2="28" />
          <line x1="68" y1="64" x2="32" y2="28" />
          <line x1="31" y1="53" x2="42" y2="64" />
          <line x1="69" y1="53" x2="58" y2="64" />
        </g>
      );
    case 'ball':
      return (
        <g>
          <circle cx="50" cy="47" r="18" fill={color} />
          <polygon points="50,38 57,43 54.5,52 45.5,52 43,43" fill={detailDark} />
          <path
            d="M50,38 L50,29 M57,43 L66,40 M54.5,52 L60,61 M45.5,52 L40,61 M43,43 L34,40"
            stroke={detailDark}
            strokeWidth="1.8"
          />
          <circle cx="50" cy="47" r="18" fill="none" stroke={detailLight} strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      );
    case 'bolt':
      return (
        <g>
          <polygon points="55,22 33,50 47,50 42,72 67,43 53,43" fill={color} />
          <polygon points="55,22 48,43 53,43 47,50 42,72 67,43 53,43" fill={detailLight} fillOpacity="0.2" />
        </g>
      );
    case 'flame':
      return (
        <g>
          <path
            d="M52,23 C62,33 68,44 65,55 C63,64 56,69 50,69 C40,69 34,61 35,51 C36,43 42,38 46,33 C46,40 49,42 51,38 C53,34 52,28 52,23 Z"
            fill={color}
          />
          <path
            d="M50,43 C55,48 57,54 55,60 C53,64 47,64 45,59 C44,54 47,48 50,43 Z"
            fill={detailLight}
            fillOpacity="0.45"
          />
        </g>
      );
    case 'anchor':
      return (
        <g stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="31" r="4.5" />
          <line x1="50" y1="36" x2="50" y2="67" />
          <line x1="38" y1="43" x2="62" y2="43" />
          <path d="M32,55 C35,64 42,68 50,68 C58,68 65,64 68,55" />
          <polyline points="29,57 32,53 36,56" />
          <polyline points="71,57 68,53 64,56" />
        </g>
      );
    case 'trophy':
      return (
        <g fill={color}>
          <path d="M35,28 L65,28 L62,46 C60,53 56,57 50,57 C44,57 40,53 38,46 Z" />
          <path d="M35,32 C29,32 28,42 36,44 M65,32 C71,32 72,42 64,44" fill="none" stroke={color} strokeWidth="3" />
          <rect x="47" y="56" width="6" height="8" />
          <rect x="38" y="64" width="24" height="5" rx="1.5" />
        </g>
      );
    case 'shield':
      return (
        <g>
          <path
            d="M33,28 L67,28 L67,49 C67,61 50,70 50,70 C50,70 33,61 33,49 Z"
            fill="none"
            stroke={color}
            strokeWidth="4.8"
            strokeLinejoin="round"
          />
          <path d="M50,33 L61,33 L61,48 C61,56 50,63 50,63 Z" fill={color} fillOpacity="0.45" />
        </g>
      );
    case 'trident':
      return (
        <g stroke={color} strokeWidth="3.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="50" y1="24" x2="50" y2="69" />
          <path d="M36,28 L36,43 C36,48 43,50 50,50 C57,50 64,48 64,43 L64,28" />
          <polyline points="46,28 50,22 54,28" />
        </g>
      );
    case 'cross':
      return (
        <g>
          <path
            d="M44,25 L56,25 L56,41 L72,41 L72,53 L56,53 L56,69 L44,69 L44,53 L28,53 L28,41 L44,41 Z"
            fill={color}
          />
          <path
            d="M46,27 L54,27 L54,43 L70,43 L70,51 L54,51 L54,67 L46,67 L46,51 L30,51 L30,43 L46,43 Z"
            fill="none"
            stroke={detailLight}
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
        </g>
      );
    case 'sun':
      return (
        <g fill={color}>
          <circle cx="50" cy="47" r="10.5" />
          <path d="M50,23 L53,33 L47,33 Z M50,71 L53,61 L47,61 Z M26,47 L36,44 L36,50 Z M74,47 L64,44 L64,50 Z M33,30 L41,35 L37,39 Z M67,64 L59,59 L63,55 Z M67,30 L63,39 L59,35 Z M33,64 L37,55 L41,59 Z" />
        </g>
      );
    case 'moon':
      return (
        <path
          d="M56,26 C44,28 36,38 37,50 C38,61 47,69 59,68 C48,65 44,55 45,45 C46,37 50,30 56,26 Z"
          fill={color}
        />
      );
    case 'wings':
      return (
        <g fill={color}>
          <path d="M21,32 L44,43 L44,60 L25,47 Z M79,32 L56,43 L56,60 L75,47 Z" />
          <path d="M50,32 L55,47 L50,64 L45,47 Z" />
        </g>
      );
    case 'arrow':
      return (
        <path
          d="M50,23 L64,42 L54.5,42 L54.5,69 L45.5,69 L45.5,42 L36,42 Z"
          fill={color}
        />
      );
    case 'hammer':
      return (
        <g fill={color}>
          <rect x="32" y="29" width="36" height="13" rx="2.5" />
          <rect x="46" y="42" width="8" height="26" rx="2" />
        </g>
      );
    case 'key':
      return (
        <g fill="none" stroke={color} strokeWidth="4" strokeLinecap="round">
          <circle cx="39" cy="47" r="8" />
          <line x1="47" y1="47" x2="71" y2="47" />
          <line x1="62" y1="47" x2="62" y2="56" />
          <line x1="69" y1="47" x2="69" y2="56" />
        </g>
      );
    case 'clover':
      return (
        <g fill={color}>
          <circle cx="50" cy="35" r="8" />
          <circle cx="38" cy="47" r="8" />
          <circle cx="62" cy="47" r="8" />
          <path d="M48,49 L52,49 L53,68 L47,68 Z" />
        </g>
      );
    case 'diamondGem':
      return (
        <g>
          <polygon points="35,31 65,31 74,43 50,69 26,43" fill={color} />
          <polygon points="35,31 50,31 56,43 50,69 44,43" fill={detailLight} fillOpacity="0.26" />
          <line x1="26" y1="43" x2="74" y2="43" stroke={detailDark} strokeOpacity="0.35" strokeWidth="1.5" />
        </g>
      );
    case 'compass':
      return (
        <g>
          <circle cx="50" cy="47" r="16.5" fill="none" stroke={color} strokeWidth="3" />
          <polygon points="50,28 55,47 50,66 45,47" fill={color} />
          <polygon points="50,28 55,47 45,47" fill={detailLight} fillOpacity="0.45" />
          <circle cx="50" cy="47" r="2.5" fill={detailDark} />
        </g>
      );
    case 'tower':
      return (
        <g fill={color}>
          <path d="M36,28 L42,28 L42,34 L47,34 L47,28 L53,28 L53,34 L58,34 L58,28 L64,28 L64,41 L60,44 L60,67 L40,67 L40,44 L36,41 Z" />
          <path d="M46,67 L46,57 C46,54 54,54 54,57 L54,67 Z" fill={detailDark} fillOpacity="0.45" />
        </g>
      );
    case 'ship':
      return (
        <g fill={color}>
          <path d="M48,25 L48,51 L67,46 Z M46,31 L33,49 L46,51 Z" />
          <path d="M28,54 L72,54 L64,66 L36,66 Z" />
        </g>
      );
    case 'mountain':
      return (
        <g>
          <polygon points="23,64 42,32 52,47 62,30 77,64" fill={color} />
          <polygon points="42,32 47,40 37,40" fill={detailLight} fillOpacity="0.7" />
          <polygon points="62,30 67,38 57,38" fill={detailLight} fillOpacity="0.7" />
        </g>
      );
    case 'target':
      return (
        <g fill="none" stroke={color} strokeWidth="3.5">
          <circle cx="50" cy="47" r="16.5" />
          <circle cx="50" cy="47" r="9.5" />
          <circle cx="50" cy="47" r="3.5" fill={color} />
        </g>
      );
    case 'boot':
      return (
        <g fill={color}>
          <path d="M33,33 L48,33 L50,47 L69,53 C72,54 72,61 68,62 L33,62 Z" />
          <rect x="35" y="62" width="4" height="4" />
          <rect x="48" y="62" width="4" height="4" />
          <rect x="61" y="62" width="4" height="4" />
        </g>
      );
    case 'glove':
      return (
        <path
          d="M35,46 L35,33 C35,30 39,30 39,33 L39,43 L42.5,43 L42.5,29 C42.5,26 46.5,26 46.5,29 L46.5,43 L50,43 L50,28 C50,25 54,25 54,28 L54,43 L57.5,43 L57.5,32 C57.5,29 61.5,29 61.5,32 L61.5,55 C61.5,62 56,66 48.5,66 C40.5,66 35,61 35,54 Z"
          fill={color}
        />
      );
    case 'whistle':
      return (
        <g fill={color}>
          <path d="M32,45 C32,37 40,33 49,37 L68,37 L68,45 L56,47 C56,55 50,60 44,60 C37,60 32,53 32,45 Z" />
          <circle cx="43" cy="47" r="4" fill={detailDark} fillOpacity="0.4" />
        </g>
      );
  }
}

export const CrestSvg: React.FC<CrestSvgProps> = ({
  crest,
  tag,
  size = 48,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `crest-clip-${uid}`;
  const sheenId = `crest-sheen-${uid}`;
  const shadowId = `crest-shadow-${uid}`;
  const pathD = getShapePath(crest.shape);
  const borderStyle = crest.borderStyle || 'double';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
        <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
        </linearGradient>
        <filter id={shadowId} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#0F172A" floodOpacity="0.26" />
        </filter>
      </defs>

      <g filter={`url(#${shadowId})`}>
        {/* Outer Dark Keyline */}
        <path
          d={pathD}
          fill={crest.primaryColor}
          stroke="#0F172A"
          strokeWidth="4.6"
          strokeLinejoin="round"
        />

        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="100" height="100" fill={crest.primaryColor} />

          {crest.pattern === 'vertical' && (
            <>
              <rect x="18" y="0" width="14" height="100" fill={crest.secondaryColor} />
              <rect x="43" y="0" width="14" height="100" fill={crest.secondaryColor} />
              <rect x="68" y="0" width="14" height="100" fill={crest.secondaryColor} />
            </>
          )}
          {crest.pattern === 'horizontal' && (
            <>
              <rect x="0" y="20" width="100" height="14" fill={crest.secondaryColor} />
              <rect x="0" y="46" width="100" height="14" fill={crest.secondaryColor} />
              <rect x="0" y="72" width="100" height="14" fill={crest.secondaryColor} />
            </>
          )}
          {crest.pattern === 'diagonal' && (
            <>
              <polygon points="-20,40 40,-20 55,-5 -5,55" fill={crest.secondaryColor} />
              <polygon points="-10,80 80,-10 95,5 5,95" fill={crest.secondaryColor} />
              <polygon points="25,105 105,25 120,40 40,120" fill={crest.secondaryColor} />
            </>
          )}
          {crest.pattern === 'sash' && (
            <polygon points="-10,78 78,-10 98,10 10,98" fill={crest.secondaryColor} />
          )}
          {crest.pattern === 'half' && (
            <rect x="50" y="0" width="50" height="100" fill={crest.secondaryColor} />
          )}
          {crest.pattern === 'quarters' && (
            <>
              <rect x="50" y="0" width="50" height="50" fill={crest.secondaryColor} />
              <rect x="0" y="50" width="50" height="50" fill={crest.secondaryColor} />
            </>
          )}
          {crest.pattern === 'checkered' && (
            <>
              {[0, 25, 50, 75].map((x, xi) =>
                [0, 25, 50, 75].map((y, yi) =>
                  (xi + yi) % 2 === 1 ? (
                    <rect key={`${x}-${y}`} x={x} y={y} width="25" height="25" fill={crest.secondaryColor} />
                  ) : null
                )
              )}
            </>
          )}
          {crest.pattern === 'chevron' && (
            <polygon points="0,33 50,60 100,33 100,53 50,80 0,53" fill={crest.secondaryColor} />
          )}

          {/* Dimensional Enamel Gradient Overlay */}
          <rect x="0" y="0" width="100" height="100" fill={`url(#${sheenId})`} />

          {/* Subtle Inner Crest Ring for Symbol Legibility */}
          <circle
            cx="50"
            cy={crest.showTag && tag ? 44 : 47}
            r={crest.showTag && tag ? 21 : 24}
            fill="#0F172A"
            fillOpacity="0.22"
            stroke={crest.accentColor}
            strokeOpacity="0.28"
            strokeWidth="1"
          />

          {/* Main Vector Symbol */}
          <g
            transform={
              crest.showTag && tag
                ? 'translate(50, 44) scale(0.8) translate(-50, -47)'
                : 'translate(0, 0)'
            }
          >
            {renderCrestSymbol(crest.symbol, crest.accentColor)}
          </g>

          {/* Athletic Ribbon Banner for 3-Letter Tag */}
          {crest.showTag && tag && (
            <g>
              <rect
                x="24"
                y="65"
                width="52"
                height="16.5"
                rx="4.5"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke={crest.accentColor}
                strokeWidth="1.2"
              />
              <text
                x="50"
                y="76.5"
                textAnchor="middle"
                fill={crest.accentColor}
                fontSize="10.5"
                fontWeight="800"
                letterSpacing="1.2"
                fontFamily="'JetBrains Mono', monospace"
              >
                {tag.slice(0, 3).toUpperCase()}
              </text>
            </g>
          )}
        </g>

        {/* Primary Contour Rim */}
        <path
          d={pathD}
          fill="none"
          stroke={crest.accentColor}
          strokeWidth={borderStyle === 'thick' ? '5' : borderStyle === 'glow' ? '4.2' : '3.4'}
          strokeLinejoin="round"
        />

        {/* Secondary Inner Contour Line (Pro Club Finish) */}
        {(borderStyle === 'double' || borderStyle === 'glow') && (
          <path
            d={pathD}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={borderStyle === 'glow' ? '0.75' : '0.58'}
            strokeWidth="1.4"
            strokeLinejoin="round"
            transform="translate(50,50) scale(0.89) translate(-50,-50)"
          />
        )}
      </g>
    </svg>
  );
};
