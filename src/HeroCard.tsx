import { useEffect, useMemo } from 'react';
import { CanvasTexture, Shape, SRGBColorSpace } from 'three';

const width = .39;
const depth = .55;
const pixelWidth = 1024;
const pixelHeight = 1444;
const horizontal = [-Math.PI / 2, 0, 0] as const;
const gold = '#d5b47b';

function cardShape() {
  const shape = new Shape();
  const x = width / 2;
  const y = depth / 2;
  const radius = .018;
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}
const outline = cardShape();
const stock = {
  depth: .004, bevelEnabled: true, bevelSize: .0009, bevelThickness: .0007, bevelSegments: 2, curveSegments: 9,
};

function makeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The roulette card texture needs a 2D canvas');
  return { canvas, context };
}

function frame(context: CanvasRenderingContext2D, inset: number, radius: number) {
  context.beginPath();
  context.roundRect(inset, inset, pixelWidth - inset * 2, pixelHeight - inset * 2, radius);
}

function diamond(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.beginPath();
  context.moveTo(x, y - size);
  context.lineTo(x + size, y);
  context.lineTo(x, y + size);
  context.lineTo(x - size, y);
  context.closePath();
}

function rosette(context: CanvasRenderingContext2D, radius: number, amplitude: number, lobes: number, phase: number, stretch = 1) {
  context.beginPath();
  for (let sample = 0; sample <= 504; sample++) {
    const theta = sample * Math.PI * 2 / 504;
    const pulse = radius + amplitude * Math.cos(theta * lobes + phase);
    const x = pulse * Math.cos(theta);
    const y = pulse * Math.sin(theta) * stretch;
    if (sample) context.lineTo(x, y);
    else context.moveTo(x, y);
  }
  context.closePath();
  context.stroke();
}

function star(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.beginPath();
  context.moveTo(x, y - size);
  context.quadraticCurveTo(x + size * .14, y - size * .15, x + size, y);
  context.quadraticCurveTo(x + size * .14, y + size * .15, x, y + size);
  context.quadraticCurveTo(x - size * .14, y + size * .15, x - size, y);
  context.quadraticCurveTo(x - size * .14, y - size * .15, x, y - size);
  context.closePath();
  context.fill();
}

function layout(context: CanvasRenderingContext2D, foil: boolean) {
  const centerX = pixelWidth / 2;
  const centerY = pixelHeight / 2;
  context.strokeStyle = foil ? '#c9c9c9' : gold;
  context.lineWidth = 5;
  frame(context, 48, 35);
  context.stroke();
  context.strokeStyle = foil ? '#6d6d6d' : '#997942';
  context.lineWidth = 2.4;
  frame(context, 63, 29);
  context.stroke();
  frame(context, 88, 21);
  context.stroke();

  for (const x of [118, pixelWidth - 118]) {
    for (const y of [118, pixelHeight - 118]) {
      context.save();
      context.translate(x, y);
      context.strokeStyle = foil ? '#767676' : '#b39765';
      context.lineWidth = 2;
      rosette(context, 30, 8, 5, 0);
      context.fillStyle = foil ? '#dfdfdf' : '#e4c08b';
      star(context, 0, 0, 15);
      context.restore();
    }
  }

  for (const y of [248, pixelHeight - 248]) {
    context.save();
    context.translate(centerX, y);
    context.lineWidth = 1.8;
    context.strokeStyle = foil ? '#5a5a5a' : '#8e754e';
    for (let k = 0; k < 8; k++) rosette(context, 184 + k * 8, 12 + k * 1.3, 18, k * .7, .19);
    context.lineWidth = 2;
    context.strokeStyle = foil ? '#9d9d9d' : '#bca276';
    rosette(context, 196, 18, 16, 0, .22);
    context.fillStyle = foil ? '#b9b9b9' : '#cca970';
    diamond(context, 0, 0, 14);
    context.fill();
    context.restore();
  }

  context.save();
  context.translate(centerX, centerY);
  for (let k = 0; k < 17; k++) {
    context.strokeStyle = foil ? '#414141' : k % 2 ? '#766348' : '#77739b';
    context.lineWidth = 1.7;
    rosette(context, 353 + k * 2.3, 28 + k * 1.5, 18, k * .31, 1.13);
  }
  context.strokeStyle = foil ? '#999' : '#b19665';
  context.lineWidth = 3;
  rosette(context, 319, 17, 12, Math.PI / 2, 1.04);
  context.strokeStyle = foil ? '#dddddd' : '#efcc88';
  context.lineWidth = 7;
  context.beginPath();
  context.arc(0, 0, 275, 0, 2 * Math.PI);
  context.stroke();
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, 258, 0, 2 * Math.PI);
  context.arc(0, 0, 208, 0, 2 * Math.PI);
  context.stroke();

  const pockets = 26;
  for (let i = 0; i < pockets; i++) {
    const angle = i * Math.PI * 2 / pockets - Math.PI / 2;
    const next = angle + Math.PI * 2 / pockets;
    if (!foil) {
      context.fillStyle = i % 2 ? '#222a51' : '#2548a3';
      context.beginPath();
      context.arc(0, 0, 256, angle, next);
      context.arc(0, 0, 210, next, angle, true);
      context.closePath();
      context.fill();
    }
    context.strokeStyle = foil ? '#adadad' : '#cfaf78';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(Math.cos(angle) * 210, Math.sin(angle) * 210);
    context.lineTo(Math.cos(angle) * 256, Math.sin(angle) * 256);
    context.stroke();
    context.fillStyle = foil ? '#c0c0c0' : '#d4b77f';
    const middle = (angle + next) / 2;
    const inset = 233;
    diamond(context, inset * Math.cos(middle), inset * Math.sin(middle), i % 2 ? 4.5 : 7);
    context.fill();
  }

  context.strokeStyle = foil ? '#7e7e7e' : '#b39360';
  context.lineWidth = 3.2;
  rosette(context, 152, 12, 8, Math.PI / 2);
  context.lineWidth = 1.7;
  rosette(context, 166, 10, 8, Math.PI / 2);
  context.fillStyle = foil ? '#f4f4f4' : '#f1cea0';
  star(context, 0, 0, 106);
  star(context, -96, -83, 23);
  star(context, 96, 83, 23);
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const x = 181 * Math.cos(angle);
    const y = 181 * Math.sin(angle);
    diamond(context, x, y, 9);
    context.fill();
  }
  context.restore();

  context.textAlign = 'center';
  context.fillStyle = foil ? '#c3c3c3' : '#e5c89b';
  context.font = '500 29px Georgia, serif';
  context.fillText('P I T C H  R O U L E T T E', centerX, 140);
  context.font = '500 19px Georgia, serif';
  context.fillText('A N G E L  I N V E S T O R  A C A D E M Y', centerX, pixelHeight - 119);
}

