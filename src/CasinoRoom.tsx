import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  AdditiveBlending, CanvasTexture, EquirectangularReflectionMapping, Group, LatheGeometry,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2,
} from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { CinematicWheel } from './CinematicWheel';
import { HeroCard } from './HeroCard';
import { Dealer } from './Dealer';
import { filmTime } from './filmTime';
import { TableProps } from './TableProps';

const asset = (name: string) => import.meta.env.BASE_URL + 'assets/casino/' + name;
const brass = '#b99859';
const flat = -Math.PI / 2;

function turned(profile: [number, number][], segments = 96) {
  return new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), segments);
}

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(.12, 'rgba(255,255,255,.62)');
  gradient.addColorStop(.4, 'rgba(255,255,255,.16)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

function Lamp({ x, z }: { x: number; z: number }) {
  const glow = useMemo(haloTexture, []);
  return <group position={[x, 0, z]}>
    <mesh position={[0,.83,0]}><cylinderGeometry args={[.43,.43,.055,40]}/><meshStandardMaterial color="#34313b" metalness={.64} roughness={.28}/></mesh>
    <mesh position={[0,.41,0]}><cylinderGeometry args={[.048,.077,.81,16]}/><meshStandardMaterial color={brass} metalness={.85} roughness={.24}/></mesh>
    <mesh position={[0,.04,0]}><cylinderGeometry args={[.20,.24,.07,24]}/><meshStandardMaterial color={brass} metalness={.8} roughness={.28}/></mesh>
    <mesh position={[0,1.04,0]}><cylinderGeometry args={[.022,.085,.38,16]}/><meshStandardMaterial color={brass} metalness={.85} roughness={.2}/></mesh>
    <mesh position={[0,1.32,0]}><cylinderGeometry args={[.14,.21,.28,32,1,true]}/><meshStandardMaterial color="#dfbf85" emissive="#ffb45f" emissiveIntensity={.83} roughness={.82}/></mesh>
    {[1.18, 1.46].map((height,i) => <mesh key={height} position={[0,height,0]} rotation={[flat,0,0]}>
      <torusGeometry args={[i ? .14 : .21,.008,6,32]}/><meshStandardMaterial color={brass} metalness={.82} roughness={.21}/>
    </mesh>)}
    <sprite position={[0,1.32,0]} scale={[1.5,1.35,1]}>
      <spriteMaterial map={glow} color="#ffc883" transparent opacity={.22} depthWrite={false} blending={AdditiveBlending}/>
    </sprite>
  </group>;
}

function Salon() {
  const backdrop = useLoader(TextureLoader, asset('salon.webp'));
  const environment = useLoader(HDRLoader, asset('salon-light.hdr'));
  const { scene } = useThree();
  useLayoutEffect(() => {
    backdrop.colorSpace = SRGBColorSpace;
    environment.mapping = EquirectangularReflectionMapping;
    scene.environment = environment;
    scene.environmentIntensity = .87;
    return () => { scene.environment = null; };
  }, [backdrop, environment, scene]);

  // Bend the photographed architecture around the set, leaving the practical
  // furniture and table free to parallax during the camera's curved descent.
  const wall = useMemo(() => {
    const geometry = new PlaneGeometry(1,1,88,1);
    const positions = geometry.attributes.position;
    for (let i=0; i<positions.count; i++) {
      const angle = positions.getX(i) * 4.1;
      const height = (positions.getY(i) + .5) * 8.2 - .53;
      positions.setXYZ(i, 5.8 * Math.sin(angle), height, -5.8 * Math.cos(angle));
    }
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  return <>
    <mesh geometry={wall}><meshBasicMaterial map={backdrop} toneMapped={false} color="#d6d6e4" fog={false}/></mesh>
    <mesh rotation={[flat,0,0]}><planeGeometry args={[30,30]}/><meshStandardMaterial color="#212334" metalness={.48} roughness={.28}/></mesh>
    <mesh rotation={[flat,0,0]} position={[0,.008,0]}><circleGeometry args={[3.22,96]}/><meshStandardMaterial color="#19263b" roughness={.94}/></mesh>
    {[2.7,2.74,3.07,3.13].map(radius => <mesh key={radius} rotation={[flat,0,0]} position={[0,.012,0]}>
      <ringGeometry args={[radius,radius+.009,96]}/><meshStandardMaterial color="#85734f" roughness={.6}/>
    </mesh>)}
    <Lamp x={-2.65} z={-2.22}/><Lamp x={2.7} z={-2.48}/>
    <hemisphereLight args={['#e5eafc','#53465c',.85]}/>
    <directionalLight position={[-2.4,5.5,3.4]} color="#ffdbad" intensity={2.4} castShadow shadow-mapSize={[1024,1024]} shadow-normalBias={.018}/>
    <pointLight position={[2.3,3,-1.9]} color="#a6c6ff" intensity={14} decay={2}/>
    <pointLight position={[-1.4,2.45,-2.1]} color="#ffc07b" intensity={7} decay={2}/>
  </>;
}

function Table() {
  const [felt, walnut] = useLoader(TextureLoader, [asset('academy-felt.webp'),asset('walnut.webp')]);
  useLayoutEffect(() => {
    felt.colorSpace = walnut.colorSpace = SRGBColorSpace;
    felt.anisotropy = 4;
    walnut.wrapS = RepeatWrapping;
    walnut.repeat.set(4,1);
  }, [felt,walnut]);
  const base = useMemo(() => turned([[0,.01],[.72,.01],[.78,.055],[.78,.08],[.68,.13],[.46,.21],[.39,.36],[.34,.86],[.45,1.02],[1.03,1.09],[1.08,1.17],[0,1.17]]), []);
  const rail = useMemo(() => turned([[1.62,1.08],[1.66,1.08],[1.72,1.13],[1.79,1.19],[1.805,1.24],[1.805,1.285],[1.79,1.31],[1.75,1.325],[1.705,1.32],[1.69,1.29],[1.62,1.28]]), []);
  return <>
    <mesh geometry={base}><meshPhysicalMaterial map={walnut} color="#cbac90" metalness={.08} roughness={.3} clearcoat={.65}/></mesh>
    <mesh geometry={rail}><meshPhysicalMaterial map={walnut} metalness={.08} roughness={.31} clearcoat={.85} clearcoatRoughness={.17}/></mesh>
    <mesh receiveShadow position={[0,1.31,0]} rotation={[flat,0,0]}><circleGeometry args={[1.735,112]}/><meshStandardMaterial map={felt} roughness={.96}/></mesh>
    <mesh position={[0,1.317,0]} rotation={[flat,0,0]}>
      <torusGeometry args={[1.733,.034,12,112]}/><meshPhysicalMaterial color="#242333" roughness={.55} clearcoat={.15}/>
    </mesh>
    {[[1.786,1.3,.009],[1.802,1.235,.014],[1.763,1.172,.007],[1.695,1.318,.006],[.7,.11,.012],[.42,.28,.013],[.352,.72,.012]].map(([radius,height,tube]) =>
      <mesh key={height} position={[0,height,0]} rotation={[flat,0,0]}><torusGeometry args={[radius,tube,8,96]}/>
        <meshStandardMaterial color={brass} metalness={.9} roughness={.22}/></mesh>)}
  </>;
}

function DiningChair({ angle }: { angle: number }) {
  const seat = useMemo(() => turned([[0,0],[.25,0],[.33,.04],[.34,.082],[.31,.12],[.21,.134],[0,.138]],48), []);
  return <group position={[2.1*Math.sin(angle),0,2.1*Math.cos(angle)]} rotation={[0,angle,0]}>
    <mesh position={[0,.66,0]} geometry={seat}><meshStandardMaterial color="#24324d" roughness={.56}/></mesh>
    <mesh position={[0,.69,0]} rotation={[flat,0,0]}><torusGeometry args={[.319,.01,7,48]}/><meshStandardMaterial color={brass} metalness={.82} roughness={.28}/></mesh>
    <mesh position={[0,.35,0]}><cylinderGeometry args={[.037,.048,.66,16]}/><meshStandardMaterial color={brass} metalness={.82} roughness={.21}/></mesh>
    <mesh position={[0,.025,0]}><cylinderGeometry args={[.20,.23,.045,32]}/><meshStandardMaterial color="#524e4b" metalness={.71} roughness={.3}/></mesh>
    <mesh position={[0,.28,0]} rotation={[flat,0,0]}><torusGeometry args={[.23,.013,7,32]}/><meshStandardMaterial color={brass} metalness={.84} roughness={.23}/></mesh>
  </group>;
}

function WheelPlacement() {
  const carrier = useRef<Group>(null);
  const shadow = useMemo(haloTexture, []);
  useFrame(({scene}) => {
    if (!carrier.current) return;
    const t = Math.min(1, Math.max(0, (filmTime(scene) - 4.05) / 1.32));
    const lift = t * t * (3 - 2 * t);
    carrier.current.visible = t > 0;
    carrier.current.position.set(-.66, 1.314 - .44 * (1 - lift), .31);
  });
  return <>
    <mesh position={[-.66,1.311,.31]} rotation={[flat,0,0]}>
      <planeGeometry args={[2.05,2.05]}/><meshBasicMaterial map={shadow} color="black" transparent opacity={.85} depthWrite={false}/>
    </mesh>
    <mesh rotation={[flat,0,0]} position={[-.66,1.312,.31]}><circleGeometry args={[.752,96]}/>
      <meshStandardMaterial color="#121929" metalness={.22} roughness={.57}/></mesh>
    <mesh rotation={[flat,0,0]} position={[-.66,1.314,.31]}><torusGeometry args={[.763,.009,7,96]}/>
      <meshStandardMaterial color={brass} metalness={.87} roughness={.25}/></mesh>
    <group ref={carrier} visible={false} position={[-.66,.874,.31]}><CinematicWheel/></group>
  </>;
}

export function CasinoRoom() {
  return <>
    <color attach="background" args={['#141426']}/>
    <Salon/><Table/>
    <DiningChair angle={1.44}/><DiningChair angle={-1.61}/><DiningChair angle={2.56}/>
    <WheelPlacement/>
    <TableProps/>
    <group position={[.66,1.319,.82]} rotation={[0,.12,0]}><HeroCard/></group>
    <Dealer/>
  </>;
}
