import {
  CrestConfig,
  CrestPattern,
  CrestShape,
  CrestSymbol,
  Formation,
  KitConfig,
  KitPattern,
  PlayingStyle,
} from '../types/game';

export interface BotClubPreset {
  name: string;
  shortName: string;
  tag: string;
  crest: CrestConfig;
  kits: KitConfig;
  formation: Formation;
  style: PlayingStyle;
}

const BOT_TEMPLATES: Omit<BotClubPreset, 'formation' | 'style'>[] = [
  {
    name: 'Atlético Paulista FC',
    shortName: 'ATL PAULISTA',
    tag: 'ATP',
    crest: { shape: 'royal', pattern: 'vertical', symbol: 'lion', primaryColor: '#DC2626', secondaryColor: '#0F172A', accentColor: '#FDE047', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'stripes', primaryColor: '#DC2626', secondaryColor: '#0F172A', shortsColor: '#0F172A', socksColor: '#DC2626' },
      away: { pattern: 'solid', primaryColor: '#F8FAFC', secondaryColor: '#DC2626', shortsColor: '#F8FAFC', socksColor: '#0F172A' },
    },
  },
  {
    name: 'Real Guanabara',
    shortName: 'GUANABARA',
    tag: 'GUA',
    crest: { shape: 'modern', pattern: 'sash', symbol: 'eagle', primaryColor: '#0284C7', secondaryColor: '#F8FAFC', accentColor: '#F59E0B', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'sash', primaryColor: '#F8FAFC', secondaryColor: '#0284C7', shortsColor: '#0284C7', socksColor: '#F8FAFC' },
      away: { pattern: 'solid', primaryColor: '#0F172A', secondaryColor: '#38BDF8', shortsColor: '#0F172A', socksColor: '#0284C7' },
    },
  },
  {
    name: 'Esporte Clube Horizonte',
    shortName: 'HORIZONTE',
    tag: 'HOR',
    crest: { shape: 'diamond', pattern: 'half', symbol: 'wolf', primaryColor: '#059669', secondaryColor: '#064E3B', accentColor: '#FDE047', borderStyle: 'single', showTag: true },
    kits: {
      home: { pattern: 'half', primaryColor: '#059669', secondaryColor: '#064E3B', shortsColor: '#F8FAFC', socksColor: '#059669' },
      away: { pattern: 'sleeves', primaryColor: '#F8FAFC', secondaryColor: '#059669', shortsColor: '#064E3B', socksColor: '#F8FAFC' },
    },
  },
  {
    name: 'União Sul-Americana',
    shortName: 'UNIÃO SUL',
    tag: 'USA',
    crest: { shape: 'circle', pattern: 'horizontal', symbol: 'dragon', primaryColor: '#B91C1C', secondaryColor: '#F8FAFC', accentColor: '#FBBF24', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'hoops', primaryColor: '#B91C1C', secondaryColor: '#F8FAFC', shortsColor: '#0F172A', socksColor: '#B91C1C' },
      away: { pattern: 'solid', primaryColor: '#1E293B', secondaryColor: '#FBBF24', shortsColor: '#1E293B', socksColor: '#FBBF24' },
    },
  },
  {
    name: 'Grêmio Metropolitano',
    shortName: 'METROPOLITANO',
    tag: 'MET',
    crest: { shape: 'hex', pattern: 'vertical', symbol: 'bull', primaryColor: '#1D4ED8', secondaryColor: '#0F172A', accentColor: '#93C5FD', borderStyle: 'thick', showTag: true },
    kits: {
      home: { pattern: 'stripes', primaryColor: '#1D4ED8', secondaryColor: '#0F172A', shortsColor: '#0F172A', socksColor: '#1D4ED8' },
      away: { pattern: 'solid', primaryColor: '#E2E8F0', secondaryColor: '#1D4ED8', shortsColor: '#1D4ED8', socksColor: '#E2E8F0' },
    },
  },
  {
    name: 'Cruzeiro do Sul FC',
    shortName: 'CRUZEIRO SUL',
    tag: 'CRS',
    crest: { shape: 'classic', pattern: 'solid', symbol: 'stars3', primaryColor: '#1E40AF', secondaryColor: '#F8FAFC', accentColor: '#FFFFFF', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'solid', primaryColor: '#1E40AF', secondaryColor: '#F8FAFC', shortsColor: '#F8FAFC', socksColor: '#1E40AF' },
      away: { pattern: 'collarSleeves', primaryColor: '#F8FAFC', secondaryColor: '#1E40AF', shortsColor: '#1E40AF', socksColor: '#F8FAFC' },
    },
  },
  {
    name: 'Sport Club Imperial',
    shortName: 'IMPERIAL',
    tag: 'IMP',
    crest: { shape: 'vanguard', pattern: 'half', symbol: 'crown', primaryColor: '#7C3AED', secondaryColor: '#1E1B4B', accentColor: '#FBBF24', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'sleeves', primaryColor: '#7C3AED', secondaryColor: '#1E1B4B', shortsColor: '#1E1B4B', socksColor: '#7C3AED' },
      away: { pattern: 'sash', primaryColor: '#F8FAFC', secondaryColor: '#7C3AED', shortsColor: '#1E1B4B', socksColor: '#F8FAFC' },
    },
  },
  {
    name: 'Ferroviário Nacional',
    shortName: 'FERROVIÁRIO',
    tag: 'FER',
    crest: { shape: 'armor', pattern: 'sash', symbol: 'phoenix', primaryColor: '#EA580C', secondaryColor: '#18181B', accentColor: '#FDE047', borderStyle: 'thick', showTag: true },
    kits: {
      home: { pattern: 'sash', primaryColor: '#18181B', secondaryColor: '#EA580C', shortsColor: '#18181B', socksColor: '#EA580C' },
      away: { pattern: 'solid', primaryColor: '#EA580C', secondaryColor: '#18181B', shortsColor: '#18181B', socksColor: '#18181B' },
    },
  },
  {
    name: 'Juventude Atlântica',
    shortName: 'ATLÂNTICA',
    tag: 'ATL',
    crest: { shape: 'retro', pattern: 'horizontal', symbol: 'shark', primaryColor: '#0D9488', secondaryColor: '#0F172A', accentColor: '#F8FAFC', borderStyle: 'single', showTag: true },
    kits: {
      home: { pattern: 'hoops', primaryColor: '#0D9488', secondaryColor: '#F8FAFC', shortsColor: '#0F172A', socksColor: '#0D9488' },
      away: { pattern: 'solid', primaryColor: '#0F172A', secondaryColor: '#0D9488', shortsColor: '#0F172A', socksColor: '#0D9488' },
    },
  },
  {
    name: 'Operário Bandeirante',
    shortName: 'BANDEIRANTE',
    tag: 'BAN',
    crest: { shape: 'heraldic', pattern: 'checkered', symbol: 'sword', primaryColor: '#18181B', secondaryColor: '#F8FAFC', accentColor: '#EF4444', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'stripes', primaryColor: '#18181B', secondaryColor: '#F8FAFC', shortsColor: '#18181B', socksColor: '#F8FAFC' },
      away: { pattern: 'solid', primaryColor: '#EF4444', secondaryColor: '#18181B', shortsColor: '#18181B', socksColor: '#EF4444' },
    },
  },
  {
    name: 'Vitória da Serra FC',
    shortName: 'VITÓRIA SERRA',
    tag: 'VTS',
    crest: { shape: 'chalice', pattern: 'quarters', symbol: 'tiger', primaryColor: '#991B1B', secondaryColor: '#F59E0B', accentColor: '#FEF3C7', borderStyle: 'double', showTag: true },
    kits: {
      home: { pattern: 'half', primaryColor: '#991B1B', secondaryColor: '#F59E0B', shortsColor: '#0F172A', socksColor: '#991B1B' },
      away: { pattern: 'solid', primaryColor: '#F8FAFC', secondaryColor: '#991B1B', shortsColor: '#991B1B', socksColor: '#F8FAFC' },
    },
  },
];

