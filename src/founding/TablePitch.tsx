import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, MessageCircleQuestion } from 'lucide-react';
import { pitches } from '../data';
import { investor, roomFor, useInvestor } from '../investorGame';
import { founderReply, interviewLimit, questions, type Question } from '../interviewScript';
import { startupById } from './startups.ts';
import { loadLook } from '../avatar/avatar.ts';
import { sfx } from '../sfx';
import { PitchPopup } from './PitchPopup.tsx';
import { pitchArtUrl } from '../PitchArt';
import './founding.css';

/** In solo play you watch alone: show your own investor (made in the multiplayer lobby) in the front row. */
function soloAudience() {
  let name = 'You';
  try { name = localStorage.getItem('founding-sharks-name') || 'You'; } catch { /* optional */ }
  const look = loadLook();
  return look ? [{ id: 'me', name, look }] : [];
}

const choices = Object.keys(questions) as Question[];
const empty: Question[] = [];

/** Opening a card at the Pitch Roulette table: the founder pitches aloud, then takes your questions. */
export function TablePitch({ id, close, compare }: { id: number; close: () => void; compare: () => void }) {
  const pitch = pitches[id]!;
  const startup = startupById(pitch.startupId ?? '');
  const asked = useInvestor(state => state.interviews[id]) ?? empty;
  const [current, setCurrent] = useState<Question | null>(null);
  useEffect(() => { sfx.flip(); }, []);
  if (!startup) return null;
  const remaining = interviewLimit - asked.length;

  return <PitchPopup startup={startup} originSelector={`[data-table-card="${id}"]`} art={pitchArtUrl(pitch)} sector={pitch.plateSector ?? pitch.sector} onClose={close} audience={soloAudience()} renderEnd={({ say }) => (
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
          </motion.div>
  )} />;
}
