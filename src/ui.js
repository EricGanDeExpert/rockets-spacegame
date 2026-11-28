import { ITEMS, itemIcon, itemName, maxStack } from './items.js';
import { matchRecipe, SMELT, SMELT_TIME } from './recipes.js';
import { UI } from './zh.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const clone = (s) => (s ? { ...s } : null);

// 熔炉的运行状态 (按方块坐标保存)
export class Furnace {
  constructor() { this.inp = null; this.fuel = null; this.out = null; this.burn = 0; this.burnMax = 1; this.prog = 0; }
  canSmelt() {
    if (!this.inp) return null;
    const r = SMELT[this.inp.item]; if (!r) return null;
    if (this.out && (this.out.item !== r[0] || this.out.count >= maxStack(r[0]))) return null;
    return r;
  }
  tick(dt) {
    const r = this.canSmelt();
    if (r && this.burn <= 0 && this.fuel && ITEMS[this.fuel.item]?.fuel) {
      this.burnMax = this.burn = ITEMS[this.fuel.item].fuel * SMELT_TIME;
      if (--this.fuel.count <= 0) this.fuel = null;
    }
    if (this.burn > 0) {
      this.burn -= dt;
      if (r) {
        this.prog += dt;
        if (this.prog >= SMELT_TIME) {
          this.prog = 0;
          if (--this.inp.count <= 0) this.inp = null;
          if (this.out) this.out.count += r[1]; else this.out = { item: r[0], count: r[1] };
        }
      } else this.prog = 0;
    } else this.prog = 0;
  }
}

export class UIManager {
  constructor(game) {
    this.game = game; this.open = null; this.cursor = null;
    this.root = $('screen');
    this.root.addEventListener('mousedown', (e) => this.onMouse(e));
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('mousemove', (e) => { const t = $('cursor-item'); t.style.left = e.clientX + 'px'; t.style.top = e.clientY + 'px'; });
  }
  get inv() { return this.game.inv; }

  show(kind, furnaceKey) {
    this.kind = kind; this.furnace = furnaceKey ? this.game.furnaces.get(furnaceKey) : null;
    this.cw = kind === 'table' ? 3 : kind === 'inventory' ? 2 : 0;
    this.grid = new Array(this.cw * this.cw).fill(null);
    this.out = null; this.cursor = null; this.open = true;
    this.root.classList.remove('hidden');
    this.render();
  }
  hide() {
    if (!this.open) return;
    // 把物品还回背包
    for (const s of this.grid) if (s) this.inv.add(s.item, s.count, s.dur);
    if (this.cursor) this.inv.add(this.cursor.item, this.cursor.count, this.cursor.dur);
    this.grid = []; this.cursor = null; this.open = false;
    this.root.classList.add('hidden');
  }

  recompute() {
    const r = this.cw ? matchRecipe(this.grid.map((s) => s && s.item), this.cw, this.cw) : null;
    this.recipe = r; this.out = r ? { item: r.out, count: r.n } : null;
    if (this.out && ITEMS[this.out.item].dur) this.out.dur = ITEMS[this.out.item].dur;
  }

