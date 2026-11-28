import * as THREE from 'three';
import { buildRocketMesh, setFlames } from './rocket.js';
import { R } from './zh.js';

const $ = (id) => document.getElementById(id);

// 升空与降落的过场 (在星球场景里进行)
export class Cinematic {
  constructor(game) { this.game = game; this.group = null; this.kind = null; }
  start(kind, rel, pad) {
    this.stop();
    this.kind = kind; this.t = 0; this.pad = pad; this.vy = 0; this.shown = -1;
    this.group = buildRocketMesh(rel);
    this.game.scene.add(this.group);
    this.alt = kind === 'ascent' ? 0 : 130;
    this.group.position.set(pad.x, pad.y + this.alt, pad.z);
  }
  stop() {
    if (this.group) { this.game.scene.remove(this.group); this.group = null; }
    this.kind = null; this.big('');
  }
  big(text) { const e = $('big-msg'); e.textContent = text; e.style.opacity = text ? 1 : 0; }

  update(dt) {
    const g = this.game, pad = this.pad;
    this.t += dt;
    let power = 0, shake = 0;
    if (this.kind === 'ascent') {
      if (this.t < 3.6) {
        const i = Math.min(3, Math.floor(this.t / 0.9));
        if (i !== this.shown) { this.shown = i; this.big(R.countdown[i]); }
        power = Math.max(0, (this.t - 2.4) / 1.2) * 0.6; shake = (this.t > 1.5 ? 0.05 : 0.015);
      } else {
        this.big('');
        this.vy += (3 + (this.t - 3.6) * 2.6) * dt;
        this.alt += this.vy * dt; power = 1;
      }
    } else {
      this.vy = -Math.max(2.4, this.alt * 0.5);
      this.alt += this.vy * dt; power = this.alt > 4 ? 0.9 : 0.4;
      if (this.alt <= 0) this.alt = 0;
    }
    this.power = power;
    this.group.position.set(pad.x + (Math.random() - 0.5) * shake, pad.y + this.alt, pad.z + (Math.random() - 0.5) * shake);
    setFlames(this.group, power, this.t);
    // 天空渐变: 高度越高越黑
    const f = Math.min(1, Math.max(0, this.alt / 110));
    const sky = new THREE.Color(g.planet.sky).lerp(new THREE.Color(0x000000), f);
    g.scene.background = sky; g.scene.fog.color.copy(sky); g.scene.fog.far = g.planet.fogFar * (1 + f * 8); g.scene.fog.near = g.planet.fogNear * (1 + f * 4);
    g.stars.visible = g.planet.atmosphere < 0.5 || f > 0.35;
    // 相机
    g.camera.position.set(pad.x + 15, pad.y + this.alt + 5, pad.z + 19);
    g.camera.rotation.order = 'YXZ';
    g.camera.lookAt(pad.x, pad.y + this.alt + 4, pad.z);
    if (this.kind === 'ascent' && this.alt > 140) g.enterSpace();
    if (this.kind === 'descent' && this.alt <= 0) g.finishLanding();
  }
}
