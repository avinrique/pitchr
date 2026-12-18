import { stockWidthAtDealer, tableDealerScale } from './handShuffle';
import { firstReleaseMs, releaseIntervalMs } from './dealerGesture';

// The stock and dealer share this single clock from grip through release.
export const dealTiming = { present: firstReleaseMs, interval: releaseIntervalMs, flight: 330 };
export const dealEnd = dealTiming.present + 4 * dealTiming.interval + dealTiming.flight;
export const stockWidth = stockWidthAtDealer*tableDealerScale;
export const stockHeight = stockWidth * (600 / 420);
export const surfaceY = .046;
export const clampUnit = (v: number) => Math.max(0, Math.min(1,v));
export const smoothUnit = (t: number) => t*t*(3-2*t);

export interface DealClock { start: number; instant: boolean }
export interface CardSeat { x: number; z: number; yaw: number }
const centerX = .82;
const desktopSeats: CardSeat[] = Array.from({length:5}, (_, index) => {
  const i = index - 2;
  return {x:centerX+i*.281, z:.14-.014*i*i, yaw:-i*.035};
});
const mobileSeats: CardSeat[] = [
  {x:centerX-.277,z:-.107,yaw:.027}, {x:centerX,z:-.105,yaw:0}, {x:centerX+.277,z:-.107,yaw:-.027},
  {x:centerX-.139,z:.263,yaw:.019}, {x:centerX+.139,z:.263,yaw:-.019},
];
export const compactDeck = (width:number,height:number) => width<650 || (width<950 && width/Math.max(1,height)<1.45);
export const deckSeats = (compact:boolean) => compact ? mobileSeats : desktopSeats;
