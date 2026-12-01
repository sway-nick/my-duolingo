type Listener<T = any> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<string, Set<Listener>>();

  on<T = any>(event: string, fn: Listener<T>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener);
    return () => this.off(event, fn);
  }

  off<T = any>(event: string, fn: Listener<T>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(fn as Listener);
    if (set.size === 0) this.listeners.delete(event);
  }

  emit<T = any>(event: string, payload?: T): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[WordDefense EventBus] Error in listener for "${event}":`, err);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
