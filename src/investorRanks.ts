export const startingBankroll = 10_000;
export const ranks = [
  { title: 'Curious Scout', threshold: 0, verdict: 'Build your thesis by comparing upside with risk.' },
  { title: 'Thesis Builder', threshold: 60, verdict: 'You’re building a repeatable way to evaluate deals.' },
  { title: 'Deal Scout', threshold: 150, verdict: 'Keep looking for strong evidence behind the pitch.' },
  { title: 'Portfolio Pilot', threshold: 300, verdict: 'Keep sizing your bets so one deal can’t define the portfolio.' },
  { title: 'Academy Angel', threshold: 500, verdict: 'You’ve reached the top rank. See how your thesis holds up over more rounds.' },
];
export function getRank(xp: number) {
  const index = ranks.findLastIndex(rank => xp >= rank.threshold);
  return { ...ranks[index], index, next: ranks[index + 1]?.threshold ?? null };
}

