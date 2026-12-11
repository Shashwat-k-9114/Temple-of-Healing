/**
 * Procedurally generated soundscapes (WebAudio). Original, license-free, tiny.
 * Nothing here starts without an explicit user gesture.
 */
export type Soundscape = "drone" | "water" | "night" | "birds" | "rain" | "forest";

function noiseBuffer(ctx: AudioContext, kind: "white" | "pink" | "brown", seconds = 4): AudioBuffer {
  const len = ctx.sampleRate * seconds;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "white") d[i] = w * 0.5;
    else if (kind === "pink") {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
  }
  return buf;
}

export class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private timers: number[] = [];
  private _volume = 0.5;

  get running() {
    return this.ctx?.state === "running";
  }

  private ensure() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx!;
  }

  setVolume(v: number) {
    this._volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v * 0.6, this.ctx.currentTime, 0.4);
  }

  async start(kind: Soundscape) {
    const ctx = this.ensure();
    await ctx.resume();
    this.stopSources();
    const out = this.master!;
    const loopNoise = (k: "white" | "pink" | "brown", filterType: BiquadFilterType, freq: number, gain: number, lfoRate = 0, lfoDepth = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, k);
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(f).connect(g).connect(out);
      if (lfoRate) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = lfoRate;
        lg.gain.value = lfoDepth;
        lfo.connect(lg).connect(g.gain);
        lfo.start();
        this.nodes.push(lfo);
      }
      src.start();
      this.nodes.push(src);
    };
    const tone = (freq: number, gain: number, type: OscillatorType = "sine") => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 900;
      o.connect(f).connect(g).connect(out);
      o.start();
      this.nodes.push(o);
    };

    switch (kind) {
      case "drone":
        tone(110, 0.05);
        tone(164.8, 0.03);
        tone(220.4, 0.015, "triangle");
        loopNoise("brown", "lowpass", 300, 0.08);
        break;
      case "water":
        loopNoise("pink", "bandpass", 900, 0.18, 0.13, 0.08);
        loopNoise("brown", "lowpass", 400, 0.12);
        break;
      case "night":
        loopNoise("brown", "lowpass", 260, 0.2);
        this.chirps(3800, 0.012, 2200, 5200);
        break;
      case "birds":
        loopNoise("pink", "highpass", 2500, 0.03);
        this.chirps(3200, 0.02, 1800, 6000);
        break;
      case "rain":
        loopNoise("white", "highpass", 1400, 0.09);
        loopNoise("pink", "lowpass", 1200, 0.12, 0.07, 0.04);
        break;
      case "forest":
      default:
        loopNoise("pink", "bandpass", 500, 0.16, 0.06, 0.1);
        loopNoise("brown", "lowpass", 200, 0.1);
        break;
    }
    this.setVolume(this._volume);
  }

  private chirps(freq: number, gain: number, minGap: number, maxGap: number) {
    const ctx = this.ctx!;
    const schedule = () => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime;
      const f = freq * (0.85 + Math.random() * 0.3);
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.08);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 0.2);
      this.timers.push(window.setTimeout(schedule, minGap + Math.random() * (maxGap - minGap)));
    };
    this.timers.push(window.setTimeout(schedule, minGap));
  }

  /** A soft synthesised temple bell (inharmonic partials, long decay). */
  bell(volume = 0.5) {
    const ctx = this.ensure();
    if (ctx.state !== "running") return;
    const t = ctx.currentTime;
    [
      [528, 1],
      [1188, 0.45],
      [1607, 0.25],
      [2402, 0.12],
    ].forEach(([f, a]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12 * a * volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 / (1 + a));
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 5);
    });
  }

  private stopSources() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.nodes.forEach((n) => {
      try {
        (n as AudioScheduledSourceNode).stop?.();
      } catch {
        /* already stopped */
      }
      n.disconnect();
    });
    this.nodes = [];
  }

  async pause() {
    await this.ctx?.suspend();
  }
  async resume() {
    await this.ctx?.resume();
  }

  async stop() {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    await new Promise((r) => setTimeout(r, 400));
    this.stopSources();
  }

  async dispose() {
    this.stopSources();
    await this.ctx?.close();
    this.ctx = null;
  }
}
