import { create } from 'zustand';
import { glossary, pitches, type Pitch, type Term } from './data';
import { europeanPockets } from './wheelSpin';

import { startingBankroll } from './investorRanks';
export { getRank, ranks, startingBankroll } from './investorRanks';
export const maxStake = (bankroll: number) => Math.floor(bankroll / 4);
export const hitNet = (pitch: Pitch, stake: number) => Math.round(stake * (pitch.multiple - 1));
export const missNet = (pitch: Pitch, stake: number) => -Math.round(stake * pitch.downside);
export const expectedReturn = (pitch: Pitch) => pitch.probability * (pitch.multiple - 1) - (1 - pitch.probability) * pitch.downside;

export function makeDeck(round: number, pocket: number, pick?: number) {
  const ids = pitches.map(pitch => pitch.id);
  let seed = (Math.imul(round, 0x9e3779b1) ^ Math.imul(pocket + 1, 0x85ebca6b)) >>> 0;
  // Add the player's call to the seeded shuffle. Older rounds used only the landing and round.
  if (pick !== undefined) seed = (seed ^ Math.imul(pick + 1, 0xc2b2ae35)) >>> 0;
  for (let i = ids.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(seed / 4294967296 * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, 5);
}

export function deckForecast(ids: number[], start: number) {
  let low = Infinity, high = -Infinity, expected = 0;
  // Sample space: 5! equally likely card orders, each with 2^5 weighted outcomes.
  // Recalculate the rounded stake and payout at every step, as a real decision does.
  function visit(remaining: number[], bank: number, weight: number) {
    if (!remaining.length) {
      const net = bank - start;
      low = Math.min(low, net);
      high = Math.max(high, net);
      expected += weight * net;
      return;
    }
    const stake = maxStake(bank);
    const orderWeight = weight / remaining.length;
    for (const id of remaining) {
      const pitch = pitches[id];
      const rest = remaining.filter(other => other !== id);
      visit(rest, bank + hitNet(pitch, stake), orderWeight * pitch.probability);
      visit(rest, bank + missNet(pitch, stake), orderWeight * (1 - pitch.probability));
    }
  }
  visit(ids, start, 1);
  return { low, high, expected };
}

export interface Decision {
  pitchId: number; stake: number; result: 'pass' | 'hit' | 'miss';
  net: number; xp: number; explanation: string; lesson: string;
}
export interface ActiveRound {
  pocket: number; pick?: number; ids: number[]; start: number; startXP: number; startLearned: number;
  forecast: ReturnType<typeof deckForecast>; decisions: Decision[];
  freeChoice?: boolean; revealed?: number[]; openPitchId?: number;
}

export function canFlip(active: ActiveRound, id: number) {
  return active.ids.includes(id) && !active.decisions.some(d => d.pitchId === id) &&
    (active.freeChoice === true || active.ids[active.decisions.length] === id);
}

/** Old in-progress pitches are inferred from the number of settled decisions. */
export function openPitchId(active: ActiveRound): number | undefined {
  const id = active.openPitchId ?? (active.freeChoice ? undefined : active.ids[active.decisions.length]);
  return id !== undefined && canFlip(active, id) ? id : undefined;
}
interface Game {
  bankroll: number; xp: number; learned: Term[]; round: number;
  pendingPick?: number | null;
  phase: 'home' | 'spinning' | 'brief' | 'deck' | 'pitch' | 'outcome' | 'review';
  active: ActiveRound | null;
}
const storageKey = 'pitch-roulette-v1';
const initial: Game = { bankroll: startingBankroll, xp: 0, learned: [], round: 1, pendingPick: null, phase: 'home', active: null };

function isTerm(term: unknown): term is Term {
  return typeof term === 'string' && Object.hasOwn(glossary, term);
}

function isPlayableSave(saved: Game): boolean {
  if (!saved || !Number.isFinite(saved.bankroll) || saved.bankroll < 0 ||
      !Number.isFinite(saved.xp) || saved.xp < 0 ||
      !Number.isInteger(saved.round) || saved.round < 1 ||
      !Array.isArray(saved.learned) || !saved.learned.every(isTerm)) return false;
  if (saved.phase === 'home') return saved.active === null;
  if (!['spinning', 'brief', 'deck', 'pitch', 'outcome', 'review'].includes(saved.phase)) return false;
  const active = saved.active;
  if (!active || !europeanPockets.includes(active.pocket) ||
      (active.pick !== undefined && !europeanPockets.includes(active.pick)) ||
      !Array.isArray(active.ids) || active.ids.length !== 5 ||
      !active.ids.every(id => Number.isInteger(id) && pitches[id]) || new Set(active.ids).size !== active.ids.length ||
      !Array.isArray(active.decisions) || !active.forecast) return false;
  if (active.freeChoice !== undefined && typeof active.freeChoice !== 'boolean') return false;
  if (active.revealed !== undefined && (!Array.isArray(active.revealed) || !active.revealed.every(id => active.ids.includes(id)))) return false;
  const count = active.decisions.length;
  if (count > 5 || (['pitch','deck'].includes(saved.phase) && count === 5) ||
      (saved.phase === 'outcome' && count === 0) ||
      (saved.phase === 'review' && count !== 5) ||
      (['spinning', 'brief'].includes(saved.phase) && count !== 0)) return false;
  const committed = active.decisions.map(decision => decision?.pitchId);
  if (new Set(committed).size !== count ||
      !committed.every((id,index) => active.freeChoice ? active.ids.includes(id) : id === active.ids[index])) return false;
  return saved.phase !== 'pitch' || openPitchId(active) !== undefined;
}

function read(): Game {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const saved = JSON.parse(raw) as Game;
      if (!isPlayableSave(saved)) return initial;
      // A reload during a spin resumes at its already selected briefing.
      const pendingPick = saved.phase === 'home' && saved.pendingPick != null && europeanPockets.includes(saved.pendingPick)
        ? saved.pendingPick : null;
      const active = saved.active;
      if (active) {
        const open = saved.phase === 'pitch' ? openPitchId(active) : undefined;
        const revealed = new Set([...(active.revealed ?? []), ...active.decisions.map(d => d.pitchId)]);
        if (open !== undefined) revealed.add(open);
        saved.active = { ...active, openPitchId: open, revealed: [...revealed] };
      }
      return { ...saved, pendingPick, phase: saved.phase === 'spinning' ? 'brief' : saved.phase };
    }
    const bankroll = Number(localStorage.getItem('bank') ?? initial.bankroll);
    const xp = Number(localStorage.getItem('xp') ?? 0);
    const learned: unknown = JSON.parse(localStorage.getItem('terms') ?? '[]');
    return { ...initial,
      bankroll: Number.isFinite(bankroll) && bankroll >= 0 ? Math.floor(bankroll) : initial.bankroll,
      xp: Number.isFinite(xp) && xp >= 0 ? Math.floor(xp) : 0,
      learned: Array.isArray(learned) ? [...new Set(learned.filter(isTerm))] : [],
    };
  } catch { return initial; }
}

