const MUTE_STORAGE_KEY = 'pokeprism:muted';

let audioCtx = null;
let noiseBuffer = null;

const readInitialMute = () => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

let soundMuted = readInitialMute();

export const isSoundMuted = () => soundMuted;

export const setSoundMuted = next => {
  soundMuted = Boolean(next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MUTE_STORAGE_KEY, soundMuted ? '1' : '0');
    }
  } catch {
    // ignore storage errors
  }
  if (!soundMuted) ensureAudioContext();
  updateMusic();
  return soundMuted;
};

const ensureAudioContext = () => {
  if (soundMuted || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  startMusic(audioCtx);
  return audioCtx;
};

const getNoiseBuffer = ctx => {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = last * 2.2;
  }
  noiseBuffer = buffer;
  return buffer;
};

export const playTileTapSfx = () => {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.05, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);
};

export const playCardFlipWhoosh = () => {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.4, now);
  filter.frequency.setValueAtTime(240, now);
  filter.frequency.exponentialRampToValueAtTime(920, now + 0.13);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.095, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.17);
};

const RARE_TIERS = new Set(['hyper-gold', 'gold-star', 'vmax-alt', 'tera-ex', 'gx-rainbow']);

export const playRareSparkleChime = collectionId => {
  if (!RARE_TIERS.has(collectionId)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const notes =
    collectionId === 'gold-star' || collectionId === 'hyper-gold'
      ? [783.99, 987.77, 1174.66, 1567.98]
      : [659.25, 830.61, 987.77, 1318.51];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.042, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
};

// Share the effects context so music and button feedback use one audio clock.
let musicGain, musicSource, musicLoading = false, cardOpen = false;
function updateMusic() {
  if (!musicGain || !audioCtx) return;
  const level = soundMuted || document.hidden ? 0 : cardOpen ? 0.05 : 0.12;
  musicGain.gain.setTargetAtTime(level, audioCtx.currentTime, 0.18);
}
function startMusic(ctx) {
  if (musicLoading || musicSource) return;
  musicLoading = true;
  fetch('/overworld.mp3').then(r => {
    if (!r.ok) throw new Error('Music unavailable');
    return r.arrayBuffer();
  }).then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(ctx.destination);
    musicSource = ctx.createBufferSource();
    musicSource.buffer = buffer;
    musicSource.loop = true;
    musicSource.connect(musicGain);
    musicSource.start();
    updateMusic();
  }).catch(() => { musicLoading = false; });
}
export function setMusicCardOpen(value) { cardOpen = value; updateMusic(); }
export function installAudioActivation() {
  const activate = event => {
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    ensureAudioContext();
  };
  document.addEventListener('pointerdown', activate);
  document.addEventListener('keydown', activate);
  document.addEventListener('visibilitychange', updateMusic);
  return () => {
    document.removeEventListener('pointerdown', activate);
    document.removeEventListener('keydown', activate);
    document.removeEventListener('visibilitychange', updateMusic);
  };
}