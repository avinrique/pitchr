import { useId } from 'react';
import { type AvatarLook, backdrops, cleanLook, eyeColors, hairColors, lipsticks, outfitColors, skins } from './avatar';

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Back to #rrggbb, so a result can be shaded or mixed again. */
const css = (c: number[]) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** Darken (f < 1) or brighten (f > 1) a colour. */
const shade = (hex: string, f: number) => css(rgb(hex).map(v => v * f));
/** Blend a colour toward another by t (0 to 1). */
const mix = (hex: string, to: string, t: number) => { const a = rgb(hex), b = rgb(to); return css(a.map((v, i) => v + (b[i]! - v) * t)); };
const light = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; };

/** The face outline for each face shape, centred on x = 60 with the chin near y = 78. */
const faces = [
  'M38 46 C38 28 48 22 60 22 C72 22 82 28 82 46 C82 62 74 76 60 78 C46 76 38 62 38 46 Z',
  'M37 47 C37 28 48 22 60 22 C72 22 83 28 83 47 C83 65 74 77 60 77.5 C46 77 37 65 37 47 Z',
  'M38 45 C38 28 48 22 60 22 C72 22 82 28 82 45 C82 59 80 69 71 75 C66 78.5 54 78.5 49 75 C40 69 38 59 38 45 Z',
  'M37.5 44 C37.5 27 48 22 60 22 C72 22 82.5 27 82.5 44 C82.5 58 72 74 60 78.5 C48 74 37.5 58 37.5 44 Z',
];
const browPaths = [
  'M44.5 43.2 Q50 40.6 56 42.6', 'M44.3 43.4 Q50 40.2 56.3 42.4', 'M44.6 43.8 Q48.6 38.8 56 42.2', 'M44.4 42.6 L56 42.4',
];
/** The head is drawn a little larger than life, scaled from the chin, as avatar makers do. */
const HEAD = 'translate(60 80) scale(1.08) translate(-60 -80)';
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${(120 - Number(x)).toFixed(1)} ${y}`);

/**
 * A semi-realistic investor bust in SVG, shaded like a 3D render: soft light from the upper left on the
 * skin, hair and clothes, eyes with irises and catchlights, and a sculpted nose and lips. It stays crisp
 * at any size, from a 30px leaderboard chip to the large preview in the editor.
 */
export function AvatarFace({ look: raw, size = 48, ring = true, title }: { look: unknown; size?: number; ring?: boolean; title?: string }) {
  const look: AvatarLook = cleanLook(raw);
  const id = 'av' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const u = (name: string) => `url(#${id}${name})`;
  const skin = skins[look.skin]!, skinDark = shade(skin, 0.8), skinDeep = shade(skin, 0.62);
  const hair = hairColors[look.hairColor]!, hairHi = mix(hair, '#ffffff', 0.28);
  const cloth = outfitColors[look.outfitColor]!, clothDark = shade(cloth, 0.68);
  const eye = eyeColors[look.eyeColor]!;
  const lip = lipsticks[look.lipstick] || mix(skin, '#a8423c', 0.42);
  const [bgIn, bgOut] = backdrops[look.backdrop]!;
  const face = faces[look.faceShape]!;
  const brow = browPaths[look.brows]!;
  const browW = look.brows === 1 ? 2.6 : 1.7;
  const browCol = look.hairColor === 6 ? '#8d8780' : shade(hair, look.hairColor >= 3 ? 0.8 : 1);
  const capped = look.accessory === 5;
  const look2 = look.expression === 2 ? 0.8 : 0;
  const lookUp = look.expression === 2 ? -0.5 : 0;
  const style = look.hair;

  const backHair = () => {
    if (capped && style !== 3 && style !== 8 && style !== 7) return null;
    switch (style) {
      case 2: return <g fill={u('hair')}>{[[36, 40, 11], [84, 40, 11], [34, 54, 9], [86, 54, 9], [46, 24, 11], [74, 24, 11], [60, 20, 12]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>;
      case 3: return <path d="M35 42 C30 62 31 92 36 108 C50 112 70 112 84 108 C89 92 90 62 85 42 Z" fill={u('hair')} />;
      case 4: return <circle cx="60" cy="15" r="9.5" fill={u('hair')} />;
      case 7: return <path d="M35 44 C32 58 33 70 36 77.5 C44 80.5 76 80.5 84 77.5 C87 70 88 58 85 44 Z" fill={u('hair')} />;
      case 8: return <path d="M35 42 C29 58 33 66 30 78 C28 90 34 98 32 108 C50 113 70 113 88 108 C86 98 92 90 90 78 C87 66 91 58 85 42 Z" fill={u('hair')} />;
      case 9: return <path d="M76 30 C93 36 96 62 87 84 C85 72 85 56 75 42 Z" fill={u('hair')} />;
      default: return null;
    }
  };

  const frontHair = () => {
    if (capped) {
      return (style === 3 || style === 8 || style === 7)
        ? <path d="M36.5 56 C35.5 46 37 40 40 37 L80 37 C83 40 84.5 46 83.5 56 C82 46 78 40 72 38 L48 38 C42 40 38 46 36.5 56 Z" fill={u('hair')} />
        : null;
    }
    const strands = <g fill="none" strokeLinecap="round">
      <g stroke={hairHi} strokeWidth="1.6" opacity="0.5" filter={u('soft')}><path d="M45 25 Q55 20 66 22" /><path d="M50 29 Q60 25 72 28" /><path d="M41 34 Q47 27 55 25" /><path d="M66 21.5 Q74 23 79 30" /></g>
      <g stroke={shade(hair, 0.6)} strokeWidth="0.7" opacity="0.5"><path d="M43 31 Q52 25 62 25" /><path d="M58 27 Q68 26 76 31" /></g></g>;
    switch (style) {
      case 0: return <g><path d="M37.5 46 C36 30 44 18.5 60 18.5 C76 18.5 84.5 30 82.5 46 C81 40 79 35 75 32 C68 30 62 31.5 55 30.5 C48 30 42 35 40 41 Z" fill={u('hair')} />
        <path d="M37.6 45 L38.6 54 L40.2 54 L40.4 43 Z M82.4 45 L81.4 54 L79.8 54 L79.6 43 Z" fill={u('hair')} />{strands}</g>;
      case 1: return <g><path d="M37 48 C35 28 45 18 62 18 C77 18.5 85 29 83 47 C81 38 77 32 70 30 C62 28.5 54 31 47 35 C43 37.5 40 42 39 48 Z" fill={u('hair')} />
        <path d="M47 21 Q51 26 55 31" stroke={shade(hair, 0.6)} strokeWidth="0.9" fill="none" />{strands}</g>;
      case 2: return <g fill={u('hair')}>{[[39, 40, 6.5], [42, 31, 7], [49, 25, 7.5], [58, 22.5, 7.5], [67, 23, 7.5], [75, 27, 7], [80, 34, 6.5], [82, 42, 5.5], [38, 47, 4.5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
        <g fill="none" stroke={hairHi} strokeWidth="0.9" opacity="0.4">{[[44, 27], [56, 20], [68, 21], [77, 26]].map(([x, y], i) => <path key={i} d={`M${x - 3} ${y + 1} q3 -3 6 0`} />)}</g></g>;
      case 3: case 8: return <g><path d="M36.5 56 C34 30 44 17 60 17 C76 17 86 30 83.5 56 C82 44 78 34 69 29 C65 27 62 28 60 31 C58 28 55 27 51 29 C42 34 38 44 37.5 56 Z" fill={u('hair')} />
        {style === 8 && <g fill="none" stroke={hairHi} strokeWidth="1" opacity="0.4"><path d="M34 70 q3 4 0 8 q-3 4 0 8" /><path d="M86 70 q-3 4 0 8 q3 4 0 8" /></g>}
        <g fill="none" stroke={hairHi} strokeWidth="1.6" strokeLinecap="round" opacity="0.5" filter={u('soft')}><path d="M48 24 Q54 20 59 24" /><path d="M62 24 Q67 20 73 25" /><path d="M44 30 Q40 40 38.5 52" /><path d="M76 30 Q80 40 81.5 52" /></g>
        <g fill="none" stroke={shade(hair, 0.6)} strokeWidth="0.7" opacity="0.5"><path d="M52 27 Q46 33 42 44" /><path d="M68 27 Q74 33 78 44" /></g></g>;
      case 4: case 9: return <g><path d="M37.5 46 C36.5 28 46 19.5 60 19.5 C74 19.5 83.5 28 82.5 46 C80 36 72 30.5 60 30.5 C48 30.5 40 36 37.5 46 Z" fill={u('hair')} />
        <g fill="none" stroke={hairHi} strokeWidth="1" opacity="0.4"><path d="M44 30 Q52 23 60 22" /><path d="M76 30 Q68 23 60 22" /></g></g>;
      case 5: return <g><path d="M35 44 C33 22 46 11 60 11 C74 11 87 22 85 44 C78 34 70 31 60 31 C50 31 42 34 35 44 Z" fill={u('cloth')} />
        <g fill="none" stroke={clothDark} strokeWidth="1.3" opacity="0.55"><path d="M39 35 Q60 18 81 35" /><path d="M37 40 Q55 24 83 39" /><path d="M44 24 Q60 30 78 22" /></g>
        <circle cx="60" cy="27" r="2.4" fill="#e8c15a" stroke="#a7802c" strokeWidth="0.6" /></g>;
      case 6: return <path d="M38 44 C37.5 28 47 21 60 21 C73 21 82.5 28 82 44 C78 35 70 31 60 31 C50 31 42 35 38 44 Z" fill={u('hair')} opacity="0.78" />;
      case 7: return <g><path d="M36 60 C33 32 44 17 61 17 C77 17 87 30 84 60 C83 48 80 38 74 33 C66 37 54 38 44 36 C40 42 37.5 50 37 60 Z" fill={u('hair')} />{strands}</g>;
      default: return <ellipse cx="54" cy="29" rx="9" ry="4" fill="#ffffff" opacity="0.12" />;
    }
  };

  const outfit = () => {
    const torso = 'M8 120 C10 100 22 92 40 88 C46 86 50 84 51 82 L69 82 C70 84 74 86 80 88 C98 92 110 100 112 120 Z';
    const folds = <g fill="none" stroke={clothDark} strokeWidth="2.4" opacity="0.4" filter={u('soft')}><path d="M30 120 Q32 104 38 96" /><path d="M90 120 Q88 104 82 96" /></g>;
    switch (look.outfit) {
      case 0: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M51 82 Q60 87 69 82 L69 85.5 Q60 90.5 51 85.5 Z" fill={clothDark} />
        <path d="M60 88 L60 114" stroke={clothDark} strokeWidth="1.2" />
        {[94, 101, 108].map(y => <circle key={y} cx="60" cy={y} r="1.2" fill="#e8c15a" />)}</g>;
      case 1: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M50 82 L60 102 L70 82 Z" fill="#f3f1ec" />
        <path d="M50.5 81.5 L55 91 L58.5 84.5 Z M69.5 81.5 L65 91 L61.5 84.5 Z" fill="#ffffff" stroke="#d9d4c8" strokeWidth="0.5" />
        <path d="M43 87.5 L50 82 L60 106 L54 114 L46 99 Z M77 87.5 L70 82 L60 106 L66 114 L74 99 Z" fill={shade(cloth, 0.86)} stroke={clothDark} strokeWidth="0.6" />
        <circle cx="60" cy="112" r="1.3" fill={clothDark} /></g>;
      case 2: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M38 89 C42 77 78 77 82 89 C74 84 46 84 38 89 Z" fill={clothDark} />
        <path d="M45 88 Q60 97 75 88" fill="none" stroke={clothDark} strokeWidth="2.5" />
        <path d="M55 92 L54 108 M65 92 L66 108" stroke="#eeeeee" strokeWidth="1.3" strokeLinecap="round" /></g>;
      case 3: return <g><path d={torso} fill={mix(cloth, '#ffffff', 0.18)} />
        <path d="M26 120 C42 104 60 92 84 86 L93 91 C70 99 56 108 48 120 Z" fill={u('cloth')} />
        <path d="M28.5 118 C44 103 62 93 86 87.5" fill="none" stroke="#e8c15a" strokeWidth="1.6" />
        <path d="M51 82 Q60 88 69 82" fill="none" stroke={clothDark} strokeWidth="1" /></g>;
      case 4: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M50.5 82.5 Q60 90 69.5 82.5" fill="none" stroke={clothDark} strokeWidth="2.2" /></g>;
      case 5: {
        const tie = light(cloth) > 0.6 ? '#1d2236' : '#d9a441';
        return <g><path d={torso} fill={u('cloth')} />{folds}
          <path d="M60 90 L60 120" stroke={clothDark} strokeWidth="0.8" opacity="0.6" />
          <path d="M50.5 81 L56.5 92 L60 86 Z M69.5 81 L63.5 92 L60 86 Z" fill={mix(cloth, '#ffffff', 0.25)} stroke={clothDark} strokeWidth="0.6" />
          <path d="M57.8 86 L62.2 86 L61.6 90.5 L58.4 90.5 Z" fill={shade(tie, 0.8)} />
          <path d="M58.4 90.5 L61.6 90.5 L63.4 113 L60 117 L56.6 113 Z" fill={tie} /></g>;
      }
      case 6: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M49.5 72 Q60 76.5 70.5 72 L71.5 87 Q60 92 48.5 87 Z" fill={u('cloth')} />
        <g stroke={clothDark} strokeWidth="0.7" opacity="0.5">{[52, 56, 60, 64, 68].map(x => <path key={x} d={`M${x} 75 L${x} 88`} />)}</g></g>;
      default: return <g><path d={torso} fill={u('cloth')} />{folds}
        <path d="M51 81 Q60 85.5 69 81 L69 86 Q60 90.5 51 86 Z" fill={clothDark} />
        <path d="M60 89 L60 118" stroke={clothDark} strokeWidth="0.9" />
        {[93, 99, 105, 111].map(y => <circle key={y} cx="61.8" cy={y} r="1.1" fill="#e8c15a" />)}</g>;
    }
  };

  const mouth = () => {
    switch (look.expression) {
      case 1: return <g><path d="M53 66 C56 65 58.5 64.8 60 65.4 C61.5 64.8 64 64.5 67.2 65 C64 66.1 56 66.6 53 66 Z" fill={shade(lip, 0.88)} />
        <path d="M53 66 C56 66.6 64 66.1 67.2 65 C65 68.6 55 68.9 53 66 Z" fill={lip} />
        <path d="M53 66 C56 66.6 64 66.1 67.2 65" stroke={shade(lip, 0.55)} strokeWidth="0.7" fill="none" /></g>;
      case 2: return <g><path d="M54 66.2 C57 65.3 63 65.3 66 66.2 C63 66.6 57 66.6 54 66.2 Z" fill={shade(lip, 0.88)} />
        <path d="M54 66.2 C57 66.6 63 66.6 66 66.2 C64 68.4 56 68.4 54 66.2 Z" fill={lip} />
        <path d="M54 66.2 C57 66.6 63 66.6 66 66.2" stroke={shade(lip, 0.55)} strokeWidth="0.7" fill="none" /></g>;
      case 3: return <g><path d="M51.5 64.5 C56 66 64 66 68.5 64.5 C66.5 72.5 53.5 72.5 51.5 64.5 Z" fill="#5a1f1f" />
        <path d="M52.6 65.2 C56 66.3 64 66.3 67.4 65.2 L66.8 67.2 C63 68 57 68 53.2 67.2 Z" fill="#fbfaf6" />
        <path d="M51.5 64.5 C56 66 64 66 68.5 64.5 C66.5 72.5 53.5 72.5 51.5 64.5 Z" fill="none" stroke={lip} strokeWidth="1.5" strokeLinejoin="round" /></g>;
      default: return <g><path d="M52.5 65.4 C55 64.2 58 63.9 60 64.7 C62 63.9 65 64.2 67.5 65.4 C64 66.3 56 66.3 52.5 65.4 Z" fill={shade(lip, 0.88)} />
        <path d="M52.5 65.4 C56 66.6 64 66.6 67.5 65.4 C65.5 69.6 54.5 69.6 52.5 65.4 Z" fill={lip} />
        <path d="M52.5 65.4 C56 66.8 64 66.8 67.5 65.4" stroke={shade(lip, 0.55)} strokeWidth="0.75" fill="none" />
        <path d="M51.6 64.4 Q52.2 65.6 52.4 66.4 M68.4 64.4 Q67.8 65.6 67.6 66.4" stroke={skinDark} strokeWidth="0.5" fill="none" /></g>;
    }
  };

  const facialHair = () => {
    const fill = u('hair');
    const moustache = <path d="M52.5 64.2 C55 61.8 58 62 60 62.9 C62 62 65 61.8 67.5 64.2 C64.5 63.6 62 64.4 60 64 C58 64.4 55.5 63.6 52.5 64.2 Z" fill={fill} />;
    switch (look.facialHair) {
      case 1: return <g clipPath={u('face')} fill={hair}><path d="M37 56 C40 70 48 80 60 80 C72 80 80 70 83 56 C79 66 72 70.5 60 71 C48 70.5 41 66 37 56 Z" opacity="0.22" />
        <ellipse cx="60" cy="63" rx="8" ry="2.6" opacity="0.18" /></g>;
      case 2: return <g clipPath={u('face')}><path d="M37.5 50 C38 68 47 82 60 82 C73 82 82 68 82.5 50 C80 60 75.5 66.5 70 68 C66 64.5 54 64.5 50 68 C44.5 66.5 40 60 37.5 50 Z" fill={fill} />{moustache}</g>;
      case 3: return moustache;
      case 4: return <g>{moustache}<path d="M55 69.5 C56 74.5 58 77.5 60 77.8 C62 77.5 64 74.5 65 69.5 C63 70.6 57 70.6 55 69.5 Z" fill={fill} /></g>;
      default: return null;
    }
  };

  const accessory = () => {
    switch (look.accessory) {
      case 1: return <g fill="#ffffff" fillOpacity="0.1" stroke="#2a2a2e" strokeWidth="1.2">
        <rect x="43.5" y="44.6" width="14" height="10" rx="4" /><rect x="62.5" y="44.6" width="14" height="10" rx="4" />
        <path d="M57.5 48.6 Q60 47.4 62.5 48.6 M43.5 48 L38 46.8 M76.5 48 L82 46.8" fill="none" /></g>;
      case 2: return <g><rect x="43" y="44.4" width="15" height="10.4" rx="4.5" fill={u('shade')} /><rect x="62" y="44.4" width="15" height="10.4" rx="4.5" fill={u('shade')} />
        <path d="M58 48.4 Q60 47.2 62 48.4 M43 47.8 L38 46.6 M77 47.8 L82 46.6" stroke="#15161a" strokeWidth="1.4" fill="none" />
        <path d="M45 46.5 L49 46.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.5" /><path d="M64 46.5 L68 46.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.5" /></g>;
      case 3: return <circle cx="60" cy="41.6" r="1.4" fill="#b3202c" />;
      case 4: return <g fill="#e8c15a" stroke="#a7802c" strokeWidth="0.5"><circle cx="37.6" cy="60.5" r="1.9" /><circle cx="82.4" cy="60.5" r="1.9" /></g>;
      case 5: return <g><path d="M35.5 42 C34.5 22 46 13.5 60 13.5 C74 13.5 85.5 22 84.5 42 C76 36 68 34.5 60 34.5 C52 34.5 44 36 35.5 42 Z" fill={u('cloth')} />
        <path d="M37.5 41 C46 35.5 74 35.5 82.5 41 C80 45.5 40 45.5 37.5 41 Z" fill={clothDark} />
        <path d="M60 14 L60 34" stroke={clothDark} strokeWidth="0.8" opacity="0.6" /><circle cx="60" cy="14.5" r="1.6" fill={clothDark} /></g>;
      default: return null;
    }
  };

  const eyeShape = (d: string, cx: number) => <g>
    <path d={d} fill="#fbf8f3" />
    <g clipPath={`url(#${id}eye${cx < 60 ? 'L' : 'R'})`}>
      <circle cx={cx + look2} cy={49.9 + lookUp} r="2.55" fill={u('iris')} stroke={shade(eye, 0.45)} strokeWidth="0.45" />
      <circle cx={cx + look2} cy={49.9 + lookUp} r="1.15" fill="#120c0a" />
      <circle cx={cx + look2 + 0.9} cy={48.9 + lookUp} r="0.6" fill="#ffffff" opacity="0.9" />
      <ellipse cx={cx} cy="47" rx="7" ry="2.4" fill="#3a2218" opacity="0.32" filter={u('soft')} />
      <circle cx={cx + look2 - 1} cy={50.9 + lookUp} r="0.35" fill="#ffffff" opacity="0.6" />
    </g>
  </g>;
  const eyeL = 'M45.4 50.1 Q51 46.3 56.6 50 Q51 53 45.4 50.1 Z';
  const eyeR = mirror(eyeL);
  const blushTone = look.blush === 2 ? '#e06a4a' : '#e8738f';

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} className="avatar-face">
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={`${id}clip`}><circle cx="60" cy="60" r="58" /></clipPath>
        <clipPath id={`${id}face`}><path d={face} /></clipPath>
        <clipPath id={`${id}eyeL`}><path d={eyeL} /></clipPath>
        <clipPath id={`${id}eyeR`}><path d={eyeR} /></clipPath>
        <radialGradient id={`${id}bg`} cx="50%" cy="38%" r="70%"><stop offset="0" stopColor={bgIn} /><stop offset="1" stopColor={bgOut} /></radialGradient>
        <radialGradient id={`${id}skin`} cx="42%" cy="36%" r="68%"><stop offset="0" stopColor={mix(skin, '#ffffff', 0.16)} /><stop offset="0.55" stopColor={skin} /><stop offset="1" stopColor={shade(skin, 0.82)} /></radialGradient>
        <linearGradient id={`${id}neck`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={skinDeep} /><stop offset="0.45" stopColor={skinDark} /><stop offset="1" stopColor={skin} /></linearGradient>
        <linearGradient id={`${id}hair`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={mix(hair, '#ffffff', 0.2)} /><stop offset="0.35" stopColor={hair} /><stop offset="1" stopColor={shade(hair, 0.62)} /></linearGradient>
        <linearGradient id={`${id}cloth`} x1="0.25" y1="0" x2="0.75" y2="1"><stop offset="0" stopColor={mix(cloth, '#ffffff', 0.14)} /><stop offset="1" stopColor={shade(cloth, 0.7)} /></linearGradient>
        <radialGradient id={`${id}iris`} cx="45%" cy="40%" r="60%"><stop offset="0" stopColor={mix(eye, '#ffffff', 0.3)} /><stop offset="1" stopColor={shade(eye, 0.55)} /></radialGradient>
        <radialGradient id={`${id}blush`}><stop offset="0" stopColor={blushTone} stopOpacity="0.45" /><stop offset="1" stopColor={blushTone} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}contour`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={skinDeep} stopOpacity="0.32" /><stop offset="0.22" stopColor={skinDeep} stopOpacity="0" /><stop offset="0.8" stopColor={skinDeep} stopOpacity="0" /><stop offset="1" stopColor={skinDeep} stopOpacity="0.38" /></linearGradient>
        <linearGradient id={`${id}brow`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={skinDeep} stopOpacity={style === 10 || style === 6 ? 0.05 : 0.3} /><stop offset="0.3" stopColor={skinDeep} stopOpacity="0" /><stop offset="0.86" stopColor={skinDeep} stopOpacity="0" /><stop offset="1" stopColor={skinDeep} stopOpacity="0.22" /></linearGradient>
        <filter id={`${id}soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.9" /></filter>
        <filter id={`${id}softer`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" /></filter>
        <filter id={`${id}cast`} x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.3" floodColor="#1a0d08" floodOpacity="0.38" /></filter>
        <filter id={`${id}castSmall`} x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="0.8" stdDeviation="0.6" floodColor="#000000" floodOpacity="0.3" /></filter>
        <linearGradient id={`${id}shade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3d48" /><stop offset="1" stopColor="#0d0e12" /></linearGradient>
      </defs>
      {ring && <circle cx="60" cy="60" r="59" fill={u('bg')} stroke="#c9a35a" strokeWidth="2" />}
      <g clipPath={ring ? `url(#${id}clip)` : undefined}>
        <g transform={HEAD}>{backHair()}</g>
        <path d="M50.5 68 L50.5 87 Q60 92 69.5 87 L69.5 68 Z" fill={u('neck')} />
        <ellipse cx="60" cy="79" rx="10.5" ry="4.5" fill={skinDeep} opacity="0.55" filter={u('softer')} />
        <g filter={u('castSmall')}>{outfit()}</g>
        <g transform={HEAD}>
        {/* Ears, then the face, lit from the upper left. */}
        <g fill={u('skin')}><ellipse cx="37.6" cy="53" rx="3.6" ry="6.2" /><ellipse cx="82.4" cy="53" rx="3.6" ry="6.2" /></g>
        <path d="M38.4 50 Q36.6 53 38.6 57 M81.6 50 Q83.4 53 81.4 57" stroke={skinDark} strokeWidth="0.8" fill="none" />
        <path d={face} fill={u('skin')} />
        <path d={face} fill={u('contour')} />
        <path d={face} fill={u('brow')} />
        <path d="M44 56 Q47 63 53 66 M76 56 Q73 63 67 66" stroke={skinDeep} strokeWidth="2.2" fill="none" opacity="0.07" strokeLinecap="round" />
        <path d={face} fill="none" stroke={skinDeep} strokeWidth="2.4" opacity="0.12" clipPath={u('face')} />
        <g fill="#ffffff" filter={u('softer')}>
          <ellipse cx="55" cy="33" rx="8" ry="3.6" opacity="0.2" /><ellipse cx="46.5" cy="56" rx="4.2" ry="2.2" opacity="0.14" />
          <ellipse cx="73.5" cy="56" rx="4.2" ry="2.2" opacity="0.1" /><ellipse cx="60" cy="74.5" rx="3.2" ry="1.4" opacity="0.16" />
        </g>
        <g filter={u('soft')}>
          <ellipse cx="60.4" cy="52.5" rx="0.9" ry="4.2" fill="#ffffff" opacity="0.28" />
          <ellipse cx="52" cy="47.6" rx="4.8" ry="1.6" fill={skinDeep} opacity="0.28" /><ellipse cx="68" cy="47.6" rx="4.8" ry="1.6" fill={skinDeep} opacity="0.28" />
          <ellipse cx="60" cy="61.6" rx="4.6" ry="1.1" fill={skinDeep} opacity="0.35" />
          <ellipse cx="60" cy="70.6" rx="4.4" ry="1.3" fill={skinDeep} opacity="0.3" />
        </g>
        {look.blush > 0 && <g fill={u('blush')}><ellipse cx="47" cy="59" rx="6.5" ry="4" /><ellipse cx="73" cy="59" rx="6.5" ry="4" /></g>}
        {/* Eyes: lid crease, white, iris with catchlight, lash line. */}
        <path d="M45.6 47.4 Q51 43.6 56.4 46.8" stroke={skinDark} strokeWidth="0.8" fill="none" opacity="0.6" />
        <path d={mirror('M45.6 47.4 Q51 43.6 56.4 46.8')} stroke={skinDark} strokeWidth="0.8" fill="none" opacity="0.6" />
        {eyeShape(eyeL, 51)}{eyeShape(eyeR, 69)}
        <path d="M45 50.1 Q51 45.7 57 49.8" stroke="#1d1411" strokeWidth={look.lipstick > 0 ? 1.15 : 0.85} fill="none" strokeLinecap="round" />
        <path d={mirror('M45 50.1 Q51 45.7 57 49.8')} stroke="#1d1411" strokeWidth={look.lipstick > 0 ? 1.15 : 0.85} fill="none" strokeLinecap="round" />
        <path d="M46 51.6 Q51 53.8 56 51.4" stroke={skinDark} strokeWidth="0.6" fill="none" opacity="0.5" />
        <path d={mirror('M46 51.6 Q51 53.8 56 51.4')} stroke={skinDark} strokeWidth="0.6" fill="none" opacity="0.5" />
        {/* Brows: the thinking face raises one. */}
        <path d={brow} stroke={browCol} strokeWidth={browW} fill="none" strokeLinecap="round" transform={look.expression === 2 ? 'translate(0 -1.2)' : undefined} />
        <path d={mirror(brow)} stroke={browCol} strokeWidth={browW} fill="none" strokeLinecap="round" />
        {/* Nose: a soft side shadow, nostrils and a highlight on the tip. */}
        <path d="M58.6 50.5 C58.2 54.5 57.4 57 56.6 58.8" stroke={skinDark} strokeWidth="0.9" fill="none" opacity="0.5" strokeLinecap="round" />
        <path d="M56.4 59.4 Q60 61.8 63.6 59.4" stroke={skinDark} strokeWidth="0.9" fill="none" opacity="0.55" strokeLinecap="round" />
        <g fill={skinDeep} opacity="0.55"><ellipse cx="57.9" cy="59.6" rx="1.1" ry="0.6" /><ellipse cx="62.1" cy="59.6" rx="1.1" ry="0.6" /></g>
        <ellipse cx="60.2" cy="57.6" rx="1.7" ry="1.1" fill="#ffffff" opacity="0.2" />
        {facialHair()}
        {mouth()}
        <ellipse cx="60" cy="71.8" rx="3.4" ry="1.2" fill="#ffffff" opacity={look.facialHair === 2 || look.facialHair === 4 ? 0 : 0.12} />
        <g filter={u('cast')}>{frontHair()}</g>
        <g filter={look.accessory === 5 ? u('cast') : undefined}>{accessory()}</g>
        </g>
      </g>
    </svg>
  );
}
