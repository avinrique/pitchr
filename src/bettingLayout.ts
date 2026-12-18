import { europeanPockets } from './wheelSpin';

export const boardColumns = 13;
export const boardRows = 3;

export function numberAtCell(col: number, row: number) {
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || col >= boardColumns || row < 0 || row >= boardRows) return null;
  return col === 0 ? 0 : col * 3 - row;
}

export function cellForNumber(n: number) {
  return n === 0 ? { col: 0, row: 1 } : { col: Math.ceil(n / 3), row: (3 - n % 3) % 3 };
}

export function pocketColor(n: number) {
  if (n === 0) return 'zero';
  return europeanPockets.indexOf(n) % 2 ? 'blue' : 'black';
}

export function paintBettingLayout() {
  const canvas = document.createElement('canvas');
  const cell = 112;
  canvas.width = boardColumns * cell;
  canvas.height = boardRows * cell;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;
  for (let n = 0; n <= 36; n++) {
    const { col, row } = cellForNumber(n);
    const top = n === 0 ? 0 : row * cell;
    const height = n === 0 ? 3 * cell : cell;
    const left = col * cell;
    const tone = pocketColor(n);
    ctx.fillStyle = tone === 'zero' ? '#195d49' : tone === 'blue' ? '#23448d' : '#182439';
    ctx.fillRect(left, top, cell, height);
    ctx.strokeStyle = '#d9c399';
    ctx.strokeRect(left + 1, top + 1, cell - 2, height - 2);
    ctx.font = '600 62px Georgia, serif';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(String(n), left + cell / 2, top + height / 2 + 4);
  }
  return canvas;
}
