import { BossMusicTheme, DragonId, MapDef } from './types';

export type MapAmbienceId =
  | 'woodland_haunted'
  | 'volcanic_hell'
  | 'glacial_abyss'
  | 'swamp_blight'
  | 'crypt_deep_dark'
  | 'clockwork_forge'
  | 'desert_sands'
  | 'void_celestial';

export function resolveMapAmbience(mapDef: Pick<MapDef, 'id' | 'saga' | 'bossMusic' | 'riverStyle' | 'name'>): MapAmbienceId {
  const id = mapDef.id;
  const name = mapDef.name ?? '';
  if (
    id === 'tl2_mana_wastes' ||
    id === 'tl2_estherian_steppes' ||
    id === 'mc_end_barrens' ||
    (mapDef.saga === 'atlas_shaper' && /Atoll|Sunlit|Causeway|Promenade/i.test(name))
  ) {
    return 'desert_sands';
  }
  if (
    mapDef.saga === 'void' ||
    mapDef.saga === 'eternal_void' ||
    mapDef.saga === 'celestial_rift' ||
    id === 'mc_end_citadel' ||
    id === 'tl1_black_palace' ||
    id === 'tl3_netherim_spire'
  ) {
    return 'void_celestial';
  }
  if (id === 'mc_deep_dark' || id === 'tl1_crypt_depths' || id === 'mc_warped_forest' || id === 'tl3_cursed_docks') {
    return 'crypt_deep_dark';
  }
  if (mapDef.riverStyle === 'lava' || mapDef.bossMusic === 'volcanic' || mapDef.saga === 'nether_dominion') {
    return 'volcanic_hell';
  }
  if (mapDef.bossMusic === 'glacial' || mapDef.saga === 'abyssal_depths') {
    return 'glacial_abyss';
  }
  if (id === 'tl2_grunnheim_bog' || id === 'tl1_tumbling_caverns' || id === 'tl3_hyvid_caverns' || id === 'mc_lush_caves') {
    return 'swamp_blight';
  }
  if (
    id === 'tl1_ember_mines' ||
    id === 'tl1_dwarven_fortress' ||
    id === 'tl2_clockwork_core' ||
    id === 'mc_aether_skies' ||
    mapDef.bossMusic === 'clockwork'
  ) {
    return 'clockwork_forge';
  }
  return 'woodland_haunted';
}