const ROOM_PREFIXES = [
  ['', '', '', '', '', '', '', '', '', '', ''],
  ['S2 ', 'Estrela ', 'Norte ', 'Vila ', 'Portuguesa ', 'Barra ', 'Laranjeiras ', 'Pampa ', 'Cerrado ', 'Litoral ', 'Pantanal '],
  ['S3 ', 'Bragança ', 'Oeste ', 'Caxias ', 'Guarani ', 'Náutico ', 'Remo ', 'Ceará ', 'Goiás ', 'Coritiba ', 'Avaí '],
  ['S4 ', 'Paraná ', 'Londrina ', 'Juazeiro ', 'Joinville ', 'Figueira ', 'Criciúma ', 'Ponte ', 'Campinas ', 'Ribeirão ', 'Santos '],
  ['S5 ', 'América ', 'Bangu ', 'Olaria ', 'Madureira ', 'Tupi ', 'Ipatinga ', 'Caldense ', 'Uberaba ', 'Maringá ', 'Cascavel '],
  ['S6 ', 'Real ', 'Sporting ', 'Racing ', 'Independiente ', 'Nacional ', 'Peñarol ', 'Olimpia ', 'Libertad ', 'Bolívar ', 'LDU '],
];

const FORMATIONS: Formation[] = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2', '4-1-4-1'];
const STYLES: PlayingStyle[] = [
  'Ofensivo',
  'Defensivo',
  'Contra-Ataque',
  'Posse de Bola',
  'Pressão Alta',
  'Retranca',
  'Jogo pelas Pontas',
  'Bola Longa',
  'Gegenpress',
  'Equilibrado',
];

