/**
 * A player's investor avatar. Every field is a small whole number, an index into the option lists below,
 * so a look stays tiny enough to travel with multiplayer messages and leaderboard rows.
 *
 * Indices only ever grow: an option keeps its number for good, so looks saved by older versions still
 * mean the same thing. Fields added later fall back to their default when a saved look lacks them.
 */
export interface AvatarLook {
  skin: number; hair: number; hairColor: number; outfit: number; outfitColor: number; accessory: number; expression: number;
  faceShape: number; eyeColor: number; brows: number; facialHair: number; lipstick: number; blush: number; backdrop: number;
}

export const skins = ['#f6d5bb', '#efc4a0', '#e0ac7e', '#c68b59', '#a8693f', '#8a5230', '#6b3c22', '#4a2a17'];
export const hairStyles = ['Short', 'Side part', 'Curly', 'Long', 'Bun', 'Turban', 'Buzz', 'Bob', 'Wavy', 'Ponytail', 'Bald'];
export const hairColors = ['#1d1714', '#3b2416', '#6b4423', '#8f8f8f', '#7a3418', '#b08850', '#d9d4cc'];
export const outfits = ['Kurta', 'Blazer', 'Hoodie', 'Saree drape', 'T-shirt', 'Shirt and tie', 'Turtleneck', 'Bandhgala'];
export const outfitColors = ['#1f4e8c', '#8c1f3f', '#1f7a5a', '#d08a1e', '#40306e', '#2b2b2b', '#f2efe8', '#1d2236', '#c96f4a', '#7d8b6a'];
export const accessories = ['None', 'Glasses', 'Sunglasses', 'Bindi', 'Earrings', 'Cap'];
export const expressions = ['Smile', 'Confident', 'Thinking', 'Big grin'];
export const faceShapes = ['Oval', 'Round', 'Defined jaw', 'Heart'];
export const eyeColors = ['#3b2418', '#5e3c22', '#7c5a2c', '#4f6b3a', '#4f6a86', '#6b6f73'];
export const browStyles = ['Natural', 'Thick', 'Arched', 'Straight'];
export const facialHairStyles = ['None', 'Stubble', 'Beard', 'Moustache', 'Goatee'];
/** The first entry is no lipstick: the lips keep their natural colour. */
export const lipsticks = ['', '#c98a78', '#c4566e', '#b3202c', '#7a2140', '#a0522d'];
export const blushes = ['None', 'Soft', 'Warm'];
/** Each backdrop is a pair: the light centre and the darker edge. The first is the game's cream. */
export const backdrops: [string, string][] = [['#fdf3dc', '#f1ddb0'], ['#36407a', '#141a33'], ['#5b78f5', '#2a2f9a'], ['#f6d98d', '#c98f2e'], ['#45b3ad', '#1d5c63'], ['#f08bb0', '#8e3c8f']];

export const defaultLook: AvatarLook = {
  skin: 2, hair: 0, hairColor: 0, outfit: 1, outfitColor: 0, accessory: 0, expression: 0,
  faceShape: 0, eyeColor: 0, brows: 0, facialHair: 0, lipstick: 0, blush: 0, backdrop: 0,
};

/** How many options each field has. The multiplayer server keeps the same limits (server/game.mjs). */
export const lookLimits: Record<keyof AvatarLook, number> = {
  skin: skins.length, hair: hairStyles.length, hairColor: hairColors.length, outfit: outfits.length,
  outfitColor: outfitColors.length, accessory: accessories.length, expression: expressions.length,
  faceShape: faceShapes.length, eyeColor: eyeColors.length, brows: browStyles.length, facialHair: facialHairStyles.length,
  lipstick: lipsticks.length, blush: blushes.length, backdrop: backdrops.length,
};

/** Accepts anything (saved data, other players) and returns a valid look. */
export function cleanLook(value: unknown): AvatarLook {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out = { ...defaultLook };
  for (const key of Object.keys(lookLimits) as (keyof AvatarLook)[]) {
    if (v[key] === undefined || v[key] === null) continue;
    const n = Number(v[key]);
    if (Number.isInteger(n) && n >= 0 && n < lookLimits[key]) out[key] = n;
  }
  return out;
}

/** A random but plausible look: natural hair and eye colours, and makeup and facial hair only some of the time. */
export function randomLook(random = Math.random): AvatarLook {
  const pick = (n: number) => Math.floor(random() * n);
  const chance = (p: number) => random() < p;
  return {
    skin: pick(skins.length), hair: pick(hairStyles.length), hairColor: pick(3), outfit: pick(outfits.length),
    outfitColor: pick(outfitColors.length), accessory: chance(0.5) ? 0 : pick(accessories.length), expression: pick(expressions.length),
    faceShape: pick(faceShapes.length), eyeColor: pick(3), brows: pick(browStyles.length),
    facialHair: chance(0.6) ? 0 : 1 + pick(facialHairStyles.length - 1), lipstick: chance(0.6) ? 0 : 1 + pick(lipsticks.length - 1),
    blush: chance(0.5) ? 0 : 1 + pick(blushes.length - 1), backdrop: pick(backdrops.length),
  };
}

const lookKey = 'founding-sharks-avatar';
export function loadLook(): AvatarLook | null {
  try { const raw = localStorage.getItem(lookKey); return raw ? cleanLook(JSON.parse(raw)) : null; } catch { return null; }
}
export function saveLook(look: AvatarLook) { try { localStorage.setItem(lookKey, JSON.stringify(look)); } catch { /* optional */ } }
