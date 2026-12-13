import { useEffect, useRef, type MutableRefObject } from 'react';
import type { StartupGame } from './types.ts';
import type { LiveSpeech } from './usePitchPlayer.ts';
import { visemeOpen, wordDuration } from './voice.ts';

/** A 2D fallback stage for devices without WebGL: flat founder, live mouth and the current slide. */
export function FlatStage({ startup, seg, live }: { startup: StartupGame; seg: number; live: MutableRefObject<LiveSpeech> }) {
  const mouth = useRef<SVGEllipseElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const sp = live.current;
      let open = 0;
      if (sp.speaking && sp.word) {
        const letters = sp.word.replace(/[^\p{L}\p{N}]/gu, '');
        const p = (performance.now() - sp.wordStartedAt) / wordDuration(sp.word, sp.rate);
        open = p < 1 && letters ? visemeOpen(letters[Math.floor(p * letters.length)]) : 0.08;
      }
      mouth.current?.setAttribute('ry', String(1 + open * 7));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const slide = startup.segments[seg]?.slide;
  const c = startup.character;
  return (
    <div className="fs-flat">
      <div className="fs-flat-slide" style={{ borderColor: startup.color }}>
        <span className="fs-flat-icon">{slide?.icon}</span>
        <strong>{slide?.headline}</strong>
        {slide?.stat && <em style={{ color: startup.color }}>{slide.stat}</em>}
        <ul>{slide?.bullets.map(b => <li key={b}>{b}</li>)}</ul>
        {slide?.caveat && <small>⚠ {slide.caveat}</small>}
      </div>
      <svg className="fs-flat-founder" viewBox="0 0 120 220" role="img" aria-label="Stylised founder character">
        <rect x="30" y="90" width="60" height="80" rx="24" fill={c.outfit} />
        <rect x="52" y="96" width="16" height="40" rx="4" fill={c.outfitAccent} />
        <rect x="36" y="160" width="20" height="56" rx="9" fill={c.trousers} />
        <rect x="64" y="160" width="20" height="56" rx="9" fill={c.trousers} />
        <circle cx="60" cy="56" r="30" fill={c.skin} />
        <path d="M30 52 Q32 20 60 22 Q88 20 90 52 Q80 36 60 36 Q40 36 30 52Z" fill={c.hair} />
        <circle cx="49" cy="56" r="3.5" fill="#1b1410" />
        <circle cx="71" cy="56" r="3.5" fill="#1b1410" />
        <ellipse ref={mouth} cx="60" cy="72" rx="8" ry="1.5" fill="#5a1f22" />
      </svg>
    </div>
  );
}
