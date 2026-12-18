import { useEffect, useState } from 'react';
import type { AnimationConfigWithPath } from 'lottie-web';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, Texture, VideoTexture } from 'three';

import { ShufflePerformance } from './ShufflePerformance';
import { TableDealer, type TableDealerProps } from './TableDealer';

async function loadDealerMedia(signal: AbortSignal) {
  const base = `${import.meta.env.BASE_URL}assets/dealer-shuffle`;
  const candidates = ['webm', 'mp4', 'json'] as const;
  const responses = await Promise.all(candidates.map(async extension => {
    const url = `${base}.${extension}`;
    const response = await fetch(url, { method: 'HEAD', signal }).catch(() => null);
    const contentType = response?.headers.get('content-type');
    const available = response?.ok && (extension === 'json' ? contentType?.includes('json') : contentType?.includes('video/'));
    return available ? { url, extension } : null;
  }));
  return responses.find(Boolean);
}

export function Dealer({ table }: { table?: TableDealerProps }) {
  return table ? <TableDealer {...table} /> : <ShuffleDealer />;
}

function ShuffleDealer() {
  const [media, setMedia] = useState<{ texture: Texture; aspect: number; animated?: boolean }>();
  useFrame(() => { if (media?.animated) media.texture.needsUpdate = true; });
  useEffect(() => {
    const abort = new AbortController();
    let cleanup: (() => void) | undefined;
    async function prepare() {
      const asset = await loadDealerMedia(abort.signal);
      if (!asset || abort.signal.aborted) return;
      if (asset.extension === 'json') {
        const { default: lottie } = await import('lottie-web/build/player/lottie_light_canvas');
        if (abort.signal.aborted) return;
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const context = canvas.getContext('2d');
        if (!context) return;
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        // Lottie also accepts an existing canvas context without a DOM container.
        const animation = lottie.loadAnimation<'canvas'>({
          renderer: 'canvas', path: asset.url, loop: true, autoplay: true,
          rendererSettings: { context, clearCanvas: true },
        } as AnimationConfigWithPath<'canvas'>);
        animation.addEventListener('DOMLoaded', () => {
          if (!abort.signal.aborted) setMedia({ texture, aspect: 1, animated: true });
        });
        cleanup = () => { animation.destroy(); texture.dispose(); };
      } else {
        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.src = asset.url;
        const texture = new VideoTexture(video);
        texture.colorSpace = SRGBColorSpace;
        cleanup = () => { video.pause(); video.removeAttribute('src'); video.load(); texture.dispose(); };
        await video.play();
        if (!abort.signal.aborted && video.videoHeight) setMedia({ texture, aspect: video.videoWidth / video.videoHeight });
      }
    }
    void prepare().catch(() => { /* The model remains visible if the asset can't play. */ });
    return () => { abort.abort(); cleanup?.(); };
  }, []);

  return media ? <mesh position={[0, 1.91, -1.35]}>
    <planeGeometry args={[1.25 * media.aspect, 1.25]} />
    <meshBasicMaterial map={media.texture} transparent />
  </mesh> : <ShufflePerformance />;
}
