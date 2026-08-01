export type AudioTheme = "orbital" | "mecha" | "crystal" | "dream";

const NOTE = {
  A1: 55.00, As1: 58.27, B1: 61.74,
  C2: 65.41, Cs2: 69.30, D2: 73.42, Ds2: 77.78, E2: 82.41,
  F2: 87.31, Fs2: 92.50, G2: 98.00, Gs2: 103.83, A2: 110.00,
  As2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, E3: 164.81,
  F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00,
  As3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63,
  F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00,
  As4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25,
  F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00,
  As5: 932.33, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66,
};

type Chord = number[];

type ThemeMusic = {
  chords: Chord[];
  chordDuration: number;
  bassNotes: number[];
  padOsc: OscillatorType;
  padVolume: number;
  filterFreq: number;
  filterQ: number;
  delayTime: number;
  delayFeedback: number;
};

const themeMusic: Record<AudioTheme, ThemeMusic> = {
  orbital: {
    chords: [
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4],
      [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4],
      [NOTE.F3, NOTE.A3, NOTE.C4, NOTE.E4],
      [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.F4],
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4],
      [NOTE.F3, NOTE.A3, NOTE.C4, NOTE.E4],
      [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.F4],
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
    ],
    chordDuration: 1600,
    bassNotes: [NOTE.C3, NOTE.A2, NOTE.F2, NOTE.G2, NOTE.C3, NOTE.F2, NOTE.G2, NOTE.C3],
    padOsc: "triangle",
    padVolume: 0.08,
    filterFreq: 600,
    filterQ: 1,
    delayTime: 0.38,
    delayFeedback: 0.28,
  },
  mecha: {
    chords: [
      [NOTE.D3, NOTE.Fs3, NOTE.A3],
      [NOTE.D3, NOTE.Fs3, NOTE.A3],
      [NOTE.E3, NOTE.G3, NOTE.B3],
      [NOTE.E3, NOTE.G3, NOTE.B3],
      [NOTE.C3, NOTE.E3, NOTE.G3],
      [NOTE.C3, NOTE.E3, NOTE.G3],
      [NOTE.A2, NOTE.C3, NOTE.E3],
      [NOTE.A2, NOTE.C3, NOTE.E3],
    ],
    chordDuration: 1200,
    bassNotes: [NOTE.D2, NOTE.D2, NOTE.E2, NOTE.E2, NOTE.C2, NOTE.C2, NOTE.A1, NOTE.A1],
    padOsc: "sawtooth",
    padVolume: 0.06,
    filterFreq: 300,
    filterQ: 3,
    delayTime: 0.15,
    delayFeedback: 0.12,
  },
  crystal: {
    chords: [
      [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.Fs5],
      [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.G5],
      [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5],
      [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.F5],
      [NOTE.E4, NOTE.G4, NOTE.B4, NOTE.D5],
      [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.G5],
      [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.C6],
      [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.G5],
    ],
    chordDuration: 1800,
    bassNotes: [NOTE.G3, NOTE.A3, NOTE.F3, NOTE.G3, NOTE.E3, NOTE.A3, NOTE.D4, NOTE.G3],
    padOsc: "sine",
    padVolume: 0.06,
    filterFreq: 1200,
    filterQ: 0.5,
    delayTime: 0.32,
    delayFeedback: 0.25,
  },
  dream: {
    chords: [
      [NOTE.C4, NOTE.E4, NOTE.G4],
      [NOTE.A3, NOTE.C4, NOTE.E4],
      [NOTE.F3, NOTE.A3, NOTE.C4],
      [NOTE.G3, NOTE.B3, NOTE.D4],
      [NOTE.E4, NOTE.G4, NOTE.B4],
      [NOTE.F4, NOTE.A4, NOTE.C5],
      [NOTE.G4, NOTE.B4, NOTE.D5],
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
    ],
    chordDuration: 2000,
    bassNotes: [NOTE.C3, NOTE.A2, NOTE.F2, NOTE.G2, NOTE.C3, NOTE.F2, NOTE.G2, NOTE.C3],
    padOsc: "triangle",
    padVolume: 0.07,
    filterFreq: 500,
    filterQ: 1.5,
    delayTime: 0.42,
    delayFeedback: 0.35,
  },
};

export class WebAudioScene {
  private context?: AudioContext;
  private master?: GainNode;
  private delayNode?: DelayNode;
  private delayFeedbackNode?: GainNode;
  private filterNode?: BiquadFilterNode;
  private theme: AudioTheme = "orbital";
  private chordTimer?: ReturnType<typeof setTimeout>;
  private activeOscillators: OscillatorNode[] = [];
  private chordIndex = 0;

  async start(theme: AudioTheme): Promise<boolean> {
    try {
      this.theme = theme;
      this.context ??= new AudioContext();
      await this.context.resume();
      if (this.chordTimer) return true;

      this.master = this.context.createGain();
      this.master.gain.value = 0.30;
      this.master.connect(this.context.destination);

      this.filterNode = this.context.createBiquadFilter();
      this.filterNode.type = "lowpass";
      this.filterNode.frequency.value = themeMusic[theme].filterFreq;
      this.filterNode.Q.value = themeMusic[theme].filterQ;
      this.filterNode.connect(this.master);

      this.delayNode = this.context.createDelay(1.0);
      this.delayNode.delayTime.value = themeMusic[theme].delayTime;
      this.delayFeedbackNode = this.context.createGain();
      this.delayFeedbackNode.gain.value = themeMusic[theme].delayFeedback;
      this.delayNode.connect(this.delayFeedbackNode);
      this.delayFeedbackNode.connect(this.delayNode);
      this.delayNode.connect(this.master);

      this.chordIndex = 0;
      this.scheduleNextChord();

      return true;
    } catch {
      this.stop();
      return false;
    }
  }

