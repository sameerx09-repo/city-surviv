// Multi-City India Battle Royale World Generator
// Supports Hyderabad, Bengaluru, Chennai, Mumbai, Goa & Kolkata with lazy 512x512 LRU chunks & LOS raycast

import { WORLD_SIZE, CHUNK_SIZE, GRID_CELL, WEAPONS, IS_TOUCH_DEVICE } from './config.js';
import { CITIES } from './cities.js';
import { getSprites } from './sprites.js';

const OSM_MAPS = {};

const CITY_THEMES = {
  hyderabad: {
    pave: '#dcd5c6', overview: '#87a858', park: '#75a23e',
    roofs: [
      { fill: '#ebd3a7', shade: '#d4b580', hi: '#f6e6c5', ac: '#c9b694' },
      { fill: '#7db0ac', shade: '#5e928e', hi: '#9cc8c5', ac: '#a7ccc9' },
      { fill: '#d17f5c', shade: '#ae5f3e', hi: '#e59d7e', ac: '#c78c73' },
      { fill: '#ded3bf', shade: '#bfb29a', hi: '#efe6d5', ac: '#cbc2b1' }
    ]
  },
  bangalore: {
    pave: '#d8d8cf', overview: '#7ea450', park: '#64983a',
    roofs: [
      { fill: '#7bb0b8', shade: '#5a8e96', hi: '#9ecad1', ac: '#b2ccd1' },
      { fill: '#e6d3ad', shade: '#cab386', hi: '#f4e6ca', ac: '#c4b496' },
      { fill: '#cc8260', shade: '#a76141', hi: '#e19f80', ac: '#be8c74' },
      { fill: '#b8c4cf', shade: '#92a1af', hi: '#d4dde6', ac: '#9fb0bf' }
    ]
  },
  chennai: {
    pave: '#e3d8c3', overview: '#8ca85a', park: '#719e3f',
    roofs: [
      { fill: '#e8c488', shade: '#c9a161', hi: '#f7dca9', ac: '#c9ad7e' },
      { fill: '#d47c57', shade: '#b05b38', hi: '#e89b79', ac: '#c9886c' },
      { fill: '#74adaa', shade: '#558d8a', hi: '#95c9c6', ac: '#9dc4c2' },
      { fill: '#eee2c8', shade: '#d1c19f', hi: '#faf1dd', ac: '#d4c8ae' }
    ]
  },
  mumbai: {
    pave: '#dcd6cb', overview: '#8b9d62', park: '#6f9b3e',
    roofs: [
      { fill: '#e6d6b8', shade: '#c9b692', hi: '#f5ead3', ac: '#c8bca6' },
      { fill: '#cf7c5e', shade: '#ab5a3e', hi: '#e39a7f', ac: '#c48670' },
      { fill: '#7ca7b5', shade: '#5d8796', hi: '#9cc2cf', ac: '#a3bec7' },
      { fill: '#d6c6a5', shade: '#b5a37e', hi: '#eae0c8', ac: '#c2b69c' }
    ]
  },
  goa: {
    pave: '#83ab4e', overview: '#7aa446', park: '#669435', isLushTown: true,
    roofs: [
      { fill: '#d4714c', shade: '#ae502e', hi: '#e88e6b', ac: '#c97e62' }, // Portuguese Terracotta
      { fill: '#f0e5ce', shade: '#d4c4a5', hi: '#fbf4e4', ac: '#d8cdb8' }, // Whitewash Villa
      { fill: '#e5bc73', shade: '#c4994e', hi: '#f5d496', ac: '#cfb07a' }, // Warm Ochre
      { fill: '#78aca5', shade: '#578a83', hi: '#98c7c0', ac: '#9ac0ba' }  // Coastal Teal
    ]
  },
  kolkata: {
    pave: '#ded4c0', overview: '#83a156', park: '#69973b',
    roofs: [
      { fill: '#e5c17d', shade: '#c49d57', hi: '#f4d9a2', ac: '#c9ae7b' }, // Colonial Ochre
      { fill: '#cf7757', shade: '#a95537', hi: '#e39679', ac: '#c2816a' }, // Heritage Terracotta
      { fill: '#88ac96', shade: '#668a74', hi: '#a7c7b3', ac: '#a2bdac' }, // Heritage Sage
      { fill: '#ebe1cd', shade: '#cdc0a6', hi: '#f7f0e1', ac: '#cfc6b3' }  // Marble Cream
    ]
  }
};

