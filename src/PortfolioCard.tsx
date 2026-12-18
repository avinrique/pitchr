import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { getRank, ranks } from './investorRanks';
import { Stats } from './Home';
import './portfolio-card.css';

const tiers = ['I', 'II', 'III', 'IV', 'V'];

export function PortfolioCard({ dialog, wallet, start, bankroll, round, learned, xp }: {
  dialog: RefObject<HTMLDialogElement | null>; wallet: RefObject<HTMLButtonElement | null>;
  start:number; bankroll: number; round: number; learned: number; xp: number;
}) {
  const [showRanks, setShowRanks] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const rank = getRank(xp);
  const next = ranks[rank.index + 1];

  useLayoutEffect(() => {
    if (!dialog.current?.open) return;
    const focus = showRanks ? heading.current : dialog.current.querySelector<HTMLButtonElement>('.rank-medal');
    focus?.focus({ preventScroll:true });
    dialog.current.scrollTop = 0;
  }, [showRanks, dialog]);

  return <dialog ref={dialog} id="table-ledger" className="progress-sheet" aria-labelledby="portfolio-title"
    onClose={() => { setShowRanks(false); wallet.current?.focus({ preventScroll:true }); }}
    onClick={event => {
      const sheet = event.currentTarget;
      if (event.target !== sheet) return;
      const rect = sheet.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
    }}>
    <div className="pick-heading">
      <h2 id="portfolio-title" tabIndex={-1} ref={heading}>{showRanks ? 'Rank ladder' : 'Portfolio'}</h2>
      <button className="desk-icon" aria-label="Close portfolio" onClick={() => dialog.current?.close()} autoFocus><X size={18}/></button>
    </div>
    {showRanks ? <div className="portfolio-ladder">
      <p className="ladder-next">{next ? <><strong>{next.threshold - xp} XP</strong> to {next.title}</> : <>All {ranks.length} ranks earned</>}</p>
      <ol>{ranks.map((step,index) =>
        <li key={step.threshold} data-unlocked={xp >= step.threshold} aria-current={rank.index === index ? 'step' : undefined}>
          <span className="ladder-tier" aria-hidden="true">{tiers[index]}</span>
          <span className="ladder-name">{step.title}{index === rank.index && <small>Current rank</small>}</span>
          <span className="ladder-threshold">{step.threshold} XP</span>
          {index < rank.index && <Check size={14} aria-label="Earned"/>}
        </li>)}</ol>
      <button type="button" className="ladder-back" onClick={() => setShowRanks(false)}><ArrowLeft size={16}/> Back to balance</button>
    </div> : <Stats start={start} portfolio={{tier:tiers[rank.index],openRanks:() => setShowRanks(true)}} bankroll={bankroll}
      round={round} learned={learned} rank={rank.title} xp={xp} next={rank.next}/>}
  </dialog>;
}
