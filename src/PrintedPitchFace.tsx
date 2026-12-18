import { useLayoutEffect, useRef } from 'react';
import type { Pitch } from './data';
import { pitchArtUrl } from './PitchArt';
import { engraving, faceCanvas, type PrintStatus } from './pitchCardPrint';

export function PrintedPitchFace({ pitch, index, status = '' }: {
  pitch: Pitch; index: number; status?: PrintStatus;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current;
    const target = element?.getContext('2d');
    if (!element || !target) return;
    let mounted = true;
    let print = faceCanvas(pitch,index,status).canvas;
    // Resample the engraving to the display pixels before CSS projects the card onto the felt.
    function paint() {
      if (!element || !target) return;
      const density = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(element.clientWidth * density));
      const height = Math.max(1, Math.round(element.clientHeight * density));
      if (element.width !== width || element.height !== height) {
        element.width = width;
        element.height = height;
      }
      target.imageSmoothingEnabled = true;
      target.imageSmoothingQuality = 'high';
      target.drawImage(print,0,0,width,height);
    }
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(element);
    engraving(pitchArtUrl(pitch)).then(image => {
      if (!mounted) return;
      print = faceCanvas(pitch,index,status,image).canvas;
      paint();
    }).catch(() => { /* The print already contains the sector seal. */ });
    return () => { mounted = false; observer.disconnect(); };
  }, [pitch, index, status]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
