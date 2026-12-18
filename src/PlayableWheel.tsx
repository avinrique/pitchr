import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Canvas, type CanvasProps, type RootState } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { RouletteTableScene } from './RouletteTableScene';
import type { PitchTableProps } from './PitchCardScene';
import type { PlaySpin } from './wheelSpin';

export type { PitchTableProps } from './PitchCardScene';

const cameraOptions: CanvasProps['camera'] = {near:.06,far:25,position:[0,3.75,5.4]};
const rendererOptions: CanvasProps['gl'] = {
  antialias:true,alpha:true,toneMapping:ACESFilmicToneMapping,powerPreference:'low-power',
};
const pixelRatio:[number,number]=[1,1.65];
const clearBackground=({gl}:RootState)=>gl.setClearColor(0,0);

function CasinoCanvas({children, unavailable, label}: {children: ReactNode;unavailable:()=>void;label:string}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = element.current;
    root?.addEventListener('webglcontextlost', unavailable, true);
    return () => root?.removeEventListener('webglcontextlost', unavailable, true);
  }, [unavailable]);
  return <div ref={element} className="live-roulette" role="group" aria-label={label}
    style={{cursor:'default',touchAction:'pan-y'}}>
    <Canvas shadows frameloop="demand" dpr={pixelRatio} camera={cameraOptions} gl={rendererOptions} onCreated={clearBackground}>
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  </div>;
}

interface Props {
  spin: PlaySpin | null;
  onReady: () => void;
  unavailable: () => void;
  ready: boolean;
  selected: number | null;
  onSelect: (number: number) => void;
  cards?: PitchTableProps;
  briefing?: boolean;
}
export default function PlayableWheel({unavailable,...table}:Props) {
  const reduced=useReducedMotion();
  return <CasinoCanvas label={table.cards ? 'Roulette table with dealer and five pitch cards' : 'Roulette table with dealer, wheel and number layout'} unavailable={unavailable}>
    <RouletteTableScene {...table} reduced={!!reduced}/>
  </CasinoCanvas>;
}

