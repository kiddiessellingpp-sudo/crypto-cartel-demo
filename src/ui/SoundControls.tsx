import type { CSSProperties } from 'react';
import { useSettings, type AudioSettings } from '../state/settings';

const SLIDERS: [key: 'master' | 'effects' | 'ambience', label: string][] = [['master', 'Volume'], ['effects', 'Effects'], ['ambience', 'Ambience']];

export function SoundControls() {
  const s = useSettings();
  return (
    <fieldset className="sound">
      <legend>Sound</legend>
      {SLIDERS.map(([key, label]) => (
        <label key={key}>
          <span>{label}</span>
          <input
            type="range" min={0} max={100} value={Math.round(s[key] * 100)}
            style={{ '--fill': `${s[key] * 100}%` } as CSSProperties}
            onChange={(e) => s.set({ [key]: Number(e.target.value) / 100, muted: false } as Partial<AudioSettings>)}
          />
          <output>{s.muted ? 'Muted' : Math.round(s[key] * 100)}</output>
        </label>
      ))}
      <button onClick={() => s.set({ muted: !s.muted })}>{s.muted ? 'Unmute' : 'Mute'}</button>
    </fieldset>
  );
}
