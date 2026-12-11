// Multi-City India Battle Royale World Generator
// Supports Hyderabad, Bengaluru, Chennai, Mumbai, Goa & Kolkata with lazy 512x512 LRU chunks & LOS raycast

import { WORLD_SIZE, CHUNK_SIZE, GRID_CELL, WEAPONS, IS_TOUCH_DEVICE } from './config.js';
import { CITIES } from './cities.js';
import { getSprites } from './sprites.js';

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distToPolyline(px, py, pts) {
  let min = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < min) min = d;
  }
  return min;
}

export class CityWorld {
  constructor(cityId = 'hyderabad', seed = 500001) {
    this.cityId = CITIES[cityId] ? cityId : 'hyderabad';
    this.city = CITIES[this.cityId];
    this.pois = this.city.pois;
    this.rng = mulberry32(seed);
    this.sprites = getSprites();
    this.obstacles = [];
    this.loots = [];
    this.vehicles = [];
    this.grid = new Map();
    this.nextId = 1;

    // Lazy LRU Terrain Chunk Cache (keeps mobile RAM flat across any city!)
    this.chunkCache = new Map();
    this.maxCachedChunks = IS_TOUCH_DEVICE ? 14 : 24;
    this.lowResTerrain = IS_TOUCH_DEVICE;

    // Live animated City Metro / Local Train state
    this.metroProgress = 0.25;
    this.metroDir = 1;

    this._generateWorld();
    this.overviewCanvas = this._buildOverviewMap();
  }

  isOnBridgeOrIsland(x, y) {
    for (const isl of this.city.islands) {
      if (Math.hypot(x - isl.x, y - isl.y) < isl.r + 4) return true;
    }
    for (const b of this.city.bridges) {
      if (distToSegment(x, y, b.x1, b.y1, b.x2, b.y2) <= b.width * 0.56) return true;
    }
    return false;
  }

  isWater(x, y) {
    if (this.isOnBridgeOrIsland(x, y)) return false;
    for (const oc of this.city.oceans) {
      if (pointInPoly(x, y, oc.poly)) return true;
    }
    for (const lk of this.city.lakes) {
      if (pointInPoly(x, y, lk.poly)) return true;
    }
    for (const rv of this.city.rivers) {
      if (distToPolyline(x, y, rv.pts) < rv.width * 0.52) return true;
    }
    return false;
  }

  isOnRoad(x, y) {
    for (const r of this.city.roads) {
      if (distToPolyline(x, y, r.pts) <= r.w * 0.55) return true;
    }
    return false;
  }

  _gridKey(cx, cy) { return `${cx},${cy}`; }

