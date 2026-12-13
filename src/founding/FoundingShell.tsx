import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, BookOpen, Info } from 'lucide-react';
import { BrandMark } from '../Home';
import { Glossary } from '../Play';
import { Intro } from '../Intro';
import { startups, startupById } from './startups.ts';
import { formatDate, verifiedOn } from './research.ts';
import { unlockSpeech } from './voice.ts';
import { PitchExperience } from './PitchExperience.tsx';
import { FoundingTable } from './FoundingTable.tsx';
import type { Decision } from './Timeline.tsx';
import './founding.css';

const progressKey = 'founding-sharks-progress-v1';
const introKey = 'founding-sharks-intro-v1';
function loadProgress(): Record<string, Decision> {
  try { return JSON.parse(localStorage.getItem(progressKey) ?? '{}'); } catch { return {}; }
}
function needsIntro() { try { return sessionStorage.getItem(introKey) !== 'seen'; } catch { return true; } }
function readHash(): string | null {
  const m = /^#\/pitch\/([\w-]+)/.exec(window.location.hash);
  return m && startupById(m[1]!) ? m[1]! : null;
}

/** Pitch Roulette's table, now dealing real Indian startups that pitch in a Shark Tank style room. */
export default function FoundingShell() {
  const [openId, setOpenId] = useState<string | null>(readHash);
  const [progress, setProgress] = useState(loadProgress);
  const [intro, setIntro] = useState(() => needsIntro() && !readHash());
  const [glossary, setGlossary] = useState(false);
  const shell = useRef<HTMLDivElement>(null);

  useEffect(() => { try { localStorage.setItem(progressKey, JSON.stringify(progress)); } catch { /* Not saved. */ } }, [progress]);
  useEffect(() => {
    const onHash = () => setOpenId(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const finishIntro = useCallback(() => { try { sessionStorage.setItem(introKey, 'seen'); } catch { /* This visit only. */ } setIntro(false); }, []);
  const open = useCallback((id: string) => { unlockSpeech(); window.location.hash = `#/pitch/${id}`; setOpenId(id); }, []);
  const close = useCallback(() => { history.replaceState(null, '', window.location.pathname + window.location.search); setOpenId(null); }, []);

  const openStartup = openId ? startupById(openId) : undefined;
  const decided = Object.keys(progress).length;

  return <>
    <div ref={shell} className="shell shell-at-table" inert={intro || !!openStartup}>
      <header className="topbar">
        <div className="brand"><BrandMark /><div><span className="eyebrow">Indian startup investing</span><h1>Founding Sharks</h1></div></div>
        <div className="header-actions">
          <button className="button learn-trigger" onClick={() => setGlossary(!glossary)}>
            {glossary ? <ArrowLeft size={17} /> : <BookOpen size={17} />} {glossary ? 'Back' : 'Learn'}</button>
        </div>
      </header>
      <main>
        {glossary ? <Glossary learned={[]} /> : (
          <section className="roulette-desk investor-desk" aria-labelledby="desk-title">
            <header className="investor-heading"><div>
              <p className="eyebrow">Real Indian startups <span>·</span> {decided} of {startups.length} decided</p>
              <h2 id="desk-title" tabIndex={-1}>The founder table</h2>
              <p>Pick a card. The founder walks in and pitches you, Shark Tank style. Then decide: invest or pass.</p>
            </div></header>
            <FoundingTable suspended={intro || !!openStartup} progress={progress} onOpen={open} />
            <div className="fs-deck-list" aria-label="Startups on the table">
              {startups.map(s => (
                <button key={s.id} className="fs-card-btn" style={{ '--brand': s.color } as CSSProperties} onClick={() => open(s.id)}>
                  <span className="fs-card-emoji" aria-hidden="true">{s.emoji}</span>
                  <span className="fs-card-body">
                    <span className="fs-card-meta">{s.roundLabel} · {s.city}</span>
                    <strong>{s.pitchName}</strong>
                    <span className="fs-card-teaser">{s.teaser}</span>
                    <span className="fs-card-ask">Ask: {s.askLabel} · Equity: {s.equityLabel}</span>
                  </span>
                  {progress[s.id] && <span className="fs-card-done">{progress[s.id] === 'invest' ? 'Invested' : 'Passed'}</span>}
                </button>
              ))}
            </div>
            <p className="fs-footnote"><Info size={14} /> Pitches are dramatisations with stylised characters and original scripts based on public sources. Facts last verified on {formatDate(verifiedOn)}.</p>
          </section>
        )}
      </main>
      <footer className="footer">
        <a className="text-button" href="#/classic">Classic Pitch Roulette</a>
        <button className="text-button" onClick={() => setIntro(true)}>Replay intro</button>
        {decided > 0 && <button className="text-button" onClick={() => setProgress({})}>Reset decisions</button>}
      </footer>
    </div>
    {openStartup && <PitchExperience key={openStartup.id} startup={openStartup} onExit={close}
      onDecided={d => setProgress(p => ({ ...p, [openStartup.id]: d }))} />}
    {intro && <Intro onDone={finishIntro} shell={shell} />}
  </>;
}
