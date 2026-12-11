export interface CookieConsentPreferences {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

const CONSENT_KEY = 'copamanager_cookie_consent_v1';

export function getCookieConsent(): CookieConsentPreferences | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookieConsentPreferences;
    if (typeof parsed.analytics === 'boolean') return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveCookieConsent(analytics: boolean): CookieConsentPreferences {
  const prefs: CookieConsentPreferences = {
    essential: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
  return prefs;
}

/**
 * Qualquer evento de análise só é registrado se o usuário tiver consentido explicitamente.
 */
export function trackConsentAwareEvent(eventName: string, detail?: Record<string, unknown>): void {
  const consent = getCookieConsent();
  if (!consent || !consent.analytics) {
    return;
  }
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('copamanager:analytics', { detail: { eventName, ...detail } }));
  }
}
