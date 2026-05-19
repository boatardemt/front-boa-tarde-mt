type Listener = (open: boolean) => void;

let sessionInvalidated = false;
const listeners = new Set<Listener>();

export function triggerSessionInvalidated() {
  if (sessionInvalidated) return;
  sessionInvalidated = true;
  listeners.forEach(l => l(true));
}

export function clearSessionInvalidated() {
  sessionInvalidated = false;
  listeners.forEach(l => l(false));
}

export function getSessionInvalidated(): boolean {
  return sessionInvalidated;
}

export function subscribeSessionInvalidated(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
