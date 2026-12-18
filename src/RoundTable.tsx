import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Columns3, RotateCw } from 'lucide-react';
import { pitches } from './data';
import { campaignTarget, investor, pocketsFor, useInvestor } from './investorGame';
import { FounderComparison, TermQuiz } from './FounderDesk';
import { TablePitch } from './founding/TablePitch';
import { unlockSpeech } from './founding/voice';
import { cardIndex } from './pitchCardPrint';
import { PrintedPitchFace } from './PrintedPitchFace';
import { money, roundLabel } from './Home';
import { europeanPockets, SPIN_DURATION_MS, type PlaySpin } from './wheelSpin';
import { NumberPicker } from './NumberPicker';
import { TableStill } from './TableStill';
import { FallbackSpin } from './FallbackSpin';
import { PitchArt } from './PitchArt';
import type { PitchCardSlot } from './PitchCardScene';
import './playable-wheel.css';
import './roulette-desk.css';
import './pitch-table.css';
import './investor-desk.css';
import './founder-flip.css';
import { ChipStack } from './TableChips';
import { ChipTray, useFeltBank } from './FeltBank';
import './felt-bank.css';

const PlayableWheel = lazy(() => import('./PlayableWheel'));
// Projected card centers and sizes (%) in each photograph of the empty table.
const printSlots = [
  [[17.158,44.486,12.177,37.180],[23.113,32.605,20.099,27.572]],
  [[33.478,49.624,12.224,36.813],[50,32.779,20.089,27.087]],
  [[50,51.338,12.239,36.098],[76.886,32.605,20.099,27.572]],
  [[66.522,49.624,12.224,36.813],[35.769,69.053,21.311,30.786]],
  [[82.842,44.486,12.177,37.180],[64.231,69.053,21.311,30.786]],
];

