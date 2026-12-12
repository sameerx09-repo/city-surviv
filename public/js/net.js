// Zero-Signup WebRTC Friend Room Manager (PeerJS Star Topology, Max 10 Real Players)
// Works 100% on Vercel Free — Host runs the authoritative simulation + AI bots,
// Friends join directly via shareable URL (?room=XXXX&city=hyderabad).
// Uses /api/ice (STUN + TURN relay) + reliable DataChannels + mobile auto-reconnect
// so connections succeed across 4G/5G mobile data (CGNAT) and Wi-Fi networks.

export const MIN_ROOM_PLAYERS = 2;
export const MAX_ROOM_PLAYERS = 10;
const PEER_PREFIX = 'citysurviv-v1-';

export function makePlayerTag(rawName, usedTags = null) {
  const cleaned = String(rawName || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let base = (cleaned.slice(0, 3) || 'PLR').padEnd(3, 'X').slice(0, 3);
  if (cleaned.length > 0 && cleaned.length < 3) base = cleaned;
  if (!usedTags || !usedTags.has(base)) return base;
  const prefix = base.slice(0, 2);
  const pool = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (const ch of pool) {
    const cand = (prefix + ch).slice(0, 3);
    if (!usedTags.has(cand)) return cand;
  }
  return base;
}

const FALLBACK_ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turn:openrelay.metered.ca:443?transport=tcp'
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject'
    }
  ],
  iceCandidatePoolSize: 4
};

let cachedIceConfig = null;
let cachedIceAt = 0;

