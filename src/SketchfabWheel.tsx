import { useId, useRef, useState } from 'react';
import { Box, X } from 'lucide-react';
import model from './roulette-model.json';
import './sketchfab-wheel.css';

const viewerUrl = `https://sketchfab.com/models/${model.id}/embed?autostart=1&camera=0&dnt=1`;

export function SketchfabWheel({ disabled = false }: { disabled?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const viewerId = useId();

  function close() {
    setExpanded(false);
    toggle.current?.focus();
  }

  return <section className="wheel-inspector" aria-label="Sketchfab roulette wheel">
    <button className="text-button model-credit-toggle" ref={toggle} type="button" aria-expanded={expanded}
      aria-controls={expanded ? viewerId : undefined} disabled={disabled}
      onClick={() => expanded ? close() : setExpanded(true)}>
      {expanded ? <X size={16} /> : <Box size={16} />}
      {expanded ? 'Close model credits' : 'Model credits'}
    </button>
    {expanded && <div id={viewerId} className="wheel-inspector__viewer" onKeyDown={event => {
      if (event.key === 'Escape') close();
    }}>
      <iframe title={`Interactive ${model.name} 3D model by ${model.creator}`}
        src={viewerUrl} referrerPolicy="no-referrer" loading="lazy"
        sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox"
        allow="fullscreen" allowFullScreen />
      <p>
        <a href={model.source} target="_blank" rel="noreferrer">{model.name}</a> by {model.creator} ·{' '}
        <a href={model.licenseUrl} target="_blank" rel="noreferrer">{model.license}</a>
      </p>
      <p>
        <a href="https://skfb.ly/pO8Eo" target="_blank" rel="noreferrer">Confident Executive Portrait</a> by XRProfXR ·{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
        {' '}· Simplified, rigged and animated for the table.
      </p>
    </div>}
  </section>;
}