const SHAPES: CrestShape[] = ['royal', 'classic', 'modern', 'circle', 'diamond', 'hex', 'retro', 'vanguard', 'armor', 'heraldic', 'winged'];
const PATTERNS: CrestPattern[] = ['solid', 'vertical', 'horizontal', 'diagonal', 'sash', 'half', 'checkered', 'quarters', 'chevron'];
const SYMBOLS: CrestSymbol[] = ['lion', 'eagle', 'shark', 'wolf', 'dragon', 'bull', 'panther', 'falcon', 'phoenix', 'tiger', 'crown'];
const KIT_PATTERNS: KitPattern[] = ['solid', 'stripes', 'hoops', 'sash', 'half', 'sleeves', 'collarSleeves', 'checkered'];

export function getBotPresetsForRoom(roomId: number): BotClubPreset[] {
  const prefixes = ROOM_PREFIXES[(roomId - 1) % ROOM_PREFIXES.length];
  return BOT_TEMPLATES.map((tpl, idx) => {
    const prefix = prefixes[idx] || '';
    const rawName = roomId === 1 ? tpl.name : `${prefix}${tpl.shortName.split(' ')[0]} FC`;
    const shortName = roomId === 1 ? tpl.shortName : `${prefix.trim().toUpperCase()} ${tpl.tag}`.trim().slice(0, 14);
    const tagSeed = (roomId * 3 + idx) % 26;
    const tag =
      roomId === 1
        ? tpl.tag
        : `${tpl.tag.slice(0, 2)}${String.fromCharCode(65 + tagSeed)}`.toUpperCase();

    return {
      name: rawName,
      shortName,
      tag,
      crest: {
        ...tpl.crest,
        shape: SHAPES[(idx + roomId) % SHAPES.length],
        pattern: PATTERNS[(idx + roomId * 2) % PATTERNS.length],
        symbol: SYMBOLS[(idx + roomId) % SYMBOLS.length],
      },
      kits: {
        home: {
          ...tpl.kits.home,
          pattern: KIT_PATTERNS[(idx + roomId) % KIT_PATTERNS.length],
        },
        away: tpl.kits.away,
      },
      formation: FORMATIONS[(idx + roomId) % FORMATIONS.length],
      style: STYLES[(idx * 3 + roomId) % STYLES.length],
    };
  });
}
