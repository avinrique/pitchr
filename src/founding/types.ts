export type SegmentKind = 'greeting' | 'problem' | 'product' | 'model' | 'traction' | 'competition' | 'ask' | 'close';

export type Gesture = 'wave' | 'point' | 'open' | 'count' | 'chest' | 'shrug' | 'present' | 'namaste' | 'idle';
export type Expression = 'neutral' | 'happy' | 'confident' | 'earnest' | 'excited' | 'thoughtful';
export type Reaction = 'nod' | 'lean' | 'tilt' | 'note' | 'smile' | 'brow' | 'clap';

export interface Slide {
  /** Emoji shown large on the screen behind the founder. */
  icon: string;
  headline: string;
  bullets: string[];
  /** A big stat for the screen, e.g. "₹1 crore". */
  stat?: string;
  /** Caveat printed under the slide, e.g. a founder claim or a weakly sourced figure. */
  caveat?: string;
}

export interface Segment {
  kind: SegmentKind;
  /** Each line is spoken as its own utterance and shown as one subtitle. */
  lines: string[];
  slide: Slide;
  gesture: Gesture;
  expression: Expression;
  reaction: Reaction;
  /** Index of the info card this line pops out, in shortPitches. */
  card?: number;
}

export type HairStyle = 'short' | 'side' | 'bun' | 'long' | 'curly' | 'buzz' | 'ponytail';
export type Accessory = 'none' | 'glasses' | 'roundGlasses' | 'scarf' | 'watch' | 'earrings';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: string;
  outfitAccent: string;
  trousers: string;
  accessory: Accessory;
  /** Height multiplier, roughly 0.94 to 1.06. */
  height: number;
}

export interface VoiceProfile {
  gender: 'female' | 'male';
  /** speechSynthesis pitch, 0 to 2. */
  pitch: number;
  /** speechSynthesis rate, around 0.9 to 1.1. */
  rate: number;
}

export type GoldRating = 'Strong Success' | 'Success' | 'Uncertain' | 'Failure';

export interface StartupGame {
  id: string;
  /** Name as it was at the time of the pitch. */
  pitchName: string;
  era: 'past' | 'current';
  pitchYear: number;
  city: string;
  sector: string;
  /** Shown on the card before the decision. Must not hint at the outcome. */
  teaser: string;
  roundLabel: string;
  askLabel: string;
  equityLabel: string;
  character: Look;
  /** Founder artwork, relative to public/assets. */
  portrait: string;
  voice: VoiceProfile;
  segments: Segment[];
  /** Brand colour used on the card and slides. */
  color: string;
  emoji: string;
}
