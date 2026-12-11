// Shared live city session counter for Vercel Serverless Functions & local server

const activeClients = new Map(); // clientId -> { city, lastSeen }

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

function recordHeartbeat(clientId, city) {
  if (clientId && CITY_BASE_PLAYERS[city] !== undefined) {
    activeClients.set(String(clientId), { city, lastSeen: Date.now() });
  }
}

function getLiveCityCounts() {
  const now = Date.now();
  for (const [id, info] of activeClients.entries()) {
    if (now - info.lastSeen > 20000) activeClients.delete(id);
  }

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

module.exports = { recordHeartbeat, getLiveCityCounts };
