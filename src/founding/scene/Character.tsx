import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Expression, Gesture, Look, Reaction } from '../types.ts';
import type { LiveSpeech } from '../usePitchPlayer.ts';
import { visemeOpen, wordDuration } from '../voice.ts';

/**
 * A stylised, original low-poly character built from primitives.
 * It is not modelled on any real person.
 */

export interface CharacterControl {
  /** World position target. The character walks there if `walking` is on. */
  target: THREE.Vector3;
  /** Yaw in radians the character should face once it arrives. */
  facing: number;
  gesture: Gesture;
  expression: Expression;
  reaction: Reaction | null;
  reactionAt: number;
  /** 0 to 1, how strongly to animate. 0 for reduced motion. */
  motion: number;
  /** Jump straight to the target instead of walking (used when the intro is skipped). */
  snap?: boolean;
}

interface ArmPose { sx: number; sz: number; ex: number; wave?: number }
interface Pose { r: ArmPose; l: ArmPose; shoulderLift?: number }

const poses: Record<Gesture, Pose> = {
  idle: { r: { sx: 0.05, sz: -0.1, ex: -0.2 }, l: { sx: 0.05, sz: 0.1, ex: -0.2 } },
  wave: { r: { sx: -0.2, sz: -2.5, ex: -0.5, wave: 0.45 }, l: { sx: 0.05, sz: 0.1, ex: -0.25 } },
  point: { r: { sx: -0.35, sz: -1.35, ex: -0.1 }, l: { sx: 0.05, sz: 0.12, ex: -0.3 } },
  open: { r: { sx: -0.55, sz: -0.3, ex: -0.95 }, l: { sx: -0.55, sz: 0.3, ex: -0.95 } },
  count: { r: { sx: -0.35, sz: -0.2, ex: -1.9, wave: 0.18 }, l: { sx: 0.05, sz: 0.1, ex: -0.3 } },
  chest: { r: { sx: -0.45, sz: 0.45, ex: -2.0 }, l: { sx: 0.05, sz: 0.1, ex: -0.25 } },
  shrug: { r: { sx: -0.3, sz: -0.55, ex: -1.4 }, l: { sx: -0.3, sz: 0.55, ex: -1.4 }, shoulderLift: 0.04 },
  present: { r: { sx: -0.45, sz: -0.95, ex: -0.4 }, l: { sx: -0.45, sz: 0.95, ex: -0.4 } },
  namaste: { r: { sx: -0.75, sz: 0.62, ex: -1.85 }, l: { sx: -0.75, sz: -0.62, ex: -1.85 } },
};

const brows: Record<Expression, { lift: number; tilt: number; smile: number }> = {
  neutral: { lift: 0, tilt: 0, smile: 0.3 },
  happy: { lift: 0.008, tilt: 0.05, smile: 1 },
  confident: { lift: -0.004, tilt: -0.12, smile: 0.6 },
  earnest: { lift: 0.006, tilt: 0.22, smile: 0.2 },
  excited: { lift: 0.014, tilt: 0.08, smile: 1 },
  thoughtful: { lift: -0.002, tilt: 0.3, smile: 0.1 },
};

const damp = THREE.MathUtils.damp;

