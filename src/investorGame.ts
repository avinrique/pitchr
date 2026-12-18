import { MISREAD_HAIRCUT, QUIZ_PENALTY, QUIZ_REWARD } from '../shared/economy.mjs';
import { stackHand } from '../shared/deal.mjs';
import { deckById } from './founding/deck.ts';
import { interviewLimit, isQuestion, type Question } from './interviewScript.ts';
import { create } from 'zustand';
import { glossary, pitches, type Term } from './data.ts';
import { caseFor, quizFor } from './investorCases.ts';
import { SPIN_DURATION_MS } from './wheelSpin.ts';

export type InvestorPhase = 'scout' | 'wheel' | 'spinning' | 'wild' | 'allocate' | 'review';
export interface HandRecord {
  round: number;
  ids: number[];
  reserved: number;
  second: number;
  pick: number;
  callStake: number;
  pocket: number;
  start: number;
  end: number;
  positions: { id: number; stake: number; reason: number; net: number; supported: boolean }[];
  quizAnswer: number | null;
  quizCorrect: boolean;
  /** Coins the deal check earned (positive) or cost (negative). They are already in `start`. */
  quizCoins: number;
  xp: number;
}
export interface InvestorState {
  phase: InvestorPhase;
  bankroll: number;
  xp: number;
  learned: Term[];
  round: number;
  ids: number[];
  revealed: number[];
  interviews: Record<number, Question[]>;
  reserved: number | null;
  pick: number | null;
  callStake: number;
  pocket: number | null;
  spinEndAt: number;
  second: number | null;
  stakes: Record<number, number>;
  reasons: Record<number, number>;
  quizAnswer: number | null;
  /** Coins this hand's deal check earned or cost, already added to `start` and `bankroll`. */
  quizCoins: number;
  start: number;
  campaignStart: number;
  journal: HandRecord[];
}

const saveKey = 'founding-sharks-coins-v1';
const initialFund = 10_000;
export const campaignLength = 10;
export const campaignTarget = (start: number) => Math.ceil(start * 1.25);
export const perFounderCap = (start: number) => Math.floor(start / 4);
const stakeDollars = (start: number, amount: number) => Math.max(0, Math.min(perFounderCap(start), Math.floor(amount)));
/** Net coins for a stake. A call backed by a reason the evidence doesn't support returns less (shared/economy.mjs). */
/** Coins a deal-check answer earns or costs, never taking the balance below zero. */
export function quizCoins(balance: number, correct: boolean) {
  return correct ? QUIZ_REWARD : 0 - Math.min(balance, QUIZ_PENALTY);
}
export function positionNet(id: number, stake: number, misread = false) {
  const returnPerHundred = Math.round(caseFor(id).multiple * (misread ? 1 - MISREAD_HAIRCUT : 1) * 100);
  return Math.round(stake * returnPerHundred / 100) - stake;
}

// The round's remaining capacity is part of each offer, independent of its financial outcome.
const roomWeights = [2, 1, 3, 1, 2, 3, 3, 1, 2, 2, 3, 1, 1, 3, 2, 3, 2, 1, 2, 1, 3, 1, 3, 2, 3, 2, 1, 2, 3, 1];
const roomLabels = ['Limited room', 'Moderate room', 'Ample room'];
export function roomFor(id: number) {
  const weight = roomWeights[id] ?? 2;
  return { weight, label: roomLabels[weight - 1] };
}

export function pocketsFor(ids: number[], reserved: number): { id: number; numbers: number[] }[] {
  if (!ids.includes(reserved)) return [];
  const available = ids.filter(id => id !== reserved);
  const total = available.reduce((sum, id) => sum + roomFor(id).weight, 0);
  // Allocate whole pockets by largest remainder, with offer order breaking ties.
  const quotas = available.map((id, index) => {
    const share = 37 * roomFor(id).weight;
    return { id, index, count: Math.floor(share / total), remainder: share % total };
  });
  const remaining = 37 - quotas.reduce((sum, item) => sum + item.count, 0);
  const priority = [...quotas].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const item of priority.slice(0, remaining)) item.count++;
  let offset = 0;
  return quotas.map(({ id, count }) => {
    const numbers = Array.from({ length: count }, (_, i) => offset + i);
    offset += count;
    return { id, numbers };
  });
}

export function calledFounder(ids: number[], reserved: number | null, pick: number | null): number | null {
  if (reserved === null || !validPocket(pick)) return null;
  return pocketsFor(ids, reserved).find(group => group.numbers.includes(pick))?.id ?? null;
}

