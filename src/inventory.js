export const STACK = 64;
export class Inventory {
  constructor(n = 36) { this.slots = new Array(n).fill(null); this.onChange = null; }
  count(item) { return this.slots.reduce((s, sl) => s + (sl && sl.item === item ? sl.count : 0), 0); }
  add(item, count = 1) {
    // 先叠加到已有堆,再放入空位。返回未能放入的数量
    for (const sl of this.slots) {
      if (count > 0 && sl && sl.item === item && sl.count < STACK) { const n = Math.min(STACK - sl.count, count); sl.count += n; count -= n; }
    }
    for (let i = 0; i < this.slots.length && count > 0; i++) {
      if (!this.slots[i]) { const n = Math.min(STACK, count); this.slots[i] = { item, count: n }; count -= n; }
    }
    this.onChange?.();
    return count;
  }
  remove(item, count = 1) {
    if (this.count(item) < count) return false;
    for (let i = this.slots.length - 1; i >= 0 && count > 0; i--) {
      const sl = this.slots[i];
      if (sl && sl.item === item) { const n = Math.min(sl.count, count); sl.count -= n; count -= n; if (!sl.count) this.slots[i] = null; }
    }
    this.onChange?.();
    return true;
  }
  takeFrom(i, n = 1) {
    const sl = this.slots[i]; if (!sl) return null;
    const item = sl.item; sl.count -= n; if (sl.count <= 0) this.slots[i] = null;
    this.onChange?.(); return item;
  }
  toJSON() { return this.slots; }
  load(data) { this.slots = data.map((s) => (s ? { ...s } : null)); this.onChange?.(); }
}
