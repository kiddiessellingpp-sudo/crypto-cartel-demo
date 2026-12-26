import { EFFECT_GAIN, LOOP_GAIN, STRAY_SOUNDS } from '../data/audio';
import type { MapDef } from '../data/types';
import { useSettings } from '../state/settings';
import { EFFECTS, LOOPS, roomImpulse, type EffectId, type LoopId } from './synth';

export interface Scene {
  /** Listener position on the ground plane. */
  x: number; y: number;
  rain: number;
  day: number;
  computerOn: boolean;
  /** Looking out of the window: outside sounds come closer. */
  atWindow: boolean;
  paused: boolean;
  /** Screen is black, e.g. asleep. */
  blackout: boolean;
}

interface Loop { gain: GainNode; pan: StereoPannerNode }
interface Point { x: number; y: number }

const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * Mixes the game's sound. Effects and ambience have their own volume; the
 * ambience passes through a lowpass, so sleeping and pausing muffle the world.
 */
export class AudioDirector {
  readonly context: AudioContext;
  readonly output: GainNode;
  private readonly effects: GainNode;
  private readonly ambience: GainNode;
  private readonly world: GainNode;
  private readonly muffle: BiquadFilterNode;
  private readonly reverb: ConvolverNode;
  private readonly bank = new Map<EffectId, AudioBuffer[]>();
  private readonly loops = new Map<LoopId, Loop>();
  private readonly strayAt = STRAY_SOUNDS.map((s) => s.every[0] * (0.4 + Math.random()));
  private listener: Point = { x: 0, y: 0 };
  private last = new Map<EffectId, number>();
  private readonly unsubscribe: () => void;

  /** Synthesises the whole sound bank. Returns null where Web Audio is missing. */
  static async create(onProgress: (f: number) => void): Promise<AudioDirector | null> {
    try {
      const d = new AudioDirector();
      await d.synthesise(onProgress);
      return d;
    } catch (e) {
      console.warn('Sound is unavailable', e);
      return null;
    }
  }

  private constructor() {
    const c = (this.context = new AudioContext({ latencyHint: 'interactive' }));
    const gain = (to: AudioNode, value = 1) => { const g = c.createGain(); g.gain.value = value; g.connect(to); return g; };
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 8;
    limiter.connect(c.destination);
    this.output = gain(limiter, 0);
    this.world = gain(this.output);
    this.effects = gain(this.world);
    this.muffle = c.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;
    this.muffle.connect(this.world);
    this.ambience = gain(this.muffle);
    this.reverb = c.createConvolver();
    this.reverb.normalize = false;
    this.reverb.connect(this.effects);

    // Browsers keep audio silent until the player presses something.
    window.addEventListener('keydown', this.unlock);
    window.addEventListener('pointerdown', this.unlock);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.applySettings();
    this.unsubscribe = useSettings.subscribe(() => this.applySettings());
  }

  private readonly unlock = () => {
    if (this.context.state === 'suspended' && !document.hidden) void this.context.resume();
  };

  private readonly onVisibility = () => {
    if (document.hidden) void this.context.suspend();
    else void this.context.resume();
  };

  private applySettings(): void {
    const s = useSettings.getState();
    // Squared, so the sliders feel even to the ear.
    this.glide(this.output.gain, s.muted ? 0 : s.master ** 2, 0.03);
    this.glide(this.effects.gain, s.effects ** 2, 0.03);
    this.glide(this.ambience.gain, s.ambience ** 2, 0.03);
  }

  private glide(p: AudioParam, value: number, time: number): void {
    p.setTargetAtTime(value, this.context.currentTime, time);
  }

  private buffer(channels: Float32Array[]): AudioBuffer {
    const b = this.context.createBuffer(channels.length, channels[0].length, this.context.sampleRate);
    channels.forEach((d, i) => b.getChannelData(i).set(d));
    return b;
  }

