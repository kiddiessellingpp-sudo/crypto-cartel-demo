import { useGame } from '../state/store';
import { Hud } from './Hud';
import { LoadingScreen } from './LoadingScreen';
import { PauseMenu } from './PauseMenu';

export function App() {
  const phase = useGame((s) => s.phase);
  const blackout = useGame((s) => s.blackout);
  return (
    <>
      <div className="vignette" />
      <div className={`blackout ${blackout ? 'on' : ''}`} />
      {(phase === 'playing' || phase === 'paused') && <Hud />}
      {phase === 'paused' && <PauseMenu />}
      <LoadingScreen />
    </>
  );
}
