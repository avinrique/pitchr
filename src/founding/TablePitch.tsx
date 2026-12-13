import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, MessageCircleQuestion } from 'lucide-react';
import { pitches } from '../data';
import { investor, roomFor, useInvestor } from '../investorGame';
import { founderReply, interviewLimit, questions, type Question } from '../interviewScript';
import { startupById } from './startups.ts';
import { PitchPopup } from './PitchPopup.tsx';
import './founding.css';

const choices = Object.keys(questions) as Question[];
const empty: Question[] = [];
const heard = new Set<string>();

/** Opening a card at the Pitch Roulette table: the founder pitches aloud, then takes your questions. */
export function TablePitch({ id, close, compare }: { id: number; close: () => void; compare: () => void }) {
  const pitch = pitches[id]!;
  const startup = startupById(pitch.startupId ?? '');
  const asked = useInvestor(state => state.interviews[id]) ?? empty;
  const [current, setCurrent] = useState<Question | null>(null);
  const [finished] = useState(() => heard.has(pitch.startupId ?? ''));
  if (!startup) return null;
  heard.add(startup.id);
  const remaining = interviewLimit - asked.length;

  return <PitchPopup startup={startup} startFinished={finished} originSelector={`[data-table-card="${id}"]`} onClose={close} renderEnd={({ say, replay }) => (
    <motion.div className="fs-decide fs-ask" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <p className="fs-eyebrow">{pitch.plateSector ?? pitch.sector} · {roomFor(id).label}</p>
      <h3>Ask the founder</h3>
      <p className="fs-muted">Ask: {startup.askLabel} · Equity: {startup.equityLabel} · {remaining} of {interviewLimit} questions left</p>
      {current && <p className="fs-asked"><MessageCircleQuestion size={15} /> {questions[current]}</p>}
      <div className="fs-questions" role="group" aria-label="Choose an investment question">
        {choices.map(q => {
          const done = asked.includes(q);
          return <button key={q} type="button" className="fs-q" disabled={!remaining && !done} aria-pressed={current === q}
            onClick={() => {
              if (!done) {
                investor.askFounder(id, q);
                if (!useInvestor.getState().interviews[id]?.includes(q)) return;
              }
              setCurrent(q);
              say(founderReply(pitch, q));
            }}>
            {questions[q]}{done && <Check size={14} />}
          </button>;
        })}
      </div>
      <div className="fs-decide-row">
        <button className="fs-btn fs-btn-pass" onClick={compare}><ArrowLeft size={16} /> Compare founders</button>
        <button className="fs-btn fs-btn-gold" onClick={() => { close(); investor.reserve(id); }}>Reserve this founder</button>
      </div>
      <button className="fs-text-btn" onClick={replay}>Watch the pitch again</button>
    </motion.div>
  )} />;
}
