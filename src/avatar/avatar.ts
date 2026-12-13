/** A player's investor avatar. Kept small so it can travel with multiplayer messages. */
export interface AvatarLook {
  skin: number; hair: number; hairColor: number; outfit: number; outfitColor: number; accessory: number; expression: number;
}

export const skins = ['#f1c9a5', '#e0ac7e', '#c68b59', '#a8693f', '#8a5230', '#5e3a22'];
export const hairStyles = ['Short', 'Side part', 'Curly', 'Long', 'Bun', 'Turban', 'Buzz'];
export const hairColors = ['#1b1512', '#3b2416', '#6b4423', '#8a8a8a'];
export const outfits = ['Kurta', 'Blazer', 'Hoodie', 'Saree drape', 'T-shirt'];
export const outfitColors = ['#1f4e8c', '#8c1f3f', '#1f7a5a', '#d08a1e', '#40306e', '#2b2b2b'];
export const accessories = ['None', 'Glasses', 'Sunglasses', 'Bindi', 'Earrings', 'Cap'];
export const expressions = ['Smile', 'Confident', 'Thinking', 'Big grin'];

export const defaultLook: AvatarLook = { skin: 2, hair: 0, hairColor: 0, outfit: 1, outfitColor: 0, accessory: 0, expression: 0 };

const limits: Record<keyof AvatarLook, number> = {
  skin: skins.length, hair: hairStyles.length, hairColor: hairColors.length, outfit: outfits.length,
  outfitColor: outfitColors.length, accessory: accessories.length, expression: expressions.length,
};

/** Accepts anything (saved data, other players) and returns a valid look. */
export function cleanLook(value: unknown): AvatarLook {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out = { ...defaultLook };
  for (const key of Object.keys(limits) as (keyof AvatarLook)[]) {
    const n = Number(v[key]);
    if (Number.isInteger(n) && n >= 0 && n < limits[key]) out[key] = n;
  }
  return out;
}

export function randomLook(random = Math.random): AvatarLook {
  const pick = (n: number) => Math.floor(random() * n);
  return { skin: pick(skins.length), hair: pick(hairStyles.length), hairColor: pick(3), outfit: pick(outfits.length),
    outfitColor: pick(outfitColors.length), accessory: pick(accessories.length), expression: pick(expressions.length) };
}

const lookKey = 'founding-sharks-avatar';
export function loadLook(): AvatarLook | null {
  try { const raw = localStorage.getItem(lookKey); return raw ? cleanLook(JSON.parse(raw)) : null; } catch { return null; }
}
export function saveLook(look: AvatarLook) { try { localStorage.setItem(lookKey, JSON.stringify(look)); } catch { /* optional */ } }