  private async synthesise(onProgress: (f: number) => void): Promise<void> {
    const rate = this.context.sampleRate;
    const effects = Object.keys(EFFECTS) as EffectId[];
    const loops = Object.keys(LOOPS) as LoopId[];
    const total = effects.length + loops.length;
    let done = 0;
    const step = async () => { onProgress(++done / total); await nextTask(); };
    this.reverb.buffer = this.buffer([roomImpulse(rate, 41), roomImpulse(rate, 42)]);
    for (const id of effects) {
      this.bank.set(id, EFFECTS[id](rate).map((s) => this.buffer([s])));
      await step();
    }
    for (const id of loops) {
      const source = this.context.createBufferSource();
      source.buffer = this.buffer(LOOPS[id](rate));
      source.loop = true;
      const gain = this.context.createGain();
      gain.gain.value = 0;
      const pan = this.context.createStereoPanner();
      source.connect(gain).connect(pan).connect(this.ambience);
      source.start();
      this.loops.set(id, { gain, pan });
      await step();
    }
  }

  /** Distance falloff and stereo position, as seen on screen. */
  private place(p: Point): { gain: number; pan: number } {
    const dx = p.x - this.listener.x, dy = p.y - this.listener.y;
    const d = Math.hypot(dx, dy);
    return { gain: 1 / (1 + (d / 2.2) ** 2), pan: Math.max(-0.75, Math.min(0.75, (dx - dy) / 7)) };
  }

  /** Plays an effect, optionally from a place in the room. */
  play(id: EffectId, o: { at?: Point; gain?: number; dry?: boolean } = {}): void {
    if (this.context.state !== 'running') return;
    const bank = this.bank.get(id);
    if (!bank) return;
    // Never the same take twice in a row.
    let i = Math.floor(Math.random() * bank.length);
    if (bank.length > 1 && i === this.last.get(id)) i = (i + 1) % bank.length;
    this.last.set(id, i);
    const c = this.context;
    const source = c.createBufferSource();
    source.buffer = bank[i];
    if (bank.length > 1) source.playbackRate.value = 0.94 + Math.random() * 0.12;
    const { gain, pan } = o.at ? this.place(o.at) : { gain: 1, pan: 0 };
    const g = c.createGain();
    g.gain.value = EFFECT_GAIN[id] * gain * (o.gain ?? 1);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    source.connect(g).connect(p);
    // Interface sounds bypass the room, so they stay clear while it is muffled.
    p.connect(o.dry ? this.output : this.effects);
    if (!o.dry) p.connect(this.reverb);
    source.onended = () => { source.disconnect(); g.disconnect(); p.disconnect(); };
    source.start();
  }

  update(dt: number, map: MapDef, s: Scene): void {
    this.listener = { x: s.x, y: s.y };
    const find = (model: string): Point => map.objects.find((o) => o.model === model) ?? this.listener;
    const set = (id: LoopId, level: number, from: Point, floor: number) => {
      const l = this.loops.get(id);
      if (!l) return;
      const { gain, pan } = this.place(from);
      this.glide(l.gain.gain, LOOP_GAIN[id] * level * (floor + (1 - floor) * gain), 0.12);
      this.glide(l.pan.pan, pan * (1 - floor * 0.5), 0.12);
    };
    const window = find('windowFrame');
    const outside = s.atWindow ? 1.45 : 1;
    // `floor` is how much of a sound is heard everywhere in the flat.
    set('rain', s.rain * outside, window, 0.3);
    set('city', (0.55 + 0.45 * s.day) * outside, window, 0.45);
    set('fan', s.computerOn ? 1 : 0, find('pcTower'), 0.05);
    set('fridgeHum', 1, find('fridge'), 0.04);

    const quiet = s.paused || s.blackout;
    this.glide(this.muffle.frequency, quiet ? 480 : 18000, quiet ? 0.12 : 0.2);
    this.glide(this.world.gain, s.paused ? 0.45 : 1, 0.12);
    if (quiet) return;
    STRAY_SOUNDS.forEach((stray, i) => {
      this.strayAt[i] -= dt;
      if (this.strayAt[i] > 0) return;
      this.strayAt[i] = stray.every[0] + Math.random() * (stray.every[1] - stray.every[0]);
      this.play(stray.sound, { at: find(stray.from) });
    });
  }

  dispose(): void {
    this.unsubscribe();
    window.removeEventListener('keydown', this.unlock);
    window.removeEventListener('pointerdown', this.unlock);
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.context.close();
  }
}
