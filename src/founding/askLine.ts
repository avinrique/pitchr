import { askNumber } from './realDeck.ts';
import type { StartupGame } from './types.ts';

/** ₹ amounts the way Indian investors say them: lakh below a crore, crore above. */
export function rupees(value: number) {
  if (value >= 1e7) return '₹' + Number((value / 1e7).toFixed(2)).toLocaleString('en-IN') + ' crore';
  return '₹' + Number((value / 1e5).toFixed(1)).toLocaleString('en-IN') + ' lakh';
}

/** The one question every card is about, with the terms on offer. Uses only the reported ask. */
export function investQuestion(startup: StartupGame) {
  const [ask, pre] = askNumber[startup.id] ?? [0, 0];
  const title = `Would you invest in ${startup.pitchName}?`;
  if (ask && pre) return { title, terms: `Asking ${rupees(ask)} for ${startup.equityLabel}`, value: `values the company at ${rupees(ask + pre)}` };
  if (startup.askLabel && startup.askLabel !== 'Undisclosed') return { title, terms: `Raising ${startup.askLabel.replace(/^About/, 'about')}`, value: 'equity on offer not made public' };
  return { title, terms: 'Round size not made public', value: 'equity on offer not made public' };
}