function Mat({ color, rough = 0.7 }: { color: string; rough?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={0.02} />;
}

function Hair({ look }: { look: Look }) {
  const c = look.hair;
  switch (look.hairStyle) {
    case 'buzz':
      return <mesh position={[0, 0.03, -0.005]} scale={[1.02, 0.95, 1.02]}><sphereGeometry args={[0.162, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} /><Mat color={c} rough={0.95} /></mesh>;
    case 'short':
      return <group>
        <mesh position={[0, 0.03, -0.01]} scale={[1.06, 1.0, 1.06]}><sphereGeometry args={[0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><Mat color={c} rough={0.9} /></mesh>
        <mesh position={[0, 0.12, 0.05]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.26, 0.05, 0.12]} /><Mat color={c} rough={0.9} /></mesh>
      </group>;
    case 'side':
      return <group>
        <mesh position={[0, 0.035, -0.01]} scale={[1.07, 1.02, 1.07]}><sphereGeometry args={[0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52]} /><Mat color={c} rough={0.85} /></mesh>
        <mesh position={[0.04, 0.13, 0.07]} rotation={[0.6, 0, -0.35]}><capsuleGeometry args={[0.045, 0.16, 4, 10]} /><Mat color={c} rough={0.85} /></mesh>
      </group>;
    case 'curly':
      return <group>
        {[...Array(14)].map((_, i) => {
          const a = (i / 14) * Math.PI * 2;
          const y = 0.09 + (i % 2) * 0.04;
          return <mesh key={i} position={[Math.cos(a) * 0.13, y, Math.sin(a) * 0.12 - 0.01]}><sphereGeometry args={[0.065, 10, 8]} /><Mat color={c} rough={1} /></mesh>;
        })}
        <mesh position={[0, 0.15, -0.01]}><sphereGeometry args={[0.11, 12, 10]} /><Mat color={c} rough={1} /></mesh>
      </group>;
    case 'bun':
      return <group>
        <mesh position={[0, 0.03, -0.01]} scale={[1.06, 1.02, 1.06]}><sphereGeometry args={[0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><Mat color={c} rough={0.8} /></mesh>
        <mesh position={[0, 0.17, -0.1]}><sphereGeometry args={[0.075, 14, 12]} /><Mat color={c} rough={0.8} /></mesh>
      </group>;
    case 'ponytail':
      return <group>
        <mesh position={[0, 0.03, -0.01]} scale={[1.06, 1.02, 1.07]}><sphereGeometry args={[0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><Mat color={c} rough={0.8} /></mesh>
        <mesh position={[0, -0.04, -0.2]} rotation={[0.35, 0, 0]}><capsuleGeometry args={[0.045, 0.2, 4, 10]} /><Mat color={c} rough={0.8} /></mesh>
      </group>;
    case 'long':
    default:
      return <group>
        <mesh position={[0, 0.03, -0.01]} scale={[1.08, 1.04, 1.08]}><sphereGeometry args={[0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} /><Mat color={c} rough={0.8} /></mesh>
        <mesh position={[0, -0.1, -0.06]}><cylinderGeometry args={[0.17, 0.15, 0.32, 18, 1, true, Math.PI * 0.62, Math.PI * 1.76]} /><meshStandardMaterial color={c} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      </group>;
  }
}

function Accessory({ look, part }: { look: Look; part: 'face' | 'neck' | 'wrist' | 'ears' }) {
  const a = look.accessory;
  if (part === 'face' && (a === 'glasses' || a === 'roundGlasses')) {
    const r = a === 'roundGlasses' ? 0.04 : 0.034;
    return <group position={[0, 0.02, 0.152]}>
      {[-0.058, 0.058].map(x => <mesh key={x} position={[x, 0, 0]}><torusGeometry args={[r, 0.006, 6, 18]} /><meshStandardMaterial color="#1a1a1a" metalness={0.4} roughness={0.4} /></mesh>)}
      <mesh><boxGeometry args={[0.04, 0.006, 0.006]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
    </group>;
  }
  if (part === 'neck' && a === 'scarf') {
    return <mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.1, 0.04, 8, 18]} /><Mat color={look.outfitAccent} /></mesh>;
  }
  if (part === 'ears' && a === 'earrings') {
    return <>{[-0.16, 0.16].map(x => <mesh key={x} position={[x, -0.04, 0.01]}><sphereGeometry args={[0.014, 8, 8]} /><meshStandardMaterial color="#e6c35c" metalness={0.8} roughness={0.25} /></mesh>)}</>;
  }
  if (part === 'wrist' && a === 'watch') {
    return <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.05, 0.05, 0.04, 12]} /><meshStandardMaterial color="#c9c9c9" metalness={0.7} roughness={0.3} /></mesh>;
  }
  return null;
}

interface Props {
  look: Look;
  control: MutableRefObject<CharacterControl>;
  speech?: MutableRefObject<LiveSpeech>;
  seated?: boolean;
  /** Start position. */
  position: [number, number, number];
  rotationY?: number;
  seed?: number;
  /** Called once each time the character reaches its target. */
  onArrive?: () => void;
}

export function Character({ look, control, speech, seated = false, position, rotationY = 0, seed = 0, onArrive }: Props) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const smile = useRef<THREE.Mesh>(null);
  const browL = useRef<THREE.Mesh>(null);
  const browR = useRef<THREE.Mesh>(null);
  const eyes = useRef<THREE.Group>(null);
  const state = useRef({ walkPhase: 0, yaw: rotationY, mouth: 0, blinkAt: 2 + seed, wasMoving: true, smile: 0.3, lift: 0, tilt: 0, nod: 0, speed: 0 });
  const initial = useMemo(() => new THREE.Vector3(...position), [position]);

  useFrame((frame, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = frame.clock.elapsedTime;
    const c = control.current;
    const s = state.current;
    const g = root.current;
    if (!g || !body.current || !head.current) return;
    const m = c.motion;

    // Locomotion
    let moving = false;
    if (!seated) {
      const toTarget = new THREE.Vector3().subVectors(c.target, g.position);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist > 0.03) {
        moving = true;
        const speed = m > 0 && !c.snap ? 1.15 : 100;
        const step = Math.min(dist, speed * delta);
        g.position.addScaledVector(toTarget.normalize(), step);
        const heading = Math.atan2(toTarget.x, toTarget.z);
        s.yaw = dampAngle(s.yaw, heading, 8, delta);
      } else {
        s.yaw = dampAngle(s.yaw, c.facing, 4, delta);
      }
      g.rotation.y = s.yaw;
      if (s.wasMoving && !moving) onArrive?.();
      s.wasMoving = moving;
    }
    s.speed = damp(s.speed, moving ? 1 : 0, 8, delta);
    s.walkPhase += delta * 7.2 * s.speed;
    const swing = Math.sin(s.walkPhase) * 0.55 * s.speed * (m > 0 ? 1 : 0);

    // Legs
    if (seated) {
      legL.current!.rotation.x = -Math.PI / 2; legR.current!.rotation.x = -Math.PI / 2;
      shinL.current!.rotation.x = Math.PI / 2; shinR.current!.rotation.x = Math.PI / 2;
    } else {
      legL.current!.rotation.x = swing; legR.current!.rotation.x = -swing;
      shinL.current!.rotation.x = Math.max(0, -Math.cos(s.walkPhase)) * 0.6 * s.speed;
      shinR.current!.rotation.x = Math.max(0, Math.cos(s.walkPhase)) * 0.6 * s.speed;
    }

    // Reactions (mostly for seated investors)
    const since = t - c.reactionAt;
    const active = c.reaction && since >= 0 && since < 2.6 ? c.reaction : null;
    const fade = active ? Math.sin(Math.min(1, since / 2.6) * Math.PI) : 0;

    // Body bob, breathing and lean
    const breathe = Math.sin(t * 1.6 + seed) * 0.006 * (m > 0 ? 1 : 0);
    body.current.position.y = (seated ? -0.42 : 0) + Math.abs(Math.sin(s.walkPhase)) * 0.03 * s.speed + breathe;
    const lean = active === 'lean' ? 0.22 * fade : active === 'note' ? 0.12 * fade : 0;
    body.current.rotation.x = damp(body.current.rotation.x, lean, 4, delta);

    // Arms
    const pose = moving ? poses.idle : poses[c.gesture];
    const beat = speech?.current.speaking ? Math.sin(t * 5.2) * 0.06 * m : 0;
    const k = 6;
    const apply = (arm: THREE.Group, fore: THREE.Group, p: ArmPose, side: 1 | -1, walkSwing: number) => {
      const wave = p.wave ? Math.sin(t * 7) * p.wave * m : 0;
      let sx = p.sx + walkSwing + beat * side;
      let sz = p.sz;
      let ex = p.ex + wave;
      if (seated && !active) { sx = -0.7; sz = side === 1 ? 0.2 : -0.2; ex = -0.8; }
      if (active === 'clap') { sx = -0.9; sz = side === 1 ? 0.7 : -0.7; ex = -1.0 + Math.abs(Math.sin(t * 14)) * 0.35 * m; }
      if (active === 'note' && side === 1) { sx = -0.8; sz = 0.35; ex = -1.3 + Math.sin(t * 9) * 0.08 * m; }
      arm.rotation.x = damp(arm.rotation.x, sx, k, delta);
      arm.rotation.z = damp(arm.rotation.z, sz, k, delta);
      fore.rotation.x = damp(fore.rotation.x, ex, k, delta);
    };
    apply(armR.current!, foreR.current!, pose.r, 1, -swing * 0.7);
    apply(armL.current!, foreL.current!, pose.l, -1, swing * 0.7);
    const lift = pose.shoulderLift ?? 0;
    armR.current!.position.y = damp(armR.current!.position.y, 1.47 + lift, 5, delta);
    armL.current!.position.y = damp(armL.current!.position.y, 1.47 + lift, 5, delta);

    // Head: nods while speaking, reactions, idle drift
    const speaking = !!speech?.current.speaking;
    let hx = Math.sin(t * 0.7 + seed) * 0.03 * m;
    let hz = Math.sin(t * 0.5 + seed * 2) * 0.03 * m;
    let hy = Math.sin(t * 0.37 + seed) * 0.08 * m;
    if (speaking) hx += Math.sin(t * 4.1) * 0.035 * m;
    if (active === 'nod') hx += Math.sin(since * 9) * 0.16 * fade * Math.max(m, 0.2);
    if (active === 'tilt') hz += 0.22 * fade;
    if (active === 'note') hx += 0.3 * fade;
    head.current.rotation.x = damp(head.current.rotation.x, hx, 6, delta);
    head.current.rotation.z = damp(head.current.rotation.z, hz, 6, delta);
    head.current.rotation.y = damp(head.current.rotation.y, hy, 3, delta);

    // Expression
    const expr = active === 'smile' || active === 'clap' ? 'happy' : active === 'brow' ? 'excited' : c.expression;
    const b = brows[expr];
    s.lift = damp(s.lift, b.lift + (active === 'brow' ? 0.01 * fade : 0), 6, delta);
    s.tilt = damp(s.tilt, b.tilt, 6, delta);
    s.smile = damp(s.smile, b.smile, 5, delta);
    browL.current!.position.y = 0.085 + s.lift; browR.current!.position.y = 0.085 + s.lift;
    browL.current!.rotation.z = -s.tilt; browR.current!.rotation.z = s.tilt;

    // Lip sync from the current word
    let open = 0;
    const sp = speech?.current;
    if (sp?.speaking && sp.word) {
      const letters = sp.word.replace(/[^\p{L}\p{N}]/gu, '');
      const dur = wordDuration(sp.word, sp.rate);
      const p = (performance.now() - sp.wordStartedAt) / dur;
      if (p < 1 && letters.length) open = visemeOpen(letters[Math.floor(p * letters.length)]);
      else open = 0.08;
    }
    s.mouth = damp(s.mouth, open, 22, delta);
    mouth.current!.scale.set(0.045 + s.smile * 0.012, 0.006 + s.mouth * 0.032, 0.012);
    smile.current!.visible = s.mouth < 0.15;
    smile.current!.scale.setScalar(0.7 + s.smile * 0.5);

    // Blink
    if (t > s.blinkAt) s.blinkAt = t + 2.5 + ((seed * 7 + t) % 3);
    const blink = s.blinkAt - t < 0.12 ? 0.1 : 1;
    eyes.current!.scale.y = damp(eyes.current!.scale.y, blink, 30, delta);
  });

  const h = look.height;
  return (
    <group ref={root} position={initial} rotation={[0, rotationY, 0]} scale={[h, h, h]}>
      {/* soft blob shadow */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.38, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* legs */}
        {([[legL, shinL, 0.1], [legR, shinR, -0.1]] as const).map(([leg, shin, x]) => (
          <group key={x} ref={leg} position={[x, 0.95, 0]}>
            <mesh position={[0, -0.22, 0]}><capsuleGeometry args={[0.075, 0.3, 4, 10]} /><Mat color={look.trousers} /></mesh>
            <group ref={shin} position={[0, -0.45, 0]}>
              <mesh position={[0, -0.2, 0]}><capsuleGeometry args={[0.065, 0.3, 4, 10]} /><Mat color={look.trousers} /></mesh>
              <mesh position={[0, -0.43, 0.05]}><boxGeometry args={[0.12, 0.08, 0.26]} /><Mat color="#1d1b1a" rough={0.5} /></mesh>
            </group>
          </group>
        ))}
        {/* torso */}
        <mesh position={[0, 1.22, 0]}><capsuleGeometry args={[0.2, 0.36, 6, 16]} /><Mat color={look.outfit} /></mesh>
        <mesh position={[0, 1.3, 0.165]} rotation={[-0.1, 0, 0]}><boxGeometry args={[0.12, 0.26, 0.02]} /><Mat color={look.outfitAccent} /></mesh>
        <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.055, 0.06, 0.1, 12]} /><Mat color={look.skin} /></mesh>
        <Accessory look={look} part="neck" />
        {/* arms */}
        {([[armR, foreR, -0.27, true], [armL, foreL, 0.27, false]] as const).map(([arm, fore, x, right]) => (
          <group key={x} ref={arm} position={[x, 1.47, 0]}>
            <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.06, 0.2, 4, 10]} /><Mat color={look.outfit} /></mesh>
            <group ref={fore} position={[0, -0.31, 0]}>
              <mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.052, 0.18, 4, 10]} /><Mat color={look.outfit} /></mesh>
              <mesh position={[0, -0.3, 0]}><sphereGeometry args={[0.055, 12, 10]} /><Mat color={look.skin} /></mesh>
              {!right && <Accessory look={look} part="wrist" />}
            </group>
          </group>
        ))}
        {/* head */}
        <group ref={head} position={[0, 1.8, 0]}>
          <mesh scale={[1, 1.1, 1]}><sphereGeometry args={[0.16, 24, 18]} /><Mat color={look.skin} rough={0.6} /></mesh>
          <mesh position={[-0.158, 0, 0]}><sphereGeometry args={[0.03, 8, 8]} /><Mat color={look.skin} /></mesh>
          <mesh position={[0.158, 0, 0]}><sphereGeometry args={[0.03, 8, 8]} /><Mat color={look.skin} /></mesh>
          <Hair look={look} />
          <group ref={eyes} position={[0, 0.02, 0.135]}>
            {[-0.055, 0.055].map(x => <group key={x} position={[x, 0, 0]}>
              <mesh><sphereGeometry args={[0.026, 12, 10]} /><meshStandardMaterial color="#fbfaf6" roughness={0.3} /></mesh>
              <mesh position={[0, 0, 0.02]}><sphereGeometry args={[0.014, 10, 8]} /><meshStandardMaterial color="#1b1410" roughness={0.2} /></mesh>
            </group>)}
          </group>
          <mesh ref={browL} position={[-0.055, 0.085, 0.145]}><boxGeometry args={[0.05, 0.011, 0.01]} /><Mat color={look.hair} /></mesh>
          <mesh ref={browR} position={[0.055, 0.085, 0.145]}><boxGeometry args={[0.05, 0.011, 0.01]} /><Mat color={look.hair} /></mesh>
          <mesh position={[0, -0.015, 0.158]}><sphereGeometry args={[0.02, 10, 8]} /><Mat color={shade(look.skin, -0.08)} /></mesh>
          <mesh ref={mouth} position={[0, -0.075, 0.148]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#5a1f22" roughness={0.6} /></mesh>
          <mesh ref={smile} position={[0, -0.068, 0.149]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.035, 0.0055, 6, 16, Math.PI]} /><meshStandardMaterial color="#5a1f22" /></mesh>
          <Accessory look={look} part="face" />
          <Accessory look={look} part="ears" />
        </group>
      </group>
    </group>
  );
}

function dampAngle(from: number, to: number, lambda: number, dt: number) {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * (1 - Math.exp(-lambda * dt));
}

export function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)));
  return '#' + c.getHexString();
}
