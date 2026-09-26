export class AudioBus {
  private ctx: AudioContext | null = null;
  private lastCoin = 0;
  enabled = true;

  resume(): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (ctx.state === "suspended") void ctx.resume();
  }

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (ctx.state === "suspended") return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  click(): void {
    this.tone(520, 0.06, "triangle", 0.03);
  }

  build(): void {
    this.tone(392, 0.08, "triangle", 0.04);
    this.tone(523, 0.12, "triangle", 0.04, 0.07);
  }

  coin(): void {
    const now = performance.now();
    if (now - this.lastCoin < 140) return;
    this.lastCoin = now;
    this.tone(880, 0.05, "square", 0.02);
  }

  upgrade(): void {
    this.tone(440, 0.07, "triangle", 0.04);
    this.tone(554, 0.08, "triangle", 0.04, 0.06);
    this.tone(659, 0.12, "triangle", 0.04, 0.12);
  }

  unlock(): void {
    this.tone(349, 0.1, "triangle", 0.05);
    this.tone(440, 0.1, "triangle", 0.05, 0.08);
    this.tone(523, 0.16, "triangle", 0.05, 0.16);
  }

  merge(): void {
    this.tone(660, 0.07, "sine", 0.04);
    this.tone(880, 0.1, "sine", 0.04, 0.06);
  }

  fail(): void {
    this.tone(196, 0.12, "sawtooth", 0.02);
  }

  level(): void {
    this.tone(523, 0.08, "triangle", 0.04);
    this.tone(659, 0.08, "triangle", 0.04, 0.07);
    this.tone(784, 0.14, "triangle", 0.045, 0.14);
  }
}
