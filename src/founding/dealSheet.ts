import { deckById } from './deck.ts';
import { askNumber } from './realDeck.ts';
import { rupees } from './askLine.ts';

export interface DealRow { label: string; value: string }

/**
 * What an angel investor would want on one card before deciding: the terms, the evidence and the gaps.
 * Everything comes from the sourced deck; "not disclosed" is stated, never filled in.
 */
export function dealSheet(id: string): { rows: DealRow[]; undisclosed: string[] } {
  const d = deckById(id);
  if (!d) return { rows: [], undisclosed: [] };
  const [ask, pre] = askNumber[id] ?? [0, 0];
  const card = (key: string) => d.pitch.cards.find(c => c.key === key)?.value ?? '';
  const known = (s: string) => s && !/^(Not publicly reported|Undisclosed|Not disclosed)/i.test(s);
  const rows: DealRow[] = [
    { label: 'Round', value: d.roundLabel },
    { label: 'Raising', value: known(d.askLabel) ? d.askLabel : 'Not disclosed' },
    { label: 'Stake offered', value: known(d.equityLabel) ? d.equityLabel : 'Not disclosed' },
    { label: 'Valuation', value: ask && pre ? `${rupees(pre)} before the money, ${rupees(ask + pre)} after` : 'Not disclosed' },
    { label: 'Traction', value: d.table.traction },
    { label: 'Business model', value: d.table.business },
    { label: 'Market', value: card('market') },
    { label: 'Team', value: d.fictionalFounders.map(f => `${f.name} (${f.role})`).join(', ') },
    { label: 'Biggest risk', value: d.table.risk },
  ];
  // Answers whose notes say a figure was never published: list them so the investor prices the gap in.
  const undisclosed = Object.values(d.answers).map(a => a.note?.match(/^Not publicly reported for this pitch: ([^.]+)\./)?.[1])
    .filter((x): x is string => !!x).flatMap(x => x.replace(/^an? /, '').replace(/ figure$/, '').split(/,? and |, /));
  return { rows, undisclosed: [...new Set(undisclosed)] };
}
