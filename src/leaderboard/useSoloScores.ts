import { useEffect } from 'react';
import { campaignLength, useInvestor } from '../investorGame';
import { caseFor } from '../investorCases';
import { submitScore } from './scores';

const runKey = 'founding-sharks-run';
type Run = { id: string; hands: number };
const readRun = (): Run | null => { try { return JSON.parse(localStorage.getItem(runKey) ?? 'null'); } catch { return null; } };
const saveRun = (run: Run) => { try { localStorage.setItem(runKey, JSON.stringify(run)); } catch { /* optional */ } };

/** A backed founder is a right call when it paid back more than it cost; a pass is right when it would have lost. */
export const rightCall = (id: number, stake: number) => (stake > 0 ? caseFor(id).multiple > 1 : caseFor(id).multiple < 1);

/** Posts the solo campaign's standing to the leaderboard after every hand. A restart starts a new run. */
export function useSoloScores() {
  const journal = useInvestor(s => s.journal);
  const bankroll = useInvestor(s => s.bankroll);
  useEffect(() => {
    if (!journal.length) return;
    let run = readRun();
    if (!run || journal.length < run.hands) run = { id: 'solo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), hands: 0 };
    if (journal.length === run.hands) return;
    saveRun({ ...run, hands: journal.length });
    const positions = journal.flatMap(h => h.positions);
    void submitScore({
      runId: run.id, coins: bankroll, mode: 'solo', hands: journal.length, finished: journal.length >= campaignLength,
      decisions: positions.length, correct: positions.filter(p => rightCall(p.id, p.stake)).length,
    });
  }, [journal, bankroll]);
}
