import type { Ref } from 'react';
import { ArrowUpRight, Columns3 } from 'lucide-react';
import { pitches } from './data';
import { hitNet, missNet, type ActiveRound } from './game';
import { PitchArt } from './PitchArt';
import { signed } from './Play';
import { roundLabel } from './Home';
import './deck-choices.css';

function deckPrompt(active: ActiveRound, seen: number[], ready: boolean) {
  if (!ready) return 'Dealing your hand…';
  const remaining = active.ids.length - active.decisions.length;
  if (remaining === 1) return 'One pitch left to decide';
  if (!active.freeChoice) return 'Open your next pitch';
  if (seen.length === active.ids.length) return 'Choose where to invest';
  if (seen.length === 0) return 'Choose a card to reveal';
  if (seen.length === active.decisions.length) return 'Reveal your next pitch';
  return 'Reveal a card or revisit a pitch';
}

export function DeckRail({ active, seen, round, ready, titleRef, compareRef, onCompare }: {
  active: ActiveRound; seen: number[]; round: number; ready: boolean;
  titleRef: Ref<HTMLHeadingElement>; compareRef: Ref<HTMLButtonElement>; onCompare: () => void;
}) {
  return <div className="deck-command">
    <div className="deck-command-heading">
      <div className="deck-command-status">
        <span>Round {roundLabel(round)}</span><i aria-hidden="true"/>
        <span aria-live="polite">{active.decisions.length} of {active.ids.length} decided</span>
        <span className="decision-meter" aria-hidden="true">{active.ids.map(id =>
          <b key={id} data-settled={active.decisions.some(d => d.pitchId === id)}/>)}</span>
      </div>
      <h2 ref={titleRef} tabIndex={-1} id="deck-title">{deckPrompt(active,seen,ready)}</h2>
    </div>
    {seen.length >= 2 && <button type="button" ref={compareRef} className="compare-trigger"
      disabled={!ready} aria-haspopup="dialog" onClick={onCompare}>
      <Columns3 size={17} aria-hidden="true"/>Compare pitches
    </button>}
  </div>;
}

export function PitchComparison({ active, seen, onPick }: {
  active: ActiveRound; seen: number[]; onPick: (id: number) => void;
}) {
  return <div className="pitch-comparison">
    <h2 id="comparison-title" tabIndex={-1}>Compare pitches</h2>
    <table>
      <caption>Potential gain or loss on the same $100 investment.</caption>
      <colgroup><col className="company-column"/><col/><col/><col/></colgroup>
      <thead><tr><th scope="col">Company</th><th scope="col">Hit chance</th><th scope="col">On a hit</th><th scope="col">On a miss</th></tr></thead>
      <tbody>{active.ids.filter(id => seen.includes(id)).map(id => {
        const pitch = pitches[id];
        const decision = active.decisions.find(d => d.pitchId === id);
        return <tr key={id}>
          <th scope="row">
            <button className="compare-company" onClick={() => onPick(id)}
              aria-label={(decision ? 'Review ' : 'Open ') + pitch.name}>
              <PitchArt pitch={pitch}/>
              <span><strong>{pitch.name}</strong><small data-decided={!!decision}>{decision ? decision.stake ? 'Invested' : 'Passed' : pitch.sector}</small></span>
              <ArrowUpRight size={14} aria-hidden="true"/>
            </button>
          </th>
          <td>{Math.round(pitch.probability*100)}%</td>
          <td className="gain">{signed(hitNet(pitch,100))}</td>
          <td className="loss">{signed(missNet(pitch,100))}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
