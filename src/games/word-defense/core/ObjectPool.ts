export class ObjectPool<T> {
  private pool: T[] = [];
  private active = new Set<T>();
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;
  private readonly maxCapacity: number;

  constructor(factory: () => T, resetFn: (item: T) => void, initialSize = 0, maxCapacity = 256) {
    this.factory = factory;
    this.resetFn = resetFn;
    this.maxCapacity = maxCapacity;
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(factory());
    }
  }

  acquire(): T {
    const item = this.pool.pop() ?? this.factory();
    this.resetFn(item);
    this.active.add(item);
    return item;
  }

  release(item: T): void {
    if (!this.active.delete(item)) return;
    this.resetFn(item);
    if (this.pool.length < this.maxCapacity) {
      this.pool.push(item);
    }
  }

  releaseAll(): void {
    for (const item of Array.from(this.active)) {
      this.release(item);
    }
  }

  get activeItems(): Iterable<T> {
    return this.active;
  }

  get activeCount(): number {
    return this.active.size;
  }
}
