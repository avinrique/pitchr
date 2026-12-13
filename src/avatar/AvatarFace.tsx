import { useId } from 'react';
import { type AvatarLook, cleanLook, hairColors, outfitColors, skins } from './avatar';

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

/** A stylised investor bust drawn in SVG, so every combination stays crisp at any size. */
export function AvatarFace({ look: raw, size = 48, ring = true, title }: { look: unknown; size?: number; ring?: boolean; title?: string }) {
  const look: AvatarLook = cleanLook(raw);
  const id = useId().replace(/:/g, '');
  const skin = skins[look.skin]!, skinDark = shade(skin, 0.82);
  const hair = hairColors[look.hairColor]!, hairHi = shade(hair, 1.6);
  const cloth = outfitColors[look.outfitColor]!, clothDark = shade(cloth, 0.7);
  const longBack = look.hair === 3;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} className="avatar-face">
      {title && <title>{title}</title>}
      <defs><clipPath id={`c${id}`}><circle cx="60" cy="60" r="58" /></clipPath></defs>
      {ring && <circle cx="60" cy="60" r="59" fill="#fdf3dc" stroke="#c9a35a" strokeWidth="2" />}
      <g clipPath={ring ? `url(#c${id})` : undefined}>
        {longBack && <path d="M30 52 Q28 96 40 112 L80 112 Q92 96 90 52 Z" fill={hair} />}
        {look.hair === 4 && <circle cx="60" cy="18" r="13" fill={hair} />}
        {/* Outfit */}
        {look.outfit === 0 && <g><path d="M14 120 Q18 92 44 86 L76 86 Q102 92 106 120 Z" fill={cloth} /><path d="M60 88 L60 120" stroke={clothDark} strokeWidth="2" /><circle cx="60" cy="96" r="1.6" fill={clothDark} /><circle cx="60" cy="104" r="1.6" fill={clothDark} /><path d="M52 86 Q60 94 68 86" fill="none" stroke={clothDark} strokeWidth="2" /></g>}
        {look.outfit === 1 && <g><path d="M14 120 Q18 92 44 86 L76 86 Q102 92 106 120 Z" fill={cloth} /><path d="M50 86 L60 104 L70 86 Z" fill="#f4f4f4" /><path d="M44 86 L58 120 M76 86 L62 120" stroke={clothDark} strokeWidth="3" /><path d="M58 92 L62 92 L61 106 L59 106 Z" fill={clothDark} /></g>}
        {look.outfit === 2 && <g><path d="M12 120 Q16 90 44 84 L76 84 Q104 90 108 120 Z" fill={cloth} /><path d="M42 86 Q60 100 78 86" fill="none" stroke={clothDark} strokeWidth="4" /><path d="M54 96 L53 110 M66 96 L67 110" stroke="#eee" strokeWidth="1.6" /></g>}
        {look.outfit === 3 && <g><path d="M14 120 Q18 92 44 86 L76 86 Q102 92 106 120 Z" fill={shade(cloth, 1.25)} /><path d="M30 120 Q50 96 84 86 L94 92 Q66 104 52 120 Z" fill={cloth} /><path d="M33 117 Q52 98 86 89" fill="none" stroke="#e8c15a" strokeWidth="2" /></g>}
        {look.outfit === 4 && <g><path d="M14 120 Q18 92 44 86 L76 86 Q102 92 106 120 Z" fill={cloth} /><path d="M48 86 Q60 96 72 86" fill={skin} /></g>}
        {/* Neck and head */}
        <path d="M50 70 L50 88 Q60 94 70 88 L70 70 Z" fill={skinDark} />
        <ellipse cx="34" cy="54" rx="5" ry="7" fill={skinDark} /><ellipse cx="86" cy="54" rx="5" ry="7" fill={skinDark} />
        <ellipse cx="60" cy="50" rx="25" ry="29" fill={skin} />
        {look.accessory === 4 && <g fill="#e8c15a"><circle cx="34" cy="63" r="2.6" /><circle cx="86" cy="63" r="2.6" /></g>}
        {/* Face */}
        <g fill="#2a1d16">
          {look.expression === 2
            ? <><path d="M46 49 q4 -3 8 0" stroke="#2a1d16" strokeWidth="2.4" fill="none" strokeLinecap="round" /><circle cx="70" cy="49" r="2.6" /></>
            : <><circle cx="50" cy="49" r="2.6" /><circle cx="70" cy="49" r="2.6" /></>}
        </g>
        <path d={look.expression === 2 ? 'M45 41 q5 -2 9 0 M66 39 q5 -3 9 1' : look.expression === 1 ? 'M45 42 q5 -3 10 -1 M65 41 q5 -2 10 1' : 'M45 42 q5 -3 10 0 M65 42 q5 -3 10 0'}
          stroke={hair} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M60 52 q-2 6 1 8" stroke={skinDark} strokeWidth="2" fill="none" strokeLinecap="round" />
        {look.expression === 0 && <path d="M51 64 q9 7 18 0" stroke="#7a2e22" strokeWidth="2.6" fill="none" strokeLinecap="round" />}
        {look.expression === 1 && <path d="M52 65 q8 4 16 -1" stroke="#7a2e22" strokeWidth="2.6" fill="none" strokeLinecap="round" />}
        {look.expression === 2 && <path d="M54 66 q6 -1 12 1" stroke="#7a2e22" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
        {look.expression === 3 && <path d="M49 62 q11 12 22 0 Z" fill="#fff" stroke="#7a2e22" strokeWidth="2.2" strokeLinejoin="round" />}
        {look.accessory === 3 && <circle cx="60" cy="38" r="2.2" fill="#c0262c" />}
        {/* Hair front */}
        {look.hair === 0 && <path d="M35 46 Q34 20 60 19 Q86 20 85 46 Q80 32 66 30 Q50 29 40 36 Z" fill={hair} />}
        {look.hair === 1 && <path d="M35 48 Q32 18 62 18 Q88 20 85 46 Q78 28 58 31 Q46 33 42 40 Q40 30 35 48 Z" fill={hair} />}
        {look.hair === 2 && <g fill={hair}>{[[38, 34], [46, 26], [56, 22], [66, 22], [76, 27], [83, 35], [36, 44], [85, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" />)}</g>}
        {look.hair === 3 && <path d="M33 60 Q30 18 60 18 Q90 18 87 60 Q84 34 72 30 Q60 40 44 34 Q36 40 33 60 Z" fill={hair} />}
        {look.hair === 4 && <path d="M35 46 Q36 21 60 21 Q84 21 85 46 Q78 30 60 29 Q42 30 35 46 Z" fill={hair} />}
        {look.hair === 5 && <g><path d="M33 42 Q32 12 60 12 Q88 12 87 42 Q74 30 60 31 Q46 30 33 42 Z" fill={cloth} /><path d="M40 30 Q60 16 82 32" stroke={clothDark} strokeWidth="3" fill="none" /><circle cx="60" cy="28" r="3" fill="#e8c15a" /></g>}
        {look.hair === 6 && <path d="M36 42 Q36 22 60 22 Q84 22 84 42 Q74 32 60 32 Q46 32 36 42 Z" fill={hair} opacity="0.85" />}
        {look.hair !== 5 && look.hair !== 6 && look.hair !== 2 && <path d="M46 26 Q58 21 70 24" stroke={hairHi} strokeWidth="2" fill="none" opacity="0.5" />}
        {look.accessory === 1 && <g fill="none" stroke="#222" strokeWidth="2.2"><circle cx="50" cy="49" r="7" /><circle cx="70" cy="49" r="7" /><path d="M57 49 L63 49 M43 48 L35 46 M77 48 L85 46" /></g>}
        {look.accessory === 2 && <g><path d="M41 44 L58 44 Q58 56 49 56 Q41 56 41 44 Z M62 44 L79 44 Q79 56 71 56 Q62 56 62 44 Z" fill="#14161c" /><path d="M58 46 L62 46" stroke="#14161c" strokeWidth="2.2" /></g>}
        {look.accessory === 5 && <g><path d="M33 38 Q34 14 60 14 Q86 14 87 38 Z" fill={cloth} /><path d="M82 36 Q100 36 104 42 L84 42 Z" fill={clothDark} /></g>}
      </g>
    </svg>
  );
}
