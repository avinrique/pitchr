import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import type { Pitch } from './data';
import { investor, useInvestor } from './investorGame';
import { founderReply, interviewLimit, openingPitch, questions, type Question } from './interviewScript';

const choices = Object.keys(questions) as Question[];
const empty: Question[] = [];

function PitchLine({line, ready}: {line: string; ready: boolean}) {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(0);
  const complete = !!reduced || count >= line.length;
  useEffect(() => {
    if (complete || !ready) return;
    const timer = window.setInterval(() => setCount(n => n + 2), 22);
    return () => window.clearInterval(timer);
  }, [line, ready, complete]);

  return <>
    <p className="founder-line">
      <span className="pitch-line-space" aria-hidden="true">“{line}”</span>
      <span className="pitch-typing" aria-hidden="true">{complete ? '“' + line + '”' : count ? '“' + line.slice(0, count) : ''}</span>
      <span className="sr-only">{line}</span>
    </p>
    {!complete && <button type="button" className="pitch-replay" onClick={() => setCount(line.length)}>Show full text</button>}
  </>;
}

export function FounderInterview({pitch, entered}: {pitch: Pitch; entered: boolean}) {
  const asked = useInvestor(state => state.interviews[pitch.id]) ?? empty;
  const [selected, select] = useState<Question | 'opening'>('opening');
  const response = useRef<HTMLDivElement>(null);
  const remaining = interviewLimit - asked.length;
  const line = selected === 'opening' ? openingPitch(pitch) : founderReply(pitch, selected);

  function show(question: Question | 'opening') {
    if (question !== 'opening' && !asked.includes(question)) {
      investor.askFounder(pitch.id, question);
      if (!useInvestor.getState().interviews[pitch.id]?.includes(question)) return;
    }
    select(question);
    response.current?.scrollIntoView({block:'nearest'});
  }

  return <section className="founder-interview" aria-label="Founder interview">
    <div className="founder-speech-bubble" ref={response}>
      <strong className="bubble-speaker">{pitch.name} founder</strong>
      <div aria-live="polite" aria-atomic="true" key={pitch.id}>
        {selected !== 'opening' && <p className="spoken-question">{questions[selected]}</p>}
        <PitchLine key={selected} line={line} ready={entered || selected !== 'opening'}/>
      </div>
    </div>
    <div className="interview-heading"><h3>Ask the founder</h3><span aria-live="polite">{remaining} of {interviewLimit} left</span></div>
    <div role="group" aria-label="Choose an investment question" className="interview-choices">{choices.map((q,i) =>
      <button type="button" key={q} disabled={!remaining && !asked.includes(q)} aria-pressed={selected === q}
        aria-label={questions[q] + (asked.includes(q) ? ' · Review answer' : '')} onClick={() => show(q)}>
        <span aria-hidden="true">{String.fromCharCode(65+i)}</span>{questions[q]}{asked.includes(q) && <Check aria-hidden="true" size={16}/>}
      </button>)}</div>
    {selected !== 'opening' && <button type="button" className="pitch-replay" onClick={() => show('opening')}>Read opening pitch</button>}
  </section>;
}
