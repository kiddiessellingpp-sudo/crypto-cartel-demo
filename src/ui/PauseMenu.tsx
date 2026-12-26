import { useEffect, useRef, useState } from 'react';
import { useGame } from '../state/store';
import { CONTROLS } from './controls';
import { SoundControls } from './SoundControls';

export function PauseMenu() {
  const setPaused = useGame((s) => s.setPaused);
  const resetWorld = useGame((s) => s.resetWorld);
  const [confirming, setConfirming] = useState(false);
  const resume = useRef<HTMLButtonElement>(null);
  useEffect(() => resume.current?.focus(), []);
  return (
    <div className="pause" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="pause-panel">
        <h2>Paused</h2>
        <nav>
          <button ref={resume} onClick={() => setPaused(false)}>Resume</button>
          {confirming
            ? <button className="danger" onClick={resetWorld}>Restart: click again to confirm</button>
            : <button onClick={() => setConfirming(true)}>Restart evening</button>}
        </nav>
        <SoundControls />
        <dl>
          {CONTROLS.map(([keys, label]) => (
            <div key={label}><dt>{label}</dt><dd>{keys.map((k) => <kbd key={k}>{k}</kbd>)}</dd></div>
          ))}
        </dl>
      </div>
    </div>
  );
}
