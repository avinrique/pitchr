import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping, CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three';
import { CasinoRoom } from './CasinoRoom';
import { filmTime } from './filmTime';

// Each control point is a staged camera position or gaze target, sampled on one
// continuous spline from the overhead arrival to the gold seal on the pitch card.
const eye = new CatmullRomCurve3([
  [2.55,4.05,4.75], [2.68,3.21,3.75], [1.74,2.65,3.31], [.68,2.39,3.10],
  [.08,2.31,3.03], [-.37,2.28,2.92], [-.83,2.23,2.48], [-.73,2.09,1.79],
  [.17,1.89,1.45], [.55,1.72,1.11], [.66,1.58,.845],
].map(([x,y,z]) => new Vector3(x,y,z)));
const gaze = new CatmullRomCurve3([
  [0,1.55,-.26], [0,1.62,-.55], [0,1.72,-.72], [0,1.77,-.90], [0,1.77,-.88],
  [-.12,1.68,-.47], [-.48,1.54,.18], [-.46,1.49,.24], [.21,1.40,.52],
  [.61,1.344,.79], [.66,1.336,.82],
].map(([x,y,z]) => new Vector3(x,y,z)));

function Cinematography({ onReady }: { onReady: (ready: boolean) => void }) {
  const warmed = useRef(false);
  const target = useMemo(() => new Vector3(), []);
  useFrame(({ camera, scene, size }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    if (warmed.current && scene.userData.filmStart === undefined) {
      scene.userData.filmStart = performance.now();
      onReady(true);
    }
    warmed.current = true;
    const time = filmTime(scene);
    const u = Math.min(1, Math.max(0, time / 9.42));
    eye.getPoint(u,camera.position);
    gaze.getPoint(u,target);
    const portrait = Math.max(0,1 - size.width / size.height);
    const macro = Math.max(0,(u-.76)/.24);
    // Pull the portrait framing back for the room, then meet the same medallion.
    camera.position.lerp(target,-portrait*.83*(1-macro));
    camera.lookAt(target);
    camera.rotateZ(.047*Math.sin(2*Math.PI*u)*(1-u));
    const fov = 43 - 9*u + portrait*10;
    if (Math.abs(camera.fov - fov) > .04) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

export default function CasinoScene({ onReady }: { onReady: (ready: boolean) => void }) {
  return <div className="scene" aria-hidden="true">
    <Canvas shadows dpr={[1,1.4]} camera={{ fov: 43, near: .018, far: 35, position: [2.45,3.75,4.4] }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1 }}
      fallback={<div className="intro-fallback"><i/><i/><i/></div>}>
      <CasinoRoom/>
      <Cinematography onReady={onReady}/>
    </Canvas>
  </div>;
}
