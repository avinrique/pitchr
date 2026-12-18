import { useEffect, useState } from 'react';
import { ArrowLeft, Check, HandCoins } from 'lucide-react';
import { pitches } from '../data';
import { investor, useInvestor } from '../investorGame';
import { founderAnswer, interviewLimit, questions, questionTopic, type Question } from '../interviewScript';
import { startupById } from './startups.ts';
import { sfx } from '../sfx';
import { PitchPopup } from './PitchPopup.tsx';
import { pitchArtUrl } from '../PitchArt';
import './founding.css';

const choices = Object.keys(questions) as Question[];
const empty: Question[] = [];

/** Opening a card at the Pitch Roulette table: the founder pitches aloud while you can already ask questions or invest. */
export function TablePitch({ id, close, compare }: { id: number; close: () => void; compare: () => void }) {
  const pitch = pitches[id]!;
  const startup = startupById(pitch.startupId ?? '');
  const asked = useInvestor(state => state.interviews[id]) ?? empty;
  const [current, setCurrent] = useState<Question | null>(null);
  useEffect(() => { sfx.flip(); }, []);
  if (!startup) return null;
  const remaining = interviewLimit - asked.length;

  return <PitchPopup startup={startup} originSelector={`[data-table-card="${id}"]`} art={pitchArtUrl(pitch)} sector={pitch.plateSector ?? pitch.sector} onClose={close}
    questions={({ say }) => (
      <section className="fs-ask" aria-labelledby={`ask-${id}`}>
        <div className="fs-ask-head">
          <h3 id={`ask-${id}`}>Ask the founder</h3>
          <span aria-live="polite">{remaining} of {interviewLimit} questions left</span>
        </div>
        <p className="fs-ask-hint">Pick the three questions that would change your mind about this deal.</p>
        <div className="fs-questions" role="group" aria-label="Angel investor questions">
          {choices.map(q => {
            const done = asked.includes(q);
            return <button key={q} type="button" className="fs-q" disabled={!remaining && !done} aria-pressed={current === q}
              onClick={() => {
                if (!done) {
                  investor.askFounder(id, q);
                  if (!useInvestor.getState().interviews[id]?.includes(q)) return;
                }
                setCurrent(q);
                const answer = founderAnswer(pitch, q);
                say(answer.say, answer.note);
              }}>
              <small>{questionTopic[q]}</small>
              <span>{questions[q]}</span>
              {done && <Check size={14} aria-label="asked" />}
            </button>;
          })}
        </div>
      </section>
    )}
    actions={() => <>
      <button className="fs-btn fs-btn-pass" onClick={compare}><ArrowLeft size={16} /> Compare founders</button>
      <button className="fs-btn fs-btn-gold" onClick={() => { close(); investor.reserve(id); }}><HandCoins size={17} /> Invest in this founder</button>
    </>} />;
}
