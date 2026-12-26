import { useGame } from '../state/store';

export function LoadingScreen() {
  const phase = useGame((s) => s.phase);
  const { progress, label } = useGame((s) => s.loading);
  const error = useGame((s) => s.error);
  const done = phase === 'playing' || phase === 'paused';
  return (
    <div className={`loading ${done ? 'done' : ''}`} aria-hidden={done}>
      <h1>Crypto<br />Cartel</h1>
      {error ? (
        <div className="loading-error">
          <p>The game could not start its graphics. It needs WebGL 2 with hardware acceleration turned on in the browser.</p>
          <code>{error}</code>
          <button onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : (
        <div className="loading-row">
          <div className="loading-bar"><i style={{ transform: `scaleX(${progress})` }} /></div>
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}
