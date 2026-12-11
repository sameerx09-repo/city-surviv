const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8088;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Track real browser sessions per city (expires after 20s without heartbeat)
const activeClients = new Map(); // clientId -> { city, lastSeen }

// Baseline simulated regional room activity across the 6 Indian cities
// Intentionally spans both >10 and <=10 so the >10 top-right filter is live & verifiable!
const CITY_BASE_PLAYERS = {
  hyderabad: 28,
  bangalore: 22,
  mumbai: 17,
  chennai: 13,
  goa: 8,
  kolkata: 6
};

const CITY_LABELS = {
  hyderabad: 'Hyderabad',
  bangalore: 'Bengaluru',
  chennai: 'Chennai',
  mumbai: 'Mumbai',
  goa: 'Goa',
  kolkata: 'Kolkata'
};

function getLiveCityCounts() {
  const now = Date.now();
  for (const [id, info] of activeClients.entries()) {
    if (now - info.lastSeen > 20000) activeClients.delete(id);
  }

  // Gentle realistic drift (+/- 2 players over time)
  const wave = Math.floor(now / 15000);
  const counts = {};
  Object.keys(CITY_BASE_PLAYERS).forEach((cityId, idx) => {
    const jitter = ((wave + idx * 3) % 5) - 2; // -2..+2
    counts[cityId] = Math.max(0, CITY_BASE_PLAYERS[cityId] + jitter);
  });

  for (const info of activeClients.values()) {
    if (counts[info.city] !== undefined) counts[info.city] += 1;
  }

  return Object.keys(counts).map(id => ({
    id,
    name: CITY_LABELS[id],
    players: counts[id]
  }));
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
  const urlPath = decodeURIComponent(parsed.pathname);

  // Live city stats API
  if (urlPath === '/api/heartbeat') {
    const clientId = parsed.searchParams.get('clientId');
    const city = parsed.searchParams.get('city');
    if (clientId && CITY_BASE_PLAYERS[city] !== undefined) {
      activeClients.set(clientId, { city, lastSeen: Date.now() });
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ cities: getLiveCityCounts() }));
    return;
  }

  if (urlPath === '/api/city-stats') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ cities: getLiveCityCounts() }));
    return;
  }

  let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`India Surviv running at http://localhost:${PORT}`);
});
