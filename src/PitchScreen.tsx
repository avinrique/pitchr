import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Layers2 } from 'lucide-react';
import type { Pitch } from './data';
import { game, maxStake } from './game';
import { money } from './Home';
import { CompanyBrief } from './CompanyBrief';
import { InvestmentTicket } from './InvestmentTicket';
import './deal-card.css';

export function PitchScreen({ pitch, index, total, bankroll, onBack }: {
  pitch: Pitch; index: number; total: number; bankroll: number; onBack: () => void;
}) {
  const limit = maxStake(bankroll);
  const [request, setRequest] = useState(() => Math.max(1, Math.floor(bankroll / 20)));
  const amount = Math.min(limit,request);
  const [page, setPage] = useState<'brief'|'ticket'>('brief');
  const sheet = useRef<HTMLElement>(null);
  const ticketHeading = useRef<HTMLHeadingElement>(null);
  const changeFocus = useRef(false);

  function turn(to: 'brief'|'ticket') {
    changeFocus.current = true;
    setPage(to);
  }
  useLayoutEffect(() => {
    if (!changeFocus.current) return;
    changeFocus.current = false;
    const heading = page === 'ticket' ? ticketHeading.current : sheet.current?.querySelector<HTMLElement>('#pitch-title');
    heading?.focus({ preventScroll:true });
    heading?.closest('.memo-pane')?.scrollTo({top:0});
  },[page]);

  return <section ref={sheet} className="pitch-memo" data-page={page}>
    <header className="memo-toolbar">
      <div className="memo-card-index"><Layers2 size={16} aria-hidden="true"/>
        <span className="memo-position">Card {index+1} of {total}</span>
        {page === 'ticket' && <span className="memo-mobile-company">{pitch.name}</span>}
      </div>
      <button type="button" className="memo-back memo-back-table" onClick={onBack}><ArrowLeft size={15} aria-hidden="true"/> Back to table</button>
      {page === 'ticket' && <button type="button" className="memo-back memo-back-pitch" onClick={() => turn('brief')}><ArrowLeft size={15} aria-hidden="true"/> Back to pitch</button>}
    </header>
    <div className="memo-pane memo-brief" onFocusCapture={() => setPage('brief')}><CompanyBrief pitch={pitch}/></div>
    <div className="memo-pane memo-ticket" onFocusCapture={() => setPage('ticket')}><InvestmentTicket pitch={pitch} bankroll={bankroll} amount={amount}
      onAmount={setRequest} amountHeadingRef={ticketHeading}/></div>
    <footer className="memo-actions">
      <button type="button" className="memo-pass" onClick={() => game.decide(0)}>Pass</button>
      <button type="button" className="memo-primary memo-size" onClick={() => turn('ticket')}>Size investment <ArrowRight size={16} aria-hidden="true"/></button>
      <button type="button" className="memo-primary memo-invest" disabled={!amount} onFocus={() => setPage('ticket')} onClick={() => game.decide(amount)}>Invest {money(amount)}</button>
    </footer>
  </section>;
}
