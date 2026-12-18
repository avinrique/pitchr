import data from './research.json' with { type: 'json' };
import type { GoldRating } from './types.ts';

export interface Source { claim: string; url: string; publisher: string; publishedDate: string | null; quote: string }
export interface Milestone { date: string; event: string; sourceUrl: string }

export interface Research {
  id: string;
  name: string;
  legalName: string | null;
  city: string;
  foundedYear: number | null;
  country?: string;
  founders: string[];
  sector: string;
  roundType: 'angel' | 'seed' | 'venture' | 'shark-tank';
  /** How the timeline titles the pitched round, e.g. "Series A". */
  roundTitle?: string;
  roundDate?: string;
  roundAmountText?: string;
  season?: number;
  episode?: number | null;
  airDate?: string | null;
  askText?: string;
  dealText?: string;
  dealStructureNote?: string;
  dealClosedAfterShow?: boolean | null;
  dealClosedNote?: string;
  investors: string[];
  problem: string;
  product: string;
  businessModel: string;
  tractionAtPitch: string;
  competitionAtPitch: string;
  milestones: Milestone[];
  currentStatus: string;
  currentStatusAsOf: string;
  outcome: 'grew' | 'failed' | 'mixed' | 'unclear';
  whyGrewOrFailed: string;
  goldStandard: { rating: GoldRating; multiplier: number; reason: string };
  sources: Source[];
  unverified: string[];
}

/** Date the research was last checked against sources. */
export const verifiedOn: string = data.verifiedOn;
export const research = data.companies as unknown as Research[];
export const researchById = (id: string) => research.find(r => r.id === id);

export const ratingMultiplier: Record<GoldRating, number> = {
  'Strong Success': 3, Success: 2, Uncertain: 1, Failure: 0,
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Formats "2015-04-16", "2015-04" or "2015" for display. Leaves other text such as "FY23" alone. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Date not reported';
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(value.trim());
  if (!m) return value;
  const [, y, mo, d] = m;
  if (!mo) return y!;
  const month = months[Number(mo) - 1];
  return d ? `${Number(d)} ${month} ${y}` : `${month} ${y}`;
}

export function publisherOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\.|^cwv\./, ''); } catch { return url; }
}

export type Decision = 'invest' | 'pass';

/** Whether a decision matched the Gold Standard. Uncertain (1x) is neither right nor wrong. */
export function judge(decision: Decision, rating: GoldRating): 'right' | 'wrong' | 'neutral' {
  const m = ratingMultiplier[rating];
  if (m === 1) return 'neutral';
  if (decision === 'invest') return m > 1 ? 'right' : 'wrong';
  return m === 0 ? 'right' : 'wrong';
}
