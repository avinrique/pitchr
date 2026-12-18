import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { cellForNumber, numberAtCell } from './bettingLayout';

// Projected edges of the three numbered rows in the two photographs of our
// own table. Each entry is [height, left edge, right edge] in image coordinates.
const wide = [[.512488,.445064,.755149],[.569694,.442488,.767110],[.632527,.439660,.780247],[.701861,.436539,.794743]];
const phone = [[.508364,.423934,.853283],[.546677,.420368,.869844],[.588758,.416452,.888034],[.635193,.412130,.908105]];
export function TableStill({ selected, selectable, onSelect, onOpen }: {
  selected: number | null; selectable: boolean; onSelect: (n: number) => void; onOpen: () => void;
}) {
  const [small, setSmall] = useState(() => matchMedia('(max-width:650px)').matches);
  useEffect(() => {
    const media = matchMedia('(max-width:650px)');
    const change = () => setSmall(media.matches);
    media.addEventListener('change',change);
    return () => media.removeEventListener('change',change);
  }, []);
  const edges = small ? phone : wide;
  const first = edges[0], last = edges[3];
  const point = (x: number, y: number) => (100*x) + '% ' + (100*y) + '%';
  const boundary = [point(first[1],first[0]),point(first[2],first[0]),point(last[2],last[0]),point(last[1],last[0])].join(',');
  const { col,row } = cellForNumber(selected ?? 0);
  const upper = edges[row], lower = edges[row+1];
  const cx = (col+.5)/13;
  const chipX = ((upper[1]+lower[1]) * (1-cx) + (upper[2]+lower[2]) * cx)/2;

  function place(event: MouseEvent<HTMLButtonElement>) {
    if (!event.detail) { onOpen(); return; }
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX-box.left)/box.width, y = (event.clientY-box.top)/box.height;
    const hit = edges.findIndex((edge,i) => i < 3 && y >= edge[0] && y <= edges[i+1][0]);
    if (hit < 0) return;
    const a = edges[hit], b = edges[hit+1];
    const t = (y-a[0])/(b[0]-a[0]);
    const left = a[1]*(1-t)+b[1]*t, right = a[2]*(1-t)+b[2]*t;
    const n = numberAtCell(Math.min(12,Math.floor((x-left)/(right-left)*13)),hit);
    if (n !== null) onSelect(n);
  }
  return <div className="room-still" style={{ '--poster-ratio': small ? 353/323 : 1380/610 } as CSSProperties}>
    {selectable && <button type="button" tabIndex={-1} className="still-cloth" style={{clipPath:'polygon('+boundary+')'}}
      aria-label="Choose a number on the table" onClick={place}/>}
    {selected !== null && <i className="still-chip" aria-hidden="true" style={{left:100*chipX+'%', top:50*(upper[0]+lower[0])+'%'}}/>}
  </div>;
}
