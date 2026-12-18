import { useState } from 'react';
import { Redo2, Shuffle, Undo2 } from 'lucide-react';
import { AvatarFace } from './AvatarFace';
import {
  type AvatarLook, accessories, backdrops, blushes, browStyles, expressions, eyeColors, faceShapes, facialHairStyles,
  hairColors, hairStyles, lipsticks, outfitColors, outfits, randomLook, skins,
} from './avatar';
import './avatar.css';

type Key = keyof AvatarLook;
/** A row of choices: tiles show the avatar wearing each option, swatches show a colour. */
interface Row { key: Key; label: string; names?: string[]; swatches?: string[]; zoom?: 'face' | 'body' }
const tabs: { id: string; label: string; rows: Row[] }[] = [
  { id: 'style', label: 'Style', rows: [
    { key: 'outfit', label: 'Outfit', names: outfits, zoom: 'body' },
    { key: 'outfitColor', label: 'Outfit colour', swatches: outfitColors },
  ] },
  { id: 'hair', label: 'Hair', rows: [
    { key: 'hair', label: 'Hairstyle', names: hairStyles },
    { key: 'hairColor', label: 'Hair colour', swatches: hairColors },
    { key: 'facialHair', label: 'Facial hair', names: facialHairStyles, zoom: 'face' },
  ] },
  { id: 'face', label: 'Face', rows: [
    { key: 'skin', label: 'Skin tone', swatches: skins },
    { key: 'faceShape', label: 'Face shape', names: faceShapes, zoom: 'face' },
    { key: 'eyeColor', label: 'Eye colour', swatches: eyeColors },
    { key: 'brows', label: 'Eyebrows', names: browStyles, zoom: 'face' },
    { key: 'expression', label: 'Expression', names: expressions, zoom: 'face' },
  ] },
  { id: 'makeup', label: 'Makeup', rows: [
    { key: 'lipstick', label: 'Lipstick', swatches: lipsticks },
    { key: 'blush', label: 'Blush', names: blushes, zoom: 'face' },
  ] },
  { id: 'extras', label: 'Extras', rows: [
    { key: 'accessory', label: 'Accessories', names: accessories },
    { key: 'backdrop', label: 'Background', swatches: backdrops.map(([a, b]) => `radial-gradient(circle at 50% 38%, ${a}, ${b})`) },
  ] },
];

/**
 * Build your investor, in the manner of the Instagram avatar maker: a large preview on a lit backdrop with
 * undo and redo, and tabs for style, hair, face, makeup and extras. Option tiles show your own avatar
 * wearing that option, and hovering or focusing one previews it.
 */
export function AvatarEditor({ look, name, onChange, onName }: { look: AvatarLook; name: string; onChange: (l: AvatarLook) => void; onName: (n: string) => void }) {
  const [tab, setTab] = useState(tabs[0]!.id);
  const [preview, setPreview] = useState<AvatarLook | null>(null);
  const [past, setPast] = useState<AvatarLook[]>([]);
  const [future, setFuture] = useState<AvatarLook[]>([]);
  const commit = (next: AvatarLook) => {
    if (Object.keys(next).every(k => next[k as Key] === look[k as Key])) return;
    setPast(p => [...p.slice(-29), look]); setFuture([]); onChange(next);
  };
  const undo = () => { const prev = past.at(-1); if (!prev) return; setPast(p => p.slice(0, -1)); setFuture(f => [look, ...f]); onChange(prev); };
  const redo = () => { const next = future[0]; if (!next) return; setFuture(f => f.slice(1)); setPast(p => [...p, look]); onChange(next); };
  const shown = preview ?? look;
  const [bgIn, bgOut] = backdrops[shown.backdrop]!;
  const current = tabs.find(t => t.id === tab)!;

  return <div className="av-editor">
    <div className="av-stage" style={{ background: `radial-gradient(circle at 50% 35%, ${bgIn}, ${bgOut})` }}>
      <AvatarFace look={{ ...shown, backdrop: shown.backdrop }} size={210} ring={false} title={`${name || 'Your'} investor avatar`} />
      <div className="av-history">
        <button type="button" onClick={undo} disabled={!past.length} aria-label="Undo"><Undo2 size={18} /></button>
        <button type="button" onClick={redo} disabled={!future.length} aria-label="Redo"><Redo2 size={18} /></button>
      </div>
    </div>
    <div className="av-tools">
      <label className="av-name">Investor name<input value={name} maxLength={20} onChange={e => onName(e.target.value)} placeholder="e.g. Priya" /></label>
      <button type="button" className="button" onClick={() => commit(randomLook())}><Shuffle size={15} /> Surprise me</button>
    </div>
    <div className="av-panel">
      <div className="av-tabs" role="tablist" aria-label="Avatar parts">
        {tabs.map(t => <button key={t.id} type="button" role="tab" id={`av-tab-${t.id}`} aria-selected={t.id === tab} aria-controls="av-tabpanel"
          onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div className="av-rows" role="tabpanel" id="av-tabpanel" aria-labelledby={`av-tab-${tab}`}>
        {current.rows.map(row => <fieldset key={row.key} className="av-row">
          <legend>{row.label}</legend>
          <div className={row.swatches ? 'av-swatches' : 'av-tiles'}>
            {(row.swatches ?? row.names)!.map((opt, i) => {
              const next = { ...look, [row.key]: i };
              const hover = { onMouseEnter: () => setPreview(next), onMouseLeave: () => setPreview(null), onFocus: () => setPreview(next), onBlur: () => setPreview(null) };
              if (row.swatches) {
                const none = row.key === 'lipstick' && i === 0;
                return <button key={i} type="button" aria-pressed={look[row.key] === i} aria-label={none ? 'No lipstick' : `${row.label} ${i + 1}`}
                  className={`av-swatch${none ? ' av-swatch-none' : ''}`} style={none ? undefined : { background: opt }} {...hover} onClick={() => commit(next)} />;
              }
              return <button key={i} type="button" aria-pressed={look[row.key] === i} className="av-tile" {...hover} onClick={() => commit(next)}>
                <span className={`av-tile-art${row.zoom === 'face' ? ' av-zoom-face' : row.zoom === 'body' ? ' av-zoom-body' : ''}`}>
                  <AvatarFace look={next} size={84} ring={false} />
                </span>
                <span className="av-tile-name">{opt}</span>
              </button>;
            })}
          </div>
        </fieldset>)}
      </div>
    </div>
  </div>;
}
