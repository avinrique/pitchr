import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Box3, CanvasTexture, Color, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, RingGeometry,
  Object3D, SRGBColorSpace, Texture, Vector2, Vector3,
} from 'three';
import { europeanPockets as pockets, sampleWheelSpin, type BallRace, type PlaySpin } from './wheelSpin';
import { filmTime } from './filmTime';

const tau = Math.PI * 2;
const slice = tau / pockets.length;
const woodProfile = [
  [0, 0], [.62, 0], [.68, .006], [.718, .026], [.742, .055], [.753, .087],
  [.758, .107], [.756, .134], [.746, .158], [.729, .18], [.713, .194],
  [.691, .19], [.671, .176], [.649, .15], [.618, .132], [.592, .108],
  [.51, .091], [0, .09],
];
const raceProfile = [
  [.69, .194], [.676, .189], [.666, .181], [.65, .164], [.63, .147],
  [.61, .133], [.595, .126],
];
const rotorProfile = [
  [0, .098], [.385, .098], [.405, .106], [.408, .126], [.395, .144],
  [.369, .149], [.349, .137], [.278, .126], [.203, .133], [.153, .158],
  [.121, .184], [.094, .193], [0, .193],
];
const brass = '#d6ad63';
const darkBrass = '#947147';
const modelPath = 'assets/roulette/sketchfab-wheel.glb';
const importedZeroAngle = .596;

function driveWheel(
  rotor: Group | null, ball: Mesh | null, elapsed: number,
  race: { startRadius: number; endRadius: number; startY: number; endY: number; pocketAngle: number },
) {
  const t = Math.max(0, elapsed - 5.15);
  const rotorAngle = .68 - 3.2 * (1 - Math.exp(-.52 * t));
  if (rotor) rotor.rotation.y = rotorAngle;
  if (!ball) return;
  const drop = Math.min(1, Math.max(0, (t - 1.22) / 1.12));
  const ease = drop * drop * (3 - 2 * drop);
  const rollingAngle = 2 + 9.2 * (1 - Math.exp(-1.1 * t));
  const restingAngle = 2 * tau + race.pocketAngle - rotorAngle - Math.PI / 2;
  const a = rollingAngle + (restingAngle - rollingAngle) * ease;
  const radius = race.startRadius + (race.endRadius - race.startRadius) * ease;
  const bounce = Math.abs(Math.sin(14 * drop)) * .035 * (1 - drop) * drop;
  const height = race.startY + (race.endY - race.startY) * ease + bounce;
  ball.position.set(Math.cos(a) * radius, height, Math.sin(a) * radius);
}

const proceduralRace = { startRadius: .643, endRadius: .455, startY: .176, endY: .131, pocketAngle: 2 * slice };
const importedRace = { startRadius: .558, endRadius: .345, startY: .229, endY: .171, pocketAngle: importedZeroAngle + 2 * tau / 37 };


interface PlayMode { spin: PlaySpin | null; onReady?: () => void }

const liveProceduralRace: BallRace = {
  startRadius: .666, strikeRadius: .626, endRadius: .455,
  startY: .210, strikeY: .173, endY: .140,
};
const liveImportedRace: BallRace = {
  startRadius: .582, strikeRadius: .524, endRadius: .345,
  startY: .253, strikeY: .221, endY: .179,
};

function poseForPlay(rotor: Group | null, ball: Mesh | null, spin: PlaySpin | null, race: BallRace, zeroAngle: number) {
  if (!rotor || !ball) return;
  const t = spin ? (spin.duration ? (performance.now() - spin.startedAt) / spin.duration : 1) : 0;
  const pose = sampleWheelSpin(t, spin?.pocket ?? 0, zeroAngle, race);
  rotor.rotation.y = pose.rotor;
  ball.position.set(Math.cos(pose.angle) * pose.radius, pose.y, Math.sin(pose.angle) * pose.radius);
}

function lathe(profile: number[][]) {
  return new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), 96);
}

function textureCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The wheel texture needs Canvas 2D.');
  return context;
}

