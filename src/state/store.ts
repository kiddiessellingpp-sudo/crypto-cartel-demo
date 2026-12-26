import { create } from 'zustand';
import { TIME } from '../config/time';
import type { LightId, MapDef } from '../data/types';
import { APARTMENT } from '../data/maps/apartment';

export type Phase = 'loading' | 'error' | 'playing' | 'paused';

export interface Prompt { id: string; name: string; verb: string }

interface GameState {
  phase: Phase;
  loading: { progress: number; label: string };
  error: string | null;
  map: MapDef;
  /** Minutes since midnight of day one. */
  time: number;
  lights: Record<LightId, boolean>;
  prompt: Prompt | null;
  thought: { text: string; key: number } | null;
  /** Screen faded to black, e.g. while sleeping. */
  blackout: boolean;
  debug: { visible: boolean; fps: number; x: number; y: number };
  setLoading(progress: number, label: string): void;
  fail(message: string): void;
  begin(): void;
  setPaused(paused: boolean): void;
  setTime(time: number): void;
  toggleLight(id: LightId): boolean;
  setPrompt(prompt: Prompt | null): void;
  think(text: string): void;
  clearThought(key: number): void;
  setBlackout(on: boolean): void;
  setDebug(patch: Partial<GameState['debug']>): void;
  /** Counts world resets; scenes respawn when it changes. */
  resets: number;
  /** Back to the opening evening. */
  resetWorld(): void;
}

const startTime = TIME.startMinute;
const startLights = (map: MapDef) => Object.fromEntries(map.lights.map((l) => [l.id, l.on])) as Record<LightId, boolean>;

let thoughtKey = 0;

export const useGame = create<GameState>()((set, get) => ({
  phase: 'loading',
  loading: { progress: 0, label: 'Starting' },
  error: null,
  map: APARTMENT,
  time: startTime,
  lights: startLights(APARTMENT),
  prompt: null,
  thought: null,
  blackout: false,
  resets: 0,
  debug: { visible: false, fps: 0, x: 0, y: 0 },
  setLoading: (progress, label) => set({ loading: { progress, label } }),
  fail: (error) => set({ phase: 'error', error }),
  begin: () => set({ phase: 'playing' }),
  setPaused: (paused) => {
    const { phase } = get();
    if (phase === 'playing' || phase === 'paused') set({ phase: paused ? 'paused' : 'playing' });
  },
  setTime: (time) => set({ time }),
  toggleLight: (id) => {
    const on = !get().lights[id];
    set((s) => ({ lights: { ...s.lights, [id]: on } }));
    return on;
  },
  setPrompt: (prompt) => {
    const p = get().prompt;
    if (p?.id !== prompt?.id || p?.verb !== prompt?.verb) set({ prompt });
  },
  think: (text) => set({ thought: { text, key: ++thoughtKey } }),
  clearThought: (key) => { if (get().thought?.key === key) set({ thought: null }); },
  setBlackout: (blackout) => set({ blackout }),
  setDebug: (patch) => set((s) => ({ debug: { ...s.debug, ...patch } })),
  resetWorld: () => set((s) => ({ time: startTime, lights: startLights(s.map), prompt: null, thought: null, blackout: false, phase: 'playing', resets: s.resets + 1 })),
}));

if (import.meta.env.DEV) (window as unknown as { __game: typeof useGame }).__game = useGame;
