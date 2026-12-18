import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { TableDealer, introShuffleStart } from './TableDealer';
import { cardThickness, cardGripPose, sampleHandShuffle, stationZ, stockWidthAtDealer } from './handShuffle';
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
  const geometry = new BoxGeometry(stockWidthAtDealer, stockWidthAtDealer*600/420, cardThickness);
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
      const pose=cardGripPose(shuffle,index);
      card.position.copy(pose.position);
      card.position.z+=stationZ;
      card.quaternion.copy(pose.rotation);
    }
  });
  return <>
    <TableDealer dealStartedAt={null} reduced={false} intro/>
    {Array.from({length:5}, (_, i) =>
      <mesh key={i} name={'Shuffle card ' + (i+1)} ref={node=>{cards.current[i]=node;}}
        geometry={stock.geometry} material={stock.material}/>)}
  </>;
}
