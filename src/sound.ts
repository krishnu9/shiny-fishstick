/** Small synthesised sounds, so the prototype needs no audio files. */
export class Sound {
  on = true;
  private ctx: AudioContext | null = null;
  private squeezeGain: GainNode | null = null;

  /** Browsers only allow sound after a tap or key press. */
  unlock(): void {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try { this.ctx = new AudioContext(); } catch { /* the game plays fine without sound */ }
  }

  private note(freq: number, to: number, length: number, volume: number, type: OscillatorType = 'sine', delay = 0): void {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + delay, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  /** A soft hiss while the line is being drawn. */
  squeeze(active: boolean): void {
    if (!this.ctx) return;
    if (!this.squeezeGain) {
      const { ctx } = this, buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      this.squeezeGain = ctx.createGain();
      this.squeezeGain.gain.value = 0;
      noise.buffer = buffer;
      noise.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      noise.connect(filter).connect(this.squeezeGain).connect(ctx.destination);
      noise.start();
    }
    this.squeezeGain.gain.setTargetAtTime(active && this.on ? 0.05 : 0, this.ctx.currentTime, 0.03);
  }

  set(): void { this.note(260, 120, 0.16, 0.22, 'triangle'); }
  warn(): void { this.note(760, 740, 0.1, 0.09, 'square'); this.note(760, 740, 0.1, 0.09, 'square', 0.16); }
  drop(): void { [880, 1175, 1568].forEach((f, i) => this.note(f, f, 0.16, 0.13, 'sine', i * 0.07)); }
  lose(): void { this.note(420, 90, 0.42, 0.2, 'sawtooth'); }
  win(): void { [523, 659, 784, 1047].forEach((f, i) => this.note(f, f * 1.01, 0.22, 0.15, 'triangle', i * 0.09)); }
}
