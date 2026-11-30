import { useId, useRef, useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { glossary, type Pitch, type Term } from './data';
import { investor, roomFor } from './investorGame';
import { caseFor } from './investorCases';
import { money } from './Home';
import { PitchArt } from './PitchArt';
import './company-brief.css';

export function CompanyBrief({ pitch }: { pitch: Pitch }) {
  const [term, setTerm] = useState<Term | null>(null);
  const definitionId = useId();
  const termButton = useRef<HTMLButtonElement | null>(null);

  return <article className="company-brief" aria-labelledby="pitch-title"
    onKeyDown={event => {
      if (event.key !== 'Escape' || !term) return;
      event.preventDefault();
      event.stopPropagation();
      setTerm(null);
      termButton.current?.focus({ preventScroll: true });
    }}>
    <header className="company-brief-heading">
      <p className="company-brief-sector">{pitch.sector}<span aria-hidden="true">/</span>{pitch.stage}</p>
      <h2 id="pitch-title" tabIndex={-1}>{pitch.name}</h2>
      <div className="company-brief-introduction">
        <div className="company-brief-print"><PitchArt pitch={pitch}/></div>
        <p className="company-brief-hook">{pitch.hook}</p>
      </div>
    </header>

    <dl className="company-brief-evidence">
      <div><dt>Traction</dt><dd>{pitch.traction}</dd></div>
      <div><dt>Field note</dt><dd>{caseFor(pitch.id).evidence}</dd></div>
      <div><dt>Key risk</dt><dd>{pitch.risk}</dd></div>
      <div><dt>Round access</dt><dd>{roomFor(pitch.id).label}</dd></div>
    </dl>

    <details className="company-brief-details">
      <summary>Company &amp; financing<ChevronDown size={15} aria-hidden="true"/></summary>
      <dl className="company-brief-facts">
        <div><dt>Problem</dt><dd>{pitch.problem}</dd></div>
        <div><dt>Team</dt><dd>{pitch.team}</dd></div>
      </dl>
      <dl className="company-brief-funding">
        <div><dt>Raising</dt><dd>{money(pitch.ask)}</dd></div>
        <div><dt>Pre-money valuation</dt><dd>{money(pitch.valuation)}</dd></div>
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
