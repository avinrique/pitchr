import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { pitches } from './data';
import { cellForNumber, numberAtCell, pocketColor } from './bettingLayout';

const numbers = Array.from({ length: 37 }, (_, n) => n);
const touchLayout = '(max-width: 650px), (pointer: coarse) and (max-width: 960px) and (max-height: 500px)';
export const isTouchPicker = () => window.matchMedia(touchLayout).matches;
function watchTouchPicker(change: () => void) {
  const media = window.matchMedia(touchLayout);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}

export function NumberPicker({ selected, onPick, onClose, groups = [] }: {
  groups?: {id:number;numbers:number[]}[]; selected: number | null; onPick: (n: number) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const instant = useSyncExternalStore(watchTouchPicker, isTouchPicker, () => false);
  const [draft, setDraft] = useState(selected);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    el.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    return () => el.close();
  }, []);

  function move(event: KeyboardEvent<HTMLButtonElement>, current: number) {
    let next = current;
    const phoneGrid = window.matchMedia('(max-width: 650px)').matches;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 36;
    else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      if (phoneGrid) {
        const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -6 : 6;
        next = current === 0 && event.key === 'ArrowDown' ? 1 : Math.min(36, Math.max(0, current + delta));
      } else {
        const { col, row } = cellForNumber(current);
        next = numberAtCell(col + Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft'),
          row + Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')) ?? current;
      }
    } else return;
    event.preventDefault();
    setDraft(next);
    dialog.current?.querySelector<HTMLButtonElement>(`[data-number="${next}"]`)?.focus();
  }

  return <dialog className="pick-dialog" aria-labelledby={title} ref={dialog}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === dialog.current) {
      const rect = dialog.current.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    } }}>
    <div className="pick-heading"><h2 id={title}>Pick a number</h2>
      <button type="button" className="desk-icon" aria-label="Close number picker" onClick={onClose}><X size={19} /></button></div>
    {groups.length > 0 && <ul className="pocket-map picker-map">{groups.map(({id,numbers}) => <li key={id}>
      <strong>{numbers[0]}–{numbers.at(-1)}</strong><span>{pitches[id].name}</span>
    </li>)}</ul>}
    <div className="pick-grid" role={instant ? 'group' : 'radiogroup'} aria-labelledby={title}>{numbers.map(n => {
      const { col, row } = cellForNumber(n);
      return <button key={n} type="button" role={instant ? undefined : 'radio'} data-number={n} data-pocket={pocketColor(n)}
        aria-label={'Number ' + n + (groups.length ? ', ' + pitches[groups.find(group => group.numbers.includes(n))!.id].name : '')} aria-pressed={instant ? selected === n : undefined} aria-checked={instant ? undefined : draft === n}
        tabIndex={(draft ?? 0) === n ? 0 : -1}
        style={{ '--col': col + 1, '--row': row + 1 } as CSSProperties}
        onClick={() => instant ? onPick(n) : setDraft(n)} onKeyDown={event => move(event, n)}><span>{n}</span></button>;
    })}</div>
    {!instant && <div className="pick-confirm"><span aria-live="polite">{draft === null ? 'No number selected' : 'Number ' + draft}</span>
      <button className="desk-spin" disabled={draft === null} onClick={() => { if (draft !== null) onPick(draft); }}>Call this number</button></div>}
  </dialog>;
}
