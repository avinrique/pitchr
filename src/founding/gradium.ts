/**
 * Gradium text-to-speech (https://gradium.ai) for the founders' voices.
 *
 * The key comes from VITE_GRADIUM_API_KEY in a local .env file (never committed).
 * Male and female founders use MALE_VOICE_ID and FEMALE_VOICE_ID,
 * falling back to Gradium's library voices Warren and Marlowe.
 *
 * Note: Vite puts VITE_ variables into the built JavaScript, so anyone who can open a
 * build made with a real key can read it. Use a restricted key, or move the call to the server, before going public.
 */
import type { VoiceProfile } from './types.ts';

const env = ((import.meta as { env?: Record<string, string | undefined> }).env ?? {});
const apiKey = env.VITE_GRADIUM_API_KEY?.trim();
const maleVoice = env.MALE_VOICE_ID?.trim() || '2rvLkgYrTjtRKncj';
const femaleVoice = env.FEMALE_VOICE_ID?.trim() || 'Bla6SbVMczYnOhfK';
// The request goes through our own origin: Vite's proxy in development, server/index.mjs in production.
// That avoids depending on Gradium allowing browser (CORS) requests.
const endpoint = (env.VITE_MP_SERVER ?? '') + '/gradium/api/speech/tts';

let failed = false;
let errors = 0;

/** A clip plus when each spoken word starts and ends, in seconds, as Gradium reports it. */
export interface GradiumClip { url: string; words: { start: number; stop: number }[] }
const cache = new Map<string, Promise<GradiumClip>>();

/** True when a real key is configured and Gradium hasn't failed in this session. */
export function gradiumReady() {
  return !!apiKey && !apiKey.startsWith('gsk_your') && !failed && typeof fetch === 'function';
}

export const voiceIdFor = (profile: VoiceProfile) => (profile.gender === 'female' ? femaleVoice : maleVoice);

/**
 * Rewrites a subtitle line into what the voice should say: brand names spelled the way people say them,
 * symbols as words, and a short breath after the opening hook. Subtitles keep the original text.
 */
export function spokenText(text: string): string {
  return text
    .replace(/\bTagZ\b/g, 'Tag Zee')
    .replace(/\bGet-A-Whey\b/g, 'Get A Whey')
    .replace(/\bUrbanClap\b/g, 'Urban Clap')
    .replace(/\bOlacabs\b/g, 'Ola Cabs')
    .replace(/\bNCR\b/g, 'N C R')
    .replace(/₹\s?([\d,.]+)(\s*(?:lakh|crore))?/g, (_, n, unit) => `${n}${unit ?? ''} rupees`)
    .replace(/(\d+)%/g, '$1 percent')
    .replace(/&/g, 'and')
    // Exclamation marks push the voice into an announcer tone; a founder talks, they don't shout.
    .replace(/!/g, '.')
    .replace(/\s*[—–]\s*/g, ', ');
}

const SAMPLE_RATE = 48_000;
function wavFromPcm(chunks: Uint8Array[]): Blob {
  const length = chunks.reduce((n, c) => n + c.length, 0);
  const header = new DataView(new ArrayBuffer(44));
  const text = (o: number, t: string) => { for (let i = 0; i < t.length; i++) header.setUint8(o + i, t.charCodeAt(i)); };
  text(0, 'RIFF'); header.setUint32(4, 36 + length, true); text(8, 'WAVE'); text(12, 'fmt ');
  header.setUint32(16, 16, true); header.setUint16(20, 1, true); header.setUint16(22, 1, true);
  header.setUint32(24, SAMPLE_RATE, true); header.setUint32(28, SAMPLE_RATE * 2, true);
  header.setUint16(32, 2, true); header.setUint16(34, 16, true); text(36, 'data'); header.setUint32(40, length, true);
  return new Blob([header.buffer, ...chunks.map(c => c.buffer as ArrayBuffer)], { type: 'audio/wav' });
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Fetches (once) the speech for this line. Asks for Gradium's message stream so we get word timings
 * for accurate subtitle and mouth sync, and builds a WAV from the PCM chunks.
 */
export function gradiumAudio(text: string, profile: VoiceProfile): Promise<GradiumClip> {
  const voiceId = voiceIdFor(profile);
  const say = spokenText(text);
  const key = voiceId + '|' + say;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = fetch(endpoint, {
    method: 'POST',
    headers: { 'x-api-key': apiKey ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: say, voice_id: voiceId, output_format: 'pcm',
      // Gradium's default temperature (0.7): Avin found 0.85 too theatrical, like an advert rather than a founder
      // pitching. A slightly slower pace keeps it conversational.
      json_config: JSON.stringify({ padding_bonus: 0.3, temp: 0.7, rewrite_rules: 'en' }),
    }),
  }).then(async res => {
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      // A bad key fails at once; anything else gets one more chance before we stop asking this session.
      if (res.status === 401 || res.status === 403 || ++errors >= 2) failed = true;
      throw new Error(`Gradium TTS ${res.status}: ${detail.slice(0, 200)}`);
    }
    if ((res.headers.get('content-type') ?? '').startsWith('audio/')) {
      return { url: URL.createObjectURL(await res.blob()), words: [] };
    }
    const chunks: Uint8Array[] = [];
    const words: GradiumClip['words'] = [];
    for (const line of (await res.text()).split('\n')) {
      if (!line.trim()) continue;
      let msg: { type?: string; audio?: string; text?: string; start_s?: number; stop_s?: number; message?: string };
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.type === 'audio' && msg.audio) chunks.push(fromBase64(msg.audio));
      else if (msg.type === 'text' && typeof msg.start_s === 'number') {
        // A timestamp can cover more than one word; spread it across them.
        const parts = (msg.text ?? '').trim().split(/\s+/).filter(Boolean);
        const n = Math.max(1, parts.length), span = ((msg.stop_s ?? msg.start_s) - msg.start_s) / n;
        for (let i = 0; i < n; i++) words.push({ start: msg.start_s + i * span, stop: msg.start_s + (i + 1) * span });
      } else if (msg.type === 'error') throw new Error('Gradium TTS: ' + (msg.message ?? 'error'));
    }
    if (!chunks.length) throw new Error('Gradium TTS returned no audio');
    return { url: URL.createObjectURL(wavFromPcm(chunks)), words };
  });
  job.catch(err => { cache.delete(key); console.warn('[voice] Gradium unavailable, using the browser voice.', err); });
  cache.set(key, job);
  return job;
}

/** Stop using Gradium for the rest of this session (for example after a network or CORS error). */
export function disableGradium() { failed = true; }
