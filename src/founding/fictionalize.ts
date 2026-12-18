import { deckById } from './deck.ts';
import { researchById } from './research.ts';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Retells real, sourced text under the startup's fictional identity: the company's real names become its fictional
 * name, and each real founder becomes "the founder" (or a fictional founder's name when the counts match).
 * The build script and tests check that no real name survives in anything the game shows.
 */
export function fictionalize(startupId: string, text: string): string {
  const d = deckById(startupId);
  const r = researchById(startupId);
  if (!d || !text) return text;
  const swaps: [string, string][] = d.aliases.map(a => [a, d.fictionalName]);
  r?.founders.forEach((f, i) => {
    const name = f.replace(/\s*\(.*\)$/, '');
    const stand = d.fictionalFounders[i]?.name ?? 'a co-founder';
    swaps.push([name, stand]);
    const first = name.split(' ')[0];
    const last = name.split(' ').at(-1);
    if (first && first.length > 2) swaps.push([first, stand.split(' ')[0]!]);
    if (last && last !== first && last.length > 2) swaps.push([last, stand.split(' ').at(-1)!]);
  });
  swaps.sort((x, y) => y[0].length - x[0].length);
  let out = text;
  for (const [from, to] of swaps) {
    out = out.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escape(from)}(?=$|[^\\p{L}\\p{N}])`, 'giu'), `$1${to}`);
  }
  return out;
}
