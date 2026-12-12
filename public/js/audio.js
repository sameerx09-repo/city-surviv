// Zero-dependency Web Audio Synthesizer for Hyderabad Surviv SFX

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.45;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = m;
  }

  _noiseBuffer(duration = 0.25) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  playShot(weaponId, distFactor = 1) {
    if (this.muted || !this.ctx || distFactor <= 0.04) return;
    const now = this.ctx.currentTime;
    const vol = this.volume * Math.min(1, distFactor);

    if (weaponId === 'fists') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
      gain.gain.setValueAtTime(vol * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
      return;
    }

    const dur = weaponId === 'sniper' ? 0.34 : weaponId === 'shotgun' ? 0.26 : 0.12;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      weaponId === 'sniper' ? 420 :
      weaponId === 'shotgun' ? 320 :
      weaponId === 'smg' ? 1100 : 720;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);

    const gain = this.ctx.createGain();
    const punch = weaponId === 'sniper' ? 1.15 : weaponId === 'shotgun' ? 1.05 : 0.65;
    gain.gain.setValueAtTime(vol * punch, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);

    // Low thump for shotgun/sniper/AK
    if (weaponId === 'sniper' || weaponId === 'shotgun' || weaponId === 'ak47' || weaponId === 'lmg') {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(weaponId === 'sniper' ? 160 : 120, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.14);
      og.gain.setValueAtTime(vol * 0.6, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  playHit(isKill = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isKill ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isKill ? 680 : 960, now);
    if (isKill) osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    gain.gain.setValueAtTime(this.volume * (isKill ? 0.55 : 0.3), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.18 : 0.05));
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isKill ? 0.19 : 0.06));
  }

  playCrateBreak(distFactor = 1) {
    if (this.muted || !this.ctx || distFactor <= 0.05) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.volume * 0.7 * distFactor, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.18);
  }

  playExplosion(distFactor = 1) {
    if (this.muted || !this.ctx || distFactor <= 0.03) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.65);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(45, now + 0.65);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.volume * 1.4 * Math.min(1, distFactor), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.65);
  }

  // Crisp sonar ping when locating friends in multiplayer
  playPing() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1320].forEach((freq, idx) => {
      const start = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(this.volume * 0.42, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  // Iconic Indian Auto-Rickshaw "Pee-Peeep!" horn!
  playAutoHorn() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.16].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'square';
      const dur = i === 0 ? 0.11 : 0.22;
      osc.frequency.setValueAtTime(440, now + offset);
      osc2.frequency.setValueAtTime(554, now + offset);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, now + offset);
      gain.gain.setValueAtTime(this.volume * 0.25, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(this.ctx.destination);
      osc.start(now + offset);
      osc2.start(now + offset);
      osc.stop(now + offset + dur);
      osc2.stop(now + offset + dur);
    });
  }

  playPickup() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.08);
    gain.gain.setValueAtTime(this.volume * 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playHeal() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523, 659, 784].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(this.volume * 0.26, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.16);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.17);
    });
  }

  playThrow() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
    gain.gain.setValueAtTime(this.volume * 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

export const sound = new SoundEngine();
