import { useLayoutEffect, useRef } from 'react';
import { europeanPockets, sampleWheelSpin, type PlaySpin } from './wheelSpin';

const slice = 360/europeanPockets.length;
const colors = europeanPockets.map((n,i) => {
  const color = n === 0 ? 'var(--zero)' : i % 2 ? 'var(--royal)' : 'var(--pocket)';
  return color+' '+(i*slice)+'deg '+((i+1)*slice-.55)+'deg, #c5ac77 '+((i+1)*slice-.55)+'deg '+((i+1)*slice)+'deg';
}).join(',');
const race = { startRadius:.459, strikeRadius:.421, endRadius:.343, startY:0, strikeY:0, endY:0 };

export function FallbackSpin({ spin }: { spin: PlaySpin }) {
  const face = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      const progress = spin.duration ? Math.min(1,(performance.now()-spin.startedAt)/spin.duration) : 1;
      const pose = sampleWheelSpin(progress,spin.pocket,0,race);
      if (face.current && ball.current) {
        face.current.style.transform = 'rotate('+(-pose.rotor)+'rad)';
        ball.current.style.left = (50+100*pose.radius*Math.cos(pose.angle))+'%';
        ball.current.style.top = (50+100*(pose.radius*Math.sin(pose.angle)-pose.lift*.65))+'%';
      }
      if (progress < 1) frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [spin]);
  return <div className="backup-shot" aria-hidden="true"><div className="backup-dial">
    <div className="wheel" ref={face}>
      <div className="pockets" style={{background:'conic-gradient(from '+(-slice/2)+'deg, '+colors+')'}}/>
      {europeanPockets.map((n,i) => {
        const angle = i*2*Math.PI/europeanPockets.length;
        return <span className="pocket-number" key={n} style={{left:(50+37.5*Math.sin(angle))+'%',top:(50-37.5*Math.cos(angle))+'%'}}>{n}</span>;
      })}
    </div><span className="backup-ball" ref={ball}/>
  </div></div>;
}
