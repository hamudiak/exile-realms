import { MapId, VoiceHudSnapshot, VoiceMode, VoicePeerSnapshot, VoiceSignalPayload, VoiceStatePayload } from './types';

export interface VoiceHostBridge {
  getSelfId: () => string;
  getSelfName: () => string;
  getSelfMapId: () => MapId;
  getSelfPos: () => { x: number; y: number };
  getTeamId: () => string | null;
  isOnline: () => boolean;
  /** Returns all other players currently in the same server room (across all maps). */
  getRosterPeers: () => Array<{
    id: string;
    username: string;
    mapId: MapId;
    isTeammate: boolean;
    x?: number;
    y?: number;
    sameMap: boolean;
  }>;
  sendSignal: (payload: VoiceSignalPayload) => void;
  broadcastState: (payload: VoiceStatePayload) => void;
  onToast: (msg: string, cls?: string) => void;
  onSnapshot: (snap: VoiceHudSnapshot) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// PUBG-inspired slot badge palette tuned to Exile Realms dark-fantasy theme
const VOICE_SLOT_COLORS = [
  '#c9b842', // 1 - Antique Gold
  '#c26a32', // 2 - Ember Bronze
  '#3c85c9', // 3 - Sapphire Steel
  '#4e9e46', // 4 - Moss Emerald
  '#9b59b6', // 5 - Royal Amethyst
  '#1f9d8f', // 6 - Deep Teal
  '#c94a4a', // 7 - Crimson
  '#8c98a8'  // 8 - Silver Slate
];

const PREFS_KEY = 'exile_realms_voice_prefs_v1';

interface SavedVoicePrefs {
  hearMode?: VoiceMode;
  volumes?: Record<string, number>;
}

interface PeerRuntime {
  id: string;
  username: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  sourceNode: MediaStreamAudioSourceNode | null;
  gainNode: GainNode | null;
  pannerNode: StereoPannerNode | null;
  analyserNode: AnalyserNode | null;
  analyseBuf: Uint8Array<ArrayBuffer> | null;
  remoteStream: MediaStream | null;
  sender: RTCRtpSender | null;
  makingOffer: boolean;
  ignoreOffer: boolean;
  connected: boolean;
  speaking: boolean;
  remoteSpeakingHint: boolean;
  lastStateAt: number;
  hearMode: VoiceMode;
  speakMode: VoiceMode;
  teamId: string | null;
  mapId: MapId;
  micReady: boolean;
  effectiveGain: number;
  audible: boolean;
  iceRestartTimer: number | null;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class VoiceChatManager {
  hearMode: VoiceMode = 'all';
  speakMode: VoiceMode = 'off';
  micReady = false;
  micError: string | null = null;
  selfSpeaking = false;

  private bridge: VoiceHostBridge;
  private audioCtx: AudioContext | null = null;
  private localStream: MediaStream | null = null;
  private localTrack: MediaStreamTrack | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localAnalyseBuf: Uint8Array<ArrayBuffer> | null = null;
  private micRequestPromise: Promise<boolean> | null = null;

  private peers = new Map<string, PeerRuntime>();
  private peerStates = new Map<string, VoiceStatePayload>();
  private peerVolumes = new Map<string, number>();
  private audioContainer: HTMLDivElement | null = null;
  private tickTimer: number | null = null;
  private lastStateBroadcast = 0;
  private lastSnapshotEmit = 0;
  private lastSelfSpeakingBroadcast = false;
  private disposed = false;

  constructor(bridge: VoiceHostBridge) {
    this.bridge = bridge;
    this.loadPrefs();
    this.ensureAudioContainer();
    this.startLoop();
  }

  private loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as SavedVoicePrefs;
      if (p.hearMode === 'all' || p.hearMode === 'team' || p.hearMode === 'off') {
        this.hearMode = p.hearMode;
      }
      if (p.volumes && typeof p.volumes === 'object') {
        for (const [k, v] of Object.entries(p.volumes)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            this.peerVolumes.set(k, clamp(Math.round(v), 0, 100));
          }
        }
      }
    } catch { /* ignore */ }
  }

  private savePrefs() {
    try {
      const volumes: Record<string, number> = {};
      for (const [k, v] of this.peerVolumes.entries()) volumes[k] = v;
      localStorage.setItem(PREFS_KEY, JSON.stringify({ hearMode: this.hearMode, volumes }));
    } catch { /* ignore */ }
  }

  private ensureAudioContainer() {
    if (this.audioContainer || typeof document === 'undefined') return;
    const div = document.createElement('div');
    div.id = 'voice-audio-sinks';
    div.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0;';
    document.body.appendChild(div);
    this.audioContainer = div;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /** Must be called on user gesture (mode click) so mobile Safari/Chrome allow Web Audio & mic. */
  unlockAudio() {
    this.ensureAudioContext();
  }

  getPeerVolume(peerId: string): number {
    return this.peerVolumes.get(peerId) ?? 100;
  }

  setPeerVolume(peerId: string, volume: number) {
    const v = clamp(Math.round(volume), 0, 100);
    this.peerVolumes.set(peerId, v);
    this.savePrefs();
    this.applyRoutingNow();
    this.emitSnapshot(true);
  }

  isPeerSpeaking(peerId: string): boolean {
    if (peerId === '__local__') return this.selfSpeaking && this.speakMode !== 'off';
    const pr = this.peers.get(peerId);
    if (!pr) return false;
    return (pr.speaking || pr.remoteSpeakingHint) && pr.audible && pr.effectiveGain > 0.01;
  }

  getAudibleSpeakingIds(): Set<string> {
    const out = new Set<string>();
    if (this.selfSpeaking && this.speakMode !== 'off') out.add('__local__');
    for (const pr of this.peers.values()) {
      if ((pr.speaking || pr.remoteSpeakingHint) && pr.audible && pr.effectiveGain > 0.01) {
        out.add(pr.id);
      }
    }
    return out;
  }

  setHearMode(mode: VoiceMode) {
    this.unlockAudio();
    this.hearMode = mode;
    this.savePrefs();
    this.applyRoutingNow();
    this.broadcastLocalState(true);
    this.emitSnapshot(true);
    const label = mode === 'all' ? 'All (Team + Nearby Public)' : mode === 'team' ? 'Team Only (no public)' : 'Muted (Off)';
    this.bridge.onToast(`🔊 Voice Hearing: ${label}`);
  }

  async setSpeakMode(mode: VoiceMode): Promise<boolean> {
    this.unlockAudio();
    if (mode === 'off') {
      this.speakMode = 'off';
      this.selfSpeaking = false;
      if (this.localTrack) this.localTrack.enabled = false;
      this.syncAllOutgoingTracks();
      this.broadcastLocalState(true);
      this.emitSnapshot(true);
      this.bridge.onToast('🎤 Microphone Muted (Off)');
      return true;
    }

    const ok = await this.ensureMicrophone();
    if (!ok) {
      this.speakMode = 'off';
      this.syncAllOutgoingTracks();
      this.broadcastLocalState(true);
      this.emitSnapshot(true);
      return false;
    }

    this.speakMode = mode;
    if (this.localTrack) this.localTrack.enabled = true;
    this.syncAllOutgoingTracks();
    this.broadcastLocalState(true);
    this.emitSnapshot(true);
    const label = mode === 'all' ? 'All (Team + Nearby Public)' : 'Team Only (private)';
    this.bridge.onToast(`🎤 Mic Speaking: ${label}`, 'level');
    return true;
  }

  private async ensureMicrophone(): Promise<boolean> {
    if (this.localTrack && this.localTrack.readyState === 'live') {
      this.micReady = true;
      this.micError = null;
      return true;
    }
    if (this.micRequestPromise) return this.micRequestPromise;

    this.micRequestPromise = (async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.micError = 'Mic unsupported';
        this.micReady = false;
        this.bridge.onToast('Voice Chat microphone is not supported in this browser.');
        return false;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: false
        });
        const track = stream.getAudioTracks()[0] ?? null;
        if (!track) {
          this.micError = 'No mic device';
          this.micReady = false;
          return false;
        }
        this.localStream = stream;
        this.localTrack = track;
        this.micReady = true;
        this.micError = null;

        const ctx = this.ensureAudioContext();
        if (ctx) {
          try {
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            this.localAnalyser = analyser;
            this.localAnalyseBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          } catch { /* ignore */ }
        }
        this.syncAllOutgoingTracks();
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Permission denied';
        this.micError = msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')
          ? 'Mic blocked'
          : 'Mic unavailable';
        this.micReady = false;
        this.bridge.onToast(`🎤 ${this.micError} — allow microphone permission to speak.`);
        return false;
      } finally {
        this.micRequestPromise = null;
      }
    })();

    return this.micRequestPromise;
  }

  /** Should we send our microphone track to this remote peer? Enforces strict sender-side privacy! */
  private shouldSendToPeer(peerId: string): boolean {
    if (this.speakMode === 'off' || !this.localTrack || this.localTrack.readyState !== 'live') return false;
    const roster = this.bridge.getRosterPeers().find((r) => r.id === peerId);
    const st = this.peerStates.get(peerId);
    const myTeam = this.bridge.getTeamId();
    const isTeam = !!roster?.isTeammate || (!!myTeam && !!st?.teamId && st.teamId === myTeam);
    if (isTeam) return true; // Teammates always receive voice across all maps!
    if (this.speakMode === 'team') return false; // Strict privacy: never send audio to non-teammates!
    // Public speaking ('all'): only send to players on the same map
    const myMap = this.bridge.getSelfMapId();
    const peerMap = roster?.mapId ?? st?.mapId;
    return !!peerMap && peerMap === myMap;
  }

  private syncAllOutgoingTracks() {
    for (const pr of this.peers.values()) {
      this.syncOutgoingTrackForPeer(pr);
    }
  }

  private syncOutgoingTrackForPeer(pr: PeerRuntime) {
    if (!pr.sender) return;
    const wantTrack = this.shouldSendToPeer(pr.id) ? this.localTrack : null;
    try {
      if (pr.sender.track !== wantTrack) {
        pr.sender.replaceTrack(wantTrack).catch(() => {});
      }
    } catch { /* ignore */ }
  }

  /** Called when our team/map changes or server roster updates. */
  notifyContextChanged() {
    this.reconcilePeers();
    this.syncAllOutgoingTracks();
    this.applyRoutingNow();
    this.broadcastLocalState(true);
    this.emitSnapshot(true);
  }

  /** Called when switching servers or disconnecting. */
  clearAllPeers() {
    for (const id of Array.from(this.peers.keys())) this.destroyPeer(id);
    this.peerStates.clear();
    this.emitSnapshot(true);
  }

  dispose() {
    this.disposed = true;
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.clearAllPeers();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
      this.localTrack = null;
    }
    this.micReady = false;
    if (this.audioContainer) {
      this.audioContainer.remove();
      this.audioContainer = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  handleRemoteState(state: VoiceStatePayload) {
    const selfId = this.bridge.getSelfId();
    if (!state?.id || state.id === selfId) return;
    this.peerStates.set(state.id, state);
    const pr = this.peers.get(state.id);
    if (pr) {
      pr.username = state.username || pr.username;
      pr.hearMode = state.hearMode;
      pr.speakMode = state.speakMode;
      pr.teamId = state.teamId;
      pr.mapId = state.mapId;
      pr.micReady = state.micReady;
      pr.remoteSpeakingHint = !!state.speaking;
      pr.lastStateAt = performance.now();
      this.syncOutgoingTrackForPeer(pr);
    }
    this.applyRoutingNow();
    this.emitSnapshot(false);
  }

  async handleSignal(sig: VoiceSignalPayload) {
    const selfId = this.bridge.getSelfId();
    if (!sig || !selfId || sig.toId !== selfId || sig.fromId === selfId) return;
    const pr = this.getOrCreatePeer(sig.fromId, sig.fromName);
    const pc = pr.pc;
    const polite = selfId.localeCompare(sig.fromId) < 0;

    try {
      if (sig.kind === 'offer' && sig.sdp) {
        const offerCollision = pr.makingOffer || pc.signalingState !== 'stable';
        pr.ignoreOffer = !polite && offerCollision;
        if (pr.ignoreOffer) return;

        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        this.syncOutgoingTrackForPeer(pr);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          this.bridge.sendSignal({
            fromId: selfId,
            toId: sig.fromId,
            fromName: this.bridge.getSelfName(),
            kind: 'answer',
            sdp: pc.localDescription.toJSON()
          });
        }
      } else if (sig.kind === 'answer' && sig.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          this.syncOutgoingTrackForPeer(pr);
        }
      } else if (sig.kind === 'ice' && sig.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        } catch (err) {
          if (!pr.ignoreOffer) throw err;
        }
      }
    } catch {
      // Transient WebRTC negotiation collision; next state sync recovers cleanly
    }
  }

  private startLoop() {
    if (typeof window === 'undefined') return;
    this.tickTimer = window.setInterval(() => {
      if (this.disposed) return;
      this.reconcilePeers();
      this.sampleSpeakingLevels();
      this.applyRoutingNow();
      const now = performance.now();
      if (this.selfSpeaking !== this.lastSelfSpeakingBroadcast || now - this.lastStateBroadcast > 4500) {
        this.broadcastLocalState(false);
      }
      if (now - this.lastSnapshotEmit > 250) {
        this.emitSnapshot(false);
      }
    }, 100);
  }

  private broadcastLocalState(force: boolean) {
    if (!this.bridge.isOnline() || !this.bridge.getSelfId()) return;
    const now = performance.now();
    if (!force && now - this.lastStateBroadcast < 120 && this.selfSpeaking === this.lastSelfSpeakingBroadcast) return;
    this.lastStateBroadcast = now;
    this.lastSelfSpeakingBroadcast = this.selfSpeaking;
    this.bridge.broadcastState({
      id: this.bridge.getSelfId(),
      username: this.bridge.getSelfName(),
      hearMode: this.hearMode,
      speakMode: this.speakMode,
      teamId: this.bridge.getTeamId(),
      mapId: this.bridge.getSelfMapId(),
      micReady: this.micReady,
      speaking: this.selfSpeaking && this.speakMode !== 'off'
    });
  }

  private reconcilePeers() {
    if (!this.bridge.isOnline() || !this.bridge.getSelfId()) {
      if (this.peers.size > 0) this.clearAllPeers();
      return;
    }
    const roster = this.bridge.getRosterPeers();
    const keep = new Set<string>();
    const selfId = this.bridge.getSelfId();

    for (const r of roster) {
      if (!r.id || r.id === selfId) continue;
      keep.add(r.id);
      const pr = this.getOrCreatePeer(r.id, r.username);
      pr.username = r.username || pr.username;
      pr.mapId = r.mapId;
      this.syncOutgoingTrackForPeer(pr);
    }

    for (const existingId of Array.from(this.peers.keys())) {
      if (!keep.has(existingId)) {
        this.destroyPeer(existingId);
      }
    }
  }

  private getOrCreatePeer(peerId: string, username: string): PeerRuntime {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    this.ensureAudioContainer();
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', '');
    // Mute the DOM element so Chrome/Safari pull the WebRTC stream while Web Audio owns gain + panning!
    audioEl.muted = true;
    audioEl.volume = 0;
    this.audioContainer?.appendChild(audioEl);

    // Always reserve an audio transceiver so later enabling mic never requires full renegotiation!
    let sender: RTCRtpSender | null = null;
    try {
      const tr = pc.addTransceiver('audio', { direction: 'sendrecv' });
      sender = tr.sender;
    } catch { /* ignore */ }

    const st = this.peerStates.get(peerId);
    const pr: PeerRuntime = {
      id: peerId,
      username: username || st?.username || 'Exile',
      pc,
      audioEl,
      sourceNode: null,
      gainNode: null,
      pannerNode: null,
      analyserNode: null,
      analyseBuf: null,
      remoteStream: null,
      sender,
      makingOffer: false,
      ignoreOffer: false,
      connected: false,
      speaking: false,
      remoteSpeakingHint: !!st?.speaking,
      lastStateAt: performance.now(),
      hearMode: st?.hearMode ?? 'all',
      speakMode: st?.speakMode ?? 'off',
      teamId: st?.teamId ?? null,
      mapId: st?.mapId ?? this.bridge.getSelfMapId(),
      micReady: !!st?.micReady,
      effectiveGain: 0,
      audible: false,
      iceRestartTimer: null
    };

    const selfId = this.bridge.getSelfId();
    const isInitiator = selfId.localeCompare(peerId) < 0;

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      this.bridge.sendSignal({
        fromId: this.bridge.getSelfId(),
        toId: peerId,
        fromName: this.bridge.getSelfName(),
        kind: 'ice',
        candidate: ev.candidate.toJSON()
      });
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] ?? new MediaStream([ev.track]);
      pr.remoteStream = stream;
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});
      this.attachRemoteAudioGraph(pr, stream);
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      pr.connected = state === 'connected';
      if (state === 'failed' || state === 'disconnected') {
        if (pr.iceRestartTimer === null && isInitiator) {
          pr.iceRestartTimer = window.setTimeout(() => {
            pr.iceRestartTimer = null;
            if (this.peers.get(peerId) === pr && pc.signalingState === 'stable') {
              this.makeOffer(pr, true);
            }
          }, 2200);
        }
      }
      this.emitSnapshot(false);
    };

    this.peers.set(peerId, pr);
    this.syncOutgoingTrackForPeer(pr);

    // Deterministic offer initiator avoids glare; polite peer also handles collisions
    if (isInitiator) {
      window.setTimeout(() => {
        if (this.peers.get(peerId) === pr && pc.signalingState === 'stable') {
          this.makeOffer(pr, false);
        }
      }, 150);
    }

    return pr;
  }

  private async makeOffer(pr: PeerRuntime, iceRestart: boolean) {
    try {
      pr.makingOffer = true;
      const offer = await pr.pc.createOffer({ iceRestart });
      if (pr.pc.signalingState !== 'stable') return;
      await pr.pc.setLocalDescription(offer);
      if (pr.pc.localDescription) {
        this.bridge.sendSignal({
          fromId: this.bridge.getSelfId(),
          toId: pr.id,
          fromName: this.bridge.getSelfName(),
          kind: 'offer',
          sdp: pr.pc.localDescription.toJSON()
        });
      }
    } catch {
      /* ignore transient negotiation error */
    } finally {
      pr.makingOffer = false;
    }
  }

  private attachRemoteAudioGraph(pr: PeerRuntime, stream: MediaStream) {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      if (pr.sourceNode) pr.sourceNode.disconnect();
      if (pr.gainNode) pr.gainNode.disconnect();
      if (pr.pannerNode) pr.pannerNode.disconnect();
      if (pr.analyserNode) pr.analyserNode.disconnect();

      const src = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const panner = ctx.createStereoPanner();
      panner.pan.value = 0;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      src.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
      src.connect(analyser);

      pr.sourceNode = src;
      pr.gainNode = gain;
      pr.pannerNode = panner;
      pr.analyserNode = analyser;
      pr.analyseBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.applyRoutingNow();
    } catch { /* ignore */ }
  }

  private destroyPeer(peerId: string) {
    const pr = this.peers.get(peerId);
    if (!pr) return;
    this.peers.delete(peerId);
    if (pr.iceRestartTimer !== null) clearTimeout(pr.iceRestartTimer);
    try { pr.sourceNode?.disconnect(); } catch { /* ignore */ }
    try { pr.gainNode?.disconnect(); } catch { /* ignore */ }
    try { pr.pannerNode?.disconnect(); } catch { /* ignore */ }
    try { pr.analyserNode?.disconnect(); } catch { /* ignore */ }
    try { pr.pc.close(); } catch { /* ignore */ }
    pr.audioEl.srcObject = null;
    pr.audioEl.remove();
  }

  private sampleSpeakingLevels() {
    // Local microphone level
    if (this.localAnalyser && this.localAnalyseBuf && this.speakMode !== 'off' && this.localTrack?.enabled) {
      this.localAnalyser.getByteTimeDomainData(this.localAnalyseBuf);
      let sum = 0;
      for (let i = 0; i < this.localAnalyseBuf.length; i++) {
        const d = (this.localAnalyseBuf[i] - 128) / 128;
        sum += d * d;
      }
      const rms = Math.sqrt(sum / this.localAnalyseBuf.length);
      this.selfSpeaking = rms > 0.032;
    } else {
      this.selfSpeaking = false;
    }

    // Remote peer levels
    for (const pr of this.peers.values()) {
      if (pr.analyserNode && pr.analyseBuf) {
        pr.analyserNode.getByteTimeDomainData(pr.analyseBuf);
        let sum = 0;
        for (let i = 0; i < pr.analyseBuf.length; i++) {
          const d = (pr.analyseBuf[i] - 128) / 128;
          sum += d * d;
        }
        const rms = Math.sqrt(sum / pr.analyseBuf.length);
        pr.speaking = rms > 0.025;
      } else {
        pr.speaking = false;
      }
    }
  }

  /**
   * Core PUBG-style voice routing rules:
   * - Teammates: ALWAYS hear each other at full clarity (1.0), centered pan, NO distance or map barrier
   *   (as long as listener hearMode !== 'off' and talker speakMode !== 'off').
   * - Non-teammates (Public):
   *   - Audible ONLY when listener hearMode === 'all', talker speakMode === 'all', and SAME MAP.
   *   - Distance falloff: close (<=180px) = 1.0, on-screen (180..520px) = 1.0→0.36,
   *     away/off-screen (520..1400px) = 0.36→0.10, far (1400..2200px) = 0.10→0.04, >2200px = 0.
   *   - Stereo panning toward the speaker for headset awareness.
   * - Mixed Mode works cleanly automatically:
   *   - Hear='all', Speak='team' → hears everyone (team full + public proximity), sends ONLY to team!
   * - Multiplied by the per-player draggable volume slider (0..100%).
   */
  private applyRoutingNow() {
    const myPos = this.bridge.getSelfPos();
    const myMap = this.bridge.getSelfMapId();
    const myTeam = this.bridge.getTeamId();
    const rosterMap = new Map(this.bridge.getRosterPeers().map((r) => [r.id, r]));
    const ctx = this.audioCtx;

    for (const pr of this.peers.values()) {
      const r = rosterMap.get(pr.id);
      const isTeammate = !!r?.isTeammate || (!!myTeam && !!pr.teamId && pr.teamId === myTeam);
      const peerMap = r?.mapId ?? pr.mapId;
      const sameMap = peerMap === myMap;
      const volMult = this.getPeerVolume(pr.id) / 100;

      let baseGain = 0;
      let pan = 0;
      let audible = false;

      if (this.hearMode === 'off' || pr.speakMode === 'off') {
        baseGain = 0;
        audible = false;
      } else if (isTeammate) {
        // TEAM RULE: clear full voice across ANY distance and ANY map!
        baseGain = 1.0;
        pan = 0;
        audible = true;
      } else if (this.hearMode === 'all' && pr.speakMode === 'all' && sameMap) {
        // PUBLIC PROXIMITY RULE: close loud, away/off-screen quieter!
        const px = r?.x;
        const py = r?.y;
        if (typeof px === 'number' && typeof py === 'number') {
          const dist = Math.hypot(px - myPos.x, py - myPos.y);
          if (dist <= 180) baseGain = 1.0;
          else if (dist <= 520) baseGain = 1.0 - ((dist - 180) / 340) * 0.64;
          else if (dist <= 1400) baseGain = 0.36 - ((dist - 520) / 880) * 0.26;
          else if (dist <= 2200) baseGain = 0.10 - ((dist - 1400) / 800) * 0.06;
          else baseGain = 0;
          pan = clamp((px - myPos.x) / 480, -1, 1) * 0.72;
        } else {
          // Position packet hasn't arrived yet — faint off-screen floor
          baseGain = 0.14;
          pan = 0;
        }
        audible = baseGain > 0.005;
      }

      const finalGain = clamp(baseGain * volMult, 0, 1);
      pr.audible = audible;
      pr.effectiveGain = finalGain;

      if (ctx && pr.gainNode) {
        pr.gainNode.gain.setTargetAtTime(finalGain, ctx.currentTime, 0.045);
      }
      if (ctx && pr.pannerNode) {
        pr.pannerNode.pan.setTargetAtTime(pan, ctx.currentTime, 0.045);
      }
    }
  }

  getSnapshot(): VoiceHudSnapshot {
    const myPos = this.bridge.getSelfPos();
    const myMap = this.bridge.getSelfMapId();
    const myTeam = this.bridge.getTeamId();
    const roster = this.bridge.getRosterPeers();

    // Sort teammates first, then closest public players on same map, then other players
    const ordered = [...roster].sort((a, b) => {
      if (a.isTeammate !== b.isTeammate) return a.isTeammate ? -1 : 1;
      if (a.sameMap !== b.sameMap) return a.sameMap ? -1 : 1;
      const da = typeof a.x === 'number' && typeof a.y === 'number' ? Math.hypot(a.x - myPos.x, a.y - myPos.y) : 99999;
      const db = typeof b.x === 'number' && typeof b.y === 'number' ? Math.hypot(b.x - myPos.x, b.y - myPos.y) : 99999;
      return da - db || a.id.localeCompare(b.id);
    });

    const peers: VoicePeerSnapshot[] = ordered.map((r, i) => {
      const pr = this.peers.get(r.id);
      const st = this.peerStates.get(r.id);
      const dist = typeof r.x === 'number' && typeof r.y === 'number'
        ? Math.hypot(r.x - myPos.x, r.y - myPos.y)
        : 99999;
      const isTeam = r.isTeammate || (!!myTeam && !!(pr?.teamId ?? st?.teamId) && (pr?.teamId ?? st?.teamId) === myTeam);
      return {
        id: r.id,
        username: r.username,
        slotNumber: i + 1,
        slotColor: VOICE_SLOT_COLORS[i % VOICE_SLOT_COLORS.length],
        isTeammate: isTeam,
        sameMap: r.mapId === myMap,
        distancePx: dist,
        hearMode: pr?.hearMode ?? st?.hearMode ?? 'all',
        speakMode: pr?.speakMode ?? st?.speakMode ?? 'off',
        volume: this.getPeerVolume(r.id),
        speaking: !!pr && (pr.speaking || pr.remoteSpeakingHint) && pr.audible && pr.effectiveGain > 0.01,
        connected: !!pr?.connected,
        audible: !!pr?.audible,
        effectiveGain: pr?.effectiveGain ?? 0,
        mapId: r.mapId
      };
    });

    return {
      hearMode: this.hearMode,
      speakMode: this.speakMode,
      micReady: this.micReady,
      micError: this.micError,
      selfSpeaking: this.selfSpeaking && this.speakMode !== 'off',
      peers
    };
  }

  private emitSnapshot(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastSnapshotEmit < 160) return;
    this.lastSnapshotEmit = now;
    this.bridge.onSnapshot(this.getSnapshot());
  }
}
