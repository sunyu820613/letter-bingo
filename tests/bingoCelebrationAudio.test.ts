import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class AudioMock {
  static instances: AudioMock[] = [];
  static oggSupported = true;
  static oggRejects = false;
  src: string;
  preload = "";
  volume = 1;
  currentTime = 0;
  pause = vi.fn();
  load = vi.fn();
  play = vi.fn(async () => {
    if (this.src.endsWith(".ogg") && AudioMock.oggRejects)
      throw new Error("OGG failed");
  });

  constructor(src: string) {
    this.src = src;
    AudioMock.instances.push(this);
  }

  canPlayType = () => (AudioMock.oggSupported ? "probably" : "");
}

describe("Bingo celebration audio", () => {
  beforeEach(() => {
    vi.resetModules();
    AudioMock.instances = [];
    AudioMock.oggSupported = true;
    AudioMock.oggRejects = false;
    vi.stubGlobal("Audio", AudioMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("preloads singletons and prefers OGG Vorbis", async () => {
    const { playBingoCelebration, preloadBingoCelebration } =
      await import("../src/features/audio/bingoCelebrationAudio");

    preloadBingoCelebration();
    await playBingoCelebration(0.4);
    await playBingoCelebration(2);

    const ogg = AudioMock.instances.find((audio) => audio.src.endsWith(".ogg"));
    const wav = AudioMock.instances.find((audio) => audio.src.endsWith(".wav"));
    expect(ogg?.load).toHaveBeenCalledOnce();
    expect(wav?.load).toHaveBeenCalledOnce();
    expect(ogg?.play).toHaveBeenCalledTimes(2);
    expect(wav?.play).not.toHaveBeenCalled();
    expect(ogg?.volume).toBe(1);
    expect(ogg?.pause).toHaveBeenCalled();
  });

  it("falls back to WAV when OGG cannot play", async () => {
    AudioMock.oggRejects = true;
    const { playBingoCelebration } =
      await import("../src/features/audio/bingoCelebrationAudio");

    await playBingoCelebration(0.65);

    const ogg = AudioMock.instances.find((audio) => audio.src.endsWith(".ogg"));
    const wav = AudioMock.instances.find((audio) => audio.src.endsWith(".wav"));
    expect(ogg?.play).toHaveBeenCalledOnce();
    expect(wav?.play).toHaveBeenCalledOnce();
    expect(wav?.volume).toBe(0.65);
  });

  it("uses WAV directly when OGG Vorbis is unsupported", async () => {
    AudioMock.oggSupported = false;
    const { playBingoCelebration } =
      await import("../src/features/audio/bingoCelebrationAudio");

    await playBingoCelebration(0.5);

    const ogg = AudioMock.instances.find((audio) => audio.src.endsWith(".ogg"));
    const wav = AudioMock.instances.find((audio) => audio.src.endsWith(".wav"));
    expect(ogg?.play).not.toHaveBeenCalled();
    expect(wav?.play).toHaveBeenCalledOnce();
  });
});
