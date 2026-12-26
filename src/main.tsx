import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-sans-condensed/400.css';
import '@fontsource/ibm-plex-sans-condensed/500.css';
import '@fontsource/ibm-plex-sans-condensed/700.css';
import { createRoot } from 'react-dom/client';
import { createGame } from './scenes/createGame';
import { useGame } from './state/store';
import { App } from './ui/App';
import './ui/styles.css';

// The interface goes first, so it can report a graphics failure.
createRoot(document.getElementById('ui')!).render(<App />);
try {
  createGame(document.getElementById('game')!);
} catch (e) {
  console.error(e);
  useGame.getState().fail(e instanceof Error ? e.message : String(e));
}

// The engine cannot be hot-swapped in place; reload instead of stacking instances.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
