// Vercel Serverless Function: Dynamic WebRTC ICE (STUN + TURN) server provider
// Supports (in priority order):
// 1. Cloudflare Calls TURN (1,000 GB/month free): CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN
// 2. Metered OpenRelay TURN (20 GB/month free): METERED_TURN_URL or (METERED_APP_NAME + METERED_API_KEY)
// 3. Custom TURN: TURN_URL + TURN_USERNAME + TURN_CREDENTIAL
// 4. Built-in Zero-Config Multi-STUN + Public OpenRelay TURN fallback

const DEFAULT_STUN = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.relay.metered.ca:80' }
];

const PUBLIC_TURN_FALLBACK = [
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp'
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject'
  }
];

async function fetchCloudflareTurn() {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const token = process.env.CLOUDFLARE_TURN_API_TOKEN;
  if (!keyId || !token) return null;
  const res = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ttl: 86400 })
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  if (Array.isArray(data?.iceServers) && data.iceServers.length) {
    return { iceServers: [...DEFAULT_STUN, ...data.iceServers], provider: 'cloudflare', hasTurn: true };
  }
  return null;
}

async function fetchMeteredTurn() {
  const fullUrl = process.env.METERED_TURN_URL;
  const appName = process.env.METERED_APP_NAME;
  const apiKey = process.env.METERED_API_KEY;
  const url = fullUrl || (appName && apiKey
    ? `https://${encodeURIComponent(appName)}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`
    : null);
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const list = Array.isArray(data) ? data : Array.isArray(data?.iceServers) ? data.iceServers : null;
  if (list && list.length) {
    return { iceServers: [...DEFAULT_STUN, ...list], provider: 'metered', hasTurn: true };
  }
  return null;
}

function getCustomTurn() {
  const urls = process.env.TURN_URL;
  if (!urls) return null;
  const entry = {
    urls: urls.split(',').map(s => s.trim()).filter(Boolean)
  };
  if (process.env.TURN_USERNAME) entry.username = process.env.TURN_USERNAME;
  if (process.env.TURN_CREDENTIAL) entry.credential = process.env.TURN_CREDENTIAL;
  return { iceServers: [...DEFAULT_STUN, entry], provider: 'custom', hasTurn: true };
}

async function resolveIceConfig() {
  try {
    const cf = await fetchCloudflareTurn();
    if (cf) return cf;
  } catch (_) {}

  try {
    const met = await fetchMeteredTurn();
    if (met) return met;
  } catch (_) {}

  const custom = getCustomTurn();
  if (custom) return custom;

  return {
    iceServers: [...DEFAULT_STUN, ...PUBLIC_TURN_FALLBACK],
    provider: 'openrelay-public',
    hasTurn: true
  };
}

module.exports = async function handler(req, res) {
  const cfg = await resolveIceConfig();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.status(200).json(cfg);
};

module.exports.resolveIceConfig = resolveIceConfig;
