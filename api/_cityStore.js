// Real-only active player session counter per city (zero bots, zero placeholder baselines).
// Uses in-memory tracking locally, and automatically supports Upstash Redis REST if
// UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are configured on Vercel.

const activeClients = new Map(); // clientId -> { city, lastSeen }
const TTL_MS = 20000;

const CITY_LABELS = {
  hyderabad: 'Hyderabad',
  bangalore: 'Bengaluru',
  chennai: 'Chennai',
  mumbai: 'Mumbai',
  goa: 'Goa',
  kolkata: 'Kolkata'
};

function hasUpstash() {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

async function upstashPipeline(commands) {
  const url = `${process.env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '')}/pipeline`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commands)
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
  return res.json();
}

async function recordHeartbeat(clientId, city) {
  if (!clientId || !CITY_LABELS[city]) return;
  const now = Date.now();
  const id = String(clientId).slice(0, 48);

  if (hasUpstash()) {
    try {
      // Remove client from any other city zset and add to current city with current timestamp
      const cmds = Object.keys(CITY_LABELS).map(c =>
        c === city
          ? ['ZADD', `city_surviv:active:${c}`, now, id]
          : ['ZREM', `city_surviv:active:${c}`, id]
      );
      await upstashPipeline(cmds);
      return;
    } catch (_) {
      // Fall through to in-memory if Redis unreachable
    }
  }

  activeClients.set(id, { city, lastSeen: now });
}

async function getLiveCityCounts() {
  const now = Date.now();
  const cutoff = now - TTL_MS;

  if (hasUpstash()) {
    try {
      const cityIds = Object.keys(CITY_LABELS);
      const cmds = [];
      for (const c of cityIds) {
        cmds.push(['ZREMRANGEBYSCORE', `city_surviv:active:${c}`, '-inf', cutoff]);
        cmds.push(['ZCARD', `city_surviv:active:${c}`]);
      }
      const results = await upstashPipeline(cmds);
      return cityIds.map((id, idx) => ({
        id,
        name: CITY_LABELS[id],
        players: Number(results[idx * 2 + 1]?.result || 0)
      }));
    } catch (_) {
      // Fall through to in-memory
    }
  }

  for (const [id, info] of activeClients.entries()) {
    if (now - info.lastSeen > TTL_MS) activeClients.delete(id);
  }

  const counts = {};
  for (const id of Object.keys(CITY_LABELS)) counts[id] = 0;
  for (const info of activeClients.values()) {
    if (counts[info.city] !== undefined) counts[info.city] += 1;
  }

  return Object.keys(CITY_LABELS).map(id => ({
    id,
    name: CITY_LABELS[id],
    players: counts[id]
  }));
}

module.exports = { recordHeartbeat, getLiveCityCounts };
