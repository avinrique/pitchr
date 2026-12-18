import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { isIOS, isStandalone } from './device';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const dismissKey = 'founding-sharks-install-dismissed';

/**
 * On a phone, offers to put the game on the home screen so it opens full-screen like an app. Android
 * browsers give an install event to trigger; iPhone Safari has none, so it says where the button is.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(() => { try { return isStandalone() || localStorage.getItem(dismissKey) === '1'; } catch { return isStandalone(); } });
  useEffect(() => {
    const take = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const done = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', take);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', take); window.removeEventListener('appinstalled', done); };
  }, []);
  const ios = isIOS();
  if (hidden || (!event && !ios)) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem(dismissKey, '1'); } catch { /* optional */ } };
  return <div className="install-prompt" role="dialog" aria-label="Install the app">
    <span className="brand-mark install-icon" aria-hidden="true">♠</span>
    <div className="install-copy">
      <strong>Play it like an app</strong>
      {ios
        ? <span>Tap <Share size={13} aria-label="Share" /> then “Add to Home Screen”.</span>
        : <span>Install Founding Sharks for full-screen play.</span>}
    </div>
    {!ios && event && <button type="button" className="button install-go" onClick={async () => { await event.prompt(); await event.userChoice; dismiss(); }}>
      <Download size={15} /> Install</button>}
    <button type="button" className="install-close" onClick={dismiss} aria-label="Not now"><X size={16} /></button>
  </div>;
}
