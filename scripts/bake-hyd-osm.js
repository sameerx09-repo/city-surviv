// Offline build script: Fetches real Central Hyderabad geography from OpenStreetMap (Overpass API),
// deduplicates tangled parallel dual-carriageways, applies Chaikin curve smoothing to lakes & avenues,
// detects major intersections for zebra crosswalks, and bakes public/maps/hyderabad-osm.json.

const fs = require('fs');
const path = require('path');

const WORLD_SIZE = 8192;
const BBOX = {
  south: 17.344,
  north: 17.464,
  west: 78.376,
  east: 78.514
};

function project(lat, lon) {
  const x = ((lon - BBOX.west) / (BBOX.east - BBOX.west)) * WORLD_SIZE;
  const y = ((BBOX.north - lat) / (BBOX.north - BBOX.south)) * WORLD_SIZE;
  return [Math.round(x), Math.round(y)];
}

function perpDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyDP(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxD = 0, idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(pts[i], pts[0], pts[end]);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    const left = simplifyDP(pts.slice(0, idx + 1), eps);
    const right = simplifyDP(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

// Chaikin corner-cutting for silky-smooth cartoon shorelines and curved avenues!
function smoothChaikin(pts, closed = false, passes = 1) {
  let cur = pts;
  for (let p = 0; p < passes; p++) {
    if (cur.length < 3) break;
    const next = [];
    if (!closed) next.push(cur[0]);
    const limit = closed ? cur.length : cur.length - 1;
    for (let i = 0; i < limit; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % cur.length];
      next.push([Math.round(a[0] * 0.75 + b[0] * 0.25), Math.round(a[1] * 0.75 + b[1] * 0.25)]);
      next.push([Math.round(a[0] * 0.25 + b[0] * 0.75), Math.round(a[1] * 0.25 + b[1] * 0.75)]);
    }
    if (!closed) next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(a) / 2;
}

function polyBounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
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

function stitchRings(ways) {
  const remaining = ways.map(w => w.slice()).filter(w => w.length >= 2);
  const rings = [];
  while (remaining.length) {
    let cur = remaining.shift();
    let changed = true;
    while (changed) {
      changed = false;
      const head = cur[0], tail = cur[cur.length - 1];
      if (head[0] === tail[0] && head[1] === tail[1] && cur.length >= 4) break;
      for (let i = 0; i < remaining.length; i++) {
        const w = remaining[i];
        const wh = w[0], wt = w[w.length - 1];
        if (Math.hypot(tail[0] - wh[0], tail[1] - wh[1]) < 12) {
          cur = cur.concat(w.slice(1));
          remaining.splice(i, 1); changed = true; break;
        } else if (Math.hypot(tail[0] - wt[0], tail[1] - wt[1]) < 12) {
          cur = cur.concat(w.slice(0, -1).reverse());
          remaining.splice(i, 1); changed = true; break;
        } else if (Math.hypot(head[0] - wt[0], head[1] - wt[1]) < 12) {
          cur = w.slice(0, -1).concat(cur);
          remaining.splice(i, 1); changed = true; break;
        } else if (Math.hypot(head[0] - wh[0], head[1] - wh[1]) < 12) {
          cur = w.slice(1).reverse().concat(cur);
          remaining.splice(i, 1); changed = true; break;
        }
      }
    }
    if (cur.length >= 4) rings.push(cur);
  }
  return rings;
}

// Merge connected road segments of the same tier into longer continuous smooth avenues
function mergeRoads(rawRoads) {
  const byTier = { 1: [], 2: [], 3: [] };
  for (const r of rawRoads) byTier[r.t].push(r.pts);

  const merged = [];
  for (const t of [1, 2, 3]) {
    const pool = byTier[t].slice();
    while (pool.length) {
      let cur = pool.shift();
      let grew = true;
      while (grew) {
        grew = false;
        const head = cur[0], tail = cur[cur.length - 1];
        for (let i = 0; i < pool.length; i++) {
          const w = pool[i];
          const wh = w[0], wt = w[w.length - 1];
          if (Math.hypot(tail[0] - wh[0], tail[1] - wh[1]) < 10) {
            cur = cur.concat(w.slice(1)); pool.splice(i, 1); grew = true; break;
          } else if (Math.hypot(tail[0] - wt[0], tail[1] - wt[1]) < 10) {
            cur = cur.concat(w.slice(0, -1).reverse()); pool.splice(i, 1); grew = true; break;
          } else if (Math.hypot(head[0] - wt[0], head[1] - wt[1]) < 10) {
            cur = w.slice(0, -1).concat(cur); pool.splice(i, 1); grew = true; break;
          } else if (Math.hypot(head[0] - wh[0], head[1] - wh[1]) < 10) {
            cur = w.slice(1).reverse().concat(cur); pool.splice(i, 1); grew = true; break;
          }
        }
      }
      merged.push({ t, pts: cur });
    }
  }
  return merged;
}

// Remove tangled parallel one-way dual carriageways & tiny stub lanes so streets stay clean & crisp!
function deduplicateRoads(roads) {
  // Prefer higher-tier, longer roads first
  roads.sort((a, b) => (a.t - b.t) || (polylineLength(b.pts) - polylineLength(a.pts)));
  const kept = [];
  const keptBounds = [];

  for (const r of roads) {
    const len = polylineLength(r.pts);
    if (len < (r.t === 3 ? 160 : 90)) continue;

    // Sample 5 points along this road; if >= 60% lie within 90px of already-kept roads, it's a parallel dual carriageway!
    const samples = [];
    for (let k = 0; k < 5; k++) {
      const idx = Math.min(r.pts.length - 1, Math.floor((k / 4) * (r.pts.length - 1)));
      samples.push(r.pts[idx]);
    }
    const rb = polyBounds(r.pts);
    let closeHits = 0;
    const thresh = r.t === 3 ? 105 : 88;

    for (const [sx, sy] of samples) {
      let near = false;
      for (let j = 0; j < kept.length; j++) {
        const kb = keptBounds[j];
        if (sx < kb[0] - thresh || sx > kb[2] + thresh || sy < kb[1] - thresh || sy > kb[3] + thresh) continue;
        if (distToPolyline(sx, sy, kept[j].pts) < thresh) {
          near = true;
          break;
        }
      }
      if (near) closeHits++;
    }
    if (closeHits >= 4) continue;

    // Smooth with Chaikin corner-cutting then simplify slightly for silky Bezier-like curves
    const smooth = simplifyDP(smoothChaikin(simplifyDP(r.pts, 28), false, 1), 10);
    if (smooth.length >= 2) {
      kept.push({ t: r.t, pts: smooth });
      keptBounds.push(polyBounds(smooth));
    }
  }
  return kept;
}

// Place crisp zebra crosswalks where major roads approach junctions
function computeCrosswalks(roads) {
  const major = roads.filter(r => r.t <= 2);
  const cw = [];
  const used = [];
  for (let i = 0; i < major.length; i++) {
    const pts = major[i].pts;
    const ends = [
      { pt: pts[0], next: pts[1] },
      { pt: pts[pts.length - 1], next: pts[pts.length - 2] }
    ];
    for (const e of ends) {
      if (!e.pt || !e.next) continue;
      const [x, y] = e.pt;
      if (x < 200 || x > WORLD_SIZE - 200 || y < 200 || y > WORLD_SIZE - 200) continue;
      // Check if near another major road junction
      let nearOther = false;
      for (let j = 0; j < major.length; j++) {
        if (i === j) continue;
        if (distToPolyline(x, y, major[j].pts) < 70) { nearOther = true; break; }
      }
      if (!nearOther) continue;
      if (used.some(([ux, uy]) => Math.hypot(x - ux, y - uy) < 220)) continue;
      const ang = Math.atan2(e.next[1] - y, e.next[0] - x);
      // Offset crosswalk slightly back from intersection center
      const cx = Math.round(x + Math.cos(ang) * 58);
      const cy = Math.round(y + Math.sin(ang) * 58);
      const w = major[i].t === 1 ? 76 : 62;
      cw.push([cx, cy, Number(ang.toFixed(2)), w]);
      used.push([cx, cy]);
    }
  }
  return cw.slice(0, 120);
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

async function queryOverpass(q) {
  let lastErr = null;
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      console.log(`Querying ${url}...`);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'CitySurvivMapBaker/1.1 (https://github.com/sameerx09-repo/city-surviv)'
        },
        body: 'data=' + encodeURIComponent(q)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json && Array.isArray(json.elements)) return json;
    } catch (err) {
      console.warn(`Mirror ${url} failed: ${err.message}`);
      lastErr = err;
    }
  }
  throw lastErr || new Error('All Overpass mirrors failed');
}

