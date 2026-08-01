import { assetPath } from "../../utils/assetPath";
const oggSource = assetPath("/audio/effects/bingo_mixed_adults.ogg");
const wavSource = assetPath("/audio/effects/bingo_mixed_adults.wav");

let oggAudio: HTMLAudioElement | undefined;
let wavAudio: HTMLAudioElement | undefined;
let activeAudio: HTMLAudioElement | undefined;

const createAudio = (source: string) => {
  const audio = new Audio(source);
  audio.preload = "auto";
  return audio;
};

const getOggAudio = () => (oggAudio ??= createAudio(oggSource));
const getWavAudio = () => (wavAudio ??= createAudio(wavSource));

const resetAudio = (audio: HTMLAudioElement) => {
  audio.pause();
  audio.currentTime = 0;
};

const setVolume = (audio: HTMLAudioElement, volume: number) => {
  audio.volume = Math.min(1, Math.max(0, volume));
};

export const preloadBingoCelebration = () => {
  for (const audio of [getOggAudio(), getWavAudio()]) {
    try {
      audio.load();
    } catch {
      // Preloading is best-effort and must not affect the game flow.
    }
  }
};

export const stopBingoCelebration = () => {
  if (activeAudio) resetAudio(activeAudio);
  activeAudio = undefined;
};

export const playBingoCelebration = async (volume: number): Promise<void> => {
  stopBingoCelebration();
  const ogg = getOggAudio();
  const wav = getWavAudio();
  const preferred = ogg.canPlayType("audio/ogg; codecs=vorbis") ? ogg : wav;

  const play = async (audio: HTMLAudioElement) => {
    setVolume(audio, volume);
    audio.currentTime = 0;
    activeAudio = audio;
    await audio.play();
  };

  try {
    await play(preferred);
  } catch {
    if (preferred === wav) return;

    try {
      await play(wav);
    } catch {
      // Autoplay policy and unsupported media must never break a Bingo round.
    }
  }
};