export const useGame = create<Game>(() => read());
useGame.subscribe(state => {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Continue in memory. */ }
});
const update = useGame.setState;
export const game = {
  placeChip(pick: number) {
    const state = useGame.getState();
    if (state.phase === 'home' && state.pendingPick !== pick && europeanPockets.includes(pick)) update({ pendingPick: pick });
  },
  spin(pocket: number, pick: number) {
    const state = useGame.getState();
    if (state.phase !== 'home' || !europeanPockets.includes(pocket) || !europeanPockets.includes(pick)) return;
    const ids = makeDeck(state.round, pocket, pick);
    update({ phase: 'spinning', pendingPick: null, active: {
      pocket, pick, ids, start: state.bankroll, startXP: state.xp, startLearned: state.learned.length,
      forecast: deckForecast(ids, state.bankroll), decisions: [], freeChoice: true, revealed: [],
    } });
  },
  land() { if (useGame.getState().phase === 'spinning') update({ phase: 'brief' }); },
  open() { if (useGame.getState().phase === 'brief') update({ phase: 'deck' }); },
  flip(id: number) {
    const { active, phase } = useGame.getState();
    if (phase !== 'deck' || !active || !canFlip(active, id)) return;
    const revealed = active.revealed ?? [];
    update({ phase: 'pitch', active: { ...active, openPitchId: id,
      revealed: revealed.includes(id) ? revealed : [...revealed, id] } });
  },
  closePitch() {
    const { active, phase } = useGame.getState();
    if (phase === 'pitch' && active) update({ phase: 'deck', active: { ...active, openPitchId: undefined } });
  },
  learn(term: Term) {
    const state = useGame.getState();
    if (!state.learned.includes(term)) update({ learned: [...state.learned, term], xp: state.xp + 3 });
  },
  decide(request: number) {
    const state = useGame.getState();
    if (state.phase !== 'pitch' || !state.active || !Number.isFinite(request)) return;
    const id = openPitchId(state.active);
    if (id === undefined) return;
    const pitch = pitches[id];
    const stake = Math.min(maxStake(state.bankroll), Math.max(0, Math.floor(request)));
    const result = stake === 0 ? 'pass' : Math.random() < pitch.probability ? 'hit' : 'miss';
    const net = result === 'hit' ? hitNet(pitch, stake) : result === 'miss' ? missNet(pitch, stake) : 0;
    const edge = expectedReturn(pitch);
    const sound = stake ? edge >= .15 : edge <= 0;
    const sized = stake > 0 && stake <= state.bankroll * .12 && edge > 0;
    const xp = 4 + (sound ? 8 : 0) + (sized ? 4 : 0);
    const explanation = result === 'pass'
      ? `You kept your cash for another opportunity. The risk you avoided: ${pitch.risk}`
      : result === 'hit' ? pitch.traction : pitch.risk;
    const lesson = edge <= 0
      ? 'The odds and potential loss outweigh the upside.'
      : edge < .15 ? 'The model shows a modest edge. A small allocation limits your exposure.'
      : 'The model shows a favorable edge. Position size still matters because the outcome is uncertain.';
    update({ bankroll: state.bankroll + net, xp: state.xp + xp, phase: 'outcome',
      active: { ...state.active, openPitchId: undefined, decisions: [...state.active.decisions, { pitchId: pitch.id, stake, result, net, xp, explanation, lesson }] },
    });
  },
  advance() {
    const state = useGame.getState();
    if (state.phase !== 'outcome' || !state.active) return;
    update({ phase: state.active.decisions.length === state.active.ids.length ? 'review' : 'deck' });
  },
  next() {
    const state = useGame.getState();
    if (state.phase === 'review') update({ round: state.round + 1, phase: 'home', active: null, pendingPick: null });
  },
};
