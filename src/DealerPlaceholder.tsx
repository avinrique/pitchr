import { useEffect, useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { BufferAttribute, DoubleSide, DynamicDrawUsage, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { filmTime } from './filmTime';
import { openFan, readHandShuffle } from './handShuffle';
import { eased, fingertipTravel, firstReleaseMs, releaseIntervalMs } from './dealerGesture';

export interface TableDealerProps {
  dealStartedAt: number | null;
  reduced: boolean;
  shuffle?: boolean;
}

const plateWidth = 1.07;
const worldScale = 1.44;
const smoothRange = (a: number, b: number, x: number) => eased((x - a) / (b - a));

function jointWeights(u: number, v: number) {
  const right = smoothRange(.494, .523, u);
  const handLevel = smoothRange(.786, .827, v);
  // Each hand follows its wrist as a rigid patch. The cuff rolls into the
  // forearm, which turns about the elbow. These measurements are UVs of the plate.
  const nearHand = right * handLevel * (1 - smoothRange(.686, .783, u));
  const farHand = (1 - right) * handLevel * smoothRange(.204, .296, u);
  const forearm = right * smoothRange(.759, .875, v) * (1 - smoothRange(.85, .95, u));
  const upperArm = right * smoothRange(.645, .88, u) * smoothRange(.43, .7, v);
  const chest = smoothRange(.20, .57, v) * (1 - smoothRange(.65, .94, v));
  const head = 1 - smoothRange(.36, .49, v);
  const fingers = nearHand * (1 - smoothRange(.544, .646, u));
  return { nearHand, farHand, forearm, upperArm, chest, head, fingers };
}

function makeDealerRig(fingertipMask: Texture) {
  // This baked matte isolates skin from the waistcoat between her fingers.
  fingertipMask.colorSpace = SRGBColorSpace;
  const fingertips = new MeshBasicMaterial({ map: fingertipMask, transparent: true, alphaTest: .035, toneMapped: false });
  // Keep the photographed silhouette intact as the camera tilts. The fingers
  // wrap around the card edges at the grip; only their depth moves forward.
  fingertips.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 nearer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.20, 0.0));
      gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    `);
  };
  const geometry = new PlaneGeometry(plateWidth, plateWidth, 70, 64);
  const vertices = geometry.attributes.position;
  if (vertices instanceof BufferAttribute) vertices.setUsage(DynamicDrawUsage);
  const base = new Float32Array(vertices.array);
  const weights = Array.from({ length: vertices.count }, (_, i) =>
    jointWeights(.5 + base[3*i] / plateWidth, .5 - base[3*i+1] / plateWidth));
  return { geometry, vertices, base, weights, fingertips };
}

export const introShuffleStart = 1600;

export function DealerPlaceholder({ dealStartedAt, reduced, intro = false }: TableDealerProps & { intro?: boolean }) {
  const assetRoot = import.meta.env.BASE_URL + 'assets/casino/';
  const [map, matte] = useLoader(TextureLoader, [assetRoot + 'dealer-deal.webp', assetRoot + 'dealer-fingertips.webp']);
  const rig = useMemo(() => makeDealerRig(matte), [matte]);
  useEffect(() => { map.colorSpace = SRGBColorSpace; return () => { rig.geometry.dispose(); rig.fingertips.dispose(); }; }, [rig, map]);
  useFrame(({scene}) => {
    const now = performance.now();
    const age = intro ? filmTime(scene) * 1000 - introShuffleStart : dealStartedAt === null ? -Infinity : now - dealStartedAt;
    const settled = reduced || !Number.isFinite(age);
    let draw = 0, release = 0, gather = 0;
    if (!settled) {
      for (let i = 0; i < 5; i++) {
        const t = age - firstReleaseMs - i * releaseIntervalMs;
        if (t < -236 || t > 134) continue;
        // Touch the thin top card, draw it along the fan, then open the fingers
        // and let the arm follow through. The draw reaches the shared flight
        // origin at t=0. The open hand only recoils after the card has gone.
        gather += smoothRange(-236, -135, t) * (1 - smoothRange(-130, -8, t));
        draw += smoothRange(-130, 0, t) * (1 - smoothRange(15, 134, t));
        release += smoothRange(-13, 28, t) * (1 - smoothRange(48, 134, t));
      }
    }
    const seconds = now / 1000;
    const breath = reduced ? 0 : Math.sin(seconds * 1.47) * .004 + Math.sin(seconds * .69) * .0014;
    const glance = reduced ? 0 : Math.sin(seconds * .71) * .011;
    const idleShuffle = reduced || intro ? openFan : readHandShuffle(scene);
    const squared = idleShuffle.square + (settled ? 0 : smoothRange(80, 360, age) * (1 - smoothRange(640, 900, age)));
    const pullX = (fingertipTravel.x * draw + .130 * idleShuffle.cut) / worldScale;
    const pullY = (fingertipTravel.y * draw + .045 * idleShuffle.lift) / worldScale;
    const pullZ = (fingertipTravel.z * draw + .040 * idleShuffle.lift) / worldScale;
    const weightShift = draw + idleShuffle.cut;
    const finalRelease = firstReleaseMs + 4*releaseIntervalMs;
    const relaxed = !intro && dealStartedAt !== null ? (reduced ? 1 : smoothRange(finalRelease+95, finalRelease+580, age)) : 0;
    rig.fingertips.visible = intro || relaxed < 1;
    const { base, weights, vertices } = rig;
    for (let i = 0; i < weights.length; i++) {
      const w = weights[i];
      const bx = base[3*i], by = base[3*i+1];
      const elbow = w.forearm * (1 - w.nearHand);
      const shoulder = w.upperArm * (1 - w.forearm);
      const wrist = (pullX - gather * .020) * w.nearHand;
      const shoulderLift = breath * (w.chest + .38 * shoulder);
      const nod = weightShift * .008 + squared * .006;
      // As the dealing elbow moves toward the viewer, its flatter resting
      // silhouette shortens. Skin and cuff rotate together about the wrist.
      const x = bx + wrist + relaxed * .027 * (w.nearHand - w.farHand) + weightShift * (.038 * elbow + .010 * shoulder + .008*w.chest) +
        squared * (.014 * w.farHand - .014 * w.nearHand) + (glance + weightShift * .018) * w.head * Math.max(0, by - .01);
      const y = by + shoulderLift + (breath - nod) * w.head - relaxed * .023 * (w.nearHand + w.farHand) +
        (pullY + gather * .008) * w.nearHand +
        weightShift * (.009 * elbow - .004 * shoulder) + release * .014 * w.fingers;
      const depth = -.063 + .006 * w.chest + .017 * w.head + .017 * w.farHand +
        (.020 + pullZ) * w.nearHand + (.012 + .036 * weightShift) * elbow + .014 * weightShift * shoulder;
      vertices.setXYZ(i, x, y, depth);
    }
    vertices.needsUpdate = true;
  });
  return <group name="Dealer at the table" position={[0,1.835,-1.57]} rotation={[0,.045,0]}>
    <mesh geometry={rig.geometry} frustumCulled={false}>
      <meshBasicMaterial map={map} transparent alphaTest={.045} side={DoubleSide} toneMapped={false}/>
    </mesh>
    <mesh name="Dealer fingertips" geometry={rig.geometry} material={rig.fingertips} frustumCulled={false} renderOrder={1}/>
  </group>;
}
