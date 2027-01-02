import { appearance } from './preferences.js';

const START_DELAY_SECONDS = 0.01;
let audioContext = null;

/** Para criar um som novo, acrescente um item: play(startTime, isCapture). */
export const SOUNDS = [
  {
    id: 'classico', name: 'Clássico', description: 'batida seca',
    play(start, isCapture) {
      if (!isCapture) { knock(start, { volume: 0.7, frequency: 1100 }); return; }
      knock(start, { volume: 0.9, frequency: 1500 });
      knock(start + 0.05, { volume: 0.7, frequency: 900 });
    },
  },
  {
    id: 'madeira', name: 'Madeira', description: 'grave e encorpado',
    play(start, isCapture) {
      knock(start, { volume: 0.8, frequency: 520, duration: 0.14, resonance: 1.6, decay: 4 });
      tone(start, { volume: 0.35, fromFrequency: 170, toFrequency: 110, duration: 0.12 });
      if (isCapture) knock(start + 0.06, { volume: 0.75, frequency: 800, duration: 0.12, resonance: 1.6, decay: 4 });
    },
  },
  {
    id: 'suave', name: 'Suave', description: 'baixo e abafado',
    play(start, isCapture) {
      tone(start, { volume: 0.25, fromFrequency: 240, toFrequency: 160, duration: 0.1 });
      if (isCapture) tone(start + 0.07, { volume: 0.22, fromFrequency: 200, toFrequency: 130, duration: 0.1 });
    },
  },
  {
    id: 'clique', name: 'Clique', description: 'curto e agudo',
    play(start, isCapture) {
      knock(start, { volume: 0.6, frequency: 3200, duration: 0.03, resonance: 2, decay: 8 });
      if (isCapture) knock(start + 0.04, { volume: 0.5, frequency: 2400, duration: 0.03, resonance: 2, decay: 8 });
    },
  },
  {
    id: 'bolha', name: 'Bolha', description: 'leve, tipo "pop"',
    play(start, isCapture) {
      tone(start, { volume: 0.3, fromFrequency: 700, toFrequency: 280, duration: 0.08 });
      if (isCapture) tone(start + 0.06, { volume: 0.28, fromFrequency: 900, toFrequency: 350, duration: 0.08 });
    },
  },
];

export function playMoveSound(isCapture) {
  if (!appearance.isSoundOn || !prepareAudio()) return;
  const sound = SOUNDS.find(({ id }) => id === appearance.soundId) || SOUNDS[0];
  sound.play(audioContext.currentTime + START_DELAY_SECONDS, isCapture);
}

/** O navegador só libera o áudio dentro de um toque do usuário. */
export function prepareAudio() {
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
  } catch (error) {
    return false;
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return true;
}

function knock(start, { volume, frequency, duration = 0.09, resonance = 1.2, decay = 6 }) {
  const source = audioContext.createBufferSource();
  source.buffer = createNoise(duration, decay);
  const filter = audioContext.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = resonance;
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start(start);
}

function createNoise(duration, decay) {
  const length = Math.floor(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
  return buffer;
}

function tone(start, { volume, fromFrequency, toFrequency, duration }) {
  const silence = 0.0001;
  const end = start + duration;
  const oscillator = audioContext.createOscillator();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(fromFrequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(toFrequency, end);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(silence, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(silence, end);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}
