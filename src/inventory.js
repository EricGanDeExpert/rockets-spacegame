import { ITEMS, maxStack } from './items.js';

export class Inventory {
  constructor(n = 36) { this.slots = new Array(n).fill(null); this.onChange = null; }
  count(item) { return this.slots.reduce((s, sl) => s + (sl && sl.item === item ? sl.count : 0), 0); }
  add(item, count = 1, dur) {
    const max = maxStack(item);
    for (const sl of this.slots) {
      if (count > 0 && sl && sl.item === item && sl.count < max) { const n = Math.min(max - sl.count, count); sl.count += n; count -= n; }
    }
    for (let i = 0; i < this.slots.length && count > 0; i++) {
      if (!this.slots[i]) {
        const n = Math.min(max, count);
        this.slots[i] = { item, count: n };
        if (ITEMS[item]?.dur) this.slots[i].dur = dur ?? ITEMS[item].dur;
        count -= n;
      }
    }
    this.onChange?.();
    return count; // 未能放入的数量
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
  // 消耗一次耐久,返回是否损坏
  damage(i, amount = 1) {
    const sl = this.slots[i]; if (!sl || sl.dur === undefined) return false;
    sl.dur -= amount;
    if (sl.dur <= 0) { this.slots[i] = null; this.onChange?.(); return true; }
    this.onChange?.(); return false;
  }
  toJSON() { return this.slots; }
  load(data) { this.slots = data.map((s) => (s ? { ...s } : null)); this.onChange?.(); }
}
