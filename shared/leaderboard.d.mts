export interface Score {
  runId: string; playerId: string; name: string; avatar: unknown; coins: number; start: number; correct: number;
  decisions: number; hands: number; mode: 'solo' | 'room'; finished: boolean; updatedAt: number;
}
export interface BoardRow {
  rank: number; change: number | null; playerId: string; name: string; avatar: unknown; coins: number; returnPct: number;
  correct: number; decisions: number; hands: number; runs: number; mode: 'solo' | 'room'; finished: boolean; updatedAt: number;
}
export const START_COINS: number;
export function cleanScore(raw: unknown): Score | null;
export function returnPct(coins: number): number;
export function rankBoard(list: unknown[], period: 'week' | 'all', now: number, limit?: number): BoardRow[];
