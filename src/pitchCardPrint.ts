import type { Pitch } from './data';

const W = 420;
const H = 600;
const tau = Math.PI * 2;
const ink = '#152441';
const gold = '#c7ac76';

export type PrintStatus = 'Invested' | 'Passed' | '';

const editions = new Map<string, Promise<HTMLImageElement>>();
export function engraving(url: string) {
  let edition = editions.get(url);
  if (!edition) {
    edition = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Card illustration unavailable'));
      image.src = url;
    });
    editions.set(url, edition);
    edition.catch(() => editions.delete(url));
  }
  return edition;
}

function cardCanvas() {
  const paper = document.createElement('canvas');
  paper.width = W;
  paper.height = H;
  return paper.getContext('2d')!;
}

function border(c: CanvasRenderingContext2D, inset: number, radius: number) {
  c.beginPath();
  c.roundRect(inset, inset, W - inset * 2, H - inset * 2, radius);
  c.stroke();
}

function diamond(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.beginPath();
  c.moveTo(x, y - size);
  c.lineTo(x + size * .63, y);
  c.lineTo(x, y + size);
  c.lineTo(x - size * .63, y);
  c.closePath();
  c.fill();
}

export function cardIndex(id: number) {
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits = ['♠','♥','♣','♦'];
  return ranks[id % ranks.length] + suits[id % suits.length];
}

export function backCanvas(index: number) {
  const c = cardCanvas();
  const dye = c.createLinearGradient(0, 0, W, H);
  dye.addColorStop(0, '#a94640');
  dye.addColorStop(.49, '#842b30');
  dye.addColorStop(1, '#551c24');
  c.fillStyle = dye;
  c.fillRect(0, 0, W, H);
  const foil = c.createLinearGradient(0, 0, W, H);
  foil.addColorStop(0, '#f8e2aa');
  foil.addColorStop(.35, '#bda26d');
  foil.addColorStop(.58, '#f6daa2');
  foil.addColorStop(1, '#ac915b');
  c.strokeStyle = foil;
  c.lineWidth = 6;
  border(c, 5, 17);
  c.lineWidth = 2;
  border(c, 15, 12);
  border(c, 24, 7);

  c.save();
  c.beginPath();
  c.roundRect(28, 28, W - 56, H - 56, 5);
  c.clip();
  c.strokeStyle = '#f1bd843c';
  c.lineWidth = 1.7;
  for (let x = -H; x < W + H; x += 24) {
    c.beginPath();
    c.moveTo(x, 0); c.lineTo(x + H, H);
    c.moveTo(x, 0); c.lineTo(x - H, H);
    c.stroke();
  }
  c.restore();

  c.save();
  c.translate(W / 2, H / 2);
  // Interwoven ellipses are engraved on the same plate as the casino seal.
  for (let i = 0; i < 24; i++) {
    c.save();
    c.rotate(i * tau / 24);
    c.strokeStyle = i % 2 ? '#f8d5a685' : '#f0b38475';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(0, -60, 35, 111, 0, 0, tau);
    c.stroke();
    c.restore();
  }
  for (let layer = 0; layer < 6; layer++) {
    c.beginPath();
    for (let j = 0; j <= 480; j++) {
      const a = tau * j / 480;
      const r = 104 + layer * 3 + 14 * Math.cos(12 * a + layer * .46);
      const x = r * Math.cos(a), y = 1.2 * r * Math.sin(a);
      if (j) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.strokeStyle = foil;
    c.lineWidth = layer % 3 ? 1.4 : 2.6;
    c.stroke();
  }
  c.fillStyle = '#6c2029';
  c.beginPath(); c.arc(0, 0, 78, 0, tau); c.fill();
  c.lineWidth = 3; c.stroke();
  c.beginPath(); c.arc(0, 0, 70, 0, tau); c.lineWidth = 1.4; c.stroke();
  c.fillStyle = foil;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '102px Georgia,serif';
  c.fillText('♠', 0, 4);
  diamond(c, 0, -54, 5);
  diamond(c, 0, 53, 5);
  c.restore();

  for (const mirrored of [false, true]) {
    c.save();
    if (mirrored) { c.translate(W, H); c.rotate(Math.PI); }
    c.fillStyle = '#f5dda4';
    c.textAlign = 'center';
    c.font = 'bold 46px Georgia,serif';
    c.fillText(String(index + 1), 53, 77);
    diamond(c, 53, 96, 9);
    c.strokeStyle = foil;
    c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(83, 46); c.lineTo(181, 46); c.lineTo(196, 60); c.stroke();
    c.beginPath(); c.moveTo(203, 54); c.lineTo(210, 61); c.lineTo(217, 54); c.stroke();
    c.restore();
  }
  return c;
}

function drawIllustration(c: CanvasRenderingContext2D, plate?: HTMLImageElement) {
  const x = 15, y = 16, w = W - 2 * x, h = 267;
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, [12, 12, 0, 0]);
  c.clip();
  c.fillStyle = ink;
  c.fillRect(x, y, w, h);
  if (plate) {
    // Center-crop each landscape engraving to the card window.
    const scale = Math.max(w / plate.naturalWidth, h / plate.naturalHeight);
    const sourceWidth = w / scale, sourceHeight = h / scale;
    c.drawImage(plate, (plate.naturalWidth - sourceWidth) / 2,
      (plate.naturalHeight - sourceHeight) / 2, sourceWidth, sourceHeight, x, y, w, h);
  } else {
    c.fillStyle = gold;
    diamond(c, W / 2, y + h / 2, 44);
  }
  c.restore();
}

