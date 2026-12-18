/**
 * The game's economy, shared by the browser game and the multiplayer server.
 *
 * Angel returns are harder than a headline multiple suggests. Later funding rounds dilute an early
 * stake, money is locked up for years, and a call made on a misread of the evidence tends to be
 * priced badly. So a Gold Standard rating is turned into the coins a player actually gets back:
 *
 *   Strong Success 3x -> 1.95x   Success 2x -> 1.3x   Uncertain 1x -> 0.65x   Failure 0x -> 0x
 *
 * and a position backed for a reason the evidence doesn't support returns 20% less.
 * Across the real deck the average coin invested comes back as less than one coin, so careless
 * play loses money and only well-judged calls grow a fund.
 */
export const DILUTION = 0.35;
export const MISREAD_HAIRCUT = 0.2;
/**
 * Coins for a deal check. A right answer earns QUIZ_REWARD and a wrong one costs QUIZ_PENALTY. With
 * three choices, guessing loses coins on average, so it pays to think like an angel before answering.
 */
export const QUIZ_REWARD = 250;
export const QUIZ_PENALTY = 250;

/** Coins back per coin invested, after dilution, for a Gold Standard multiplier (3, 2, 1 or 0). */
export function effectiveMultiple(gold, misread = false) {
  const m = gold <= 0 ? 0 : gold * (1 - DILUTION);
  return Math.round(m * (misread ? 1 - MISREAD_HAIRCUT : 1) * 100) / 100;
}

/** Net coins (proceeds minus stake) for a stake in a startup with this Gold Standard multiplier. */
export function netReturn(stake, gold, misread = false) {
  return Math.round(stake * effectiveMultiple(gold, misread)) - stake;
}
