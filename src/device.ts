import { useSyncExternalStore } from 'react';

/**
 * Which kind of device the game is running on, so a phone gets an app layout (compact top bar, bottom
 * tabs) instead of the desktop page. A phone is a mobile user agent, or any touch screen or window
 * narrower than a phone-sized width, so a narrow desktop window gets the same layout.
 */
export type Device = 'phone' | 'tablet' | 'desktop';

interface UAData { mobile?: boolean }
function detect(): Device {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  const touch = matchMedia('(pointer: coarse)').matches;
  const mobileUA = (navigator as Navigator & { userAgentData?: UAData }).userAgentData?.mobile
    || /Android.+Mobile|iPhone|iPod|Windows Phone|Mobi/i.test(ua);
  const iPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (mobileUA) return 'phone';
  if (innerWidth < 640) return 'phone';
  if (iPad || (touch && /Android|Tablet/i.test(ua))) return 'tablet';
  return 'desktop';
}

/** Launched from the home screen, full-screen like a native app. */
export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export const isIOS = () => typeof navigator !== 'undefined'
  && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let current: Device = detect();
const listeners = new Set<() => void>();
/** Tags <html> so CSS can switch layouts: data-device="phone|tablet|desktop" and data-standalone when installed. */
function apply() {
  const root = document.documentElement;
  root.dataset.device = current;
  if (isStandalone()) root.dataset.standalone = ''; else delete root.dataset.standalone;
}
function refresh() {
  const next = detect();
  apply();
  if (next !== current) { current = next; apply(); listeners.forEach(l => l()); }
}
if (typeof window !== 'undefined') {
  apply();
  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', refresh);
  matchMedia('(display-mode: standalone)').addEventListener?.('change', refresh);
}

export function useDevice(): Device {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => current, () => 'desktop');
}
