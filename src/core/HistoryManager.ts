export interface HistorySnapshot {
  svgCode: string;
  label?: string;
}

export class HistoryManager {
  private stack: HistorySnapshot[] = [];
  private index = -1;
  private readonly limit: number;

  constructor(limit = 80) {
    this.limit = limit;
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index < this.stack.length - 1;
  }

  current(): HistorySnapshot | null {
    return this.index >= 0 ? this.stack[this.index] : null;
  }

  push(snapshot: HistorySnapshot): void {
    const current = this.current();
    if (current && current.svgCode === snapshot.svgCode) return;

    // Drop redo branch.
    if (this.index < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.index + 1);
    }

    this.stack.push(snapshot);
    if (this.stack.length > this.limit) {
      this.stack.shift();
    } else {
      this.index++;
    }
  }

  undo(): HistorySnapshot | null {
    if (!this.canUndo) return null;
    this.index--;
    return this.current();
  }

  redo(): HistorySnapshot | null {
    if (!this.canRedo) return null;
    this.index++;
    return this.current();
  }

  reset(snapshot?: HistorySnapshot): void {
    this.stack = [];
    this.index = -1;
    if (snapshot) this.push(snapshot);
  }
}
