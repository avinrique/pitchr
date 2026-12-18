// World-space displacement of the lower corner while the dealer draws one card.
// Card flight and the dealing wrist share this trajectory and release clock.
export const firstReleaseMs = 1080;
export const releaseIntervalMs = 370;
export const fingertipTravel = { x: .106, y: .043, z: .115 };
export function eased(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
export function cardPull(elapsedMs: number, index: number) {
  const untilRelease = elapsedMs - firstReleaseMs - releaseIntervalMs * index;
  const slide = eased((untilRelease + 130) / 130);
  return { x: fingertipTravel.x * slide, y: fingertipTravel.y * slide, z: fingertipTravel.z * slide };
}
