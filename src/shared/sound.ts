export type SoundName = "open" | "close" | "navigate" | "save";

type Note = { frequency: number; overtone: number; delay: number };

// Estilo "Madera" elegido por el usuario (D-048): toques secos, sin archivos de audio.
const SOUNDS: Record<SoundName, readonly Note[]> = {
  open: [
    { frequency: 330, overtone: 924, delay: 0.02 },
    { frequency: 440, overtone: 1232, delay: 0.075 },
  ],
  close: [
    { frequency: 440, overtone: 1232, delay: 0.02 },
    { frequency: 330, overtone: 924, delay: 0.075 },
  ],
  navigate: [{ frequency: 392, overtone: 1097.6, delay: 0.02 }],
  save: [
    { frequency: 392, overtone: 1097.6, delay: 0.02 },
    { frequency: 587, overtone: 1643.6, delay: 0.075 },
  ],
};
const NOTE_VOLUME = 0.5;
const OVERTONE_VOLUME = 0.06;
const SILENCE = 0.0001;
const ATTACK_SECONDS = 0.002;
const NOTE_SECONDS = 0.09;
const FILTER_HZ = 2200;

let enabled = false;
let context: AudioContext | null = null;

export function setSoundOutput(value: boolean): void {
  enabled = value;
}

function playTone(
  audio: AudioContext,
  frequency: number,
  delay: number,
  volume: number,
): void {
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();

  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  filter.type = "lowpass";
  filter.frequency.value = FILTER_HZ;
  gain.gain.setValueAtTime(SILENCE, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + ATTACK_SECONDS);
  gain.gain.exponentialRampToValueAtTime(SILENCE, start + NOTE_SECONDS);
  oscillator.connect(filter).connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + NOTE_SECONDS);
}

/** Un fallo de audio nunca interrumpe la acción que lo disparó. */
export async function playSound(name: SoundName): Promise<void> {
  if (!enabled) {
    return;
  }

  try {
    context ??= new AudioContext();
    if (context.state !== "running") {
      await context.resume();
    }
    for (const note of SOUNDS[name]) {
      playTone(context, note.frequency, note.delay, NOTE_VOLUME);
      playTone(context, note.overtone, note.delay, OVERTONE_VOLUME);
    }
  } catch {
    // Sin dispositivo de audio, la aplicación sigue en silencio.
  }
}
