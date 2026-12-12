// Zero-Signup WebRTC Friend Room Manager (PeerJS Star Topology, Max 10 Real Players)
// Works 100% on Vercel Free — Host runs the authoritative simulation + AI bots,
// Friends join directly via shareable URL (?room=XXXX&city=hyderabad).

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

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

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

    // Host state
    this.connections = new Map(); // peerId -> DataConnection
    this.roster = []; // [{ id, name, tag, dropX, dropY, isHost }]
    this.maxPlayers = 3;
    this.roomMode = 'squad'; // 'squad' (Friends Team vs Bots) | 'ffa' (Free-For-All)
    this.matchStarted = false;

    // Guest state
    this.hostConn = null;
  }

  _ensurePeerLib() {
    if (typeof window.Peer === 'undefined') {
      throw new Error('Multiplayer library (PeerJS) failed to load. Check internet connection.');
    }
  }

  destroy(notify = false) {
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

    this.peer = new window.Peer(peerId, { config: ICE_CONFIG, debug: 0 });

    this.peer.on('open', (id) => {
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

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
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

      let left = false;
      const handleLeave = () => {
        if (left) return;
        left = true;
        this.connections.delete(conn.peer);
        this.roster = this.roster.filter(r => r.id !== conn.peer);
        this.cb.onGuestLeave?.(conn.peer);
        this._broadcastRoster();
      };

      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'leave') {
          handleLeave();
          try { conn.close(); } catch (_) {}
          return;
        }
        if (msg.t === 'hello') {
          if (this.roster.length >= this.maxPlayers) {
            conn.send({ t: 'reject', reason: `Room is full (${this.maxPlayers}/${this.maxPlayers})` });
            setTimeout(() => conn.close(), 250);
            return;
          }
          const existing = this.roster.find(r => r.id === conn.peer);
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

    this.peer.on('error', (err) => {
      this.cb.onError?.(err?.message || 'Could not create friend room.');
    });
  }

  joinRoom(rawCode, guestName, dropPos) {
    this._ensurePeerLib();
    this.destroy();

    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) {
      this.cb.onError?.('Invalid room code.');
      return;
    }

    this.role = 'guest';
    this.roomCode = code;
    this.myName = guestName || 'Friend';
    this.cb.onStatus?.(`Connecting to room ${code}...`);

    this.peer = new window.Peer(undefined, { config: ICE_CONFIG, debug: 0 });

    this.peer.on('open', (id) => {
      this.myId = id;
      const hostPeerId = `${PEER_PREFIX}${code}`;
      const conn = this.peer.connect(hostPeerId, { reliable: false });
      this.hostConn = conn;

      const connectTimeout = setTimeout(() => {
        if (!conn.open) {
          this.cb.onError?.(`Room ${code} not found or host offline.`);
          this.destroy();
        }
      }, 9000);

      conn.on('open', () => {
        clearTimeout(connectTimeout);
        conn.send({
          t: 'hello',
          name: this.myName,
          dropX: dropPos.x,
          dropY: dropPos.y
        });
        this.cb.onStatus?.(`Connected to room ${code}! Waiting for host...`);
      });

      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'reject') {
          this.destroy(false);
          this.cb.onError?.(msg.reason || 'Could not join room.');
        } else if (msg.t === 'closed') {
          this.destroy(false);
          this.cb.onRoomClosed?.(msg.reason || 'Host ended the room.');
        } else if (msg.t === 'roster') {
          this.cityId = msg.cityId;
          this.maxPlayers = msg.maxPlayers || MAX_ROOM_PLAYERS;
          this.roomMode = msg.roomMode === 'ffa' ? 'ffa' : 'squad';
          this.roster = msg.roster || [];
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
        if (this.role === 'guest') {
          this.destroy(false);
          this.cb.onRoomClosed?.('Host disconnected from the room.');
        }
      };
      conn.on('close', handleDisconnect);
      conn.on('error', handleDisconnect);
    });

    this.peer.on('error', (err) => {
      const msg = err?.type === 'peer-unavailable'
        ? `Room ${code} not found. Ask your friend for a fresh link.`
        : (err?.message || 'Connection error.');
      this.cb.onError?.(msg);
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
