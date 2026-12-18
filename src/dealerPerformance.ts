import type { HandShuffle } from './handShuffle.ts';
import { cardPull, eased, firstReleaseMs, releaseIntervalMs } from './dealerGesture.ts';

type Rotation = [number, number, number];
export interface DealerPerformance {
  body: Rotation;
  head: Rotation;
  relaxed: number;
  draw: { x:number; y:number; z:number };
}

// Deterministic poses let the intro and live table share the same performance.
// The torso moves beneath pinned wrist targets, so breathing cannot slide cards.
export function sampleDealerPerformance(
  seconds:number, shuffle:HandShuffle, age:number|null, reduced:boolean,
):DealerPerformance {
  const final=firstReleaseMs+4*releaseIntervalMs;
  const relaxed=age===null?0:reduced?1:eased((age-final-120)/650);
  const draw={x:0,y:0,z:0};
  if(reduced)return {body:[.018,0,0],head:[.055,0,0],relaxed,draw};

  if(age!==null){
    for(let i=0;i<5;i++){
      const t=age-firstReleaseMs-i*releaseIntervalMs;
      if(t>=-130&&t<170){
        const pull=cardPull(age,i), returning=1-eased(t/170);
        draw.x=pull.x*returning/1.44;
        draw.y=pull.y*returning/1.44;
        draw.z=pull.z*returning/1.44;
        break;
      }
    }
  }
  const breath=Math.sin(seconds*2*Math.PI/4.8);
  const shift=Math.sin(seconds*2*Math.PI/7.3);
  const attention=shuffle.square*(1-relaxed);
  const follow=shuffle.cut*shuffle.lift;
  const dealing=draw.x/(.106/1.44);
  return {
    body:[.018+.0045*breath+.006*attention, -.008*follow+.004*shift, .004*shift-.005*follow],
    head:[.055+.055*attention+.022*dealing+.009*Math.sin(seconds*.83),
      -.045*follow-.018*dealing+.009*Math.sin(seconds*.57+.6),
      -.010*follow+.007*Math.sin(seconds*.67+.9)],
    relaxed,draw,
  };
}