function walnutTexture() {
  const context = textureCanvas(1024, 256);
  const pixels = context.createImageData(1024, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 1024; x++) {
      const angle = x * tau / 1024;
      const wave = y * .31 + Math.sin(angle * 3) * 2.2 + Math.cos(angle * 7) * .52;
      const fine = Math.sin(wave) * 5 + Math.sin(wave * 2.03 + Math.cos(angle * 11)) * 3;
      const broad = 4 * Math.sin(y * .053 + Math.sin(angle * 2) * .75);
      const fleck = ((x * 53 + y * 119 + x * y * 13) % 37) / 37 - .5;
      const shade = fine + broad + fleck * 5;
      const i = (y * 1024 + x) * 4;
      pixels.data[i] = 65 + shade * 2.1;
      pixels.data[i + 1] = 39 + shade * 1.26;
      pixels.data[i + 2] = 22 + shade * .83;
      pixels.data[i + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(context.canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function pocketTexture(labels = pockets, offset = 0, fillPanels = true) {
  const context = textureCanvas(1024, 1024);
  const center = 512;
  const outer = 511;
  context.translate(center, center);
  context.font = 'bold 41px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const width = tau / labels.length;
  labels.forEach((number, i) => {
    const angle = offset + i * width - Math.PI / 2;
    if (fillPanels) {
      const sector = context.createRadialGradient(0, 0, outer * .81, 0, 0, outer);
      sector.addColorStop(0, number === 0 ? '#084b33' : i % 2 ? '#112b7d' : '#0b1123');
      sector.addColorStop(1, number === 0 ? '#347453' : i % 2 ? '#3159bf' : '#252c45');
      context.beginPath();
      context.moveTo(0, 0);
      context.arc(0, 0, outer + 2, angle - width / 2, angle + width / 2);
      context.closePath();
      context.fillStyle = sector;
      context.fill();
    }
    context.save();
    context.rotate(angle + Math.PI / 2);
    context.fillStyle = '#fff4d6';
    context.shadowColor = '#020818';
    context.shadowBlur = 3;
    context.fillText(String(number), 0, -outer * .89);
    context.restore();
  });
  const texture = new CanvasTexture(context.canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function MetalRing({ radius, thickness, y, muted = false }: {
  radius: number; thickness: number; y: number; muted?: boolean;
}) {
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
    <torusGeometry args={[radius, thickness, 8, 96]} />
    <meshStandardMaterial color={muted ? darkBrass : brass} metalness={.78} roughness={muted ? .39 : .22} envMapIntensity={1.16} />
  </mesh>;
}

function Dividers() {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const instance = new Object3D();
    pockets.forEach((_, index) => {
      const angle = (index + .5) * slice;
      instance.position.set(.457 * Math.sin(angle), .126, -.457 * Math.cos(angle));
      instance.rotation.set(0, -angle, 0);
      instance.updateMatrix();
      mesh.current?.setMatrixAt(index, instance.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={mesh} args={[undefined, undefined, pockets.length]} castShadow>
    <boxGeometry args={[.0065, .027, .082]} />
    <meshStandardMaterial color={brass} metalness={.76} roughness={.31} />
  </instancedMesh>;
}

function PocketBeds() {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const instance = new Object3D();
    const color = new Color();
    pockets.forEach((number, index) => {
      instance.rotation.set(-Math.PI / 2, 0, index * slice + Math.PI / 2);
      instance.updateMatrix();
      mesh.current?.setMatrixAt(index, instance.matrix);
      color.set(number === 0 ? '#0d382e' : index % 2 ? '#142b63' : '#0c1322');
      mesh.current?.setColorAt(index, color);
    });
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true;
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    }
  }, []);
  return <instancedMesh position={[0, .111, 0]} ref={mesh} args={[undefined, undefined, pockets.length]} receiveShadow>
    <ringGeometry args={[.407, .511, 4, 1, -slice / 2, slice]} />
    <meshStandardMaterial metalness={.38} roughness={.37} />
  </instancedMesh>;
}

function CrossSpindle() {
  return <group position={[0, .193, 0]}>
    <mesh position={[0, .018, 0]}><cylinderGeometry args={[.075, .105, .036, 32]} /><meshStandardMaterial color={brass} metalness={.78} roughness={.24} /></mesh>
    <mesh position={[0, .071, 0]}><cylinderGeometry args={[.027, .049, .089, 24]} /><meshStandardMaterial color={darkBrass} metalness={.79} roughness={.25} /></mesh>
    <mesh position={[0, .114, 0]}><sphereGeometry args={[.039, 24, 14]} /><meshStandardMaterial color="#ebc886" metalness={.77} roughness={.21} /></mesh>
    {[0, Math.PI / 2].map(angle => <group key={angle} rotation={[0, angle, 0]} position={[0, .083, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.009, .009, .27, 12]} /><meshStandardMaterial color={brass} metalness={.8} roughness={.23} /></mesh>
      {[-.131, .131].map(x => <mesh key={x} position={[x, 0, 0]} scale={[1.1, .88, .88]}>
        <sphereGeometry args={[.021, 16, 10]} /><meshStandardMaterial color="#ebc886" metalness={.79} roughness={.22} />
      </mesh>)}
    </group>)}
  </group>;
}

function ProceduralWheel({ play }: { play?: PlayMode }) {
  const rotor = useRef<Group>(null);
  const ball = useRef<Mesh>(null);
  const anisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy());
  const parts = useMemo(() => ({
    walnut: walnutTexture(), numbers: pocketTexture(), body: lathe(woodProfile),
    track: lathe(raceProfile), bowl: lathe(rotorProfile),
  }), []);
  useEffect(() => {
    parts.numbers.anisotropy = Math.min(8, anisotropy);
    parts.walnut.anisotropy = Math.min(4, anisotropy);
    return () => Object.values(parts).forEach(part => part.dispose());
  }, [anisotropy, parts]);

  useFrame(({ scene }) => {
    if (play) poseForPlay(rotor.current, ball.current, play.spin, liveProceduralRace, 0);
    else driveWheel(rotor.current, ball.current, filmTime(scene), proceduralRace);
  });

  return <group name="Procedural roulette wheel">
    <mesh geometry={parts.body} castShadow receiveShadow>
      <meshStandardMaterial map={parts.walnut} metalness={.08} roughness={.29} envMapIntensity={.8} />
    </mesh>
    <mesh geometry={parts.track} receiveShadow>
      <meshStandardMaterial color="#203050" metalness={.66} roughness={.28} envMapIntensity={.8} />
    </mesh>
    <MetalRing radius={.743} thickness={.004} y={.057} muted />
    <MetalRing radius={.754} thickness={.006} y={.124} muted />
    <MetalRing radius={.728} thickness={.005} y={.183} />
    <MetalRing radius={.707} thickness={.011} y={.196} />
    <MetalRing radius={.686} thickness={.005} y={.18} />
    <MetalRing radius={.602} thickness={.006} y={.122} muted />
    <group ref={rotor} rotation={[0, .68, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, .131, 0]} receiveShadow>
        <ringGeometry args={[.507, .596, 128]} />
        <meshStandardMaterial map={parts.numbers} metalness={.12} roughness={.4} />
      </mesh>
      <MetalRing radius={.598} thickness={.0045} y={.131} />
      <MetalRing radius={.505} thickness={.006} y={.132} muted />
      <PocketBeds />
      <Dividers />
      <mesh geometry={parts.bowl} castShadow receiveShadow>
        <meshStandardMaterial color="#172547" metalness={.68} roughness={.29} envMapIntensity={1.18} />
      </mesh>
      <MetalRing radius={.397} thickness={.005} y={.145} />
      <MetalRing radius={.361} thickness={.0027} y={.146} muted />
      <MetalRing radius={.281} thickness={.0026} y={.127} />
      <MetalRing radius={.211} thickness={.0022} y={.132} muted />
      <CrossSpindle />
    </group>
    <IvoryBall ball={ball} live={!!play} />
  </group>;
}

function IvoryBall({ ball, live }: { ball: RefObject<Mesh | null>; live: boolean }) {
  return <mesh name="Roulette ball" ref={ball} position={[-.268, .176, .584]} castShadow>
    <sphereGeometry args={[live ? .030 : .021, 24, 16]} />
    {live
      ? <meshPhysicalMaterial color="#fff8e3" roughness={.24} metalness={.075} clearcoat={.7}
          clearcoatRoughness={.15} emissive="#c1a479" emissiveIntensity={.11} envMapIntensity={.8} />
      : <meshStandardMaterial color="#fff1cf" metalness={.14} roughness={.21} envMapIntensity={1.2} />}
  </mesh>;
}

interface ImportedWheel {
  scene: Group;
  rotor: Group | null;
  cabinet?: Object3D;
}

function normalize(source: Group): ImportedWheel | null {
  const bounds = new Box3().setFromObject(source);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const horizontal = Math.max(size.x, size.z);
  if (!Number.isFinite(horizontal) || horizontal < .001 || size.y < .001) return null;
  const scalar = 1.51 / horizontal;
  const vertical = Math.min(scalar, .34 / size.y);
  const group = new Group();
  group.name = 'Imported Sketchfab roulette wheel';
  group.scale.set(scalar, vertical, scalar);
  group.position.set(-center.x * scalar, -bounds.min.y * vertical, -center.z * scalar);
  group.add(source);
  source.traverse(item => { if (item instanceof Mesh) item.castShadow = item.receiveShadow = true; });
  const find = (name: string) => source.getObjectByName(name) ?? source.getObjectByName(name.replaceAll(' ', '_'));
  const hub = find('Rotor hub');
  const pockets = find('Number pockets');
  const cabinet = find('Outer cabinet');
  if (!hub || !pockets || !cabinet) return { scene: group, rotor: null };

  const scene = new Group();
  const rotor = new Group();
  scene.name = group.name;
  group.name = 'Fixed wheel';
  rotor.name = 'Cinematic rotor';
  scene.add(group, rotor);
  scene.updateMatrixWorld(true);
  // The asset is centered on the turntable. Reparent the original hub and
  // pockets to a single pivot while preserving their normalized positions.
  rotor.attach(hub);
  rotor.attach(pockets);
  rotor.removeFromParent();
  return { scene, rotor, cabinet };
}

// Turned walnut trim sits just above the original cabinet's coincident faces.
const cabinetProfile = [
  [.685, .048], [.698, .094], [.708, .258], [.707, .270], [.700, .277],
  [.682, .281], [.642, .283], [.619, .28], [.605, .273],
];
const raceVeneer = [[.605, .271], [.598, .247], [.581, .220], [.56, .203], [.524, .188], [.455, .164]];
function WheelTrim({ wood }: { wood: MeshStandardMaterial }) {
  const [cabinet, slope] = useMemo(() => [lathe(cabinetProfile), lathe(raceVeneer)], []);
  const diamonds = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const stamp = new Object3D();
    for (let index = 0; index < 8; index++) {
      const a = index * tau / 8;
      stamp.position.set(Math.sin(a) * .524, .190, Math.cos(a) * .524);
      stamp.rotation.set(.28 * Math.cos(a), a, -.28 * Math.sin(a));
      stamp.scale.set(index % 2 ? .009 : .023, .009, index % 2 ? .021 : .009);
      stamp.updateMatrix();
      diamonds.current?.setMatrixAt(index, stamp.matrix);
    }
    if (diamonds.current) diamonds.current.instanceMatrix.needsUpdate = true;
  }, []);
  useEffect(() => () => { cabinet.dispose(); slope.dispose(); }, [cabinet, slope]);
  return <>
    <mesh geometry={cabinet} material={wood} />
    <mesh geometry={slope} material={wood} />
    <MetalRing radius={.683} thickness={.002} y={.282} />
    <MetalRing radius={.623} thickness={.002} y={.28} />
    <MetalRing radius={.56} thickness={.002} y={.204} muted />
    <instancedMesh ref={diamonds} args={[undefined, undefined, 8]}>
      <octahedronGeometry args={[1]} /><meshStandardMaterial color="#d8bd85" metalness={.72} roughness={.21} />
    </instancedMesh>
  </>;
}

function SketchfabMotion({ wheel, play }: { wheel: ImportedWheel; play?: PlayMode }) {
  const ball = useRef<Mesh>(null);
  const { numbers, geometry, walnut, wood } = useMemo(() => {
    const numbers = pocketTexture(pockets, importedZeroAngle, false);
    const geometry = new RingGeometry(.370, .448, 148);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const radius = Math.hypot(vertices.getX(i), vertices.getY(i));
      vertices.setZ(i, .154 + (radius - .368) * .146);
    }
    const walnut = walnutTexture();
    const wood = new MeshStandardMaterial({ map: walnut, roughness: .31, metalness: .07, envMapIntensity: .84 });
    return { numbers, geometry, walnut, wood };
  }, []);
  useLayoutEffect(() => {
    const restored = new Map<Mesh, Mesh['material']>();
    wheel.cabinet?.traverse(item => {
      if (item instanceof Mesh) {
        restored.set(item, item.material);
        item.material = wood;
      }
    });
    return () => { for (const [item, material] of restored) item.material = material; };
  }, [wheel, wood]);
  useEffect(() => () => { numbers.dispose(); geometry.dispose(); walnut.dispose(); wood.dispose(); }, [geometry, numbers, walnut, wood]);
  useFrame(({ scene }) => {
    if (play) poseForPlay(wheel.rotor, ball.current, play.spin, liveImportedRace, importedZeroAngle);
    else driveWheel(wheel.rotor, ball.current, filmTime(scene), importedRace);
  });
  return <>
    {wheel.rotor && <primitive object={wheel.rotor}>
      <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial map={numbers} transparent alphaTest={.13} depthWrite={false} toneMapped={false} />
      </mesh>
      <MetalRing radius={.454} thickness={.0024} y={.166} />
      <MetalRing radius={.368} thickness={.0021} y={.153} muted />
      <group position={[0, .301, 0]}>
        {[0, Math.PI / 2].map(angle => <group key={angle} rotation={[0, angle, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.006, .006, .15, 12]} />
            <meshStandardMaterial color={brass} metalness={.8} roughness={.22} />
          </mesh>
          {[-.075, .075].map(x => <mesh key={x} position={[x, 0, 0]}>
            <sphereGeometry args={[.013, 14, 10]} /><meshStandardMaterial color="#eaca85" metalness={.76} roughness={.2} />
          </mesh>)}
        </group>)}
        <mesh position={[0, .032, 0]}><sphereGeometry args={[.018, 18, 12]} />
          <meshStandardMaterial color="#eaca85" metalness={.77} roughness={.22} />
        </mesh>
      </group>
    </primitive>}
    <WheelTrim wood={wood} />
    <MetalRing radius={.699} thickness={.008} y={.274} />
    <MetalRing radius={.733} thickness={.004} y={.079} muted />
    <MetalRing radius={.753} thickness={.0045} y={.018} />
    <MetalRing radius={.604} thickness={.006} y={.273} muted />
    <IvoryBall ball={ball} live={!!play} />
  </>;
}

function disposeModel(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

export function CinematicWheel({ play }: { play?: PlayMode }) {
  const [model, setModel] = useState<ImportedWheel | null>();
  useEffect(() => {
    const controller = new AbortController();
    let imported: ImportedWheel | undefined;
    function fallback() {
      if (!controller.signal.aborted) setModel(null);
    }
    async function load() {
      const url = `${import.meta.env.BASE_URL}${modelPath}`;
      const [file, { GLTFLoader }] = await Promise.all([
        fetch(url, { signal: controller.signal }),
        import('three/addons/loaders/GLTFLoader.js'),
      ]);
      if (!file.ok) return fallback();
      const glb = await file.arrayBuffer();
      // A static SPA can respond with its HTML shell at a missing asset path.
      if (glb.byteLength < 20 || new DataView(glb).getUint32(0, true) !== 0x46546c67) return fallback();
      if (controller.signal.aborted) return;
      const directory = new URL('.', new URL(url, window.location.href)).href;
      const { scene } = await new GLTFLoader().parseAsync(glb, directory);
      const wheel = normalize(scene);
      if (!wheel || controller.signal.aborted) {
        disposeModel(wheel?.scene ?? scene);
        if (wheel?.rotor) disposeModel(wheel.rotor);
        return fallback();
      }
      imported = wheel;
      setModel(wheel);
    }
    void load().catch(fallback);
    return () => {
      controller.abort();
      if (imported) {
        disposeModel(imported.scene);
        if (imported.rotor) disposeModel(imported.rotor);
      }
    };
  }, []);
  const invalidate = useThree(state => state.invalidate);
  const onReady = play?.onReady;
  useEffect(() => {
    if (model !== undefined) { invalidate(); onReady?.(); }
  }, [model, invalidate, onReady]);
  if (model === undefined) return null;
  if (model === null || (play && !model.rotor)) return <ProceduralWheel play={play} />;
  return <group name="Cinematic wheel">
    <primitive object={model.scene} />
    {model.rotor && <SketchfabMotion wheel={model} play={play} />}
  </group>;
}