async function loadIceConfig() {
  const now = Date.now();
  if (cachedIceConfig && now - cachedIceAt < 10 * 60 * 1000) {
    return cachedIceConfig;
  }
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch('/api/ice', { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.iceServers) && data.iceServers.length) {
        cachedIceConfig = {
          iceServers: data.iceServers,
          iceCandidatePoolSize: 4
        };
        cachedIceAt = now;
        return cachedIceConfig;
      }
    }
  } catch (_) {}
  return FALLBACK_ICE_CONFIG;
}

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export class RoomNet {
  constructor(callbacks) {
    this.cb = callbacks || {};
    this.role = 'solo'; // 'solo' | 'host' | 'guest'
    this.roomCode = null;
    this.cityId = 'hyderabad';
    this.peer = null;
    this.myId = null;
    this.myName = 'Player';
    this._sessionSeq = 0;

    // Host state
    this.connections = new Map(); // peerId -> DataConnection
    this.roster = []; // [{ id, name, tag, dropX, dropY, isHost }]
    this.maxPlayers = 3;
    this.roomMode = 'squad'; // 'squad' (Friends Team vs Bots) | 'ffa' (Free-For-All)
    this.matchStarted = false;

    // Guest state
    this.hostConn = null;
    this._helloInterval = null;
    this._keepaliveInterval = null;
    this._connectTimeout = null;

    // Reconnect PeerJS signaling automatically when mobile user returns from WhatsApp/Copy Link!
    this._onVisibility = () => {
      if (document.visibilityState === 'visible' && this.peer && !this.peer.destroyed && this.peer.disconnected) {
        try { this.peer.reconnect(); } catch (_) {}
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibility);
    }
  }

  _ensurePeerLib() {
    if (typeof window.Peer === 'undefined') {
      throw new Error('Multiplayer library (PeerJS) failed to load. Check internet connection.');
    }
  }

  _clearTimers() {
    if (this._helloInterval) { clearInterval(this._helloInterval); this._helloInterval = null; }
    if (this._keepaliveInterval) { clearInterval(this._keepaliveInterval); this._keepaliveInterval = null; }
    if (this._connectTimeout) { clearTimeout(this._connectTimeout); this._connectTimeout = null; }
  }

  destroy(notify = false) {
    this._sessionSeq++;
    this._clearTimers();

    const oldRole = this.role;
    const oldConns = Array.from(this.connections.values());
    const oldHostConn = this.hostConn;
    const oldPeer = this.peer;

    // Immediately reset local state synchronously so callers & UI see 'solo' right away
    this.connections.clear();
    this.hostConn = null;
    this.peer = null;
    this.role = 'solo';
    this.roomCode = null;
    this.roster = [];
    this.maxPlayers = 3;
    this.roomMode = 'squad';
    this.matchStarted = false;

    if (notify && oldRole === 'host') {
      for (const conn of oldConns) {
        try { if (conn.open) conn.send({ t: 'closed', reason: 'Host exited and closed the room.' }); } catch (_) {}
      }
    } else if (notify && oldRole === 'guest' && oldHostConn) {
      try { if (oldHostConn.open) oldHostConn.send({ t: 'leave' }); } catch (_) {}
    }

    const teardown = () => {
      for (const conn of oldConns) { try { conn.close(); } catch (_) {} }
      if (oldHostConn) { try { oldHostConn.close(); } catch (_) {} }
      if (oldPeer) { try { oldPeer.destroy(); } catch (_) {} }
    };
    if (notify && (oldConns.length || oldHostConn)) {
      setTimeout(teardown, 75);
    } else {
      teardown();
    }
  }

  createRoom(hostName, cityId, dropPos, targetMembers = 3, roomMode = 'squad') {
    this._ensurePeerLib();
    this.destroy();
    const seq = ++this._sessionSeq;

    this.role = 'host';
    this.roomCode = randomCode();
    this.cityId = cityId;
    this.myName = hostName || 'Host';
    this.maxPlayers = Math.max(MIN_ROOM_PLAYERS, Math.min(MAX_ROOM_PLAYERS, Math.round(Number(targetMembers) || 3)));
    this.roomMode = roomMode === 'ffa' ? 'ffa' : 'squad';
    this.matchStarted = false;

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const modeLabel = this.roomMode === 'squad' ? 'Squad Co-op' : 'Free-For-All';
    this.cb.onStatus?.(`Creating ${this.maxPlayers}-member ${modeLabel} room...`);

    loadIceConfig().then((iceConfig) => {
      if (seq !== this._sessionSeq) return;

      const peer = new window.Peer(peerId, { config: iceConfig, debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        if (seq !== this._sessionSeq) return;
        this.myId = id;
        this.roster = [{
          id,
          name: this.myName,
          tag: makePlayerTag(this.myName),
          dropX: dropPos.x,
          dropY: dropPos.y,
          isHost: true
        }];
        this.cb.onRoomReady?.({
          role: 'host',
          roomCode: this.roomCode,
          cityId: this.cityId,
          maxPlayers: this.maxPlayers,
          roomMode: this.roomMode,
          roster: this.roster
        });
      });

      // Keep Host signaling alive when switching to WhatsApp / background on mobile!
      peer.on('disconnected', () => {
        if (seq !== this._sessionSeq || peer.destroyed) return;
        setTimeout(() => {
          if (seq === this._sessionSeq && !peer.destroyed && peer.disconnected) {
            try { peer.reconnect(); } catch (_) {}
          }
        }, 1000);
      });

      peer.on('connection', (conn) => {
        if (seq !== this._sessionSeq) return;
        let left = false;

        const handleLeave = () => {
          if (left || seq !== this._sessionSeq) return;
          left = true;
          this.connections.delete(conn.peer);
          this.roster = this.roster.filter(r => r.id !== conn.peer);
          this.cb.onGuestLeave?.(conn.peer);
          this._broadcastRoster();
        };

        conn.on('open', () => {
          if (seq !== this._sessionSeq) return;
          // Enforce chosen room member limit (max 10) & lobby-only joins
          if (this.roster.length >= this.maxPlayers) {
            conn.send({ t: 'reject', reason: `Room is full (${this.maxPlayers}/${this.maxPlayers})` });
            setTimeout(() => conn.close(), 250);
            return;
          }
          if (this.matchStarted) {
            conn.send({ t: 'reject', reason: 'Match already in progress! Wait for next round.' });
            setTimeout(() => conn.close(), 250);
            return;
          }
          this.connections.set(conn.peer, conn);
        });

        conn.on('data', (msg) => {
          if (seq !== this._sessionSeq || !msg || typeof msg !== 'object') return;
          if (msg.t === 'ping') return;
          if (msg.t === 'leave') {
            handleLeave();
            try { conn.close(); } catch (_) {}
            return;
          }
          if (msg.t === 'hello') {
            const existing = this.roster.find(r => r.id === conn.peer);
            if (!existing && this.roster.length >= this.maxPlayers) {
              conn.send({ t: 'reject', reason: `Room is full (${this.maxPlayers}/${this.maxPlayers})` });
              setTimeout(() => conn.close(), 250);
              return;
            }
            if (!existing && this.matchStarted) {
              conn.send({ t: 'reject', reason: 'Match already in progress! Wait for next round.' });
              setTimeout(() => conn.close(), 250);
              return;
            }
            this.connections.set(conn.peer, conn);
            const cleanName = String(msg.name || 'Friend').slice(0, 16);
            const usedTags = new Set(this.roster.filter(r => r.id !== conn.peer).map(r => r.tag));
            const tag = makePlayerTag(cleanName, usedTags);
            if (!existing) {
              this.roster.push({
                id: conn.peer,
                name: cleanName,
                tag,
                dropX: Number(msg.dropX) || 4160,
                dropY: Number(msg.dropY) || 5760,
                isHost: false
              });
            } else {
              existing.name = cleanName;
              existing.tag = tag;
            }
            this._broadcastRoster();
          } else if (msg.t === 'drop') {
            const r = this.roster.find(x => x.id === conn.peer);
            if (r) {
              r.dropX = Number(msg.x) || r.dropX;
              r.dropY = Number(msg.y) || r.dropY;
            }
          } else if (msg.t === 'in') {
            this.cb.onGuestInput?.(conn.peer, msg);
          }
        });

        conn.on('close', handleLeave);
        conn.on('error', handleLeave);
      });

      peer.on('error', (err) => {
        if (seq !== this._sessionSeq) return;
        this.cb.onError?.(err?.message || 'Could not create friend room.');
      });
    });
  }

  joinRoom(rawCode, guestName, dropPos) {
    this._ensurePeerLib();
    this.destroy();
    const seq = ++this._sessionSeq;

    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) {
      this.cb.onError?.('Invalid room code.');
      return;
    }

    this.role = 'guest';
    this.roomCode = code;
    this.myName = guestName || 'Friend';
    this.cb.onStatus?.(`Connecting to room ${code}...`);

    loadIceConfig().then((iceConfig) => {
      if (seq !== this._sessionSeq) return;

      const peer = new window.Peer(undefined, { config: iceConfig, debug: 0 });
      this.peer = peer;

      peer.on('disconnected', () => {
        if (seq !== this._sessionSeq || peer.destroyed) return;
        setTimeout(() => {
          if (seq === this._sessionSeq && !peer.destroyed && peer.disconnected) {
            try { peer.reconnect(); } catch (_) {}
          }
        }, 1000);
      });

      peer.on('open', (id) => {
        if (seq !== this._sessionSeq) return;
        this.myId = id;
        const hostPeerId = `${PEER_PREFIX}${code}`;
        // Use reliable DataChannel so handshake/roster/start packets never drop on mobile 4G/5G!
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;
        let receivedRoster = false;

        this.cb.onStatus?.(`Negotiating connection to ${code} (STUN/TURN)...`);

        // Watch underlying RTCPeerConnection ICE state for instant NAT diagnostics
        const attachIceWatch = () => {
          const pc = conn.peerConnection;
          if (!pc) return;
          pc.addEventListener('iceconnectionstatechange', () => {
            if (seq !== this._sessionSeq) return;
            if (pc.iceConnectionState === 'checking') {
              this.cb.onStatus?.(`Connecting to room ${code} across network...`);
            } else if (pc.iceConnectionState === 'failed') {
              this.cb.onError?.(`Network firewall blocked P2P to room ${code}. Ask Host to stay on the tab & retry.`);
              this.destroy(false);
            }
          });
        };
        attachIceWatch();
        setTimeout(attachIceWatch, 300);

        this._connectTimeout = setTimeout(() => {
          if (seq === this._sessionSeq && !conn.open) {
            this.destroy(false);
            this.cb.onError?.(`Timed out joining room ${code}. Make sure Host is still on the tab and retry.`);
          }
        }, 20000);

        const sendHello = () => {
          if (conn.open) {
            conn.send({
              t: 'hello',
              name: this.myName,
              dropX: dropPos.x,
              dropY: dropPos.y
            });
          }
        };

        conn.on('open', () => {
          if (seq !== this._sessionSeq) return;
          if (this._connectTimeout) { clearTimeout(this._connectTimeout); this._connectTimeout = null; }
          sendHello();
          this.cb.onStatus?.(`Connected to room ${code}! Syncing roster...`);

          // Retry hello every 1.5s until first roster confirms join
          this._helloInterval = setInterval(() => {
            if (seq !== this._sessionSeq || receivedRoster || !conn.open) {
              clearInterval(this._helloInterval);
              this._helloInterval = null;
              return;
            }
            sendHello();
          }, 1500);

          // Keep mobile NAT binding warm while waiting in lobby
          this._keepaliveInterval = setInterval(() => {
            if (seq === this._sessionSeq && conn.open && !this.matchStarted) {
              try { conn.send({ t: 'ping' }); } catch (_) {}
            }
          }, 4000);
        });

        conn.on('data', (msg) => {
          if (seq !== this._sessionSeq || !msg || typeof msg !== 'object') return;
          if (msg.t === 'reject') {
            this.destroy(false);
            this.cb.onError?.(msg.reason || 'Could not join room.');
          } else if (msg.t === 'closed') {
            this.destroy(false);
            this.cb.onRoomClosed?.(msg.reason || 'Host ended the room.');
          } else if (msg.t === 'roster') {
            receivedRoster = true;
            if (this._helloInterval) { clearInterval(this._helloInterval); this._helloInterval = null; }
            this.cityId = msg.cityId;
            this.maxPlayers = msg.maxPlayers || MAX_ROOM_PLAYERS;
            this.roomMode = msg.roomMode === 'ffa' ? 'ffa' : 'squad';
            this.roster = msg.roster || [];
            this.cb.onStatus?.(`Connected to room ${code}! Waiting for host...`);
            this.cb.onRosterUpdate?.({
              roomCode: this.roomCode,
              cityId: this.cityId,
              maxPlayers: this.maxPlayers,
              roomMode: this.roomMode,
              roster: this.roster
            });
          } else if (msg.t === 'start') {
            this.matchStarted = true;
            this.cb.onMatchStart?.(msg);
          } else if (msg.t === 'snap') {
            this.cb.onSnapshot?.(msg);
          } else if (msg.t === 'ev') {
            this.cb.onEvent?.(msg);
          } else if (msg.t === 'over') {
            this.matchStarted = false;
            this.cb.onMatchOver?.(msg);
          }
        });

        const handleDisconnect = () => {
          if (seq === this._sessionSeq && this.role === 'guest') {
            this.destroy(false);
            this.cb.onRoomClosed?.('Host disconnected from the room.');
          }
        };
        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
      });

      peer.on('error', (err) => {
        if (seq !== this._sessionSeq) return;
        const msg = err?.type === 'peer-unavailable'
          ? `Room ${code} not found. Ask your friend to keep their tab open or send a fresh link.`
          : (err?.message || 'Connection error.');
        this.destroy(false);
        this.cb.onError?.(msg);
      });
    });
  }

  setHostCity(cityId) {
    if (this.role !== 'host') return;
    this.cityId = cityId;
    this._broadcastRoster();
  }

  updateMyDrop(x, y) {
    if (this.role === 'host') {
      const me = this.roster.find(r => r.isHost);
      if (me) { me.dropX = x; me.dropY = y; }
    } else if (this.role === 'guest' && this.hostConn?.open) {
      this.hostConn.send({ t: 'drop', x, y });
    }
  }

  _broadcastRoster() {
    if (this.role !== 'host') return;
    const payload = { t: 'roster', cityId: this.cityId, maxPlayers: this.maxPlayers, roomMode: this.roomMode, roster: this.roster };
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send(payload);
    }
    this.cb.onRosterUpdate?.({
      roomCode: this.roomCode,
      cityId: this.cityId,
      maxPlayers: this.maxPlayers,
      roomMode: this.roomMode,
      roster: this.roster
    });
  }

  broadcastStart(startInfo) {
    if (this.role !== 'host') return;
    this.matchStarted = true;
    const payload = { t: 'start', ...startInfo };
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send(payload);
    }
  }

  sendToGuest(peerId, payload) {
    const conn = this.connections.get(peerId);
    if (conn && conn.open) conn.send(payload);
  }

  broadcastEvent(ev) {
    if (this.role !== 'host') return;
    const payload = { t: 'ev', ...ev };
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send(payload);
    }
  }

  broadcastOver(summary) {
    if (this.role !== 'host') return;
    this.matchStarted = false;
    const payload = { t: 'over', ...summary };
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send(payload);
    }
  }

  sendInputToHost(input) {
    if (this.role !== 'guest' || !this.hostConn?.open) return;
    this.hostConn.send({ t: 'in', ...input });
  }
}