const DRAGON_SFX_URLS: Record<string, string> = {
  abyssal_fire_charge: './sfx/abyssal_fire_charge.mp3',
  abyssal_abomination: './sfx/abyssal_abomination.mp3',
  inferno_solar_blaze: './sfx/inferno_solar_blaze.mp3',
  inferno_cinder_cataclysm: './sfx/inferno_cinder_cataclysm.mp3',
  nemesis_frost_torrent: './sfx/nemesis_frost_torrent.mp3',
  nemesis_maelstrom: './sfx/nemesis_maelstrom.mp3',
  void_ambience: './sfx/void_ambience.wav',
  chase_tension: './sfx/chase_tension.wav',
  boss_war_horn: './sfx/boss_war_horn.wav'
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
  private ambienceId: MapAmbienceId = 'woodland_haunted';
  private nightIntensity = 0;
  private brownNoiseBuf: AudioBuffer | null = null;
  private bedSrc: AudioBufferSourceNode | null = null;
  private bedFilter: BiquadFilterNode | null = null;
  private bedGain: GainNode | null = null;
  private spookyTimer: number | null = null;
  private dragonBuffers = new Map<string, AudioBuffer>();
  private dragonPeakOffsets = new Map<string, number>();
  private dragonLoading = new Map<string, Promise<AudioBuffer | null>>();
  private activeDragonSfx = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; panner?: StereoPannerNode; stopped: boolean }>();
  private lastRemoteSfxAt = new Map<string, number>();
  private voidAmbSrc: AudioBufferSourceNode | null = null;
  private voidAmbGain: GainNode | null = null;
  private lastChaseSfxAt = 0;
  private lastBossHornAt = 0;

  /** Compute headphone stereo pan (-1 left .. +1 right) & distance gain relative to local player. */
  static computeSpatial(srcX: number, srcY: number, listenerX: number, listenerY: number, maxDist = 780): { pan: number; gain: number } | null {
    const dx = srcX - listenerX;
    const dy = srcY - listenerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) return null;
    const pan = Math.max(-1, Math.min(1, dx / 260));
    const gain = Math.max(0.08, Math.pow(1 - dist / maxDist, 1.25));
    return { pan, gain };
  }

  private connectOutput(node: AudioNode, spatial?: { pan: number; gain: number }): GainNode | null {
    if (!this.ctx) return null;
    if (!spatial) {
      node.connect(this.ctx.destination);
      return null;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, Math.min(1.5, spatial.gain)), this.ctx.currentTime);
    node.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, spatial.pan)), this.ctx.currentTime);
      g.connect(p);
      p.connect(this.ctx.destination);
    } else {
      g.connect(this.ctx.destination);
    }
    return g;
  }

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

    // 4-second warm brown/pink noise loop for continuous spooky biome wind/drone bed
    const bLen = this.ctx.sampleRate * 4;
    const bBuf = this.ctx.createBuffer(1, bLen, this.ctx.sampleRate);
    const bData = bBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.032 * white) / 1.032;
      bData[i] = Math.max(-1, Math.min(1, last * 2.9));
    }
    this.brownNoiseBuf = bBuf;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.fadeOutAllDragonSfx(0.2);
      if (this.bedGain && this.ctx) {
        this.bedGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
    } else {
      this.updateAmbientBedParams();
    }
    return this.muted;
  }

  private preloadDragonSfx() {
    // Stagger background decode across idle ticks so unlocking audio never creates a frame hitch!
    const keys = Object.keys(DRAGON_SFX_URLS);
    keys.forEach((key, idx) => {
      setTimeout(() => { void this.loadDragonBuffer(key); }, 180 + idx * 160);
    });
  }

  /** Eagerly warm the 2 audio clips for a specific dragon when equipped or mounted. */
  warmDragonSfx(dragonId: DragonId) {
    const pair = DRAGON_SFX_MAP[dragonId];
    if (!pair) return;
    void this.loadDragonBuffer(pair[0]);
    void this.loadDragonBuffer(pair[1]);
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
        if (buf) {
          this.dragonBuffers.set(key, buf);
          // Analyze 50ms RMS windows across the clip to find where loud energy actually begins (skips silent/quiet intros!)
          try {
            const data = buf.getChannelData(0);
            const sr = buf.sampleRate || 44100;
            const win = Math.max(256, Math.floor(sr * 0.05));
            const maxScan = Math.min(data.length, Math.floor(sr * 12));
            let maxRms = 0;
            const rmsList: number[] = [];
            for (let i = 0; i + win <= maxScan; i += win) {
              let sum = 0;
              let samples = 0;
              for (let j = i; j < i + win; j += 16) { sum += data[j] * data[j]; samples++; }
              const rms = Math.sqrt(sum / Math.max(1, samples));
              rmsList.push(rms);
              if (rms > maxRms) maxRms = rms;
            }
            let peakOffset = 0;
            if (maxRms > 0.01) {
              const threshold = maxRms * 0.55;
              const hitIdx = rmsList.findIndex((r) => r >= threshold);
              if (hitIdx > 0) peakOffset = Math.max(0, hitIdx * 0.05 - 0.03);
            }
            this.dragonPeakOffsets.set(key, peakOffset);
          } catch {
            this.dragonPeakOffsets.set(key, 0);
          }
        }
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
    opts?: { volume?: number; fadeOutSec?: number; channelKey?: string; spatial?: { pan: number; gain: number } }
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
      const existingOffset = this.dragonPeakOffsets.get(key) ?? 0;
      const startOffset =
        key === 'inferno_solar_blaze'
          ? Math.min(Math.max(0, buf.duration - 0.5), existingOffset)
          : 0;
      const usableDur = Math.max(0.25, buf.duration - startOffset);

      if (slot === 1 && usableDur < durationSec) {
        src.loop = true;
        src.loopStart = startOffset;
        src.loopEnd = buf.duration;
      }
      const gain = this.ctx.createGain();
      const playDur = Math.max(
        0.35,
        slot === 1 ? durationSec : Math.min(usableDur, Math.max(durationSec, 2.2))
      );

      if (key === 'inferno_solar_blaze' && slot === 1) {
        // Start BIG immediately on skill cast, then decay smoothly down low synced with the breath duration!
        const peakVol = Math.min(1, vol * 1.18);
        const lowVol = Math.max(0.04, peakVol * 0.16);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakVol, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(peakVol * 0.55, now + Math.max(0.15, playDur * 0.35));
        gain.gain.exponentialRampToValueAtTime(lowVol, now + Math.max(0.25, playDur * 0.85));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
      } else {
        const fadeOut = Math.min(opts?.fadeOutSec ?? 0.75, playDur * 0.45);
        const holdEnd = Math.max(0.06, playDur - fadeOut);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.04);
        gain.gain.setValueAtTime(vol, now + holdEnd);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
      }

      src.connect(gain);
      let panner: StereoPannerNode | undefined;
      if (opts?.spatial && typeof this.ctx.createStereoPanner === 'function') {
        panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, opts.spatial.pan)), now);
        gain.connect(panner);
        panner.connect(this.ctx.destination);
      } else {
        gain.connect(this.ctx.destination);
      }

      const entry = { src, gain, panner, stopped: false };
      if (channelKey) this.activeDragonSfx.set(channelKey, entry);
      src.onended = () => {
        entry.stopped = true;
        if (channelKey && this.activeDragonSfx.get(channelKey) === entry) {
          this.activeDragonSfx.delete(channelKey);
        }
        try { src.disconnect(); gain.disconnect(); panner?.disconnect(); } catch { /* noop */ }
      };
      src.start(now, startOffset);
      src.stop(now + playDur + 0.03);
    };

    const existing = this.dragonBuffers.get(key);
    if (existing) {
      startBuffer(existing);
    } else {
      void this.loadDragonBuffer(key).then((buf) => {
        if (buf) startBuffer(buf);
        else this.playBossRoar(opts?.spatial);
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

  setMapAmbience(id: MapAmbienceId) {
    if (this.ambienceId === id && this.bedSrc) return;
    this.ambienceId = id;
    this.updateAmbientBedParams();
  }

  setNightIntensity(v: number) {
    const clamped = Math.max(0, Math.min(1, v));
    if (Math.abs(clamped - this.nightIntensity) < 0.08) return;
    this.nightIntensity = clamped;
    this.updateAmbientBedParams();
  }

  private redMoonActive = false;

  setRedMoonActive(active: boolean) {
    if (this.redMoonActive === active) return;
    this.redMoonActive = active;
    this.updateAmbientBedParams();
  }

  /** Deep ominous blood-bell toll & eerie tritone resonance when a Red Moon rises. */
  playRedMoonOmen() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freqs = [73.42, 103.83, 146.83]; // D2, G#2 (tritone), D3
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, now + 2.8);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(i === 0 ? 220 : 480, now);
      flt.frequency.exponentialRampToValueAtTime(110, now + 2.6);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.24 : 0.08, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.9);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 3.0);
    }
  }

  /** Sharp rising warning chime for dodgeable Red Moon lethal telegraphs. */
  playLethalTelegraphWarn() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.28);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  private getBedProfile(id: MapAmbienceId): { freq: number; q: number; type: BiquadFilterType; vol: number } {
    switch (id) {
      case 'volcanic_hell': return { freq: 145, q: 1.4, type: 'lowpass', vol: 0.095 };
      case 'glacial_abyss': return { freq: 520, q: 3.4, type: 'bandpass', vol: 0.072 };
      case 'swamp_blight': return { freq: 240, q: 2.2, type: 'bandpass', vol: 0.068 };
      case 'crypt_deep_dark': return { freq: 120, q: 1.8, type: 'lowpass', vol: 0.088 };
      case 'clockwork_forge': return { freq: 310, q: 2.5, type: 'bandpass', vol: 0.062 };
      case 'desert_sands': return { freq: 680, q: 2.9, type: 'bandpass', vol: 0.075 };
      case 'void_celestial': return { freq: 185, q: 3.0, type: 'lowpass', vol: 0.092 };
      default: return { freq: 360, q: 2.4, type: 'bandpass', vol: 0.058 };
    }
  }

  private updateAmbientBedParams() {
    if (!this.ctx || !this.bedFilter || !this.bedGain) return;
    const prof = this.getBedProfile(this.ambienceId);
    const now = this.ctx.currentTime;
    const nightBoost = 1 + this.nightIntensity * 0.45 + (this.redMoonActive ? 0.38 : 0);
    const targetVol = this.muted || this.bossTheme ? 0.0001 : prof.vol * nightBoost;
    this.bedFilter.type = prof.type;
    const freqScale = this.redMoonActive ? 0.62 : (1 - this.nightIntensity * 0.22);
    this.bedFilter.frequency.setTargetAtTime(prof.freq * freqScale, now, 0.7);
    this.bedFilter.Q.setTargetAtTime(prof.q + (this.redMoonActive ? 2.4 : 0), now, 0.5);
    this.bedGain.gain.setTargetAtTime(targetVol, now, 0.65);

    // Real seamless spooky stereo Void ambience WAV loop inside Void Sanctum!
    const wantVoidLoop = this.ambienceId === 'void_celestial' && !this.muted;
    if (wantVoidLoop) {
      this.ensureVoidAmbienceLoop();
      if (this.voidAmbGain) {
        this.voidAmbGain.gain.setTargetAtTime(this.bossTheme ? 0.22 : 0.42, now, 0.8);
      }
    } else if (this.voidAmbGain) {
      this.voidAmbGain.gain.setTargetAtTime(0.0001, now, 0.6);
    }
  }

  private ensureVoidAmbienceLoop() {
    if (!this.ctx || this.voidAmbSrc) return;
    const startLoop = (buf: AudioBuffer) => {
      if (!this.ctx || this.voidAmbSrc) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.voidAmbSrc = src;
      this.voidAmbGain = gain;
      const target = this.ambienceId === 'void_celestial' && !this.muted ? (this.bossTheme ? 0.22 : 0.42) : 0.0001;
      gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.8);
    };
    const cached = this.dragonBuffers.get('void_ambience');
    if (cached) startLoop(cached);
    else void this.loadDragonBuffer('void_ambience').then((b) => { if (b) startLoop(b); });
  }

  /** Plays scary stereo chase tension sting (heartbeat + bowed metal horror shriek) when a threat closes in. */
  playChaseTension(spatial?: { pan: number; gain: number }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastChaseSfxAt < 8500) return;
    this.lastChaseSfxAt = nowMs;
    const play = (buf: AudioBuffer) => {
      if (!this.ctx || this.muted) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      const v = spatial ? Math.max(0.18, Math.min(0.65, spatial.gain * 0.62)) : 0.42;
      g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      g.gain.linearRampToValueAtTime(v, this.ctx.currentTime + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + buf.duration);
      src.connect(g);
      this.connectOutput(g, spatial);
      src.start();
    };
    const cached = this.dragonBuffers.get('chase_tension');
    if (cached) play(cached);
    else void this.loadDragonBuffer('chase_tension').then((b) => { if (b) play(b); });
  }

  /** Plays deep cinematic war horn + sub-bass rumble when fighting any Boss, Elite Boss, Void Boss, or Ultra Boss! */
  playBossEngageHorn() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastBossHornAt < 9000) return;
    this.lastBossHornAt = nowMs;
    const play = (buf: AudioBuffer) => {
      if (!this.ctx || this.muted) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.55, this.ctx.currentTime + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + buf.duration);
      src.connect(g);
      g.connect(this.ctx.destination);
      src.start();
    };
    const cached = this.dragonBuffers.get('boss_war_horn');
    if (cached) play(cached);
    else void this.loadDragonBuffer('boss_war_horn').then((b) => { if (b) play(b); });
  }

  private triggerSpookyAmbienceCue() {
    if (this.muted || this.bossTheme || !this.ctx || this.ctx.state !== 'running') return;
    const n = 1 + this.nightIntensity * 0.35;
    switch (this.ambienceId) {
      case 'woodland_haunted': {
        const r = Math.random();
        if (r < 0.35) this.playSpookyCreak();
        else if (r < 0.68) {
          // Haunting distant hollow owl / dark wind chime
          this.tone(440, 392, 0.42, 'sine', 0.024 * n, 0, 900);
          this.tone(392, 330, 0.58, 'sine', 0.022 * n, 0.46, 850);
        } else {
          this.noiseBurst(1.1, 'bandpass', 620, 290, 0.03 * n, 4.2);
          this.tone(110, 103.8, 1.4, 'triangle', 0.028 * n, 0, 280);
        }
        break;
      }
      case 'volcanic_hell': {
        const r = Math.random();
        if (r < 0.45) {
          // Deep tectonic lava rumble
          this.noiseBurst(1.4, 'lowpass', 180, 68, 0.072 * n, 1.4);
          this.tone(58, 36, 1.2, 'sawtooth', 0.036 * n, 0, 140);
        } else if (r < 0.78) {
          // Magma bubble pop + steam hiss
          this.tone(120, 320, 0.14, 'sine', 0.035 * n);
          this.noiseBurst(0.55, 'highpass', 2400, 1100, 0.025 * n, 2.2, 0.08);
        } else {
          // Distant iron chains clank in cavern
          this.noiseBurst(0.18, 'bandpass', 2200, 880, 0.03 * n, 5.5);
          this.noiseBurst(0.22, 'bandpass', 1900, 740, 0.025 * n, 5.0, 0.24);
        }
        break;
      }
      case 'glacial_abyss': {
        const r = Math.random();
        if (r < 0.42) {
          // Howling arctic wind gust
          this.noiseBurst(1.5, 'bandpass', 1100, 380, 0.044 * n, 4.8);
          this.noiseBurst(1.1, 'bandpass', 680, 1450, 0.028 * n, 5.2, 0.35);
        } else if (r < 0.75) {
          // Deep groaning ice shelf crack
          this.tone(86, 52, 0.85, 'sawtooth', 0.038 * n, 0, 220);
          this.noiseBurst(0.28, 'highpass', 2800, 1200, 0.032 * n, 3.8, 0.12);
        } else {
          // Eerie crystalline frost chime
          this.tone(1174.6, 1140, 1.1, 'sine', 0.018 * n);
          this.tone(1760, 1710, 0.9, 'sine', 0.012 * n, 0.18);
        }
        break;
      }
      case 'swamp_blight': {
        const r = Math.random();
        if (r < 0.45) {
          // Hollow cavern drip
          this.tone(920, 460, 0.14, 'sine', 0.032 * n);
          this.tone(1180, 560, 0.12, 'sine', 0.022 * n, 0.38);
        } else if (r < 0.75) {
          // Bubbling toxic mire pop
          this.tone(140, 390, 0.16, 'triangle', 0.028 * n);
          this.noiseBurst(0.32, 'bandpass', 580, 260, 0.028 * n, 3.5, 0.05);
        } else {
          this.playWhisperStalker();
        }
        break;
      }
      case 'crypt_deep_dark': {
        const r = Math.random();
        if (r < 0.42) {
          // Unsettling low Sculk heartbeat thump!
          this.tone(62, 34, 0.24, 'sine', 0.082 * n);
          this.tone(54, 30, 0.28, 'sine', 0.064 * n, 0.28);
        } else if (r < 0.72) {
          // Rattling crypt iron chains + low resonant drone
          this.noiseBurst(0.36, 'bandpass', 2400, 920, 0.036 * n, 4.8);
          this.tone(73.4, 65.4, 1.25, 'triangle', 0.034 * n, 0, 200);
        } else {
          this.playGhostWail();
        }
        break;
      }
      case 'clockwork_forge': {
        const r = Math.random();
        if (r < 0.48) {
          // Heavy rhythmic brass gear tick-tock
          this.noiseBurst(0.05, 'bandpass', 1800, 900, 0.042 * n, 4.5);
          this.tone(240, 140, 0.08, 'square', 0.018 * n, 0, 820);
          this.noiseBurst(0.05, 'bandpass', 1500, 760, 0.034 * n, 4.5, 0.55);
        } else {
          // Pressurized steam valve hiss
          this.noiseBurst(0.75, 'highpass', 3100, 1400, 0.03 * n, 2.0);
          this.tone(110, 98, 0.9, 'sawtooth', 0.025 * n, 0, 260);
        }
        break;
      }
      case 'desert_sands': {
        const r = Math.random();
        if (r < 0.55) {
          // Whistling dry sandstorm sweep
          this.noiseBurst(1.6, 'bandpass', 1400, 520, 0.042 * n, 3.6);
        } else {
          // Haunting phrygian wind swell
          this.tone(261.63, 277.18, 1.2, 'triangle', 0.022 * n, 0, 620);
          this.tone(196, 185, 1.4, 'sine', 0.026 * n, 0.2, 480);
        }
        break;
      }
      case 'void_celestial': {
        const r = Math.random();
        if (r < 0.45) {
          // Deep eldritch sub-bass space hum + detuned dissonant choir
          this.tone(65.4, 58.3, 1.8, 'sawtooth', 0.036 * n, 0, 175);
          this.tone(233.1, 220, 1.6, 'sine', 0.022 * n, 0.12, 720);
          this.tone(246.9, 233.1, 1.5, 'triangle', 0.018 * n, 0.18, 680);
        } else {
          // Dimensional crackle swell
          this.noiseBurst(0.95, 'bandpass', 2200, 340, 0.038 * n, 4.4);
          this.tone(415.3, 277.2, 0.72, 'sine', 0.02 * n, 0.1);
        }
        break;
      }
    }
  }

  // Distinct Boss-Themed Fight Music per map type!
  setBossMusic(theme: BossMusicTheme | null) {
    if (this.bossTheme === theme) return;
    this.bossTheme = theme;
    this.bossStep = 0;
    if (this.bossTimer !== null) {
      window.clearInterval(this.bossTimer);
      this.bossTimer = null;
    }
    if (!theme) {
      this.updateAmbientBedParams();
      return;
    }
    this.updateAmbientBedParams();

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
    if (this.ctx && this.brownNoiseBuf && !this.bedSrc) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.brownNoiseBuf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.bedSrc = src;
      this.bedFilter = filter;
      this.bedGain = gain;
      this.updateAmbientBedParams();
    }
    if (this.spookyTimer === null) {
      this.spookyTimer = window.setInterval(() => {
        if (Math.random() < (0.62 + this.nightIntensity * 0.25)) {
          this.triggerSpookyAmbienceCue();
        }
      }, 3600);
    }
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
      osc.type = this.ambienceId === 'void_celestial' || this.ambienceId === 'crypt_deep_dark' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * (this.ambienceId === 'volcanic_hell' || this.ambienceId === 'crypt_deep_dark' ? 0.5 : 1), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.ambienceId === 'glacial_abyss' ? 920 : 540, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.015 + this.nightIntensity * 0.008, now + 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 3.3);
    }, 2800);
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol = 0.08, delay = 0, filterFreq?: number, spatial?: { pan: number; gain: number }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const outVol = spatial ? vol * Math.max(0.05, spatial.gain) : vol;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(outVol, now + Math.min(0.012, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, now);
      osc.connect(f);
      f.connect(gain);
    } else osc.connect(gain);
    this.connectOutput(gain, spatial ? { pan: spatial.pan, gain: 1 } : undefined);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noiseBurst(dur: number, filterType: BiquadFilterType, startFreq: number, endFreq: number, vol = 0.07, q = 1.8, delay = 0, spatial?: { pan: number; gain: number }) {
    if (this.muted || !this.ctx || !this.noiseBuf || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + dur);
    const outVol = spatial ? vol * Math.max(0.05, spatial.gain) : vol;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(outVol, now + Math.min(0.008, dur * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    this.connectOutput(gain, spatial ? { pan: spatial.pan, gain: 1 } : undefined);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playBow(spatial?: { pan: number; gain: number }) {
    const v = 0.93 + Math.random() * 0.14;
    this.noiseBurst(0.085, 'bandpass', 2800 * v, 620, 0.082, 2.4, 0, spatial);
    this.noiseBurst(0.055, 'highpass', 4200 * v, 1800, 0.036, 1.8, 0.012, spatial);
    this.tone(285 * v, 72, 0.13, 'triangle', 0.1, 0, 1100, spatial);
    this.tone(1320 * v, 440, 0.09, 'sine', 0.038, 0.006, undefined, spatial);
  }
  playHit(crit = false, spatial?: { pan: number; gain: number }) {
    const v = 0.9 + Math.random() * 0.18;
    if (crit) {
      this.noiseBurst(0.14, 'bandpass', 3600 * v, 840, 0.095, 1.6, 0, spatial);
      this.noiseBurst(0.09, 'lowpass', 720, 120, 0.09, 1.2, 0, spatial);
      this.tone(210 * v, 44, 0.19, 'sine', 0.125, 0, undefined, spatial);
      this.tone(1480 * v, 520, 0.18, 'sawtooth', 0.048, 0, 2400, spatial);
      this.tone(920 * v, 360, 0.14, 'triangle', 0.032, 0.04, 1600, spatial);
    } else {
      this.noiseBurst(0.068, 'lowpass', 1650 * v, 300, 0.058, 1.2, 0, spatial);
      this.tone(168 * v, 52, 0.095, 'triangle', 0.082, 0, 560, spatial);
    }
  }
  playArc(spatial?: { pan: number; gain: number }) {
    const v = 0.92 + Math.random() * 0.16;
    this.noiseBurst(0.16, 'highpass', 4200, 1100, 0.072, 2.2, 0, spatial);
    this.noiseBurst(0.22, 'bandpass', 1400, 420, 0.048, 3.0, 0.04, spatial);
    this.tone(1080 * v, 190, 0.19, 'sawtooth', 0.06, 0, 3000, spatial);
    this.tone(132, 42, 0.2, 'sine', 0.085, 0, undefined, spatial);
  }
  playDash(spatial?: { pan: number; gain: number }) {
    this.noiseBurst(0.24, 'bandpass', 380, 2600, 0.092, 2.2, 0, spatial);
    this.noiseBurst(0.18, 'highpass', 2200, 900, 0.038, 1.8, 0.04, spatial);
    this.tone(440, 88, 0.21, 'sine', 0.072, 0, undefined, spatial);
  }
  playRain(spatial?: { pan: number; gain: number }) {
    for (let i = 0; i < 5; i++) this.noiseBurst(0.12, 'bandpass', 2800 - i * 190, 580, 0.048, 2.8, i * 0.042, spatial);
    this.tone(210, 48, 0.26, 'triangle', 0.092, 0.04, undefined, spatial);
  }
  playFlask(spatial?: { pan: number; gain: number }) {
    this.noiseBurst(0.08, 'highpass', 3200, 1600, 0.028, 3.0, 0, spatial);
    this.tone(493.88, 739.99, 0.12, 'sine', 0.06, 0, undefined, spatial);
    this.tone(739.99, 1046.5, 0.15, 'sine', 0.05, 0.07, undefined, spatial);
  }
  // Modern, soft, refined UI & notification sounds (gentle harmonic sine chimes, zero harshness!)
  playClick() { this.tone(587.33, 523.25, 0.036, 'sine', 0.022); }
  playLoot(tier: 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem' | 'summon') {
    if (tier === 'summon') {
      this.tone(392.0, 392.0, 0.52, 'sine', 0.055);
      this.tone(587.33, 587.33, 0.55, 'sine', 0.05, 0.07);
      this.tone(783.99, 783.99, 0.62, 'sine', 0.045, 0.14);
    } else if (tier === 'unique') {
      this.tone(329.63, 329.63, 0.55, 'sine', 0.06);
      this.tone(493.88, 493.88, 0.58, 'sine', 0.055, 0.08);
      this.tone(659.25, 659.25, 0.72, 'sine', 0.055, 0.16);
    } else if (tier === 'rare') {
      this.tone(523.25, 523.25, 0.28, 'sine', 0.048);
      this.tone(659.25, 659.25, 0.36, 'sine', 0.042, 0.06);
    } else if (tier === 'currency' || tier === 'gem') {
      this.tone(659.25, 659.25, 0.20, 'sine', 0.038);
      this.tone(880.0, 880.0, 0.24, 'sine', 0.032, 0.05);
    } else if (tier === 'magic') this.tone(493.88, 587.33, 0.11, 'sine', 0.028);
  }
  playLevelUp() {
    this.tone(392.0, 392.0, 0.32, 'sine', 0.055, 0);
    this.tone(493.88, 493.88, 0.36, 'sine', 0.052, 0.09);
    this.tone(587.33, 587.33, 0.44, 'sine', 0.055, 0.18);
    this.tone(783.99, 783.99, 0.62, 'sine', 0.052, 0.27);
  }
  playBossRoar(spatial?: { pan: number; gain: number }) {
    this.noiseBurst(0.68, 'lowpass', 580, 96, 0.115, 1.6, 0, spatial);
    this.noiseBurst(0.45, 'bandpass', 1400, 320, 0.065, 2.6, 0.05, spatial);
    this.tone(112, 38, 0.72, 'sawtooth', 0.105, 0, 420, spatial);
    this.tone(56, 32, 0.85, 'sine', 0.085, 0.02, undefined, spatial);
  }
  playVaal(spatial?: { pan: number; gain: number }) {
    this.noiseBurst(0.42, 'bandpass', 560, 3600, 0.08, 2.0, 0, spatial);
    this.tone(160, 780, 0.52, 'sawtooth', 0.082, 0, 2400, spatial);
    this.tone(90, 44, 0.48, 'sine', 0.085, 0.05, undefined, spatial);
  }
  playVoidRift() {
    this.noiseBurst(0.88, 'bandpass', 1900, 160, 0.1, 3.4);
    this.tone(92, 42, 1.05, 'sawtooth', 0.095, 0, 380);
    this.tone(415.3, 277.18, 0.85, 'sine', 0.075, 0.12);
    this.tone(622.25, 311.13, 0.7, 'triangle', 0.04, 0.22, 1100);
  }
  playSummon(spatial?: { pan: number; gain: number }) {
    this.noiseBurst(0.32, 'bandpass', 880, 2600, 0.052, 2.2, 0, spatial);
    this.tone(261.63, 392.0, 0.4, 'triangle', 0.072, 0, undefined, spatial);
    this.tone(392.0, 587.33, 0.48, 'sine', 0.065, 0.08, undefined, spatial);
    this.tone(130.81, 196.0, 0.42, 'sine', 0.05, 0.04, undefined, spatial);
  }
  /** Play directional stereo SFX for another player's basic attack, skill, or cast (PC/Mobile headsets). */
  playRemoteSkillSfx(
    fromId: string,
    skillId: string,
    category: string,
    srcX: number,
    srcY: number,
    listenerX: number,
    listenerY: number,
    hasArcs: boolean,
    hasZones: boolean
  ) {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const spatial = SoundEngine.computeSpatial(srcX, srcY, listenerX, listenerY, 820);
    if (!spatial) return;
    const nowMs = performance.now();
    const prev = this.lastRemoteSfxAt.get(fromId) ?? 0;
    if (nowMs - prev < 75) return; // gentle anti-clip throttle per remote player
    this.lastRemoteSfxAt.set(fromId, nowMs);

    const s: { pan: number; gain: number } = { pan: spatial.pan, gain: spatial.gain * 0.78 };
    const id = skillId.toLowerCase();
    if (category === 'vaal' || id.includes('vaal') || id.includes('cataclysm') || id.includes('nova')) {
      this.playVaal(s);
    } else if (category === 'summon' || id.includes('summon') || id.includes('necro')) {
      this.playSummon(s);
    } else if (category === 'support' || id.includes('heal') || id.includes('ward') || id.includes('shield') || id.includes('blessing')) {
      this.playFlask(s);
    } else if (id.includes('dash') || id.includes('blink') || id.includes('leap') || id.includes('vault')) {
      this.playDash(s);
    } else if (hasArcs || category === 'spell' || id.includes('arc') || id.includes('bolt') || id.includes('beam') || id.includes('thunder') || id.includes('lightning')) {
      this.playArc(s);
    } else if (hasZones || category === 'aoe' || category === 'area' || id.includes('rain') || id.includes('storm') || id.includes('meteor')) {
      this.playRain(s);
    } else {
      this.playBow(s);
    }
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
