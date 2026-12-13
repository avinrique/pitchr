import { AlertTriangle, ExternalLink, Flag, Landmark, Rocket, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import type { StartupGame } from './types.ts';
import { formatDate, judge, publisherOf, verifiedOn, type Decision, type Research } from './research.ts';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type { Decision } from './research.ts';

const verdictText = {
  right: 'Good call',
  wrong: 'The evidence went the other way',
  neutral: 'Too close to call',
};

const ratingClass: Record<string, string> = {
  'Strong Success': 'strong', Success: 'success', Uncertain: 'uncertain', Failure: 'failure',
};

interface Props { startup: StartupGame; research: Research; decision: Decision; onDone: () => void; doneLabel?: string; decided?: boolean }

export function Timeline({ startup, research: r, decision, onDone, doneLabel = 'Back to the table', decided = true }: Props) {
  const verdict = judge(decision, r.goldStandard.rating);
  const funding = r.roundType === 'shark-tank'
    ? { title: `Shark Tank India, Season ${r.season}`, date: r.airDate ? formatDate(r.airDate) : 'Season 1 (2021–22)', body: `${r.dealText?.replace(/\.$/, '')}.`, extra: r.dealClosedNote }
    : { title: `${r.roundType === 'angel' ? 'Angel' : 'Seed'} round`, date: r.roundDate ?? '', body: `${cap(r.roundAmountText?.replace(/\.$/, '') ?? '')}. Investors: ${r.investors.join(', ')}.`, extra: undefined };

  return (
    <motion.section className="fs-timeline" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45 }}
      aria-labelledby="fs-timeline-title">
      <header className="fs-tl-head">
        <p className="fs-eyebrow">Past to present</p>
        <h2 id="fs-timeline-title" tabIndex={-1}>What really happened to {startup.pitchName}</h2>
        {decided && <div className={`fs-verdict fs-verdict-${verdict}`}>
          <span>You {decision === 'invest' ? 'invested' : 'passed'}.</span> <strong>{verdictText[verdict]}</strong>
        </div>}
        <div className={`fs-rating fs-rating-${ratingClass[r.goldStandard.rating]}`}>
          <span className="fs-rating-label">Gold Standard</span>
          <strong>{r.goldStandard.rating}</strong>
          <span className="fs-rating-mult">{r.goldStandard.multiplier}×</span>
        </div>
      </header>

      <ol className="fs-tl">
        <li>
          <span className="fs-tl-icon"><Flag size={16} /></span>
          <div><h3>The original pitch <small>{startup.era === 'past' ? startup.pitchYear : 'Season 1'}</small></h3>
            <p>{r.product}</p>
            <p className="fs-muted">Ask in the pitch: {startup.askLabel}. Equity: {startup.equityLabel}. Real founders: {r.founders.join(', ')}.</p></div>
        </li>
        <li>
          <span className="fs-tl-icon"><Landmark size={16} /></span>
          <div><h3>{funding.title} <small>{funding.date}</small></h3>
            <p>{funding.body}</p>
            {funding.extra && <p className="fs-muted">{funding.extra}</p>}</div>
        </li>
        {r.milestones.map((m, i) => (
          <li key={i}>
            <span className="fs-tl-icon"><Rocket size={16} /></span>
            <div><h3><small>{formatDate(m.date)}</small></h3>
              <p>{m.event} <a href={m.sourceUrl} target="_blank" rel="noreferrer" className="fs-src">{publisherOf(m.sourceUrl)} <ExternalLink size={11} /></a></p></div>
          </li>
        ))}
        <li className="fs-tl-now">
          <span className="fs-tl-icon">{r.outcome === 'failed' ? <TrendingDown size={16} /> : <TrendingUp size={16} />}</span>
          <div><h3>Status now <small>as of {formatDate(r.currentStatusAsOf)}</small></h3><p>{r.currentStatus}</p></div>
        </li>
      </ol>

      <div className="fs-card">
        <h3><Sparkles size={16} /> Why it {r.outcome === 'failed' ? 'failed' : r.outcome === 'grew' ? 'grew' : 'grew, then struggled'}</h3>
        <p>{r.whyGrewOrFailed}</p>
      </div>
      <div className="fs-card">
        <h3>Why it scores {r.goldStandard.rating} ({r.goldStandard.multiplier}×)</h3>
        <p>{r.goldStandard.reason}</p>
      </div>

      {r.unverified.length > 0 && (
        <details className="fs-card fs-unverified">
          <summary><AlertTriangle size={16} /> Unconfirmed or disputed information ({r.unverified.length})</summary>
          <ul>{r.unverified.map((u, i) => <li key={i}>{u}</li>)}</ul>
        </details>
      )}

      <details className="fs-card fs-sources">
        <summary>Sources ({r.sources.length})</summary>
        <ul>{r.sources.map((s, i) => (
          <li key={i}>
            <a href={s.url} target="_blank" rel="noreferrer">{s.publisher || publisherOf(s.url)}{s.publishedDate ? `, ${formatDate(s.publishedDate)}` : ''} <ExternalLink size={11} /></a>
            <span className="fs-muted"> · {s.claim}</span>
          </li>
        ))}</ul>
      </details>

      <p className="fs-footnote">Facts last verified on {formatDate(verifiedOn)}. The pitch you watched is a dramatisation with a stylised character and an original script based on these sources. It is not the real founder’s likeness or voice.</p>
      <button className="fs-btn fs-btn-gold fs-wide" onClick={onDone}>{doneLabel}</button>
    </motion.section>
  );
}
