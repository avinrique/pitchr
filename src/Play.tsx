import { useState } from 'react';
import './portfolio.css';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronRight, Lightbulb, X } from 'lucide-react';
import { glossary, pitches, type Term } from './data';
import type { Decision } from './game';
import { investor } from './investorGame';
import { money } from './Home';

export const signed = (amount: number) => amount > 0 ? `+${money(amount)}` : money(amount);
export const netClass = (amount: number) => amount > 0 ? 'gain' : amount < 0 ? 'loss' : '';

export function Glossary({ learned }: { learned: Term[] }) {
  const [query, setQuery] = useState('');
  const terms = (Object.keys(glossary) as Term[]).filter(term => term.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="card casefile reference-book" aria-labelledby="glossary-title">
    <div className="section-heading"><span className="eyebrow"><BookOpen size={16} /> {learned.length} of 28 learned</span>
      <h2 id="glossary-title" tabIndex={-1}>Investor glossary</h2>
      <p>Open any term to read its definition and earn 3 XP the first time.</p>
    </div>
    <label className="search-label">Find a term<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the glossary" /></label>
    <div className="term-grid">{terms.map(term => <details key={term} onToggle={event => {
      if (event.currentTarget.open) investor.learn(term);
    }}>
      <summary>{term}{learned.includes(term) && <span>Learned</span>}</summary>
      <p>{glossary[term]}</p>
    </details>)}</div>
    {!terms.length && <p>No terms match that search.</p>}
  </section>;
}

export function Outcome({ decision, final, onContinue }: { decision: Decision; final: boolean; onContinue: () => void }) {
  const reduced = useReducedMotion();
  const pitch = pitches[decision.pitchId];
  const label = decision.result === 'pass' ? 'Passed' : decision.result === 'hit' ? 'Investment hit' : 'Investment missed';
  return <motion.section initial={reduced ? false : { opacity: .4, rotateX: -6, y: 10 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: .3 }} className="card casefile outcome" aria-labelledby="outcome-title">
    <div className="outcome-content">
      <span id="outcome-status" className={`eyebrow ${netClass(decision.net)}`}>{label}</span>
      <h2 id="outcome-title" tabIndex={-1} aria-describedby="outcome-status">{pitch.name}</h2>
      <div className={`outcome-number ${netClass(decision.net)}`}>{signed(decision.net)}</div>
      <dl className="receipt">
        <div><dt>Invested</dt><dd>{money(decision.stake)}</dd></div>
        <div><dt>Cash returned</dt><dd>{money(decision.stake + decision.net)}</dd></div>
      </dl>
      <p>{decision.explanation}</p>
      <div className="lesson"><Lightbulb size={19} /><div><strong>Investor takeaway</strong><p>{decision.lesson}</p></div></div>
    </div>
    <div className="actions"><span className="eyebrow">+{decision.xp} XP</span>
      <button className="button primary" onClick={onContinue}>{final ? 'See round review' : 'Back to table'}<ChevronRight size={17} /></button>
    </div>
  </motion.section>;
}

export function Decisions({ decisions, onBack }: { decisions: Decision[]; onBack: () => void }) {
  return <section className="card casefile" aria-labelledby="decisions-title">
    <div className="split"><h2 id="decisions-title" tabIndex={-1}>Review decisions</h2>
      <button className="button" onClick={onBack}><X size={16} /> Close</button>
    </div>
    <ol className="decision-list">{decisions.map((decision, index) => <li key={decision.pitchId}>
      <div className="split"><strong>{index + 1}. {pitches[decision.pitchId].name}</strong>
        <strong className={netClass(decision.net)}>{signed(decision.net)}</strong></div>
      <span className="fine">{decision.result === 'pass' ? 'Passed' : `${decision.result === 'hit' ? 'Hit' : 'Miss'} · ${money(decision.stake)} invested`} · +{decision.xp} XP</span>
      <p>{decision.explanation}</p><p>{decision.lesson}</p>
    </li>)}</ol>
  </section>;
}
