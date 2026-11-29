import { ITEMS, itemIcon, itemName, maxStack } from './items.js';
import { RECIPES, matchRecipe, SMELT, SMELT_TIME } from './recipes.js';
import { UI } from './zh.js';
import { sfx } from './audio.js';
import { BLOCKS } from './blocks.js';

// 创造背包的分类
const TABS = [['all', '全部'], ['build', '建筑'], ['deco', '装饰'], ['func', '功能'], ['dye', '彩色'], ['nature', '自然'], ['rocket', '火箭'], ['gear', '工具装备'], ['mat', '材料']];
const ROCKET = new Set(['cockpit', 'fuel_tank', 'oxy_tank', 'engine', 'heat_shield', 'fin', 'pad', 'beacon', 'metal', 'ceramic_block']);
const NATURE = /ore$|^(grass|dirt|stone|sand|ice|leaves|mars_|venus_|moon_|jup_|sat_|ura_|nep_|ring_|basalt|sulfur|relic|core_|abyss)/;
function creativeKeys(tab) {
  const out = [];
  for (const k of Object.keys(ITEMS)) {
    const it = ITEMS[k], b = it.block !== undefined ? BLOCKS[it.block] : null;
    if (b && (b.liquid || ['air', 'bedrock'].includes(b.key))) continue;
    let cat;
    if (b) cat = ROCKET.has(b.key) ? 'rocket' : b.cat === 'build' || !b.cat ? (NATURE.test(b.key) ? 'nature' : 'build') : b.cat;
    else cat = it.tool || it.dmg || it.armor ? 'gear' : 'mat';
    if (tab === 'all' || tab === cat) out.push(k);
  }
  return out;
}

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
    this.root.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.moveCursor(); this.dragOver(e); });
    this.root.addEventListener('mouseover', (e) => { const el = e.target.closest('.slot'); this.hover = el && el.dataset.t === 'inv' ? this.inv.slots[+el.dataset.i]?.item : el && el.dataset.t === 'craft' ? this.grid[+el.dataset.i]?.item : null; });
    addEventListener('mouseup', (e) => this.endDrag(e));
    addEventListener('keydown', (e) => { if (this.open && e.code === 'KeyR' && this.hover && this.cw !== undefined) { this.sel = this.hover; this.render(); } });
    this.drag = null; this.sel = null; this.mx = 0; this.my = 0;
  }
  moveCursor() { const t = $('cursor-item'); if (t) { t.style.left = this.mx + 'px'; t.style.top = this.my + 'px'; } }
  get inv() { return this.game.inv; }

  show(kind, furnaceKey) {
    this.root.classList.remove('re'); this.kind = kind;
    this.chestSlots = kind === 'chest' ? this.game.chests.get(furnaceKey) : null; this.chestKey = kind === 'chest' ? furnaceKey : null;
    if (kind === 'creative') { this.ctab = this.ctab || 'build'; this.cq = ''; } this.furnace = kind === 'furnace' && furnaceKey ? this.game.furnaces.get(furnaceKey) : null;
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
    if (t === 'arm') return [this.game.armor, 0];
    if (t === 'chest') return [this.chestSlots, i];
  }
  compatible(t, i) {
    if (t !== 'inv' && t !== 'craft') return false;
    const [arr, k] = this.ref(t, i), sl = arr[k], c = this.cursor;
    return !!c && maxStack(c.item) > 1 && (!sl || (sl.item === c.item && sl.count < maxStack(sl.item)));
  }
  onMouse(e) {
    if (this.kind === 'creative') { this.creativeClick(e); return; }
    const book = e.target.closest('[data-book]');
    if (book) { e.preventDefault(); this.bookClick(book.dataset.book, book.dataset.act); return; }
    const el = e.target.closest('.slot');
    if (!el) {                                            // 手里拿着东西,点到面板外面 = 丢出去 (左键整组, 右键一个)
      if (this.cursor && !e.target.closest('.panel, .book, #launch, #assembly, button, [data-help]') && this.game.drops) {
        e.preventDefault(); const c = this.cursor, n = e.button === 2 || this.rightMode ? 1 : c.count;
        this.game.dropStack(c.item, n, c.dur); c.count -= n; if (c.count <= 0) this.cursor = null; this.render();
      }
      return;
    }
    e.preventDefault();
    const t = el.dataset.t, i = +el.dataset.i;
    const right = e.button === 2 || !!this.rightMode;
    // 手里有物品并点到可放入的格子: 先记为"拖拽",松开时决定是单击还是平分
    if (this.cursor && this.compatible(t, i)) {
      this.drag = { button: right ? 2 : e.button, slots: [{ t, i }] }; el.classList.add('drag'); return;
    }
    if (t === 'out') { if (e.shiftKey) this.craftAll(); else this.takeOutput(); }
    else if (t === 'fout') this.takeOnly(this.furnace, 'out');
    else {
      const [arr, k] = this.ref(t, i);
      if (t === 'arm' && this.cursor && !ITEMS[this.cursor.item].armor) return;
      if (t === 'ffuel' && this.cursor && !ITEMS[this.cursor.item].fuel) return;
      if (t === 'fin' && this.cursor && !SMELT[this.cursor.item]) return;
      this.click(arr, k, right);
    }
    this.recompute(); this.inv.onChange?.(); this.render();
  }
  dragOver(e) {
    if (!this.drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.slot'); if (!el) return;
    const t = el.dataset.t, i = +el.dataset.i;
    if (this.drag.slots.some((s) => s.t === t && s.i === i) || !this.compatible(t, i)) return;
    this.drag.slots.push({ t, i }); el.classList.add('drag');
  }
  endDrag() {
    const d = this.drag; if (!d) return;
    this.drag = null;
    const c = this.cursor;
    if (c) {
      if (d.slots.length === 1) { const [arr, k] = this.ref(d.slots[0].t, d.slots[0].i); this.click(arr, k, d.button === 2); }
      else {
        // 左键: 平均分; 右键: 每格放 1 个
        let total = c.count;
        const per = d.button === 2 ? 1 : Math.max(1, Math.floor(total / d.slots.length));
        for (const { t, i } of d.slots) {
          if (total <= 0) break;
          const [arr, k] = this.ref(t, i), sl = arr[k];
          const give = Math.min(per, total, maxStack(c.item) - (sl ? sl.count : 0));
          if (give <= 0) continue;
          if (sl) sl.count += give; else arr[k] = { ...c, count: give };
          total -= give;
        }
        c.count = total; if (total <= 0) this.cursor = null;
      }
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
  craftAll() {
    let guard = 0;
    while (this.out && guard++ < 200) {
      const left = this.inv.add(this.out.item, this.out.count, this.out.dur);
      if (left) { this.inv.remove(this.out.item, this.out.count - left); break; }
      sfx.craft();
      this.game.stats.crafted[this.out.item] = (this.game.stats.crafted[this.out.item] || 0) + this.out.count;
      for (let i = 0; i < this.grid.length; i++) if (this.grid[i] && --this.grid[i].count <= 0) this.grid[i] = null;
      this.recompute();
    }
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

  // ---- 配方书 ----
  needs(r) {
    const m = new Map();
    const list = r.type === 'shaped' ? r.rows.flat().filter(Boolean) : r.items;
    for (const it of list) m.set(it, (m.get(it) || 0) + 1);
    return m;
  }
  fits(r) {
    if (!this.cw) return false;
    if (r.type === 'shaped') return r.rows.length <= this.cw && r.rows[0].length <= this.cw;
    return r.items.length <= this.cw * this.cw;
  }
  canCraft(r) { if (!this.fits(r)) return false; for (const [it, n] of this.needs(r)) if (this.inv.count(it) < n) return false; return true; }
  bookClick(key, act) {
    if (act === 'auto') { this.autoPlace(key); return; }
    this.sel = key; this.render();
  }
  autoPlace(outKey) {
    const opts = RECIPES.filter((r) => r.out === outKey && this.fits(r));
    if (!opts.length) { this.game.toast('需要工作台 (3×3 合成)'); return; }
    // 先把格子里已有的东西放回背包
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i]) { this.inv.add(this.grid[i].item, this.grid[i].count, this.grid[i].dur); this.grid[i] = null; }
    const r = opts.find((o) => [...this.needs(o)].every(([it, n]) => this.inv.count(it) >= n));
    if (!r) { this.game.toast('材料不够,看看右边还缺什么'); this.recompute(); this.render(); return; }
    const need = this.needs(r);
    // 能做几份? 每个格子放同样数量,点一次输出就消耗每格 1 个
    let N = 64;
    for (const [it, n] of need) N = Math.min(N, Math.floor(this.inv.count(it) / n));
    N = Math.max(1, N);
    const cells = r.type === 'shaped' ? r.rows.flatMap((row, y) => row.map((c, x) => (c ? [y * this.cw + x, c] : null))).filter(Boolean) : r.items.map((c, i) => [i, c]);
    for (const [idx, it] of cells) { this.inv.remove(it, N); this.grid[idx] = { item: it, count: N }; }
    this.recompute(); this.render();
  }
  hintFor(item) {
    const HINT = { log: '砍树获得', leaves: '砍树叶获得', cobble: '挖石头获得', stone: '熔炉里烧圆石', sand: '挖沙子获得', dirt: '挖泥土获得', coal: '挖煤矿石,或熔炉里烧原木',
      iron_ore: '在地下挖铁矿石 (需要石镐)', copper_ore: '在地下挖铜矿石 (需要石镐)', ice: '在火星/月球地下挖冰', iron_ingot: '熔炉里烧铁矿石', copper_ingot: '熔炉里烧铜矿石',
      glass: '熔炉里烧沙子', ceramic: '熔炉里烧泥土', rocket_fuel: '熔炉里烧煤炭 (精炼)', stick: '2 块木板竖着摆' };
    return HINT[item] || '在世界里收集';
  }
  bookHTML() {
    const smeltOuts = [...new Set(Object.values(SMELT).map((v) => v[0]))];
    const outs = [...new Set([...RECIPES.map((r) => r.out), ...smeltOuts])];
    let list = '';
    for (const o of outs) {
      const smeltOnly = !RECIPES.some((r) => r.out === o);
      const ok = RECIPES.some((r) => r.out === o && this.canCraft(r)) || (smeltOnly && Object.entries(SMELT).some(([a, v]) => v[0] === o && this.inv.count(a) > 0));
      list += `<div class="bk ${ok ? 'can' : ''} ${this.sel === o ? 'sel' : ''} ${smeltOnly ? 'fur' : ''}" data-book="${o}" title="${itemName(o)}${smeltOnly ? ' (熔炉烧制)' : ''}"><img src="${itemIcon(o)}" alt="">${smeltOnly ? '<span class="fb">🔥</span>' : ''}</div>`;
    }
    let detail = '<div class="hint">点一下左边的物品,查看怎么做、还缺什么。<br>在背包里把鼠标放到物品上按 <b>R</b> 也可以。</div>';
    if (this.sel) {
      const rs = RECIPES.filter((r) => r.out === this.sel);
      detail = `<h4>${itemName(this.sel)}</h4>`;
      if (!rs.length) {
        const sm = Object.entries(SMELT).filter(([, v]) => v[0] === this.sel);
        if (sm.length) {
          detail += `<div class="note"><b>🔥 这个不是在工作台合成的,要在“熔炉”里烧。</b></div>`;
          // 只显示这颗星球上能找到的原料 (比如地球上烧玻璃只用沙子,红沙是火星的)
          const ONLY = { mars_sand: 'mars', moon_dust: 'moon', sat_sand: 'saturn' }, here = this.game.planetId;
          const usable = sm.filter(([inp]) => !ONLY[inp] || ONLY[inp] === here || this.inv.count(inp) > 0);
          const others = sm.filter(([inp]) => !usable.some((u) => u[0] === inp)).map(([inp]) => itemName(inp));
          if (others.length) detail += `<div class="note" style="opacity:.75">(${others.join('、')}在别的星球上才有,这里用不到)</div>`;
          for (const [inp] of usable) {
            const have = this.inv.count(inp);
            detail += `<div class="recipe"><div class="ing ${have ? 'ok' : 'bad'}" data-book="${inp}"><img src="${itemIcon(inp)}" alt=""> 原料: ${itemName(inp)} <span>${have} 个</span></div>
              <div class="note"><b>怎么做:</b><br>① 8 块圆石围一圈 (中间空) 合成<b>熔炉</b>,放到地上<br>② 对着熔炉按<b>右键</b>打开<br>③ <b>上格</b>放 ${itemName(inp)}<br>④ <b>下格</b>放燃料 (煤炭 / 木头 / 木板)<br>⑤ 等约 4 秒,从<b>右边</b>格子拿走 ${itemName(this.sel)}</div></div>`;
          }
        } else detail += `<div class="note">不能合成。${this.hintFor(this.sel)}。</div>`;
      }
      rs.forEach((r) => {
        const need = this.needs(r), ok = this.canCraft(r), big = !this.fits(r) && !(this.kind === 'table');
        let ing = '';
        for (const [it, n] of need) {
          const have = this.inv.count(it), good = have >= n;
          ing += `<div class="ing ${good ? 'ok' : 'bad'}" data-book="${it}"><img src="${itemIcon(it)}" alt=""> ${itemName(it)} <span>${have}/${n}</span></div>`;
        }
        let pat = '';
        if (r.type === 'shaped') pat = '<div class="pat">' + r.rows.map((row) => '<div>' + row.map((c) => `<i>${c ? `<img src="${itemIcon(c)}" alt="">` : ''}</i>`).join('') + '</div>').join('') + '</div>';
        else pat = '<div class="note">不限位置 (无序合成)</div>';
        detail += `<div class="recipe">${pat}<div class="ings">${ing}</div>
          <div class="note">产出 ×${r.n}${big ? ' · <b>需要工作台</b>' : ''}</div>
          <button class="auto" data-book="${this.sel}" data-act="auto" ${ok ? '' : 'disabled'}>${ok ? '自动放入合成格' : '材料不够 / 需要工作台'}</button></div>`;
      });
    }
    if (this.kind === 'furnace') {
      detail = '<h4>熔炉配方</h4>' + Object.entries(SMELT).map(([a, [b]]) => `<div class="ing"><img src="${itemIcon(a)}" alt=""> ${itemName(a)} ➜ <img src="${itemIcon(b)}" alt=""> ${itemName(b)}</div>`).join('') + '<div class="note">下面放燃料 (煤炭、木头)。</div>';
      list = '';
    }
    return `<div class="book"><h3>📖 配方书</h3><div class="bklist">${list}</div><div class="detail">${detail}</div></div>`;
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
  // ---- 创造背包 ----
  creativeGridHTML() {
    const q = (this.cq || '').trim().toLowerCase();
    return creativeKeys(this.ctab).filter((k) => !q || itemName(k).toLowerCase().includes(q) || k.includes(q)).map((k) => `<div class="citem" data-k="${k}" title="${itemName(k)}"><img src="${itemIcon(k)}" alt=""></div>`).join('') || '<div class="cnone">没有找到</div>';
  }
  renderCreative() {
    const inv = this.inv, sel = this.game.selected;
    let hb = '<div class="row">'; for (let i = 0; i < 9; i++) { const s = inv.slots[i]; hb += `<div class="slot ${i === sel ? 'selc' : ''}" data-hb="${i}" title="${s ? itemName(s.item) : ''}">${s ? `<img src="${itemIcon(s.item)}" alt="">${s.count > 1 ? `<span class="n">${s.count}</span>` : ''}` : ''}</div>`; }
    hb += '</div>';
    this.root.innerHTML = `<div class="panel cpanel"><h3>🎨 创造背包 <input id="c-search" placeholder="🔍 搜索方块…" value="${this.cq || ''}" autocomplete="off"><button id="c-house" class="hlink go">🏠 一键盖房子</button><button class="hlink" data-help="creative">❓ 怎么用</button></h3>
      <div class="ctabs">${TABS.map(([k, n]) => `<button class="ctab ${k === this.ctab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
      <div class="cgrid">${this.creativeGridHTML()}</div>
      <div class="sep"></div><div class="chint">点方块 = 放进当前选中的格子 (Shift+点 = 放进背包空位) · 点下面的格子选中它 · 右键清空</div>${hb}</div>`;
    const inp = $('c-search'); if (inp) inp.oninput = () => { this.cq = inp.value; this.root.querySelector('.cgrid').innerHTML = this.creativeGridHTML(); };
  }
  creativeClick(e) {
    const g = this.game, inv = this.inv;
    const tab = e.target.closest('[data-tab]'); if (tab) { e.preventDefault(); this.ctab = tab.dataset.tab; this.renderCreative(); return; }
    if (e.target.closest('#c-house')) { e.preventDefault(); g.closeUI(); g.buildHouseHere(); return; }
    const it = e.target.closest('.citem');
    if (it) {
      e.preventDefault(); const k = it.dataset.k, n = ITEMS[k].dur ? 1 : maxStack(k);
      if (e.shiftKey) { inv.add(k, n); } else { inv.slots[g.selected] = { item: k, count: n }; if (ITEMS[k].dur) inv.slots[g.selected].dur = ITEMS[k].dur; }
      sfx.click(); g.renderHotbar(); this.renderCreative(); return;
    }
    const hb = e.target.closest('[data-hb]');
    if (hb) { e.preventDefault(); const i = +hb.dataset.hb; if (e.button === 2) inv.slots[i] = null; else g.select(i); g.renderHotbar(); this.renderCreative(); }
  }
  render() {
    if (this.kind === 'creative') { this.renderCreative(); return; }
    const f = this.furnace;
    let top = '';
    if (this.cw) {
      let g = '';
      for (let y = 0; y < this.cw; y++) { g += '<div class="row">'; for (let x = 0; x < this.cw; x++) g += this.slotHTML('craft', y * this.cw + x, this.grid[y * this.cw + x]); g += '</div>'; }
      top = `<div class="craftbox"><div class="armbox"><small>盔甲</small>${this.slotHTML('arm', 0, this.game.armor[0])}<small>防御 ${this.game.armorPoints()}</small></div><div class="grid">${g}</div><div class="arrow">➜</div>${this.slotHTML('out', 0, this.out, 'big')}</div>`;
    } else if (this.kind === 'chest') {
      let g = ''; for (let r = 0; r < 3; r++) { g += '<div class="row">'; for (let c = 0; c < 9; c++) g += this.slotHTML('chest', r * 9 + c, this.chestSlots[r * 9 + c]); g += '</div>'; }
      top = `<div class="chestbox">${g}</div>`;
    } else if (f) {
      const flame = f.burnMax ? Math.max(0, f.burn / f.burnMax) : 0, prog = f.prog / SMELT_TIME;
      top = `<div class="craftbox furn"><div class="col">${this.slotHTML('fin', 0, f.inp)}<div class="flame"><i style="height:${flame * 100}%"></i></div>${this.slotHTML('ffuel', 0, f.fuel)}</div>
        <div class="arrow bar"><i style="width:${prog * 100}%"></i></div>${this.slotHTML('fout', 0, f.out, 'big')}</div>`;
    }
    const title = this.kind === 'table' ? UI.table : this.kind === 'furnace' ? UI.furnace : this.kind === 'chest' ? '📦 箱子' : UI.inventory;
    const rowHTML = (from, to) => { let h = '<div class="row">'; for (let i = from; i < to; i++) h += this.slotHTML('inv', i, this.inv.slots[i]); return h + '</div>'; };
    const oldScroll = this.root.querySelector('.detail')?.scrollTop || 0, oldList = this.root.querySelector('.bklist')?.scrollTop || 0;
    this.root.innerHTML = `<div class="panel"><h3>${title}<button class="hlink" data-help="${this.kind === 'furnace' ? 'furnace' : 'craft'}">❓ 怎么用</button></h3>${top}
      <div class="rows">${rowHTML(9, 18)}${rowHTML(18, 27)}${rowHTML(27, 36)}</div><div class="sep"></div>${rowHTML(0, 9)}</div>${this.kind === 'chest' ? '' : this.bookHTML()}
      <div id="cursor-item">${this.cursor ? `<img src="${itemIcon(this.cursor.item)}" alt=""><span class="n">${this.cursor.count > 1 ? this.cursor.count : ''}</span>` : ''}</div>`;
    const d = this.root.querySelector('.detail'), l = this.root.querySelector('.bklist');
    if (d) d.scrollTop = oldScroll; if (l) l.scrollTop = oldList;
    this.moveCursor();
  }
  // 每帧更新熔炉进度
  tick() { if (this.open && this.kind === 'furnace' && !this.drag) { this.root.classList.add('re'); this.render(); } }
}