class TableBoundary extends Component<{ children: ReactNode; unavailable: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.unavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

type Panel = 'compare' | 'quiz' | number | null;

function PocketMap({groups, pick}: {groups:ReturnType<typeof pocketsFor>;pick:number|null}) {
  return <ul className="pocket-map" aria-label="Companies and their wheel numbers">{groups.map(({id,numbers}) =>
    <li key={id} data-called={pick !== null && numbers.includes(pick)}>
      <strong>{numbers[0]}–{numbers.at(-1)}</strong>
      <span>{pitches[id].name}</span>
    </li>)}</ul>;
}

export function RoundTable({suspended}: {suspended:boolean}) {
  const state = useInvestor();
  const { ids, revealed, round, reserved, second, phase, pick, pocket, spinEndAt, quizAnswer, campaignStart, callStake, stakes } = state;
  const board = useRef<HTMLDivElement>(null);
  const bank = useFeltBank(board, state);
  const allocating = phase === 'allocate';
  const review = phase === 'review';
  const wheel = phase === 'wheel' || phase === 'spinning';
  const showDeck = !wheel;
  const playableOffer = (id:number) => allocating && (id === reserved || id === second);
  const faceIds = allocating ? ids.filter(playableOffer) : review ? ids : revealed;
  const receipt = review ? state.journal.at(-1) : undefined;
  const scout = phase === 'scout';
  const spinning = phase === 'spinning';
  const reduced = useReducedMotion();
  const [renderer,setRenderer] = useState<'loading'|'live'|'fallback'>('loading');
  const ready = useCallback(() => setRenderer(v => v === 'fallback' ? v : 'live'),[]);
  const unavailable = useCallback(() => setRenderer('fallback'),[]);
  const [panel,setPanel] = useState<Panel>(null);
  const dealtFrom = useRef<DOMRect | undefined>(undefined);
  const [slots,setSlots] = useState<PitchCardSlot[]>([]);
  const [highlighted,highlight] = useState<number|null>(null);
  const [flipping,setFlipping] = useState<number|null>(null);
  const flipTimer = useRef<number|null>(null);
  const [freshDeal] = useState(() => revealed.length === 0);
  useEffect(() => () => {
    if (flipTimer.current !== null) window.clearTimeout(flipTimer.current);
  },[]);
  const [picker,setPicker] = useState(false);
  const [play,setPlay] = useState<PlaySpin|null>(null);
  const [landed,setLanded] = useState(false);
  const spinButton = useRef<HTMLButtonElement>(null);
  const callButton = useRef<HTMLButtonElement>(null);
  const groups = reserved === null ? [] : pocketsFor(ids,reserved);
  useEffect(() => {
    if (renderer !== 'loading' || suspended) return;
    const timer = window.setTimeout(unavailable,7000);
    return () => clearTimeout(timer);
  },[renderer,suspended,unavailable]);
  useEffect(() => {
    if (!spinning) return;
    const remaining = Math.max(0,spinEndAt - Date.now());
    const show = window.setTimeout(() => setLanded(true),Math.max(0,remaining-(reduced ? 120 : 750)));
    let finish: number;
    function finishSpin() {
      const left = spinEndAt - Date.now();
      if (left > 0) finish = window.setTimeout(finishSpin, left);
      else investor.land();
    }
    finish = window.setTimeout(finishSpin, remaining);
    return () => { clearTimeout(show); clearTimeout(finish); };
  },[spinning,spinEndAt,reduced]);

  function spin() {
    if (phase !== 'wheel' || pick === null || suspended) return;
    const result = europeanPockets[Math.floor(Math.random()*europeanPockets.length)];
    if (renderer === 'loading') unavailable();
    setPlay({ pocket:result, duration:reduced ? 0 : SPIN_DURATION_MS, startedAt:performance.now() });
    investor.spin(result,reduced ? 120 : SPIN_DURATION_MS + 750);
  }
  function closePicker(chosen = false) {
    setPicker(false);
    requestAnimationFrame(() => {
      const target = chosen ? board.current?.querySelector<HTMLButtonElement>('.felt-call-card') ?? spinButton.current : callButton.current;
      target?.focus({preventScroll:true});
    });
  }
  const canPickCard = (id:number) => !suspended && panel === null && renderer !== 'loading' && (playableOffer(id) || (scout && flipTimer.current === null));
  function pickCard(id:number) {
    if (!canPickCard(id)) return;
    if (scout) unlockSpeech();
    if (allocating) { bank.place(id); return; }
    dealtFrom.current = board.current?.querySelector<HTMLElement>(`[data-table-card="${id}"]`)?.getBoundingClientRect();
    if (revealed.includes(id)) {
      setPanel(id);
      return;
    }
    if (!reduced) {
      setFlipping(id);
      // Open the founder after the visible card finishes turning.
      flipTimer.current = window.setTimeout(() => {
        flipTimer.current = null;
        setFlipping(null);
        setPanel(id);
      },620);
    } else {
      setPanel(id);
    }
    investor.reveal(id);
  }
  const cards = showDeck ? {ids,revealed:faceIds,decisions:[],animateDeal:scout && freshDeal,flipping,highlighted,onPick:pickCard,canPick:canPickCard,
    onLayout:setSlots,onDealComplete:ready} : undefined;
  const projected = showDeck && renderer === 'live' && slots.length === ids.length;
  if (phase === 'wild') return <section className="roulette-desk wild-desk">
    <div className="investor-heading"><div><p className="eyebrow">Hand {roundLabel(round)} of 10 · Exact call</p>
      <h2>Investor’s choice</h2><p>You called {pick} and the ball landed on {pocket}. {pitches[reserved!].name} is reserved.
        Choose any other founder for your second offer.{callStake > 0 && bank.called !== null && ' Your '+money(callStake)+' in chips stays on '+pitches[bank.called].name+' if you choose it. Otherwise the chips come back to your tray.'}</p></div></div>
    <div className="wild-options">{ids.filter(id => id !== reserved).map(id => <button className="wild-founder" key={id} onClick={() => investor.choose(id)}>
      <PitchArt pitch={pitches[id]}/><span><small>{pitches[id].sector}</small><strong>{pitches[id].name}</strong><span>{pitches[id].hook}</span></span>
      <ArrowUpRight size={18}/></button>)}</div>
  </section>;
  return <section className="roulette-desk investor-desk" aria-labelledby="desk-title">
    <header className="investor-heading"><div>
      <p className="eyebrow">Hand {roundLabel(round)} of 10 <span>·</span> Target {money(campaignTarget(campaignStart))}</p>
      <h2 id="desk-title" tabIndex={-1}>{scout ? 'The founder table' : allocating ? 'Place your investment chips' : review ? 'Your investments settle' : 'Spin for your second offer'}</h2>
      <p>{scout ? 'Pick a card to meet its founder. Reserve the pitch you want to back.'
        : allocating ? 'Choose a chip, then tap or drop it on either face-up founder. Choose Take back to remove chips. Confirm your reasons below.'
        : review ? 'See how much each investment earned or lost. The receipt below explains the company results.'
        : pitches[reserved!].name+' is reserved. Call a number to see its founder and place chips. An exact call lets you choose any second founder.'}</p>
    </div>{scout && <div className="scout-progress">
      <span className="hand-tally" aria-hidden="true">{ids.map(id => <i key={id} data-seen={revealed.includes(id)} data-red={id % 2 === 1}>{revealed.includes(id) ? cardIndex(id) : '♠'}</i>)}</span>
      <span aria-live="polite">{revealed.length} of {ids.length} founders revealed</span>
    </div>}</header>
    {wheel && <PocketMap groups={groups} pick={pick}/>}
    <div className="felt-board" ref={board}>
      <div className={'table-room'+(showDeck ? ' deal-stage' : '')} data-renderer={renderer} data-projected={projected} data-deal-prints={scout && freshDeal && !reduced && !suspended && renderer === 'fallback'} data-spinning={spinning}>
        {!suspended && renderer !== 'fallback' && <TableBoundary unavailable={unavailable}><Suspense fallback={null}>
          <PlayableWheel spin={wheel ? play : null} selected={wheel ? pick : null} onSelect={bank.call} ready={renderer === 'live'} onReady={ready}
            unavailable={unavailable} cards={cards}/>
        </Suspense></TableBoundary>}
        {renderer !== 'live' && (showDeck ? <div className="card-table-felt" aria-hidden="true"/> :
          <TableStill selected={pick} selectable={!spinning} onSelect={bank.call} onOpen={() => setPicker(true)}/>)}
        {renderer === 'fallback' && spinning && play && play.duration > 0 && <FallbackSpin spin={play}/>}
        {landed && spinning && <div role="status" className="landed-call"><span>Landed</span><strong>{pocket}</strong></div>}
        <div className="wheel-center" aria-hidden="true"/>
        {scout && <div className="table-seat" aria-hidden="true"><b>D</b><span>Dealer</span></div>}
        {showDeck && (!scout || renderer !== 'live' || projected) && <div className="deck-targets" role="group" aria-label="Founder pitch cards">{ids.map((id,index) => {
          const [wide,phone] = printSlots[index];
          const faceUp = faceIds.includes(id);
          const position = receipt?.positions.find(p => p.id === id);
          const label = scout ? (faceUp ? 'Read pitch for '+pitches[id].name : 'Turn over founder card '+(index+1)+' of '+ids.length)
            : playableOffer(id) ? (bank.taking ? 'Take chips back from ' : 'Place chips on ')+pitches[id].name : pitches[id].name;
          const cardTag = allocating ? (playableOffer(id) ? pitches[id].name : '') : position
            ? position.stake ? (position.net > 0 ? '+' : '')+money(position.net)+' net' : 'Passed' : '';
          const slot = projected ? slots.find(s => s.id === id) : undefined;
          const style = {'--slot':index, '--ink-w':phone[2]+'cqw','--ink-h':phone[3]+'cqh',
            '--wx':wide[0]+'%','--wy':wide[1]+'%','--ww':wide[2]+'%','--wh':wide[3]+'%',
            '--sx':phone[0]+'%','--sy':phone[1]+'%','--sw':phone[2]+'%','--sh':phone[3]+'%',
            ...(slot ? {left:slot.x*100+'%',top:slot.y*100+'%',width:slot.width*100+'%',height:slot.height*100+'%'} : {})} as CSSProperties;
          return <button type="button" className="dealt-target" key={id} style={style} data-face-up={faceUp}
            data-table-card={id} data-investable={playableOffer(id)} aria-label={playableOffer(id) ? label+', '+money(stakes[id] ?? 0)+' placed' : label} disabled={!scout && !playableOffer(id)}
            aria-haspopup={scout ? 'dialog' : undefined} aria-disabled={!canPickCard(id)}
            onDragOver={playableOffer(id) ? bank.over : undefined} onDrop={event => { if (playableOffer(id)) bank.drop(event, id); }}
            onPointerEnter={() => highlight(id)} onPointerLeave={() => highlight(null)} onFocus={() => highlight(id)} onBlur={() => highlight(null)} onClick={() => pickCard(id)}>
            {!slot && <span className="paper-card" data-front={faceUp} aria-hidden="true">
              <span className="paper-side paper-back" style={{backgroundImage:`url(${import.meta.env.BASE_URL}assets/casino/pitch-back-${index+1}.webp)`}}/>
              {faceUp && <span className="paper-side paper-front"><PrintedPitchFace pitch={pitches[id]} index={index}/></span>}
            </span>}
            {allocating && <ChipStack amount={stakes[id] ?? 0} denominations={bank.values}/>}
            {cardTag && <span className="felt-card-tag" data-net={position ? Math.sign(position.net) : undefined}>{cardTag}</span>}
          </button>;
        })}</div>}
        {wheel && bank.called !== null && <button type="button" className="felt-call-card"
          data-table-card={bank.called} disabled={spinning} aria-label={(bank.taking ? 'Take chips back from ' : 'Place chips on ')+pitches[bank.called].name+', '+money(callStake)+' placed'}
          onClick={() => bank.place(bank.called!)} onDragOver={bank.over} onDrop={event => bank.drop(event, bank.called!)}>
          <PitchArt pitch={pitches[bank.called]}/><span><small>Called {pick}</small><strong>{pitches[bank.called].name}</strong></span>
          <ChipStack amount={callStake} denominations={bank.values}/>
        </button>}
        {review && <span data-house-tray="" className="felt-house">Dealer tray</span>}
      </div>
      {!scout && <ChipTray bank={bank} editable={allocating || (phase === 'wheel' && pick !== null)}/>}
    </div>
    {scout && <div className="scout-actions"><button className="button" disabled={!revealed.length || flipping !== null} onClick={() => setPanel('compare')}><Columns3 size={16}/>Compare founders</button>
      <button className="button" disabled={flipping !== null} onClick={() => setPanel('quiz')}><BookOpen size={16}/>{quizAnswer === null ? 'Deal check · win or lose coins' : 'Review deal check'}</button></div>}
    {phase === 'wheel' && pick !== null && <p className="felt-hint">Tap a chip, then the called founder’s card. If another founder opens, your chips return to your tray.</p>}
    {allocating && callStake > 0 && bank.called !== null && <p className="felt-hint">{money(callStake)} {bank.called === second ? 'carried over to '+pitches[second!].name : 'returned to your tray when '+pitches[second!].name+' opened'}.</p>}
    {wheel && <div className="desk-rail" data-has-pick={pick !== null}>
      <div className="rail-pick" role="status"><span className="rail-chip" data-selected={pick !== null}>{pick ?? '–'}</span>
        <div><span className="rail-caption">Your call</span><strong>{pick === null ? 'Choose a number' : 'Investor’s choice on '+pick}</strong></div></div>
      <div className="rail-actions"><button className="pick-trigger" ref={callButton} disabled={spinning} onClick={() => setPicker(true)}>
        {pick === null ? 'Call a number' : 'Change call · '+pick}</button>
        <button className="desk-spin" ref={spinButton} disabled={pick === null || spinning} onClick={spin}><RotateCw size={16}/>{spinning ? 'Spinning…' : 'Spin for access'}</button></div>
    </div>}
    {picker && <NumberPicker selected={pick} groups={groups} onPick={n => {bank.call(n);closePicker(true);}} onClose={() => closePicker()}/>}
    {scout && panel === 'compare' && <FounderComparison close={() => setPanel(null)} open={id => { dealtFrom.current = undefined; setPanel(id); }}/>}
    {scout && panel === 'quiz' && <TermQuiz close={() => setPanel(null)}/>}
    {!suspended && scout && typeof panel === 'number' && revealed.includes(panel) && <TablePitch key={panel} id={panel} close={() => setPanel(null)} compare={() => setPanel('compare')}/>}
  </section>;
}
