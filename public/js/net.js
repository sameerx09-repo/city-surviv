// Zero-Signup WebRTC Friend Room Manager (PeerJS Star Topology, Max 10 Real Players)
// Works 100% on Vercel Free — Host runs the authoritative simulation + AI bots,
// Friends join directly via shareable URL (?room=XXXX&city=hyderabad).

export const MAX_ROOM_PLAYERS = 10;
const PEER_PREFIX = 'citysurviv-v1-';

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
    this.roster = []; // [{ id, name, dropX, dropY, isHost }]
    this.matchStarted = false;

    // Guest state
    this.hostConn = null;
  }

  _ensurePeerLib() {
    if (typeof window.Peer === 'undefined') {
      throw new Error('Multiplayer library (PeerJS) failed to load. Check internet connection.');
    }
  }

  destroy() {
    for (const conn of this.connections.values()) {
      try { conn.close(); } catch (_) {}
    }
    this.connections.clear();
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (_) {}
      this.hostConn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.role = 'solo';
    this.roomCode = null;
    this.roster = [];
    this.matchStarted = false;
  }

  createRoom(hostName, cityId, dropPos) {
    this._ensurePeerLib();
    this.destroy();

    this.role = 'host';
    this.roomCode = randomCode();
    this.cityId = cityId;
    this.myName = hostName || 'Host';
    this.matchStarted = false;

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    this.cb.onStatus?.('Creating room...');

    this.peer = new window.Peer(peerId, { config: ICE_CONFIG, debug: 0 });

    this.peer.on('open', (id) => {
      this.myId = id;
      this.roster = [{
        id,
        name: this.myName,
        dropX: dropPos.x,
        dropY: dropPos.y,
        isHost: true
      }];
      this.cb.onRoomReady?.({
        role: 'host',
        roomCode: this.roomCode,
        cityId: this.cityId,
        roster: this.roster
      });
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        // Enforce strict max 10 players & lobby-only joins
        if (this.roster.length >= MAX_ROOM_PLAYERS) {
          conn.send({ t: 'reject', reason: `Room is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS})` });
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
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello') {
          if (this.roster.length >= MAX_ROOM_PLAYERS) {
            conn.send({ t: 'reject', reason: `Room is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS})` });
            setTimeout(() => conn.close(), 250);
            return;
          }
          const existing = this.roster.find(r => r.id === conn.peer);
          if (!existing) {
            this.roster.push({
              id: conn.peer,
              name: String(msg.name || 'Friend').slice(0, 16),
              dropX: Number(msg.dropX) || 4160,
              dropY: Number(msg.dropY) || 5760,
              isHost: false
            });
          } else {
            existing.name = String(msg.name || 'Friend').slice(0, 16);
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

      const handleLeave = () => {
        this.connections.delete(conn.peer);
        this.roster = this.roster.filter(r => r.id !== conn.peer);
        this.cb.onGuestLeave?.(conn.peer);
        this._broadcastRoster();
      };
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
          this.cb.onError?.(msg.reason || 'Could not join room.');
          this.destroy();
        } else if (msg.t === 'roster') {
          this.cityId = msg.cityId;
          this.roster = msg.roster || [];
          this.cb.onRosterUpdate?.({
            roomCode: this.roomCode,
            cityId: this.cityId,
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
          this.cb.onError?.('Host disconnected from the room.');
          this.destroy();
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
    const payload = { t: 'roster', cityId: this.cityId, roster: this.roster };
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send(payload);
    }
    this.cb.onRosterUpdate?.({
      roomCode: this.roomCode,
      cityId: this.cityId,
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
