import { useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, InstancedMesh, Object3D, SRGBColorSpace } from 'three';

const felt = 1.311;
const radius = .056;
const thickness = .012;
const marksPerChip = 6;
const colors = [
  { body: '#2c45a4', paper: '#4258a1', value: '25' },
  { body: '#322e3f', paper: '#423e53', value: '100' },
  { body: '#ae8c5b', paper: '#7c6042', value: '500' },
];
const stacks = [
  { x: -.98, z: -1.13, amount: 5, style: 0 },
  { x: -.835, z: -1.13, amount: 6, style: 1 },
  { x: -.69, z: -1.13, amount: 6, style: 2 },
  { x: -.545, z: -1.13, amount: 4, style: 0 },
  { x: 1.13, z: .17, amount: 7, style: 1 },
  { x: .98, z: .29, amount: 4, style: 0 },
  { x: 1.16, z: .35, amount: 3, style: 2 },
  { x: 1.0, z: .43, amount: 1, style: 1 },
];
const chips = stacks.flatMap((stack, stackIndex) => Array.from({ length: stack.amount }, (_, layer) => ({
  x: stack.x + Math.sin(layer * 9.5 + stackIndex) * .0038,
  z: stack.z + Math.cos(layer * 8.7 + stackIndex) * .004,
  y: felt + (stackIndex < 4 ? .015 : 0) + thickness * (layer + .5),
  spin: layer * .37 + stackIndex * .26,
  style: stack.style,
})));
const marker = new Object3D();

function faceTexture({ paper, value }: typeof colors[number]) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  ctx.strokeStyle = '#e8d8b0';
  ctx.lineWidth = 2.4;
  for (const r of [42, 47]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8d8b0';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillRect(-2, 53, 4, 8);
  }
  ctx.font = 'bold 38px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, 0, 3);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function ChipBatch({ style }: { style: number }) {
  const color = colors[style];
  const batch = useMemo(() => chips.filter(chip => chip.style === style), [style]);
  const bodies = useRef<InstancedMesh>(null);
  const faces = useRef<InstancedMesh>(null);
  const face = useMemo(() => faceTexture(color), [color]);
  useLayoutEffect(() => () => { face?.dispose(); }, [face]);
  useLayoutEffect(() => {
    if (!bodies.current || !faces.current) return;
    batch.forEach(({ x, y, z, spin }, i) => {
      marker.position.set(x, y, z);
      marker.rotation.set(0, spin, 0);
      marker.updateMatrix();
      bodies.current!.setMatrixAt(i, marker.matrix);
      marker.position.y = y + thickness * .5 + .0005;
      marker.rotation.set(-Math.PI / 2, 0, spin);
      marker.updateMatrix();
      faces.current!.setMatrixAt(i, marker.matrix);
    });
    bodies.current.instanceMatrix.needsUpdate = true;
    faces.current.instanceMatrix.needsUpdate = true;
  }, [batch]);
  return <>
    <instancedMesh ref={bodies} args={[undefined, undefined, batch.length]} frustumCulled={false}>
      <cylinderGeometry args={[radius, radius, thickness, 20]} />
      <meshStandardMaterial color={color.body} roughness={.66} />
    </instancedMesh>
    <instancedMesh ref={faces} args={[undefined, undefined, batch.length]} frustumCulled={false}>
      <circleGeometry args={[radius * .985, 20]} />
      <meshStandardMaterial map={face} color={face ? '#fff' : color.paper} roughness={.78} />
    </instancedMesh>
  </>;
}

function EdgeMarks() {
  const marks = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = marks.current;
    if (!mesh) return;
    chips.forEach(({ x, y, z, spin }, chip) => {
      for (let i = 0; i < marksPerChip; i++) {
        const angle = i * Math.PI * 2 / marksPerChip + spin;
        marker.position.set(x + Math.sin(angle) * radius * .986, y, z + Math.cos(angle) * radius * .986);
        marker.rotation.set(0, angle, 0);
        marker.updateMatrix();
        mesh.setMatrixAt(chip * marksPerChip + i, marker.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={marks} args={[undefined, undefined, chips.length * marksPerChip]} frustumCulled={false}>
    <boxGeometry args={[.017, thickness * .86, .0028]} />
    <meshStandardMaterial color="#e8d7b1" roughness={.76} />
  </instancedMesh>;
}

function Tray() {
  return <group position={[-.762, felt, -1.13]}>
    <mesh position={[0, .007, 0]}>
      <boxGeometry args={[.641, .015, .192]} />
      <meshStandardMaterial color="#211b24" roughness={.71} />
    </mesh>
    {[-.086, .086].map(z => <mesh key={z} position={[0, .021, z]}>
      <boxGeometry args={[.65, .034, .014]} />
      <meshStandardMaterial color="#977341" roughness={.42} metalness={.37} />
    </mesh>)}
    {[-.316, -.145, 0, .145, .316].map(x => <mesh key={x} position={[x, .020, 0]}>
      <boxGeometry args={[.012, .031, .168]} />
      <meshStandardMaterial color="#785936" roughness={.48} metalness={.28} />
    </mesh>)}
  </group>;
}

export function TableProps() {
  return <group>
    <Tray />
    {colors.map((color, index) => <ChipBatch key={color.value} style={index} />)}
    <EdgeMarks />
  </group>;
}