  // ---- 取放逻辑 ----
  ref(t, i) {
    if (t === 'inv') return [this.inv.slots, i];
    if (t === 'craft') return [this.grid, i];
    if (t === 'fin') return [this.furnace, 'inp'];
    if (t === 'ffuel') return [this.furnace, 'fuel'];
    if (t === 'fout') return [this.furnace, 'out'];
  }
  onMouse(e) {
    const el = e.target.closest('.slot'); if (!el) return;
    e.preventDefault();
    const t = el.dataset.t, i = +el.dataset.i;
    const right = e.button === 2;
    if (t === 'out') this.takeOutput();
    else if (t === 'fout') this.takeOnly(this.furnace, 'out');
    else {
      const [arr, k] = this.ref(t, i);
      if (t === 'ffuel' && this.cursor && !ITEMS[this.cursor.item].fuel) return;
      if (t === 'fin' && this.cursor && !SMELT[this.cursor.item]) return;
      this.click(arr, k, right);
    }
    this.recompute(); this.inv.onChange?.(); this.render();
  }
  click(arr, k, right) {
    const s = arr[k], c = this.cursor;
    if (!c) {
      if (!s) return;
      if (right && s.count > 1) { const h = Math.ceil(s.count / 2); this.cursor = { ...s, count: h }; s.count -= h; }
      else { this.cursor = s; arr[k] = null; }
    } else if (!s) {
      if (right && c.count > 1) { arr[k] = { ...c, count: 1 }; c.count--; } else { arr[k] = c; this.cursor = null; }
    } else if (s.item === c.item && maxStack(s.item) > 1) {
      const n = right ? 1 : c.count, room = Math.min(n, maxStack(s.item) - s.count);
      s.count += room; c.count -= room; if (c.count <= 0) this.cursor = null;
    } else { arr[k] = c; this.cursor = s; }
  }
  takeOnly(obj, key) {
    const s = obj[key]; if (!s) return;
    if (!this.cursor) { this.cursor = s; obj[key] = null; this.game.stats.smelted[s.item] = (this.game.stats.smelted[s.item] || 0) + s.count; }
    else if (this.cursor.item === s.item && this.cursor.count + s.count <= maxStack(s.item)) { this.cursor.count += s.count; obj[key] = null; this.game.stats.smelted[s.item] = (this.game.stats.smelted[s.item] || 0) + s.count; }
  }
  takeOutput() {
    if (!this.out) return;
    const c = this.cursor;
    if (c && (c.item !== this.out.item || c.count + this.out.count > maxStack(c.item) || maxStack(c.item) === 1)) return;
    sfx.craft();
    this.game.stats.crafted[this.out.item] = (this.game.stats.crafted[this.out.item] || 0) + this.out.count;
    if (c) c.count += this.out.count; else this.cursor = { ...this.out };
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] && --this.grid[i].count <= 0) this.grid[i] = null;
  }

  // ---- 绘制 ----
  slotHTML(t, i, s, extra = '') {
    let inner = '';
    if (s) {
      const dur = s.dur !== undefined ? `<span class="dur"><i style="width:${(s.dur / ITEMS[s.item].dur) * 100}%"></i></span>` : '';
      inner = `<img src="${itemIcon(s.item)}" alt="">${s.count > 1 ? `<span class="n">${s.count}</span>` : ''}${dur}`;
    }
    return `<div class="slot ${extra}" data-t="${t}" data-i="${i}" title="${s ? itemName(s.item) : ''}">${inner}</div>`;
  }
  render() {
    const f = this.furnace;
    let top = '';
    if (this.cw) {
      let g = '';
      for (let y = 0; y < this.cw; y++) { g += '<div class="row">'; for (let x = 0; x < this.cw; x++) g += this.slotHTML('craft', y * this.cw + x, this.grid[y * this.cw + x]); g += '</div>'; }
      top = `<div class="craftbox"><div class="grid">${g}</div><div class="arrow">➜</div>${this.slotHTML('out', 0, this.out, 'big')}</div>`;
    } else if (f) {
      const flame = f.burnMax ? Math.max(0, f.burn / f.burnMax) : 0, prog = f.prog / SMELT_TIME;
      top = `<div class="craftbox furn"><div class="col">${this.slotHTML('fin', 0, f.inp)}<div class="flame"><i style="height:${flame * 100}%"></i></div>${this.slotHTML('ffuel', 0, f.fuel)}</div>
        <div class="arrow bar"><i style="width:${prog * 100}%"></i></div>${this.slotHTML('fout', 0, f.out, 'big')}</div>`;
    }
    const title = this.kind === 'table' ? UI.table : this.kind === 'furnace' ? UI.furnace : UI.inventory;
    const rowHTML = (from, to) => { let h = '<div class="row">'; for (let i = from; i < to; i++) h += this.slotHTML('inv', i, this.inv.slots[i]); return h + '</div>'; };
    this.root.innerHTML = `<div class="panel"><h3>${title}</h3>${top}
      <div class="rows">${rowHTML(9, 18)}${rowHTML(18, 27)}${rowHTML(27, 36)}</div><div class="sep"></div>${rowHTML(0, 9)}</div>
      <div id="cursor-item">${this.cursor ? `<img src="${itemIcon(this.cursor.item)}" alt=""><span class="n">${this.cursor.count > 1 ? this.cursor.count : ''}</span>` : ''}</div>`;
  }
  // 每帧更新熔炉进度
  tick() { if (this.open && this.kind === 'furnace') this.render(); }
}
