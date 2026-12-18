import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { TableDealer, introShuffleStart } from './TableDealer';
import { sampleHandShuffle } from './handShuffle';
import { filmTime } from './filmTime';

function shuffleStock() {
  const paper = document.createElement('canvas');
  paper.width = 180; paper.height = 252;
  const ink = paper.getContext('2d')!;
  ink.fillStyle = '#172945'; ink.fillRect(0,0,180,252);
  ink.strokeStyle = '#dcc48d'; ink.lineWidth = 2;
  for (const edge of [4,8,13]) ink.strokeRect(edge,edge,180 - 2*edge,252 - 2*edge);
  ink.save(); ink.translate(90,126);
  for (let i=0;i<18;i++) {
    ink.rotate(Math.PI/9); ink.beginPath();
    ink.ellipse(0,0,23,60,0,0,2*Math.PI); ink.stroke();
  }
  ink.restore();
  const print = new CanvasTexture(paper);
  print.colorSpace = SRGBColorSpace;
  const back = new MeshBasicMaterial({map:print,toneMapped:false});
  const edge = new MeshBasicMaterial({color:'#d6c6a3'});
  const geometry = new BoxGeometry(.135, .189, .0035);
  return { geometry, print, back, edge, material:[edge,edge,edge,edge,back,back] };
}

// The intro packet and the rig sample the same cut, lift and square motion.
export function ShufflePerformance() {
  const stock = useMemo(shuffleStock, []);
  const cards = useRef<Array<Mesh | null>>([]);
  useEffect(() => () => {
    stock.geometry.dispose(); stock.print.dispose(); stock.back.dispose(); stock.edge.dispose();
  }, [stock]);
  useFrame(({scene}) => {
    const seconds = Math.max(0, filmTime(scene) - introShuffleStart / 1000);
    const shuffle = sampleHandShuffle(seconds);
    for (let index=0; index<5; index++) {
      const card=cards.current[index];
      if(!card)continue;
      const spread=(2-index)*.36*(1-shuffle.square);
      const packet=index<2;
      card.position.set(
        .015+(index-2)*.019*(1-shuffle.square)+(packet?.130*shuffle.cut/1.44:0),
        1.51+(4-index)*.002+(packet?.045*shuffle.lift/1.44:0),
        -1.532+(4-index)*.0044+(packet?.040*shuffle.lift/1.44:0)
      );
      card.rotation.set(-.13,0,spread);
    }
  });
  return <>
    <TableDealer dealStartedAt={null} reduced={false} intro/>
    {Array.from({length:5}, (_, i) =>
      <mesh key={i} name={'Shuffle card ' + (i+1)} ref={node=>{cards.current[i]=node;}}
        geometry={stock.geometry} material={stock.material}/>)}
  </>;
}
