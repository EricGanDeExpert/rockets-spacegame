// 手机 / 平板触屏操作: 左边虚拟摇杆走路, 右边拖动转视角, 按钮挖/放/跳, 太空里有飞行按钮
const $ = (id) => document.getElementById(id);

export class TouchControls {
  constructor(game) {
    this.g = game; this.stick = null; this.look = null; this.last = '';
    const root = document.createElement('div'); root.id = 'touch';
    root.innerHTML = `
      <div id="tz-stick"></div><div id="tz-look"></div>
      <div id="st-base"><div id="st-knob"></div></div>
      <div id="tc-ground">
        <button id="tb-mine" class="tb big" aria-label="挖 / 攻击">⛏</button>
        <button id="tb-use" class="tb" aria-label="放置 / 使用">✋</button>
        <button id="tb-jump" class="tb" aria-label="跳">⤒</button>
        <button id="tb-run" class="tb sm" aria-label="跑">🏃</button>
        <button id="tb-drop" class="tb sm" aria-label="丢东西">🎁</button>
        <button id="tb-fly" class="tb sm" aria-label="飞行">🕊</button>
      </div>
      <div id="tc-space">
        <div class="sp-l"><button data-k="KeyA">◀</button><button data-k="KeyD">▶</button></div>
        <div class="sp-r"><button data-k="KeyW">加速</button><button data-k="KeyS">减速</button><button data-k="KeyX">刹车</button>
          <button data-a="KeyT">自动</button><button data-a="KeyL">降落</button><button data-a="BracketRight">⏩</button></div>
      </div>
      <div id="tc-menu">
        <button id="tm-rm">单个</button><button id="tm-pause">☰</button><button id="tm-inv">🎒</button><button id="tm-quest">📋</button><button id="tm-view">👁</button><button id="tm-chat">💬</button><button id="tm-help">❓</button>
      </div>`;
    document.body.appendChild(root);
    const opt = { passive: false };
    const stickZone = $('tz-stick'), lookZone = $('tz-look');
    stickZone.addEventListener('touchstart', (e) => this.stickStart(e), opt);
    stickZone.addEventListener('touchmove', (e) => this.stickMove(e), opt);
    stickZone.addEventListener('touchend', (e) => this.stickEnd(e), opt);
    stickZone.addEventListener('touchcancel', (e) => this.stickEnd(e), opt);
    lookZone.addEventListener('touchstart', (e) => this.lookStart(e), opt);
    lookZone.addEventListener('touchmove', (e) => this.lookMove(e), opt);
    lookZone.addEventListener('touchend', (e) => this.lookEnd(e), opt);
    lookZone.addEventListener('touchcancel', (e) => this.lookEnd(e), opt);
    this.hold('tb-mine', () => { if (game.mode === 'play') game.mouse.left = true; }, () => { game.mouse.left = false; });
    this.hold('tb-use', () => { if (game.mode === 'play') { game.mouse.right = true; game.placeCooldown = 0; } }, () => { game.mouse.right = false; });
    this.hold('tb-jump', () => { game.player.keys.Space = true; }, () => { game.player.keys.Space = false; });
    this.tap('tb-drop', () => game.dropHeld(false));
    this.tap('tb-fly', () => { if (game.creative) { game.player.fly = !game.player.fly; game.toast(game.player.fly ? '飞行: 开 (⤒ 上升)' : '飞行: 关', 1400); } else game.toast('创造模式才能飞行', 1400); });
    this.tap('tb-run', () => { this.run = !this.run; $('tb-run').classList.toggle('on', this.run); });
    // 太空按钮
    $('tc-space').querySelectorAll('button').forEach((b) => {
      if (b.dataset.k) this.holdEl(b, () => { game.player.keys[b.dataset.k] = true; }, () => { game.player.keys[b.dataset.k] = false; });
      else this.tapEl(b, () => game.spaceKey({ code: b.dataset.a, preventDefault() {} }));
    });
    // 菜单按钮
    this.tap('tm-rm', () => { const u = game.ui; u.rightMode = !u.rightMode; $('tm-rm').classList.toggle('on', u.rightMode); game.toast(u.rightMode ? '单个模式: 点格子 = 只放 / 只拿一个 (或一半)' : '普通模式: 点格子 = 整堆', 2200); });
    this.tap('tm-pause', () => game.touchPause());
    this.tap('tm-inv', () => { if (game.mode === 'play') game.openUI(game.creative ? 'creative' : 'inventory'); else if (game.mode === 'ui') game.closeUI(); });
    this.tap('tm-quest', () => { game.showQuests = !game.showQuests; game.renderQuests(); });
    this.tap('tm-view', () => game.touchView());
    this.tap('tm-chat', () => { if (game.net) game.openChat(); else game.toast('联机时才能聊天 (主菜单 → 联机游戏)'); });
    this.tap('tm-help', () => game.openHelp(game.helpTopicFor()));
    // 禁止长按菜单 / 双击缩放
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    let lastTap = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastTap < 300 && e.target.closest('#touch')) e.preventDefault(); lastTap = n; }, opt);
  }
  tapEl(el, fn) { el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); fn(); }, { passive: false }); el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('down'); }, { passive: false }); el.addEventListener('click', (e) => e.preventDefault()); }
  tap(id, fn) { this.tapEl($(id), fn); }
  holdEl(el, down, up) {
    const o = { passive: false };
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, o);
    const end = (e) => { e.preventDefault(); el.classList.remove('down'); up(); };
    el.addEventListener('touchend', end, o); el.addEventListener('touchcancel', end, o);
  }
  hold(id, down, up) { this.holdEl($(id), down, up); }

  // ---- 摇杆 ----
  stickStart(e) {
    e.preventDefault(); if (this.stick) return;
    const t = e.changedTouches[0]; this.stick = { id: t.identifier, x: t.clientX, y: t.clientY };
    const b = $('st-base'); b.style.left = t.clientX + 'px'; b.style.top = t.clientY + 'px'; b.classList.add('show'); $('st-knob').style.transform = 'translate(-50%,-50%)';
  }
  stickMove(e) {
    e.preventDefault(); if (!this.stick) return;
    for (const t of e.changedTouches) if (t.identifier === this.stick.id) {
      const R = 52; let dx = t.clientX - this.stick.x, dy = t.clientY - this.stick.y; const l = Math.hypot(dx, dy);
      if (l > R) { dx = dx / l * R; dy = dy / l * R; }
      $('st-knob').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      let ax = dx / R, ay = dy / R; const m = Math.hypot(ax, ay); if (m < 0.14) { ax = ay = 0; }
      this.g.player.axis = ax || ay ? { x: ax, y: ay } : null;
      this.g.player.keys.ControlLeft = this.run || m > 0.95;
    }
  }
  stickEnd(e) {
    e.preventDefault(); if (!this.stick) return;
    for (const t of e.changedTouches) if (t.identifier === this.stick.id) { this.stick = null; this.g.player.axis = null; this.g.player.keys.ControlLeft = !!this.run; $('st-base').classList.remove('show'); }
  }
  // ---- 拖动转视角 ----
  lookStart(e) { e.preventDefault(); if (this.look) return; const t = e.changedTouches[0]; this.look = { id: t.identifier, x: t.clientX, y: t.clientY }; }
  lookMove(e) {
    e.preventDefault(); if (!this.look) return;
    for (const t of e.changedTouches) if (t.identifier === this.look.id) {
      const g = this.g, dx = t.clientX - this.look.x, dy = t.clientY - this.look.y; this.look.x = t.clientX; this.look.y = t.clientY;
      if (g.mode === 'play') { g.player.yaw -= dx * 0.0052; g.player.pitch = Math.max(-1.55, Math.min(1.55, g.player.pitch - dy * 0.0052)); }
    }
  }
  lookEnd(e) { e.preventDefault(); if (!this.look) return; for (const t of e.changedTouches) if (t.identifier === this.look.id) this.look = null; }

  // 每帧: 根据游戏状态显示不同的按钮
  update() {
    const g = this.g, inGame = !$('hud').classList.contains('hidden') && !['menu', 'loading'].includes(g.mode) && !g.helpOpen;
    const mode = !inGame ? 'off' : g.mode === 'play' ? 'ground' : g.mode === 'space' ? 'space' : ['ascent', 'descent'].includes(g.mode) ? 'cine' : g.mode === 'ui' || g.mode === 'pause' ? 'ui' : 'off';
    const key = mode + (g.net ? 'n' : '') + (g.menuOpen ? 'm' : '');
    if (key === this.last) return; this.last = key;
    const r = $('touch'); r.dataset.mode = mode; r.classList.toggle('net', !!g.net);
    if (mode !== 'ground') { this.stick = null; this.look = null; g.player.axis = null; g.mouse.left = g.mouse.right = false; $('st-base').classList.remove('show'); if (mode !== 'space') for (const k of ['Space']) g.player.keys[k] = false; }
  }
}