function smoothChaikin(pts, closed = false, passes = 2) {
  let cur = pts;
  for (let p = 0; p < passes; p++) {
    if (cur.length < 3) break;
    const next = [];
    if (!closed) next.push(cur[0]);
    const limit = closed ? cur.length : cur.length - 1;
    for (let i = 0; i < limit; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % cur.length];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function computePolyBounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0], y = pts[i][1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

export function registerOsmMap(cityId, raw) {
  if (!raw || !Array.isArray(raw.roads)) return;
  // Precompute fast AABB bounds for every clean curated Hyderabad boulevard
  const roads = raw.roads.map(r => ({
    t: r.t || 2,
    w: r.t === 1 ? 126 : r.t === 2 ? 102 : 78,
    pts: r.pts,
    b: computePolyBounds(r.pts)
  }));
  // Sort so tertiary draws first, then secondary, then primary/trunk on top
  roads.sort((a, b) => b.t - a.t);

  const crosswalks = Array.isArray(raw.crosswalks) ? raw.crosswalks : [];

  const waters = (raw.waters || []).map(w => ({
    name: w.name || '',
    pts: w.pts,
    b: w.b || computePolyBounds(w.pts)
  }));
  const rivers = (raw.rivers || []).map(rv => ({
    name: rv.name || '',
    pts: rv.pts,
    w: 118,
    b: computePolyBounds(rv.pts)
  }));
  const parks = (raw.parks || []).map(pk => ({
    name: pk.name || '',
    pts: pk.pts,
    b: pk.b || computePolyBounds(pk.pts)
  }));
  const rails = (raw.rails || []).map(pts => ({ pts, b: computePolyBounds(pts) }));
  const runways = (raw.runways || []).map(pts => ({ pts, b: computePolyBounds(pts) }));

  // Map OSM POIs to crisp existing Hyderabad landmark sprites & loot tiers
  const spriteMap = {
    charminar: { sprite: 'charminar', tier: 'gold', stalls: 6 },
    hussainsagar: { sprite: 'buddha', tier: 'gold', stalls: 0 },
    tankbund: { sprite: 'paradise', tier: 'high', stalls: 4 },
    golconda: { sprite: 'golconda', tier: 'gold', stalls: 2 },
    hitec: { sprite: 'cybertowers', tier: 'gold', stalls: 2, extra: { sprite: 'ikea', dx: 210, dy: 140, r: 72 } },
    durgam: { sprite: 'durgambridge', tier: 'high', stalls: 1 },
    begumpet: { sprite: 'airport', tier: 'high', stalls: 1 },
    secunderabad: { sprite: 'clocktower', tier: 'high', stalls: 3 },
    banjara: { sprite: 'villa', tier: 'mid', stalls: 2 },
    jubilee: { sprite: 'villa', tier: 'mid', stalls: 1 },
    ameerpet: { sprite: 'metrostation', tier: 'mid', stalls: 3 },
    salarjung: { sprite: 'salarjung', tier: 'mid', stalls: 3 },
    abids: { sprite: 'kphb', tier: 'mid', stalls: 4 },
    somajiguda: { sprite: 'thub', tier: 'mid', stalls: 2 },
    mehdipatnam: { sprite: 'metrostation', tier: 'mid', stalls: 2 },
    osmania: { sprite: 'falaknuma', tier: 'high', stalls: 2 }
  };

  const pois = (raw.pois || []).map(p => {
    const m = spriteMap[p.id] || { sprite: 'villa', tier: 'mid', stalls: 2 };
    return {
      id: p.id,
      name: p.name,
      sub: p.sub,
      x: p.x,
      y: p.y,
      radius: p.radius || 460,
      landmark: m.sprite,
      tier: m.tier,
      stalls: m.stalls || 0,
      extra: m.extra || null
    };
  });

  // Real Buddha Island inside Hussain Sagar + wooden pier connecting to Tank Bund shore
  const buddhaPoi = pois.find(p => p.id === 'hussainsagar');
  const tankPoi = pois.find(p => p.id === 'tankbund');
  const islands = buddhaPoi ? [{ x: buddhaPoi.x, y: buddhaPoi.y, r: 132 }] : [];
  const bridges = (buddhaPoi && tankPoi)
    ? [{ x1: buddhaPoi.x, y1: buddhaPoi.y, x2: tankPoi.x - 40, y2: tankPoi.y + 40, width: 78, wood: true }]
    : [];

  // Real projected Hyderabad Metro Blue/Red corridor: HITEC -> Ameerpet -> Begumpet -> Secunderabad
  const byId = (id) => pois.find(p => p.id === id);
  const transitLine = ['hitec', 'jubilee', 'ameerpet', 'begumpet', 'secunderabad']
    .map(byId).filter(Boolean).map(p => [p.x, p.y]);

  OSM_MAPS[cityId] = {
    roads,
    crosswalks,
    waters,
    rivers,
    parks,
    rails,
    runways,
    pois,
    islands,
    bridges,
    transitLine,
    quickPois: ['charminar', 'tankbund', 'hitec', 'golconda', 'begumpet', 'secunderabad']
  };
}

export function getOsmMap(cityId) {
  return OSM_MAPS[cityId] || null;
}

function boxOverlaps(b, vx, vy, vw, vh, pad = 0) {
  return !(b[2] + pad < vx || b[0] - pad > vx + vw || b[3] + pad < vy || b[1] - pad > vy + vh);
}

function segmentIntersectsAABB(ax, ay, bx, by, rx, ry, rw, rh) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const checks = [
    [-dx, ax - rx],
    [dx, rx + rw - ax],
    [-dy, ay - ry],
    [dy, ry + rh - ay]
  ];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0], q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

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
    this.theme = CITY_THEMES[this.cityId] || CITY_THEMES.hyderabad;
    this.osm = OSM_MAPS[this.cityId] || null;
    this.pois = this.osm ? this.osm.pois : this.city.pois;
    this.quickPois = this.osm ? this.osm.quickPois : this.city.quickPois;
    this.rng = mulberry32(seed);
    this.sprites = getSprites();
    this.obstacles = [];
    this.buildings = []; // Stylized buildings (solid hipped rooftops + enterable CQB interiors!)
    this.wallRects = []; // Axis-aligned collision & LOS walls from buildings
    this.wallGrid = new Map();
    this.loots = [];
    this.vehicles = [];
    this.grid = new Map();
    this.nextId = 1;

    // Pre-smooth roads, lakes, oceans, rivers & detect crosswalks for non-OSM cities too!
    if (!this.osm) {
      this._preparePolishedCityGeometry();
    }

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
    const islands = this.osm ? this.osm.islands : this.city.islands;
    const bridges = this.osm ? this.osm.bridges : this.city.bridges;
    for (const isl of islands) {
      if (Math.hypot(x - isl.x, y - isl.y) < isl.r + 4) return true;
    }
    for (const b of bridges) {
      if (distToSegment(x, y, b.x1, b.y1, b.x2, b.y2) <= b.width * 0.56) return true;
    }
    return false;
  }

  isWater(x, y) {
    if (this.isOnBridgeOrIsland(x, y)) return false;
    if (this.osm) {
      // Real OSM roads crossing Musi River / Durgam Cheruvu act as walkable/drivable bridges!
      if (this.isOnRoad(x, y)) return false;
      for (let i = 0; i < this.osm.waters.length; i++) {
        const w = this.osm.waters[i];
        const b = w.b;
        if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
        if (pointInPoly(x, y, w.pts)) return true;
      }
      for (let i = 0; i < this.osm.rivers.length; i++) {
        const rv = this.osm.rivers[i];
        const b = rv.b;
        if (x < b[0] - 70 || x > b[2] + 70 || y < b[1] - 70 || y > b[3] + 70) continue;
        if (distToPolyline(x, y, rv.pts) < rv.w * 0.48) return true;
      }
      return false;
    }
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

  _preparePolishedCityGeometry() {
    const c = this.city;
    this.smoothRoads = (c.roads || []).map(r => {
      const closed = r.pts.length >= 4 && Math.hypot(r.pts[0][0] - r.pts[r.pts.length - 1][0], r.pts[0][1] - r.pts[r.pts.length - 1][1]) < 40;
      const sm = smoothChaikin(r.pts, closed, 2);
      if (closed) sm.push(sm[0]);
      const w = Math.max(92, Math.round((r.w || 84) * 1.15));
      return { isORR: !!r.isORR, w, pts: sm, b: computePolyBounds(sm) };
    });
    this.smoothLakes = (c.lakes || []).map(lk => {
      const sm = smoothChaikin(lk.poly, true, 2);
      return { name: lk.name || '', pts: sm, b: computePolyBounds(sm) };
    });
    this.smoothOceans = (c.oceans || []).map(oc => {
      const sm = smoothChaikin(oc.poly, true, 1);
      return { beachWidth: oc.beachWidth || 160, pts: sm, b: computePolyBounds(sm) };
    });
    this.smoothRivers = (c.rivers || []).map(rv => {
      const sm = smoothChaikin(rv.pts, false, 2);
      return { w: rv.width || 160, pts: sm, b: computePolyBounds(sm) };
    });

    // Auto-place crisp zebra crosswalks near major city intersections
    const cw = [];
    const used = [];
    for (let i = 0; i < this.smoothRoads.length; i++) {
      const ri = this.smoothRoads[i];
      for (let pi = 1; pi < ri.pts.length - 1; pi += 3) {
        const [x, y] = ri.pts[pi];
        if (x < 300 || x > WORLD_SIZE - 300 || y < 300 || y > WORLD_SIZE - 300) continue;
        if (this.isWater(x, y)) continue;
        let hitsOther = false;
        for (let j = 0; j < this.smoothRoads.length; j++) {
          if (i === j) continue;
          if (distToPolyline(x, y, this.smoothRoads[j].pts) < 62) { hitsOther = true; break; }
        }
        if (!hitsOther) continue;
        if (used.some(([ux, uy]) => Math.hypot(x - ux, y - uy) < 340)) continue;
        const next = ri.pts[Math.min(ri.pts.length - 1, pi + 1)];
        const ang = Math.atan2(next[1] - y, next[0] - x);
        const cx = Math.round(x + Math.cos(ang) * 76);
        const cy = Math.round(y + Math.sin(ang) * 76);
        if (!this.isWater(cx, cy)) {
          cw.push([cx, cy, Number(ang.toFixed(2)), Math.min(114, ri.w - 8)]);
          used.push([x, y]);
        }
      }
    }
    this.autoCrosswalks = cw.slice(0, 48);
  }

  isOnRoad(x, y, extraPad = 0) {
    if (this.osm) {
      for (let i = 0; i < this.osm.roads.length; i++) {
        const r = this.osm.roads[i];
        const pad = r.w * 0.55 + extraPad;
        const b = r.b;
        if (x < b[0] - pad || x > b[2] + pad || y < b[1] - pad || y > b[3] + pad) continue;
        if (distToPolyline(x, y, r.pts) <= pad) return true;
      }
      return false;
    }
    const rList = this.smoothRoads || this.city.roads;
    for (let i = 0; i < rList.length; i++) {
      const r = rList[i];
      const pad = r.w * 0.55 + extraPad;
      if (r.b && (x < r.b[0] - pad || x > r.b[2] + pad || y < r.b[1] - pad || y > r.b[3] + pad)) continue;
      if (distToPolyline(x, y, r.pts) <= pad) return true;
    }
    return false;
  }

  _insertWall(rect) {
    rect.id = this.nextId++;
    this.wallRects.push(rect);
    const minX = Math.floor((rect.x - 16) / GRID_CELL);
    const maxX = Math.floor((rect.x + rect.w + 16) / GRID_CELL);
    const minY = Math.floor((rect.y - 16) / GRID_CELL);
    const maxY = Math.floor((rect.y + rect.h + 16) / GRID_CELL);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const k = this._gridKey(cx, cy);
        if (!this.wallGrid.has(k)) this.wallGrid.set(k, []);
        this.wallGrid.get(k).push(rect);
      }
    }
  }

  queryWalls(x, y, range) {
    if (!this.wallRects.length) return [];
    const minX = Math.floor((x - range) / GRID_CELL);
    const maxX = Math.floor((x + range) / GRID_CELL);
    const minY = Math.floor((y - range) / GRID_CELL);
    const maxY = Math.floor((y + range) / GRID_CELL);
    const seen = new Set();
    const out = [];
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const arr = this.wallGrid.get(this._gridKey(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const w = arr[i];
          if (!seen.has(w.id)) {
            seen.add(w.id);
            out.push(w);
          }
        }
      }
    }
    return out;
  }

  isInsideWall(x, y, pad = 0) {
    const walls = this.queryWalls(x, y, pad + 32);
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) return true;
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

  // Real Line-of-Sight raycast so monuments, buildings, buses, stalls, boulders & crates block bot vision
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
    const walls = this.queryWalls(mx, my, halfD);
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (segmentIntersectsAABB(ax, ay, bx, by, w.x, w.y, w.w, w.h)) return false;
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
    if (this.isInsideWall(x, y, radius + 8)) return false;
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
        if (poi.id === 'hussainsagar') {
        if (this.osm) {
          const tb = this.pois.find(p => p.id === 'tankbund');
          if (tb) { ax = tb.x + 80 + i * 70; ay = tb.y + 40; }
        } else {
          ax = 4420; ay = 3320 + i * 240;
        }
      }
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

    // 1.5. Mockup-Grade Stylized City Buildings & Shoreline Park Foliage across ALL 6 Cities!
    this._generateCityBuildings();
    this._generateShoreFoliage();

    // 2. Scatter City Trees (Gulmohar, Lush Bushes, Palms), Boulders & Roadside Crates
    const isCoastal = this.cityId === 'goa' || this.cityId === 'chennai' || this.cityId === 'mumbai';
    const scatterCount = 340;
    for (let i = 0; i < scatterCount; i++) {
      const x = 220 + r() * (WORLD_SIZE - 440);
      const y = 220 + r() * (WORLD_SIZE - 440);
      if (this.isOnRoad(x, y, 22) || this.isWater(x, y)) continue;
      if (!this._canPlaceProp(x, y, 36)) continue;

      const roll = r();
      if (roll < 0.22) {
        this.addObstacle({
          type: 'boulder', sprite: 'boulder', x, y,
          radius: 28 + r() * 10, destructible: true, hp: 160, maxHp: 160
        });
      } else if (roll < 0.84) {
        const spKey = isCoastal
          ? (roll < 0.56 ? 'palm' : roll < 0.72 ? 'gulmohar' : 'bush')
          : (roll < 0.48 ? 'gulmohar' : roll < 0.68 ? 'bush' : 'palm');
        this.addObstacle({
          type: 'tree', sprite: spKey, x, y,
          radius: 22, canopyR: 46, destructible: true, hp: 110, maxHp: 110
        });
      } else {
        this.addObstacle({
          type: 'crate', sprite: 'crate', isGold: false, x, y,
          radius: 24, destructible: true, hp: 110, maxHp: 110
        });
      }
    }
  }

  // Lush lakeside / beachfront foliage (Palms, Gulmohar blossoms, shade bushes & benches!) for ALL 6 cities
  _generateShoreFoliage() {
    const r = this.rng;
    const isCoastal = this.cityId === 'goa' || this.cityId === 'chennai' || this.cityId === 'mumbai';
    const tryPlaceShoreProp = (x, y, spKey, rad, ang = 0) => {
      if (x < 160 || x > WORLD_SIZE - 160 || y < 160 || y > WORLD_SIZE - 160) return false;
      if (this.isWater(x, y) || this.isOnRoad(x, y, 20) || this.isInsideWall(x, y, rad + 10)) return false;
      const near = this.queryObstacles(x, y, rad + 52);
      for (const o of near) {
        if (Math.hypot(x - o.x, y - o.y) < rad + o.radius + 10) return false;
      }
      this.addObstacle({
        type: spKey === 'bench' ? 'boulder' : 'tree',
        sprite: spKey, x, y, radius: rad, angle: ang,
        destructible: true, hp: spKey === 'bench' ? 80 : 110, maxHp: spKey === 'bench' ? 80 : 110
      });
      return true;
    };

    const waterPolys = this.osm
      ? this.osm.waters.slice(0, 5)
      : [...(this.smoothLakes || []), ...(this.smoothOceans || [])];

    for (const w of waterPolys) {
      const pts = w.pts;
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        if (segLen < 20) continue;
        const segAng = Math.atan2(y2 - y1, x2 - x1);
        for (const sign of [-1, 1]) {
          const nx = Math.cos(segAng + sign * Math.PI / 2);
          const ny = Math.sin(segAng + sign * Math.PI / 2);
          const tx = x1 + nx * 62;
          const ty = y1 + ny * 62;
          if (this.isWater(tx, ty)) continue;

          const roll = r();
          const distOut = 60 + r() * 52;
          const sp = isCoastal
            ? (roll < 0.62 ? 'palm' : roll < 0.82 ? 'bush' : 'gulmohar')
            : (roll < 0.34 ? 'palm' : roll < 0.70 ? 'gulmohar' : 'bush');
          tryPlaceShoreProp(x1 + nx * distOut, y1 + ny * distOut, sp, 22, r() * Math.PI * 2);

          if (i % 3 === 0 && r() < 0.65) {
            const mx = (x1 + x2) * 0.5 + nx * 46;
            const my = (y1 + y2) * 0.5 + ny * 46;
            tryPlaceShoreProp(mx, my, 'bench', 14, segAng);
          }
        }
      }
    }
  }

  _generateCityBuildings() {
    const r = this.rng;
    const roofThemes = this.theme.roofs;
    const roadList = this.osm ? this.osm.roads : (this.smoothRoads || []);
    const waterList = this.osm ? this.osm.waters.slice(0, 6) : [...(this.smoothLakes || []), ...(this.smoothOceans || [])];

    const isNearShoreParkBelt = (px, py) => {
      for (let i = 0; i < waterList.length; i++) {
        const w = waterList[i];
        const pad = w.beachWidth ? w.beachWidth * 0.62 : 112;
        if (px < w.b[0] - pad || px > w.b[2] + pad || py < w.b[1] - pad || py > w.b[3] + pad) continue;
        if (distToPolyline(px, py, w.pts) < pad) return true;
      }
      return false;
    };

    const canPlaceBuilding = (bx, by, bw, bh) => {
      if (bx < 150 || by < 150 || bx + bw > WORLD_SIZE - 150 || by + bh > WORLD_SIZE - 150) return false;
      const pts = [
        [bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh],
        [bx + bw / 2, by + bh / 2], [bx + bw / 2, by], [bx + bw / 2, by + bh],
        [bx, by + bh / 2], [bx + bw, by + bh / 2]
      ];
      for (const [px, py] of pts) {
        if (this.isWater(px, py) || this.isOnRoad(px, py, 24) || isNearShoreParkBelt(px, py)) return false;
      }
      if (this.osm) {
        for (const rw of this.osm.runways) {
          if (distToPolyline(bx + bw / 2, by + bh / 2, rw.pts) < 160) return false;
        }
      } else {
        for (const rw of this.city.runways || []) {
          if (Math.hypot(bx + bw / 2 - rw.x, by + bh / 2 - rw.y) < Math.max(rw.w, rw.h) * 0.55 + 90) return false;
        }
      }
      for (const poi of this.pois) {
        if (Math.hypot(bx + bw / 2 - poi.x, by + bh / 2 - poi.y) < 160) return false;
      }
      for (const b of this.buildings) {
        if (!(bx + bw + 24 < b.x || bx - 24 > b.x + b.w || by + bh + 24 < b.y || by - 24 > b.y + b.h)) {
          return false;
        }
      }
      const near = this.queryObstacles(bx + bw / 2, by + bh / 2, Math.max(bw, bh) * 0.7 + 36);
      for (const o of near) {
        if (o.x + o.radius + 10 > bx && o.x - o.radius - 10 < bx + bw &&
            o.y + o.radius + 10 > by && o.y - o.radius - 10 < by + bh) {
          return false;
        }
      }
      return true;
    };

    const addBuilding = (bx, by, bw, bh, enterable) => {
      const theme = roofThemes[Math.floor(r() * roofThemes.length)];
      const b = {
        x: Math.round(bx), y: Math.round(by),
        w: Math.round(bw), h: Math.round(bh),
        kind: enterable ? 'enterable' : 'solid',
        theme,
        walls: [],
        doors: [],
        doorSideA: r() < 0.5 ? 'south' : 'north',
        doorSideB: r() < 0.5 ? 'west' : 'east'
      };

      if (!enterable) {
        this._insertWall({ x: b.x, y: b.y, w: b.w, h: b.h });
      } else {
        const wt = 12;
        const dw = 60;
        const midX = b.x + Math.round((b.w - dw) / 2);
        const midY = b.y + Math.round((b.h - dw) / 2);

        const pushWall = (wx, wy, ww, wh) => {
          if (ww <= 2 || wh <= 2) return;
          const rect = { x: wx, y: wy, w: ww, h: wh };
          b.walls.push(rect);
          this._insertWall(rect);
        };

        if (b.doorSideA === 'north') {
          pushWall(b.x, b.y, midX - b.x, wt);
          pushWall(midX + dw, b.y, b.x + b.w - (midX + dw), wt);
          b.doors.push({ x: midX, y: b.y + wt, r: 34, start: 0, end: Math.PI * 0.5 });
        } else {
          pushWall(b.x, b.y, b.w, wt);
        }
        if (b.doorSideA === 'south') {
          pushWall(b.x, b.y + b.h - wt, midX - b.x, wt);
          pushWall(midX + dw, b.y + b.h - wt, b.x + b.w - (midX + dw), wt);
          b.doors.push({ x: midX, y: b.y + b.h - wt, r: 34, start: -Math.PI * 0.5, end: 0 });
        } else {
          pushWall(b.x, b.y + b.h - wt, b.w, wt);
        }
        if (b.doorSideB === 'west') {
          pushWall(b.x, b.y + wt, wt, midY - (b.y + wt));
          pushWall(b.x, midY + dw, wt, b.y + b.h - wt - (midY + dw));
          b.doors.push({ x: b.x + wt, y: midY, r: 34, start: 0, end: Math.PI * 0.5 });
        } else {
          pushWall(b.x, b.y + wt, wt, b.h - wt * 2);
        }
        if (b.doorSideB === 'east') {
          pushWall(b.x + b.w - wt, b.y + wt, wt, midY - (b.y + wt));
          pushWall(b.x + b.w - wt, midY + dw, wt, b.y + b.h - wt - (midY + dw));
          b.doors.push({ x: b.x + b.w - wt, y: midY, r: 34, start: Math.PI * 0.5, end: Math.PI });
        } else {
          pushWall(b.x + b.w - wt, b.y + wt, wt, b.h - wt * 2);
        }
        const splitX = b.x + Math.round(b.w * 0.52);
        const partH = Math.round(b.h * 0.44);
        pushWall(splitX, b.y + wt, 9, partH);
        b.doors.push({ x: splitX + 9, y: b.y + wt + partH, r: 28, start: 0, end: Math.PI * 0.5 });

        const c1x = b.x + Math.round(b.w * 0.27);
        const c1y = b.y + Math.round(b.h * 0.5);
        const c2x = b.x + Math.round(b.w * 0.77);
        const c2y = b.y + Math.round(b.h * 0.34);
        const isGold = r() < 0.14;
        this.addObstacle({
          type: 'crate', sprite: isGold ? 'crate_gold' : 'crate', isGold,
          x: c1x, y: c1y, radius: 22, destructible: true, hp: isGold ? 220 : 110, maxHp: isGold ? 220 : 110
        });
        if (r() < 0.72) {
          this.addObstacle({
            type: 'crate', sprite: 'crate', isGold: false,
            x: c2x, y: c2y, radius: 22, destructible: true, hp: 110, maxHp: 110
          });
        }
      }
      this.buildings.push(b);
    };

    // Pass 0: Curated Hero Tank Bund City Block for Hyderabad OSM
    if (this.osm && this.cityId === 'hyderabad') {
      const heroBlocks = [
        { x: 6600, y: 2440, w: 175, h: 155, enterable: false, themeIdx: 0 },
        { x: 6805, y: 2430, w: 165, h: 150, enterable: false, themeIdx: 1 },
        { x: 7000, y: 2440, w: 170, h: 165, enterable: false, themeIdx: 2 },
        { x: 6680, y: 2860, w: 225, h: 185, enterable: true, themeIdx: 3 },
        { x: 6940, y: 2870, w: 165, h: 160, enterable: false, themeIdx: 2 },
        { x: 6460, y: 3040, w: 175, h: 145, enterable: false, themeIdx: 0 }
      ];
      for (const hb of heroBlocks) {
        if (canPlaceBuilding(hb.x, hb.y, hb.w, hb.h)) {
          addBuilding(hb.x, hb.y, hb.w, hb.h, hb.enterable);
          const lastB = this.buildings[this.buildings.length - 1];
          if (lastB) lastB.theme = roofThemes[hb.themeIdx % roofThemes.length];
        }
      }
    }

    // Pass 1: Dense urban blocks right around every major landmark across ALL 6 cities!
    const perPoiCap = this.cityId === 'goa' ? 11 : 16;
    for (const poi of this.pois) {
      if (poi.id === 'hussainsagar') continue;
      let placed = 0;
      for (let tries = 0; tries < 85 && placed < perPoiCap; tries++) {
        const ang = r() * Math.PI * 2;
        const distR = 175 + r() * 580;
        const enterable = r() < 0.38;
        const bw = enterable ? (195 + r() * 50) : (130 + r() * 82);
        const bh = enterable ? (160 + r() * 42) : (110 + r() * 75);
        const bx = poi.x + Math.cos(ang) * distR - bw / 2;
        const by = poi.y + Math.sin(ang) * distR - bh / 2;
        if (canPlaceBuilding(bx, by, bw, bh)) {
          addBuilding(bx, by, bw, bh, enterable);
          placed++;
        }
      }
    }

    // Pass 2: Dense roadside city blocks lining every smooth boulevard!
    const maxBuildings = this.cityId === 'goa' ? 320 : 480;
    for (let i = 0; i < 1100 && this.buildings.length < maxBuildings; i++) {
      if (!roadList.length) break;
      const rd = roadList[Math.floor(r() * roadList.length)];
      if (!rd || rd.pts.length < 2) continue;
      const segIdx = Math.floor(r() * (rd.pts.length - 1));
      const [x1, y1] = rd.pts[segIdx];
      const [x2, y2] = rd.pts[segIdx + 1];
      const t = r();
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const ang = Math.atan2(y2 - y1, x2 - x1) + (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
      const enterable = r() < 0.34;
      const bw = enterable ? (195 + r() * 48) : (125 + r() * 85);
      const bh = enterable ? (158 + r() * 40) : (105 + r() * 74);
      const offset = rd.w * 0.5 + Math.max(bw, bh) * 0.52 + 28 + r() * 140;
      const bx = px + Math.cos(ang) * offset - bw / 2;
      const by = py + Math.sin(ang) * offset - bh / 2;
      if (canPlaceBuilding(bx, by, bw, bh)) {
        addBuilding(bx, by, bw, bh, enterable);
      }
    }
  }

  updateMetro(dt) {
    this.metroProgress += dt * 0.022 * this.metroDir;
    if (this.metroProgress >= 1) { this.metroProgress = 1; this.metroDir = -1; }
    else if (this.metroProgress <= 0) { this.metroProgress = 0; this.metroDir = 1; }
  }

  getMetroPose() {
    const line = this.osm ? this.osm.transitLine : this.city.transitLine;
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
    if (this.osm) {
      this._renderOsmTerrain(ctx, vx, vy, vw, vh);
      return;
    }
    const city = this.city;
    const theme = this.theme;
    const isOverview = vw >= WORLD_SIZE * 0.9;

    // 1. City-Authentic Urban Pavement (or Lush Goa Coastal Turf) + Architectural Slab Grid
    ctx.fillStyle = isOverview ? theme.overview : theme.pave;
    ctx.fillRect(vx, vy, vw, vh);

    // Subtle district biome washes (parks, gardens, heritage cores)
    for (const b of city.biomes || []) {
      if (b.x + b.r < vx || b.x - b.r > vx + vw || b.y + b.r < vy || b.y - b.r > vy + vh) continue;
      const g = ctx.createRadialGradient(b.x, b.y, b.r * 0.15, b.x, b.y, b.r);
      g.addColorStop(0, b.col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(vx, vy, vw, vh);
    }

    if (!isOverview) {
      ctx.strokeStyle = theme.isLushTown ? 'rgba(0, 0, 0, 0.055)' : 'rgba(71, 85, 105, 0.08)';
      ctx.lineWidth = 1.5;
      const step = 96;
      const gx0 = Math.floor(vx / step) * step;
      const gy0 = Math.floor(vy / step) * step;
      ctx.beginPath();
      for (let x = gx0; x <= vx + vw; x += step) { ctx.moveTo(x, vy); ctx.lineTo(x, vy + vh); }
      for (let y = gy0; y <= vy + vh; y += step) { ctx.moveTo(vx, y); ctx.lineTo(vx + vw, y); }
      ctx.stroke();
    }

    // 2. Plazas & Lush City Gardens (Cubbon Park, Lalbagh, Maidan, Heritage Plazas)
    for (const p of city.plazas || []) {
      ctx.fillStyle = p.col; ctx.strokeStyle = p.border; ctx.lineWidth = 6;
      ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
      ctx.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
    }

    // 3. Airport Runways
    for (const rw of city.runways || []) {
      ctx.save();
      ctx.translate(rw.x, rw.y); ctx.rotate(rw.angle);
      ctx.fillStyle = '#3b434d'; ctx.strokeStyle = '#1e242c'; ctx.lineWidth = 8;
      ctx.fillRect(-rw.w / 2, -rw.h / 2, rw.w, rw.h);
      ctx.strokeRect(-rw.w / 2, -rw.h / 2, rw.w, rw.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 5; ctx.setLineDash([32, 24]);
      ctx.beginPath(); ctx.moveTo(-rw.w / 2 + 40, 0); ctx.lineTo(rw.w / 2 - 40, 0); ctx.stroke();
      ctx.restore();
    }

    // 4. Oceans, Golden Beaches & Marine Drive Promenades (Chennai, Mumbai, Goa!)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const oc of this.smoothOceans || []) {
      if (!boxOverlaps(oc.b, vx, vy, vw, vh, 240)) continue;
      ctx.save();
      ctx.beginPath();
      oc.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      // Outer coastal green palm belt / promenade curb
      ctx.lineWidth = (oc.beachWidth || 160) + 110;
      ctx.strokeStyle = theme.park;
      ctx.stroke();
      // Golden sand beach or concrete Marine Drive seawall
      ctx.lineWidth = oc.beachWidth || 160;
      ctx.strokeStyle = this.cityId === 'mumbai' ? '#cfd5dc' : '#edd193';
      ctx.stroke();
      // Vibrant ocean fill + double bright turquoise wave foam!
      ctx.fillStyle = '#1f84bd';
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#6ec8f5';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.stroke();
      ctx.restore();
    }

    // 5. Rivers (Hooghly River, Cooum, Mandovi — Park Bank + Promenade + Bright Water!)
    for (const rv of this.smoothRivers || []) {
      if (!boxOverlaps(rv.b, vx, vy, vw, vh, 200)) continue;
      ctx.strokeStyle = theme.park; ctx.lineWidth = rv.w + 150;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#cfd4da'; ctx.lineWidth = rv.w + 54;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#2d8ec7'; ctx.lineWidth = rv.w;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = rv.w * 0.25;
      ctx.beginPath(); rv.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }

    // 6. Lakes (Ulsoor, Bellandur, Eco Park — Lush Planter + Segmented Promenade + Double Foam Water!)
    for (const lk of this.smoothLakes || []) {
      if (!boxOverlaps(lk.b, vx, vy, vw, vh, 240)) continue;
      ctx.save();
      ctx.beginPath();
      lk.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.lineWidth = 240; ctx.strokeStyle = '#cfd5dc'; ctx.stroke();
      ctx.lineWidth = 204; ctx.strokeStyle = theme.park; ctx.stroke();
      ctx.lineWidth = 84; ctx.strokeStyle = '#4a535e'; ctx.stroke();
      ctx.lineWidth = 74; ctx.strokeStyle = '#d3d8df'; ctx.stroke();
      ctx.fillStyle = '#2d92cf'; ctx.fill();
      ctx.lineWidth = 14; ctx.strokeStyle = '#7cd2f7'; ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)'; ctx.stroke();
      ctx.restore();
    }

    // 7. Lake / River Islands
    for (const isl of city.islands || []) {
      ctx.fillStyle = '#d4b483'; ctx.strokeStyle = '#6b5134'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e7cf9e';
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r * 0.85, 0, Math.PI * 2); ctx.fill();
    }

    // 8. Smooth Mockup-Grade City Boulevards (Sidewalks -> Dark Curb -> White Shoulders -> Slate Asphalt -> Centerlines -> Crosswalks!)
    const visRoads = (this.smoothRoads || []).filter(r => boxOverlaps(r.b, vx, vy, vw, vh, r.w + 46));
    if (!isOverview) {
      ctx.strokeStyle = '#64748b';
      for (const r of visRoads) {
        ctx.lineWidth = r.w + 36;
        ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
      ctx.strokeStyle = '#cfd4da';
      for (const r of visRoads) {
        ctx.lineWidth = r.w + 30;
        ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#242a32';
    for (const r of visRoads) {
      ctx.lineWidth = r.w + 8;
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    if (!isOverview) {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      for (const r of visRoads) {
        ctx.lineWidth = r.w + 2;
        ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
    }
    for (const r of visRoads) {
      ctx.strokeStyle = r.isORR ? '#444c57' : '#4d5561';
      ctx.lineWidth = r.w - 5;
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.save();
    for (const r of visRoads) {
      ctx.strokeStyle = r.isORR ? 'rgba(254, 240, 138, 0.78)' : 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = r.isORR ? 4.4 : 3.5;
      ctx.setLineDash([22, 18]);
      ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.restore();

    // Zebra Crosswalks at Major Junctions
    if (!isOverview && this.autoCrosswalks) {
      for (const [cx, cy, ang, cw] of this.autoCrosswalks) {
        if (cx < vx - 90 || cx > vx + vw + 90 || cy < vy - 90 || cy > vy + vh + 90) continue;
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
        const stripes = 6, span = cw - 12, stepS = span / stripes;
        for (let s = 0; s < stripes; s++) ctx.fillRect(-13, -span / 2 + s * stepS + 2, 26, stepS * 0.54);
        ctx.restore();
      }
    }

    // 9. Railways
    for (const rail of city.railways || []) {
      ctx.save();
      ctx.strokeStyle = '#3b302a'; ctx.lineWidth = 22;
      ctx.beginPath(); rail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#b6a89c'; ctx.lineWidth = 14; ctx.setLineDash([12, 18]); ctx.stroke();
      ctx.restore();
    }

    // 10. Bridges & Piers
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

    // 11. Mockup-Grade City Buildings (Gradient Hipped Rooftops + Enterable Open-Interior CQB Rooms!)
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.x + b.w < vx - 24 || b.x > vx + vw + 24 || b.y + b.h < vy - 24 || b.y > vy + vh + 24) continue;
      this._drawBuilding(ctx, b, isOverview);
    }

    // 12. City Transit Line (Metro / Local)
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

  // Option C: Pre-Baked Real OpenStreetMap Skeleton Rendered in Crisp Mockup-Grade Surviv.io 2D Style!
  _renderOsmTerrain(ctx, vx, vy, vw, vh) {
    const osm = this.osm;
    const isOverview = vw >= WORLD_SIZE * 0.9;

    // 1. Warm Urban Sandstone/Concrete Pavement Base + Subtle Architectural Slab Grid
    ctx.fillStyle = isOverview ? '#87a858' : '#dcd5c6';
    ctx.fillRect(vx, vy, vw, vh);

    if (!isOverview) {
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.08)';
      ctx.lineWidth = 1.5;
      const step = 96;
      const gx0 = Math.floor(vx / step) * step;
      const gy0 = Math.floor(vy / step) * step;
      ctx.beginPath();
      for (let x = gx0; x <= vx + vw; x += step) { ctx.moveTo(x, vy); ctx.lineTo(x, vy + vh); }
      for (let y = gy0; y <= vy + vh; y += step) { ctx.moveTo(vx, y); ctx.lineTo(vx + vw, y); }
      ctx.stroke();
    }

    // 2. Real OSM Parks (KBR National Park, Lumbini Park, Public Gardens, etc.)
    for (let i = 0; i < osm.parks.length; i++) {
      const pk = osm.parks[i];
      if (!boxOverlaps(pk.b, vx, vy, vw, vh, 40)) continue;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pk.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = '#74a142';
      ctx.fill();
      ctx.strokeStyle = '#537b2c';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Real OSM Musi River & Channels (Green Park Bank + Promenade + Bright Water)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < osm.rivers.length; i++) {
      const rv = osm.rivers[i];
      if (!boxOverlaps(rv.b, vx, vy, vw, vh, 170)) continue;
      ctx.strokeStyle = '#76a043';
      ctx.lineWidth = rv.w + 150;
      ctx.beginPath(); rv.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#cfd4da';
      ctx.lineWidth = rv.w + 54;
      ctx.beginPath(); rv.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#2d8ec7';
      ctx.lineWidth = rv.w;
      ctx.beginPath(); rv.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = rv.w * 0.28;
      ctx.beginPath(); rv.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }

    // 4. Real OSM Lakes (Lush Planter Park Strip -> Segmented Concrete Promenade -> Bright Foam Water!)
    for (let i = 0; i < osm.waters.length; i++) {
      const w = osm.waters[i];
      if (!boxOverlaps(w.b, vx, vy, vw, vh, 240)) continue;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      w.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      // Outer sidewalk border framing the lush waterfront planter
      ctx.lineWidth = 256;
      ctx.strokeStyle = '#5c6673';
      ctx.stroke();
      ctx.lineWidth = 246;
      ctx.strokeStyle = '#cfd5dc';
      ctx.stroke();
      // Lush green waterfront park lawn strip (like Tank Bund & Necklace Road!)
      ctx.lineWidth = 216;
      ctx.strokeStyle = '#4e7726';
      ctx.stroke();
      ctx.lineWidth = 204;
      ctx.strokeStyle = '#75a23e';
      ctx.stroke();
      // Inner curved concrete lakeside promenade walkway
      ctx.lineWidth = 86;
      ctx.strokeStyle = '#4a535e';
      ctx.stroke();
      ctx.lineWidth = 76;
      ctx.strokeStyle = '#d3d8df';
      ctx.stroke();
      // Subtle radial concrete promenade slab joints!
      if (!isOverview && i < 4) {
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
        ctx.lineWidth = 2;
        for (let pi = 0; pi < w.pts.length; pi++) {
          const [px1, py1] = w.pts[pi];
          const [px2, py2] = w.pts[(pi + 1) % w.pts.length];
          const segL = Math.hypot(px2 - px1, py2 - py1);
          if (segL < 18) continue;
          const ang = Math.atan2(py2 - py1, px2 - px1);
          const nx = -Math.sin(ang), ny = Math.cos(ang);
          const steps = Math.max(1, Math.floor(segL / 48));
          for (let s = 0; s < steps; s++) {
            const sx = px1 + ((px2 - px1) * s) / steps;
            const sy = py1 + ((py2 - py1) * s) / steps;
            if (sx < vx - 60 || sx > vx + vw + 60 || sy < vy - 60 || sy > vy + vh + 60) continue;
            ctx.beginPath();
            ctx.moveTo(sx - nx * 38, sy - ny * 38);
            ctx.lineTo(sx + nx * 38, sy + ny * 38);
            ctx.stroke();
          }
        }
      }
      // Vibrant lake fill + double cyan shoreline foam wave highlight!
      ctx.beginPath();
      w.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = '#2d92cf';
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#7cd2f7';
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.stroke();
      ctx.restore();
    }

    // 5. Real Buddha Statue Island & Wooden Pier inside Hussain Sagar
    for (const isl of osm.islands) {
      if (isl.x + isl.r < vx - 40 || isl.x - isl.r > vx + vw + 40 || isl.y + isl.r < vy - 40 || isl.y - isl.r > vy + vh + 40) continue;
      ctx.fillStyle = '#d4b483'; ctx.strokeStyle = '#6b5134'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e7cf9e';
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r * 0.84, 0, Math.PI * 2); ctx.fill();
    }
    for (const b of osm.bridges) {
      const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
      const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
      ctx.save();
      ctx.translate(b.x1, b.y1); ctx.rotate(ang);
      ctx.fillStyle = '#9c6644'; ctx.strokeStyle = '#3b2314'; ctx.lineWidth = 8;
      ctx.fillRect(0, -b.width / 2, len, b.width);
      ctx.strokeRect(0, -b.width / 2, len, b.width);
      ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 3;
      for (let x = 20; x < len; x += 26) {
        ctx.beginPath(); ctx.moveTo(x, -b.width / 2 + 4); ctx.lineTo(x, b.width / 2 - 4); ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Real Begumpet Airport Runway
    for (const rw of osm.runways) {
      if (!boxOverlaps(rw.b, vx, vy, vw, vh, 120)) continue;
      const [p1, p2] = [rw.pts[0], rw.pts[rw.pts.length - 1]];
      const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      ctx.save();
      ctx.translate((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2);
      ctx.rotate(ang);
      ctx.fillStyle = '#3b434d'; ctx.strokeStyle = '#1e242c'; ctx.lineWidth = 8;
      ctx.fillRect(-len / 2, -52, len, 104);
      ctx.strokeRect(-len / 2, -52, len, 104);
      ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 5; ctx.setLineDash([34, 24]);
      ctx.beginPath(); ctx.moveTo(-len / 2 + 60, 0); ctx.lineTo(len / 2 - 60, 0); ctx.stroke();
      ctx.restore();
    }

    // 7. Real Secunderabad Rail Lines
    for (let i = 0; i < osm.rails.length; i++) {
      const rl = osm.rails[i];
      if (!boxOverlaps(rl.b, vx, vy, vw, vh, 30)) continue;
      ctx.save();
      ctx.strokeStyle = '#3b302a'; ctx.lineWidth = 18;
      ctx.beginPath(); rl.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#b6a89c'; ctx.lineWidth = 10; ctx.setLineDash([10, 14]); ctx.stroke();
      ctx.restore();
    }

    // 8. Clean Smooth Curved OpenStreetMap Avenues (Sidewalk Curbs -> Asphalt -> Crisp Lane Markings!)
    const visRoads = [];
    for (let i = 0; i < osm.roads.length; i++) {
      const r = osm.roads[i];
      if (!boxOverlaps(r.b, vx, vy, vw, vh, r.w + 46)) continue;
      visRoads.push(r);
    }
    // Pass A: Sidewalk outer curb border & paved grey sidewalk apron (like the mockup!)
    if (!isOverview) {
      ctx.strokeStyle = '#64748b';
      for (let i = 0; i < visRoads.length; i++) {
        const r = visRoads[i];
        ctx.lineWidth = r.w + 36;
        ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
      ctx.strokeStyle = '#cfd4da';
      for (let i = 0; i < visRoads.length; i++) {
        const r = visRoads[i];
        ctx.lineWidth = r.w + 30;
        ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
    }
    // Pass B: Dark asphalt curb edge
    ctx.strokeStyle = '#242a32';
    for (let i = 0; i < visRoads.length; i++) {
      const r = visRoads[i];
      ctx.lineWidth = r.w + 8;
      ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    // Pass C: Crisp shoulder white trim + rich slate asphalt fill
    if (!isOverview) {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      for (let i = 0; i < visRoads.length; i++) {
        const r = visRoads[i];
        ctx.lineWidth = r.w + 2;
        ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
    }
    for (let i = 0; i < visRoads.length; i++) {
      const r = visRoads[i];
      ctx.strokeStyle = r.t === 1 ? '#454d58' : r.t === 2 ? '#4d5561' : '#57606d';
      ctx.lineWidth = r.w - 5;
      ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    // Pass D: Crisp White Dashed Centerlines
    ctx.save();
    for (let i = 0; i < visRoads.length; i++) {
      const r = visRoads[i];
      if (isOverview && r.t === 3) continue;
      ctx.strokeStyle = r.t === 1 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = r.t === 1 ? 4.2 : 3.4;
      ctx.setLineDash([22, 18]);
      ctx.beginPath(); r.pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.restore();

    // Pass E: Crisp White Zebra Crosswalks at Real Hyderabad Junctions!
    if (!isOverview && osm.crosswalks) {
      for (let i = 0; i < osm.crosswalks.length; i++) {
        const [cx, cy, ang, cw] = osm.crosswalks[i];
        if (cx < vx - 90 || cx > vx + vw + 90 || cy < vy - 90 || cy > vy + vh + 90) continue;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
        const stripes = 6;
        const span = cw - 12;
        const stepS = span / stripes;
        for (let s = 0; s < stripes; s++) {
          ctx.fillRect(-13, -span / 2 + s * stepS + 2, 26, stepS * 0.54);
        }
        ctx.restore();
      }
    }

    // 9. Option C Stylized City Buildings (Dense Hipped Rooftops + Open-Interior Buildings!)
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.x + b.w < vx - 24 || b.x > vx + vw + 24 || b.y + b.h < vy - 24 || b.y > vy + vh + 24) continue;
      this._drawBuilding(ctx, b, isOverview);
    }

    // 10. Hyderabad Metro Elevated Corridor
    if (osm.transitLine && osm.transitLine.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)'; ctx.lineWidth = 30;
      ctx.beginPath(); osm.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x + 10, y + 12) : ctx.moveTo(x + 10, y + 12))); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 22;
      ctx.beginPath(); osm.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 7;
      ctx.beginPath(); osm.transitLine.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.restore();
    }
  }

  _drawBuilding(ctx, b, isOverview = false) {
    ctx.save();
    // Soft architectural cast shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fillRect(b.x + 8, b.y + 8, b.w, b.h);

    if (b.kind === 'solid') {
      const inset = Math.min(24, Math.min(b.w, b.h) * 0.2);
      const ix = b.x + inset, iy = b.y + inset, iw = b.w - inset * 2, ih = b.h - inset * 2;

      // Gradient-Shaded 4-Facet Hipped Rooftop (top-left sunlit -> bottom-right shaded like mockup!)
      const gTop = ctx.createLinearGradient(b.x, b.y, b.x, iy);
      gTop.addColorStop(0, b.theme.hi);
      gTop.addColorStop(1, b.theme.fill);
      ctx.fillStyle = gTop;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(ix + iw, iy); ctx.lineTo(ix, iy);
      ctx.closePath(); ctx.fill();

      const gLeft = ctx.createLinearGradient(b.x, b.y, ix, b.y);
      gLeft.addColorStop(0, b.theme.hi);
      gLeft.addColorStop(1, b.theme.fill);
      ctx.fillStyle = gLeft;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y); ctx.lineTo(ix, iy);
      ctx.lineTo(ix, iy + ih); ctx.lineTo(b.x, b.y + b.h);
      ctx.closePath(); ctx.fill();

      const gShade = ctx.createLinearGradient(ix, iy, b.x + b.w, b.y + b.h);
      gShade.addColorStop(0, b.theme.fill);
      gShade.addColorStop(1, b.theme.shade);
      ctx.fillStyle = gShade;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w, b.y); ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.lineTo(b.x, b.y + b.h); ctx.lineTo(ix, iy + ih);
      ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix + iw, iy);
      ctx.closePath(); ctx.fill();

      // Flat upper roof deck with subtle sun gradient
      const gDeck = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
      gDeck.addColorStop(0, b.theme.hi);
      gDeck.addColorStop(1, b.theme.fill);
      ctx.fillStyle = gDeck;
      ctx.fillRect(ix, iy, iw, ih);

      // Crisp dark ink outline + beveled hip ridges
      ctx.strokeStyle = '#1e242c';
      ctx.lineWidth = isOverview ? 5 : 3.2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      if (!isOverview) {
        ctx.strokeStyle = 'rgba(30, 36, 44, 0.52)';
        ctx.lineWidth = 2;
        ctx.strokeRect(ix, iy, iw, ih);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y); ctx.lineTo(ix, iy);
        ctx.moveTo(b.x + b.w, b.y); ctx.lineTo(ix + iw, iy);
        ctx.moveTo(b.x, b.y + b.h); ctx.lineTo(ix, iy + ih);
        ctx.moveTo(b.x + b.w, b.y + b.h); ctx.lineTo(ix + iw, iy + ih);
        ctx.stroke();

        // Rooftop AC vent & skylight detail
        ctx.fillStyle = b.theme.ac;
        ctx.strokeStyle = '#27303a';
        ctx.lineWidth = 2;
        ctx.fillRect(ix + 10, iy + 10, 28, 22);
        ctx.strokeRect(ix + 10, iy + 10, 28, 22);
        ctx.strokeStyle = 'rgba(39, 48, 58, 0.4)';
        ctx.beginPath();
        ctx.moveTo(ix + 14, iy + 16); ctx.lineTo(ix + 34, iy + 16);
        ctx.moveTo(ix + 14, iy + 22); ctx.lineTo(ix + 34, iy + 22);
        ctx.moveTo(ix + 14, iy + 28); ctx.lineTo(ix + 34, iy + 28);
        ctx.stroke();
      }
    } else {
      // Enterable Open-Interior Building (clean floor tiles + thick walls + architect doorway arcs!)
      ctx.fillStyle = '#dadfe6';
      ctx.fillRect(b.x, b.y, b.w, b.h);

      if (!isOverview) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let tx = b.x + 28; tx < b.x + b.w; tx += 28) {
          ctx.moveTo(tx, b.y); ctx.lineTo(tx, b.y + b.h);
        }
        for (let ty = b.y + 28; ty < b.y + b.h; ty += 28) {
          ctx.moveTo(b.x, ty); ctx.lineTo(b.x + b.w, ty);
        }
        ctx.stroke();

        // Architect 90° doorway swing arcs (exact mockup signature detail!)
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
        ctx.lineWidth = 1.8;
        for (const d of b.doors || []) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, d.start, d.end);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + Math.cos(d.end) * d.r, d.y + Math.sin(d.end) * d.r);
          ctx.stroke();
        }
      }

      // Thick solid concrete walls
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#1e242c';
      ctx.lineWidth = 3;
      for (const w of b.walls) {
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }
    }
    ctx.restore();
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
