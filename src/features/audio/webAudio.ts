export type AudioTheme = "orbital" | "mecha" | "crystal" | "dream";
const notes: Record<AudioTheme, number[]> = {
  orbital: [220, 277, 330, 440],
  mecha: [110, 147, 165, 196],
  crystal: [262, 330, 392, 523],
  dream: [196, 247, 294, 370],
};
export class WebAudioScene {
  private context?: AudioContext;
  private timer?: number;
  private master?: GainNode;
  private theme: AudioTheme = "orbital";
  async start(theme: AudioTheme): Promise<boolean> {
    try {
      this.theme = theme;
      this.context ??= new AudioContext();
      await this.context.resume();
      if (this.timer) return true;
      this.master = this.context.createGain();
      this.master.gain.value = 0.035;
      this.master.connect(this.context.destination);
      let step = 0;
      const play = () => {
        if (!this.context || !this.master) return;
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type =
          theme === "mecha"
            ? "square"
            : theme === "crystal"
              ? "sine"
              : "triangle";
        oscillator.frequency.value =
          notes[this.theme][step % notes[this.theme].length];
        gain.gain.setValueAtTime(0.0001, this.context.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.08,
          this.context.currentTime + 0.04,
        );
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          this.context.currentTime + 0.75,
        );
        oscillator.connect(gain).connect(this.master);
        oscillator.start();
        oscillator.stop(this.context.currentTime + 0.8);
        step += 1;
      };
      play();
      this.timer = window.setInterval(play, 1100);
      return true;
    } catch {
      this.stop();
      return false;
    }
  }
  stop(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
    this.master?.disconnect();
    this.master = undefined;
  }
  feedback(theme: AudioTheme, volume = 1): void {
    try {
      if (!this.context || volume <= 0) return;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = theme === "mecha" ? "square" : "triangle";
      oscillator.frequency.value = notes[theme][1];
      gain.gain.setValueAtTime(0.0001, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.09 * Math.min(1, volume),
        this.context.currentTime + 0.02,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        this.context.currentTime + 0.18,
      );
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start();
      oscillator.stop(this.context.currentTime + 0.2);
    } catch {
      /* feedback is optional */
    }
  }
}
export const audioScene = new WebAudioScene();