async function main() {
  const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  // Clean query: exclude link ramps so intersections don't tangle!
  const query = `
[out:json][timeout:60];
(
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["waterway"~"river|riverbank"](${b});
  relation["waterway"="riverbank"](${b});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${b});
  way["aeroway"="runway"](${b});
  way["railway"="rail"](${b});
  way["leisure"~"park|nature_reserve|golf_course"](${b});
  relation["leisure"~"park|nature_reserve"](${b});
);
out geom;
`;

  const data = await queryOverpass(query);
  console.log(`Fetched ${data.elements.length} clean OSM elements.`);

  const waters = [];
  const rivers = [];
  const parks = [];
  const rawRoads = [];
  const runways = [];
  const rails = [];

  for (const el of data.elements) {
    const tags = el.tags || {};

    if (el.type === 'way' && Array.isArray(el.geometry)) {
      const pts = el.geometry.map(g => project(g.lat, g.lon));
      if (pts.length < 2) continue;

      if (tags.natural === 'water' || tags.waterway === 'riverbank') {
        const simp = simplifyDP(pts, 22);
        if (simp.length >= 4 && polyArea(simp) > 14000) {
          const sm = simplifyDP(smoothChaikin(simp, true, 1), 12);
          waters.push({ name: tags.name || '', pts: sm, b: polyBounds(sm) });
        }
      } else if (tags.waterway === 'river') {
        const simp = simplifyDP(pts, 26);
        if (simp.length >= 2) {
          const sm = simplifyDP(smoothChaikin(simp, false, 1), 14);
          rivers.push({ name: tags.name || '', pts: sm });
        }
      } else if (tags.leisure) {
        const simp = simplifyDP(pts, 24);
        if (simp.length >= 4 && polyArea(simp) > 22000) {
          const sm = simplifyDP(smoothChaikin(simp, true, 1), 14);
          parks.push({ name: tags.name || '', pts: sm, b: polyBounds(sm) });
        }
      } else if (tags.aeroway === 'runway') {
        runways.push(simplifyDP(pts, 10));
      } else if (tags.railway === 'rail') {
        const simp = simplifyDP(pts, 28);
        if (simp.length >= 2) rails.push(simp);
      } else if (tags.highway) {
        const hw = tags.highway;
        const tier = (hw === 'motorway' || hw === 'trunk') ? 1 : (hw === 'primary' || hw === 'secondary') ? 2 : 3;
        const simp = simplifyDP(pts, 16);
        if (simp.length >= 2) rawRoads.push({ t: tier, pts: simp });
      }
    } else if (el.type === 'relation' && Array.isArray(el.members)) {
      const outerWays = el.members
        .filter(m => m.type === 'way' && m.role !== 'inner' && Array.isArray(m.geometry))
        .map(m => m.geometry.map(g => project(g.lat, g.lon)));
      const rings = stitchRings(outerWays);
      for (const ring of rings) {
        const simp = simplifyDP(ring, 24);
        if (simp.length < 4) continue;
        const area = polyArea(simp);
        if ((tags.natural === 'water' || tags.waterway === 'riverbank') && area > 14000) {
          const sm = simplifyDP(smoothChaikin(simp, true, 1), 12);
          waters.push({ name: tags.name || '', pts: sm, b: polyBounds(sm) });
        } else if (tags.leisure && area > 22000) {
          const sm = simplifyDP(smoothChaikin(simp, true, 1), 14);
          parks.push({ name: tags.name || '', pts: sm, b: polyBounds(sm) });
        }
      }
    }
  }

  const mergedRoads = mergeRoads(rawRoads);
  const cleanRoads = deduplicateRoads(mergedRoads);
  const crosswalks = computeCrosswalks(cleanRoads);

  const realPois = [
    { id: 'charminar', name: 'Charminar', sub: 'Laad Bazaar · Nimrah Café', lat: 17.3616, lon: 78.4747, radius: 520, lootTier: 3, landmark: 'charminar' },
    { id: 'hussainsagar', name: 'Hussain Sagar', sub: 'Buddha Statue · Necklace Rd', lat: 17.4156, lon: 78.4750, radius: 580, lootTier: 3, landmark: 'buddha' },
    { id: 'tankbund', name: 'Tank Bund', sub: 'Lakeside Promenade · Statues', lat: 17.4235, lon: 78.4810, radius: 460, lootTier: 2, landmark: 'tankbund' },
    { id: 'golconda', name: 'Golconda Fort', sub: 'Bala Hissar · Royal Citadel', lat: 17.3833, lon: 78.4011, radius: 540, lootTier: 3, landmark: 'golconda' },
    { id: 'hitec', name: 'HITEC City', sub: 'Cyber Towers · Mindspace', lat: 17.4486, lon: 78.3812, radius: 540, lootTier: 3, landmark: 'cybertowers' },
    { id: 'durgam', name: 'Durgam Cheruvu', sub: 'Cable Bridge · Secret Lake', lat: 17.4310, lon: 78.3895, radius: 480, lootTier: 2, landmark: 'cablebridge' },
    { id: 'begumpet', name: 'Begumpet Airport', sub: 'Old Runway & Hangars', lat: 17.4531, lon: 78.4675, radius: 500, lootTier: 3, landmark: 'airport' },
    { id: 'secunderabad', name: 'Secunderabad', sub: 'Clock Tower · Rail Junction', lat: 17.4344, lon: 78.5013, radius: 500, lootTier: 2, landmark: 'station' },
    { id: 'banjara', name: 'Banjara Hills', sub: 'Road No. 12 · Cafés', lat: 17.4126, lon: 78.4392, radius: 480, lootTier: 2, landmark: 'hills' },
    { id: 'jubilee', name: 'Jubilee Hills', sub: 'KBR Park · Film Nagar', lat: 17.4265, lon: 78.4148, radius: 500, lootTier: 2, landmark: 'kbr' },
    { id: 'ameerpet', name: 'Ameerpet', sub: 'Metro Interchange Hub', lat: 17.4375, lon: 78.4483, radius: 440, lootTier: 2, landmark: 'metro' },
    { id: 'salarjung', name: 'Salar Jung Museum', sub: 'Musi Riverfront · Darulshifa', lat: 17.3713, lon: 78.4804, radius: 460, lootTier: 2, landmark: 'museum' },
    { id: 'abids', name: 'Abids & Koti', sub: 'GPO · Sultan Bazaar', lat: 17.3887, lon: 78.4775, radius: 460, lootTier: 2, landmark: 'market' },
    { id: 'somajiguda', name: 'Somajiguda', sub: 'Panjagutta · Raj Bhavan', lat: 17.4259, lon: 78.4586, radius: 450, lootTier: 2, landmark: 'plaza' },
    { id: 'mehdipatnam', name: 'Mehdipatnam', sub: 'PVNR Expressway Flyover', lat: 17.3950, lon: 78.4401, radius: 450, lootTier: 2, landmark: 'plaza' },
    { id: 'osmania', name: 'Osmania Univ', sub: 'Arts College Heritage Campus', lat: 17.4136, lon: 78.5060, radius: 480, lootTier: 2, landmark: 'heritage' }
  ].map(p => {
    const [x, y] = project(p.lat, p.lon);
    return { id: p.id, name: p.name, sub: p.sub, x, y, radius: p.radius, lootTier: p.lootTier, landmark: p.landmark };
  });

  waters.sort((a, b) => polyArea(b.pts) - polyArea(a.pts));
  parks.sort((a, b) => polyArea(b.pts) - polyArea(a.pts));

  const out = {
    cityId: 'hyderabad',
    source: 'OpenStreetMap contributors (ODbL)',
    worldSize: WORLD_SIZE,
    bbox: BBOX,
    waters: waters.slice(0, 35),
    rivers: rivers.slice(0, 40),
    parks: parks.slice(0, 50),
    runways,
    rails: rails.slice(0, 60),
    roads: cleanRoads,
    crosswalks,
    pois: realPois
  };

  const outDir = path.join(__dirname, '..', 'public', 'maps');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'hyderabad-osm.json');
  const jsonStr = JSON.stringify(out);
  fs.writeFileSync(outPath, jsonStr);
  console.log(`Saved CLEAN smoothed ${outPath} (${(jsonStr.length / 1024).toFixed(1)} KB):`);
  console.log(`  rawRoads=${rawRoads.length} -> merged=${mergedRoads.length} -> cleanRoads=${cleanRoads.length}, crosswalks=${crosswalks.length}, waters=${out.waters.length}, parks=${out.parks.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
