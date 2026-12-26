import type { Action } from '../config/keybindings';

/** Maps physical keys to actions. Held state clears on blur, so keys never stick. */
export class Input {
  private readonly held = new Set<string>();
  private readonly listeners = new Map<Action, (() => void)[]>();

  constructor(private readonly bindings: Record<Action, readonly string[]>) {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.clear);
    document.addEventListener('visibilitychange', this.clear);
  }

  private readonly onDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const actions = (Object.keys(this.bindings) as Action[]).filter((a) => this.bindings[a].includes(e.code));
    if (actions.length === 0) return;
    if (e.code === 'F3' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    this.held.add(e.code);
    for (const a of actions) this.listeners.get(a)?.forEach((f) => f());
  };

  private readonly onUp = (e: KeyboardEvent) => { this.held.delete(e.code); };

  readonly clear = () => { this.held.clear(); };

  isDown(action: Action): boolean {
    return this.bindings[action].some((c) => this.held.has(c));
  }

  onPress(action: Action, f: () => void): void {
    this.listeners.set(action, [...(this.listeners.get(action) ?? []), f]);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    window.removeEventListener('blur', this.clear);
    document.removeEventListener('visibilitychange', this.clear);
    this.listeners.clear();
  }
}
