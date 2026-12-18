import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Check, X } from 'lucide-react';
import { CompanyBrief } from './CompanyBrief';
import { pitches, glossary } from './data';
import { investor, useInvestor } from './investorGame';
import { quizFor } from './investorCases';
import { money } from './Home';
import { QUIZ_PENALTY, QUIZ_REWARD } from '../shared/economy.mjs';
import { PitchArt } from './PitchArt';

function DeskDialog({ titleId, close, children, kind }: {titleId:string;close:()=>void;children:ReactNode;kind:string}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('#'+titleId)?.focus({preventScroll:true});
    return () => dialog?.close();
  },[titleId]);
  return <dialog ref={ref} className={'pitch-popup founder-dialog '+kind} aria-labelledby={titleId}
    onCancel={e => {e.preventDefault(); close();}}>
    <div className="founder-dialog-tools"><button type="button" onClick={close} aria-label="Close and return to table"><X size={18}/>Close</button></div>
    {children}
  </dialog>;
}

export function FounderDetail({id, close, compare, dealtFrom}: {id:number;close:()=>void;compare:()=>void;dealtFrom?:DOMRect}) {
  return <DeskDialog titleId="pitch-title" close={close} kind="founder-detail">
    <CompanyBrief pitch={pitches[id]} spotlight dealtFrom={dealtFrom}/>
    <div className="founder-dialog-footer">
      <button className="button" onClick={compare}><ArrowLeft size={16}/>Compare founders</button>
      <button className="button primary" onClick={() => { close(); investor.reserve(id); }}>Reserve this founder</button>
    </div>
  </DeskDialog>;
}

export function FounderComparison({close, open}: {close:()=>void;open:(id:number)=>void}) {
  const {ids, revealed} = useInvestor();
  return <DeskDialog titleId="compare-title" close={close} kind="compare-founders">
    <div className="desk-sheet-heading"><h2 id="compare-title" tabIndex={-1}>Compare founders</h2>
      <p>{revealed.length < ids.length && 'Turn over more cards to add founders here. '}Scarcer offers cover fewer numbers on the wheel. Reserve one to guarantee access.</p></div>
    <ul className="founder-list">{ids.filter(id => revealed.includes(id)).map(id => {
      const p = pitches[id];
      return <li key={id}><button type="button" onClick={() => open(id)}>
        <PitchArt pitch={p}/><span><small>{p.sector}</small><strong>{p.name}</strong>
        <span>{p.traction}</span><em>Risk · {p.risk}</em></span><ArrowUpRight size={16}/></button></li>;
    })}</ul>
  </DeskDialog>;
}

export function TermQuiz({close}: {close:()=>void}) {
  const {ids,round,quizAnswer,quizCoins} = useInvestor();
  const quiz = quizFor(ids,round);
  const [definition,setDefinition] = useState(false);
  return <DeskDialog titleId="quiz-title" close={close} kind="term-quiz">
    <div className="desk-sheet-heading"><span className="eyebrow"><BookOpen size={16}/>Deal check · {quiz.company} · +{money(QUIZ_REWARD)} right, −{money(QUIZ_PENALTY)} wrong</span>
      <h2 id="quiz-title" tabIndex={-1}>What would an angel want to know?</h2>
      <button className="text-button" onClick={() => {if (!definition) investor.learn(quiz.term); setDefinition(!definition);}}
        aria-expanded={definition}>{definition ? 'Hide' : 'What is'} {quiz.term.toLowerCase()}?</button>
      {definition && <p className="quiz-definition">{glossary[quiz.term]}</p>}
      <p className="quiz-question">{quiz.prompt}</p>
      <div className="quiz-options">{quiz.options.map((opt,i) => <button key={i} disabled={quizAnswer !== null}
        className="button" data-state={quizAnswer === null ? '' : i === quiz.answer ? 'correct' : i === quizAnswer ? 'chosen' : ''}
        onClick={() => investor.answer(i)}>{opt}{quizAnswer !== null && i === quiz.answer && <Check size={17}/>}</button>)}</div>
      {quizAnswer !== null && <div className="quiz-feedback" role="status"><strong>{quizAnswer === quiz.answer ? `Correct · +${money(quizCoins)} and 8 XP` : `Wrong · −${money(-quizCoins)}. Answer: ${quiz.options[quiz.answer]}`}</strong>
        <p>{quiz.explanation}</p><button className="button" onClick={close}>Back to founders</button></div>}
    </div>
  </DeskDialog>;
}
