import Phaser from 'phaser';
import { PLAYER_LOOK } from '../art/character';
import type { AudioDirector } from '../audio/AudioDirector';
import type { EffectId, Surface } from '../audio/synth';
import { DEFAULT_KEYBINDINGS } from '../config/keybindings';
import { PLAYER } from '../config/player';
import { TIME } from '../config/time';
import { VIEW } from '../config/view';
import { minutesUntil } from '../core/clock';
import type { Bounds, Collider } from '../core/collision';
import { Input } from '../core/input';
import { pickInteraction } from '../core/interaction';
import { inputToGround, project } from '../core/iso';
import { PlayerBody } from '../core/player';
import { Spring } from '../core/spring';
import { buildColliders, mapBounds, surfaceAt } from '../core/world';
import type { InteractionDef } from '../data/types';
import { ActorStage } from '../render/ActorStage';
import { ActorView } from '../render/ActorView';
import { Lighting } from '../render/lighting';
import { RoomView, type RoomAssets } from '../render/RoomView';
import { useSettings } from '../state/settings';
import { useGame } from '../state/store';

export interface WorldData { room: RoomAssets; audio: AudioDirector | null }

const STEP_SOUND: Record<Surface, EffectId> = { planks: 'stepPlanks', lino: 'stepLino', tile: 'stepTile', rug: 'stepRug' };

interface Look { x: number; y: number; zoom: number }

/** Runs the walkable world: input, simulation, camera and interactions. */
export class WorldScene extends Phaser.Scene {
  private controls!: Input;
  private player!: PlayerBody;
  private lighting!: Lighting;
  private room!: RoomView;
  private audio: AudioDirector | null = null;
  private stage!: ActorStage;
  private actor!: ActorView;
  private actorFade = 1;
  private pending: Phaser.Time.TimerEvent | null = null;
  private colliders: Collider[] = [];
  private bounds!: Bounds;
  private overlay!: Phaser.GameObjects.Graphics;
  private readonly camX = new Spring(0);
  private readonly camY = new Spring(0);
  private readonly camZoom = new Spring(VIEW.zoom.initial);
  private zoomTarget: number = VIEW.zoom.initial;
  private look: Look | null = null;
  private focus: InteractionDef | null = null;
  private seconds = 0;
  private time_ = 0;
  private busy = false;
  private wokeAt = -Infinity;
  private readonly lineIndex = new Map<string, number>();

  constructor() { super('world'); }

  create(data: WorldData): void {
    try {
      this.audio = data.audio;
      this.build(data.room);
    } catch (e) {
      console.error(e);
      this.scene.pause();
      useGame.getState().fail(e instanceof Error ? e.message : String(e));
    }
  }

