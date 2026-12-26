import { BossMusicTheme, DragonId } from './types';

const DRAGON_SFX_URLS: Record<string, string> = {
  abyssal_fire_charge: './sfx/abyssal_fire_charge.mp3',
  abyssal_abomination: './sfx/abyssal_abomination.mp3',
  inferno_solar_blaze: './sfx/inferno_solar_blaze.mp3',
  inferno_cinder_cataclysm: './sfx/inferno_cinder_cataclysm.mp3',
  nemesis_frost_torrent: './sfx/nemesis_frost_torrent.mp3',
  nemesis_maelstrom: './sfx/nemesis_maelstrom.mp3'
};

const DRAGON_SFX_MAP: Record<DragonId, [string, string]> = {
  abyssal_drake: ['abyssal_fire_charge', 'abyssal_abomination'],
  inferno_dragon: ['inferno_solar_blaze', 'inferno_cinder_cataclysm'],
  nemesis_dragon: ['nemesis_frost_torrent', 'nemesis_maelstrom']
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private ambientTimer: number | null = null;
  private bossTimer: number | null = null;
  private bossTheme: BossMusicTheme | null = null;
  private bossStep = 0;
  private scale: 'dorian' | 'phrygian' | 'lydian' = 'dorian';
  private chordStep = 0;
  private dragonBuffers = new Map<string, AudioBuffer>();
  private dragonLoading = new Map<string, Promise<AudioBuffer | null>>();
  private activeDragonSfx = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; stopped: boolean }>();

  isMuted(): boolean { return this.muted; }

  unlock() {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.startAmbient();
    this.preloadDragonSfx();
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.fadeOutAllDragonSfx(0.2);
    return this.muted;
  }

  private preloadDragonSfx() {
    for (const key of Object.keys(DRAGON_SFX_URLS)) {
      void this.loadDragonBuffer(key);
    }
  }

  private loadDragonBuffer(key: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return Promise.resolve(null);
    const cached = this.dragonBuffers.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = this.dragonLoading.get(key);
    if (pending) return pending;
    const url = DRAGON_SFX_URLS[key];
    if (!url) return Promise.resolve(null);
    const p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((ab) => (this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) this.dragonBuffers.set(key, buf);
        this.dragonLoading.delete(key);
        return buf;
      })
      .catch(() => {
        this.dragonLoading.delete(key);
        return null;
      });
    this.dragonLoading.set(key, p);
    return p;
  }

  playDragonSkillSfx(
    dragonId: DragonId,
    slot: 1 | 2,
    durationSec: number,
    opts?: { volume?: number; fadeOutSec?: number; channelKey?: string }
  ) {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const key = DRAGON_SFX_MAP[dragonId][slot - 1];
    const channelKey = opts?.channelKey;
    const vol = Math.max(0.02, Math.min(1, opts?.volume ?? 0.8));
    if (channelKey) this.fadeOutDragonSkillSfx(channelKey, 0.14);

    const startBuffer = (buf: AudioBuffer) => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      if (slot === 1 && buf.duration < durationSec) {
        src.loop = true;
      }
      const gain = this.ctx.createGain();
      const playDur = Math.max(
        0.35,
        slot === 1 ? durationSec : Math.min(buf.duration, Math.max(durationSec, 2.2))
      );
      const fadeOut = Math.min(opts?.fadeOutSec ?? 0.75, playDur * 0.45);
      const holdEnd = Math.max(0.06, playDur - fadeOut);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.04);
      gain.gain.setValueAtTime(vol, now + holdEnd);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);

      src.connect(gain);
      gain.connect(this.ctx.destination);

      const entry = { src, gain, stopped: false };
      if (channelKey) this.activeDragonSfx.set(channelKey, entry);
      src.onended = () => {
        entry.stopped = true;
        if (channelKey && this.activeDragonSfx.get(channelKey) === entry) {
          this.activeDragonSfx.delete(channelKey);
        }
        try { src.disconnect(); gain.disconnect(); } catch { /* noop */ }
      };
      src.start(now);
      src.stop(now + playDur + 0.03);
    };

    const existing = this.dragonBuffers.get(key);
    if (existing) {
      startBuffer(existing);
    } else {
      void this.loadDragonBuffer(key).then((buf) => {
        if (buf) startBuffer(buf);
        else this.playBossRoar();
      });
    }
  }

  fadeOutDragonSkillSfx(channelKey = 'local_breath', fadeSec = 0.42) {
    const entry = this.activeDragonSfx.get(channelKey);
    if (!entry || entry.stopped || !this.ctx) return;
    entry.stopped = true;
    this.activeDragonSfx.delete(channelKey);
    const now = this.ctx.currentTime;
    const dur = Math.max(0.05, fadeSec);
    try {
      const curVal = Math.max(0.0001, entry.gain.gain.value);
      entry.gain.gain.cancelScheduledValues(now);
      entry.gain.gain.setValueAtTime(curVal, now);
      entry.gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      entry.src.stop(now + dur + 0.03);
    } catch {
      /* already stopped */
    }
  }

  fadeOutAllDragonSfx(fadeSec = 0.3) {
    for (const key of Array.from(this.activeDragonSfx.keys())) {
      this.fadeOutDragonSkillSfx(key, fadeSec);
    }
  }

  setScale(scale: 'dorian' | 'phrygian' | 'lydian') { this.scale = scale; }

  // Distinct Boss-Themed Fight Music per map type!
  setBossMusic(theme: BossMusicTheme | null) {
    if (this.bossTheme === theme) return;
    this.bossTheme = theme;
    this.bossStep = 0;
    if (this.bossTimer !== null) {
      window.clearInterval(this.bossTimer);
      this.bossTimer = null;
    }
    if (!theme) return;

    const tracks: Record<BossMusicTheme, { bpmMs: number; bass: number[]; lead: number[]; wave: OscillatorType }> = {
      woodland: {
        bpmMs: 240,
        bass: [110, 110, 130.8, 110, 98, 98, 110, 146.8],
        lead: [440, 0, 523.2, 493.8, 440, 392, 440, 587.3],
        wave: 'triangle'
      },
      volcanic: {
        bpmMs: 205,
        bass: [82.4, 82.4, 87.3, 82.4, 73.4, 82.4, 98, 87.3],
        lead: [329.6, 349.2, 0, 329.6, 261.6, 293.6, 329.6, 0],
        wave: 'sawtooth'
      },
      glacial: {
        bpmMs: 230,
        bass: [130.8, 130.8, 116.5, 116.5, 98, 110, 130.8, 146.8],
        lead: [523.2, 659.2, 587.3, 523.2, 466.1, 523.2, 698.4, 0],
        wave: 'triangle'
      },
      clockwork: {
        bpmMs: 190,
        bass: [110, 164.8, 110, 146.8, 110, 164.8, 130.8, 123.4],
        lead: [440, 0, 659.2, 587.3, 523.2, 493.8, 440, 329.6],
        wave: 'square'
      },
      void: {
        bpmMs: 215,
        bass: [73.4, 73.4, 77.7, 69.3, 73.4, 110, 103.8, 73.4],
        lead: [293.6, 415.3, 0, 349.2, 311.1, 293.6, 466.1, 0],
        wave: 'sawtooth'
      },
      heroic: {
        bpmMs: 200,
        bass: [146.8, 146.8, 174.6, 174.6, 130.8, 130.8, 110, 146.8],
        lead: [587.3, 659.2, 698.4, 880, 698.4, 659.2, 587.3, 523.2],
        wave: 'triangle'
      }
    };

    const tr = tracks[theme];
    this.bossTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.bossTheme) return;
      const i = this.bossStep % tr.bass.length;
      const bf = tr.bass[i];
      const lf = tr.lead[i];
      this.tone(bf, bf * 0.96, 0.21, 'sawtooth', 0.042, 0, 420);
      if (lf > 0) this.tone(lf, lf, 0.19, tr.wave, 0.026, 0, 1600);
      if (this.bossStep % 2 === 0) {
        this.noiseBurst(0.06, 'lowpass', 240, 80, 0.055, 1.0);
        this.tone(95, 42, 0.12, 'sine', 0.06);
      } else {
        this.noiseBurst(0.04, 'highpass', 3200, 1800, 0.022, 1.8);
      }
      this.bossStep += 1;
    }, tr.bpmMs);
  }

  private startAmbient() {
    if (this.ambientTimer !== null) return;
    this.ambientTimer = window.setInterval(() => {
      if (this.muted || this.bossTheme || !this.ctx || this.ctx.state !== 'running') return;
      const pools = {
        dorian: [146.83, 174.61, 220.0, 261.63, 293.66, 329.63, 392.0],
        phrygian: [130.81, 138.59, 164.81, 196.0, 220.0, 261.63],
        lydian: [174.61, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0]
      };
      const notes = pools[this.scale];
      const f = notes[this.chordStep % notes.length];
      this.chordStep += this.chordStep % 3 === 0 ? 2 : 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.018, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 3.1);
    }, 2600);
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol = 0.08, delay = 0, filterFreq?: number) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, now);
      osc.connect(f);
      f.connect(gain);
    } else osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noiseBurst(dur: number, filterType: BiquadFilterType, startFreq: number, endFreq: number, vol = 0.07, q = 1.8, delay = 0) {
    if (this.muted || !this.ctx || !this.noiseBuf || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.008, dur * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playBow() {
    const v = 0.94 + Math.random() * 0.12;
    this.noiseBurst(0.065, 'bandpass', 2400 * v, 650, 0.075, 2.2);
    this.tone(240 * v, 78, 0.11, 'triangle', 0.095, 0, 900);
    this.tone(1180 * v, 420, 0.08, 'sine', 0.032, 0.005);
  }
  playHit(crit = false) {
    const v = 0.92 + Math.random() * 0.16;
    if (crit) {
      this.noiseBurst(0.11, 'bandpass', 3200 * v, 900, 0.085, 1.5);
      this.tone(185 * v, 48, 0.16, 'sine', 0.11);
      this.tone(1320 * v, 580, 0.13, 'sawtooth', 0.04, 0, 2200);
    } else {
      this.noiseBurst(0.055, 'lowpass', 1400 * v, 320, 0.05, 1.0);
      this.tone(150 * v, 55, 0.085, 'triangle', 0.075, 0, 500);
    }
  }
  playArc() {
    const v = 0.94 + Math.random() * 0.12;
    this.noiseBurst(0.14, 'highpass', 3600, 1200, 0.065, 2.0);
    this.tone(980 * v, 210, 0.17, 'sawtooth', 0.055, 0, 2800);
    this.tone(120, 46, 0.15, 'sine', 0.075);
  }
  playDash() {
    this.noiseBurst(0.22, 'bandpass', 420, 2200, 0.085, 2.4);
    this.tone(420, 95, 0.19, 'sine', 0.065);
  }
  playRain() {
    for (let i = 0; i < 4; i++) this.noiseBurst(0.11, 'bandpass', 2600 - i * 180, 620, 0.045, 2.8, i * 0.045);
    this.tone(190, 52, 0.22, 'triangle', 0.085, 0.05);
  }
  playFlask() { this.tone(480, 680, 0.1, 'sine', 0.055); this.tone(680, 980, 0.12, 'sine', 0.045, 0.07); }
  playClick() { this.tone(660, 480, 0.04, 'triangle', 0.032); }
  playLoot(tier: 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem' | 'summon') {
    if (tier === 'summon') {
      this.tone(293.66, 293.66, 0.65, 'triangle', 0.09);
      this.tone(440, 440, 0.6, 'sine', 0.08, 0.08);
      this.tone(659.25, 659.25, 0.65, 'sine', 0.08, 0.16);
    } else if (tier === 'unique') {
      this.tone(196, 196, 0.65, 'triangle', 0.1);
      this.tone(587.33, 587.33, 0.55, 'sine', 0.08, 0.06);
      this.tone(880, 880, 0.7, 'sine', 0.08, 0.14);
    } else if (tier === 'rare') {
      this.tone(523.25, 523.25, 0.28, 'triangle', 0.075);
      this.tone(783.99, 783.99, 0.35, 'sine', 0.065, 0.06);
    } else if (tier === 'currency' || tier === 'gem') {
      this.tone(659.25, 659.25, 0.2, 'sine', 0.055);
      this.tone(987.77, 987.77, 0.24, 'sine', 0.045, 0.05);
    } else if (tier === 'magic') this.tone(520, 620, 0.11, 'sine', 0.04);
  }
  playLevelUp() {
    this.tone(293.66, 293.66, 0.28, 'triangle', 0.085, 0);
    this.tone(440, 440, 0.32, 'triangle', 0.085, 0.1);
    this.tone(587.33, 587.33, 0.42, 'sine', 0.085, 0.2);
    this.tone(880, 880, 0.55, 'sine', 0.085, 0.32);
  }
  playBossRoar() {
    this.noiseBurst(0.5, 'lowpass', 580, 120, 0.095, 1.5);
    this.tone(110, 42, 0.58, 'sawtooth', 0.095, 0, 420);
  }
  playVaal() {
    this.noiseBurst(0.35, 'bandpass', 600, 3200, 0.07, 2.0);
    this.tone(180, 740, 0.45, 'sawtooth', 0.075, 0, 2200);
  }
  playVoidRift() {
    this.noiseBurst(0.75, 'bandpass', 1800, 180, 0.09, 3.2);
    this.tone(92, 46, 0.9, 'sawtooth', 0.09, 0, 380);
    this.tone(415.3, 277.18, 0.75, 'sine', 0.07, 0.12);
  }
  playSummon() {
    this.noiseBurst(0.28, 'bandpass', 900, 2400, 0.045, 2.2);
    this.tone(261.63, 392.0, 0.35, 'triangle', 0.065, 0);
    this.tone(392.0, 587.33, 0.4, 'sine', 0.06, 0.08);
  }
  playSpookyCreak() {
    // Hollow wood/stone groan + eerie minor-second whisper when AFK ambush awakens
    this.noiseBurst(0.65, 'bandpass', 320, 140, 0.085, 4.5);
    this.tone(92, 64, 0.85, 'sawtooth', 0.065, 0, 290);
    this.tone(98, 69, 0.8, 'triangle', 0.05, 0.06, 260);
    this.noiseBurst(0.55, 'highpass', 1800, 820, 0.032, 2.4);
  }
  playHorrorShriek() {
    // Dissonant tritone shriek + deep sub-rumble + metallic scrape for Stage 2 Lethal AFK monster
    this.noiseBurst(0.85, 'lowpass', 340, 72, 0.12, 1.8);
    this.tone(74, 38, 1.0, 'sawtooth', 0.11, 0, 240);
    this.tone(523.25, 233.08, 0.72, 'sawtooth', 0.075, 0.03, 1800);
    this.tone(740.0, 311.13, 0.65, 'square', 0.045, 0.08, 2200);
    this.noiseBurst(0.65, 'bandpass', 2400, 620, 0.07, 5.2);
  }
  playRootsErupt(retract = false) {
    if (retract) {
      this.noiseBurst(0.45, 'lowpass', 480, 120, 0.055, 1.6);
      this.tone(130, 58, 0.42, 'triangle', 0.045, 0, 260);
      return;
    }
    this.noiseBurst(0.6, 'lowpass', 220, 640, 0.1, 1.4);
    this.noiseBurst(0.5, 'bandpass', 1200, 340, 0.06, 3.0);
    this.tone(68, 118, 0.48, 'sawtooth', 0.08, 0, 320);
  }
  playGhostWail() {
    // Haunting hollow sine + triangle wavering glide layered with airy whisper noise
    this.noiseBurst(0.95, 'bandpass', 1500, 720, 0.045, 5.2);
    this.tone(580, 310, 0.9, 'sine', 0.065, 0, 1200);
    this.tone(605, 325, 0.85, 'triangle', 0.048, 0.06, 1100);
    this.tone(440, 260, 0.72, 'sine', 0.036, 0.24, 900);
  }
  playReaperToll() {
    // Ominous deep funeral bell toll + inharmonic metallic ring + sub-bass shudder
    this.tone(110, 108, 1.35, 'triangle', 0.095, 0, 420);
    this.tone(262, 256, 1.1, 'sine', 0.052, 0.01);
    this.tone(415, 405, 0.85, 'sine', 0.034, 0.015);
    this.tone(55, 44, 1.25, 'sawtooth', 0.08, 0, 150);
    this.noiseBurst(0.45, 'lowpass', 300, 90, 0.075, 1.8);
  }
  playMawSnap() {
    // Sharp bone-jaw snap crunch for Abyssal Maws & Giant Chest Boss
    this.noiseBurst(0.18, 'lowpass', 920, 140, 0.12, 1.6);
    this.noiseBurst(0.22, 'bandpass', 2100, 480, 0.09, 3.8, 0.02);
    this.tone(140, 48, 0.28, 'sawtooth', 0.11, 0, 360);
  }
  playJumpscareScreech() {
    // Sudden dissonant tritone screech + metallic blast + sub-bass chest slam
    this.noiseBurst(0.58, 'bandpass', 2900, 480, 0.16, 2.2);
    this.noiseBurst(0.42, 'lowpass', 380, 55, 0.16, 1.5);
    this.tone(74, 34, 0.65, 'sawtooth', 0.14, 0, 220);
    this.tone(622.25, 293.66, 0.5, 'sawtooth', 0.1, 0.01, 2400);
    this.tone(880, 392, 0.45, 'square', 0.065, 0.02, 2600);
  }
  playWhisperStalker() {
    // Eerie descending airy whispers warning something is hunting you in the wilds
    this.noiseBurst(1.15, 'bandpass', 1800, 620, 0.048, 6.0);
    this.noiseBurst(0.85, 'highpass', 2600, 1200, 0.032, 3.2, 0.15);
    this.tone(330, 247, 0.9, 'sine', 0.032, 0, 900);
    this.tone(311, 233, 0.95, 'triangle', 0.026, 0.14, 800);
  }
  playMirrorShatter() {
    // Cascading crystalline glass shards + deep demonic growl
    for (let i = 0; i < 6; i++) {
      const freq = 3800 - i * 320 + Math.random() * 450;
      this.noiseBurst(0.09 + i * 0.015, 'highpass', freq, 1400, 0.085, 3.2, i * 0.032);
    }
    this.tone(112, 42, 0.68, 'sawtooth', 0.12, 0.08, 320);
  }
  playStatueScrape() {
    // Heavy grinding stone-on-stone rumble when a Weeping Statue shifts behind you
    this.noiseBurst(0.42, 'bandpass', 420, 160, 0.11, 3.6);
    this.tone(78, 52, 0.38, 'triangle', 0.095, 0, 220);
    this.noiseBurst(0.28, 'lowpass', 240, 80, 0.09, 2.0, 0.05);
  }
}
