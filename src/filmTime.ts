import type { Scene } from 'three';

// The first GPU frame compiles the materials. Start the movie on the next
// frame so that camera travel, table placement and the DOM iris share a clock.
export function filmTime(scene: Scene) {
  const start = scene.userData.filmStart as number | undefined;
  return start === undefined ? 0 : Math.max(0, (performance.now() - start) / 1000);
}
