import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type RefObject } from 'react';
import { money } from './Home';
import { DenominationChip, flyChips } from './TableChips';
import { calledFounder, investor, perFounderCap, useInvestor, type InvestorState } from './investorGame';

const chipDrag = 'application/x-pitch-roulette-chip';
function denominations(cap: number) {
  let unit = 100;
  while (unit > cap && unit > 1) unit /= 10;
  return [...new Set([unit, Math.round(unit * 2.5), unit * 5].map(n => Math.min(cap, n)))].filter(n => n > 0);
}

export function useFeltBank(board: RefObject<HTMLDivElement | null>, state: InvestorState) {
  const { phase, start, stakes, callStake, journal, ids, reserved, pick, second } = state;
  const cap = perFounderCap(start);
  const values = denominations(cap);
  const [chosen, select] = useState(100);
  const denomination = values.includes(chosen) ? chosen : values[0] ?? 0;
  const [taking, take] = useState(false);
  const previous = useRef(phase);
  const [settlementCash, setSettlementCash] = useState<number | null>(null);
  const receipt = journal.at(-1);
  const called = calledFounder(ids, reserved, pick);
  const placed = phase === 'allocate' ? Object.values(stakes).reduce((sum, stake) => sum + stake, 0) : callStake;
  const cash = phase === 'review' ? settlementCash ?? state.bankroll : start - placed;
  const flights = useRef(new Set<() => void>());
  useEffect(() => () => { for (const cancel of flights.current) cancel(); }, []);

  function move(id: number, delta: number) {
    const root = board.current;
    const tray = root?.querySelector<HTMLElement>('[data-player-tray]');
    const card = root?.querySelector<HTMLElement>('[data-table-card="' + id + '"]');
    if (!root || !tray || !card || !delta) return;
    const cancel = delta > 0 ? flyChips(root, tray, card, delta, 'place') : flyChips(root, card, tray, -delta, 'return');
    flights.current.add(cancel);
    window.setTimeout(() => flights.current.delete(cancel), 1150);
  }
  function place(id: number, amount = denomination, remove = taking) {
    const live = useInvestor.getState();
    const onCall = live.phase === 'wheel' && id === calledFounder(live.ids,live.reserved,live.pick);
    if (!onCall && !(live.phase === 'allocate' && (id === live.reserved || id === live.second))) return;
    const before = onCall ? live.callStake : live.stakes[id] ?? 0;
    const after = Math.max(0, Math.min(perFounderCap(live.start), before + (remove ? -amount : amount)));
    if (after === before) return;
    move(id, after - before);
    if (onCall) investor.setCallStake(after);
    else investor.stake(id, after);
  }
  function call(n: number) {
    if (phase !== 'wheel') return;
    if (called !== null && calledFounder(ids, reserved, n) !== called) move(called, -callStake);
    investor.call(n);
  }
  function drop(event: DragEvent, id: number) {
    if (!event.dataTransfer.types.includes(chipDrag)) return;
    event.preventDefault();
    const amount = Number(event.dataTransfer.getData(chipDrag));
    if (values.includes(amount)) place(id, amount, false);
  }

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = phase;
    const root = board.current;
    const tray = root?.querySelector<HTMLElement>('[data-player-tray]');
    if (!root || !tray) return;
    if (phase === 'allocate' && (before === 'spinning' || before === 'wild') && called !== null && called !== second && callStake) {
      const source = root.querySelector<HTMLElement>('[data-table-card="' + called + '"]');
      if (source) return flyChips(root, source, tray, callStake, 'return');
    }
    if (phase !== 'review' || before !== 'allocate' || !receipt) return;
    const house = root.querySelector<HTMLElement>('[data-house-tray]');
    if (!house || !root.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cleanups: (() => void)[] = [];
    let held = receipt.start - receipt.positions.reduce((sum, p) => sum + p.stake, 0);
    setSettlementCash(held);
    receipt.positions.forEach(({id, stake, net}, i) => {
      if (!stake) return;
      const card = root.querySelector<HTMLElement>('[data-table-card="' + id + '"]');
      const delay = i * 350;
      if (card) {
        if (net > 0) cleanups.push(flyChips(root, house, card, net, 'win', {delay}));
        if (net < 0) cleanups.push(flyChips(root, card, house, -net, 'loss', {delay}));
        cleanups.push(flyChips(root, card, tray, stake + net, 'return', {delay: delay + 800}));
      }
      held += stake + net;
      const balance = held;
      const timer = window.setTimeout(() => setSettlementCash(balance), delay + 1700);
      cleanups.push(() => window.clearTimeout(timer));
    });
    return () => cleanups.forEach(cancel => cancel());
  }, [board, phase, called, second, callStake, receipt]);

  const over = (event: DragEvent) => { if (event.dataTransfer.types.includes(chipDrag)) event.preventDefault(); };
  return { values, denomination, select, taking, take, place, call, drop, over, called, cash };
}

export function ChipTray({bank, editable}: {bank: ReturnType<typeof useFeltBank>; editable: boolean}) {
  return <div className="felt-tray">
    <div className="felt-wallet" data-player-tray=""><small>Cash in tray</small><strong aria-live="polite">{money(bank.cash)}</strong></div>
    {editable && <div className="felt-denominations" role="group" aria-label="Investment chips">
      {bank.values.map(amount => <button key={amount} type="button" draggable
        aria-label={'Select ' + money(amount) + ' chip'} aria-pressed={bank.denomination === amount}
        onClick={() => bank.select(amount)} onDragStart={event => {
          bank.select(amount); bank.take(false); event.dataTransfer.setData(chipDrag, String(amount)); event.dataTransfer.effectAllowed = 'copy';
        }}><DenominationChip amount={amount}/></button>)}
      <button type="button" className="felt-take" aria-pressed={bank.taking} onClick={() => bank.take(!bank.taking)}>Take back</button>
    </div>}
  </div>;
}
