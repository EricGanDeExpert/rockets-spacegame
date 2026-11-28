import * as THREE from 'three';
import { blockColor, BY_KEY, getAtlas, tileUV } from './blocks.js';
import { ITEMS, itemIcon } from './items.js';

// ---------- 方块碎屑 ----------
export class Effects {
  constructor(game) { this.game = game; this.parts = []; this.geo = new THREE.BoxGeometry(0.13, 0.13, 0.13); }
  burst(x, y, z, key, n = 10) {
    const col = new THREE.Color(blockColor(key));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.7 + Math.random() * 0.5) }));
      m.position.set(x + (Math.random() - 0.5) * 0.8, y + (Math.random() - 0.5) * 0.8, z + (Math.random() - 0.5) * 0.8);
      this.game.scene.add(m);
      this.parts.push({ m, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3.5, vz: (Math.random() - 0.5) * 4, life: 0.7 + Math.random() * 0.5 });
    }
  }
  update(dt) {
    const g = 22 * (this.game.planet ? this.game.planet.gravity : 1);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt; p.vy -= g * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.m.scale.setScalar(Math.max(0.05, p.life * 1.4));
      if (p.life <= 0) { this.game.scene.remove(p.m); p.m.material.dispose(); this.parts.splice(i, 1); }
    }
  }
}

// ---------- 第一人称手持物品 ----------
export class Hand {
  constructor(game) {
    this.game = game; this.root = new THREE.Group(); this.key = null; this.swing = 0; this.t = 0; this.obj = null;
    game.camera.add(this.root); this.root.visible = false;
  }
  build(key) {
    if (this.obj) { this.root.remove(this.obj); this.obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.obj = null; }
    this.key = key; if (!key) return;
    const it = ITEMS[key], mk = { depthTest: false, depthWrite: false };
    if (it.block !== undefined) {
      const def = BY_KEY[key], g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
      const tiles = [def.tiles[1] || def.tiles[0], def.tiles[1] || def.tiles[0], def.tiles[0], def.tiles[2] || def.tiles[0], def.tiles[1] || def.tiles[0], def.tiles[1] || def.tiles[0]];
      tiles.forEach((t, i) => { const [u0, v0, u1, v1] = tileUV(t); uv.setXY(i * 4, u0, v1); uv.setXY(i * 4 + 1, u1, v1); uv.setXY(i * 4 + 2, u0, v0); uv.setXY(i * 4 + 3, u1, v0); });
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: getAtlas().tex, ...mk, alphaTest: 0.1 }));
      m.scale.setScalar(0.3); m.rotation.set(0.25, -0.6, 0); m.renderOrder = 999; this.obj = m; this.base = [0.45, -0.38, -0.72];
    } else {
      const tex = new THREE.TextureLoader().load(itemIcon(key)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, ...mk }));
      m.scale.setScalar(0.62); m.rotation.set(0.1, -0.5, 0.35); m.renderOrder = 999; this.obj = m; this.base = [0.5, -0.36, -0.72];
    }
    this.root.add(this.obj);
  }
  hit() { this.swing = 1; }
  update(dt, key, show, moving) {
    this.root.visible = show;
    if (!show) return;
    if (key !== this.key) this.build(key);
    if (!this.obj) return;
    this.t += dt * (moving ? 9 : 2); this.swing = Math.max(0, this.swing - dt * 3.2);
    const bob = moving ? 0.012 : 0.004, sw = Math.sin(this.swing * Math.PI);
    this.obj.position.set(this.base[0] - sw * 0.18, this.base[1] + Math.sin(this.t) * bob - sw * 0.12, this.base[2] - sw * 0.15);
    this.obj.rotation.x = (this.key && ITEMS[this.key] && ITEMS[this.key].block !== undefined ? 0.25 : 0.1) - sw * 0.9;
  }
}

// ---------- 云 ----------
export class Clouds {
  constructor(game) {
    this.game = game; this.n = 220;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.n); this.mesh.frustumCulled = false; this.mesh.visible = false;
    game.scene.add(this.mesh);
    this.items = []; const R = 340;
    for (let c = 0; c < 46; c++) {
      const cx = Math.random() * R - 60, cz = Math.random() * R - 60, parts = 3 + Math.floor(Math.random() * 3);
      for (let k = 0; k < parts && this.items.length < this.n; k++) this.items.push({ x: cx + (Math.random() - 0.5) * 12, z: cz + (Math.random() - 0.5) * 10, sx: 5 + Math.random() * 6, sz: 4 + Math.random() * 5 });
    }
    this.mesh.count = this.items.length; this.off = 0; this.R = R; this.dummy = new THREE.Object3D();
  }
  update(dt, show) {
    this.mesh.visible = show; if (!show) return;
    this.off = (this.off + dt * 2.2) % this.R;
    this.items.forEach((c, i) => {
      const x = ((c.x + this.off + 60) % this.R) - 60; this.dummy.position.set(x, 74, c.z); this.dummy.scale.set(c.sx, 1.6, c.sz); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
