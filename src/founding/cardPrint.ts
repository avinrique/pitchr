import type { StartupGame } from './types.ts';

const W = 420;
const H = 600;
const ink = '#152441';
const gold = '#c7ac76';

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
}

function fit(c: CanvasRenderingContext2D, text: string, max: number, size: number, weight: string, family: string) {
  let s = size;
  do { c.font = `${weight} ${s}px ${family}`; s -= 2; } while (c.measureText(text).width > max && s > 16);
}

/** Prints a startup card face in the same ivory card stock as the classic Pitch Roulette deck. */
export function startupFace(s: StartupGame, status: '' | 'Invested' | 'Passed'): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d')!;
  const stock = c.createLinearGradient(0, 0, W, H);
  stock.addColorStop(0, '#fffaf0'); stock.addColorStop(0.62, '#f7efdb'); stock.addColorStop(1, '#e5d2ad');
  c.fillStyle = stock; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#947e54'; c.lineWidth = 2; round(c, 6, 6, W - 12, H - 12, 15); c.stroke();

  // Brand plate with the startup's emoji
  const plate = c.createLinearGradient(0, 24, 0, 270);
  plate.addColorStop(0, s.color); plate.addColorStop(1, '#1d2b52');
  c.fillStyle = plate; round(c, 20, 22, W - 40, 250, 12); c.fill();
  c.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(s.emoji, W / 2, 152);
  c.fillStyle = gold; c.fillRect(15, 283, W - 30, 3);

  c.textAlign = 'left'; c.fillStyle = '#514f47';
  c.font = 'bold 22px Arial,sans-serif';
  c.fillText(s.sector.toUpperCase(), 30, 316, W - 60);
  c.fillStyle = ink;
  fit(c, s.pitchName, W - 60, 50, 'bold', 'Georgia,serif');
  c.fillText(s.pitchName, 30, 372);
  c.fillStyle = '#6b5a3c';
  c.font = '23px Arial,sans-serif';
  c.fillText(`${s.city} · ${s.era === 'past' ? s.pitchYear : 'Shark Tank India S1'}`, 30, 418, W - 60);

  if (status) {
    c.fillStyle = status === 'Invested' ? '#203f91' : '#e6ddc9';
    c.fillRect(15, 484, W - 30, 99);
    c.fillStyle = status === 'Invested' ? '#fff2d5' : '#544e42';
    c.font = 'bold 49px Arial,sans-serif';
    c.fillText(status === 'Invested' ? '✓ Invested' : '– Passed', 40, 536, W - 80);
  } else {
    c.fillStyle = '#b7a374'; c.fillRect(29, 470, W - 58, 2);
    c.fillStyle = '#213e6d';
    c.font = 'italic 34px Georgia,serif';
    c.fillText(s.roundLabel.replace(' · ', ', '), 29, 520, W - 58);
    c.font = 'bold 24px Arial,sans-serif'; c.fillStyle = '#9d3439';
    c.fillText('Tap to hear the pitch', 29, 563, W - 58);
  }
  return c;
}
