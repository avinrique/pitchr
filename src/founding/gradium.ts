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
const cache = new Map<string, Promise<string>>();

/** True when a real key is configured and Gradium hasn't failed in this session. */
export function gradiumReady() {
  return !!apiKey && !apiKey.startsWith('gsk_your') && !failed && typeof fetch === 'function';
}

export const voiceIdFor = (profile: VoiceProfile) => (profile.gender === 'female' ? femaleVoice : maleVoice);

/** Fetches (once) a WAV for this text and returns a blob URL. Rejects if Gradium is unavailable. */
export function gradiumAudio(text: string, profile: VoiceProfile): Promise<string> {
  const voiceId = voiceIdFor(profile);
  const key = voiceId + '|' + text;
  const hit = cache.get(key);
  if (hit) return hit;
  // Slightly slower than default, with a little warmth, for a clear and friendly presenter.
  const speed = profile.rate < 1 ? 0.4 : profile.rate > 1.04 ? -0.3 : 0;
  const job = fetch(endpoint, {
    method: 'POST',
    headers: { 'x-api-key': apiKey ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text, voice_id: voiceId, output_format: 'wav', only_audio: true,
      json_config: JSON.stringify({ padding_bonus: speed, temp: 0.75, rewrite_rules: 'en' }),
    }),
  }).then(async res => {
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      // A bad key fails at once; anything else gets one more chance before we stop asking this session.
      if (res.status === 401 || res.status === 403 || ++errors >= 2) failed = true;
      throw new Error(`Gradium TTS ${res.status}: ${detail.slice(0, 200)}`);
    }
    return URL.createObjectURL(await res.blob());
  });
  job.catch(err => { cache.delete(key); console.warn('[voice] Gradium unavailable, using the browser voice.', err); });
  cache.set(key, job);
  return job;
}

/** Stop using Gradium for the rest of this session (for example after a network or CORS error). */
export function disableGradium() { failed = true; }
