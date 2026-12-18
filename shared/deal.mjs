// How a hand of startups is dealt. Most real startup bets lose money, so every hand holds more bad investments
// than good ones. "Bad" means a Gold Standard multiplier below 2 (Failure 0x, Uncertain 1x): after dilution
// both return less than the stake. Ratings themselves are never changed; only the mix in a hand is chosen.
export const HAND_SIZE = 5;
export const BAD_PER_HAND = 3;

/** True when a Gold Standard multiplier loses the investor money after dilution. */
export const isBadMultiple = multiple => multiple < 2;

/**
 * Picks `size` items from `ordered` (already in preference order, e.g. shuffled or least-seen first), taking
 * `bad` items for which isBad is true and the rest from the others. If either group runs short, the hand is
 * topped up from the other group so it is always full. Order within the hand is shuffled by `random`.
 */
export function stackHand(ordered, isBad, { size = HAND_SIZE, bad = BAD_PER_HAND, random = Math.random, look } = {}) {
  // Characters are reused across startups, so no two cards in a hand may share one: `look(item)` names the
  // character, and only the first item (in preference order) of each character is eligible.
  if (look) { const seen = new Set(); ordered = ordered.filter(x => { const k = look(x); if (k == null) return true; if (seen.has(k)) return false; seen.add(k); return true; }); }
  const bads = ordered.filter(isBad), goods = ordered.filter(x => !isBad(x));
  const nBad = Math.min(bad, bads.length, size);
  const nGood = Math.min(size - nBad, goods.length);
  const hand = [...bads.slice(0, nBad), ...goods.slice(0, nGood)];
  for (const x of [...bads.slice(nBad), ...goods.slice(nGood)]) { if (hand.length >= size) break; hand.push(x); }
  for (let i = hand.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [hand[i], hand[j]] = [hand[j], hand[i]]; }
  return hand;
}
