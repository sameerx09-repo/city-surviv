// Hyderabad Surviv — Authentic Surviv.io Mechanics Engine
// Fists-only start, Loot-first LOS AI, Lvl 1-3 Gear, 4-Segment Chai Adrenaline,
// Shrinking Crates, Slot 4 Mirchi Frags, Drivable Auto-Rickshaws & Mobile Touch Controls.

import {
  WORLD_SIZE, CHUNK_SIZE, WEAPONS, AMMO_COLORS, BASE_AMMO_CAP,
  VEST_TIERS, HELMET_TIERS, BACKPACK_TIERS,
  CONSUMABLES, SCOPES, ZONE_PHASES, BOT_NAMES, TOTAL_COMBATANTS, IS_TOUCH_DEVICE
} from './config.js';
import { CITIES, CITY_ORDER } from './cities.js';
import { CityWorld, registerOsmMap } from './world.js';
import { getSprites } from './sprites.js';
import { sound } from './audio.js';
import { RoomNet, MAX_ROOM_PLAYERS, makePlayerTag } from './net.js';

function pickRandomName() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += letters[Math.floor(Math.random() * letters.length)];
  }
  return out;
}

function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

function triggerHaptic(style = 'light') {
  try {
    if (window.AppShell && typeof window.AppShell.haptic === 'function') {
      window.AppShell.haptic(style);
    }
  } catch (_) {}
}

class HyderabadGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.fullMapCanvas = document.getElementById('fullmap-canvas');
    this.fullMapCtx = this.fullMapCanvas.getContext('2d');
    this.dropMapCanvas = document.getElementById('drop-map-canvas');
    this.dropMapCtx = this.dropMapCanvas.getContext('2d');

    this.sprites = getSprites();
    this.selectedCityId = 'hyderabad';
    this.clientId = `p_${Math.random().toString(36).slice(2, 10)}`;
    this.cityStats = [];
    this.world = new CityWorld(this.selectedCityId, 500001);

    // State
    this.state = 'lobby'; // 'lobby' | 'playing' | 'gameover'
    this.fullMapOpen = false;
    this.lowRes = IS_TOUCH_DEVICE;
    this.screenShakeEnabled = true;
    this.shake = 0;
    this.gameMode = 'surviv'; // 'surviv' (Authentic) | 'explore' (Sightsee)

    // Drop zone picker (defaults to selected city's main landmark!)
    this.selectedDrop = { x: 4160, y: 5760, poiName: 'Charminar' };

    // Entities
    this.combatants = [];
    this.player = null;
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.skulls = [];
    this.floatTexts = [];
    this.killfeed = [];
    this.discoveredPois = new Set();
    this.currentPoi = null;
    this.poiBannerTimer = 0;
    this.poiBannerTitle = '';
    this.poiBannerSub = '';

    // Camera
    this.cam = { x: 4160, y: 5560, zoom: 1 };

    // Safe Zone (Deccan Heatwave)
    this.zone = {
      phase: 0, state: 'wait', timer: ZONE_PHASES[0].wait,
      x: WORLD_SIZE / 2, y: WORLD_SIZE / 2, radius: 4700,
      startX: WORLD_SIZE / 2, startY: WORLD_SIZE / 2, startRadius: 4700,
      nextX: 4000, nextY: 4200, nextRadius: ZONE_PHASES[0].targetRadius,
      finalX: 4160, finalY: 5560, dps: ZONE_PHASES[0].dps
    };

    // Input
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };
    this.touch = {
      moveId: null, moveOriginX: 0, moveOriginY: 0, moveDx: 0, moveDy: 0,
      aimId: null, aimOriginX: 0, aimOriginY: 0, aimDx: 0, aimDy: 0, aimActive: false,
      fireBtnDown: false
    };

    // Perf telemetry
    this.lastTime = performance.now();
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.fpsDisplay = 60;
    this.matchTime = 0;

    // Friend Room WebRTC Netcode state
    this.remoteInputs = new Map(); // peerId -> latest input
    this.pendingGuestActs = [];
    this.snapTimer = 0;
    this.inputSendTimer = 0;
    this.obsById = new Map();
    this.guestAliveCount = TOTAL_COMBATANTS;
    this.roomMode = 'squad'; // 'squad' (Friends Team vs Bots) | 'ffa' (Free-For-All)
    this.squadMates = []; // Guest-side list of alive teammates [[id, x, y, tag, color, hp]]
    this.allFriends = []; // Guest-side list of all alive friends for Ping radar
    this.friendPingTimer = 0; // Active Ping highlight timer (seconds)
    this.wasMultiplayerMatch = false;
    this.inviteMode = false;
    this.inviteCode = null;
    this.spectating = false;
    this.spectateTargetId = null;
    this.guestSpecInfo = null;
    this.guestSpectateMap = new Map(); // host-side: guest peerId -> watched combatantId

    this.net = new RoomNet({
      onStatus: (msg) => this._setRoomStatus(msg, false),
      onError: (msg) => {
        if (this.state !== 'lobby' && this.net.role === 'solo') {
          this.exitToHome(msg, true);
        } else {
          this._setRoomStatus(msg, true);
          this._syncRoomUI();
        }
      },
      onRoomClosed: (reason) => {
        this.exitToHome(reason || 'Host ended the room.', true);
      },
      onRoomReady: (info) => {
        this.roomMode = info.roomMode || 'squad';
        this._syncRoomUI();
        this._updateUrlRoom(info.roomCode, info.cityId);
        const need = Math.max(0, (info.maxPlayers || 3) - 1);
        const modeTxt = this.roomMode === 'squad' ? 'Squad Co-op' : 'Free-For-All';
        this._setRoomStatus(`Room ${info.roomCode} (${modeTxt}) ready! Waiting for ${need} more ${need === 1 ? 'member' : 'members'} (1/${info.maxPlayers}).`, false);
      },
      onRosterUpdate: (info) => {
        if (info.roomMode) this.roomMode = info.roomMode;
        if (this.net.role === 'guest' && info.cityId && info.cityId !== this.selectedCityId) {
          this._selectCity(info.cityId, true);
        }
        this._syncRoomUI();
      },
      onGuestInput: (peerId, msg) => {
        const prev = this.remoteInputs.get(peerId) || { mx: 0, my: 0, ang: 0, fire: false, acts: [] };
        const mergedActs = prev.acts ? prev.acts.concat(msg.acts || []) : (msg.acts || []);
        this.remoteInputs.set(peerId, {
          mx: Number(msg.mx) || 0,
          my: Number(msg.my) || 0,
          ang: Number(msg.ang) || 0,
          fire: !!msg.fire,
          acts: mergedActs.slice(-10)
        });
      },
      onGuestLeave: (peerId) => {
        this.remoteInputs.delete(peerId);
        this.guestSpectateMap.delete(peerId);
        const c = this.combatants.find(x => x.peerId === peerId && x.alive);
        if (c) this._damageCombatant(c, 999, null, 'Disconnected');
      },
      onMatchStart: (msg) => this._startGuestMatch(msg),
      onSnapshot: (snap) => this._applyGuestSnapshot(snap),
      onEvent: (ev) => this._handleGuestEvent(ev),
      onMatchOver: (summary) => this._handleGuestMatchOver(summary)
    });

    this._bindUI();
    this._bindInputs();
    this._assignRandomPlayerName();
    this._selectCity('hyderabad', false);
    this._checkUrlInvite();
    this._loadOsmMaps();
    this._pollCityStats();
    setInterval(() => this._pollCityStats(), 5000);
    requestAnimationFrame((t) => this._loop(t));
  }

  async _loadOsmMaps() {
    try {
      const res = await fetch('/maps/hyderabad-osm.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      registerOsmMap('hyderabad', data);
      if (this.state === 'lobby' && this.selectedCityId === 'hyderabad') {
        this._selectCity('hyderabad', true);
      }
    } catch (_) {}
  }

  _assignRandomPlayerName() {
    const rnd = pickRandomName();
    if (this.els?.playerName) this.els.playerName.value = rnd;
    if (this.els?.inviteNameInput) this.els.inviteNameInput.value = rnd;
  }

  _setRoomStatus(msg, isErr = false) {
    if (this.els?.roomStatus) {
      this.els.roomStatus.textContent = msg || '';
      this.els.roomStatus.classList.toggle('hidden', !msg);
      this.els.roomStatus.classList.toggle('err', !!isErr);
    }
    if (this.els?.inviteStatusMsg) {
      this.els.inviteStatusMsg.textContent = msg || '';
      this.els.inviteStatusMsg.classList.toggle('hidden', !msg);
      this.els.inviteStatusMsg.classList.toggle('err', !!isErr);
    }
  }

  _isSquadMode() {
    return (this.net.role === 'host' || this.net.role === 'guest') && this.roomMode === 'squad';
  }

  _isFriendly(a, b) {
    return !!(a && b && a !== b && this._isSquadMode() && a.isHuman && b.isHuman);
  }

  exitToHome(statusMsg = '', isErr = false) {
    // Cleanly tear down any Friend Room, clear URL params & room inputs, and reset to fresh Solo Home
    this.net.destroy(true);
    this._updateUrlRoom(null, null);
    if (this.els.roomCodeInput) this.els.roomCodeInput.value = '';

    this.state = 'lobby';
    this.inviteMode = false;
    this.inviteCode = null;
    this.wasMultiplayerMatch = false;
    this.friendPingTimer = 0;
    this.roomMode = this.els.roomModeSelect?.value || 'squad';
    this.squadMates = [];
    this.allFriends = [];
    this.spectating = false;
    this.spectateTargetId = null;
    this.guestSpecInfo = null;
    this.guestSpectateMap.clear();
    this.remoteInputs.clear();
    this.pendingGuestActs = [];
    this.fullMapOpen = false;
    this.keys.clear();
    this.mouse.down = false;
    this.touch.moveId = null;
    this.touch.aimId = null;
    this.touch.aimActive = false;
    this.touch.fireBtnDown = false;
    this.combatants = [];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.killfeed = [];
    this._renderKillfeed();
    this.player = null;

    this.els.hud?.classList.remove('hud-spectating');
    this.els.pingBtn?.classList.add('hidden');
    this.els.pingBtn?.classList.remove('active');
    this.els.spectateBanner?.classList.add('hidden');
    this.els.touchLayer?.classList.add('hidden');
    this.els.fullmap?.classList.add('hidden');
    this.els.gameover?.classList.add('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.lobby?.classList.remove('hidden');

    this._setRoomStatus(statusMsg, isErr);
    this._syncRoomUI();
    this._renderDropMap();
    this._pollCityStats();
  }

  _getInviteUrl() {
    const u = new URL(window.location.href);
    u.search = '';
    if (this.net.roomCode) {
      u.searchParams.set('room', this.net.roomCode);
      u.searchParams.set('city', this.selectedCityId);
    }
    return u.toString();
  }

  _updateUrlRoom(code, cityId) {
    try {
      const u = new URL(window.location.href);
      if (code) {
        u.searchParams.set('room', code);
        u.searchParams.set('city', cityId);
      } else {
        u.searchParams.delete('room');
        u.searchParams.delete('city');
      }
      window.history.replaceState({}, '', u.toString());
    } catch (_) {}
  }

  _checkUrlInvite() {
    try {
      const params = new URLSearchParams(window.location.search);
      const city = params.get('city');
      const room = params.get('room');
      if (city && CITIES[city]) this._selectCity(city, true);
      if (room) {
        const clean = room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        if (clean) {
          this.inviteMode = true;
          this.inviteCode = clean;
          if (this.els.roomCodeInput) this.els.roomCodeInput.value = clean;
          this._syncRoomUI();
          setTimeout(() => {
            this.els.inviteNameInput?.focus();
            this.els.inviteNameInput?.select();
          }, 80);
        }
      }
    } catch (_) {}
  }

  _syncRoomUI() {
    const inRoom = this.net.role === 'host' || this.net.role === 'guest';
    const showInviteCard = this.inviteMode && this.net.role !== 'host';

    this.els.lobbyHomeCard?.classList.toggle('hidden', showInviteCard);
    this.els.inviteJoinCard?.classList.toggle('hidden', !showInviteCard);

    if (showInviteCard) {
      const code = this.net.roomCode || this.inviteCode || '-----';
      const cap = this.net.maxPlayers || MAX_ROOM_PLAYERS;
      const count = this.net.roster.length;
      const ready = count >= cap;
      const connected = this.net.role === 'guest' && count > 0;
      const isSquad = (this.net.roomMode || this.roomMode || 'squad') === 'squad';

      if (this.els.inviteCityBadge) {
        this.els.inviteCityBadge.textContent = `FRIEND ROOM INVITE · ${this.world.city.name.toUpperCase()}`;
      }
      if (this.els.inviteRoomTitle) {
        this.els.inviteRoomTitle.textContent = `ROOM: ${code}`;
      }
      if (this.els.inviteJoinBtn) {
        this.els.inviteJoinBtn.textContent = `JOIN ROOM ${code}`;
        this.els.inviteJoinBtn.disabled = this.net.role === 'guest' && !connected;
      }
      this.els.inviteFormStep?.classList.toggle('hidden', connected);
      this.els.inviteWaitingStep?.classList.toggle('hidden', !connected);

      if (connected) {
        if (this.els.inviteModePill) {
          this.els.inviteModePill.textContent = isSquad ? 'SQUAD CO-OP' : 'FREE-FOR-ALL';
          this.els.inviteModePill.classList.toggle('ffa', !isSquad);
        }
        if (this.els.inviteCountBadge) {
          this.els.inviteCountBadge.textContent = `${count} / ${cap}`;
        }
        if (this.els.inviteRoster) {
          this.els.inviteRoster.innerHTML = this.net.roster
            .map(r => `<span class="roster-chip ${r.isHost ? 'host' : ''}"><span class="roster-tag">[${r.tag || makePlayerTag(r.name)}]</span>${r.isHost ? '★ ' : ''}${r.name}</span>`)
            .join('');
        }
        if (this.els.inviteWaitBanner) {
          this.els.inviteWaitBanner.textContent = ready
            ? `ALL ${cap} JOINED · WAITING FOR HOST TO START...`
            : `WAITING FOR MEMBERS (${count}/${cap})...`;
        }
      }
      return;
    }

    this.els.roomIdle.classList.toggle('hidden', inRoom);
    this.els.roomActive.classList.toggle('hidden', !inRoom);
    this.els.roomCount.classList.toggle('hidden', !inRoom);

    if (inRoom) {
      this.roomMode = this.net.roomMode || this.roomMode || 'squad';
      const cap = this.net.maxPlayers || MAX_ROOM_PLAYERS;
      const count = this.net.roster.length;
      const ready = count >= cap;
      this.els.roomCodeDisplay.textContent = `ROOM: ${this.net.roomCode}`;
      if (this.els.roomModePill) {
        const isSquad = this.roomMode === 'squad';
        this.els.roomModePill.textContent = isSquad ? 'SQUAD CO-OP' : 'FREE-FOR-ALL';
        this.els.roomModePill.classList.toggle('ffa', !isSquad);
      }
      this.els.roomCount.textContent = `${count} / ${cap}`;
      this.els.roomRoster.innerHTML = this.net.roster
        .map(r => `<span class="roster-chip ${r.isHost ? 'host' : ''}"><span class="roster-tag">[${r.tag || makePlayerTag(r.name)}]</span>${r.isHost ? '★ ' : ''}${r.name}</span>`)
        .join('');

      if (this.net.role === 'host') {
        this.els.playBtn.disabled = !ready;
        this.els.playBtn.textContent = ready
          ? `START MATCH (${count}/${cap} READY)`
          : `WAITING FOR MEMBERS (${count}/${cap})...`;
        if (ready) {
          this._setRoomStatus(`All ${cap} members joined! Click START MATCH to drop in.`, false);
        } else {
          const left = cap - count;
          this._setRoomStatus(`Room ${this.net.roomCode}: waiting for ${left} more ${left === 1 ? 'member' : 'members'} to join (${count}/${cap}).`, false);
        }
      } else {
        this.els.playBtn.disabled = true;
        this.els.playBtn.textContent = ready
          ? `ALL ${cap} JOINED · WAITING FOR HOST...`
          : `WAITING FOR MEMBERS (${count}/${cap})...`;
      }
    } else {
      this.els.playBtn.disabled = false;
      this.els.playBtn.textContent = `DROP INTO ${this.world.city.name.toUpperCase()}`;
    }
  }

  async _pollCityStats() {
    try {
      const res = await fetch(`/api/heartbeat?clientId=${encodeURIComponent(this.clientId)}&city=${encodeURIComponent(this.selectedCityId)}`);
      if (!res.ok) throw new Error('stats failed');
      const data = await res.json();
      if (Array.isArray(data.cities)) {
        this.cityStats = data.cities;
        this._renderCityStats();
        return;
      }
    } catch (_) {
      // Offline / unreachable: never fabricate placeholder player counts
      this.cityStats = [];
      this._renderCityStats();
    }
  }

  // Strictly display ONLY cities with > 10 players in top-right panels (hide <= 10 completely!)
  _renderCityStats() {
    const hotCities = this.cityStats
      .filter(c => c.players > 10)
      .sort((a, b) => b.players - a.players);

    const html = hotCities.length
      ? `<div class="cs-head">LIVE CITIES (&gt;10)</div>` +
        hotCities
          .map(c => `<div class="cs-row ${c.id === this.selectedCityId ? 'cs-cur' : ''}"><span>${c.name}</span><b>${c.players}</b></div>`)
          .join('')
      : '';

    [this.els.lobbyCityStats, this.els.hudCityStats].forEach(el => {
      if (!el) return;
      if (!hotCities.length) {
        el.classList.add('hidden');
        el.innerHTML = '';
      } else {
        el.classList.remove('hidden');
        el.innerHTML = html;
      }
    });
  }

  _selectCity(cityId, rebuildWorld = true) {
    if (!CITIES[cityId]) return;
    this.selectedCityId = cityId;
    if (rebuildWorld || this.world.cityId !== cityId) {
      this.world = new CityWorld(cityId, 500001);
      this.world.lowResTerrain = this.lowRes;
    }
    const city = this.world.city;
    const pois = this.world.pois;
    const quickPois = this.world.quickPois || city.quickPois;

    // Highlight active city button
    document.querySelectorAll('.city-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.city === cityId);
    });

    // Update lobby text & map picker title
    const osmBadge = this.world.osm ? ' · REAL OSM MAP' : '';
    if (this.els.cityTagline) this.els.cityTagline.textContent = `${city.name.toUpperCase()}${osmBadge} · ${pois.length} LANDMARKS · 48 COMBATANTS`;
    if (this.els.mapPickerHeader) this.els.mapPickerHeader.textContent = `Click Anywhere on ${city.name} to Drop`;
    if (this.els.playBtn) this.els.playBtn.textContent = `DROP INTO ${city.name.toUpperCase()}`;
    if (this.els.fullMapTitle) this.els.fullMapTitle.textContent = `${city.name.toUpperCase()} — LIVE TACTICAL MAP (Blue Dot = ${city.transitName})`;

    // Rebuild Quick Drop Hotspot buttons for this city
    if (this.els.quickPoiGrid) {
      this.els.quickPoiGrid.innerHTML = quickPois.map(pid => {
        const poi = pois.find(p => p.id === pid);
        return poi ? `<button class="quick-poi-btn" data-poi="${poi.id}">${poi.name}</button>` : '';
      }).join('');
      this.els.quickPoiGrid.querySelectorAll('.quick-poi-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const poi = this.world.pois.find(p => p.id === btn.dataset.poi);
          if (poi) {
            this.selectedDrop = { x: poi.x + 135, y: poi.y + 135, poiName: poi.name };
            this.els.dropLabel.textContent = `Drop Point: ${poi.name} (${poi.sub})`;
            this.net.updateMyDrop(this.selectedDrop.x, this.selectedDrop.y);
            this._renderDropMap();
          }
        });
      });
    }

    // Default drop point to city's flagship landmark
    const defPoi = pois.find(p => p.id === city.defaultDropPoi) || pois[0];
    this.selectedDrop = { x: defPoi.x + 135, y: defPoi.y + 135, poiName: defPoi.name };
    this.els.dropLabel.textContent = `Drop Point: ${defPoi.name} (${defPoi.sub})`;
    this.cam.x = defPoi.x;
    this.cam.y = defPoi.y;
    this._renderDropMap();
    if (this.net?.role === 'host') {
      this.net.setHostCity(cityId);
      this.net.updateMyDrop(this.selectedDrop.x, this.selectedDrop.y);
      this._updateUrlRoom(this.net.roomCode, cityId);
    }
    this._syncRoomUI();
    this._pollCityStats();
  }

  _bindUI() {
    this.els = {
      lobby: document.getElementById('lobby-overlay'),
      hud: document.getElementById('game-hud'),
      gameover: document.getElementById('gameover-overlay'),
      fullmap: document.getElementById('fullmap-overlay'),
      dropLabel: document.getElementById('drop-selected-label'),
      playerName: document.getElementById('player-name-input'),
      playBtn: document.getElementById('btn-play'),
      playAgainBtn: document.getElementById('btn-play-again'),
      backLobbyBtn: document.getElementById('btn-back-lobby'),
      aliveCount: document.getElementById('hud-alive'),
      killCount: document.getElementById('hud-kills'),
      zoneTimer: document.getElementById('hud-zone-timer'),
      poiName: document.getElementById('hud-poi-name'),
      poiBanner: document.getElementById('poi-banner'),
      poiBannerTitle: document.getElementById('poi-banner-title'),
      poiBannerSub: document.getElementById('poi-banner-sub'),
      hpBar: document.getElementById('hud-hp-bar'),
      hpText: document.getElementById('hud-hp-text'),
      boostSegs: [
        document.getElementById('boost-seg-0'),
        document.getElementById('boost-seg-1'),
        document.getElementById('boost-seg-2'),
        document.getElementById('boost-seg-3')
      ],
      ammoText: document.getElementById('hud-ammo-text'),
      interactPrompt: document.getElementById('hud-interact-prompt'),
      killfeed: document.getElementById('hud-killfeed'),
      weaponSlots: [
        document.getElementById('slot-0'),
        document.getElementById('slot-1'),
        document.getElementById('slot-2'),
        document.getElementById('slot-3')
      ],
      gearHelmet: document.getElementById('gear-helmet'),
      gearVest: document.getElementById('gear-vest'),
      gearPack: document.getElementById('gear-pack'),
      cntBiscuit: document.getElementById('cnt-biscuit'),
      cntChai: document.getElementById('cnt-chai'),
      cntBiryani: document.getElementById('cnt-biryani'),
      scopeBtns: Array.from(document.querySelectorAll('.scope-btn')),
      perfBadge: document.getElementById('hud-perf'),
      muteBtn: document.getElementById('btn-mute'),
      resBtn: document.getElementById('btn-res'),
      closeMapBtn: document.getElementById('btn-close-map'),
      goTitle: document.getElementById('go-title'),
      goSub: document.getElementById('go-sub'),
      goRank: document.getElementById('go-rank'),
      goKills: document.getElementById('go-kills'),
      goDamage: document.getElementById('go-damage'),
      goPois: document.getElementById('go-pois'),
      goTime: document.getElementById('go-time'),
      touchLayer: document.getElementById('touch-controls'),
      quickPoiGrid: document.getElementById('quick-poi-grid'),
      cityTagline: document.getElementById('brand-badge'),
      mapPickerHeader: document.getElementById('map-picker-header'),
      fullMapTitle: document.getElementById('fullmap-title'),
      lobbyCityStats: document.getElementById('lobby-city-stats'),
      hudCityStats: document.getElementById('hud-city-stats'),
      roomIdle: document.getElementById('room-idle-controls'),
      roomActive: document.getElementById('room-active-panel'),
      roomCount: document.getElementById('room-count-badge'),
      roomCodeDisplay: document.getElementById('room-code-display'),
      roomCodeInput: document.getElementById('room-code-input'),
      roomSizeSelect: document.getElementById('room-size-select'),
      roomModeSelect: document.getElementById('room-mode-select'),
      roomModePill: document.getElementById('room-mode-pill'),
      roomRoster: document.getElementById('room-roster'),
      roomStatus: document.getElementById('room-status-msg'),
      lobbyHomeCard: document.getElementById('lobby-home-card'),
      inviteJoinCard: document.getElementById('invite-join-card'),
      inviteCityBadge: document.getElementById('invite-city-badge'),
      inviteRoomTitle: document.getElementById('invite-room-title'),
      inviteFormStep: document.getElementById('invite-form-step'),
      inviteWaitingStep: document.getElementById('invite-waiting-step'),
      inviteNameInput: document.getElementById('invite-name-input'),
      inviteJoinBtn: document.getElementById('btn-invite-join'),
      inviteModePill: document.getElementById('invite-mode-pill'),
      inviteCountBadge: document.getElementById('invite-count-badge'),
      inviteRoster: document.getElementById('invite-roster'),
      inviteWaitBanner: document.getElementById('invite-wait-banner'),
      inviteStatusMsg: document.getElementById('invite-status-msg'),
      spectateBanner: document.getElementById('spectate-banner'),
      spectateText: document.getElementById('spectate-text'),
      specNextBtn: document.getElementById('btn-spec-next'),
      specHomeBtn: document.getElementById('btn-spec-home'),
      homeBtn: document.getElementById('btn-home'),
      pingBtn: document.getElementById('btn-ping')
    };

    if (IS_TOUCH_DEVICE) this.els.resBtn.textContent = 'Res: Eco';

    // Random name reroll buttons + sync between Home & Invite name inputs
    document.getElementById('btn-rand-name')?.addEventListener('click', () => this._assignRandomPlayerName());
    document.getElementById('btn-invite-rand-name')?.addEventListener('click', () => this._assignRandomPlayerName());
    this.els.inviteNameInput?.addEventListener('input', () => {
      if (this.els.playerName) this.els.playerName.value = this.els.inviteNameInput.value;
    });
    this.els.playerName?.addEventListener('input', () => {
      if (this.els.inviteNameInput) this.els.inviteNameInput.value = this.els.playerName.value;
    });

    // Dedicated Invite Join screen handlers (?room=XXXX)
    const doInviteJoin = () => {
      sound.unlock();
      const name = (this.els.inviteNameInput?.value || '').trim() || pickRandomName();
      if (this.els.inviteNameInput) this.els.inviteNameInput.value = name;
      if (this.els.playerName) this.els.playerName.value = name;
      try {
        this.net.joinRoom(this.inviteCode, name, this.selectedDrop);
        this._syncRoomUI();
      } catch (err) {
        this._setRoomStatus(err.message, true);
      }
    };
    this.els.inviteJoinBtn?.addEventListener('click', doInviteJoin);
    this.els.inviteNameInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doInviteJoin();
    });
    document.getElementById('btn-invite-home')?.addEventListener('click', () => {
      this.exitToHome();
    });

    // Friend Room buttons (zero-signup!)
    document.getElementById('btn-create-room').addEventListener('click', () => {
      sound.unlock();
      const name = (this.els.playerName.value || '').trim() || pickRandomName();
      if (this.els.playerName) this.els.playerName.value = name;
      const targetMembers = Number(this.els.roomSizeSelect?.value || 3);
      const roomMode = this.els.roomModeSelect?.value || 'squad';
      this.roomMode = roomMode;
      try { this.net.createRoom(name, this.selectedCityId, this.selectedDrop, targetMembers, roomMode); }
      catch (err) { this._setRoomStatus(err.message, true); }
    });
    this.els.pingBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.unlock();
      this._triggerFriendPing();
    });
    this.els.specNextBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this._cycleSpectateTarget();
    });
    this.els.specHomeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exitToHome();
    });
    this.els.homeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exitToHome();
    });
    document.getElementById('btn-join-room').addEventListener('click', () => {
      sound.unlock();
      const code = this.els.roomCodeInput.value;
      const name = (this.els.playerName.value || '').trim() || pickRandomName();
      if (this.els.playerName) this.els.playerName.value = name;
      try { this.net.joinRoom(code, name, this.selectedDrop); }
      catch (err) { this._setRoomStatus(err.message, true); }
    });
    this.els.roomCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btn-join-room').click();
    });
    document.getElementById('btn-copy-link').addEventListener('click', (e) => {
      const url = this._getInviteUrl();
      navigator.clipboard?.writeText(url).catch(() => {});
      e.target.textContent = 'Copied!';
      setTimeout(() => { e.target.textContent = 'Copy Link'; }, 1500);
    });
    document.getElementById('btn-wa-share').addEventListener('click', () => {
      const url = this._getInviteUrl();
      const cap = this.net.maxPlayers || MAX_ROOM_PLAYERS;
      const txt = `Join my ${this.world.city.name} battle royale room (${cap} members, no signup)! ${url}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
    });
    document.getElementById('btn-leave-room').addEventListener('click', () => {
      this.net.destroy(true);
      this._updateUrlRoom(null, null);
      if (this.els.roomCodeInput) this.els.roomCodeInput.value = '';
      this._setRoomStatus('', false);
      this._syncRoomUI();
    });

    // 6-City Selector buttons (Guests follow Host's city!)
    document.querySelectorAll('.city-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.net.role === 'guest') return;
        this._selectCity(btn.dataset.city, true);
      });
    });

    // Game Mode selector (Authentic Surviv vs Sightsee Explore)
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.gameMode = btn.dataset.mode;
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    // Click anywhere on Drop Map to choose landing spot
    this.dropMapCanvas.addEventListener('click', (e) => {
      const rect = this.dropMapCanvas.getBoundingClientRect();
      const wx = ((e.clientX - rect.left) / rect.width) * WORLD_SIZE;
      const wy = ((e.clientY - rect.top) / rect.height) * WORLD_SIZE;
      const pois = this.world.pois;
      let nearest = pois[0], minD = Infinity;
      for (const p of pois) {
        const d = dist(wx, wy, p.x, p.y);
        if (d < minD) { minD = d; nearest = p; }
      }
      this.selectedDrop = {
        x: clamp(wx, 300, WORLD_SIZE - 300),
        y: clamp(wy, 300, WORLD_SIZE - 300),
        poiName: minD < 680 ? nearest.name : `Near ${nearest.name}`
      };
      this.els.dropLabel.textContent = `Drop Point: ${this.selectedDrop.poiName}`;
      this.net.updateMyDrop(this.selectedDrop.x, this.selectedDrop.y);
      this._renderDropMap();
    });

    this.els.playBtn.addEventListener('click', () => {
      if (this.net.role === 'guest') return;
      sound.unlock();
      this.startMatch();
    });
    this.els.playAgainBtn.addEventListener('click', () => {
      // Never allow "Play Again" in multiplayer!
      if (this.wasMultiplayerMatch || this.net.role !== 'solo') {
        this.exitToHome();
        return;
      }
      sound.unlock();
      this.startMatch();
    });
    this.els.backLobbyBtn.addEventListener('click', () => {
      this.exitToHome();
    });

    // 4 Weapon slots click (Primary, Secondary, Fists, Mirchi Frag)
    this.els.weaponSlots.forEach((el, idx) => {
      el.addEventListener('click', () => this._switchWeapon(this.player, idx));
    });

    // Consumable buttons
    document.getElementById('btn-biscuit').addEventListener('click', () => this._startConsume(this.player, 'biscuit'));
    document.getElementById('btn-chai').addEventListener('click', () => this._startConsume(this.player, 'chai'));
    document.getElementById('btn-biryani').addEventListener('click', () => this._startConsume(this.player, 'biryani'));

    // Scopes
    this.els.scopeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const s = Number(btn.dataset.scope);
        if (this.player && this.player.scopesUnlocked.has(s)) {
          this.player.activeScope = s;
          if (this.net?.role === 'guest') this._queueGuestAct({ k: 'scope', v: s });
          this._syncHUD();
        }
      });
    });

    this.minimapCanvas.addEventListener('click', () => this._toggleFullMap());
    this.els.closeMapBtn.addEventListener('click', () => this._toggleFullMap(false));

    this.els.muteBtn.addEventListener('click', () => {
      sound.setMuted(!sound.muted);
      this.els.muteBtn.textContent = sound.muted ? 'SFX: Off' : 'SFX: On';
    });
    this.els.resBtn.addEventListener('click', () => {
      this.lowRes = !this.lowRes;
      this.world.clearChunkCache(this.lowRes);
      this.els.resBtn.textContent = this.lowRes ? 'Res: Eco' : 'Res: HD';
    });

    // Mobile action buttons
    const bindTap = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); fn(); }, { passive: false });
      el.addEventListener('click', (e) => { e.stopPropagation(); sound.unlock(); fn(); });
    };
    bindTap('mob-reload', () => this._startReload(this.player));
    bindTap('mob-interact', () => this._interact(this.player));
    bindTap('mob-horn', () => { if (this.player?.vehicle) sound.playAutoHorn(); });

    const mobFire = document.getElementById('mob-fire');
    if (mobFire) {
      mobFire.addEventListener('touchstart', (e) => {
        e.preventDefault(); e.stopPropagation(); sound.unlock();
        const t = e.changedTouches[0];
        const rect = mobFire.getBoundingClientRect();
        this.touch.fireBtnDown = true;
        if (t && this.touch.aimId === null) {
          this.touch.aimId = t.identifier;
          this.touch.aimOriginX = rect.left + rect.width / 2;
          this.touch.aimOriginY = rect.top + rect.height / 2;
          this.touch.aimDx = 0;
          this.touch.aimDy = 0;
          this.touch.aimActive = true;
        }
        this._tryFire(this.player, true);
      }, { passive: false });

      mobFire.addEventListener('touchmove', (e) => {
        e.preventDefault(); e.stopPropagation();
        const maxR = 54;
        for (const t of e.changedTouches) {
          if (t.identifier === this.touch.aimId) {
            let dx = t.clientX - this.touch.aimOriginX;
            let dy = t.clientY - this.touch.aimOriginY;
            const d = Math.hypot(dx, dy);
            if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
            this.touch.aimDx = dx / maxR;
            this.touch.aimDy = dy / maxR;
          }
        }
      }, { passive: false });

      const endFire = (e) => {
        e.preventDefault(); e.stopPropagation();
        this.touch.fireBtnDown = false;
        for (const t of e.changedTouches) {
          if (t.identifier === this.touch.aimId) {
            this.touch.aimId = null;
            this.touch.aimDx = 0;
            this.touch.aimDy = 0;
            this.touch.aimActive = false;
          }
        }
      };
      mobFire.addEventListener('touchend', endFire, { passive: false });
      mobFire.addEventListener('touchcancel', endFire, { passive: false });
    }
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'playing') return;
      const k = e.key.toLowerCase();
      if (this.spectating && (k === ' ' || k === 'arrowright')) {
        e.preventDefault();
        this._cycleSpectateTarget();
        return;
      }
      this.keys.add(k);
      if (k === '1') this._switchWeapon(this.player, 0);
      else if (k === '2') this._switchWeapon(this.player, 1);
      else if (k === '3' || k === 'e') this._switchWeapon(this.player, 2);
      else if (k === '4') this._switchWeapon(this.player, 3);
      else if (k === 'r') this._startReload(this.player);
      else if (k === 'f') this._interact(this.player);
      else if (k === 'h') { if (this.player?.vehicle) sound.playAutoHorn(); }
      else if (k === '5' || k === '7') this._startConsume(this.player, 'biscuit');
      else if (k === '6' || k === '9') this._startConsume(this.player, 'chai');
      else if (k === '8' || k === '0') this._startConsume(this.player, 'biryani');
      else if (k === 'x') this._cancelAction(this.player);
      else if (k === 'q') this._cycleScope(this.player);
      else if (k === 'p') this._triggerFriendPing();
      else if (k === 'm' || k === 'g' || k === 'tab') {
        e.preventDefault();
        this._toggleFullMap();
      } else if (k === 'escape' && this.fullMapOpen) {
        this._toggleFullMap(false);
      }
    });

    window.addEventListener('keyup', (e) => { this.keys.delete(e.key.toLowerCase()); });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.state !== 'playing' || this.fullMapOpen) return;
      sound.unlock();
      this.mouse.down = true;
      this._tryFire(this.player, true);
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    this.canvas.addEventListener('wheel', (e) => {
      if (this.state !== 'playing' || !this.player) return;
      const next = (this.player.activeSlot + (e.deltaY > 0 ? 1 : 3)) % 4;
      this._switchWeapon(this.player, next);
    }, { passive: true });

    // Dual Floating Touch Joysticks
    this.canvas.addEventListener('touchstart', (e) => {
      if (this.state !== 'playing' || this.fullMapOpen) return;
      e.preventDefault();
      sound.unlock();
      const half = window.innerWidth * 0.5;
      for (const t of e.changedTouches) {
        if (t.clientX < half && this.touch.moveId === null) {
          this.touch.moveId = t.identifier;
          this.touch.moveOriginX = t.clientX;
          this.touch.moveOriginY = t.clientY;
          this.touch.moveDx = 0; this.touch.moveDy = 0;
        } else if (t.clientX >= half && this.touch.aimId === null) {
          this.touch.aimId = t.identifier;
          this.touch.aimOriginX = t.clientX;
          this.touch.aimOriginY = t.clientY;
          this.touch.aimDx = 0; this.touch.aimDy = 0;
          this.touch.aimActive = true;
          // Tap-to-aim: immediately turn toward tapped target on right half!
          if (this.player && this.player.alive && !this.player.vehicle) {
            const rect = this.canvas.getBoundingClientRect();
            const wx = (t.clientX - rect.left - rect.width / 2) / this.cam.zoom + this.cam.x;
            const wy = (t.clientY - rect.top - rect.height / 2) / this.cam.zoom + this.cam.y;
            this.player.angle = Math.atan2(wy - this.player.y, wx - this.player.x);
          }
        }
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (this.state !== 'playing') return;
      e.preventDefault();
      const maxR = 54;
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          let dx = t.clientX - this.touch.moveOriginX;
          let dy = t.clientY - this.touch.moveOriginY;
          const d = Math.hypot(dx, dy);
          if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
          this.touch.moveDx = dx / maxR; this.touch.moveDy = dy / maxR;
        } else if (t.identifier === this.touch.aimId) {
          let dx = t.clientX - this.touch.aimOriginX;
          let dy = t.clientY - this.touch.aimOriginY;
          const d = Math.hypot(dx, dy);
          if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
          this.touch.aimDx = dx / maxR; this.touch.aimDy = dy / maxR;
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          this.touch.moveId = null; this.touch.moveDx = 0; this.touch.moveDy = 0;
        } else if (t.identifier === this.touch.aimId) {
          this.touch.aimId = null; this.touch.aimDx = 0; this.touch.aimDy = 0; this.touch.aimActive = false;
        }
      }
    };
    this.canvas.addEventListener('touchend', endTouch, { passive: false });
    this.canvas.addEventListener('touchcancel', endTouch, { passive: false });
  }

  _toggleFullMap(force) {
    if (this.state !== 'playing') return;
    this.fullMapOpen = force !== undefined ? force : !this.fullMapOpen;
    this.els.fullmap.classList.toggle('hidden', !this.fullMapOpen);
  }

  _renderDropMap() {
    const c = this.dropMapCanvas;
    const ctx = this.dropMapCtx;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(this.world.overviewCanvas, 0, 0, c.width, c.height);

    const px = (this.selectedDrop.x / WORLD_SIZE) * c.width;
    const py = (this.selectedDrop.y / WORLD_SIZE) * c.height;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  }

  _maxAmmo(c, ammoType) {
    const bp = BACKPACK_TIERS[c.backpack] || BACKPACK_TIERS[0];
    return Math.round((BASE_AMMO_CAP[ammoType] || 90) * bp.ammoMul);
  }

  _maxItem(c, itemKey) {
    const bp = BACKPACK_TIERS[c.backpack] || BACKPACK_TIERS[0];
    return bp[itemKey] || 3;
  }

  _createCombatant(cfg) {
    return {
      id: cfg.id,
      name: cfg.name,
      tag: cfg.tag || makePlayerTag(cfg.name),
      isPlayer: !!cfg.isPlayer,
      isHuman: !!cfg.isHuman || !!cfg.isPlayer,
      peerId: cfg.peerId || null,
      finalRank: null,
      x: cfg.x,
      y: cfg.y,
      angle: Math.random() * Math.PI * 2,
      radius: 19,
      hp: 100,
      maxHp: 100,
      boost: 0, // 0..100 across 4 Surviv.io Adrenaline segments!
      vest: 0,
      helmet: 0,
      backpack: 0,
      alive: true,
      kills: 0,
      damageDealt: 0,
      color: cfg.color,
      // Authentic Surviv.io FISTS-ONLY start: Slots 0 & 1 empty, Slot 2 = Fists, Slot 3 = Frags (0)!
      slots: [
        null,
        null,
        { id: 'fists', ammoInMag: 0 },
        { id: 'frag', count: 0 }
      ],
      activeSlot: 2,
      ammo: { '9mm': 0, '12g': 0, '556': 0, '762': 0 },
      items: { biscuit: 0, chai: 0, biryani: 0 },
      scopesUnlocked: new Set([1]),
      activeScope: 1,
      fireCooldown: 0,
      punchAnim: 0,
      punchHand: 1,
      fireSlowTimer: 0,
      action: null,
      vehicle: null,
      hitFlash: 0,
      // AI fields
      aiTimer: 0.25 + Math.random() * 0.4,
      aiLootDelay: 1.5 + Math.random() * 2.5,
      aiGoalX: cfg.x,
      aiGoalY: cfg.y,
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiTarget: null,
      aiTargetCrate: null,
      aiTargetLoot: null,
      aiAcquireTimer: 0,
      aiLastTargetId: null,
      aiBurstLeft: 3,
      aiBurstPause: 0,
      aiFragCooldown: 4 + Math.random() * 4
    };
  }

  _safeSpawnPoint(x, y) {
    let sx = clamp(x, 220, WORLD_SIZE - 220);
    let sy = clamp(y, 220, WORLD_SIZE - 220);
    for (let attempt = 0; attempt < 30; attempt++) {
      if (!this.world.isWater(sx, sy) && !this.world.isInsideWall(sx, sy, 26)) {
        const obs = this.world.queryObstacles(sx, sy, 140);
        const blocked = obs.some(o => dist(sx, sy, o.x, o.y) < o.radius + 34);
        if (!blocked) return { x: sx, y: sy };
      }
      const a = Math.random() * Math.PI * 2;
      const d = 70 + attempt * 24;
      sx = clamp(x + Math.cos(a) * d, 220, WORLD_SIZE - 220);
      sy = clamp(y + Math.sin(a) * d, 220, WORLD_SIZE - 220);
    }
    return { x: sx, y: sy };
  }

  _indexWorldObstacles() {
    this.obsById.clear();
    for (const o of this.world.obstacles) {
      this.obsById.set(o.id, o);
    }
  }

  startMatch() {
    // Strict Friend Room start gate: do NOT start until all required members have joined!
    if (this.net.role === 'host' && this.net.roster.length < this.net.maxPlayers) {
      this._setRoomStatus(`Cannot start yet: waiting for all ${this.net.maxPlayers} members (${this.net.roster.length}/${this.net.maxPlayers}).`, true);
      this._syncRoomUI();
      return;
    }

    const seed = Math.floor(Math.random() * 999999) + 1;
    this.world = new CityWorld(this.selectedCityId, seed);
    this.world.lowResTerrain = this.lowRes;
    this._indexWorldObstacles();
    const pois = this.world.pois;
    const city = this.world.city;
    this.combatants = [];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.skulls = [];
    this.floatTexts = [];
    this.killfeed = [];
    this._renderKillfeed();
    this.remoteInputs.clear();
    this.guestSpectateMap.clear();
    this.squadMates = [];
    this.allFriends = [];
    this.friendPingTimer = 0;
    this.wasMultiplayerMatch = (this.net.role === 'host' || this.net.role === 'guest');
    if (this.net.role === 'host') this.roomMode = this.net.roomMode || 'squad';
    this.discoveredPois.clear();
    this.currentPoi = null;
    this.matchTime = 0;
    this.fullMapOpen = false;
    this.spectating = false;
    this.spectateTargetId = null;
    this.guestSpecInfo = null;
    this.shake = 0;
    this.els.hud?.classList.remove('hud-spectating');
    this.els.pingBtn?.classList.toggle('hidden', !this.wasMultiplayerMatch);
    this.els.pingBtn?.classList.remove('active');
    this.els.spectateBanner?.classList.add('hidden');

    // Random city final-circle POI each match
    const finalPoi = pois[Math.floor(Math.random() * pois.length)];
    this.zone = {
      phase: 0, state: 'wait', timer: ZONE_PHASES[0].wait,
      x: WORLD_SIZE / 2, y: WORLD_SIZE / 2, radius: 4700,
      startX: WORLD_SIZE / 2, startY: WORLD_SIZE / 2, startRadius: 4700,
      nextX: clamp(lerp(WORLD_SIZE / 2, finalPoi.x, 0.45), 1400, WORLD_SIZE - 1400),
      nextY: clamp(lerp(WORLD_SIZE / 2, finalPoi.y, 0.45), 1400, WORLD_SIZE - 1400),
      nextRadius: ZONE_PHASES[0].targetRadius,
      finalX: finalPoi.x, finalY: finalPoi.y,
      dps: ZONE_PHASES[0].dps
    };

    // Spawn Host Player with FISTS ONLY
    const pPos = this._safeSpawnPoint(this.selectedDrop.x, this.selectedDrop.y);
    const pName = (this.els.playerName.value || '').trim() || 'Player';
    const hostRoster = this.net.roster.find(r => r.isHost);
    const hostTag = hostRoster?.tag || makePlayerTag(pName);
    this.player = this._createCombatant({
      id: 0, name: pName, tag: hostTag, isPlayer: true, isHuman: true, peerId: this.net.myId,
      x: pPos.x, y: pPos.y, color: '#facc15'
    });
    this.combatants.push(this.player);

    // Spawn Connected Friends (up to maxPlayers - 1 guests -> max 10 real players!)
    const friendColors = ['#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#c084fc', '#2dd4bf', '#f87171', '#a3e635', '#e879f9'];
    const idMap = {};
    const tagMap = {};
    if (this.net.myId) tagMap[this.net.myId] = hostTag;
    let nextIdx = 1;
    if (this.net.role === 'host') {
      const isSquad = this._isSquadMode();
      const guests = this.net.roster.filter(r => !r.isHost).slice(0, MAX_ROOM_PLAYERS - 1);
      guests.forEach((g, idx) => {
        const ang = ((idx + 1) / (guests.length + 1)) * Math.PI * 2 + 0.4;
        // In Squad Co-op, ALWAYS drop the entire friend squad together around the Host's chosen landmark!
        const rawX = isSquad ? pPos.x : (g.dropX || this.selectedDrop.x);
        const rawY = isSquad ? pPos.y : (g.dropY || this.selectedDrop.y);
        const gPos = this._safeSpawnPoint(rawX + Math.cos(ang) * 78, rawY + Math.sin(ang) * 78);
        const gTag = g.tag || makePlayerTag(g.name);
        const friend = this._createCombatant({
          id: nextIdx, name: g.name, tag: gTag, isPlayer: false, isHuman: true, peerId: g.id,
          x: gPos.x, y: gPos.y, color: friendColors[idx % friendColors.length]
        });
        this.combatants.push(friend);
        idMap[g.id] = nextIdx;
        tagMap[g.id] = gTag;
        nextIdx++;
      });
    }

    // Backfill remaining slots up to TOTAL_COMBATANTS with AI bots (all FISTS ONLY!)
    const humanSpawns = this.combatants.filter(c => c.isHuman);
    const minPlayerDist = this.gameMode === 'explore' ? 1150 : (this.wasMultiplayerMatch ? 640 : 480);
    const botPalette = ['#f4d3a1', '#e8b88a', '#d9a477', '#60a5fa', '#f87171', '#4ade80', '#c084fc'];
    for (let i = nextIdx; i < TOTAL_COMBATANTS; i++) {
      let pos = null;
      for (let tries = 0; tries < 10; tries++) {
        const candPoi = pois[(i + tries * 3) % pois.length];
        const ang = Math.random() * Math.PI * 2;
        const rad = 160 + Math.random() * 480;
        const cand = this._safeSpawnPoint(candPoi.x + Math.cos(ang) * rad, candPoi.y + Math.sin(ang) * rad);
        const farFromAllHumans = humanSpawns.every(h => dist(cand.x, cand.y, h.x, h.y) >= minPlayerDist);
        if (farFromAllHumans) {
          pos = cand;
          break;
        }
      }
      if (!pos) {
        const ang = Math.random() * Math.PI * 2;
        pos = this._safeSpawnPoint(pPos.x + Math.cos(ang) * (minPlayerDist + 160), pPos.y + Math.sin(ang) * (minPlayerDist + 160));
      }

      const bot = this._createCombatant({
        id: i, name: BOT_NAMES[(i - 1) % BOT_NAMES.length], isPlayer: false, isHuman: false,
        x: pos.x, y: pos.y, color: botPalette[i % botPalette.length]
      });
      this.combatants.push(bot);
    }

    if (this.net.role === 'host') {
      this.net.broadcastStart({
        cityId: this.selectedCityId,
        seed,
        gameMode: this.gameMode,
        roomMode: this.roomMode,
        hostDrop: { x: Math.round(pPos.x), y: Math.round(pPos.y) },
        idMap,
        tagMap
      });
    }

    this.els.poiName.textContent = city.name;
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.cam.zoom = 1;

    this.state = 'playing';
    this.els.lobby.classList.add('hidden');
    this.els.gameover.classList.add('hidden');
    this.els.fullmap.classList.add('hidden');
    this.els.hud.classList.remove('hidden');
    if (IS_TOUCH_DEVICE) this.els.touchLayer.classList.remove('hidden');
    this._syncHUD();
    this._pollCityStats();
  }

  _startGuestMatch(msg) {
    this.selectedCityId = msg.cityId || this.selectedCityId;
    this.gameMode = msg.gameMode || 'surviv';
    this.roomMode = msg.roomMode || this.net.roomMode || 'squad';
    this.wasMultiplayerMatch = true;
    this.squadMates = [];
    this.allFriends = [];
    this.friendPingTimer = 0;
    this.world = new CityWorld(this.selectedCityId, msg.seed || 500001);
    this.world.lowResTerrain = this.lowRes;
    this._indexWorldObstacles();

    this.combatants = [];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.skulls = [];
    this.floatTexts = [];
    this.killfeed = [];
    this._renderKillfeed();
    this.pendingGuestActs = [];
    this.discoveredPois.clear();
    this.currentPoi = null;
    this.matchTime = 0;
    this.fullMapOpen = false;
    this.spectating = false;
    this.spectateTargetId = null;
    this.guestSpecInfo = null;
    this.guestAliveCount = TOTAL_COMBATANTS;
    this.els.hud?.classList.remove('hud-spectating');
    this.els.pingBtn?.classList.remove('hidden');
    this.els.pingBtn?.classList.remove('active');
    this.els.spectateBanner?.classList.add('hidden');

    const myCid = msg.idMap ? msg.idMap[this.net.myId] : 1;
    const myName = (this.els.playerName.value || '').trim() || 'Friend';
    const myTag = (msg.tagMap && msg.tagMap[this.net.myId]) || makePlayerTag(myName);
    const initX = (this.roomMode === 'squad' && msg.hostDrop) ? msg.hostDrop.x : this.selectedDrop.x;
    const initY = (this.roomMode === 'squad' && msg.hostDrop) ? msg.hostDrop.y : this.selectedDrop.y;
    this.player = this._createCombatant({
      id: myCid || 1,
      name: myName,
      tag: myTag,
      isPlayer: true, isHuman: true, peerId: this.net.myId,
      x: initX, y: initY, color: '#38bdf8'
    });
    this.combatants = [this.player];
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.cam.zoom = 1;

    this.els.poiName.textContent = this.world.city.name;
    this.state = 'playing';
    this.els.lobby.classList.add('hidden');
    this.els.gameover.classList.add('hidden');
    this.els.fullmap.classList.add('hidden');
    this.els.hud.classList.remove('hidden');
    if (IS_TOUCH_DEVICE) this.els.touchLayer.classList.remove('hidden');
    this._syncHUD();
  }

  _queueGuestAct(act) {
    this.pendingGuestActs.push(act);
    this._sendGuestInput(true);
  }

  _activeWeapon(c) {
    const slot = c.slots[c.activeSlot];
    if (!slot) return WEAPONS.fists;
    if (c.activeSlot === 3) return WEAPONS.frag;
    return WEAPONS[slot.id] || WEAPONS.fists;
  }

  _hasGun(c) {
    return !!(c.slots[0] || c.slots[1]);
  }

  _switchWeapon(c, slotIdx) {
    if (this.net.role === 'guest' && c?.isPlayer) {
      this._queueGuestAct({ k: 'slot', v: slotIdx });
      return;
    }
    if (!c || !c.alive || c.vehicle) return;
    if (slotIdx < 2 && !c.slots[slotIdx]) return;
    if (slotIdx === 3 && (c.slots[3]?.count || 0) <= 0) return;
    if (c.activeSlot === slotIdx) return;
    this._cancelAction(c);
    c.activeSlot = slotIdx;
    if (c.isPlayer) this._syncHUD();
  }

  _cycleScope(c) {
    if (!c || !c.alive) return;
    const list = Array.from(c.scopesUnlocked).sort((a, b) => a - b);
    if (list.length <= 1) return;
    const idx = list.indexOf(c.activeScope);
    c.activeScope = list[(idx + 1) % list.length];
    if (this.net.role === 'guest' && c.isPlayer) this._queueGuestAct({ k: 'scope', v: c.activeScope });
    this._syncHUD();
  }

  _cancelAction(c) {
    if (this.net.role === 'guest' && c?.isPlayer) { this._queueGuestAct({ k: 'cancel' }); return; }
    if (c) c.action = null;
  }

  _startReload(c) {
    if (this.net.role === 'guest' && c?.isPlayer) { this._queueGuestAct({ k: 'reload' }); return; }
    if (!c || !c.alive || c.vehicle) return;
    if (c.activeSlot >= 2) return;
    const slot = c.slots[c.activeSlot];
    if (!slot) return;
    const w = WEAPONS[slot.id];
    if (slot.ammoInMag >= w.magSize) return;
    if ((c.ammo[w.ammoType] || 0) <= 0) return;
    if (c.action && c.action.type === 'reload') return;
    c.action = { type: 'reload', timer: w.reloadTime, duration: w.reloadTime };
  }

  _startConsume(c, itemId) {
    if (this.net.role === 'guest' && c?.isPlayer) { this._queueGuestAct({ k: 'consume', v: itemId }); return; }
    if (!c || !c.alive || c.vehicle) return;
    if ((c.items[itemId] || 0) <= 0) return;
    const def = CONSUMABLES[itemId];
    if (itemId === 'biscuit' && c.hp >= c.maxHp) return;
    if (itemId === 'chai' && c.hp >= c.maxHp && c.boost >= 100) return;
    if (itemId === 'biryani' && c.hp >= c.maxHp && c.boost >= 100) return;
    c.action = { type: 'consume', itemId, timer: def.time, duration: def.time };
  }

  _interact(c) {
    if (this.net.role === 'guest' && c?.isPlayer) { this._queueGuestAct({ k: 'interact' }); return; }
    if (!c || !c.alive) return;

    // 1. Exit Auto-Rickshaw
    if (c.vehicle) {
      const v = c.vehicle;
      v.driver = null;
      c.vehicle = null;
      c.x = clamp(v.x + Math.cos(v.angle + Math.PI / 2) * 42, 80, WORLD_SIZE - 80);
      c.y = clamp(v.y + Math.sin(v.angle + Math.PI / 2) * 42, 80, WORLD_SIZE - 80);
      this._syncHUD();
      return;
    }

    // 2. Drive nearby Auto-Rickshaw
    for (const v of this.world.vehicles) {
      if (!v.dead && !v.driver && dist(c.x, c.y, v.x, v.y) < 76) {
        this._cancelAction(c);
        v.driver = c;
        c.vehicle = v;
        if (c.isPlayer) {
          sound.playAutoHorn();
          triggerHaptic('medium');
          this._syncHUD();
        }
        return;
      }
    }

    // 3. Manual loot swap (guns/gear)
    let bestIdx = -1, bestD = 72;
    for (let i = 0; i < this.world.loots.length; i++) {
      const d = dist(c.x, c.y, this.world.loots[i].x, this.world.loots[i].y);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx !== -1) this._pickupLoot(c, bestIdx, true);
  }

  _pickupLoot(c, idx, manual = false) {
    const l = this.world.loots[idx];
    if (!l) return false;

    if (l.kind === 'ammo') {
      const cur = c.ammo[l.ammoType] || 0;
      const max = this._maxAmmo(c, l.ammoType);
      if (cur >= max) return false;
      c.ammo[l.ammoType] = Math.min(max, cur + l.amount);
      this.world.loots.splice(idx, 1);
      if (c.isPlayer) { sound.playPickup(); this._syncHUD(); }
      return true;
    }

    if (l.kind === 'frag') {
      const cur = c.slots[3].count || 0;
      const max = this._maxItem(c, 'frag');
      if (cur >= max) return false;
      c.slots[3].count = Math.min(max, cur + (l.amount || 1));
      this.world.loots.splice(idx, 1);
      if (c.isPlayer) {
        sound.playPickup();
        this._addFloatText(c.x, c.y - 26, `+${l.amount || 1} Mirchi Frag`, '#f87171');
        this._syncHUD();
      }
      return true;
    }

    if (l.kind === 'vest' || l.kind === 'helmet' || l.kind === 'backpack') {
      if (l.level <= c[l.kind]) return false;
      const oldLvl = c[l.kind];
      c[l.kind] = l.level;
      this.world.loots.splice(idx, 1);
      if (oldLvl > 0) this.world.spawnLoot(c.x, c.y, { kind: l.kind, level: oldLvl });
      if (c.isPlayer) {
        sound.playPickup();
        const label = l.kind === 'vest' ? 'Vest' : l.kind === 'helmet' ? 'Helmet' : 'Backpack';
        this._addFloatText(c.x, c.y - 26, `Lvl ${l.level} ${label}!`, '#38bdf8');
        this._syncHUD();
      }
      return true;
    }

    if (l.kind === 'consumable') {
      const cur = c.items[l.itemId] || 0;
      const max = this._maxItem(c, l.itemId);
      if (cur >= max) return false;
      c.items[l.itemId] = Math.min(max, cur + (l.amount || 1));
      this.world.loots.splice(idx, 1);
      if (c.isPlayer) {
        sound.playPickup();
        this._addFloatText(c.x, c.y - 26, `+${CONSUMABLES[l.itemId].name}`, '#fde047');
        this._syncHUD();
      }
      return true;
    }

    if (l.kind === 'scope') {
      if (c.scopesUnlocked.has(l.scope)) return false;
      c.scopesUnlocked.add(l.scope);
      if (l.scope > c.activeScope) c.activeScope = l.scope;
      this.world.loots.splice(idx, 1);
      if (c.isPlayer) {
        sound.playPickup();
        this._addFloatText(c.x, c.y - 26, `${l.scope}x Scope!`, '#38bdf8');
        this._syncHUD();
      }
      return true;
    }

    if (l.kind === 'weapon') {
      const w = WEAPONS[l.weaponId];
      let targetSlot = -1;
      if (!c.slots[0]) targetSlot = 0;
      else if (!c.slots[1] && c.slots[0].id !== l.weaponId) targetSlot = 1;
      else if (manual) targetSlot = c.activeSlot < 2 ? c.activeSlot : 0;
      else if (!c.isPlayer) {
        const curW = WEAPONS[c.slots[0].id];
        if (w.tier > curW.tier) targetSlot = 0;
      }
      if (targetSlot === -1) return false;

      const old = c.slots[targetSlot];
      if (old && old.id !== 'fists') {
        this.world.spawnLoot(c.x, c.y, { kind: 'weapon', weaponId: old.id });
      }
      // Freshly picked-up gun comes loaded with 1 mag (just like Surviv.io!)
      c.slots[targetSlot] = { id: l.weaponId, ammoInMag: w.magSize };
      if (c.activeSlot >= 2 || manual) c.activeSlot = targetSlot;
      this.world.loots.splice(idx, 1);
      if (c.isPlayer) {
        sound.playPickup();
        this._addFloatText(c.x, c.y - 26, w.name, '#4ade80');
        this._syncHUD();
      }
      return true;
    }
    return false;
  }

  _tryFire(c, isClick = false) {
    if (this.net.role === 'guest' && c?.isPlayer) {
      if (isClick) this._queueGuestAct({ k: 'fireClick' });
      return;
    }
    if (!c || !c.alive || c.vehicle || c.fireCooldown > 0) return;
    if (c.action && c.action.type === 'reload') return;

    const slot = c.slots[c.activeSlot];
    const w = this._activeWeapon(c);
    if (!w.melee && !w.throwable && !w.auto && !isClick && c.isPlayer && !IS_TOUCH_DEVICE) return;
    if (c.action && c.action.type === 'consume') this._cancelAction(c);

    // Slot 4: Throw Mirchi Frag Grenade!
    if (w.throwable) {
      if ((slot.count || 0) <= 0) return;
      slot.count--;
      c.fireCooldown = w.fireRate;
      const speed = 520;
      this.grenades.push({
        x: c.x + Math.cos(c.angle) * 24,
        y: c.y + Math.sin(c.angle) * 24,
        vx: Math.cos(c.angle) * speed,
        vy: Math.sin(c.angle) * speed,
        fuse: w.fuse,
        maxFuse: w.fuse,
        owner: c
      });
      if (c.isPlayer) {
        sound.playThrow();
        if (slot.count <= 0) this._switchWeapon(c, c.slots[0] ? 0 : 2);
        this._syncHUD();
      }
      return;
    }

    // Slot 3: Fists Melee (alternating left/right punches like Surviv.io!)
    if (w.melee) {
      c.fireCooldown = w.fireRate;
      c.punchAnim = 0.14;
      c.punchHand *= -1;
      const distP = this.player ? dist(c.x, c.y, this.player.x, this.player.y) : 9999;
      sound.playShot('fists', Math.max(0, 1 - distP / 650));

      const hx = c.x + Math.cos(c.angle) * 34;
      const hy = c.y + Math.sin(c.angle) * 34;

      const nearObs = this.world.queryObstacles(hx, hy, 75);
      for (const o of nearObs) {
        if (dist(hx, hy, o.x, o.y) < o.radius + 26) {
          this._damageObstacle(o, w.damage, c);
        }
      }
      for (const other of this.combatants) {
        if (other === c || !other.alive || other.vehicle || this._isFriendly(c, other)) continue;
        if (dist(hx, hy, other.x, other.y) < other.radius + 25) {
          this._damageCombatant(other, w.damage, c, 'Fists');
        }
      }
      return;
    }

    // Gun Fire
    if (slot.ammoInMag <= 0) {
      this._startReload(c);
      return;
    }

    slot.ammoInMag--;
    const isGroup = this.wasMultiplayerMatch;
    const botFireMul = this.gameMode === 'explore' ? 1.9 : (isGroup ? 1.52 : 1.35);
    c.fireCooldown = c.isHuman ? w.fireRate : w.fireRate * botFireMul;
    c.fireSlowTimer = 0.18;

    const muzzleX = c.x + Math.cos(c.angle) * (c.radius + w.barrelLen);
    const muzzleY = c.y + Math.sin(c.angle) * (c.radius + w.barrelLen);
    const spreadMul = c.isHuman ? 1.0 : this.gameMode === 'explore' ? 2.5 : (isGroup ? 2.05 : 1.75);

    for (let i = 0; i < (w.pellets || 1); i++) {
      const spread = (Math.random() - 0.5) * w.spread * spreadMul;
      const ang = c.angle + spread;
      this.bullets.push({
        x: muzzleX, y: muzzleY, prevX: muzzleX, prevY: muzzleY,
        vx: Math.cos(ang) * w.bulletSpeed, vy: Math.sin(ang) * w.bulletSpeed,
        damage: w.damage, traveled: 0, maxRange: w.range,
        owner: c, weaponName: w.name,
        color: w.id === 'sniper' ? '#67e8f9' : '#fef08a'
      });
    }

    this.particles.push({
      kind: 'muzzle',
      x: muzzleX, y: muzzleY, vx: 0, vy: 0, angle: c.angle,
      life: 0.075, maxLife: 0.075, size: w.id === 'shotgun' ? 18 : 13, color: '#fde047'
    });

    const distP = this.player ? dist(c.x, c.y, this.player.x, this.player.y) : 9999;
    sound.playShot(w.id, Math.max(0, 1 - distP / 1200));
    if (this.net.role === 'host') {
      this.net.broadcastEvent({ k: 'shot', wid: w.id, x: Math.round(c.x), y: Math.round(c.y) });
    }

    if (c.isPlayer) {
      if (this.screenShakeEnabled) this.shake = Math.min(8, this.shake + (w.id === 'shotgun' || w.id === 'sniper' ? 5 : 1.5));
      triggerHaptic('light');
      if (slot.ammoInMag === 0) this._startReload(c);
      this._syncHUD();
    } else if (slot.ammoInMag === 0) {
      this._startReload(c);
    }
  }

  _damageObstacle(o, dmg, attacker) {
    o.hitFlash = 0.11;
    if (!o.destructible) return;
    o.hp -= dmg;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 115;
      this.particles.push({
        x: o.x, y: o.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.34, maxLife: 0.34, size: 4.5,
        color: o.type === 'crate' ? (o.isGold ? '#facc15' : '#b45309') : o.type === 'tree' ? '#ea580c' : '#9ca3af'
      });
    }
    if (o.hp <= 0) {
      this.world.removeObstacle(o);
      const distP = this.player ? dist(o.x, o.y, this.player.x, this.player.y) : 9999;
      sound.playCrateBreak(Math.max(0, 1 - distP / 950));
      if (this.net.role === 'host') {
        this.net.broadcastEvent({ k: 'crate', x: Math.round(o.x), y: Math.round(o.y), gold: !!o.isGold });
      }
      if (attacker?.isPlayer) triggerHaptic('medium');
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 170;
        this.particles.push({
          x: o.x, y: o.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          life: 0.45, maxLife: 0.45, size: 6,
          color: o.type === 'crate' ? (o.isGold ? '#fde047' : '#92400e') : '#64748b'
        });
      }
      if (o.type === 'crate') this.world.spawnCrateDrops(o.x, o.y, o.isGold);
    }
  }

  _explode(x, y, radius, maxDmg, attacker, weaponName) {
    const distP = this.player ? dist(x, y, this.player.x, this.player.y) : 9999;
    sound.playExplosion(Math.max(0, 1 - distP / 1500));
    if (this.net.role === 'host') {
      this.net.broadcastEvent({ k: 'exp', x: Math.round(x), y: Math.round(y) });
    }
    if (distP < 650 && this.screenShakeEnabled) this.shake = Math.min(18, this.shake + 13);
    if (distP < 500) triggerHaptic('heavy');

    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 250;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.5 + Math.random() * 0.25, maxLife: 0.75, size: 7 + Math.random() * 10,
        color: i % 2 === 0 ? '#f97316' : '#fef08a'
      });
    }

    // Damage nearby destructible obstacles
    const obs = this.world.queryObstacles(x, y, radius + 40);
    for (const o of obs) {
      const d = dist(x, y, o.x, o.y);
      if (d < radius && o.destructible) {
        this._damageObstacle(o, Math.round((1 - d / radius) * maxDmg * 1.4), attacker);
      }
    }

    // Chain-detonate nearby Auto-Rickshaws
    for (const v of this.world.vehicles) {
      if (!v.dead && dist(x, y, v.x, v.y) < radius) {
        this._damageVehicle(v, maxDmg * 0.9, attacker);
      }
    }

    // Damage combatants
    for (const c of this.combatants) {
      if (!c.alive) continue;
      const d = dist(x, y, c.x, c.y);
      if (d < radius) {
        this._damageCombatant(c, Math.round((1 - d / radius) * maxDmg), attacker, weaponName);
      }
    }
  }

  _damageVehicle(v, dmg, attacker) {
    if (v.dead) return;
    v.hitFlash = 0.12;
    v.hp -= dmg;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: v.x, y: v.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90,
        life: 0.25, maxLife: 0.25, size: 4, color: '#fde047'
      });
    }
    if (v.hp <= 0) {
      v.dead = true;
      if (v.driver) {
        const drv = v.driver;
        v.driver = null;
        drv.vehicle = null;
        this._damageCombatant(drv, 50, attacker, 'Auto Explosion');
      }
      this._explode(v.x, v.y, 175, 88, attacker, 'Auto Explosion');
    }
  }

  _damageCombatant(victim, rawDmg, attacker, weaponName) {
    if (!victim.alive) return;
    if (this._isFriendly(attacker, victim)) return;

    // Authentic Surviv.io Vest + Helmet Damage Reduction! (Storm ignores armor)
    let dmg = rawDmg;
    if (attacker) {
      const vestDR = VEST_TIERS[victim.vest]?.dr || 0;
      const helmDR = HELMET_TIERS[victim.helmet]?.dr || 0;
      const totalDR = 1 - (1 - vestDR) * (1 - helmDR);
      dmg = rawDmg * (1 - totalDR);
    }

    victim.hp -= dmg;
    victim.hitFlash = 0.14;
    if (attacker && attacker !== victim) attacker.damageDealt += dmg;

    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: victim.x, y: victim.y, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85,
        life: 0.28, maxLife: 0.28, size: 4, color: '#ef4444'
      });
    }

    if (attacker?.isPlayer) {
      sound.playHit(victim.hp <= 0);
      this._addFloatText(victim.x, victim.y - 22, `-${Math.round(dmg)}`, '#fca5a5');
    }

    if (victim.hp <= 0) {
      victim.hp = 0;
      victim.alive = false;
      if (victim.vehicle) { victim.vehicle.driver = null; victim.vehicle = null; }
      if (attacker && attacker !== victim) attacker.kills++;

      // Leave iconic Surviv.io Skull-and-Crossbones marker + spilled inventory!
      this.skulls.push({ x: victim.x, y: victim.y });
      if (victim.slots[0]) {
        const w = WEAPONS[victim.slots[0].id];
        this.world.spawnLoot(victim.x, victim.y, { kind: 'weapon', weaponId: w.id });
        this.world.spawnLoot(victim.x, victim.y, { kind: 'ammo', ammoType: w.ammoType, amount: Math.max(w.magSize, victim.ammo[w.ammoType] || w.magSize) });
      }
      if (victim.vest > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'vest', level: victim.vest });
      if (victim.helmet > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'helmet', level: victim.helmet });
      if (victim.backpack > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'backpack', level: victim.backpack });
      // Only spill meds the eliminated player actually carried (no free Biryani out of thin air!)
      if (victim.items.biryani > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'consumable', itemId: 'biryani', amount: Math.min(2, victim.items.biryani) });
      if (victim.items.chai > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'consumable', itemId: 'chai', amount: Math.min(2, victim.items.chai) });
      if (victim.items.biscuit > 0) this.world.spawnLoot(victim.x, victim.y, { kind: 'consumable', itemId: 'biscuit', amount: Math.min(3, victim.items.biscuit) });

      const killerName = attacker ? attacker.name : this.world.city.stormName;
      const isNarrow = window.innerWidth <= 780;
      const kfMsg = isNarrow
        ? `${killerName} ▸ ${victim.name}`
        : `${killerName} killed ${victim.name} with ${weaponName}`;
      this._pushKillfeed(kfMsg, attacker?.isPlayer || victim.isPlayer);

      const aliveList = this.combatants.filter(c => c.alive);
      const aliveHumans = aliveList.filter(c => c.isHuman);
      victim.finalRank = aliveList.length + 1;

      if (this.net.role === 'host') {
        const isSquad = this._isSquadMode();
        const aliveBots = aliveList.filter(c => !c.isHuman);
        const squadWon = isSquad && aliveBots.length === 0 && aliveHumans.length > 0;
        const matchOver = isSquad
          ? (squadWon || aliveHumans.length === 0)
          : (aliveList.length <= 1 || aliveHumans.length === 0);

        if (matchOver) {
          const champ = squadWon ? null : (aliveList.length === 1 ? aliveList[0] : null);
          const winnerLabel = squadWon
            ? 'YOUR FRIEND SQUAD'
            : (champ ? (champ.isHuman ? `[${champ.tag}] ${champ.name}` : champ.name) : '');
          for (const [peerId] of this.net.connections.entries()) {
            const gc = this.combatants.find(c => c.peerId === peerId);
            const gRank = squadWon ? 1 : (gc ? (gc.alive ? 1 : (gc.finalRank || aliveList.length + 1)) : aliveList.length + 1);
            this.net.sendToGuest(peerId, {
              t: 'over',
              victory: squadWon || !!(champ && champ.peerId === peerId),
              squadVictory: squadWon,
              winnerId: champ?.peerId || null,
              winnerName: winnerLabel,
              rank: gRank,
              kills: gc?.kills || 0,
              damage: Math.round(gc?.damageDealt || 0),
              time: this.matchTime
            });
          }
          this.net.matchStarted = false;
          this._endMatch(squadWon || champ === this.player, squadWon);
        } else {
          // Automatically turn ANY killed friend (Host OR Guest) into a Spectator!
          if (victim.isPlayer) {
            this.spectating = true;
            const preferred = (attacker && attacker.isHuman && attacker.alive) ? attacker : aliveHumans[0];
            this.spectateTargetId = preferred ? preferred.id : null;
            this.els.hud?.classList.add('hud-spectating');
            if (IS_TOUCH_DEVICE) this.els.touchLayer?.classList.add('hidden');
            this._updateSpectateBanner();
          } else if (victim.isHuman && victim.peerId) {
            const preferred = (attacker && attacker.isHuman && attacker.alive) ? attacker : aliveHumans[0];
            if (preferred) this.guestSpectateMap.set(victim.peerId, preferred.id);
          }
          // If Host or any Guest was spectating this victim, switch them cleanly to an alive friend
          if (this.spectating && this.spectateTargetId === victim.id) {
            this.spectateTargetId = aliveHumans[0]?.id ?? null;
            this._updateSpectateBanner();
          }
          for (const [pid, tid] of this.guestSpectateMap.entries()) {
            if (tid === victim.id && aliveHumans[0]) {
              this.guestSpectateMap.set(pid, aliveHumans[0].id);
            }
          }
        }
      } else {
        if (victim.isPlayer) {
          this._endMatch(false);
        } else if (aliveList.length <= 1) {
          this._endMatch(aliveList[0] === this.player);
        }
      }
      this._syncHUD();
    } else if (victim.isPlayer) {
      this._syncHUD();
    }
  }

  _pushKillfeed(text, highlight = false) {
    this.killfeed.unshift({ text, highlight, timer: 5.5 });
    if (this.killfeed.length > 5) this.killfeed.pop();
    this._renderKillfeed();
  }

  _renderKillfeed() {
    this.els.killfeed.innerHTML = this.killfeed
      .map(k => `<div class="kf-item ${k.highlight ? 'kf-hi' : ''}">${k.text}</div>`)
      .join('');
  }

  _addFloatText(x, y, text, color) {
    this.floatTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  _endMatch(victory, squadVictory = false) {
    const isMultiplayer = this.wasMultiplayerMatch || this.net.role !== 'solo';
    this.state = 'gameover';
    this.spectating = false;
    this.spectateTargetId = null;
    this.friendPingTimer = 0;
    this.els.hud?.classList.remove('hud-spectating');
    this.els.pingBtn?.classList.add('hidden');
    this.els.spectateBanner?.classList.add('hidden');
    this.fullMapOpen = false;
    this.els.fullmap.classList.add('hidden');
    this.els.gameover.classList.remove('hidden');
    // Never show "Play Again" in multiplayer!
    this.els.playAgainBtn?.classList.toggle('hidden', isMultiplayer);

    const aliveRemaining = this.combatants.filter(c => c.alive).length;
    const rank = victory ? 1 : (this.player.finalRank || aliveRemaining + 1);
    const cityName = this.world.city.name;
    this.els.goTitle.textContent = squadVictory
      ? `SQUAD VICTORY IN ${cityName.toUpperCase()}!`
      : victory
        ? `WINNER WINNER IN ${cityName.toUpperCase()}!`
        : `ELIMINATED IN ${cityName.toUpperCase()}`;
    this.els.goTitle.className = victory ? 'go-title victory' : 'go-title defeat';
    this.els.goSub.textContent = squadVictory
      ? `Your friend squad eliminated all enemies in ${cityName}!`
      : victory
        ? `You conquered ${cityName}!`
        : `Rank #${rank} of ${TOTAL_COMBATANTS}`;
    this.els.goRank.textContent = `#${rank}`;
    this.els.goKills.textContent = String(this.player.kills);
    this.els.goDamage.textContent = String(Math.round(this.player.damageDealt));
    this.els.goPois.textContent = `${this.discoveredPois.size} / ${this.world.pois.length}`;
    const mins = Math.floor(this.matchTime / 60);
    const secs = Math.floor(this.matchTime % 60).toString().padStart(2, '0');
    this.els.goTime.textContent = `${mins}m ${secs}s`;
  }

  _updateZone(dt) {
    const z = this.zone;
    z.timer -= dt;
    if (z.state === 'wait' && z.timer <= 0) {
      const cfg = ZONE_PHASES[z.phase];
      z.state = 'shrink';
      z.timer = cfg.shrink;
      z.startX = z.x; z.startY = z.y; z.startRadius = z.radius;
    } else if (z.state === 'shrink') {
      const cfg = ZONE_PHASES[z.phase];
      const t = clamp(1 - z.timer / cfg.shrink, 0, 1);
      z.x = lerp(z.startX, z.nextX, t);
      z.y = lerp(z.startY, z.nextY, t);
      z.radius = lerp(z.startRadius, z.nextRadius, t);
      if (z.timer <= 0) {
        z.phase = Math.min(ZONE_PHASES.length - 1, z.phase + 1);
        const nextCfg = ZONE_PHASES[z.phase];
        z.state = 'wait';
        z.timer = nextCfg.wait;
        z.dps = nextCfg.dps;
        z.nextX = lerp(z.x, z.finalX, 0.55);
        z.nextY = lerp(z.y, z.finalY, 0.55);
        z.nextRadius = nextCfg.targetRadius;
      }
    }

    for (const c of this.combatants) {
      if (!c.alive) continue;
      if (dist(c.x, c.y, z.x, z.y) > z.radius) {
        c.hp -= z.dps * dt;
        if (c.hp <= 0) this._damageCombatant(c, 999, null, this.world.city.stormName);
      }
    }
  }

  _moveEntityWithCollisions(entity, dx, dy) {
    entity.x = clamp(entity.x + dx, 70, WORLD_SIZE - 70);
    entity.y = clamp(entity.y + dy, 70, WORLD_SIZE - 70);

    const obs = this.world.queryObstacles(entity.x, entity.y, entity.radius + 130);
    for (const o of obs) {
      const d = dist(entity.x, entity.y, o.x, o.y);
      const minD = entity.radius + o.radius;
      if (d < minD && d > 0.001) {
        const push = minD - d;
        entity.x += ((entity.x - o.x) / d) * push;
        entity.y += ((entity.y - o.y) / d) * push;
      }
    }

    // Smooth circle-vs-AABB sliding along Option C stylized building walls!
    const walls = this.world.queryWalls(entity.x, entity.y, entity.radius + 40);
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const cx = clamp(entity.x, w.x, w.x + w.w);
      const cy = clamp(entity.y, w.y, w.y + w.h);
      const dxW = entity.x - cx;
      const dyW = entity.y - cy;
      const d2 = dxW * dxW + dyW * dyW;
      if (d2 < entity.radius * entity.radius) {
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = entity.radius - d;
          entity.x += (dxW / d) * push;
          entity.y += (dyW / d) * push;
        } else {
          // Center inside wall: push out nearest edge
          const leftPen = entity.x - w.x;
          const rightPen = w.x + w.w - entity.x;
          const topPen = entity.y - w.y;
          const botPen = w.y + w.h - entity.y;
          const m = Math.min(leftPen, rightPen, topPen, botPen);
          if (m === leftPen) entity.x = w.x - entity.radius;
          else if (m === rightPen) entity.x = w.x + w.w + entity.radius;
          else if (m === topPen) entity.y = w.y - entity.radius;
          else entity.y = w.y + w.h + entity.radius;
        }
      }
    }
  }

  _updateCombatantActions(c, dt) {
    if (c.fireCooldown > 0) c.fireCooldown = Math.max(0, c.fireCooldown - dt);
    if (c.punchAnim > 0) c.punchAnim = Math.max(0, c.punchAnim - dt);
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
    if (c.fireSlowTimer > 0) c.fireSlowTimer = Math.max(0, c.fireSlowTimer - dt);

    // 4-Segment Chai Adrenaline passive regen & decay (subtle, tactical — can't out-heal gunfire!)
    if (c.boost > 0) {
      c.boost = Math.max(0, c.boost - 1.8 * dt);
      const regen = c.boost >= 75 ? 4.0 : c.boost >= 50 ? 3.0 : c.boost >= 25 ? 2.0 : 1.1;
      if (c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + regen * dt);
    }

    if (c.action) {
      c.action.timer -= dt;
      if (c.action.type === 'consume' && Math.random() < 0.22) {
        this.particles.push({
          x: c.x + (Math.random() - 0.5) * 26,
          y: c.y + (Math.random() - 0.5) * 26,
          vx: 0, vy: -28, life: 0.45, maxLife: 0.45, size: 4,
          color: c.action.itemId === 'chai' ? '#fb923c' : '#4ade80'
        });
      }
      if (c.action.timer <= 0) {
        const act = c.action;
        c.action = null;
        if (act.type === 'reload') {
          const slot = c.slots[c.activeSlot];
          if (slot && c.activeSlot < 2) {
            const w = WEAPONS[slot.id];
            const take = Math.min(w.magSize - slot.ammoInMag, c.ammo[w.ammoType] || 0);
            slot.ammoInMag += take;
            c.ammo[w.ammoType] -= take;
          }
        } else if (act.type === 'consume') {
          const def = CONSUMABLES[act.itemId];
          if (c.items[act.itemId] > 0) {
            c.items[act.itemId]--;
            c.hp = Math.min(c.maxHp, c.hp + def.heal);
            c.boost = Math.min(100, c.boost + def.boost);
            if (c.isPlayer) {
              sound.playHeal();
              this._addFloatText(c.x, c.y - 26, `+${def.name}!`, '#4ade80');
            }
          }
        }
        if (c.isPlayer) this._syncHUD();
      }
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (!p || !p.alive) return;
    this._updateCombatantActions(p, dt);

    let mx = 0, my = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
    if (this.touch.moveId !== null) { mx = this.touch.moveDx; my = this.touch.moveDy; }
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }

    if (p.vehicle) {
      const v = p.vehicle;
      if (mLen > 0.12) {
        const desiredAng = Math.atan2(my, mx);
        let diff = desiredAng - v.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.angle += clamp(diff, -5.5 * dt, 5.5 * dt);
        const onRoad = this.world.isOnRoad(v.x, v.y);
        const inWater = this.world.isWater(v.x, v.y);
        const topSpd = inWater ? 140 : onRoad ? 430 : 300;
        v.speed = lerp(v.speed, topSpd * Math.min(1, mLen), 4.5 * dt);
      } else {
        v.speed = lerp(v.speed, 0, 5.0 * dt);
      }
      this._moveEntityWithCollisions(v, Math.cos(v.angle) * v.speed * dt, Math.sin(v.angle) * v.speed * dt);
      p.x = v.x; p.y = v.y; p.angle = v.angle;

      if (v.speed > 170) {
        for (const other of this.combatants) {
          if (other === p || !other.alive || other.vehicle || this._isFriendly(p, other)) continue;
          if (dist(v.x, v.y, other.x, other.y) < v.radius + other.radius + 4) {
            this._damageCombatant(other, 42, p, 'Auto-Rickshaw');
            other.x += Math.cos(v.angle) * 32;
            other.y += Math.sin(v.angle) * 32;
            v.speed *= 0.6;
          }
        }
      }
    } else {
      // Authentic Surviv.io movement speed modifiers:
      // Fists fastest (1.06x), Adrenaline >= 50% grants speed boost (+16% to +22%), firing/healing slows down!
      const w = this._activeWeapon(p);
      const boostMul = p.boost >= 75 ? 1.20 : p.boost >= 50 ? 1.14 : 1.0;
      const consumeMul = p.action?.type === 'consume' ? (CONSUMABLES[p.action.itemId]?.moveMul || 0.38) : 1.0;
      const actionMul = p.action?.type === 'consume' ? consumeMul : p.fireSlowTimer > 0 ? 0.86 : 1.0;
      const terrainMul = this.world.isWater(p.x, p.y) ? 0.62 : 1.0;
      const spd = 232 * (w.moveMul || 1) * boostMul * actionMul * terrainMul;
      this._moveEntityWithCollisions(p, mx * spd * dt, my * spd * dt);

      const aimMag = Math.hypot(this.touch.aimDx, this.touch.aimDy);
      if (this.touch.aimActive && aimMag > 0.12) {
        p.angle = Math.atan2(this.touch.aimDy, this.touch.aimDx);
        if (aimMag > 0.55) this._tryFire(p, true);
      } else if (IS_TOUCH_DEVICE && this.touch.moveId !== null && mLen > 0.18 && !this.touch.aimActive && !this.touch.fireBtnDown) {
        // Face movement direction when walking with left stick so tapping FIRE hits what's in front!
        p.angle = Math.atan2(my, mx);
      } else if (!IS_TOUCH_DEVICE) {
        p.angle = Math.atan2(this.mouse.worldY - p.y, this.mouse.worldX - p.x);
      }
      if (this.mouse.down || this.touch.fireBtnDown) this._tryFire(p, this.touch.fireBtnDown);

      // Auto-pickup ammo, scopes, armor/backpack upgrades, consumables, frags, and empty gun slots
      for (let i = this.world.loots.length - 1; i >= 0; i--) {
        if (dist(p.x, p.y, this.world.loots[i].x, this.world.loots[i].y) < 38) {
          this._pickupLoot(p, i, false);
        }
      }
    }

    // POI Discovery
    let insidePoi = null;
    for (const poi of this.world.pois) {
      if (dist(p.x, p.y, poi.x, poi.y) < poi.radius) { insidePoi = poi; break; }
    }
    if (insidePoi && insidePoi.id !== this.currentPoi) {
      this.currentPoi = insidePoi.id;
      const isNew = !this.discoveredPois.has(insidePoi.id);
      this.discoveredPois.add(insidePoi.id);
      this.poiBannerTitle = (isNew ? 'DISCOVERED: ' : '') + insidePoi.name.toUpperCase();
      this.poiBannerSub = insidePoi.sub;
      this.poiBannerTimer = 3.2;
      this.els.poiName.textContent = insidePoi.name;
    } else if (!insidePoi && this.currentPoi) {
      this.currentPoi = null;
      this.els.poiName.textContent = this.world.city.name;
    }
  }

  _updateBots(dt) {
    const isExplore = this.gameMode === 'explore';
    const isGroup = this.wasMultiplayerMatch;
    const sightRange = isExplore ? 340 : (isGroup ? 430 : 500);
    const earlySettleWindow = this.matchTime < 12;
    const aliveHumans = this.combatants.filter(c => c.isHuman && c.alive);

    for (const bot of this.combatants) {
      if (bot.isHuman || !bot.alive) continue;
      this._updateCombatantActions(bot, dt);
      if (bot.aiLootDelay > 0) bot.aiLootDelay = Math.max(0, bot.aiLootDelay - dt);
      if (bot.aiBurstPause > 0) bot.aiBurstPause = Math.max(0, bot.aiBurstPause - dt);
      if (bot.aiAcquireTimer > 0) bot.aiAcquireTimer = Math.max(0, bot.aiAcquireTimer - dt);
      if (bot.aiFragCooldown > 0) bot.aiFragCooldown = Math.max(0, bot.aiFragCooldown - dt);

      // Measure distance to NEAREST alive human (Host OR any Guest!) so cover LOS protects everyone!
      let dHuman = 9999;
      for (const h of aliveHumans) {
        const dh = dist(bot.x, bot.y, h.x, h.y);
        if (dh < dHuman) dHuman = dh;
      }
      const isNear = dHuman < 1400;
      const armed = this._hasGun(bot);

      bot.aiTimer -= dt;
      if (bot.aiTimer <= 0) {
        bot.aiTimer = isNear ? 0.25 + Math.random() * 0.16 : 0.4 + Math.random() * 0.28;

        // Heal when wounded
        if (bot.hp < 58 && !bot.action) {
          if (bot.items.biryani > 0) this._startConsume(bot, 'biryani');
          else if (bot.items.chai > 0) this._startConsume(bot, 'chai');
          else if (bot.items.biscuit > 0) this._startConsume(bot, 'biscuit');
        } else if (bot.boost < 50 && bot.items.chai > 0 && !bot.action) {
          this._startConsume(bot, 'chai');
        }

        // Priority 1 (Unarmed): Realistic human-like loot scan (no Frame-1 540px X-ray!)
        bot.aiTargetLoot = null;
        bot.aiTargetCrate = null;
        if (!armed && bot.aiLootDelay <= 0) {
          let bestLoot = null, bestLD = 240;
          for (let i = 0; i < this.world.loots.length; i++) {
            const l = this.world.loots[i];
            if (l.kind !== 'weapon') continue;
            const d = dist(bot.x, bot.y, l.x, l.y);
            if (d < bestLD) { bestLD = d; bestLoot = l; }
          }
          if (bestLoot) {
            bot.aiTargetLoot = bestLoot;
          } else {
            const nearObs = this.world.queryObstacles(bot.x, bot.y, 340);
            let bestCrate = null, bestCD = 340;
            for (const o of nearObs) {
              if (o.type !== 'crate' || o.dead) continue;
              const d = dist(bot.x, bot.y, o.x, o.y);
              if (d < bestCD) { bestCD = d; bestCrate = o; }
            }
            bot.aiTargetCrate = bestCrate;
          }
        }

        // Priority 2: Find visible enemy with REAL Line-of-Sight check!
        let bestTarget = null;
        let bestTD = armed ? (isNear ? sightRange : 340) : 90; // Unarmed bots only fistfight if cornered
        for (const other of this.combatants) {
          if (other === bot || !other.alive) continue;
          const d = dist(bot.x, bot.y, other.x, other.y);
          // Give human players a fair 12s early settle-in window to loot crates before bots hunt them!
          if (earlySettleWindow && other.isHuman && d > 210) continue;
          if (d >= bestTD) continue;
          // Respect Charminar, TSRTC buses, stalls & boulders as real cover!
          if (isNear && !this.world.hasLineOfSight(bot.x, bot.y, other.x, other.y)) continue;
          bestTD = d;
          bestTarget = other;
        }

        if (bestTarget && bestTarget.id !== bot.aiLastTargetId) {
          bot.aiLastTargetId = bestTarget.id;
          bot.aiAcquireTimer = isExplore ? 0.75 : (isGroup ? 0.58 : 0.42); // Realistic reaction time
        } else if (!bestTarget) {
          bot.aiLastTargetId = null;
        }
        bot.aiTarget = bestTarget;

        // Zone safety & exploration roaming
        const dZone = dist(bot.x, bot.y, this.zone.nextX, this.zone.nextY);
        if (dZone > this.zone.nextRadius * 0.88) {
          const ang = Math.atan2(this.zone.nextY - bot.y, this.zone.nextX - bot.x);
          bot.aiGoalX = bot.x + Math.cos(ang) * 440;
          bot.aiGoalY = bot.y + Math.sin(ang) * 440;
        } else if (Math.random() < 0.28) {
          bot.aiStrafeDir *= -1;
          bot.aiGoalX = clamp(bot.x + (Math.random() - 0.5) * 580, 220, WORLD_SIZE - 220);
          bot.aiGoalY = clamp(bot.y + (Math.random() - 0.5) * 580, 220, WORLD_SIZE - 220);
        }
      }

      // Execute Movement & Actions
      let vx = 0, vy = 0;
      const boostMul = bot.boost >= 50 ? 1.12 : 1.0;
      const baseBotSpd = isGroup ? 182 : 198;
      const spd = baseBotSpd * boostMul * (this.world.isWater(bot.x, bot.y) ? 0.65 : 1);

      if (bot.aiTarget && bot.aiTarget.alive) {
        const t = bot.aiTarget;
        const d = dist(bot.x, bot.y, t.x, t.y);
        const ang = Math.atan2(t.y - bot.y, t.x - bot.x);
        bot.angle = ang;

        if (armed) {
          // Ensure best gun is equipped
          if (bot.activeSlot >= 2 && bot.slots[0]) bot.activeSlot = 0;
          const w = this._activeWeapon(bot);
          const idealD = w.id === 'shotgun' ? 160 : w.id === 'sniper' ? 410 : 275;
          const fwd = d > idealD + 45 ? 0.6 : d < idealD - 60 ? -0.55 : 0;
          const strafe = bot.aiStrafeDir * 0.68;
          vx = Math.cos(ang) * fwd - Math.sin(ang) * strafe;
          vy = Math.sin(ang) * fwd + Math.cos(ang) * strafe;

          // Occasionally lob a Mirchi Frag if armed with one!
          if (!isExplore && (bot.slots[3].count || 0) > 0 && d > 190 && d < 400 && bot.aiFragCooldown <= 0) {
            const prevSlot = bot.activeSlot;
            bot.activeSlot = 3;
            this._tryFire(bot, true);
            bot.activeSlot = prevSlot;
            bot.aiFragCooldown = isGroup ? (14 + Math.random() * 8) : (9 + Math.random() * 6);
          } else if (d < Math.min(w.range * 0.88, sightRange) && bot.aiAcquireTimer <= 0 && bot.aiBurstPause <= 0 && bot.fireCooldown <= 0) {
            this._tryFire(bot, true);
            bot.aiBurstLeft--;
            if (bot.aiBurstLeft <= 0) {
              bot.aiBurstLeft = isExplore ? 2 : (isGroup ? 2 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 2));
              bot.aiBurstPause = isExplore
                ? 1.2 + Math.random() * 0.7
                : isGroup
                  ? 0.78 + Math.random() * 0.5
                  : 0.54 + Math.random() * 0.45;
            }
          }
        } else {
          // Close-range fistfight!
          bot.activeSlot = 2;
          vx = Math.cos(ang);
          vy = Math.sin(ang);
          if (d < 56) this._tryFire(bot, true);
        }
      } else if (!armed && bot.aiTargetLoot) {
        // Sprint to nearby visible ground gun
        const ang = Math.atan2(bot.aiTargetLoot.y - bot.y, bot.aiTargetLoot.x - bot.x);
        bot.angle = ang;
        vx = Math.cos(ang); vy = Math.sin(ang);
      } else if (!armed && bot.aiTargetCrate && !bot.aiTargetCrate.dead) {
        // Run to crate and punch it open at human-like cadence
        const cObj = bot.aiTargetCrate;
        const d = dist(bot.x, bot.y, cObj.x, cObj.y);
        const ang = Math.atan2(cObj.y - bot.y, cObj.x - bot.x);
        bot.angle = ang;
        bot.activeSlot = 2;
        if (d > cObj.radius + 32) {
          vx = Math.cos(ang); vy = Math.sin(ang);
        } else if (bot.fireCooldown <= 0) {
          this._tryFire(bot, true);
          bot.fireCooldown = Math.max(bot.fireCooldown, 0.46);
        }
      } else {
        const ang = Math.atan2(bot.aiGoalY - bot.y, bot.aiGoalX - bot.x);
        bot.angle = ang;
        vx = Math.cos(ang); vy = Math.sin(ang);
      }

      this._moveEntityWithCollisions(bot, vx * spd * dt, vy * spd * dt);

      // Bots auto-grab loot when walking over it (works across whole map so bots gear up naturally!)
      if (isNear || !armed) {
        for (let i = this.world.loots.length - 1; i >= 0; i--) {
          if (dist(bot.x, bot.y, this.world.loots[i].x, this.world.loots[i].y) < 38) {
            this._pickupLoot(bot, i, false);
          }
        }
      }
    }
  }

  _updateGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.x = clamp(g.x + g.vx * dt, 70, WORLD_SIZE - 70);
      g.y = clamp(g.y + g.vy * dt, 70, WORLD_SIZE - 70);
      g.vx *= Math.pow(0.14, dt);
      g.vy *= Math.pow(0.14, dt);

      // Bounce off solid cover!
      const obs = this.world.queryObstacles(g.x, g.y, 120);
      for (const o of obs) {
        if (o.type === 'tree') continue;
        const d = dist(g.x, g.y, o.x, o.y);
        if (d < o.radius + 8 && d > 0.001) {
          const nx = (g.x - o.x) / d;
          const ny = (g.y - o.y) / d;
          g.x = o.x + nx * (o.radius + 9);
          g.y = o.y + ny * (o.radius + 9);
          const dot = g.vx * nx + g.vy * ny;
          g.vx = (g.vx - 2 * dot * nx) * 0.55;
          g.vy = (g.vy - 2 * dot * ny) * 0.55;
        }
      }

      // Bounce off Option C building walls!
      const gWalls = this.world.queryWalls(g.x, g.y, 24);
      for (const w of gWalls) {
        const cx = clamp(g.x, w.x, w.x + w.w);
        const cy = clamp(g.y, w.y, w.y + w.h);
        const dxW = g.x - cx, dyW = g.y - cy;
        const d = Math.hypot(dxW, dyW);
        if (d < 8 && d > 0.001) {
          const nx = dxW / d, ny = dyW / d;
          g.x = cx + nx * 9; g.y = cy + ny * 9;
          const dot = g.vx * nx + g.vy * ny;
          g.vx = (g.vx - 2 * dot * nx) * 0.55;
          g.vy = (g.vy - 2 * dot * ny) * 0.55;
        }
      }

      g.fuse -= dt;
      if (g.fuse <= 0) {
        this._explode(g.x, g.y, WEAPONS.frag.radius, WEAPONS.frag.damage, g.owner, 'Mirchi Frag');
        this.grenades.splice(i, 1);
      }
    }
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x; b.prevY = b.y;
      const stepX = b.vx * dt, stepY = b.vy * dt;
      b.x += stepX; b.y += stepY;
      b.traveled += Math.hypot(stepX, stepY);

      if (b.traveled >= b.maxRange || b.x < 0 || b.x > WORLD_SIZE || b.y < 0 || b.y > WORLD_SIZE) {
        this.bullets.splice(i, 1);
        continue;
      }

      let hit = false;
      // Stop bullets on stylized building walls with crisp golden-white impact sparks!
      const bWalls = this.world.queryWalls(b.x, b.y, 24);
      for (let wi = 0; wi < bWalls.length; wi++) {
        const w = bWalls[wi];
        if (b.x >= w.x && b.x <= w.x + w.w && b.y >= w.y && b.y <= w.y + w.h) {
          for (let sp = 0; sp < 6; sp++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 75 + Math.random() * 120;
            this.particles.push({
              x: b.x, y: b.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              life: 0.24, maxLife: 0.24, size: sp < 3 ? 3.2 : 2.2,
              color: sp < 3 ? '#fde047' : '#e2e8f0'
            });
          }
          hit = true;
          break;
        }
      }
      if (hit) { this.bullets.splice(i, 1); continue; }

      const obs = this.world.queryObstacles(b.x, b.y, 130);
      for (const o of obs) {
        if (dist(b.x, b.y, o.x, o.y) < o.radius) {
          this._damageObstacle(o, b.damage, b.owner);
          hit = true;
          break;
        }
      }
      if (hit) { this.bullets.splice(i, 1); continue; }

      for (const v of this.world.vehicles) {
        if (v.dead || v.driver === b.owner) continue;
        if (v.driver && this._isFriendly(b.owner, v.driver)) continue;
        if (dist(b.x, b.y, v.x, v.y) < v.radius + 4) {
          this._damageVehicle(v, b.damage, b.owner);
          hit = true;
          break;
        }
      }
      if (hit) { this.bullets.splice(i, 1); continue; }

      for (const c of this.combatants) {
        if (!c.alive || c === b.owner || c.vehicle || this._isFriendly(b.owner, c)) continue;
        if (dist(b.x, b.y, c.x, c.y) < c.radius + 3) {
          this._damageCombatant(c, b.damage, b.owner, b.weaponName);
          hit = true;
          break;
        }
      }
      if (hit) this.bullets.splice(i, 1);
    }
  }

  _updateEffects(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.92; pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.y -= 32 * dt; f.life -= dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }
    if (this.killfeed.length) {
      let dirty = false;
      for (let i = this.killfeed.length - 1; i >= 0; i--) {
        this.killfeed[i].timer -= dt;
        if (this.killfeed[i].timer <= 0) { this.killfeed.splice(i, 1); dirty = true; }
      }
      if (dirty) this._renderKillfeed();
    }
    if (this.poiBannerTimer > 0) {
      this.poiBannerTimer -= dt;
      this.els.poiBanner.classList.toggle('show', this.poiBannerTimer > 0);
      this.els.poiBannerTitle.textContent = this.poiBannerTitle;
      this.els.poiBannerSub.textContent = this.poiBannerSub;
    } else {
      this.els.poiBanner.classList.remove('show');
    }
    for (const v of this.world.vehicles) {
      if (v.hitFlash > 0) v.hitFlash = Math.max(0, v.hitFlash - dt);
    }
    if (this.friendPingTimer > 0) {
      this.friendPingTimer = Math.max(0, this.friendPingTimer - dt);
      if (this.friendPingTimer <= 0) this.els.pingBtn?.classList.remove('active');
    }
    this.shake = Math.max(0, this.shake - 26 * dt);
  }

  _triggerFriendPing() {
    if (!this.wasMultiplayerMatch && this.net.role === 'solo') return;
    if (this.state !== 'playing') return;
    this.friendPingTimer = 5.0;
    this.els.pingBtn?.classList.add('active');
    sound.playPing();
    if (this.net.role === 'host') {
      this.net.broadcastEvent({ k: 'ping', from: this.player?.tag || '' });
    } else if (this.net.role === 'guest') {
      this._queueGuestAct({ k: 'ping' });
    }
  }

  _getAliveFriendsList() {
    if (!this.wasMultiplayerMatch && this.net.role === 'solo') return [];
    if (this.net.role === 'host') {
      return this.combatants
        .filter(c => c.alive && c.isHuman)
        .map(c => [c.id, c.x, c.y, c.tag || makePlayerTag(c.name), c.color, Math.round(c.hp)]);
    }
    return this.allFriends || [];
  }

  _syncHUD() {
    if (!this.player) return;
    const p = this.player;
    this.els.aliveCount.textContent = String(
      this.net.role === 'guest' ? this.guestAliveCount : this.combatants.filter(c => c.alive).length
    );
    this.els.killCount.textContent = String(p.kills);
    this.els.hpBar.style.width = `${clamp(p.hp, 0, 100)}%`;
    this.els.hpText.textContent = `${Math.ceil(p.hp)} / 100`;

    // 4-Segment Surviv.io Chai Adrenaline Bar
    for (let i = 0; i < 4; i++) {
      const segFill = clamp((p.boost - i * 25) / 25, 0, 1) * 100;
      if (this.els.boostSegs[i]) this.els.boostSegs[i].style.width = `${segFill}%`;
    }

    this.els.cntBiscuit.textContent = String(p.items.biscuit || 0);
    this.els.cntChai.textContent = String(p.items.chai || 0);
    this.els.cntBiryani.textContent = String(p.items.biryani || 0);

    // Gear badges (Helmet, Vest, Backpack)
    this.els.gearHelmet.textContent = `H ${HELMET_TIERS[p.helmet].label}`;
    this.els.gearHelmet.classList.toggle('equipped', p.helmet > 0);
    this.els.gearVest.textContent = `V ${VEST_TIERS[p.vest].label}`;
    this.els.gearVest.classList.toggle('equipped', p.vest > 0);
    this.els.gearPack.textContent = `BP ${BACKPACK_TIERS[p.backpack].label}`;
    this.els.gearPack.classList.toggle('equipped', p.backpack > 0);

    const activeSlot = p.slots[p.activeSlot];
    if (p.activeSlot < 2 && activeSlot) {
      const w = WEAPONS[activeSlot.id];
      this.els.ammoText.textContent = `${activeSlot.ammoInMag}  |  ${p.ammo[w.ammoType] || 0}`;
    } else if (p.activeSlot === 3) {
      this.els.ammoText.textContent = `FRAGS: ${activeSlot.count || 0}`;
    } else {
      this.els.ammoText.textContent = 'FISTS · PUNCH CRATES';
    }

    this.els.weaponSlots.forEach((el, idx) => {
      if (!el) return;
      const s = p.slots[idx];
      el.classList.toggle('active', p.activeSlot === idx);
      if (idx === 3) {
        el.querySelector('.slot-name').textContent = 'FRAG';
        el.querySelector('.slot-ammo').textContent = String(s?.count || 0);
      } else {
        el.querySelector('.slot-name').textContent = s ? WEAPONS[s.id].short : 'EMPTY';
        el.querySelector('.slot-ammo').textContent =
          s && idx < 2 ? `${s.ammoInMag}` : idx === 2 ? '∞' : '-';
      }
    });

    this.els.scopeBtns.forEach(btn => {
      const sc = Number(btn.dataset.scope);
      const unlocked = p.scopesUnlocked.has(sc);
      btn.classList.toggle('locked', !unlocked);
      btn.classList.toggle('active', p.activeScope === sc);
    });
  }

  _updateLiveHUDText() {
    if (!this.player) return;
    const p = this.player;
    const z = this.zone;
    const sec = Math.max(0, Math.ceil(z.timer));
    const mm = Math.floor(sec / 60);
    const ss = String(sec % 60).padStart(2, '0');
    const isNarrow = window.innerWidth <= 780;
    this.els.zoneTimer.textContent = z.state === 'wait'
      ? (isNarrow ? `Zone ${mm}:${ss}` : `${this.world.city.stormName} ${mm}:${ss}`)
      : (isNarrow ? `SHRINK ${mm}:${ss}` : `ADVANCING ${mm}:${ss}`);
    this.els.zoneTimer.classList.toggle('shrinking', z.state === 'shrink');

    // Only show mobile HORN button when actively driving a vehicle
    const hornBtn = document.getElementById('mob-horn');
    if (hornBtn) hornBtn.classList.toggle('hidden', !p.vehicle);

    this.els.hpBar.style.width = `${clamp(p.hp, 0, 100)}%`;
    this.els.hpText.textContent = `${Math.ceil(p.hp)} / 100`;
    for (let i = 0; i < 4; i++) {
      const segFill = clamp((p.boost - i * 25) / 25, 0, 1) * 100;
      if (this.els.boostSegs[i]) this.els.boostSegs[i].style.width = `${segFill}%`;
    }

    const vName = this.world.city.vehicleName || 'Auto-Rickshaw';
    let prompt = '';
    if (p.vehicle) {
      prompt = IS_TOUCH_DEVICE ? `Driving ${vName} · Tap AUTO to exit` : `[F] Exit ${vName} · [H] Honk Horn`;
    } else {
      const nearAuto = this.world.vehicles.find(v => !v.dead && !v.driver && dist(p.x, p.y, v.x, v.y) < 76);
      if (nearAuto) {
        prompt = IS_TOUCH_DEVICE ? `Tap AUTO to Drive ${vName}` : `[F] Drive ${vName}`;
      } else {
        const nearGun = this.world.loots.find(l => l.kind === 'weapon' && dist(p.x, p.y, l.x, l.y) < 62);
        if (nearGun && p.slots[0] && p.slots[1]) prompt = `[F] Swap for ${WEAPONS[nearGun.weaponId].name}`;
      }
    }
    this.els.interactPrompt.textContent = prompt;
    this.els.interactPrompt.classList.toggle('hidden', !prompt);
  }

  _renderWorld() {
    const ctx = this.ctx;
    const dpr = Math.min(this.lowRes ? 1.0 : IS_TOUCH_DEVICE ? 1.5 : 1.75, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cw = Math.floor(w * dpr);
    const ch = Math.floor(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw; this.canvas.height = ch;
    }

    const baseZoom = (SCOPES[this.player?.activeScope || 1] || 1) * (w < 700 ? 0.86 : 1.16) * (this.player?.vehicle ? 0.84 : 1.0);
    const targetZoom = baseZoom;
    this.cam.zoom = lerp(this.cam.zoom, targetZoom, 0.1);
    const camTarget = this._getCameraTarget();
    if (camTarget) {
      this.cam.x = lerp(this.cam.x, camTarget.x, 0.18);
      this.cam.y = lerp(this.cam.y, camTarget.y, 0.18);
    }
    if (this.spectating && this.net.role === 'host') {
      this._updateSpectateBanner();
    }

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    this.mouse.worldX = (this.mouse.x - w / 2) / this.cam.zoom + this.cam.x;
    this.mouse.worldY = (this.mouse.y - h / 2) / this.cam.zoom + this.cam.y;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#277eb3';
    ctx.fillRect(0, 0, w, h);

    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    const viewW = w / this.cam.zoom;
    const viewH = h / this.cam.zoom;
    const left = this.cam.x - viewW / 2 - 120;
    const right = this.cam.x + viewW / 2 + 120;
    const top = this.cam.y - viewH / 2 - 120;
    const bottom = this.cam.y + viewH / 2 + 120;

    // 1. Blit ONLY visible cached 512x512 terrain chunks
    const minCX = Math.max(0, Math.floor(left / CHUNK_SIZE));
    const maxCX = Math.min(Math.floor((WORLD_SIZE - 1) / CHUNK_SIZE), Math.floor(right / CHUNK_SIZE));
    const minCY = Math.max(0, Math.floor(top / CHUNK_SIZE));
    const maxCY = Math.min(Math.floor((WORLD_SIZE - 1) / CHUNK_SIZE), Math.floor(bottom / CHUNK_SIZE));

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cy = minCY; cy <= maxCY; cy++) {
        // +1px overlap eliminates sub-pixel hairline seams at fractional camera zoom!
        ctx.drawImage(this.world.getTerrainChunk(cx, cy), cx * CHUNK_SIZE, cy * CHUNK_SIZE, CHUNK_SIZE + 1, CHUNK_SIZE + 1);
      }
    }

    // 1.5. Surviv.io Skull-and-Crossbones elimination markers
    for (const sk of this.skulls) {
      if (sk.x < left || sk.x > right || sk.y < top || sk.y > bottom) continue;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sk.x - 14, sk.y - 14); ctx.lineTo(sk.x + 14, sk.y + 14);
      ctx.moveTo(sk.x + 14, sk.y - 14); ctx.lineTo(sk.x - 14, sk.y + 14);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(sk.x, sk.y - 2, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 2. Ground Loot Rings (color-coded by caliber / gear tier!)
    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.09;
    for (const l of this.world.loots) {
      if (l.x < left || l.x > right || l.y < top || l.y > bottom) continue;
      let col = '#facc15', txt = '';
      if (l.kind === 'weapon') { col = WEAPONS[l.weaponId].color; txt = WEAPONS[l.weaponId].short; }
      else if (l.kind === 'ammo') { col = AMMO_COLORS[l.ammoType]; txt = l.ammoType; }
      else if (l.kind === 'scope') { col = '#38bdf8'; txt = `${l.scope}x`; }
      else if (l.kind === 'frag') { col = '#ef4444'; txt = 'FRAG'; }
      else if (l.kind === 'vest') { col = '#94a3b8'; txt = `VEST L${l.level}`; }
      else if (l.kind === 'helmet') { col = HELMET_TIERS[l.level].color || '#38bdf8'; txt = `HELM L${l.level}`; }
      else if (l.kind === 'backpack') { col = '#a16207'; txt = `PACK L${l.level}`; }
      else if (l.kind === 'consumable') col = l.itemId === 'biryani' ? '#ef4444' : l.itemId === 'chai' ? '#fb923c' : '#eab308';

      ctx.fillStyle = col + '33';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (l.kind === 'consumable') {
        const sp = this.sprites[l.itemId];
        if (sp) ctx.drawImage(sp.canvas, l.x - sp.anchorX * 0.85, l.y - sp.anchorY * 0.85, sp.canvas.width * 0.85, sp.canvas.height * 0.85);
      } else {
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
        ctx.strokeText(txt, l.x, l.y + 3.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(txt, l.x, l.y + 3.5);
      }
    }

    // 3. Y-Sorted Obstacles, Vehicles & Combatants
    const drawList = [];
    const visObs = this.world.queryObstacles(this.cam.x, this.cam.y, Math.max(viewW, viewH) * 0.65 + 160);
    for (const o of visObs) {
      if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - 0.016);
      drawList.push({ sortY: o.y, kind: 'obs', obj: o });
    }
    for (const v of this.world.vehicles) {
      if (v.x < left || v.x > right || v.y < top || v.y > bottom) continue;
      drawList.push({ sortY: v.y, kind: 'veh', obj: v });
    }
    for (const c of this.combatants) {
      if (!c.alive || c.vehicle) continue;
      if (c.x < left || c.x > right || c.y < top || c.y > bottom) continue;
      drawList.push({ sortY: c.y, kind: 'char', obj: c });
    }
    drawList.sort((a, b) => a.sortY - b.sortY);

    for (const item of drawList) {
      if (item.kind === 'obs') this._drawObstacle(ctx, item.obj);
      else if (item.kind === 'veh') this._drawVehicle(ctx, item.obj);
      else this._drawCombatant(ctx, item.obj);
    }

    // 4. Mirchi Frag Grenades in flight with warning ring!
    for (const g of this.grenades) {
      const flash = Math.sin((1 - g.fuse / g.maxFuse) * 26) > 0;
      ctx.strokeStyle = flash ? 'rgba(239, 68, 68, 0.7)' : 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g.x, g.y, 18 + (1 - g.fuse / g.maxFuse) * 28, 0, Math.PI * 2); ctx.stroke();

      ctx.fillStyle = flash ? '#ef4444' : '#166534';
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g.x, g.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 5. Tapered Glowing Bullet Tracers (matches Option C crisp firefight look!)
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      if (b.x < left || b.x > right || b.y < top || b.y > bottom) continue;
      const dx = b.x - b.prevX, dy = b.y - b.prevY;
      const segLen = Math.hypot(dx, dy) || 1;
      const trail = Math.min(54, segLen * 2.2);
      const tx = b.x - (dx / segLen) * trail;
      const ty = b.y - (dy / segLen) * trail;
      // Soft outer glow
      ctx.strokeStyle = b.color === '#67e8f9' ? 'rgba(103, 232, 249, 0.35)' : 'rgba(250, 204, 21, 0.38)';
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();
      // Bright crisp inner core
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(tx + (dx / segLen) * trail * 0.35, ty + (dy / segLen) * trail * 0.35); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // 6. Particles, Starburst Muzzle Flashes & Floating Text
    for (const pt of this.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      if (pt.kind === 'muzzle') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle || 0);
        // 5-point bright yellow-white starburst muzzle flash (matches mockup!)
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          const r = k % 2 === 0 ? pt.size : pt.size * 0.36;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(2, 0, pt.size * 0.36, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = '800 13px system-ui, sans-serif';
    for (const f of this.floatTexts) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // 7. Live Animated Hyderabad Metro Train
    const metro = this.world.getMetroPose();
    if (metro.x > left - 200 && metro.x < right + 200 && metro.y > top - 200 && metro.y < bottom + 200) {
      ctx.save();
      ctx.translate(metro.x, metro.y);
      ctx.rotate(metro.angle);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(-118, -8, 240, 32);
      [-80, 0, 80].forEach(ox => {
        ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6;
        ctx.fillRect(ox - 36, -14, 72, 28); ctx.strokeRect(ox - 36, -14, 72, 28);
        ctx.fillStyle = this.world.city.transitColor || '#0284c7'; ctx.fillRect(ox - 34, -6, 68, 12);
      });
      ctx.restore();
    }

    // 8. Deccan Heatwave Safe Zone Overlay
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 200, top - 200, viewW + 640, viewH + 640);
    ctx.arc(this.zone.x, this.zone.y, Math.max(0, this.zone.radius), 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.zone.x, this.zone.y, Math.max(0, this.zone.radius), 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 / this.cam.zoom;
    ctx.stroke();
    ctx.restore();

    // 9. World-Space Pulsing Radar Rings Around Alive Friends When Ping Is Active!
    const pingFriends = (this.friendPingTimer > 0 && this.state === 'playing') ? this._getAliveFriendsList() : [];
    const myViewId = camTarget?.id;
    if (pingFriends.length) {
      const tPulse = (performance.now() * 0.0022) % 1;
      const tPulse2 = (tPulse + 0.5) % 1;
      ctx.save();
      for (const [fid, fx, fy, ftag] of pingFriends) {
        if (fid === myViewId) continue;
        [tPulse, tPulse2].forEach(p => {
          ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - p) * 0.9})`;
          ctx.lineWidth = 3.5 / this.cam.zoom;
          ctx.beginPath();
          ctx.arc(fx, fy, 24 + p * 85, 0, Math.PI * 2);
          ctx.stroke();
        });
        const distMeters = Math.round(dist(this.cam.x, this.cam.y, fx, fy) / 10);
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.lineWidth = 3.2;
        ctx.strokeText(`${ftag} · ${distMeters}m`, fx, fy + 34);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`${ftag} · ${distMeters}m`, fx, fy + 34);
      }
      ctx.restore();
    }

    ctx.restore();

    // Screen-Space Off-Screen Directional Edge Arrows When Ping Is Active!
    if (pingFriends.length) {
      ctx.save();
      ctx.scale(dpr, dpr);
      const pad = 54;
      for (const [fid, fx, fy, ftag] of pingFriends) {
        if (fid === myViewId) continue;
        const sx = (fx - this.cam.x) * this.cam.zoom + w / 2;
        const sy = (fy - this.cam.y) * this.cam.zoom + h / 2;
        if (sx >= 32 && sx <= w - 32 && sy >= 32 && sy <= h - 32) continue;

        const ang = Math.atan2(sy - h / 2, sx - w / 2);
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const maxX = w / 2 - pad;
        const maxY = h / 2 - pad;
        const scale = Math.min(
          Math.abs(cosA) > 0.001 ? maxX / Math.abs(cosA) : 9999,
          Math.abs(sinA) > 0.001 ? maxY / Math.abs(sinA) : 9999
        );
        const ex = w / 2 + cosA * scale;
        const ey = h / 2 + sinA * scale;
        const distMeters = Math.round(dist(this.cam.x, this.cam.y, fx, fy) / 10);

        // Directional triangle arrow
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-6, -8);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Compact distance + 3-char tag pill beside arrow
        const lbl = `${ftag} ${distMeters}m`;
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const bw = ctx.measureText(lbl).width + 14;
        const lx = clamp(ex - cosA * 34, bw / 2 + 8, w - bw / 2 - 8);
        const ly = clamp(ey - sinA * 26, 20, h - 20);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(lx - bw / 2, ly - 10, bw, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(lbl, lx, ly + 0.5);
      }
      ctx.restore();
    }

    if (IS_TOUCH_DEVICE && this.state === 'playing') {
      ctx.save();
      ctx.scale(dpr, dpr);
      if (this.touch.moveId !== null) this._drawJoystick(ctx, this.touch.moveOriginX, this.touch.moveOriginY, this.touch.moveDx, this.touch.moveDy, '#38bdf8');
      if (this.touch.aimId !== null) this._drawJoystick(ctx, this.touch.aimOriginX, this.touch.aimOriginY, this.touch.aimDx, this.touch.aimDy, '#f97316');
      ctx.restore();
    }
  }

  _drawJoystick(ctx, ox, oy, dx, dy, color) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ox, oy, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + dx * 48, oy + dy * 48, 22, 0, Math.PI * 2); ctx.fill();
  }

  _drawObstacle(ctx, o) {
    const sp = this.sprites[o.sprite];
    if (!sp) return;
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.angle) ctx.rotate(o.angle);

    // Surviv.io signature: Destructible crates/trees/boulders VISIBLY SHRINK as HP drops!
    let sc = o.type === 'boulder' ? o.radius / 30 : 1;
    if (o.destructible && o.hp < o.maxHp) {
      sc *= 0.58 + 0.42 * clamp(o.hp / o.maxHp, 0, 1);
    }

    // Tree foliage fades slightly when player hides underneath!
    let alpha = o.hitFlash > 0 ? 0.72 : 1.0;
    if (o.type === 'tree' && this.player && dist(this.player.x, this.player.y, o.x, o.y) < 58) {
      alpha = 0.44;
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(sp.canvas, -sp.anchorX * sc, -sp.anchorY * sc, sp.canvas.width * sc, sp.canvas.height * sc);
    ctx.restore();
  }

  _drawVehicle(ctx, v) {
    const base = v.spriteBase || 'auto';
    const key = v.dead || v.hp < v.maxHp * 0.4 ? `${base}_damaged` : base;
    const sp = this.sprites[key] || this.sprites.auto;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);
    if (v.dead) ctx.globalAlpha = 0.75;
    ctx.drawImage(sp.canvas, -sp.anchorX, -sp.anchorY);
    ctx.restore();

    if (!v.dead && v.hp < v.maxHp * 0.5 && Math.random() < 0.35) {
      this.particles.push({
        x: v.x + (Math.random() - 0.5) * 18, y: v.y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 20, vy: -25 - Math.random() * 25,
        life: 0.4, maxLife: 0.4, size: 5,
        color: v.hp < v.maxHp * 0.25 ? '#f97316' : '#475569'
      });
    }
  }

  _drawCombatant(ctx, c) {
    const w = this._activeWeapon(c);
    ctx.save();
    ctx.translate(c.x, c.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(3, 5, c.radius, c.radius * 0.82, 0, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(c.angle);

    // Subtle aim sightline on mobile so player always sees exact fire direction
    if (IS_TOUCH_DEVICE && c.isPlayer) {
      ctx.save();
      ctx.strokeStyle = this.touch.aimActive || this.touch.fireBtnDown
        ? 'rgba(250, 204, 21, 0.75)'
        : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(c.radius + 10, 0);
      ctx.lineTo(c.radius + (w.melee ? 52 : 165), 0);
      ctx.stroke();
      ctx.restore();
    }

    // Visible Backpack strapped behind shoulders (Surviv.io style!)
    if (c.backpack > 0) {
      const bpCol = BACKPACK_TIERS[c.backpack].color;
      ctx.fillStyle = bpCol;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-13, 0, 9 + c.backpack * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Detailed Multi-Part Rifle / Gun Silhouette or Mirchi Frag in hand
    if (!w.melee && !w.throwable) {
      ctx.fillStyle = '#27303a'; ctx.strokeStyle = '#090d12'; ctx.lineWidth = 1.9;
      // Stock + main receiver body
      ctx.fillRect(6, -w.barrelW * 0.62, Math.min(20, w.barrelLen * 0.62), w.barrelW * 1.24);
      ctx.strokeRect(6, -w.barrelW * 0.62, Math.min(20, w.barrelLen * 0.62), w.barrelW * 1.24);
      // Angled curved magazine (for AR/SMG/LMG)
      if (w.barrelLen >= 22) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(15, w.barrelW * 0.45, 5, 7);
        ctx.strokeRect(15, w.barrelW * 0.45, 5, 7);
      }
      // Forward barrel + muzzle brake tip
      ctx.fillStyle = '#111827';
      ctx.fillRect(14, -w.barrelW * 0.36, w.barrelLen - 4, w.barrelW * 0.72);
      ctx.strokeRect(14, -w.barrelW * 0.36, w.barrelLen - 4, w.barrelW * 0.72);
    } else if (w.throwable) {
      ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(17, 7, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Two Surviv.io hands (alternating left/right punch animation!)
    const punchExt = c.punchAnim > 0 ? Math.sin((c.punchAnim / 0.14) * Math.PI) * 14 : 0;
    const leftExt = c.punchHand < 0 ? punchExt : 0;
    const rightExt = c.punchHand > 0 ? punchExt : 0;
    ctx.fillStyle = c.color; ctx.strokeStyle = '#1f2326'; ctx.lineWidth = 2.4;

    ctx.beginPath(); ctx.arc(14 + leftExt, -11, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc((w.melee ? 14 : 18) + rightExt, 9, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Circular body
    ctx.fillStyle = c.hitFlash > 0 ? '#fca5a5' : c.color;
    ctx.beginPath(); ctx.arc(0, 0, c.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Visible Vest ring around torso
    if (c.vest > 0) {
      ctx.strokeStyle = VEST_TIERS[c.vest].color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, c.radius - 1, 0, Math.PI * 2); ctx.stroke();
    }

    // Visible Helmet cap on head!
    if (c.helmet > 0) {
      ctx.fillStyle = HELMET_TIERS[c.helmet].color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, c.radius * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.restore();

    // Authentic Surviv.io ON-CHARACTER Radial Progress Ring when healing/reloading!
    if (c.isPlayer && c.action) {
      const pct = clamp(1 - c.action.timer / c.action.duration, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.radius + 13, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = c.action.type === 'reload' ? '#facc15' : '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius + 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();

      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const lbl = c.action.type === 'reload' ? 'RELOAD' : CONSUMABLES[c.action.itemId].name.toUpperCase();
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
      ctx.strokeText(lbl, c.x, c.y - c.radius - 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lbl, c.x, c.y - c.radius - 20);
      ctx.restore();
    }

    // Friend Room: ALWAYS show crisp 3-char name tag pill above EVERY human player (self + friends; bots stay nameless!)
    const inFriendRoom = this.net.role === 'host' || this.net.role === 'guest';
    const isSquadMate = this._isSquadMode() && c.isHuman && !c.isPlayer;
    if (inFriendRoom && c.isHuman) {
      const tag = (c.tag || makePlayerTag(c.name)).slice(0, 3).toUpperCase();
      const showHpBar = !c.isPlayer && (isSquadMate || c.hp < c.maxHp);
      const tagY = (c.isPlayer && c.action)
        ? (c.y - c.radius - 36)
        : showHpBar
          ? (c.y - c.radius - 24)
          : (c.y - c.radius - 17);
      ctx.save();
      ctx.font = '900 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const padX = 6;
      const dotExtra = isSquadMate ? 8 : 0;
      const textW = ctx.measureText(tag).width;
      const boxW = Math.max(30, textW + padX * 2 + dotExtra);
      const boxH = 16;
      const bx = c.x - boxW / 2;
      const by = tagY - boxH / 2;
      ctx.fillStyle = isSquadMate ? 'rgba(6, 78, 59, 0.9)' : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = c.isPlayer ? '#facc15' : isSquadMate ? '#4ade80' : (c.color || '#38bdf8');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();
      if (isSquadMate) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(bx + 7, tagY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = c.isPlayer ? '#fde047' : isSquadMate ? '#dcfce7' : '#f8fafc';
      ctx.fillText(tag, c.x + (isSquadMate ? 3.5 : 0), tagY + 0.5);
      ctx.restore();
    }

    // Squadmate HP bar (green/yellow/red) or Enemy/Rival wounded red HP bar
    if (!c.isPlayer && (isSquadMate || c.hp < c.maxHp)) {
      const pct = clamp(c.hp / c.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(c.x - 18, c.y - 31, 36, 5);
      ctx.fillStyle = isSquadMate
        ? (pct > 0.5 ? '#4ade80' : pct > 0.25 ? '#facc15' : '#ef4444')
        : '#ef4444';
      ctx.fillRect(c.x - 17, c.y - 30, 34 * pct, 3);
    }
  }

  _getCameraTarget() {
    if (!this.spectating) return this.player;
    if (this.net.role === 'guest') {
      const liveMatch = this.spectateTargetId != null
        ? this.combatants.find(c => c.id === this.spectateTargetId && c.alive)
        : null;
      if (liveMatch) return liveMatch;
      if (this.guestSpecInfo) return this.guestSpecInfo;
      return this.player;
    }
    const aliveHumans = this.combatants.filter(c => c.alive && c.isHuman);
    const friendsPack = aliveHumans.map(h => [h.id, Math.round(h.x), Math.round(h.y), h.tag || makePlayerTag(h.name), h.color, Math.round(h.hp)]);
    const squadMatesPack = this._isSquadMode() ? friendsPack : [];
    if (!aliveHumans.length) return this.player;
    let target = aliveHumans.find(c => c.id === this.spectateTargetId);
    if (!target) {
      target = aliveHumans[0];
      this.spectateTargetId = target.id;
    }
    return target;
  }

  _cycleSpectateTarget() {
    if (!this.spectating) return;
    if (this.net.role === 'guest') {
      this._queueGuestAct({ k: 'specNext' });
      return;
    }
    const aliveHumans = this.combatants.filter(c => c.alive && c.isHuman);
    const friendsPack = aliveHumans.map(h => [h.id, Math.round(h.x), Math.round(h.y), h.tag || makePlayerTag(h.name), h.color, Math.round(h.hp)]);
    const squadMatesPack = this._isSquadMode() ? friendsPack : [];
    if (aliveHumans.length < 2) return;
    const curIdx = aliveHumans.findIndex(c => c.id === this.spectateTargetId);
    const next = aliveHumans[(curIdx + 1) % aliveHumans.length];
    this.spectateTargetId = next.id;
    this._updateSpectateBanner();
  }

  _updateSpectateBanner() {
    if (!this.els.spectateBanner) return;
    if (!this.spectating) {
      this.els.spectateBanner.classList.add('hidden');
      return;
    }
    this.els.spectateBanner.classList.remove('hidden');
    let tag = '---', hp = 0;
    if (this.net.role === 'guest') {
      tag = this.guestSpecInfo?.tag || '---';
      hp = this.guestSpecInfo?.hp ?? 0;
    } else {
      const t = this._getCameraTarget();
      if (t && t !== this.player) {
        tag = t.tag || makePlayerTag(t.name);
        hp = Math.ceil(t.hp);
      }
    }
    if (this.els.spectateText) {
      const suffix = this.net.role === 'host' ? ' · HOSTING' : '';
      this.els.spectateText.textContent = `ELIMINATED · SPECTATING [${tag}] · ${hp} HP${suffix}`;
    }
  }

  _renderMaps() {
    const viewPos = this._getCameraTarget();
    if (!viewPos) return;
    const mc = this.minimapCanvas;
    const mctx = this.minimapCtx;
    const ms = mc.width;
    const span = 2800;
    const sx = clamp((viewPos.x - span / 2) / WORLD_SIZE * 1024, 0, 1024 - (span / WORLD_SIZE) * 1024);
    const sy = clamp((viewPos.y - span / 2) / WORLD_SIZE * 1024, 0, 1024 - (span / WORLD_SIZE) * 1024);
    const sw = (span / WORLD_SIZE) * 1024;

    mctx.clearRect(0, 0, ms, ms);
    mctx.drawImage(this.world.overviewCanvas, sx, sy, sw, sw, 0, 0, ms, ms);

    const toMini = (wx, wy) => ({
      x: ((wx / WORLD_SIZE * 1024 - sx) / sw) * ms,
      y: ((wy / WORLD_SIZE * 1024 - sy) / sw) * ms
    });

    const zc = toMini(this.zone.x, this.zone.y);
    const zr = (this.zone.radius / span) * ms;
    mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(zc.x, zc.y, zr, 0, Math.PI * 2); mctx.stroke();

    const nz = toMini(this.zone.nextX, this.zone.nextY);
    const nzr = (this.zone.nextRadius / span) * ms;
    mctx.save();
    mctx.setLineDash([4, 3]); mctx.strokeStyle = '#fde047'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.arc(nz.x, nz.y, nzr, 0, Math.PI * 2); mctx.stroke();
    mctx.restore();

    // Surviv.io Signature GREEN SAFE-ZONE TETHER LINE whenever outside the next safe circle!
    const pm = toMini(viewPos.x, viewPos.y);
    const dNext = dist(viewPos.x, viewPos.y, this.zone.nextX, this.zone.nextY);
    if (dNext > this.zone.nextRadius) {
      const ang = Math.atan2(this.zone.nextY - viewPos.y, this.zone.nextX - viewPos.x);
      const edgeX = this.zone.nextX - Math.cos(ang) * this.zone.nextRadius;
      const edgeY = this.zone.nextY - Math.sin(ang) * this.zone.nextRadius;
      const em = toMini(edgeX, edgeY);
      mctx.strokeStyle = '#22c55e';
      mctx.lineWidth = 2;
      mctx.beginPath(); mctx.moveTo(pm.x, pm.y); mctx.lineTo(em.x, em.y); mctx.stroke();
    }

    // Squad Co-op OR Active Friend Ping: show live friend dots + 3-char tags on Minimap!
    const showFriendsOnMap = this._isSquadMode() || this.friendPingTimer > 0;
    const matesList = showFriendsOnMap ? this._getAliveFriendsList() : [];
    const pingPulse = this.friendPingTimer > 0 ? ((performance.now() * 0.003) % 1) : 0;
    if (matesList.length) {
      mctx.font = '900 8.5px ui-monospace, monospace';
      mctx.textAlign = 'center';
      for (const [mid, mx, my, mtag] of matesList) {
        if (mid === viewPos.id) continue;
        const mm = toMini(mx, my);
        if (mm.x < 4 || mm.x > ms - 4 || mm.y < 4 || mm.y > ms - 4) continue;
        if (this.friendPingTimer > 0) {
          mctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pingPulse) * 0.95})`;
          mctx.lineWidth = 1.8;
          mctx.beginPath(); mctx.arc(mm.x, mm.y, 4 + pingPulse * 14, 0, Math.PI * 2); mctx.stroke();
        }
        mctx.fillStyle = this._isSquadMode() ? '#4ade80' : '#38bdf8'; mctx.strokeStyle = '#0f172a'; mctx.lineWidth = 1.8;
        mctx.beginPath(); mctx.arc(mm.x, mm.y, 4, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        mctx.strokeStyle = 'rgba(15, 23, 42, 0.9)'; mctx.lineWidth = 2.5;
        mctx.strokeText(mtag, mm.x, mm.y - 6.5);
        mctx.fillStyle = this._isSquadMode() ? '#bbf7d0' : '#bae6fd';
        mctx.fillText(mtag, mm.x, mm.y - 6.5);
      }
    }

    mctx.fillStyle = this.spectating ? '#38bdf8' : '#facc15'; mctx.strokeStyle = '#0f172a'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(pm.x, pm.y, 4.5, 0, Math.PI * 2); mctx.fill(); mctx.stroke();

    // Full Greater Hyderabad Map (`M` key)
    if (this.fullMapOpen) {
      const fc = this.fullMapCanvas;
      const fctx = this.fullMapCtx;
      const fs = fc.width;
      fctx.clearRect(0, 0, fs, fs);
      fctx.drawImage(this.world.overviewCanvas, 0, 0, fs, fs);

      const s = fs / WORLD_SIZE;
      fctx.save();
      fctx.beginPath();
      fctx.rect(0, 0, fs, fs);
      fctx.arc(this.zone.x * s, this.zone.y * s, this.zone.radius * s, 0, Math.PI * 2, true);
      fctx.fillStyle = 'rgba(220, 38, 38, 0.28)'; fctx.fill();
      fctx.beginPath();
      fctx.arc(this.zone.x * s, this.zone.y * s, this.zone.radius * s, 0, Math.PI * 2);
      fctx.strokeStyle = '#ffffff'; fctx.lineWidth = 2.5; fctx.stroke();
      fctx.setLineDash([6, 4]); fctx.strokeStyle = '#fde047';
      fctx.beginPath();
      fctx.arc(this.zone.nextX * s, this.zone.nextY * s, this.zone.nextRadius * s, 0, Math.PI * 2);
      fctx.stroke();
      fctx.restore();

      const metro = this.world.getMetroPose();
      fctx.fillStyle = '#38bdf8'; fctx.strokeStyle = '#0f172a'; fctx.lineWidth = 2;
      fctx.beginPath(); fctx.arc(metro.x * s, metro.y * s, 5, 0, Math.PI * 2); fctx.fill(); fctx.stroke();

      // Squad Co-op: show all alive teammates on Full Tactical Map!
      if (matesList.length) {
        fctx.font = '900 11px ui-monospace, monospace';
        fctx.textAlign = 'center';
        for (const [mid, mx, my, mtag] of matesList) {
          if (mid === viewPos.id) continue;
          fctx.fillStyle = '#4ade80'; fctx.strokeStyle = '#0f172a'; fctx.lineWidth = 2.2;
          fctx.beginPath(); fctx.arc(mx * s, my * s, 6, 0, Math.PI * 2); fctx.fill(); fctx.stroke();
          fctx.strokeStyle = 'rgba(15, 23, 42, 0.9)'; fctx.lineWidth = 3;
          fctx.strokeText(mtag, mx * s, my * s - 10);
          fctx.fillStyle = '#bbf7d0';
          fctx.fillText(mtag, mx * s, my * s - 10);
        }
      }

      fctx.fillStyle = this.spectating ? '#38bdf8' : '#facc15'; fctx.strokeStyle = '#0f172a'; fctx.lineWidth = 2.5;
      fctx.beginPath(); fctx.arc(viewPos.x * s, viewPos.y * s, 7, 0, Math.PI * 2); fctx.fill(); fctx.stroke();
    }
  }

  // ---- HOST: Simulate Remote Friends & Stream 20Hz AOI Snapshots ----
  _updateRemoteHumans(dt) {
    if (this.net.role !== 'host') return;
    for (const c of this.combatants) {
      if (!c.isHuman || c.isPlayer || !c.peerId) continue;
      const inp = this.remoteInputs.get(c.peerId) || { mx: 0, my: 0, ang: c.angle, fire: false, acts: [] };

      // Allow dead Guest spectators to cycle which alive friend they are watching!
      if (!c.alive) {
        if (inp.acts && inp.acts.length) {
          const acts = inp.acts.splice(0, inp.acts.length);
          for (const a of acts) {
            if (a.k === 'specNext') {
              const aliveHumans = this.combatants.filter(x => x.alive && x.isHuman);
              if (aliveHumans.length > 0) {
                const curId = this.guestSpectateMap.get(c.peerId);
                const curIdx = aliveHumans.findIndex(x => x.id === curId);
                const next = aliveHumans[(curIdx + 1) % aliveHumans.length];
                this.guestSpectateMap.set(c.peerId, next.id);
              }
            }
          }
        }
        continue;
      }

      this._updateCombatantActions(c, dt);
      let mx = clamp(inp.mx || 0, -1, 1);
      let my = clamp(inp.my || 0, -1, 1);
      const mLen = Math.hypot(mx, my);
      if (mLen > 1) { mx /= mLen; my /= mLen; }

      // Process queued one-shot actions from Guest
      if (inp.acts && inp.acts.length) {
        const acts = inp.acts.splice(0, inp.acts.length);
        for (const a of acts) {
          if (a.k === 'slot') this._switchWeapon(c, a.v);
          else if (a.k === 'reload') this._startReload(c);
          else if (a.k === 'interact') this._interact(c);
          else if (a.k === 'consume') this._startConsume(c, a.v);
          else if (a.k === 'cancel') this._cancelAction(c);
          else if (a.k === 'scope' && c.scopesUnlocked.has(a.v)) c.activeScope = a.v;
          else if (a.k === 'fireClick') this._tryFire(c, true);
          else if (a.k === 'ping') {
            this.friendPingTimer = 5.0;
            this.els.pingBtn?.classList.add('active');
            sound.playPing();
            this.net.broadcastEvent({ k: 'ping', from: c.tag || '' });
          }
        }
      }

      if (c.vehicle) {
        const v = c.vehicle;
        if (mLen > 0.12) {
          const desiredAng = Math.atan2(my, mx);
          let diff = desiredAng - v.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.angle += clamp(diff, -5.5 * dt, 5.5 * dt);
          const topSpd = this.world.isWater(v.x, v.y) ? 140 : this.world.isOnRoad(v.x, v.y) ? 430 : 300;
          v.speed = lerp(v.speed, topSpd * Math.min(1, mLen), 4.5 * dt);
        } else {
          v.speed = lerp(v.speed, 0, 5.0 * dt);
        }
        this._moveEntityWithCollisions(v, Math.cos(v.angle) * v.speed * dt, Math.sin(v.angle) * v.speed * dt);
        c.x = v.x; c.y = v.y; c.angle = v.angle;
        if (v.speed > 170) {
          for (const other of this.combatants) {
            if (other === c || !other.alive || other.vehicle || this._isFriendly(c, other)) continue;
            if (dist(v.x, v.y, other.x, other.y) < v.radius + other.radius + 4) {
              this._damageCombatant(other, 42, c, this.world.city.vehicleName || 'Auto-Rickshaw');
              other.x += Math.cos(v.angle) * 32;
              other.y += Math.sin(v.angle) * 32;
              v.speed *= 0.6;
            }
          }
        }
      } else {
        c.angle = inp.ang;
        const w = this._activeWeapon(c);
        const boostMul = c.boost >= 75 ? 1.20 : c.boost >= 50 ? 1.14 : 1.0;
        const consumeMul = c.action?.type === 'consume' ? (CONSUMABLES[c.action.itemId]?.moveMul || 0.38) : 1.0;
        const actionMul = c.action?.type === 'consume' ? consumeMul : c.fireSlowTimer > 0 ? 0.86 : 1.0;
        const terrainMul = this.world.isWater(c.x, c.y) ? 0.62 : 1.0;
        const spd = 232 * (w.moveMul || 1) * boostMul * actionMul * terrainMul;
        this._moveEntityWithCollisions(c, mx * spd * dt, my * spd * dt);

        if (inp.fire) this._tryFire(c, false);

        for (let i = this.world.loots.length - 1; i >= 0; i--) {
          if (dist(c.x, c.y, this.world.loots[i].x, this.world.loots[i].y) < 38) {
            this._pickupLoot(c, i, false);
          }
        }
      }
    }
  }

  _sendHostSnapshots(dt) {
    if (this.net.role !== 'host') return;
    this.snapTimer -= dt;
    if (this.snapTimer > 0) return;
    this.snapTimer = 0.05; // 20 Hz

    const aliveCount = this.combatants.filter(c => c.alive).length;
    const kf = this.killfeed.slice(0, 4).map(k => ({ text: k.text, hi: k.highlight }));
    const zonePack = {
      x: Math.round(this.zone.x), y: Math.round(this.zone.y), r: Math.round(this.zone.radius),
      nx: Math.round(this.zone.nextX), ny: Math.round(this.zone.nextY), nr: Math.round(this.zone.nextRadius),
      st: this.zone.state, tm: Math.round(this.zone.timer)
    };

    const aliveHumans = this.combatants.filter(c => c.alive && c.isHuman);
    const friendsPack = aliveHumans.map(h => [h.id, Math.round(h.x), Math.round(h.y), h.tag || makePlayerTag(h.name), h.color, Math.round(h.hp)]);
    const squadMatesPack = this._isSquadMode() ? friendsPack : [];

    for (const [peerId] of this.net.connections.entries()) {
      const gc = this.combatants.find(c => c.peerId === peerId);
      if (!gc) continue;

      // If Guest is dead, center AOI around their spectated alive friend!
      let specTarget = null;
      if (!gc.alive && aliveHumans.length > 0) {
        const wantedId = this.guestSpectateMap.get(peerId);
        specTarget = aliveHumans.find(h => h.id === wantedId) || aliveHumans[0];
        this.guestSpectateMap.set(peerId, specTarget.id);
      }

      const gx = specTarget ? specTarget.x : gc.x;
      const gy = specTarget ? specTarget.y : gc.y;
      const AOI = 1400;

      const chars = [];
      for (const c of this.combatants) {
        if (!c.alive || c.vehicle) continue;
        if (c !== gc && !c.isHuman && dist(gx, gy, c.x, c.y) > AOI) continue;
        const w = this._activeWeapon(c);
        chars.push([
          c.id, Math.round(c.x), Math.round(c.y), Number(c.angle.toFixed(2)),
          Math.round(c.hp), c.color, w.id, c.vest, c.helmet, c.backpack,
          c.isHuman ? 1 : 0, c.isHuman ? c.name : '', c.punchAnim > 0 ? c.punchHand : 0,
          c.isHuman ? (c.tag || makePlayerTag(c.name)) : ''
        ]);
      }

      // Send damaged or destroyed destructible obstacles in AOI
      const obs = [];
      for (const o of this.world.obstacles) {
        if (!o.destructible) continue;
        if (!o.dead && o.hp >= o.maxHp) continue;
        if (dist(gx, gy, o.x, o.y) > AOI + 300) continue;
        obs.push([o.id, o.dead ? 0 : Math.round(o.hp)]);
      }

      const loots = [];
      for (const l of this.world.loots) {
        if (dist(gx, gy, l.x, l.y) > 1150) continue;
        loots.push([l.id, Math.round(l.x), Math.round(l.y), l.kind, l.weaponId || l.ammoType || l.itemId || '', l.level || l.scope || l.amount || 0]);
      }

      const vehs = [];
      for (const v of this.world.vehicles) {
        if (dist(gx, gy, v.x, v.y) > AOI) continue;
        vehs.push([v.id, Math.round(v.x), Math.round(v.y), Number(v.angle.toFixed(2)), Math.round(v.hp), v.dead ? 1 : 0, v.driver ? v.driver.id : -1]);
      }

      const bullets = [];
      for (const b of this.bullets) {
        if (dist(gx, gy, b.x, b.y) > AOI) continue;
        bullets.push([Math.round(b.prevX), Math.round(b.prevY), Math.round(b.x), Math.round(b.y), b.color]);
      }

      const grenades = [];
      for (const g of this.grenades) {
        if (dist(gx, gy, g.x, g.y) > AOI) continue;
        grenades.push([Math.round(g.x), Math.round(g.y), Number(g.fuse.toFixed(2)), g.maxFuse]);
      }

      this.net.sendToGuest(peerId, {
        t: 'snap',
        a: aliveCount,
        mp: Number(this.world.metroProgress.toFixed(4)),
        md: this.world.metroDir,
        z: zonePack,
        kf,
        me: {
          id: gc.id, tag: gc.tag || makePlayerTag(gc.name),
          x: Math.round(gc.x), y: Math.round(gc.y), ang: Number(gc.angle.toFixed(2)),
          hp: Math.round(gc.hp), boost: Math.round(gc.boost), alive: gc.alive,
          kills: gc.kills, dmg: Math.round(gc.damageDealt),
          vest: gc.vest, helmet: gc.helmet, backpack: gc.backpack,
          slot: gc.activeSlot, slots: gc.slots, ammo: gc.ammo, items: gc.items,
          scopes: Array.from(gc.scopesUnlocked), asc: gc.activeScope,
          veh: gc.vehicle ? gc.vehicle.id : -1,
          act: gc.action ? { type: gc.action.type, itemId: gc.action.itemId, timer: Number(gc.action.timer.toFixed(2)), duration: gc.action.duration } : null,
          spec: specTarget ? {
            id: specTarget.id,
            tag: specTarget.tag || makePlayerTag(specTarget.name),
            name: specTarget.name,
            x: Math.round(specTarget.x),
            y: Math.round(specTarget.y),
            hp: Math.round(specTarget.hp)
          } : null
        },
        mates: squadMatesPack,
        friends: friendsPack,
        chars, obs, loots, vehs, bullets, grenades
      });
    }
  }

  // ---- GUEST: Send Inputs & Apply Host Snapshots ----
  _sendGuestInput(force = false) {
    if (this.net.role !== 'guest' || this.state !== 'playing' || !this.player) return;
    let mx = 0, my = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
    if (this.touch.moveId !== null) { mx = this.touch.moveDx; my = this.touch.moveDy; }
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }

    const aimMag = Math.hypot(this.touch.aimDx, this.touch.aimDy);
    let ang = this.player.angle;
    let fire = this.mouse.down || this.touch.fireBtnDown;
    if (this.touch.aimActive && aimMag > 0.12) {
      ang = Math.atan2(this.touch.aimDy, this.touch.aimDx);
      if (aimMag > 0.55) fire = true;
    } else if (IS_TOUCH_DEVICE && this.touch.moveId !== null && mLen > 0.18 && !this.touch.aimActive && !this.touch.fireBtnDown) {
      ang = Math.atan2(my, mx);
    } else if (!IS_TOUCH_DEVICE) {
      ang = Math.atan2(this.mouse.worldY - this.player.y, this.mouse.worldX - this.player.x);
    }
    this.player.angle = ang;

    const acts = this.pendingGuestActs.splice(0, this.pendingGuestActs.length);
    this.net.sendInputToHost({
      mx: Number(mx.toFixed(2)),
      my: Number(my.toFixed(2)),
      ang: Number(ang.toFixed(2)),
      fire,
      acts
    });
  }

  _applyGuestSnapshot(s) {
    if (this.net.role !== 'guest' || !this.player) return;
    this.guestAliveCount = s.a;
    this.squadMates = s.mates || [];
    this.allFriends = s.friends || s.mates || [];
    this.world.metroProgress = s.mp;
    this.world.metroDir = s.md;

    // Zone
    if (s.z) {
      this.zone.x = s.z.x; this.zone.y = s.z.y; this.zone.radius = s.z.r;
      this.zone.nextX = s.z.nx; this.zone.nextY = s.z.ny; this.zone.nextRadius = s.z.nr;
      this.zone.state = s.z.st; this.zone.timer = s.z.tm;
    }

    // Sync local player state from authoritative Host
    const m = s.me;
    if (m) {
      const p = this.player;
      p.id = m.id;
      if (m.tag) p.tag = m.tag;
      p.x = lerp(p.x, m.x, 0.55);
      p.y = lerp(p.y, m.y, 0.55);
      p.hp = m.hp;
      p.boost = m.boost;
      p.alive = m.alive;
      p.kills = m.kills;
      p.damageDealt = m.dmg;
      p.vest = m.vest;
      p.helmet = m.helmet;
      p.backpack = m.backpack;
      p.activeSlot = m.slot;
      p.slots = m.slots;
      p.ammo = m.ammo;
      p.items = m.items;
      p.scopesUnlocked = new Set(m.scopes || [1]);
      p.activeScope = m.asc || 1;
      p.action = m.act;
      p.vehicle = m.veh >= 0 ? (this.world.vehicles.find(v => v.id === m.veh) || { id: m.veh }) : null;

      // Auto-Spectator mode on Guest when killed while friends are still alive!
      if (!p.alive && m.spec) {
        this.spectating = true;
        this.spectateTargetId = m.spec.id;
        this.guestSpecInfo = m.spec;
        this.els.hud?.classList.add('hud-spectating');
        if (IS_TOUCH_DEVICE) this.els.touchLayer?.classList.add('hidden');
        this._updateSpectateBanner();
      } else if (p.alive && this.spectating) {
        this.spectating = false;
        this.spectateTargetId = null;
        this.guestSpecInfo = null;
        this.els.hud?.classList.remove('hud-spectating');
        this._updateSpectateBanner();
      }
    }

    // Sync visible combatants (preserve smooth lerp for existing IDs)
    const prevMap = new Map(this.combatants.map(c => [c.id, c]));
    const nextCombatants = [];
    for (const row of s.chars || []) {
      const [id, x, y, ang, hp, color, wid, vest, helmet, backpack, isHuman, name, punch, tag] = row;
      if (id === this.player.id) {
        if (tag) this.player.tag = tag;
        nextCombatants.push(this.player);
        continue;
      }
      const prev = prevMap.get(id);
      const c = prev || this._createCombatant({ id, name: name || 'Rival', tag: tag || makePlayerTag(name), isPlayer: false, isHuman: !!isHuman, x, y, color });
      c.x = prev ? lerp(prev.x, x, 0.5) : x;
      c.y = prev ? lerp(prev.y, y, 0.5) : y;
      c.angle = ang;
      c.hp = hp;
      c.alive = true;
      c.color = color;
      c.vest = vest;
      c.helmet = helmet;
      c.backpack = backpack;
      c.isHuman = !!isHuman;
      if (name) c.name = name;
      if (tag) c.tag = tag;
      c.slots[0] = wid !== 'fists' && wid !== 'frag' ? { id: wid, ammoInMag: 1 } : null;
      c.activeSlot = wid === 'fists' ? 2 : wid === 'frag' ? 3 : 0;
      c.punchAnim = punch ? 0.12 : 0;
      if (punch) c.punchHand = punch;
      nextCombatants.push(c);
    }
    if (!nextCombatants.includes(this.player) && this.player.alive) nextCombatants.push(this.player);
    this.combatants = nextCombatants;

    // Sync damaged / destroyed crates & trees
    for (const [oid, hp] of s.obs || []) {
      const o = this.obsById.get(oid);
      if (!o) continue;
      if (hp <= 0 && !o.dead) this.world.removeObstacle(o);
      else if (hp > 0) o.hp = hp;
    }

    // Sync ground loots
    this.world.loots = (s.loots || []).map(([id, x, y, kind, key, val]) => ({
      id, x, y, kind,
      weaponId: kind === 'weapon' ? key : undefined,
      ammoType: kind === 'ammo' ? key : undefined,
      itemId: kind === 'consumable' ? key : undefined,
      level: (kind === 'vest' || kind === 'helmet' || kind === 'backpack') ? val : undefined,
      scope: kind === 'scope' ? val : undefined,
      amount: val
    }));

    // Sync vehicles
    for (const [vid, vx, vy, vang, vhp, vdead, drvId] of s.vehs || []) {
      const v = this.world.vehicles.find(x => x.id === vid);
      if (v) {
        v.x = lerp(v.x, vx, 0.55);
        v.y = lerp(v.y, vy, 0.55);
        v.angle = vang;
        v.hp = vhp;
        v.dead = !!vdead;
        v.driver = drvId >= 0 ? { id: drvId } : null;
      }
    }

    // Sync bullets & grenades
    this.bullets = (s.bullets || []).map(([px, py, x, y, color]) => ({ prevX: px, prevY: py, x, y, color }));
    this.grenades = (s.grenades || []).map(([x, y, fuse, maxFuse]) => ({ x, y, fuse, maxFuse }));

    // Sync killfeed
    if (s.kf) {
      this.killfeed = s.kf.map(k => ({ text: k.text, highlight: k.hi, timer: 5 }));
      this._renderKillfeed();
    }

    // POI Discovery on Guest
    let insidePoi = null;
    for (const poi of this.world.pois) {
      if (dist(this.player.x, this.player.y, poi.x, poi.y) < poi.radius) { insidePoi = poi; break; }
    }
    if (insidePoi && insidePoi.id !== this.currentPoi) {
      this.currentPoi = insidePoi.id;
      const isNew = !this.discoveredPois.has(insidePoi.id);
      this.discoveredPois.add(insidePoi.id);
      this.poiBannerTitle = (isNew ? 'DISCOVERED: ' : '') + insidePoi.name.toUpperCase();
      this.poiBannerSub = insidePoi.sub;
      this.poiBannerTimer = 3.2;
      this.els.poiName.textContent = insidePoi.name;
    }

    this._syncHUD();
  }

  _handleGuestEvent(ev) {
    const ear = this._getCameraTarget() || this.player;
    if (!ear) return;
    const d = ev.x !== undefined ? dist(ear.x, ear.y, ev.x, ev.y) : 0;
    if (ev.k === 'shot') {
      sound.playShot(ev.wid, Math.max(0, 1 - d / 1200));
    } else if (ev.k === 'crate') {
      sound.playCrateBreak(Math.max(0, 1 - d / 950));
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.4, maxLife: 0.4, size: 5.5, color: ev.gold ? '#fde047' : '#92400e' });
      }
    } else if (ev.k === 'ping') {
      this.friendPingTimer = 5.0;
      this.els.pingBtn?.classList.add('active');
      sound.playPing();
    } else if (ev.k === 'exp') {
      sound.playExplosion(Math.max(0, 1 - d / 1500));
      if (d < 650 && this.screenShakeEnabled) this.shake = Math.min(18, this.shake + 12);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 0.6, maxLife: 0.6, size: 9, color: i % 2 ? '#f97316' : '#fef08a' });
      }
    }
  }

  _handleGuestMatchOver(msg) {
    const won = !!(msg.victory || msg.squadVictory || msg.winnerId === this.net.myId);
    const squadVictory = !!msg.squadVictory;
    this.state = 'gameover';
    this.spectating = false;
    this.spectateTargetId = null;
    this.guestSpecInfo = null;
    this.friendPingTimer = 0;
    this.els.hud?.classList.remove('hud-spectating');
    this.els.pingBtn?.classList.add('hidden');
    this.els.spectateBanner?.classList.add('hidden');
    this.fullMapOpen = false;
    this.els.fullmap.classList.add('hidden');
    this.els.gameover.classList.remove('hidden');
    // Never show "Play Again" in multiplayer!
    this.els.playAgainBtn?.classList.add('hidden');
    const cityName = this.world.city.name;
    this.els.goTitle.textContent = squadVictory
      ? `SQUAD VICTORY IN ${cityName.toUpperCase()}!`
      : won
        ? `WINNER WINNER IN ${cityName.toUpperCase()}!`
        : `MATCH OVER IN ${cityName.toUpperCase()}`;
    this.els.goTitle.className = won ? 'go-title victory' : 'go-title defeat';
    this.els.goSub.textContent = squadVictory
      ? `Your friend squad eliminated all enemies in ${cityName}!`
      : won
        ? `You conquered ${cityName}!`
        : msg.winnerName ? `Winner: ${msg.winnerName}` : `Rank #${msg.rank || 2} of ${TOTAL_COMBATANTS}`;
    this.els.goRank.textContent = won ? '#1' : `#${msg.rank || 2}`;
    this.els.goKills.textContent = String(msg.kills ?? this.player?.kills ?? 0);
    this.els.goDamage.textContent = String(msg.damage ?? Math.round(this.player?.damageDealt || 0));
    this.els.goPois.textContent = `${this.discoveredPois.size} / ${this.world.pois.length}`;
    const t = msg.time || this.matchTime;
    this.els.goTime.textContent = `${Math.floor(t / 60)}m ${String(Math.floor(t % 60)).padStart(2, '0')}s`;
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fpsDisplay = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0; this.fpsFrames = 0;
      if (this.els.perfBadge) {
        this.els.perfBadge.textContent = window.innerWidth <= 780
          ? `${this.fpsDisplay} FPS`
          : `${this.fpsDisplay} FPS · ${this.world.chunkCache.size} chunks`;
      }
    }

    if (this.state === 'playing') {
      this.matchTime += dt;
      if (this.net.role === 'guest') {
        this.inputSendTimer -= dt;
        if (this.inputSendTimer <= 0) {
          this.inputSendTimer = 0.033; // 30 Hz
          this._sendGuestInput(false);
        }
        this._updateEffects(dt);
        this._updateLiveHUDText();
        this._renderWorld();
        this._renderMaps();
      } else {
        this.world.updateMetro(dt);
        this._updateZone(dt);
        this._updatePlayer(dt);
        this._updateRemoteHumans(dt);
        this._updateBots(dt);
        this._updateGrenades(dt);
        this._updateBullets(dt);
        this._updateEffects(dt);
        this._sendHostSnapshots(dt);
        this._updateLiveHUDText();
        this._renderWorld();
        this._renderMaps();
      }
    } else if (this.state === 'lobby') {
      this.world.updateMetro(dt);
      const cx = this.world.osm ? 5650 : 4020;
      const cy = this.world.osm ? 3150 : 4450;
      this.cam.x = cx + Math.cos(now * 0.00018) * 650;
      this.cam.y = cy + Math.sin(now * 0.00018) * 650;
      this.cam.zoom = 0.72;
      this._renderWorld();
    } else {
      this._renderWorld();
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__hyderabadGame = new HyderabadGame();
});