function makeBack() {
  const back = makeCanvas();
  const ctx = back.context;
  frame(ctx, 0, 44);
  ctx.clip();
  ctx.fillStyle = '#d9caac';
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);
  frame(ctx, 13, 36);
  ctx.clip();
  const light = ctx.createRadialGradient(450, 545, 10, 540, 715, 755);
  light.addColorStop(0, '#293e81');
  light.addColorStop(.52, '#172c68');
  light.addColorStop(1, '#0a112b');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  // A fine, deterministic crosshatch gives the paper grain at macro distance.
  ctx.globalAlpha = .14;
  for (let i = -pixelHeight; i < pixelWidth; i += 5) {
    ctx.strokeStyle = i % 4 ? '#6d75a1' : '#9ca9bb';
    ctx.lineWidth = i % 7 ? .8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + pixelHeight, pixelHeight);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  layout(ctx, false);

  const goldMask = makeCanvas();
  goldMask.context.fillStyle = '#000';
  goldMask.context.fillRect(0, 0, pixelWidth, pixelHeight);
  layout(goldMask.context, true);

  const backMap = new CanvasTexture(back.canvas);
  backMap.colorSpace = SRGBColorSpace;
  backMap.anisotropy = 4;
  const maskMap = new CanvasTexture(goldMask.canvas);
  maskMap.anisotropy = 4;
  return { backMap, maskMap };
}

function CardStock() {
  return <mesh rotation={horizontal}>
    <extrudeGeometry args={[outline, stock]} />
    <meshStandardMaterial attach="material-0" color="#e5d7ba" roughness={.74} />
    <meshStandardMaterial attach="material-1" color="#b6a78a" roughness={.85} />
  </mesh>;
}

function Undercard({ x, y, z, angle }: { x: number; y: number; z: number; angle: number }) {
  return <group position={[x, y, z]} rotation={[0, angle, 0]}>
    <CardStock />
    <mesh rotation={horizontal} position={[0, .0048, 0]}>
      <planeGeometry args={[width - .023, depth - .023]} />
      <meshStandardMaterial color="#142554" roughness={.78} />
    </mesh>
  </group>;
}

export function HeroCard() {
  const { backMap, maskMap } = useMemo(makeBack, []);
  useEffect(() => () => {
    backMap.dispose();
    maskMap.dispose();
  }, [backMap, maskMap]);

  return <group>
    <Undercard x={.024} y={.001} z={.012} angle={-.095} />
    <Undercard x={-.011} y={.0065} z={-.015} angle={.057} />
    <group position={[0, .012, 0]}>
      <CardStock />
      <mesh rotation={horizontal} position={[0, .0049, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshPhysicalMaterial map={backMap} roughness={.61} metalness={.11}
          clearcoat={.22} clearcoatRoughness={.55} alphaTest={.1} bumpMap={maskMap} bumpScale={.00038} />
      </mesh>
      <mesh rotation={horizontal} position={[0, .005, 0]} renderOrder={1}>
        <planeGeometry args={[width, depth]} />
        <meshPhysicalMaterial color="#e2ba77" emissive="#744910" emissiveIntensity={.16}
          metalness={.78} roughness={.28} clearcoat={.32} clearcoatRoughness={.2}
          alphaMap={maskMap} transparent alphaTest={.05} depthWrite={false} />
      </mesh>
    </group>
  </group>;
}
