import { useEffect, useState } from 'react';
import { formatDate, formatTime } from '../core/clock';
import { rainAt } from '../core/weather';
import { useGame } from '../state/store';
import { CONTROLS } from './controls';

function Clock() {
  const time = useGame((s) => s.time);
  const name = useGame((s) => s.map.name);
  const rain = rainAt(time);
  return (
    <header className="clock">
      <div className="clock-time">{formatTime(time)}</div>
      <div className="clock-meta">
        <span>{formatDate(time)}</span>
        <span>{rain > 0.6 ? 'Heavy rain' : rain > 0.1 ? 'Rain' : 'Dry'}</span>
      </div>
      <div className="clock-place">{name}</div>
    </header>
  );
}

function InteractionPrompt() {
  const prompt = useGame((s) => s.prompt);
  if (!prompt) return null;
  return (
    <div className="prompt" key={prompt.id}>
      <kbd>E</kbd>
      <span className="prompt-verb">{prompt.verb}</span>
      <span className="prompt-name">{prompt.name}</span>
    </div>
  );
}

function Thought() {
  const thought = useGame((s) => s.thought);
  const clear = useGame((s) => s.clearThought);
  const paused = useGame((s) => s.phase === 'paused');
  useEffect(() => {
    if (!thought || paused) return;
    const t = setTimeout(() => clear(thought.key), 2200 + thought.text.length * 45);
    return () => clearTimeout(t);
  }, [thought, paused, clear]);
  return <div className="thought" aria-live="polite">{thought && <p key={thought.key}>{thought.text}</p>}</div>;
}

/** Shown until the player has walked around for a while. */
function Hints() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 14000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`hints ${visible ? '' : 'gone'}`}>
      {CONTROLS.slice(0, 5).map(([keys, label]) => (
        <div key={label}>{keys.map((k) => <kbd key={k}>{k}</kbd>)}<span>{label}</span></div>
      ))}
    </div>
  );
}

function Debug() {
  const d = useGame((s) => s.debug);
  if (!d.visible) return null;
  return <div className="debug">{d.fps} fps · x {d.x.toFixed(2)} · y {d.y.toFixed(2)}</div>;
}

export function Hud() {
  const paused = useGame((s) => s.phase === 'paused');
  return (
    <div className={`hud ${paused ? 'hidden' : ''}`}>
      <Clock />
      <Debug />
      <Hints />
      <div className="lower">
        <Thought />
        <InteractionPrompt />
      </div>
    </div>
  );
}
