import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh,
  Shape, Vector2, Vector3,
} from 'three';

const skin = '#b78561';
const velvet = '#161b36';
const satin = '#354168';
const linen = '#eeeadc';
const brass = '#d8b36b';
const ink = '#262234';
const hair = '#241f2d';
const up = new Vector3(0, 1, 0);
const sides = [-1, 1];
const cardsPerPacket = 5;
const ease = (value: number) => {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
};
const mix = (from: number, to: number, fraction: number) => from + (to - from) * fraction;

function makeShape(points: number[][]) {
  const shape = new Shape();
  points.forEach(([x, y], i) => { if (i) shape.lineTo(x, y); else shape.moveTo(x, y); });
  shape.closePath();
  return shape;
}

function makeHairCap() {
  const columns = 36;
  const rows = 12;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const height = row / rows;
    for (let col = 0; col <= columns; col++) {
      const azimuth = col / columns * Math.PI * 2;
      const front = (Math.cos(azimuth) + 1) / 2;
      const silhouette = mix(2.44, .99, front ** 1.6) + Math.sin(azimuth * 2) * front * .13;
      const polar = height * silhouette;
      const sweep = .004 * Math.sin(azimuth * 13 + height * 3.5);
      const ring = Math.sin(polar);
      vertices.push(
        ring * Math.sin(azimuth) * (.205 + sweep),
        Math.cos(polar) * .247 + .012,
        ring * Math.cos(azimuth) * (.169 + sweep) - .013,
      );
      if (row && col) {
        const end = row * (columns + 1) + col;
        const above = end - columns - 1;
        indices.push(end - 1, end, above - 1, end, above, above - 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function hairSweep(outline: [number, number][]) {
  return new CatmullRomCurve3(outline.map(([x, y]) => {
    const front = Math.sqrt(Math.max(0, 1 - (x / .205) ** 2 - ((y - .012) / .247) ** 2));
    return new Vector3(x, y, front * .169 - .004);
  }));
}

function DealerFace({ head, lids }: {
  head: RefObject<Group | null>;
  lids: RefObject<Group[]>;
}) {
  const cap = useMemo(makeHairCap, []);
  const fringe = useMemo(() => [
    hairSweep([[-.174, .056], [-.121, .137], [-.041, .191], [.027, .209]]),
    hairSweep([[-.18, .087], [-.127, .162], [-.044, .203], [.043, .227]]),
    hairSweep([[.035, .2], [.107, .169], [.164, .101], [.175, .047]]),
  ], []);
  return <group ref={head} position={[0, 2.06, -1.84]}>
    <mesh scale={[.185, .232, .158]}>
      <sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color={skin} roughness={.72} />
    </mesh>
    <mesh geometry={cap}><meshStandardMaterial color={hair} roughness={.57} /></mesh>
    {fringe.map((strand, i) => <mesh key={i}>
      <tubeGeometry args={[strand, 12, .009, 5, false]} />
      <meshStandardMaterial color={i === 1 ? '#493447' : '#362938'} roughness={.65} />
    </mesh>)}
    <mesh position={[.015, .208, -.115]} scale={[.121, .107, .128]} rotation={[.25, .08, -.15]}>
      <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={hair} roughness={.55} />
    </mesh>
    <mesh position={[-.023, .245, -.092]} rotation={[.23, .3, -.24]}>
      <torusGeometry args={[.093, .006, 6, 24, Math.PI * 1.45]} />
      <meshStandardMaterial color={brass} metalness={.46} roughness={.35} />
    </mesh>
    {sides.map((side, index) => <group key={side}>
      <mesh position={[.177 * side, -.026, .0]} scale={[.035, .057, .033]}>
        <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={skin} roughness={.74} />
      </mesh>
      <mesh position={[.179 * side, -.079, .033]}>
        <torusGeometry args={[.022, .005, 7, 16]} /><meshStandardMaterial color={brass} metalness={.66} roughness={.27} />
      </mesh>
      <group position={[.071 * side, .026, .134]} rotation={[0, side * .36, side * .04]}>
        <mesh position={[0, .034, .001]} scale={[.036, .008, .012]} rotation={[0, 0, side * .025]}>
          <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#362632" roughness={.84} />
        </mesh>
        <group ref={node => { if (node) lids.current[index] = node; }}>
          <mesh scale={[.038, .014, .016]}>
            <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={ink} roughness={.65} />
          </mesh>
          <mesh position={[0, -.002, .008]} scale={[.032, .009, .009]}>
            <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#ded5bd" roughness={.62} />
          </mesh>
          <mesh position={[-.002 * side, -.003, .015]} scale={[.01, .01, .006]}>
            <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2f2b28" roughness={.27} />
          </mesh>
        </group>
      </group>
    </group>)}
    <mesh position={[0, -.023, .155]} scale={[.033, .052, .035]} rotation={[-.2, 0, 0]}>
      <sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={skin} roughness={.72} />
    </mesh>
    <mesh position={[0, -.06, .17]} scale={[.034, .022, .024]}>
      <sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={skin} roughness={.7} />
    </mesh>
    <mesh position={[0, -.104, .143]} scale={[.043, .01, .014]}>
      <sphereGeometry args={[1, 14, 8]} /><meshStandardMaterial color="#784c4f" roughness={.75} />
    </mesh>
    <mesh position={[0, -.109, .143]} scale={[.037, .007, .017]}>
      <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#a66b68" roughness={.62} />
    </mesh>
  </group>;
}

const shirt = makeShape([[-.155, .238], [.155, .238], [.08, -.023], [0, -.11], [-.08, -.023]]);
const lapel = makeShape([[.084, .228], [.22, .247], [.147, .082], [.203, .076], [.027, -.16], [.094, .035]]);
const bowWing = makeShape([[0, 0], [.065, .034], [.061, -.028]]);
const tailoring = [
  new Vector2(.235, -.32), new Vector2(.272, -.19), new Vector2(.265, .02),
  new Vector2(.308, .17), new Vector2(.296, .215), new Vector2(.187, .27), new Vector2(.112, .283),
];

function Jacket() {
  return <group position={[0, 1.58, -1.86]}>
    <mesh scale={[1, 1, .55]}>
      <latheGeometry args={[tailoring, 28]} /><meshStandardMaterial color={velvet} roughness={.79} />
    </mesh>
    <mesh position={[0, -.52, 0]} scale={[1, 1, .64]}>
      <cylinderGeometry args={[.236, .192, .46, 16]} /><meshStandardMaterial color={velvet} roughness={.84} />
    </mesh>
    {sides.map(side => <mesh key={side} position={[side * .105, -.984, .008]} scale={[1, 1, .88]}>
      <cylinderGeometry args={[.088, .054, .55, 12]} /><meshStandardMaterial color="#171625" roughness={.9} />
    </mesh>)}
    <mesh position={[0, .313, -.012]}>
      <cylinderGeometry args={[.092, .104, .159, 16]} /><meshStandardMaterial color={skin} roughness={.7} />
    </mesh>
    <mesh position={[0, -.02, .171]}>
      <shapeGeometry args={[shirt]} /><meshStandardMaterial color={linen} roughness={.81} />
    </mesh>
    {sides.map(side => <group key={side} scale={[side, 1, 1]}>
      <mesh position={[0, -.025, .178]}>
        <shapeGeometry args={[lapel]} /><meshStandardMaterial color={satin} roughness={.38} metalness={.08} />
      </mesh>
      <mesh position={[.008, .185, .187]}>
        <shapeGeometry args={[bowWing]} /><meshStandardMaterial color="#242a45" roughness={.47} />
      </mesh>
    </group>)}
    <mesh position={[0, .185, .1877]}><boxGeometry args={[.025, .036, .015]} /><meshStandardMaterial color="#242a45" /></mesh>
    <mesh position={[-.17, .122, .19]} rotation={[0, 0, .12]}>
      <boxGeometry args={[.061, .015, .01]} /><meshStandardMaterial color={brass} metalness={.56} roughness={.39} />
    </mesh>
    {[.118, .061, .004, -.053].map(y => <mesh key={y} position={[0, y, .182]}>
      <sphereGeometry args={[.008, 8, 6]} /><meshStandardMaterial color={brass} metalness={.42} />
    </mesh>)}
  </group>;
}

function Hand({ side }: { side: number }) {
  return <group>
    <mesh scale={[.052, .024, .059]}>
      <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={skin} roughness={.74} />
    </mesh>
    {[-.033, -.011, .011, .033].map((x, i) => <mesh key={x} position={[x, -.012, .052 + (i === 1 || i === 2 ? .007 : 0)]} rotation={[1.16, 0, 0]}>
      <capsuleGeometry args={[.01, .04, 3, 6]} /><meshStandardMaterial color={skin} roughness={.76} />
    </mesh>)}
    <mesh position={[-side * .045, -.013, .018]} rotation={[.7, side * .44, side * -.64]}>
      <capsuleGeometry args={[.013, .052, 3, 7]} /><meshStandardMaterial color={skin} roughness={.76} />
    </mesh>
  </group>;
}

function Card({ marked }: { marked: boolean }) {
  return <>
    <mesh><boxGeometry args={[.221, .005, .29]} /><meshStandardMaterial color={linen} roughness={.63} /></mesh>
    {marked && <>
      <mesh position={[0, .003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[.198, .268]} /><meshStandardMaterial color="#233d9a" roughness={.69} />
      </mesh>
      <mesh position={[0, .004, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <planeGeometry args={[.048, .048]} /><meshStandardMaterial color={brass} metalness={.18} />
      </mesh>
    </>}
  </>;
}

function fitSleeve(mesh: Mesh | undefined, from: Vector3, to: Vector3, direction: Vector3) {
  if (!mesh) return;
  direction.subVectors(to, from);
  const length = direction.length();
  mesh.position.lerpVectors(from, to, .5);
  mesh.quaternion.setFromUnitVectors(up, direction.normalize());
  mesh.scale.y = length;
}

export function DealerModel() {
  const head = useRef<Group>(null);
  const lids = useRef<Group[]>([]);
  const arms = useRef<Mesh[][]>([[], []]);
  const hands = useRef<Group[]>([]);
  const cards = useRef<Group[][]>([[], []]);
  const shuttle = useMemo(() => ({
    shoulder: new Vector3(), elbow: new Vector3(), wrist: new Vector3(), cuff: new Vector3(), sleeveEnd: new Vector3(), direction: new Vector3(),
  }), []);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const cycle = time % 2.55;
    const split = ease(cycle / .47);
    const meet = ease((cycle - .47) / .42);
    const square = ease((cycle - 1.53) / .48);
    const hold = Math.sin(ease((cycle - 1.36) / .58) * Math.PI);
    const drift = Math.sin(time * 2.1);
    if (head.current) {
      head.current.rotation.x = .09 + .055 * split * (1 - square);
      head.current.rotation.y = drift * .035;
      head.current.position.y = 2.06 + drift * .007;
    }
    const blink = Math.max(0, 1 - Math.abs(time % 3.55 - 1.43) / .095);
    lids.current.forEach(lid => { lid.scale.y = 1 - .93 * blink; });

    sides.forEach((side, index) => {
      const gripX = side * mix(mix(.119, .385, split), .265, meet);
      const gripY = 1.404 + split * (1 - meet) * .106 + hold * .022;
      const x = mix(gripX, side * .119, square);
      const y = mix(gripY, 1.404, square);
      const z = -.702 + .012 * side * (1 - square);

      const hand = hands.current[index];
      if (hand) {
        hand.position.set(x, y, z);
        hand.rotation.set(.13 + hold * .13, side * mix(.15, -.28, split * (1 - square)), -side * split * (1 - square) * .32);
      }
      const { shoulder, elbow, wrist, cuff, sleeveEnd, direction } = shuttle;
      shoulder.set(side * .249, 1.788, -1.828);
      elbow.set(side * (.354 + Math.abs(x) * .24), 1.514 + (y - 1.404) * .31, -1.303);
      wrist.set(x + side * .014, y + .013, z - .044);
      cuff.lerpVectors(elbow, wrist, .82);
      sleeveEnd.lerpVectors(elbow, wrist, .90);
      fitSleeve(arms.current[index][0], shoulder, elbow, direction);
      fitSleeve(arms.current[index][1], elbow, sleeveEnd, direction);
      fitSleeve(arms.current[index][2], cuff, wrist, direction);
      arms.current[index][3]?.position.copy(elbow);

      cards.current[index].forEach((card, layer) => {
        const release = ease((cycle - .89 - (layer * 2 + index) * .035) / .27);
        const cardX = side * mix(mix(0, .27, split), .149, meet);
        const lift = split * (1 - meet * .66) * .125;
        const stackedY = 1.332 + (layer * 2 + index) * .0056;
        const packetY = 1.33 + layer * .0063 + lift;
        card.position.set(
          mix(cardX, 0, release), mix(mix(stackedY, packetY, split), stackedY, release) + hold * release * .04,
          mix(-.655 + .014 * side * split, -.655, release),
        );
        card.rotation.set(hold * release * .02, side * .12 * split * (1 - release), -side * mix(0, .43, meet) * (1 - release));
      });
    });
  });

  return <group>
    <Jacket />
    <DealerFace head={head} lids={lids} />
    {sides.map((side, i) => <group key={side}>
      <mesh ref={node => { if (node) arms.current[i][0] = node; }}>
        <cylinderGeometry args={[.081, .109, 1, 14]} /><meshStandardMaterial color={satin} roughness={.68} />
      </mesh>
      <mesh ref={node => { if (node) arms.current[i][1] = node; }}>
        <cylinderGeometry args={[.046, .083, 1, 14]} /><meshStandardMaterial color={satin} roughness={.68} />
      </mesh>
      <mesh ref={node => { if (node) arms.current[i][2] = node; }}>
        <cylinderGeometry args={[.051, .057, 1, 12]} /><meshStandardMaterial color={linen} roughness={.76} />
      </mesh>
      <mesh ref={node => { if (node) arms.current[i][3] = node; }}>
        <sphereGeometry args={[.081, 12, 8]} /><meshStandardMaterial color={satin} roughness={.68} />
      </mesh>
      <group ref={node => { if (node) hands.current[i] = node; }}><Hand side={side} /></group>
      {Array.from({ length: cardsPerPacket }, (_, layer) => <group key={layer}
        ref={node => { if (node) cards.current[i][layer] = node; }}><Card marked={layer === cardsPerPacket - 1} /></group>)}
    </group>)}
  </group>;
}
