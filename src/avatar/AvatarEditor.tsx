import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { AvatarFace } from './AvatarFace';
import { type AvatarLook, accessories, expressions, hairColors, hairStyles, outfitColors, outfits, randomLook, skins } from './avatar';
import './avatar.css';

type Key = keyof AvatarLook;
const rows: { key: Key; label: string; names?: string[]; swatches?: string[] }[] = [
  { key: 'skin', label: 'Skin tone', swatches: skins },
  { key: 'hair', label: 'Hair', names: hairStyles },
  { key: 'hairColor', label: 'Hair colour', swatches: hairColors },
  { key: 'outfit', label: 'Outfit', names: outfits },
  { key: 'outfitColor', label: 'Outfit colour', swatches: outfitColors },
  { key: 'accessory', label: 'Accessory', names: accessories },
  { key: 'expression', label: 'Expression', names: expressions },
];

/** Build your investor: face, skin tone, hair, outfit, accessories and name. */
export function AvatarEditor({ look, name, onChange, onName }: { look: AvatarLook; name: string; onChange: (l: AvatarLook) => void; onName: (n: string) => void }) {
  const [preview, setPreview] = useState<AvatarLook | null>(null);
  return <div className="av-editor">
    <div className="av-preview">
      <AvatarFace look={preview ?? look} size={150} title={`${name || 'Your'} investor avatar`} />
      <label className="av-name">Investor name<input value={name} maxLength={20} onChange={e => onName(e.target.value)} placeholder="e.g. Priya" /></label>
      <button type="button" className="button" onClick={() => onChange(randomLook())}><Shuffle size={15} /> Surprise me</button>
    </div>
    <div className="av-rows">
      {rows.map(row => <fieldset key={row.key} className="av-row">
        <legend>{row.label}</legend>
        <div className="av-options">
          {(row.swatches ?? row.names)!.map((opt, i) => {
            const next = { ...look, [row.key]: i };
            return <button key={opt} type="button" aria-pressed={look[row.key] === i} aria-label={row.swatches ? `${row.label} ${i + 1}` : opt}
              className={row.swatches ? 'av-swatch' : 'av-pill'} style={row.swatches ? { background: opt } : undefined}
              onMouseEnter={() => setPreview(next)} onMouseLeave={() => setPreview(null)} onFocus={() => setPreview(next)} onBlur={() => setPreview(null)}
              onClick={() => onChange(next)}>{row.swatches ? '' : opt}</button>;
          })}
        </div>
      </fieldset>)}
    </div>
  </div>;
}
