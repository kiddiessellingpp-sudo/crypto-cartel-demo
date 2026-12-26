import { create } from 'zustand';

export interface AudioSettings { master: number; effects: number; ambience: number; muted: boolean }
interface SettingsState extends AudioSettings { set(patch: Partial<AudioSettings>): void }

const KEY = 'crypto-cartel:settings';
const DEFAULTS: AudioSettings = { master: 0.8, effects: 1, ambience: 0.8, muted: false };

function load(): AudioSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AudioSettings>;
    const level = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
    return {
      master: level(saved.master, DEFAULTS.master),
      effects: level(saved.effects, DEFAULTS.effects),
      ambience: level(saved.ambience, DEFAULTS.ambience),
      muted: saved.muted === true,
    };
  } catch {
    return DEFAULTS; // storage blocked or corrupted
  }
}

export const useSettings = create<SettingsState>()((set) => ({ ...load(), set: (patch) => set(patch) }));

useSettings.subscribe(({ master, effects, ambience, muted }) => {
  try { localStorage.setItem(KEY, JSON.stringify({ master, effects, ambience, muted })); } catch { /* storage blocked */ }
});
