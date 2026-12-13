import * as THREE from 'three';
import type { Slide } from '../types.ts';

const W = 1024;
const H = 576;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a pitch slide onto a canvas texture for the big screen behind the founder. */
export function drawSlide(canvas: HTMLCanvasElement, slide: Slide, brand: string, company: string) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0d1630');
  bg.addColorStop(1, '#14284f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, W, 14);
  ctx.globalAlpha = 0.12;
  ctx.beginPath(); ctx.arc(W - 120, H - 60, 260, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#9fb3e0';
  ctx.fillText(company.toUpperCase(), 56, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('DRAMATISATION', W - 56, 66);
  ctx.textAlign = 'left';

  ctx.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.fillText(slide.icon, 50, 260);

  ctx.font = '800 64px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f7f4e8';
  ctx.fillText(slide.headline, 250, 175);

  let y = 240;
  if (slide.stat) {
    ctx.font = '800 58px Inter, system-ui, sans-serif';
    ctx.fillStyle = brand;
    for (const l of wrap(ctx, slide.stat, W - 310)) { ctx.fillText(l, 250, y + 10); y += 64; }
    y += 10;
  }
  ctx.font = '500 34px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#dfe6f7';
  for (const b of slide.bullets) {
    const lines = wrap(ctx, b, W - 340);
    ctx.fillStyle = brand;
    ctx.beginPath(); ctx.arc(262, y - 11, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dfe6f7';
    for (const l of lines) { ctx.fillText(l, 285, y); y += 44; }
    y += 8;
  }
  if (slide.caveat) {
    ctx.font = 'italic 500 24px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    let cy = H - 40 - (wrap(ctx, slide.caveat, W - 112).length - 1) * 30;
    for (const l of wrap(ctx, '⚠ ' + slide.caveat, W - 112)) { ctx.fillText(l, 56, cy); cy += 30; }
  }
}

export function makeSlideTexture() {
  const canvas = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

/** The show's logo for the back wall: an original shark-fin mark and wordmark. */
export function drawLogo(canvas: HTMLCanvasElement) {
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);
  ctx.shadowColor = '#3fd0ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#3fd0ff';
  ctx.beginPath();
  ctx.moveTo(70, 190); ctx.quadraticCurveTo(120, 60, 200, 40); ctx.quadraticCurveTo(175, 120, 205, 190); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffb703';
  ctx.font = '900 104px Inter, system-ui, sans-serif';
  ctx.fillText('FOUNDING', 240, 128);
  ctx.fillStyle = '#e8f7ff';
  ctx.shadowColor = '#3fd0ff';
  ctx.fillText('SHARKS', 240, 228);
}