  _insertGrid(obs) {
    const pad = obs.radius + 40;
    const minX = Math.floor((obs.x - pad) / GRID_CELL);
    const maxX = Math.floor((obs.x + pad) / GRID_CELL);
    const minY = Math.floor((obs.y - pad) / GRID_CELL);
    const maxY = Math.floor((obs.y + pad) / GRID_CELL);
    obs._cells = [];
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const k = this._gridKey(cx, cy);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(obs);
        obs._cells.push(k);
      }
    }
  }

  removeObstacle(obs) {
    obs.dead = true;
    if (obs._cells) {
      for (const k of obs._cells) {
        const arr = this.grid.get(k);
        if (arr) {
          const idx = arr.indexOf(obs);
          if (idx !== -1) arr.splice(idx, 1);
        }
      }
    }
  }

  queryObstacles(x, y, range) {
    const minX = Math.floor((x - range) / GRID_CELL);
    const maxX = Math.floor((x + range) / GRID_CELL);
    const minY = Math.floor((y - range) / GRID_CELL);
    const maxY = Math.floor((y + range) / GRID_CELL);
    const seen = new Set();
    const out = [];
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const arr = this.grid.get(this._gridKey(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const o = arr[i];
          if (!o.dead && !seen.has(o.id)) {
            seen.add(o.id);
            out.push(o);
          }
        }
      }
    }
    return out;
  }

  // Real Line-of-Sight raycast so monuments, buses, stalls, boulders & crates block bot vision
  hasLineOfSight(ax, ay, bx, by) {
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    const halfD = Math.hypot(bx - ax, by - ay) * 0.5 + 80;
    const obs = this.queryObstacles(mx, my, halfD);
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.type === 'tree') continue;
      if (distToSegment(o.x, o.y, ax, ay, bx, by) < o.radius * 0.88) return false;
    }
    return true;
  }

  addObstacle(cfg) {
    const obs = {
      id: this.nextId++,
      dead: false,
      hitFlash: 0,
      scale: 1,
      angle: 0,
      destructible: false,
      hp: 99999,
      maxHp: 99999,
      ...cfg
    };
    this.obstacles.push(obs);
    this._insertGrid(obs);
    return obs;
  }

  spawnLoot(x, y, lootData) {
    const angle = this.rng() * Math.PI * 2;
    const d = 12 + this.rng() * 24;
    this.loots.push({
      id: this.nextId++,
      x: Math.max(80, Math.min(WORLD_SIZE - 80, x + Math.cos(angle) * d)),
      y: Math.max(80, Math.min(WORLD_SIZE - 80, y + Math.sin(angle) * d)),
      ...lootData
    });
  }

  spawnCrateDrops(x, y, isGold = false) {
    const r = this.rng;
    if (isGold) {
      const pool = ['ak47', 'm416', 'sniper', 'lmg', 'shotgun'];
      const wid = pool[Math.floor(r() * pool.length)];
      const w = WEAPONS[wid];
      this.spawnLoot(x, y, { kind: 'weapon', weaponId: wid });
      this.spawnLoot(x, y, { kind: 'ammo', ammoType: w.ammoType, amount: Math.max(12, w.magSize * 2) });
      this.spawnLoot(x, y, { kind: 'scope', scope: r() < 0.45 ? 8 : 4 });
      const gearKind = ['vest', 'helmet', 'backpack'][Math.floor(r() * 3)];
      this.spawnLoot(x, y, { kind: gearKind, level: r() < 0.45 ? 3 : 2 });
      if (r() < 0.65) this.spawnLoot(x, y, { kind: 'consumable', itemId: 'biryani', amount: 1 });
      else this.spawnLoot(x, y, { kind: 'consumable', itemId: 'chai', amount: 1 });
      this.spawnLoot(x, y, { kind: 'frag', amount: 2 });
      return;
    }

    // Standard Wooden Crates (~48% gun, ~52% gear/ammo/utility/scarce meds)
    const roll = r();
    if (roll < 0.48) {
      const pool = ['pistol', 'pistol', 'pistol', 'smg', 'smg', 'shotgun', 'ak47', 'm416'];
      const wid = pool[Math.floor(r() * pool.length)];
      const w = WEAPONS[wid];
      this.spawnLoot(x, y, { kind: 'weapon', weaponId: wid });
      this.spawnLoot(x, y, { kind: 'ammo', ammoType: w.ammoType, amount: Math.max(10, Math.round(w.magSize * 1.5)) });
    } else if (roll < 0.76) {
      const gearKind = ['vest', 'helmet', 'backpack'][Math.floor(r() * 3)];
      this.spawnLoot(x, y, { kind: gearKind, level: r() < 0.78 ? 1 : 2 });
      const ammoType = ['9mm', '12g', '556', '762'][Math.floor(r() * 4)];
      this.spawnLoot(x, y, { kind: 'ammo', ammoType, amount: ammoType === '12g' ? 6 : 20 });
    } else if (roll < 0.90) {
      if (r() < 0.52) this.spawnLoot(x, y, { kind: 'scope', scope: r() < 0.75 ? 2 : 4 });
      else this.spawnLoot(x, y, { kind: 'frag', amount: 2 });
      const ammoType = ['9mm', '556', '762'][Math.floor(r() * 3)];
      this.spawnLoot(x, y, { kind: 'ammo', ammoType, amount: 20 });
    } else {
      if (r() < 0.68) this.spawnLoot(x, y, { kind: 'consumable', itemId: 'biscuit', amount: 2 });
      else this.spawnLoot(x, y, { kind: 'consumable', itemId: 'chai', amount: 1 });
    }

    const bonusMed = r();
    if (bonusMed < 0.16) this.spawnLoot(x, y, { kind: 'consumable', itemId: 'biscuit', amount: 1 });
    else if (bonusMed < 0.22) this.spawnLoot(x, y, { kind: 'consumable', itemId: 'chai', amount: 1 });
  }

  _canPlaceProp(x, y, radius, allowWater = false) {
    if (x < 140 || x > WORLD_SIZE - 140 || y < 140 || y > WORLD_SIZE - 140) return false;
    if (!allowWater && this.isWater(x, y)) return false;
    const near = this.queryObstacles(x, y, radius + 120);
    for (const o of near) {
      if (Math.hypot(x - o.x, y - o.y) < radius + o.radius + 14) return false;
    }
    return true;
  }

  _landmarkHitRadius(lm) {
    if (lm === 'uppal' || lm === 'gachibowli') return 112;
    if (lm === 'golconda' || lm === 'vidhanasoudha' || lm === 'victoria') return 102;
    if (lm === 'charminar' || lm === 'gateway' || lm === 'centralstation') return 92;
    if (lm === 'cybertowers' || lm === 'falaknuma' || lm === 'salarjung' || lm === 'aguada') return 86;
    if (lm === 'buddha' || lm === 'clocktower' || lm === 'lighthouse' || lm === 'durgambridge' || lm === 'howrahbridge') return 50;
    return 78;
  }

  _generateWorld() {
    const r = this.rng;
    const stallsPool = this.city.stalls || ['stall_chai'];
    const vehSprite = this.city.vehicleSprite || 'auto';
    const treeSprite = this.city.treeSprite || 'gulmohar';

    // 1. Place Iconic Non-Climbable 2D Landmark Figures at each POI
    for (const poi of this.pois) {
      const lm = poi.landmark;
      const hitR = this._landmarkHitRadius(lm);
      const lx = poi.x;
      const ly = poi.y + (poi.offsetY || 0);

      this.addObstacle({
        type: 'landmark',
        sprite: lm,
        x: lx,
        y: ly,
        radius: hitR,
        poiId: poi.id,
        label: poi.name
      });

      if (poi.extra) {
        this.addObstacle({
          type: 'landmark',
          sprite: poi.extra.sprite,
          x: poi.x + poi.extra.dx,
          y: poi.y + poi.extra.dy,
          radius: poi.extra.r
        });
      }

      // Regional bilingual street stalls
      const stallCount = poi.stalls || 0;
      for (let i = 0; i < stallCount; i++) {
        const ang = (i / stallCount) * Math.PI * 2 + 0.35;
        const d = hitR + 135 + r() * 80;
        const sx = poi.x + Math.cos(ang) * d;
        const sy = poi.y + Math.sin(ang) * d;
        if (this._canPlaceProp(sx, sy, 46)) {
          this.addObstacle({
            type: 'stall',
            sprite: stallsPool[i % stallsPool.length],
            x: sx, y: sy, radius: 44
          });
        }
      }

      // Park City Buses near major urban POIs
      if (poi.tier === 'gold' || poi.tier === 'high') {
        const bx = poi.x + (r() < 0.5 ? -1 : 1) * (hitR + 155);
        const by = poi.y + (r() - 0.5) * 220;
        if (this._canPlaceProp(bx, by, 54)) {
          this.addObstacle({
            type: 'bus', sprite: 'bus', x: bx, y: by, radius: 50,
            angle: r() < 0.5 ? 0 : Math.PI * 0.5
          });
        }
      }

      // Golden Hot-Drop Crate (~10 punches) at gold/high landmarks
      if (poi.tier === 'gold' || poi.tier === 'high') {
        const gx = poi.x + (poi.id === 'hussainsagar' ? 86 : hitR + 48);
        const gy = poi.y + (poi.id === 'hussainsagar' ? 12 : 28);
        if (!this.isWater(gx, gy)) {
          this.addObstacle({
            type: 'crate', sprite: 'crate_gold', isGold: true,
            x: gx, y: gy, radius: 25, destructible: true, hp: 220, maxHp: 220
          });
        }
      }

      // Punchable wooden crates (~5 punches each)
      const crateCount = poi.tier === 'gold' ? 9 : 7;
      for (let i = 0; i < crateCount; i++) {
        const ang = r() * Math.PI * 2;
        const d = hitR + 62 + r() * (poi.radius * 0.68);
        const cx = poi.x + Math.cos(ang) * d;
        const cy = poi.y + Math.sin(ang) * d;
        if (this._canPlaceProp(cx, cy, 26)) {
          this.addObstacle({
            type: 'crate', sprite: 'crate', isGold: false,
            x: cx, y: cy, radius: 24, destructible: true, hp: 110, maxHp: 110
          });
        }
      }

      // Sparse starter ground loot (1 starter gun + 1 gear/ammo/frag item)
      for (let i = 0; i < 2; i++) {
        const ang = r() * Math.PI * 2;
        const d = hitR + 85 + r() * 270;
        const lx2 = poi.x + Math.cos(ang) * d;
        const ly2 = poi.y + Math.sin(ang) * d;
        if (!this.isWater(lx2, ly2)) {
          if (i === 0) {
            const wPool = poi.tier === 'gold' ? ['pistol', 'pistol', 'smg', 'shotgun'] : ['pistol', 'pistol', 'smg'];
            const wid = wPool[Math.floor(r() * wPool.length)];
            this.spawnLoot(lx2, ly2, { kind: 'weapon', weaponId: wid });
            this.spawnLoot(lx2 + 18, ly2, { kind: 'ammo', ammoType: WEAPONS[wid].ammoType, amount: WEAPONS[wid].magSize });
          } else {
            const gRoll = r();
            if (gRoll < 0.55) {
              const gk = r() < 0.45 ? 'vest' : r() < 0.8 ? 'backpack' : 'helmet';
              this.spawnLoot(lx2, ly2, { kind: gk, level: 1 });
            } else if (gRoll < 0.80) {
              this.spawnLoot(lx2, ly2, { kind: 'frag', amount: 1 });
            } else {
              this.spawnLoot(lx2, ly2, { kind: 'consumable', itemId: 'biscuit', amount: 1 });
            }
          }
        }
      }

      // Park Drivable City Vehicles (Autos / Mumbai Kaali-Peeli / Kolkata Yellow Cabs!)
      const autoCount = poi.tier === 'gold' ? 2 : 1;
      for (let i = 0; i < autoCount; i++) {
        let ax = poi.x + (r() - 0.5) * 440;
        let ay = poi.y + (r() - 0.5) * 440;
        if (poi.id === 'hussainsagar') { ax = 4420; ay = 3320 + i * 240; }
        if (!this.isWater(ax, ay) && this._canPlaceProp(ax, ay, 34)) {
          this.vehicles.push({
            id: this.nextId++,
            x: ax, y: ay, vx: 0, vy: 0,
            angle: r() * Math.PI * 2, speed: 0, radius: 26,
            hp: 220, maxHp: 220, driver: null, dead: false, hitFlash: 0,
            spriteBase: vehSprite
          });
        }
      }
    }

    // 2. Scatter City Trees (Gulmohar or Coastal Palms), Boulders & Roadside Crates
    for (let i = 0; i < 360; i++) {
      const x = 220 + r() * (WORLD_SIZE - 440);
      const y = 220 + r() * (WORLD_SIZE - 440);
      if (this.isOnRoad(x, y) || this.isWater(x, y)) continue;
      if (!this._canPlaceProp(x, y, 36)) continue;

      const roll = r();
      if (roll < 0.28) {
        this.addObstacle({
          type: 'boulder', sprite: 'boulder', x, y,
          radius: 28 + r() * 10, destructible: true, hp: 160, maxHp: 160
        });
      } else if (roll < 0.86) {
        this.addObstacle({
          type: 'tree', sprite: treeSprite, x, y,
          radius: 22, canopyR: 44, destructible: true, hp: 110, maxHp: 110
        });
      } else {
        this.addObstacle({
          type: 'crate', sprite: 'crate', isGold: false, x, y,
          radius: 24, destructible: true, hp: 110, maxHp: 110
        });
      }
    }
  }

  updateMetro(dt) {
    this.metroProgress += dt * 0.022 * this.metroDir;
    if (this.metroProgress >= 1) { this.metroProgress = 1; this.metroDir = -1; }
    else if (this.metroProgress <= 0) { this.metroProgress = 0; this.metroDir = 1; }
  }

  getMetroPose() {
    const line = this.city.transitLine;
    if (!line || line.length < 2) return { x: -9999, y: -9999, angle: 0 };
    const segs = line.length - 1;
    const raw = this.metroProgress * segs;
    const idx = Math.min(segs - 1, Math.floor(raw));
    const t = raw - idx;
    const [x1, y1] = line[idx];
    const [x2, y2] = line[idx + 1];
    return {
      x: x1 + (x2 - x1) * t,
      y: y1 + (y2 - y1) * t,
      angle: Math.atan2(y2 - y1, x2 - x1) + (this.metroDir < 0 ? Math.PI : 0)
    };
  }

  getTerrainChunk(cx, cy) {
    const key = `${cx},${cy}`;
    if (this.chunkCache.has(key)) {
      const val = this.chunkCache.get(key);
      this.chunkCache.delete(key);
      this.chunkCache.set(key, val);
      return val;
    }

    const scale = this.lowResTerrain ? 0.5 : 1;
    const size = CHUNK_SIZE * scale;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.translate(-cx * CHUNK_SIZE, -cy * CHUNK_SIZE);

    this._renderStaticTerrain(ctx, cx * CHUNK_SIZE, cy * CHUNK_SIZE, CHUNK_SIZE, CHUNK_SIZE);

    this.chunkCache.set(key, c);
    if (this.chunkCache.size > this.maxCachedChunks) {
      const oldest = this.chunkCache.keys().next().value;
      this.chunkCache.delete(oldest);
    }
    return c;
  }

  clearChunkCache(lowRes) {
    this.lowResTerrain = lowRes;
    this.chunkCache.clear();
  }

  _renderStaticTerrain(ctx, vx, vy, vw, vh) {
    const city = this.city;
    ctx.fillStyle = city.groundColor || '#8aa85a';
    ctx.fillRect(vx, vy, vw, vh);

    // District biome washes
    for (const b of city.biomes || []) {
      if (b.x + b.r < vx || b.x - b.r > vx + vw || b.y + b.r < vy || b.y - b.r > vy + vh) continue;
      const g = ctx.createRadialGradient(b.x, b.y, b.r * 0.15, b.x, b.y, b.r);
      g.addColorStop(0, b.col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(vx, vy, vw, vh);
    }

    // Subtle Surviv.io tactical grid
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.065)';
    ctx.lineWidth = 2;
    const step = 128;
    const gx0 = Math.floor(vx / step) * step;
    const gy0 = Math.floor(vy / step) * step;
    ctx.beginPath();
    for (let x = gx0; x <= vx + vw; x += step) { ctx.moveTo(x, vy); ctx.lineTo(x, vy + vh); }
    for (let y = gy0; y <= vy + vh; y += step) { ctx.moveTo(vx, y); ctx.lineTo(vx + vw, y); }
    ctx.stroke();

    // Plazas & Gardens
    for (const p of city.plazas || []) {
      ctx.fillStyle = p.col; ctx.strokeStyle = p.border; ctx.lineWidth = 6;
      ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
      ctx.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
    }

    // Airport Runways
    for (const rw of city.runways || []) {
      ctx.save();
      ctx.translate(rw.x, rw.y); ctx.rotate(rw.angle);
      ctx.fillStyle = '#3f4750'; ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 6;
      ctx.fillRect(-rw.w / 2, -rw.h / 2, rw.w, rw.h);
      ctx.strokeRect(-rw.w / 2, -rw.h / 2, rw.w, rw.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.setLineDash([28, 22]);
      ctx.beginPath(); ctx.moveTo(-rw.w / 2 + 40, 0); ctx.lineTo(rw.w / 2 - 40, 0); ctx.stroke();
      ctx.restore();
    }

    // Oceans & Golden Beaches (Chennai, Mumbai, Goa!)
    for (const oc of city.oceans || []) {
      ctx.save();
      ctx.beginPath();
      oc.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.lineWidth = oc.beachWidth || 160;
      ctx.strokeStyle = '#e9ca8b';
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.strokeStyle = '#7dd3fc';
      ctx.stroke();
      ctx.fillStyle = '#1e74a8';
      ctx.fill();
      ctx.restore();
    }

    // Rivers
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const rv of city.rivers || []) {
      ctx.strokeStyle = '#d4b483'; ctx.lineWidth = rv.width + 62;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#2d82b5'; ctx.lineWidth = rv.width;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }

    // Lakes
    for (const lk of city.lakes || []) {
      ctx.save();
      ctx.beginPath();
      lk.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.lineWidth = 52; ctx.strokeStyle = '#d4b483'; ctx.stroke();
      ctx.fillStyle = '#277eb3'; ctx.fill();
      ctx.restore();
    }

    // Lake / River Islands (Buddha Island, Ulsoor Island, Divar Island, Eco Park Island)
    for (const isl of city.islands || []) {
      ctx.fillStyle = '#d4b483'; ctx.strokeStyle = '#6b5134'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e7cf9e';
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r * 0.85, 0, Math.PI * 2); ctx.fill();
    }

    // Roads & Ring Roads
    for (const r of city.roads || []) {
      ctx.strokeStyle = '#333940'; ctx.lineWidth = r.w + 14;
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = r.isORR ? '#4b5563' : '#58616b'; ctx.lineWidth = r.w;
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.save();
      ctx.strokeStyle = r.isORR ? 'rgba(250, 204, 21, 0.7)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = r.isORR ? 5 : 4; ctx.setLineDash([28, 24]);
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.restore();
    }

    // Railways
    for (const rail of city.railways || []) {
      ctx.save();
      ctx.strokeStyle = '#3b302a'; ctx.lineWidth = 22;
      ctx.beginPath(); rail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#b6a89c'; ctx.lineWidth = 14; ctx.setLineDash([12, 18]); ctx.stroke();
      ctx.restore();
    }

    // Bridges & Piers
    for (const b of city.bridges || []) {
      const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
      const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
      ctx.save();
      ctx.translate(b.x1, b.y1); ctx.rotate(ang);
      ctx.fillStyle = b.wood ? '#9c6644' : b.cable ? '#64748b' : '#78818a';
      ctx.strokeStyle = b.wood ? '#3b2314' : '#1e293b'; ctx.lineWidth = 8;
      ctx.fillRect(0, -b.width / 2, len, b.width);
      ctx.strokeRect(0, -b.width / 2, len, b.width);
      if (b.wood) {
        ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 3;
        for (let x = 20; x < len; x += 26) {
          ctx.beginPath(); ctx.moveTo(x, -b.width / 2 + 4); ctx.lineTo(x, b.width / 2 - 4); ctx.stroke();
        }
      } else if (b.cable) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -b.width / 2 + 6); ctx.lineTo(len, -b.width / 2 + 6);
        ctx.moveTo(0, b.width / 2 - 6); ctx.lineTo(len, b.width / 2 - 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // City Transit Line (Metro / Local)
    if (city.transitLine && city.transitLine.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)'; ctx.lineWidth = 34;
      ctx.beginPath(); city.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x + 12, y + 14) : ctx.moveTo(x + 12, y + 14))); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 26;
      ctx.beginPath(); city.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = city.transitColor || '#0284c7'; ctx.lineWidth = 8;
      ctx.beginPath(); city.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.restore();
    }
  }

  _buildOverviewMap() {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const s = size / WORLD_SIZE;
    ctx.save();
    ctx.scale(s, s);
    this._renderStaticTerrain(ctx, 0, 0, WORLD_SIZE, WORLD_SIZE);

    for (const o of this.obstacles) {
      if (o.type === 'landmark') {
        const sp = this.sprites[o.sprite];
        if (sp) {
          const drawScale = 1.65;
          ctx.drawImage(sp.canvas, o.x - sp.anchorX * drawScale, o.y - sp.anchorY * drawScale, sp.canvas.width * drawScale, sp.canvas.height * drawScale);
        }
      } else if (o.type === 'tree') {
        ctx.fillStyle = '#2d6a36';
        ctx.beginPath(); ctx.arc(o.x, o.y, 44, 0, Math.PI * 2); ctx.fill();
      } else if (o.type === 'boulder') {
        ctx.fillStyle = '#9ca3af';
        ctx.beginPath(); ctx.arc(o.x, o.y, 34, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // Crisp POI Labels
    ctx.textAlign = 'center';
    for (const poi of this.pois) {
      const px = poi.x * s, py = poi.y * s;
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(poi.name.toUpperCase(), px, py - 26);
      ctx.fillStyle = poi.tier === 'gold' ? '#fde047' : '#ffffff';
      ctx.fillText(poi.name.toUpperCase(), px, py - 26);
    }

    return c;
  }
}

// Keep backward-compatible alias
export const HyderabadWorld = CityWorld;
