import { useCallback, useEffect, useState } from 'react';

export interface FoundingSettings {
  reducedMotion: boolean;
  muted: boolean;
  captions: boolean;
}

const key = 'founding-sharks-settings-v1';

function defaults(): FoundingSettings {
  const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return { reducedMotion: !!prefersReduced, muted: false, captions: true };
}

function load(): FoundingSettings {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { ...defaults(), ...JSON.parse(raw) };
  } catch { /* Use defaults. */ }
  return defaults();
}

export function useSettings() {
  const [settings, setSettings] = useState<FoundingSettings>(load);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(settings)); } catch { /* Not saved. */ } }, [settings]);
  const update = useCallback((patch: Partial<FoundingSettings>) => setSettings(s => ({ ...s, ...patch })), []);
  return [settings, update] as const;
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