  private scheduleNextChord(): void {
    const music = themeMusic[this.theme];
    const idx = this.chordIndex % music.chords.length;

    this.stopActiveOscillators();

    const now = this.context!.currentTime;
    const chord = music.chords[idx];
    const bassNote = music.bassNotes[idx];
    const vol = music.padVolume;

    // Play pad chord with warmth (detuned layer)
    for (const freq of chord) {
      const osc = this.context!.createOscillator();
      const gain = this.context!.createGain();
      osc.type = music.padOsc;
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.2);
      gain.gain.setValueAtTime(vol * 0.6, now + music.chordDuration / 1000 * 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + music.chordDuration / 1000);

      osc.connect(gain).connect(this.filterNode!);

      const delaySend = this.context!.createGain();
      delaySend.gain.value = 0.25;
      gain.connect(delaySend).connect(this.delayNode!);

      osc.start(now);
      osc.stop(now + music.chordDuration / 1000 + 0.1);
      this.activeOscillators.push(osc);

      // Detuned layer for warmth (skip very low notes)
      if (freq > 200) {
        const osc2 = this.context!.createOscillator();
        const gain2 = this.context!.createGain();
        osc2.type = music.padOsc;
        osc2.frequency.value = freq * 1.002;
        gain2.gain.setValueAtTime(0.0001, now);
        gain2.gain.exponentialRampToValueAtTime(vol * 0.5, now + 0.15);
        gain2.gain.exponentialRampToValueAtTime(vol * 0.25, now + music.chordDuration / 1000 * 0.5);
        gain2.gain.exponentialRampToValueAtTime(0.0001, now + music.chordDuration / 1000);
        osc2.connect(gain2).connect(this.filterNode!);

        const delaySend2 = this.context!.createGain();
        delaySend2.gain.value = 0.2;
        gain2.connect(delaySend2).connect(this.delayNode!);

        osc2.start(now);
        osc2.stop(now + music.chordDuration / 1000 + 0.1);
        this.activeOscillators.push(osc2);
      }
    }

    // Play bass note
    if (bassNote) {
      const bass = this.context!.createOscillator();
      const bassGain = this.context!.createGain();
      bass.type = this.theme === "mecha" ? "square" : "triangle";
      bass.frequency.value = bassNote;

      const bassVol = vol * 1.2;
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.exponentialRampToValueAtTime(bassVol, now + 0.03);
      bassGain.gain.setValueAtTime(bassVol * 0.5, now + music.chordDuration / 1000 * 0.4);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + music.chordDuration / 1000 * 0.7);
      bass.connect(bassGain).connect(this.filterNode!);
      bass.start(now);
      bass.stop(now + music.chordDuration / 1000 + 0.05);
      this.activeOscillators.push(bass);

      // Sub bass
      const sub = this.context!.createOscillator();
      const subGain = this.context!.createGain();
      sub.type = "sine";
      sub.frequency.value = bassNote * 0.5;
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(vol * 0.4, now + 0.05);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + music.chordDuration / 1000 * 0.6);
      sub.connect(subGain).connect(this.filterNode!);
      sub.start(now);
      sub.stop(now + music.chordDuration / 1000 + 0.05);
      this.activeOscillators.push(sub);
    }

    this.chordIndex++;
    this.chordTimer = setTimeout(() => this.scheduleNextChord(), music.chordDuration);
  }

  private stopActiveOscillators(): void {
    for (const osc of this.activeOscillators) {
      try { osc.stop(); } catch { /* already stopped */ }
      try { osc.disconnect(); } catch { /* already disconnected */ }
    }
    this.activeOscillators = [];
  }

  stop(): void {
    if (this.chordTimer) {
      clearTimeout(this.chordTimer);
      this.chordTimer = undefined;
    }
    this.stopActiveOscillators();
    if (this.delayFeedbackNode) {
      this.delayFeedbackNode.gain.value = 0;
    }
    this.delayNode?.disconnect();
    this.delayFeedbackNode?.disconnect();
    this.filterNode?.disconnect();
    this.master?.disconnect();
    this.master = undefined;
    this.filterNode = undefined;
    this.delayNode = undefined;
    this.delayFeedbackNode = undefined;
  }

  feedback(theme: AudioTheme, volume = 1): void {
    try {
      if (!this.context || volume <= 0) return;
      const now = this.context.currentTime;

      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = theme === "mecha" ? "triangle" : "sine";
      osc.frequency.value = theme === "crystal" ? 880 : 660;

      const osc2 = this.context.createOscillator();
      const gain2 = this.context.createGain();
      osc2.type = "sine";
      osc2.frequency.value = theme === "crystal" ? 1108.73 : 783.99;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08 * volume, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

      gain2.gain.setValueAtTime(0.0001, now);
      gain2.gain.exponentialRampToValueAtTime(0.04 * volume, now + 0.005);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.connect(gain).connect(this.context.destination);
      osc2.connect(gain2).connect(this.context.destination);
      osc.start(now);
      osc.stop(now + 0.18);
      osc2.start(now);
      osc2.stop(now + 0.15);
    } catch {
      /* feedback is optional */
    }
  }
}

export const audioScene = new WebAudioScene();


