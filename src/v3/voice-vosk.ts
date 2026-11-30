// Offline voice commands with Vosk (Apache-2.0, https://github.com/ccoreilly/vosk-browser).
// Speech never leaves the computer. The recogniser only listens for the phrases in GRAMMAR.
import { GRAMMAR } from './voice-logic.js';
/** The parts of the Vosk browser library that the studio uses. */
interface VoskResult { text?: string; partial?: string; result?: { word: string; conf?: number }[] }
interface VoskRecognizer { setWords(on: boolean): void; on(event: string, f: (m: { result?: VoskResult }) => void): void; acceptWaveformFloat(samples: Float32Array, rate: number): void; acceptWaveform(buffer: AudioBuffer): void }
interface VoskModel { KaldiRecognizer: new (sampleRate: number, grammar: string) => VoskRecognizer }
interface VoskLib { createModel(url: string): Promise<VoskModel> }
declare global { interface Window { Vosk?: VoskLib } }
/** The loaded offline voice model. feed() lets tests pass recorded audio. */
export interface Voice { rec: VoskRecognizer; sampleRate: number; feed(float32: Float32Array, rate?: number): void }
interface VoiceOptions { libUrl?: string; modelUrl?: string; sampleRate?: number; onResult?: (text: string, conf: number) => void; onPartial?: (text: string) => void }

let libPromise: Promise<VoskLib> | null = null;
function loadLib(src: string): Promise<VoskLib> {
  if (window.Vosk) return Promise.resolve(window.Vosk);
  if (!libPromise) libPromise = new Promise<VoskLib>((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(window.Vosk!); s.onerror = () => fail(new Error('could not load ' + src)); document.head.appendChild(s); });
  return libPromise;
}

// Loads the model once and returns a recogniser. feed() lets tests pass recorded audio.
let modelPromise: Promise<VoskModel> | null = null;
export async function loadVoice({ libUrl = './vendor/vosk/vosk.js', modelUrl = './vendor/vosk-model-small-en-us-0.15.tar.gz', sampleRate = 16000, onResult, onPartial }: VoiceOptions = {}): Promise<Voice> {
  const Vosk = await loadLib(libUrl);
  // The model address must be a full address: Vosk loads it inside a worker, where "./vendor/..." would be
  // looked up from the top of the website instead of this folder (that broke voice on the public site).
  const fullUrl = new URL(modelUrl, document.baseURI).href;
  if (!modelPromise) {
    const head = await fetch(fullUrl, { method: 'HEAD' }).catch(() => null);
    if (!head || !head.ok) throw new Error('The voice model file was not found (' + (head ? head.status : 'no network') + ').');
    modelPromise = Promise.race([Vosk.createModel(fullUrl), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('The voice model took too long to load. Check the connection and try again.')), 120000))]);
    modelPromise.catch(() => { modelPromise = null; });   // a failed load can be tried again
  }
  const model = await modelPromise;
  const rec = new model.KaldiRecognizer(sampleRate, JSON.stringify(GRAMMAR));
  rec.setWords(true);
  rec.on('result', (m) => {
    const r: VoskResult = m.result || {}, text = (r.text || '').trim();
    // Average word confidence: low-confidence matches are dropped rather than acted on.
    const words = (r.result || []).filter(w => w.word !== '[unk]'), conf = words.length ? words.reduce((s, w) => s + (w.conf ?? 1), 0) / words.length : 0;
    if (text && text !== '[unk]' && words.length) onResult && onResult(text.replace(/\[unk\]/g, '').trim(), conf);
  });
  rec.on('partialresult', (m) => onPartial && onPartial((m.result && m.result.partial) || ''));
  return { rec, sampleRate, feed: (float32: Float32Array, rate = sampleRate) => rec.acceptWaveformFloat(float32, rate) };
}

// Live microphone: echo cancellation and noise suppression on, one channel.
export async function startMic(voice: Voice) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = (e) => { try { voice.rec.acceptWaveform(e.inputBuffer); } catch (err) { console.warn(err); } };
  src.connect(proc); proc.connect(ctx.destination);
  return { stop() { proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop()); ctx.close(); } };
}