function newHand(round: number, start: number, journal: HandRecord[]) {
  const previous = journal.at(-1)?.ids ?? [];
  const shuffle = (list: number[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  // Prefer founders seen least this campaign. The shuffle breaks ties.
  const appearances = new Map<number, number>();
  for (const hand of journal) {
    for (const id of hand.ids) appearances.set(id, (appearances.get(id) ?? 0) + 1);
  }
  const bySeen = (a: number, b: number) => (appearances.get(a) ?? 0) - (appearances.get(b) ?? 0);
  const ids = pitches.map(p => p.id);
  // Founders left out of the last hand come first. A small deck tops up with the least-seen of the rest.
  const candidates = [
    ...shuffle(ids.filter(id => !previous.includes(id))).sort(bySeen),
    ...shuffle(ids.filter(id => previous.includes(id))).sort(bySeen),
  ];
  return {
    // Three of the five are bad investments: returns below 1x after dilution (shared/deal.mjs). Least-seen first.
    phase: 'scout' as const, ids: stackHand(candidates, id => pitches[id].multiple < 1,
      { look: id => { const s = pitches[id].startupId; return s ? deckById(s)?.character.image : undefined; } }), revealed: [], interviews: {}, round, start,
    reserved: null, pick: null, callStake: 0, pocket: null, spinEndAt: 0, second: null, stakes: {}, reasons: {}, quizAnswer: null, quizCoins: 0,
  };
}

const isTerm = (value: unknown): value is Term => typeof value === 'string' && Object.hasOwn(glossary, value);
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const validPocket = (value: unknown): value is number => whole(value) && value <= 36;
const validStake = (start: number, amount: unknown) => whole(amount) && amount <= perFounderCap(start);
const validIds = (ids: number[]) => Array.isArray(ids) && ids.length === 5 && new Set(ids).size === 5
  && ids.every(id => whole(id) && !!pitches[id]);
const validReason = (id: number, value: unknown): value is number =>
  whole(id) && !!pitches[id] && whole(value) && value < caseFor(id).reasons.length;
const isEligible = (state: InvestorState, id: number) => id === state.reserved || id === state.second;
const quizAnswered = (ids: number[], round: number, index: unknown) => whole(index) && index < quizFor(ids, round).options.length;

export function canLock(state: InvestorState) {
  return state.phase === 'allocate' && state.reserved !== null && state.second !== null
    && validReason(state.reserved, state.reasons[state.reserved]) && validReason(state.second, state.reasons[state.second]);
}

function validReceipt(hand: HandRecord, index: number) {
  return hand && hand.round === index + 1 && validIds(hand.ids)
    && hand.ids.includes(hand.reserved) && hand.ids.includes(hand.second) && hand.reserved !== hand.second
    && validPocket(hand.pick) && validPocket(hand.pocket) && whole(hand.start) && validStake(hand.start, hand.callStake)
    && whole(hand.end) && whole(hand.xp)
    && (hand.quizAnswer === null || quizAnswered(hand.ids, hand.round, hand.quizAnswer)) && typeof hand.quizCorrect === 'boolean'
    && Number.isSafeInteger(hand.quizCoins) && (hand.quizAnswer !== null || hand.quizCoins === 0)
    && Array.isArray(hand.positions) && hand.positions.length === 2 && hand.positions.every((pos, i) =>
      pos && pos.id === (i === 0 ? hand.reserved : hand.second) && validReason(pos.id, pos.reason)
      && validStake(hand.start, pos.stake) && Number.isSafeInteger(pos.net) && typeof pos.supported === 'boolean')
    && hand.end === hand.start + hand.positions[0].net + hand.positions[1].net;
}

function playable(s: InvestorState): boolean {
  if (!s || !whole(s.bankroll) || !whole(s.start) || !whole(s.xp) || !whole(s.campaignStart) || !whole(s.spinEndAt)
    || !whole(s.round) || s.round < 1 || s.round > campaignLength || !validIds(s.ids)
    || !Array.isArray(s.revealed) || new Set(s.revealed).size !== s.revealed.length || !s.revealed.every(id => s.ids.includes(id))
    || !validStake(s.start, s.callStake) || (s.pick === null && s.callStake !== 0)
    || !Array.isArray(s.learned) || !s.learned.every(isTerm)
    || !Array.isArray(s.journal) || s.journal.length !== s.round - (s.phase === 'review' ? 0 : 1)
    || !s.journal.every(validReceipt) || (s.quizAnswer !== null && !quizAnswered(s.ids, s.round, s.quizAnswer))
    || !Number.isSafeInteger(s.quizCoins) || (s.quizAnswer === null && s.quizCoins !== 0)) return false;
  if (!s.stakes || !s.reasons || Array.isArray(s.stakes) || Array.isArray(s.reasons)
    || typeof s.stakes !== 'object' || typeof s.reasons !== 'object') return false;
  const allocated = s.phase === 'allocate' || s.phase === 'review';
  if (![...Object.keys(s.stakes), ...Object.keys(s.reasons)].every(key => allocated && isEligible(s, Number(key)))
    || !Object.values(s.stakes).every(n => validStake(s.start, n))
    || !Object.entries(s.reasons).every(([id, n]) => validReason(Number(id), n))) return false;
  if (s.phase !== 'review' && s.bankroll !== s.start) return false;
  if (s.phase === 'scout') return s.reserved === null && s.second === null && s.pick === null && s.pocket === null;
  if (s.reserved === null || !s.ids.includes(s.reserved)) return false;
  if (s.phase === 'wheel') return s.second === null && s.pocket === null && (s.pick === null || validPocket(s.pick));
  if (!validPocket(s.pick) || !validPocket(s.pocket)) return false;
  if (s.phase === 'spinning') return s.second === null;
  if (s.phase === 'wild') return s.second === null && s.pick === s.pocket;
  if (!allocated || s.second === null || s.second === s.reserved || !s.ids.includes(s.second)) return false;
  if (s.pick !== s.pocket && calledFounder(s.ids, s.reserved, s.pocket) !== s.second) return false;
  const receipt = s.journal.at(-1);
  return s.phase === 'allocate' || (receipt?.end === s.bankroll && receipt.callStake === s.callStake);
}

function readStorage(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function readJson(key: string) {
  try { return JSON.parse(readStorage(key) ?? 'null'); } catch { return null; }
}
function savedHand(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  // In-flight spins saved before the deadline was stored can land at their original pocket.
  const hand = { spinEndAt: 0, revealed: [] as number[], callStake: 0, quizCoins: 0, ...value } as InvestorState;
  if (Array.isArray(hand.journal)) {
    // Receipts saved before calls and deal-check coins existed had neither, so both were zero.
    hand.journal = hand.journal.map(receipt => receipt
      ? { ...receipt, callStake: receipt.callStake ?? 0, quizCoins: receipt.quizCoins ?? 0 } : receipt);
  }
  if (!playable(hand)) return null;
  const interviews = hand.interviews ?? {};
  hand.interviews = {};
  for (const id of hand.revealed) {
    const asked = interviews[id];
    if (Array.isArray(asked)) hand.interviews[id] = [...new Set(asked.filter(isQuestion))].slice(0, interviewLimit);
  }
  return hand;
}
function legacyProfile() {
  const legacy = readJson('pitch-roulette-v1');
  const bank = legacy?.bankroll ?? Number(readStorage('bank') ?? initialFund);
  const xp = legacy?.xp ?? Number(readStorage('xp') ?? 0);
  const terms = legacy?.learned ?? readJson('terms');
  return {
    bankroll: whole(bank) ? bank : initialFund, xp: whole(xp) ? xp : 0,
    learned: Array.isArray(terms) ? [...new Set(terms.filter(isTerm))] : [],
  };
}
function restore(): InvestorState {
  const saved = savedHand(readJson(saveKey));
  if (saved) return saved;
  const profile = legacyProfile();
  return { ...profile, campaignStart: profile.bankroll, journal: [], ...newHand(1, profile.bankroll, []) };
}
export const useInvestor = create<InvestorState>(() => restore());
let lastStored = readStorage(saveKey);
function save(state: InvestorState) {
  const raw = JSON.stringify(state);
  if (raw === lastStored) return;
  try {
    localStorage.setItem(saveKey, raw);
    lastStored = raw;
  } catch { /* Storage is optional for play. */ }
}
save(useInvestor.getState());
useInvestor.subscribe(save);
// A second tab may finish a hand before this tab receives its storage event.
function state() {
  const raw = readStorage(saveKey);
  if (raw && raw !== lastStored) {
    lastStored = raw;
    try {
      const saved = savedHand(JSON.parse(raw));
      if (saved) useInvestor.setState(saved, true);
    } catch { /* Keep the current playable hand if the stored JSON is damaged. */ }
  }
  return useInvestor.getState();
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => { if (event.key === saveKey) state(); });
}
const update = useInvestor.setState;

function openAllocation(s: InvestorState, second: number) {
  const matched = second === calledFounder(s.ids, s.reserved, s.pick);
  const stakes = matched && s.callStake > 0 ? { [second]: s.callStake } : {};
  update({ phase: 'allocate', second, stakes, spinEndAt: 0 });
}

export const investor = {
  reveal(id: number) {
    const s = state();
    if (s.phase === 'scout' && s.ids.includes(id) && !s.revealed.includes(id)) update({ revealed: [...s.revealed, id] });
  },
  askFounder(id: number, question: Question) {
    const s = state();
    if (s.phase !== 'scout' || !s.revealed.includes(id) || !isQuestion(question)) return;
    const asked = s.interviews[id] ?? [];
    if (asked.length >= interviewLimit || asked.includes(question)) return;
    update({ interviews: { ...s.interviews, [id]: [...asked, question] } });
  },
  reserve(id: number) {
    const s = state();
    if (s.phase === 'scout' && s.ids.includes(id)) update({ reserved: id, phase: 'wheel' });
  },
  call(n: number) {
    const s = state();
    if (s.phase !== 'wheel' || !validPocket(n) || n === s.pick) return;
    const sameFounder = calledFounder(s.ids, s.reserved, n) === calledFounder(s.ids, s.reserved, s.pick);
    update({ pick: n, callStake: sameFounder ? s.callStake : 0 });
  },
  setCallStake(amount: number) {
    const s = state();
    if (s.phase === 'wheel' && validPocket(s.pick) && Number.isFinite(amount)) update({ callStake: stakeDollars(s.start, amount) });
  },
  spin(pocket: number, durationMs = SPIN_DURATION_MS + 750) {
    const s = state();
    if (s.phase !== 'wheel' || s.pick === null || !validPocket(pocket) || !whole(durationMs)) return;
    const spinEndAt = Date.now() + durationMs;
    if (whole(spinEndAt)) update({ pocket, spinEndAt, phase: 'spinning' });
  },
  land() {
    const s = state();
    if (s.phase !== 'spinning' || s.reserved === null || s.pocket === null || Date.now() < s.spinEndAt) return;
    if (s.pick === s.pocket) {
      update({ phase: 'wild', spinEndAt: 0 });
      return;
    }
    const second = calledFounder(s.ids, s.reserved, s.pocket);
    if (second !== null) openAllocation(s, second);
  },
  choose(id: number) {
    const s = state();
    if (s.phase === 'wild' && s.ids.includes(id) && id !== s.reserved) openAllocation(s, id);
  },
  stake(id: number, amount: number) {
    const s = state();
    if (s.phase !== 'allocate' || !isEligible(s, id) || !Number.isFinite(amount)) return;
    const dollars = stakeDollars(s.start, amount);
    update({ stakes: { ...s.stakes, [id]: dollars } });
  },
  reason(id: number, index: number) {
    const s = state();
    if (s.phase === 'allocate' && isEligible(s, id) && validReason(id, index)) update({ reasons: { ...s.reasons, [id]: index } });
  },
  answer(index: number) {
    const s = state();
    if (s.phase !== 'scout' || s.quizAnswer !== null || !quizAnswered(s.ids, s.round, index)) return;
    // The coins land at once: the hand now starts from the new balance, so stake caps follow it.
    const correct = index === quizFor(s.ids, s.round).answer;
    const coins = quizCoins(s.start, correct);
    update({ quizAnswer: index, quizCoins: coins, xp: s.xp + (correct ? 8 : 0), bankroll: s.start + coins, start: s.start + coins });
  },
  learn(term: Term) {
    const s = state();
    if (isTerm(term) && !s.learned.includes(term)) update({ learned: [...s.learned, term], xp: s.xp + 3 });
  },
  lock() {
    const s = state();
    if (!canLock(s) || s.reserved === null || s.second === null || s.pick === null || s.pocket === null) return;
    const positions = [s.reserved, s.second].map(id => {
      const stake = s.stakes[id] ?? 0;
      const reason = s.reasons[id];
      const supported = reason === caseFor(id).supported;
      return { id, stake, reason, net: positionNet(id, stake, !supported), supported };
    });
    const end = s.start + positions.reduce((sum, p) => sum + p.net, 0);
    const judgmentXP = 8 * positions.filter(p => p.supported).length;
    const quizCorrect = s.quizAnswer === quizFor(s.ids, s.round).answer;
    const receipt: HandRecord = {
      round: s.round, ids: [...s.ids], reserved: s.reserved, second: s.second, pick: s.pick, callStake: s.callStake, pocket: s.pocket,
      start: s.start, end, positions, quizAnswer: s.quizAnswer, quizCorrect, quizCoins: s.quizCoins, xp: judgmentXP + (quizCorrect ? 8 : 0),
    };
    update({ phase: 'review', journal: [...s.journal, receipt], bankroll: end, xp: s.xp + judgmentXP });
  },
  next() {
    const s = state();
    if (s.phase === 'review' && s.round < campaignLength) update(newHand(s.round + 1, s.bankroll, s.journal));
  },
  restart() {
    const s = state();
    if (s.phase === 'review' && s.round === campaignLength) {
      update({ bankroll: initialFund, campaignStart: initialFund, journal: [], ...newHand(1, initialFund, []) });
    }
  },
};
