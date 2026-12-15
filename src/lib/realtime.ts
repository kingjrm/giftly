type Listener = () => void;

type GlobalRealtime = typeof globalThis & {
  __merrymakerListeners?: Map<string, Set<Listener>>;
};

function listenerMap() {
  const g = globalThis as GlobalRealtime;
  if (!g.__merrymakerListeners) {
    g.__merrymakerListeners = new Map<string, Set<Listener>>();
  }
  return g.__merrymakerListeners;
}

export function subscribeEventUpdates(code: string, listener: Listener) {
  const key = code.toUpperCase();
  const map = listenerMap();
  let set = map.get(key);
  if (!set) {
    set = new Set<Listener>();
    map.set(key, set);
  }
  set.add(listener);

  return () => {
    const current = map.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) map.delete(key);
  };
}

export function publishEventUpdate(code: string) {
  const key = code.toUpperCase();
  const set = listenerMap().get(key);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ignore closed stream listener errors
    }
  }
}
