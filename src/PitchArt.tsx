import type { Pitch } from './data';

const plateBySector: Record<string, string> = {
  Logistics: 'logistics', Infrastructure: 'logistics', Construction: 'logistics',
  'Supply chain': 'logistics', Travel: 'logistics', 'Health logistics': 'logistics',
  Climate: 'climate', Agriculture: 'climate', Energy: 'climate', Environment: 'climate', 'Marine tech': 'climate',
  Manufacturing: 'technology', Hardware: 'technology', 'Creator tools': 'technology', Cybersecurity: 'technology',
  Fintech: 'finance', 'Legal tech': 'finance', 'Civic tech': 'finance',
  Health: 'science', Fitness: 'science', 'Research tools': 'science',
};

const companyPlates = new Set([
  'afterglow-parcel', 'basin-bloom', 'birdhouse-brief', 'bright-hull',
  'cobalt-pantry', 'copper-loom', 'counterfoil', 'docklight',
  'dovetail-lane', 'fable-kiln', 'fern-protocol', 'glass-finch',
  'halo-hatch', 'kilowatt-kitchen', 'lattice-bench', 'mariner-grid',
  'meterfield', 'moss-relay', 'oysterline', 'paper-comet',
  'patchbay-care', 'pixel-orchard', 'quiet-ledger', 'saltbox-studio',
  'silt-signal', 'silver-arcade', 'somersault-labs', 'stairwell-press',
  'switchyard-lens', 'verge-courier',
]);

export function pitchArtUrl(pitch: Pitch) {
  const edition = pitch.name.toLowerCase().replaceAll(' ', '-');
  const plate = companyPlates.has(edition) ? 'companies/' + edition : plateBySector[pitch.plateSector ?? pitch.sector] ?? 'commerce';
  return import.meta.env.BASE_URL + 'assets/pitches/' + plate + '.webp';
}

export function PitchArt({ pitch }: { pitch: Pitch }) {
  return <img className="pitch-engraving" src={pitchArtUrl(pitch)}
    width={650} height={402} decoding="async" alt="" aria-hidden="true" />;
}
