const http = require('http');
const fs = require('fs');
const path = require('path');
const { recordHeartbeat, getLiveCityCounts } = require('./api/_cityStore');
const { resolveIceConfig } = require('./api/ice');

const PORT = process.env.PORT || 8088;
const PUBLIC_DIR = path.join(__dirname, 'public');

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

async function requestHandler(req, res) {
  const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
  const urlPath = decodeURIComponent(parsed.pathname);

  if (urlPath === '/api/heartbeat') {
    await recordHeartbeat(parsed.searchParams.get('clientId'), parsed.searchParams.get('city'));
    const cities = await getLiveCityCounts();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ cities }));
    return;
  }

  if (urlPath === '/api/city-stats') {
    const cities = await getLiveCityCounts();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ cities }));
    return;
  }

  if (urlPath === '/api/ice') {
    const cfg = await resolveIceConfig();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(cfg));
    return;
  }

  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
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
      'Cache-Control': 'no-store, no-cache, must-revalidate'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`City Surviv running at http://localhost:${PORT}`);
  });
}

module.exports = requestHandler;
