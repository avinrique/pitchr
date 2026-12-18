import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Spade, Trophy, Users, Wallet, Volume2, VolumeX } from 'lucide-react';
import { useDevice } from './device';
import { InstallPrompt } from './InstallPrompt';
import { BrandMark, money } from './Home';
import { RoundTable } from './RoundTable';
import { useInvestor } from './investorGame';
import { InvestorTicket } from './InvestorTicket';
import { InvestorReview } from './InvestorReview';
import { Glossary } from './Play';
import { Intro } from './Intro';
import { SketchfabWheel } from './SketchfabWheel';
import { PortfolioCard } from './PortfolioCard';
import { CoinBalance } from './CoinBalance';
import { setSfxEnabled, useSfxEnabled } from './sfx';
import { Multiplayer } from './multiplayer/Multiplayer';
import { mp } from './multiplayer/api';
import { LeaderboardView } from './leaderboard/LeaderboardView';
import { useSoloScores } from './leaderboard/useSoloScores';

const introKey = 'pitch-roulette-intro-salon-v2';
function needsIntro() {
  try { return sessionStorage.getItem(introKey) !== 'seen'; } catch { return true; }
}

export default function App() {
  const { bankroll, round, learned, xp, phase, campaignStart } = useInvestor();
  const [intro, setIntro] = useState(needsIntro);
  const [glossary, setGlossary] = useState(false);
  const [board, setBoard] = useState(false);
  useSoloScores();
  const [multi, setMulti] = useState(() => new URLSearchParams(location.search).has('room') || !!mp.savedSeat());
  const shell = useRef<HTMLDivElement>(null);
  const portfolio = useRef<HTMLDialogElement>(null);
  const wallet = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const spinning = phase === 'spinning';
  const phone = useDevice() === 'phone';
  const go = (to: 'play' | 'multi' | 'board' | 'learn') => { setMulti(to === 'multi'); setBoard(to === 'board'); setGlossary(to === 'learn'); };
  const at = board ? 'board' : glossary ? 'learn' : multi ? 'multi' : 'play';
  const finishIntro = useCallback(() => {
    try { sessionStorage.setItem(introKey, 'seen'); } catch { /* Continue for this visit. */ }
    setIntro(false);
  }, []);
  useEffect(() => {
    if (intro || spinning) return;
    const title = main.current?.querySelector<HTMLElement>('h2');
    if (title) { title.tabIndex = -1; title.focus({ preventScroll:true }); }
    window.scrollTo({top:0, behavior:'instant'});
  }, [phase, intro, glossary, multi, round, spinning, board]);

  return <>
    <div ref={shell} className="shell shell-at-table" inert={intro}>
      <header className="topbar">
        <div className="brand"><BrandMark/><div><span className="eyebrow">Pitch Roulette · Indian startups</span><h1>Founding Sharks</h1></div></div>
        <div className="header-actions">
          {!multi && <button ref={wallet} className="bank-trigger" aria-controls="table-ledger" onClick={() => portfolio.current?.showModal()}
            aria-haspopup="dialog" aria-label={'Portfolio, bankroll '+money(bankroll)} disabled={spinning}>
            <Wallet size={18}/><CoinBalance value={bankroll} anchor={wallet}/></button>}
          <button className="button nav-btn" disabled={spinning} onClick={() => { setMulti(!multi); setGlossary(false); setBoard(false); }} aria-pressed={multi}>
            {multi ? <ArrowLeft size={17}/> : <Users size={17}/>} {multi ? 'Solo game' : 'Multiplayer'}</button>
          <button className="button nav-btn" disabled={spinning} onClick={() => { setBoard(!board); setGlossary(false); }} aria-pressed={board}>
            {board ? <ArrowLeft size={17}/> : <Trophy size={17}/>} {board ? 'Back' : 'Leaderboard'}</button>
          <SoundToggle/>
          <button className="button learn-trigger nav-btn" disabled={spinning} onClick={() => { setGlossary(!glossary); setBoard(false); }}>
            {glossary ? <ArrowLeft size={17}/> : <BookOpen size={17}/>} {glossary ? 'Back' : 'Learn'}</button>
        </div>
      </header>
      <PortfolioCard dialog={portfolio} wallet={wallet} start={campaignStart} bankroll={bankroll} round={round} learned={learned.length} xp={xp}/>
      <main ref={main}>
        {board ? <LeaderboardView/> : glossary ? <Glossary learned={learned}/> : multi ? <Multiplayer/> : <>
          <RoundTable key={round} suspended={intro}/>
          {phase === 'allocate' && <InvestorTicket/>}
          {phase === 'review' && <InvestorReview/>}
        </>}
      </main>
      <footer className="footer"><a className="text-button guide-link" href={import.meta.env.BASE_URL+"how-to-play/"}>How to play · 3D walkthrough</a><SketchfabWheel disabled={spinning}/>
        <button className="text-button" disabled={spinning} onClick={() => setIntro(true)}>Replay intro</button>
        <p className="coin-note">Gold Coins are virtual and have no cash value. Startup stories are dramatised from public sources.</p></footer>
    </div>
    {/* On a phone the header's navigation moves to app-style tabs along the bottom. */}
    {phone && !intro && <nav className="tabbar" aria-label="Main">
      {([['play', 'Play', Spade], ['multi', 'Multiplayer', Users], ['board', 'Leaders', Trophy], ['learn', 'Learn', BookOpen]] as const).map(([id, label, Icon]) =>
        <button key={id} type="button" disabled={spinning} aria-current={at === id ? 'page' : undefined} onClick={() => go(id)}><Icon size={22}/>{label}</button>)}
    </nav>}
    {phone && !intro && <InstallPrompt/>}
    {intro && <Intro onDone={finishIntro} shell={shell}/>}
  </>;
}

function SoundToggle() {
  const on = useSfxEnabled();
  return <button className="button sound-toggle" onClick={() => setSfxEnabled(!on)} aria-pressed={on}
    aria-label={on ? 'Sound effects on' : 'Sound effects off'} title={on ? 'Turn sound effects off' : 'Turn sound effects on'}>
    {on ? <Volume2 size={17}/> : <VolumeX size={17}/>}</button>;
}
