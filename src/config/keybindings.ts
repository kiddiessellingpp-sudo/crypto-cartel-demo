/** Action -> physical key codes. A rebinding screen only has to edit this map. */
export type Action =
  | 'up' | 'down' | 'left' | 'right'
  | 'sprint' | 'interact' | 'pause' | 'zoomIn' | 'zoomOut' | 'mute' | 'debug';

export const DEFAULT_KEYBINDINGS: Record<Action, readonly string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  interact: ['KeyE'],
  pause: ['Escape'],
  zoomIn: ['Equal', 'NumpadAdd'],
  zoomOut: ['Minus', 'NumpadSubtract'],
  mute: ['KeyM'],
  debug: ['F3'],
};
