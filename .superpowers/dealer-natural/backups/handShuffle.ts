import type { Scene } from 'three';

export interface HandShuffle { square:number; cut:number; lift:number }
export const openFan:HandShuffle = {square:0,cut:0,lift:0};
function ease(t:number){const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);}

// The left hand holds three cards; the right hand squares the fan, lifts the
// top two as one packet, clears the other three, rejoins them and fans again.
export function sampleHandShuffle(elapsedSeconds:number):HandShuffle {
  const t=elapsedSeconds%5.2-.55;
  if(t<0||t>2.36)return openFan;
  return {
    square: ease(t/.40)*(1-ease((t-1.69)/.58)),
    lift: ease((t-.39)/.30)*(1-ease((t-1.44)/.29)),
    cut: ease((t-.49)/.46)*(1-ease((t-1.11)/.51)),
  };
}

export function readHandShuffle(scene:Scene):HandShuffle {
  return scene.userData.pitchHandShuffle ?? openFan;
}

export function presentationSqueeze(elapsedMs:number){
  return .19*ease((elapsedMs-80)/280)*(1-ease((elapsedMs-640)/260));
}
