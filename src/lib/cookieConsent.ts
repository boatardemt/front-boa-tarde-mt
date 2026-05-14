import { useState, useEffect } from 'react';

export type ConsentStatus = 'accepted' | 'rejected' | null;
const KEY = 'cookie_consent';
const EVENT = 'cookie-consent-change';

export function getConsent(): ConsentStatus {
  try { return localStorage.getItem(KEY) as ConsentStatus ?? null; } catch { return null; }
}

export function setConsent(status: 'accepted' | 'rejected') {
  try { localStorage.setItem(KEY, status); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function removeConsent() {
  try { localStorage.removeItem(KEY); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function useCookieConsent() {
  const [consent, setLocal] = useState<ConsentStatus>(getConsent);
  useEffect(() => {
    const h = () => setLocal(getConsent());
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, []);
  return {
    consent,
    pending: consent === null,
    isAccepted: consent === 'accepted',
    accept: () => setConsent('accepted'),
    reject: () => setConsent('rejected'),
    withdraw: () => removeConsent(),
  };
}