// Set the largest readable title across one or two lines. Very long words
// are fitted to their line after choosing a break; company names stay intact.
function companyName(c: CanvasRenderingContext2D, name: string) {
  const available = W - 58;
  c.fillStyle = ink;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = 'bold 68px Georgia,serif';
  if (c.measureText(name).width <= available) {
    c.fillText(name, 29, 397);
    return;
  }
  const words = name.split(' ');
  if (words.length === 1) {
    c.fillText(name, 29, 397, available);
    return;
  }
  let split = 1, best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const width = Math.max(c.measureText(words.slice(0, i).join(' ')).width,
      c.measureText(words.slice(i).join(' ')).width);
    if (width < best) { split = i; best = width; }
  }
  const size = Math.min(68, Math.floor(68 * available / best));
  c.font = 'bold ' + size + 'px Georgia,serif';
  c.fillText(words.slice(0, split).join(' '), 29, 400 - size * .45, available);
  c.fillText(words.slice(split).join(' '), 29, 400 + size * .47, available);
}

function decisionIcon(c: CanvasRenderingContext2D, status: PrintStatus, x: number, y: number) {
  c.beginPath();
  c.arc(x, y, 16, 0, tau);
  c.stroke();
  c.beginPath();
  if (status === 'Invested') {
    c.moveTo(x - 8, y); c.lineTo(x - 2, y + 6); c.lineTo(x + 8, y - 7);
  } else {
    c.moveTo(x - 7, y); c.lineTo(x + 7, y);
  }
  c.stroke();
}

export function faceCanvas(pitch: Pitch, _index: number, status: PrintStatus, plate?: HTMLImageElement) {
  const c = cardCanvas();
  const stock = c.createLinearGradient(0, 0, W, H);
  stock.addColorStop(0, '#fffaf0');
  stock.addColorStop(.62, '#f7efdb');
  stock.addColorStop(1, '#e5d2ad');
  c.fillStyle = stock; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#947e54'; c.lineWidth = 2; border(c, 6, 15);
  drawIllustration(c, plate);
  c.fillStyle = gold; c.fillRect(15, 283, W - 30, 3);

  c.fillStyle = '#514f47';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = 'bold 24px Arial,sans-serif';
  c.fillText(pitch.sector.toUpperCase(), 30, 318, W - 113);
  c.textAlign = 'right'; c.fillStyle = '#776345';
  c.font = 'bold 33px Georgia,serif'; c.fillStyle = pitch.id % 2 ? '#9d3439' : ink;
  c.fillText(cardIndex(pitch.id), W - 31, 318);
  companyName(c, pitch.name);

  if (status) {
    c.fillStyle = status === 'Invested' ? '#203f91' : '#e6ddc9';
    c.fillRect(15, 484, W - 30, 99);
    c.strokeStyle = status === 'Invested' ? '#fff2d5' : '#544e42';
    c.fillStyle = c.strokeStyle;
    c.lineWidth = 3.8;
    decisionIcon(c, status, 54, 533);
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = 'bold 49px Arial,sans-serif';
    c.fillText(status, 88, 536, W - 120);
  } else {
    c.fillStyle = '#b7a374'; c.fillRect(29, 480, W - 58, 2);
    c.fillStyle = '#213e6d'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = 'italic 43px Georgia,serif';
    c.fillText(pitch.stage, 29, 533, W - 58);
  }
  return c;
}
