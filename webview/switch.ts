type SwitchKeyEvent = Pick<KeyboardEvent,
  'type' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'preventDefault' | 'stopPropagation'>;

/** Default cycle shortcuts, mirroring the integrated terminal's next/previous keys. */
export function switchDirection(event: SwitchKeyEvent, platform: string): -1 | 0 | 1 {
  if (event.type !== 'keydown' || event.altKey) return 0;
  if (/Mac|darwin/i.test(platform)) {
    if (!event.metaKey || !event.shiftKey || event.ctrlKey) return 0;
    if (event.code === 'BracketRight') return 1;
    if (event.code === 'BracketLeft') return -1;
    return 0;
  }
  if (!event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  if (event.code === 'PageDown') return 1;
  if (event.code === 'PageUp') return -1;
  return 0;
}

/** Return false for shortcuts handled here, as xterm expects. */
export function handleSwitchKey(
  event: SwitchKeyEvent,
  platform: string,
  cycle: (direction: 1 | -1) => void,
): boolean {
  const direction = switchDirection(event, platform);
  if (!direction) return true;
  event.preventDefault();
  // VS Code re-dispatches bubbled webview keydowns as keybindings; keep this one inside Termdock.
  event.stopPropagation();
  cycle(direction);
  return false;
}
