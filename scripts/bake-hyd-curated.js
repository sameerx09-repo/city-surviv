// Curates the real OpenStreetMap Hyderabad export (keeping the exact real heart-shaped
// Hussain Sagar Lake, Durgam Cheruvu, Mir Alam Tank, Musi River, Begumpet Runway, Parks &
// real GPS-projected landmarks) while replacing messy raw OSM dual-carriageway spaghetti
// with clean, wide, sweeping Bezier Hyderabad boulevards & crisp T-junction crosswalks!

const fs = require('fs');
const path = require('path');

const osmPath = path.join(__dirname, '..', 'public', 'maps', 'hyderabad-osm.json');
const existing = JSON.parse(fs.readFileSync(osmPath, 'utf8'));

// Smooth Chaikin curve helper so boulevards sweep gracefully like the mockup
function smoothCurve(pts, passes = 2) {
  let cur = pts;
  for (let p = 0; p < passes; p++) {
    if (cur.length < 3) break;
    const next = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i], b = cur[i + 1];
      next.push([Math.round(a[0] * 0.75 + b[0] * 0.25), Math.round(a[1] * 0.75 + b[1] * 0.25)]);
      next.push([Math.round(a[0] * 0.25 + b[0] * 0.75), Math.round(a[1] * 0.25 + b[1] * 0.75)]);
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

// Hand-curated iconic Hyderabad Boulevards following real GPS landmarks & coastlines!
// (Zero overlapping dual-carriageways, zero dead-end stubs — clean sweeping avenues with room for dense city blocks!)
const curatedBoulevards = [
  // 1. Tank Bund & Lower Tank Bund -> Abids -> Salar Jung -> Charminar (Hero N-S Boulevard!)
  { t: 1, pts: smoothCurve([[6220, 740], [6480, 1520], [6660, 2240], [6480, 2720], [6340, 3260], [6120, 3860], [6040, 4560], [6025, 5140], [6140, 5820], [6180, 6340], [5960, 6820], [5860, 7380], [5740, 7950]]) },

  // 2. Necklace Road (Sweeping scenic lakeside avenue around Hussain Sagar West & South shore!)
  { t: 1, pts: smoothCurve([[6480, 1520], [5760, 1620], [5060, 1880], [4860, 2560], [4960, 3280], [5260, 3880], [5820, 4040], [6120, 3860]]) },

  // 3. Begumpet -> Ameerpet -> Jubilee Hills -> HITEC City (Main West-East IT Corridor!)
  { t: 1, pts: smoothCurve([[7850, 1980], [7438, 2021], [6660, 2240], [5760, 1620], [5160, 1540], [4292, 1809], [3360, 2140], [2303, 2560], [1340, 1920], [580, 1280], [220, 960]]) },

  // 4. Banjara Hills Road No. 1 & 12 -> Somajiguda -> Tank Bund -> Osmania Univ (Central Cross-City!)
  { t: 1, pts: smoothCurve([[1120, 3420], [2303, 2560], [3120, 3080], [3752, 3509], [4460, 3120], [4860, 2560]]) },
  { t: 2, pts: smoothCurve([[6480, 2720], [7120, 2940], [7717, 3441], [8020, 3680]]) },

  // 5. Mehdipatnam -> PVNR Expressway -> Abids -> Osmania (South-Central Arterial!)
  { t: 1, pts: smoothCurve([[680, 5860], [1490, 5509], [2680, 5140], [3805, 4710], [4920, 4920], [6025, 5140], [7080, 4620], [7717, 3441]]) },

  // 6. Banjara Hills -> Mehdipatnam -> Charminar (Southwest Diagonal)
  { t: 2, pts: smoothCurve([[3752, 3509], [3805, 4710], [4480, 5680], [5180, 6460], [5859, 6991]]) },

  // 7. HITEC City -> Durgam Cheruvu Cable Bridge -> Golconda Fort (Western Tech-to-Fort Avenue)
  { t: 1, pts: smoothCurve([[580, 1280], [820, 2260], [1220, 3420], [1420, 4560], [1490, 5509], [1640, 6680], [2420, 7420]]) },

  // 8. Old City East-West Avenue (Charminar -> Salar Jung -> East)
  { t: 2, pts: smoothCurve([[4480, 7120], [5859, 6991], [6920, 6740], [7860, 6420]]) },

  // 9. Tank Bund East Connector T-Junctions (gives crisp mockup-style intersections right next to Tank Bund!)
  { t: 2, pts: smoothCurve([[6340, 3260], [7020, 3560], [7480, 4120]]) },
  { t: 2, pts: smoothCurve([[6120, 3860], [6960, 4240], [7820, 4680]]) },
  { t: 2, pts: smoothCurve([[6660, 2240], [7438, 2021], [7760, 1180]]) },

  // 10. North Corridor (Begumpet -> Ameerpet -> Somajiguda)
  { t: 2, pts: smoothCurve([[4292, 1809], [4860, 2560]]) },
  { t: 2, pts: smoothCurve([[5432, 1020], [5760, 1620]]) },
  { t: 2, pts: smoothCurve([[3360, 2140], [3120, 3080], [2680, 5140]]) },

  // 11. South Musi Riverfront & Mir Alam Link
  { t: 2, pts: smoothCurve([[4920, 4920], [5180, 6460], [4820, 7680]]) },
  { t: 2, pts: smoothCurve([[6180, 6340], [7140, 5880], [7880, 5420]]) }
];

// Clean crisp zebra crosswalks placed right at our curated T-junctions & Tank Bund crossings!
const crosswalks = [
  // Tank Bund hero intersections
  [6530, 2610, -1.25, 112],
  [6420, 2860, 1.82, 112],
  [6640, 2770, 0.30, 96],
  [6380, 3140, -1.28, 112],
  [6490, 3320, 0.42, 96],
  [6220, 3720, -1.18, 112],
  [6310, 3940, 0.42, 96],
  // Abids & Charminar hero intersections
  [6030, 4980, -1.55, 112],
  [6050, 5290, 1.48, 112],
  [5880, 5120, 0.18, 98],
  [5930, 6840, -1.22, 112],
  [5710, 7000, -0.10, 98],
  [6020, 6960, -0.22, 98],
  // Banjara Hills / Jubilee Hills / Ameerpet / Secunderabad / HITEC
  [3640, 3440, 0.56, 104],
  [3800, 3680, 1.52, 98],
  [3810, 4560, -1.52, 104],
  [4430, 1880, 0.44, 104],
  [4960, 2460, -0.82, 104],
  [6780, 2200, -0.26, 104],
  [7320, 2030, 0.06, 104],
  [2180, 2480, 0.58, 104],
  [1490, 5360, -1.48, 104]
];

// Adjust Tank Bund POI slightly onto the wide clean lakeside boulevard + city block edge!
const pois = existing.pois.map(p => {
  if (p.id === 'tankbund') return { ...p, x: 6490, y: 2740 };
  if (p.id === 'charminar') return { ...p, x: 5860, y: 6990 };
  return p;
});

const out = {
  ...existing,
  roads: curatedBoulevards,
  crosswalks,
  pois
};

const jsonStr = JSON.stringify(out);
fs.writeFileSync(osmPath, jsonStr);
console.log(`Curated Hyderabad OSM saved (${(jsonStr.length / 1024).toFixed(1)} KB): roads=${out.roads.length}, crosswalks=${out.crosswalks.length}, waters=${out.waters.length}, parks=${out.parks.length}`);