  private build(assets: RoomAssets): void {
    const { map, lights, time } = useGame.getState();
    this.time_ = time;
    this.colliders = buildColliders(map);
    this.bounds = mapBounds(map);
    this.player = new PlayerBody(map.spawn);
    this.lighting = new Lighting(map, lights);
    this.room = new RoomView(this, map, this.lighting, assets, lights.monitor);
    // Enough texels for the closest zoom on this display.
    const closest = VIEW.ppm * VIEW.zoom.max * Math.max(0.55, this.scale.height / 1080) * 1.05;
    this.stage = new ActorStage(this, 1, Math.min(560, Math.max(280, closest)));
    this.actor = new ActorView(this, this.stage, this.lighting, 0, assets, PLAYER_LOOK);
    this.overlay = this.add.graphics().setDepth(1000).setVisible(false);

    this.controls = new Input(DEFAULT_KEYBINDINGS);
    this.controls.onPress('pause', () => {
      const { phase, setPaused } = useGame.getState();
      setPaused(phase === 'playing');
    });
    this.controls.onPress('interact', () => this.interact());
    this.controls.onPress('zoomIn', () => this.zoomBy(VIEW.zoom.step));
    this.controls.onPress('zoomOut', () => this.zoomBy(1 / VIEW.zoom.step));
    this.controls.onPress('mute', () => { const a = useSettings.getState(); a.set({ muted: !a.muted }); });
    this.controls.onPress('debug', () => this.toggleDebug());
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      // Proportional, so trackpads and free-spinning wheels zoom gently.
      this.zoomBy(Math.pow(VIEW.zoom.step, -Phaser.Math.Clamp(dy, -120, 120) / 100));
    });
    const hidden = () => { if (document.hidden) useGame.getState().setPaused(true); };
    document.addEventListener('visibilitychange', hidden);
    const unsubscribe = useGame.subscribe((s, prev) => {
      if (s.phase !== prev.phase) {
        this.time.paused = s.phase === 'paused';
        if (prev.phase !== 'loading') this.audio?.play('tick', { dry: true });
      }
      if (s.resets !== prev.resets) this.respawn(s.time);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.stage.dispose();
      this.audio?.dispose();
      document.removeEventListener('visibilitychange', hidden);
      unsubscribe();
    });

    this.snapCamera();
    this.step(0);
    useGame.getState().begin();
    if (import.meta.env.DEV) (window as unknown as { __world: WorldScene }).__world = this;
  }

  private respawn(time: number): void {
    this.time_ = time;
    this.player = new PlayerBody(useGame.getState().map.spawn);
    this.pending?.remove();
    this.pending = null;
    this.wokeAt = -Infinity;
    this.look = null;
    this.busy = false;
    this.zoomTarget = VIEW.zoom.initial;
    this.snapCamera();
  }

  private zoomBy(f: number): void {
    if (useGame.getState().phase !== 'playing') return;
    // Leaving the window view continues from the zoom on screen.
    if (this.look) { this.look = null; this.zoomTarget = this.camZoom.value; }
    this.zoomTarget = Phaser.Math.Clamp(this.zoomTarget * f, VIEW.zoom.min, VIEW.zoom.max);
  }

  private toggleDebug(): void {
    const { debug, setDebug } = useGame.getState();
    setDebug({ visible: !debug.visible });
    this.overlay.setVisible(!debug.visible);
  }

  override update(_t: number, ms: number): void {
    // Long frames (tab switches) are clamped rather than simulated.
    this.step(Math.min(ms / 1000, 0.05));
  }

  private step(dt: number): void {
    const s = useGame.getState();
    if (s.phase === 'playing' && !this.busy) this.simulate(dt);
    this.seconds += s.phase === 'paused' ? 0 : dt;
    const { lights, debug } = useGame.getState();

    const { x, y, facing, motion } = this.player;
    this.actor.pose(x, y, facing, motion, PLAYER.height);
    this.lighting.update(dt, this.seconds, this.time_, lights);
    this.moveCamera(dt);
    this.room.update(s.phase === 'paused' ? 0 : dt, this.seconds, s.phase === 'playing' && !this.look && !this.busy ? this.focus?.id ?? null : null, lights.monitor, this.cameras.main.zoom);
    const now = useGame.getState();
    this.audio?.update(dt, now.map, {
      x, y, rain: this.lighting.rain, day: this.lighting.day, computerOn: lights.monitor,
      atWindow: this.look !== null, paused: now.phase === 'paused', blackout: now.blackout,
    });
    this.stage.render(this.cameras.main.zoom);
    // Step out of shot while looking through the window.
    this.actorFade += ((this.look ? 0 : 1) - this.actorFade) * (1 - Math.exp(-dt * 5));
    this.actor.draw(this.seconds, x, y, this.actorFade);
    if (debug.visible) this.drawDebug();
  }

  private simulate(dt: number): void {
    const c = this.controls;
    const dir = inputToGround(Number(c.isDown('right')) - Number(c.isDown('left')), Number(c.isDown('down')) - Number(c.isDown('up')));
    if (this.look && (dir.x !== 0 || dir.y !== 0)) this.look = null;
    const steps = this.player.steps;
    this.player.update(dt, dir, c.isDown('sprint'), this.colliders, this.bounds);
    if (this.player.steps !== steps) {
      const surface = surfaceAt(useGame.getState().map, this.player.x, this.player.y);
      this.audio?.play(STEP_SOUND[surface], { gain: 0.65 + 0.55 * this.player.motion.run });
    }
    this.advance(dt * TIME.minutesPerSecond);

    const { map, lights, setPrompt } = useGame.getState();
    this.focus = pickInteraction(this.player, this.player.facing, map.interactions, this.focus?.id ?? null);
    const f = this.focus;
    setPrompt(f ? { id: f.id, name: f.name, verb: (this.isOn(f, lights) && f.verbOn) || f.verb } : null);
  }

  private isOn(f: InteractionDef, lights: ReturnType<typeof useGame.getState>['lights']): boolean {
    if (f.effect.type === 'computer') return lights.monitor;
    if (f.effect.type === 'look') return this.look !== null;
    return f.effect.type === 'toggleLight' && lights[f.effect.light];
  }

  /** Moves the clock; the store only hears about whole minutes. */
  private advance(minutes: number): void {
    const before = Math.floor(this.time_);
    this.time_ += minutes;
    if (Math.floor(this.time_) !== before) useGame.getState().setTime(Math.floor(this.time_));
  }

  private say(id: string, lines: string[]): void {
    if (lines.length === 0) return;
    const i = this.lineIndex.get(id) ?? 0;
    this.lineIndex.set(id, i + 1);
    useGame.getState().think(lines[i % lines.length]);
  }

  private interact(): void {
    const s = useGame.getState();
    const f = this.focus;
    if (s.phase !== 'playing' || this.busy || !f) return;
    const e = f.effect;
    const sound = (id: EffectId | undefined) => { if (id) this.audio?.play(id, { at: f }); };
    switch (e.type) {
      case 'computer':
      case 'toggleLight': {
        const on = s.toggleLight(e.type === 'computer' ? 'monitor' : e.light);
        sound(e.type === 'computer' ? (on ? 'computerOn' : 'computerOff') : 'switch');
        if (on && f.linesOn) this.say(`${f.id}:on`, f.linesOn);
        else this.say(f.id, f.lines);
        break;
      }
      case 'sleep':
        if (this.time_ - this.wokeAt < 120) { this.say('bed:awake', ['Not tired. Just unmotivated.', 'I have only just got up. Even I have standards.']); break; }
        sound(f.sound);
        this.blackoutFor(1300, () => { this.advance(minutesUntil(this.time_, TIME.wakeMinute)); this.wokeAt = this.time_; this.say(f.id, f.lines); });
        break;
      case 'passTime':
        sound(f.sound);
        this.blackoutFor(450, () => { this.advance(e.minutes); this.say(f.id, f.lines); });
        break;
      case 'look': {
        sound(f.sound);
        if (this.look) { this.look = null; break; }
        const p = project(e.x, e.y, e.h);
        this.look = { x: p.x * VIEW.ppm, y: p.y * VIEW.ppm, zoom: e.zoom };
        this.say(f.id, f.lines);
        break;
      }
      case 'none':
        sound(f.sound);
        this.say(f.id, f.lines);
    }
  }

  private blackoutFor(ms: number, during: () => void): void {
    this.busy = true;
    this.player.halt();
    const { setBlackout, setPrompt } = useGame.getState();
    setPrompt(null);
    setBlackout(true);
    // A reset cancels `pending`. Input stays off until the picture is back.
    this.pending = this.time.delayedCall(550 + ms, () => {
      during();
      setBlackout(false);
      this.pending = this.time.delayedCall(450, () => { this.busy = false; });
    });
  }

  private cameraGoal(): { x: number; y: number } {
    if (this.look) return this.look;
    const p = project(this.player.x + this.player.vx * VIEW.camera.lookAhead, this.player.y + this.player.vy * VIEW.camera.lookAhead, 0.8);
    // Ease toward the room centre so the view is not mostly empty space at the edges.
    const { width, depth } = useGame.getState().map;
    const c = project(width / 2, depth / 2, 0.8);
    const pull = Phaser.Math.Clamp(1.1 - this.camZoom.value * 0.42, 0.12, 0.7);
    return { x: (p.x + (c.x - p.x) * pull) * VIEW.ppm, y: (p.y + (c.y - p.y) * pull) * VIEW.ppm };
  }

  private snapCamera(): void {
    this.camZoom.snap(this.zoomTarget);
    const goal = this.cameraGoal();
    this.camX.snap(goal.x);
    this.camY.snap(goal.y);
    this.moveCamera(0);
  }

  private moveCamera(dt: number): void {
    const goal = this.cameraGoal();
    const { time, windowTime } = VIEW.camera;
    this.camX.update(goal.x, this.look ? windowTime : time, dt);
    this.camY.update(goal.y, this.look ? windowTime : time, dt);
    this.camZoom.update(this.look?.zoom ?? this.zoomTarget, this.look ? windowTime : VIEW.zoom.time, dt);
    // Zoom is relative to a 1080p-tall view, so framing matches on any display.
    const scale = this.scale.height / 1080;
    this.cameras.main.setZoom(this.camZoom.value * Math.max(0.55, scale) * 1.05).centerOn(this.camX.value, this.camY.value);
  }

  private lastDebug = 0;
  private drawDebug(): void {
    const g = this.overlay.clear();
    const at = (x: number, y: number) => { const p = project(x, y); return new Phaser.Math.Vector2(p.x * VIEW.ppm, p.y * VIEW.ppm); };
    const ring = (x: number, y: number, r: number) => g.strokePoints(Array.from({ length: 24 }, (_, i) => at(x + Math.cos((i / 12) * Math.PI) * r, y + Math.sin((i / 12) * Math.PI) * r)), true);
    g.lineStyle(1.5, 0xd98b5f, 0.9);
    for (const c of this.colliders) {
      if (c.kind === 'circle') ring(c.x, c.y, c.r);
      else g.strokePoints([at(c.x0, c.y0), at(c.x1, c.y0), at(c.x1, c.y1), at(c.x0, c.y1)], true);
    }
    g.lineStyle(1, 0xc9a35c, 0.35);
    for (const i of useGame.getState().map.interactions) ring(i.x, i.y, i.radius);
    g.lineStyle(2, 0xe8e2d4, 1);
    ring(this.player.x, this.player.y, PLAYER.radius);
    if (this.seconds - this.lastDebug > 0.25 || this.seconds < this.lastDebug) {
      this.lastDebug = this.seconds;
      useGame.getState().setDebug({ fps: Math.round(this.game.loop.actualFps), x: this.player.x, y: this.player.y });
    }
  }
}
