import { useId, useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { glossary, type Pitch, type Term } from './data';
import { investor } from './investorGame';
import { rupees } from './founding/askLine';
import { caseFor } from './investorCases';
import { FounderInterview } from './FounderInterview';
import { PitchArt } from './PitchArt';
import './company-brief.css';
import { cardIndex } from './pitchCardPrint';

export function CompanyBrief({ pitch, spotlight = false, dealtFrom }: { pitch: Pitch; spotlight?: boolean; dealtFrom?: DOMRect }) {
  const [term, setTerm] = useState<Term | null>(null);
  const [entered, setEntered] = useState(false);
  const definitionId = useId();
  const termButton = useRef<HTMLButtonElement | null>(null);

  const portraitCard = useRef<HTMLDivElement>(null);
  const index = cardIndex(pitch.id);
  const rank = index.slice(0, -1);
  const suit = index.slice(-1);

  useLayoutEffect(() => {
    const card = portraitCard.current;
    if (!card || !dealtFrom || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The enclosing native dialog enters the top layer after its children mount.
    let flight: Animation | undefined;
    let flyingCard: HTMLElement | undefined;
    const frame = requestAnimationFrame(() => {
      const target = card.getBoundingClientRect();
      const dx = dealtFrom.left + dealtFrom.width / 2 - target.left - target.width / 2;
      const dy = dealtFrom.top + dealtFrom.height / 2 - target.top - target.height / 2;
      if (!target.width || !target.height) return;
      // A manual popover can cross both the dialog edge and its dimmed backdrop.
      if (typeof card.showPopover !== 'function') return;
      flyingCard = card.cloneNode(true) as HTMLElement;
      flyingCard.querySelector('.founder-cutout')?.remove();
      flyingCard.classList.add('flying-founder-card');
      flyingCard.popover = 'manual';
      Object.assign(flyingCard.style, {
        left: target.left + 'px', top: target.top + 'px',
        width: target.width + 'px', height: target.height + 'px',
      });
      card.after(flyingCard);
      flyingCard.showPopover();
      card.dataset.inFlight = 'true';
      flight = flyingCard.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${dealtFrom.width / target.width}, ${dealtFrom.height / target.height}) rotate(-9deg)` },
        { transform: 'none' },
      ], { duration: 410, easing: 'cubic-bezier(.2,.75,.23,1)' });
      flight.onfinish = () => { delete card.dataset.inFlight; flyingCard?.remove(); };
    });
    return () => {
      cancelAnimationFrame(frame);
      flight?.cancel();
      flyingCard?.remove();
      delete card.dataset.inFlight;
    };
  }, [dealtFrom]);

  return <article className="company-brief" aria-labelledby="pitch-title"
    onKeyDown={event => {
      if (event.key !== 'Escape' || !term) return;
      event.preventDefault();
      event.stopPropagation();
      setTerm(null);
      termButton.current?.focus({ preventScroll: true });
    }}>
    {spotlight ? <header className="founder-spotlight">
      <div className="spotlight-scenery" aria-hidden="true"><PitchArt pitch={pitch}/></div>
      <div className="spotlight-portrait" aria-hidden="true">
        <div className="founder-playing-card" ref={portraitCard} data-red={suit === '♥' || suit === '♦'}>
          <span className="portrait-card-stock"><b>{suit}</b></span>
          <span className="portrait-card-corner">{rank}<small>{suit}</small></span>
          <span className="portrait-card-corner opposite">{rank}<small>{suit}</small></span>
          <span className="founder-cutout" onAnimationEnd={event => {
            if (event.animationName === 'founder-entrance') setEntered(true);
          }}><img src={import.meta.env.BASE_URL+'assets/founders/'+pitch.id+'.webp'} alt=""/></span>
        </div>
      </div>
      <div className="spotlight-copy">
        <p className="spotlight-sector">{pitch.sector} <span> / </span> {pitch.stage}</p>
        <h2 id="pitch-title" tabIndex={-1}>{pitch.name}</h2>
        <p className="spotlight-hook">{pitch.hook}</p>
      </div>
    </header> : <header className="company-brief-heading">
      <p className="company-brief-sector">{pitch.sector}<span aria-hidden="true">/</span>{pitch.stage}</p>
      <h2 id="pitch-title" tabIndex={-1}>{pitch.name}</h2>
      <div className="company-brief-introduction">
        <div className="company-brief-print"><PitchArt pitch={pitch}/></div>
        <p className="company-brief-hook">{pitch.hook}</p>
      </div>
    </header>}

    {spotlight && <FounderInterview key={pitch.id} pitch={pitch} entered={entered}/>}
    <dl className="company-brief-evidence">
      <div><dt>Traction</dt><dd>{pitch.traction}</dd></div>
      <div><dt>Field note</dt><dd>{caseFor(pitch.id).evidence}</dd></div>
      <div><dt>Key risk</dt><dd>{pitch.risk}</dd></div>
    </dl>

    <details className="company-brief-details">
      <summary>Company &amp; financing<ChevronDown size={15} aria-hidden="true"/></summary>
      <dl className="company-brief-facts">
        <div><dt>Problem</dt><dd>{pitch.problem}</dd></div>
        <div><dt>Team</dt><dd>{pitch.team}</dd></div>
      </dl>
      <dl className="company-brief-funding">
        <div><dt>Raising</dt><dd>{pitch.ask ? rupees(pitch.ask) : pitch.askLabel && !/undisclosed|not /i.test(pitch.askLabel) ? pitch.askLabel : 'Not made public'}{pitch.equityLabel && !/not/i.test(pitch.equityLabel) ? ` for ${pitch.equityLabel}` : ''}</dd></div>
        <div><dt>Implied valuation</dt><dd>{pitch.ask && pitch.valuation ? rupees(pitch.ask + pitch.valuation) + ' after the money' : 'Not made public'}</dd></div>
      </dl>
    </details>

    <div className="company-brief-glossary" role="group" aria-label="Glossary terms">
      <BookOpen size={16} aria-hidden="true"/>
      <div className="company-brief-terms">{pitch.terms.map(item =>
        <button type="button" key={item} className="term-button" aria-expanded={term === item}
          aria-controls={term === item ? definitionId : undefined} onClick={event => {
            termButton.current = event.currentTarget;
            if (term === item) { setTerm(null); return; }
            investor.learn(item);
            setTerm(item);
          }}>{item}</button>)}
      </div>
      {term && <div className="company-brief-definition definition" id={definitionId} role="status">
        <strong>{term}</strong><p>{glossary[term]}</p>
      </div>}
    </div>
  </article>;
}
