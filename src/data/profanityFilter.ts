const BLOCKED_WORDS = [
  'puta',
  'puto',
  'caralho',
  'porra',
  'foda',
  'foder',
  'merda',
  'bosta',
  'cuzao',
  'cuzão',
  'arrombado',
  'viado',
  'bicha',
  'corno',
  'fdp',
  'vsf',
  'pqp',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'dick',
  'cock',
  'pussy',
  'nazi',
  'hitler',
  'racist',
  'macaco',
  'desgraca',
  'desgraça',
  'piranha',
  'vagabundo',
  'vagabunda',
  'otario',
  'otário',
  'idiota',
  'imbecil',
  'retardado',
  'cacete',
  'punheta',
  'buceta',
  'xoxota',
  'piroca',
  'rola',
  'pau',
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkProfanity(text: string): { valid: boolean; reason?: string } {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { valid: false, reason: 'O nome não pode ficar vazio.' };
  }

  const tokens = normalized.split(' ');
  const compact = normalized.replace(/\s+/g, '');

  for (const bad of BLOCKED_WORDS) {
    if (tokens.includes(bad) || (bad.length >= 4 && compact.includes(bad))) {
      return {
        valid: false,
        reason: 'Nome bloqueado pelo filtro de moderação. Escolha um nome esportivo apropriado.',
      };
    }
  }

  return { valid: true };
}
