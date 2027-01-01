import { RealtimeChannel } from '@supabase/supabase-js';
import { TEAM_COLORS } from './mapCatalog';
import { supabase } from './supabase';
import { BossAttackFxPayload, CharacterClass, ChatMessagePayload, CurrencyType, DragonId, EnemyBatchSyncTuple, EnemyHitSyncPayload, EnemyKillSyncPayload, EnemyRespawnSyncPayload, EquipmentItem, MapId, PlayerAfflictionPayload, PlayerPlatform, RemotePlayer, RemoteSkillFxPayload, RemoteSummonSnapshot, ServerPlayerInfo, ServerWorldState, SharedLootPayload, SocialRequest, TeamMemberVitals, TeamSupportPayload, TradeOffer, UltraBossSpawnPayload, VoiceSignalPayload, VoiceStatePayload, WorldEventSyncPayload } from './types';

export interface NetCallbacks {
  onToast: (msg: string, cls?: string) => void;
  onPvpHitReceived: (fromId: string, fromName: string, damage: number, mutual: boolean) => void;
  onBossHitReceived: (bossName: string, damage: number, affliction?: PlayerAfflictionPayload) => void;
  onEnemyFlagWarning: (fromId: string, fromName: string, teamFlagged: boolean) => void;
  onSocialRequest: (req: SocialRequest) => void;
  onFriendAccepted: (peerId: string, peerName: string) => void;
  onTeamJoined: (teamId: string, teamColor: string) => void;
  onTeamDismissed: () => void;
  onTeamLeaderChanged: (leaderId: string, leaderName: string, isMe: boolean) => void;
  onAllyAccepted: (peerId: string, peerName: string) => void;
  onVoidPortalSpawned: (data: { x: number; y: number; remaining: number; sourceMapId: MapId; openedBy: string }) => void;
  onChatReceived: (msg: ChatMessagePayload) => void;
  onTeamSupportReceived: (payload: TeamSupportPayload) => void;
  onRemoteSkillFx: (fx: RemoteSkillFxPayload) => void;
  onTradeStart: (tradeId: string, partnerId: string, partnerName: string) => void;
  onTradeUpdate: (tradeId: string, offer: TradeOffer) => void;
  onTradeCancel: (tradeId: string, byId: string, duringCountdown: boolean) => void;
  onBossDropSpawn: (data: {
    x: number;
    y: number;
    level: number;
    ownerId: string;
    ownerTeamId: string | null;
    ownerName: string;
    isBoss: boolean;
    items: EquipmentItem[];
    cryptonAmount?: number;
  }) => void;
  onShardSynced: (info: { mapId: MapId; shardId: number; peerCount: number; isRelogin: boolean }) => void;
  onWorldStateDelta: (delta: { openedPropId?: number; shrineReadyAt?: number; slainBossId?: number; bossDefeated?: boolean; bossPortalX?: number; bossPortalY?: number }) => void;
  onEnemyHitReceived: (data: EnemyHitSyncPayload) => void;
  onEnemyKillReceived: (data: EnemyKillSyncPayload) => void;
  onEnemyRespawnReceived: (data: EnemyRespawnSyncPayload) => void;
  onUltraBossSpawnReceived: (data: UltraBossSpawnPayload) => void;
  onEnemyBatchReceived: (tuples: EnemyBatchSyncTuple[]) => void;
  onBossAttackFxReceived: (fx: BossAttackFxPayload) => void;
  onWorldEventReceived: (ev: WorldEventSyncPayload) => void;
  onSharedLootSpawned: (loot: SharedLootPayload) => void;
  onSharedLootClaimed: (syncId: string, byId: string) => void;
  onRemoteSummonsReceived: (snap: RemoteSummonSnapshot) => void;
  onWorldStateSyncReceived: (state: ServerWorldState) => void;
  onVoiceSignal?: (sig: VoiceSignalPayload) => void;
  onVoiceState?: (st: VoiceStatePayload) => void;
  getLocalWorldState: () => ServerWorldState;
  isMapHost: () => boolean;
  onStateChange: () => void;
}

export class NetManager {
  userId = '';
  username = 'Guest';
  online = false;

  currentMap: MapId = 'verdant_expanse';
  currentShard = 1;
  channel: RealtimeChannel | null = null;
  remotePlayers = new Map<string, RemotePlayer>();
  remoteSummons = new Map<string, RemoteSummonSnapshot['units']>();
  private lastBatchSent = 0;
  private lastSummonsSent = 0;
  private syncedFromPeers = false;

  // Social / PvP / Team state (session-scoped for Ally & Enemy flags!)
  friends = new Set<string>();
  allies = new Set<string>(); // Mutual allies: cannot hurt or flag each other this session
  flaggedByMe = new Set<string>(); // Bold solid red outline (until target dies)
  flaggedMe = new Set<string>(); // Flashing red outline warning
  teamId: string | null = null;
  teamColor: string | null = null;
  teamLeaderId: string | null = null;
  teamChannel: RealtimeChannel | null = null;
  globalChatChannel: RealtimeChannel | null = null;
  serverChannel: RealtimeChannel | null = null;
  serverRoster = new Map<string, ServerPlayerInfo>();
  platform: PlayerPlatform = 'pc';
  characterClass: CharacterClass = 'damage_dealer';
  teamMembers = new Map<string, { id: string; username: string }>();
  teamVitals = new Map<string, Omit<TeamMemberVitals, 'isLeader' | 'isSelf'>>();
  private pendingTeamLeaveTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private lastSend = 0;
  private lastTeamVitalsSend = 0;
  private cb: NetCallbacks;

  constructor(cb: NetCallbacks) {
    this.cb = cb;
  }

  setIdentity(uid: string, username: string) {
    this.userId = uid;
    this.username = username;
    this.online = !!uid;
    if (this.online) void this.joinGlobalChat();
  }

  setGuestIdentity(guestId: string, connectPublic = true) {
    this.userId = `guest_${guestId}`;
    this.username = `Guest ${guestId}`;
    this.online = connectPublic;
    void this.joinGlobalChat();
  }

  setMeta(platform: PlayerPlatform, characterClass: CharacterClass) {
    this.platform = platform;
    this.characterClass = characterClass;
  }

  async joinServerChannel(serverId: number, mapId: MapId, level: number) {
    if (!this.userId) return;
    await this.leaveServerChannel();
    const ch = supabase.channel(`server:${serverId}`, {
      config: { presence: { key: this.userId } }
    });

    const syncRoster = () => {
      if (this.serverChannel !== ch) return;
      const state = ch.presenceState() as Record<string, Array<{
        id?: string; username?: string; level?: number; mapId?: MapId;
        platform?: PlayerPlatform; characterClass?: CharacterClass; teamColor?: string | null;
      }>>;
      const next = new Map<string, ServerPlayerInfo>();
      for (const [key, metas] of Object.entries(state)) {
        const m = metas?.[0];
        const pid = m?.id || key;
        if (!pid) continue;
        next.set(pid, {
          id: pid,
          username: m?.username || 'Exile',
          level: m?.level || 1,
          mapId: m?.mapId || 'verdant_expanse',
          platform: m?.platform === 'mobile' ? 'mobile' : 'pc',
          characterClass: m?.characterClass === 'support' ? 'support' : 'damage_dealer',
          teamColor: m?.teamColor ?? null
        });
      }
      this.serverRoster = next;
      this.cb.onStateChange();
    };

    ch.on('presence', { event: 'sync' }, syncRoster);
    ch.on('presence', { event: 'join' }, syncRoster);
    ch.on('presence', { event: 'leave' }, syncRoster);

    // Server-wide WebRTC Voice Chat signaling & state (works across all maps & cross-play!)
    ch.on('broadcast', { event: 'voice_signal' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || payload.fromId === this.userId) return;
      this.cb.onVoiceSignal?.(payload as VoiceSignalPayload);
    });
    ch.on('broadcast', { event: 'voice_state' }, ({ payload }) => {
      if (!payload || !payload.id || payload.id === this.userId) return;
      this.cb.onVoiceState?.(payload as VoiceStatePayload);
    });

    this.serverChannel = ch;
    await ch.subscribe((status) => {
      if (status === 'SUBSCRIBED' && this.serverChannel === ch) {
        ch.track({
          id: this.userId,
          username: this.username,
          level,
          mapId,
          platform: this.platform,
          characterClass: this.characterClass,
          teamColor: this.teamColor
        }).catch(() => {});
      }
    });
  }

  updateServerPresence(mapId: MapId, level: number) {
    if (!this.serverChannel || !this.userId) return;
    this.serverChannel.track({
      id: this.userId,
      username: this.username,
      level,
      mapId,
      platform: this.platform,
      characterClass: this.characterClass,
      teamColor: this.teamColor
    }).catch(() => {});
  }

  broadcastVoiceSignal(payload: VoiceSignalPayload) {
    if (!this.userId) return;
    if (this.serverChannel) {
      this.serverChannel.send({ type: 'broadcast', event: 'voice_signal', payload }).catch(() => {});
    } else if (this.teamChannel) {
      this.teamChannel.send({ type: 'broadcast', event: 'voice_signal', payload }).catch(() => {});
    }
  }

  broadcastVoiceState(payload: VoiceStatePayload) {
    if (!this.userId) return;
    if (this.serverChannel) {
      this.serverChannel.send({ type: 'broadcast', event: 'voice_state', payload }).catch(() => {});
    }
    if (this.teamChannel) {
      this.teamChannel.send({ type: 'broadcast', event: 'voice_state', payload }).catch(() => {});
    }
  }

  async leaveServerChannel() {
    const ch = this.serverChannel;
    this.serverChannel = null;
    this.serverRoster.clear();
    if (!ch) return;
    try { await ch.untrack(); } catch { /* ignore */ }
    try { await supabase.removeChannel(ch); } catch { /* ignore */ }
  }

  async joinGlobalChat() {
    if (this.globalChatChannel) return;
    const ch = supabase.channel('global:chat', {
      config: { broadcast: { self: false } }
    });
    ch.on('broadcast', { event: 'chat' }, ({ payload }) => {
      if (!payload || typeof payload.text !== 'string' || !payload.text.trim()) return;
      if (payload.senderId === this.userId) return;
      this.cb.onChatReceived(payload as ChatMessagePayload);
    });

    ch.on('broadcast', { event: 'skill_fx' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onRemoteSkillFx(payload as RemoteSkillFxPayload);
    });

    ch.on('broadcast', { event: 'team_support' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      if (!this.teamId || payload.teamId !== this.teamId) return;
      this.cb.onTeamSupportReceived(payload as TeamSupportPayload);
    });

    ch.on('broadcast', { event: 'voice_signal' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || payload.fromId === this.userId) return;
      this.cb.onVoiceSignal?.(payload as VoiceSignalPayload);
    });
    ch.on('broadcast', { event: 'voice_state' }, ({ payload }) => {
      if (!payload || !payload.id || payload.id === this.userId) return;
      this.cb.onVoiceState?.(payload as VoiceStatePayload);
    });
    this.globalChatChannel = ch;
    await ch.subscribe();
  }

  async leaveGlobalChat() {
    const ch = this.globalChatChannel;
    this.globalChatChannel = null;
    if (!ch) return;
    try { await supabase.removeChannel(ch); } catch { /* ignore */ }
  }

  broadcastChat(msg: ChatMessagePayload) {
    if (this.globalChatChannel) {
      this.globalChatChannel.send({ type: 'broadcast', event: 'chat', payload: msg }).catch(() => {});
      return;
    }
    if (msg.kind === 'quick' && this.channel) {
      this.channel.send({ type: 'broadcast', event: 'chat', payload: msg }).catch(() => {});
    }
  }

  clearSessionRelations() {
    this.allies.clear();
    this.flaggedByMe.clear();
    this.flaggedMe.clear();
    void this.teardownTeamChannel(true);
    void this.leaveServerChannel();
    void this.leaveGlobalChat();
    this.teamId = null;
    this.teamColor = null;
    this.teamLeaderId = null;
    this.teamMembers.clear();
    this.teamVitals.clear();
  }

  private clearPendingTeamTimers() {
    for (const t of this.pendingTeamLeaveTimers.values()) clearTimeout(t);
    this.pendingTeamLeaveTimers.clear();
  }

  private async teardownTeamChannel(untrack: boolean) {
    this.clearPendingTeamTimers();
    const ch = this.teamChannel;
    this.teamChannel = null;
    if (!ch) return;
    if (untrack) {
      try { await ch.untrack(); } catch { /* ignore */ }
    }
    try { await supabase.removeChannel(ch); } catch { /* ignore */ }
  }

  isTeamLeader(): boolean {
    return !!this.teamId && this.teamLeaderId === this.userId;
  }

  getTeamLeaderName(): string {
    if (!this.teamId || !this.teamLeaderId) return '';
    if (this.teamLeaderId === this.userId) return this.username;
    return (
      this.teamMembers.get(this.teamLeaderId)?.username ||
      this.remotePlayers.get(this.teamLeaderId)?.username ||
      'Leader'
    );
  }

  getTeamMembers(): string[] {
    if (!this.teamId) return [this.userId];
    const ids = new Set<string>([this.userId]);
    for (const id of this.teamMembers.keys()) ids.add(id);
    if (ids.size === 1) {
      for (const p of this.remotePlayers.values()) {
        if (p.teamId === this.teamId) ids.add(p.id);
      }
    }
    return Array.from(ids);
  }

  async joinTeamChannel(teamId: string, teamColor: string, leaderId: string, leaderName?: string) {
    if (!this.online) return;
    if (this.teamId === teamId && this.teamChannel) {
      if (leaderId) this.teamLeaderId = leaderId;
      this.teamColor = teamColor;
      this.teamMembers.set(this.userId, { id: this.userId, username: this.username });
      if (leaderId && leaderId !== this.userId && leaderName) {
        this.teamMembers.set(leaderId, { id: leaderId, username: leaderName });
      }
      this.cb.onStateChange();
      return;
    }

    await this.teardownTeamChannel(true);
    this.teamId = teamId;
    this.teamColor = teamColor;
    this.teamLeaderId = leaderId;
    this.teamMembers.clear();
    this.teamMembers.set(this.userId, { id: this.userId, username: this.username });
    if (leaderId && leaderId !== this.userId) {
      this.teamMembers.set(leaderId, { id: leaderId, username: leaderName || 'Leader' });
    }

    const ch = supabase.channel(`team:${teamId}`, {
      config: { broadcast: { self: false }, presence: { key: this.userId } }
    });

    const syncFromPresence = () => {
      if (this.teamChannel !== ch) return;
      const state = ch.presenceState() as Record<string, Array<{ id?: string; username?: string; leaderId?: string }>>;
      let updated = false;
      for (const [key, metas] of Object.entries(state)) {
        const meta = metas?.[0];
        const mid = meta?.id || key;
        if (!mid) continue;
        const pending = this.pendingTeamLeaveTimers.get(mid);
        if (pending) {
          clearTimeout(pending);
          this.pendingTeamLeaveTimers.delete(mid);
        }
        if (!this.teamMembers.has(mid)) {
          this.teamMembers.set(mid, {
            id: mid,
            username: meta?.username || this.remotePlayers.get(mid)?.username || 'Teammate'
          });
          updated = true;
        }
      }
      this.teamMembers.set(this.userId, { id: this.userId, username: this.username });
      if (updated) this.cb.onStateChange();
    };

    ch.on('presence', { event: 'sync' }, syncFromPresence);
    ch.on('presence', { event: 'join' }, syncFromPresence);
    ch.on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
      if (this.teamChannel !== ch) return;
      const meta = (leftPresences as Array<{ id?: string }>)?.[0];
      const departedId = meta?.id || key;
      if (!departedId || departedId === this.userId) return;
      const existing = this.pendingTeamLeaveTimers.get(departedId);
      if (existing) clearTimeout(existing);
      // Debounce briefly so a clean team_leave broadcast (with random newLeaderId) wins!
      const t = setTimeout(() => {
        this.pendingTeamLeaveTimers.delete(departedId);
        if (this.teamChannel !== ch) return;
        this.handleTeamMemberDeparted(departedId, false);
      }, 180);
      this.pendingTeamLeaveTimers.set(departedId, t);
    });

    ch.on('broadcast', { event: 'team_leave' }, ({ payload }) => {
      if (this.teamChannel !== ch || !payload?.memberId) return;
      const departedId: string = payload.memberId;
      const pending = this.pendingTeamLeaveTimers.get(departedId);
      if (pending) {
        clearTimeout(pending);
        this.pendingTeamLeaveTimers.delete(departedId);
      }
      const hadMember = this.teamMembers.delete(departedId);
      this.teamMembers.set(this.userId, { id: this.userId, username: this.username });
      const remaining = Array.from(this.teamMembers.values());
      if (remaining.length <= 1) {
        if (hadMember || departedId === this.teamLeaderId) {
          this.dismissTeamLocal();
        }
        return;
      }
      if (payload.newLeaderId) {
        const leaderChanged = this.teamLeaderId !== payload.newLeaderId;
        this.teamLeaderId = payload.newLeaderId;
        const leaderName =
          payload.newLeaderName ||
          this.teamMembers.get(payload.newLeaderId)?.username ||
          (payload.newLeaderId === this.userId ? this.username : 'Teammate');
        if (leaderChanged) {
          this.cb.onTeamLeaderChanged(payload.newLeaderId, leaderName, payload.newLeaderId === this.userId);
        }
        this.cb.onStateChange();
      } else {
        this.handleTeamMemberDeparted(departedId, false, true);
      }
    });

    ch.on('broadcast', { event: 'team_leader' }, ({ payload }) => {
      if (this.teamChannel !== ch || !payload?.leaderId) return;
      if (this.teamLeaderId === payload.leaderId) return;
      this.teamLeaderId = payload.leaderId;
      const leaderName =
        payload.leaderName ||
        this.teamMembers.get(payload.leaderId)?.username ||
        (payload.leaderId === this.userId ? this.username : 'Teammate');
      this.cb.onTeamLeaderChanged(payload.leaderId, leaderName, payload.leaderId === this.userId);
      this.cb.onStateChange();
    });

    ch.on('broadcast', { event: 'team_support' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      if (!this.teamId || payload.teamId !== this.teamId) return;
      this.cb.onTeamSupportReceived(payload as TeamSupportPayload);
    });

    ch.on('broadcast', { event: 'voice_signal' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || payload.fromId === this.userId) return;
      this.cb.onVoiceSignal?.(payload as VoiceSignalPayload);
    });
    ch.on('broadcast', { event: 'voice_state' }, ({ payload }) => {
      if (!payload || !payload.id || payload.id === this.userId) return;
      this.cb.onVoiceState?.(payload as VoiceStatePayload);
    });

    ch.on('broadcast', { event: 'team_vitals' }, ({ payload }) => {
      if (!payload || !payload.id || payload.id === this.userId) return;
      if (!this.teamId || payload.teamId !== this.teamId) return;
      this.teamVitals.set(payload.id, {
        id: payload.id,
        username: payload.username || this.teamMembers.get(payload.id)?.username || 'Teammate',
        level: payload.level || 1,
        hp: Math.max(0, Math.round(payload.hp ?? 0)),
        maxHp: Math.max(1, Math.round(payload.maxHp ?? 100)),
        mana: Math.max(0, Math.round(payload.mana ?? 0)),
        maxMana: Math.max(1, Math.round(payload.maxMana ?? 60)),
        shield: Math.max(0, Math.round(payload.shield ?? 0)),
        characterClass: payload.characterClass === 'support' ? 'support' : 'damage_dealer',
        mapId: payload.mapId || 'verdant_expanse',
        alive: payload.alive !== false
      });
    });

    this.teamChannel = ch;
    await ch.subscribe((status) => {
      if (status === 'SUBSCRIBED' && this.teamChannel === ch) {
        ch.track({
          id: this.userId,
          username: this.username,
          teamColor: this.teamColor,
          leaderId: this.teamLeaderId
        }).catch(() => {});
      }
    });
    this.cb.onStateChange();
  }

  private dismissTeamLocal() {
    void this.teardownTeamChannel(true);
    this.teamId = null;
    this.teamColor = null;
    this.teamLeaderId = null;
    this.teamMembers.clear();
    this.teamVitals.clear();
    this.cb.onTeamDismissed();
    this.cb.onStateChange();
  }

  private handleTeamMemberDeparted(departedId: string, alreadyHandledLeader: boolean, alreadyRemoved = false) {
    if (!this.teamId || departedId === this.userId) return;
    if (!alreadyRemoved && !this.teamMembers.has(departedId) && departedId !== this.teamLeaderId) return;
    this.teamMembers.delete(departedId);
    this.teamVitals.delete(departedId);
    this.teamMembers.set(this.userId, { id: this.userId, username: this.username });
    const remaining = Array.from(this.teamMembers.values());
    if (remaining.length <= 1) {
      this.dismissTeamLocal();
      return;
    }
    if (departedId === this.teamLeaderId && !alreadyHandledLeader && remaining.length >= 2) {
      // Deterministic pseudo-random choice across remaining members so all clients agree!
      const sorted = [...remaining].sort((a, b) => a.id.localeCompare(b.id));
      const seedStr = `${this.teamId}:${departedId}`;
      let hash = 2166136261;
      for (let i = 0; i < seedStr.length; i++) {
        hash ^= seedStr.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const next = sorted[(hash >>> 0) % sorted.length];
      this.teamLeaderId = next.id;
      this.cb.onTeamLeaderChanged(next.id, next.username, next.id === this.userId);
    }
    this.cb.onStateChange();
  }

  async leaveTeam(disconnecting = false) {
    if (!this.teamId) return;
    const ch = this.teamChannel;
    const wasLeader = this.isTeamLeader();
    const remaining = Array.from(this.teamMembers.values()).filter((m) => m.id !== this.userId);
    let newLeaderId: string | undefined;
    let newLeaderName: string | undefined;
    if (wasLeader && remaining.length >= 2) {
      const picked = remaining[Math.floor(Math.random() * remaining.length)];
      newLeaderId = picked.id;
      newLeaderName = picked.username;
    }
    if (ch) {
      try {
        await ch.send({
          type: 'broadcast',
          event: 'team_leave',
          payload: {
            memberId: this.userId,
            memberName: this.username,
            newLeaderId,
            newLeaderName,
            disconnecting
          }
        });
      } catch { /* ignore */ }
    }
    await this.teardownTeamChannel(true);
    this.teamId = null;
    this.teamColor = null;
    this.teamLeaderId = null;
    this.teamMembers.clear();
    this.teamVitals.clear();
    if (!disconnecting) this.cb.onToast('You left the team.');
    this.cb.onStateChange();
  }

  pickUniqueTeamColor(): string {
    const used = new Set<string>();
    for (const p of this.remotePlayers.values()) {
      if (p.teamColor) used.add(p.teamColor);
    }
    if (this.teamColor) used.add(this.teamColor);
    return TEAM_COLORS.find((c) => !used.has(c)) ?? TEAM_COLORS[Math.floor(Math.random() * TEAM_COLORS.length)];
  }

  isEnemyTarget(targetId: string): boolean {
    if (this.allies.has(targetId)) return false;
    const p = this.remotePlayers.get(targetId);
    if (this.teamId && p?.teamId === this.teamId) return false;
    return this.flaggedByMe.has(targetId);
  }

  isMutualEnemy(targetId: string): boolean {
    return this.flaggedByMe.has(targetId) && this.flaggedMe.has(targetId);
  }

  async leaveChannel() {
    if (!this.channel) return;
    const ch = this.channel;
    this.channel = null;
    try {
      this.remotePlayers.clear();
      this.remoteSummons.clear();
      await ch.send({ type: 'broadcast', event: 'leave', payload: { id: this.userId } });
      await ch.untrack();
    } catch { /* ignore */ }
    try {
      await supabase.removeChannel(ch);
    } catch { /* ignore */ }
  }

  async joinMap(mapId: MapId, shardId = 1, isRelogin = false) {
    if (!this.online) return;
    await this.leaveChannel();
    this.currentMap = mapId;
    this.currentShard = shardId;
    this.remotePlayers.clear();
    this.remoteSummons.clear();
    this.syncedFromPeers = false;

    const ch = supabase.channel(`map:${mapId}:shard:${shardId}`, {
      config: { broadcast: { self: false }, presence: { key: this.userId } }
    });

    ch.on('broadcast', { event: 'pos' }, ({ payload }) => {
      if (!payload || payload.id === this.userId) return;
      const now = performance.now();
      const existing = this.remotePlayers.get(payload.id);
      if (existing) {
        existing.targetX = payload.x;
        existing.targetY = payload.y;
        existing.facing = payload.facing;
        existing.moving = payload.moving;
        existing.hp = payload.hp;
        existing.maxHp = payload.maxHp;
        existing.mana = payload.mana ?? existing.mana;
        existing.maxMana = payload.maxMana ?? existing.maxMana;
        existing.shield = payload.shield ?? existing.shield;
        existing.level = payload.level;
        existing.teamId = payload.teamId ?? null;
        existing.teamColor = payload.teamColor ?? null;
        existing.pvpProtected = !!payload.pvpProtected;
        existing.alive = payload.alive !== false;
        existing.platform = payload.platform === 'mobile' ? 'mobile' : 'pc';
        existing.characterClass = payload.characterClass === 'support' ? 'support' : 'damage_dealer';
        existing.mountedDragonId = payload.mountedDragonId ?? null;
        existing.mountLevel = payload.mountLevel ?? 1;
        existing.moveAngle = typeof payload.moveAngle === 'number' ? payload.moveAngle : existing.moveAngle;
        if (typeof payload.aimAngle === 'number') {
          existing.targetAimAngle = payload.aimAngle;
          if (existing.aimAngle === undefined) existing.aimAngle = payload.aimAngle;
        }
        existing.aimActive = !!payload.aimActive;
        existing.castAnim = payload.castAnim ?? null;
        existing.faceLeft = typeof payload.faceLeft === 'boolean' ? payload.faceLeft : existing.faceLeft;
        existing.dragonBreathing = !!payload.dragonBreathing;
        if (payload.dragonBreathing) {
          existing.dragonBreathAngle = payload.dragonBreathAngle ?? existing.dragonBreathAngle ?? 0;
          existing.dragonBreathUntil = now + 900;
        } else {
          existing.dragonBreathUntil = 0;
        }
        if (typeof payload.dragonTailWhip === 'number' && payload.dragonTailWhip > 0) {
          existing.dragonTailWhip = Math.max(existing.dragonTailWhip ?? 0, payload.dragonTailWhip);
        }
        existing.lastSeen = now;
      } else {
        this.remotePlayers.set(payload.id, {
          id: payload.id,
          username: payload.username || 'Exile',
          x: payload.x,
          y: payload.y,
          targetX: payload.x,
          targetY: payload.y,
          facing: payload.facing ?? 0,
          moving: !!payload.moving,
          hp: payload.hp ?? 100,
          maxHp: payload.maxHp ?? 100,
          mana: payload.mana ?? 60,
          maxMana: payload.maxMana ?? 60,
          shield: payload.shield ?? 0,
          level: payload.level ?? 1,
          teamId: payload.teamId ?? null,
          teamColor: payload.teamColor ?? null,
          pvpProtected: !!payload.pvpProtected,
          alive: payload.alive !== false,
          platform: payload.platform === 'mobile' ? 'mobile' : 'pc',
          characterClass: payload.characterClass === 'support' ? 'support' : 'damage_dealer',
          mountedDragonId: payload.mountedDragonId ?? null,
          mountLevel: payload.mountLevel ?? 1,
          moveAngle: typeof payload.moveAngle === 'number' ? payload.moveAngle : undefined,
          aimAngle: typeof payload.aimAngle === 'number' ? payload.aimAngle : undefined,
          targetAimAngle: typeof payload.aimAngle === 'number' ? payload.aimAngle : undefined,
          aimActive: !!payload.aimActive,
          castAnim: payload.castAnim ?? null,
          faceLeft: typeof payload.faceLeft === 'boolean' ? payload.faceLeft : (payload.facing === 1),
          dragonBreathing: !!payload.dragonBreathing,
          dragonBreathAngle: payload.dragonBreathAngle ?? 0,
          dragonBreathUntil: payload.dragonBreathing ? now + 900 : 0,
          dragonTailWhip: payload.dragonTailWhip ?? 0,
          lastSeen: now,
          anim: 0,
          hitFlash: 0
        });
        // Safety-net sync if we didn't catch an existing peer during initial presence grace window
        if (!this.syncedFromPeers && this.remotePlayers.size === 1) {
          this.syncedFromPeers = true;
          this.requestWorldSync();
        }
      }
    });

    ch.on('broadcast', { event: 'leave' }, ({ payload }) => {
      if (payload?.id) {
        this.remotePlayers.delete(payload.id);
        this.remoteSummons.delete(payload.id);
      }
    });

    ch.on('broadcast', { event: 'req' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      this.cb.onSocialRequest({
        id: payload.reqId,
        kind: payload.kind,
        fromId: payload.fromId,
        fromName: payload.fromName,
        teamId: payload.teamId,
        teamColor: payload.teamColor,
        teamLeaderId: payload.teamLeaderId,
        remaining: 15
      });
    });

    ch.on('broadcast', { event: 'res' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      if (!payload.accepted) {
        this.cb.onToast(`${payload.fromName} declined your ${payload.kind} request.`);
        return;
      }
      if (payload.kind === 'friend') {
        this.friends.add(payload.fromId);
        this.cb.onFriendAccepted(payload.fromId, payload.fromName);
      } else if (payload.kind === 'team') {
        if (this.teamId && this.teamColor) {
          this.teamMembers.set(payload.fromId, { id: payload.fromId, username: payload.fromName });
          if (!this.teamChannel) {
            void this.joinTeamChannel(this.teamId, this.teamColor, this.teamLeaderId || this.userId, this.username);
          }
        }
        this.cb.onToast(`${payload.fromName} joined your team!`, 'level');
        this.cb.onStateChange();
      } else if (payload.kind === 'ally') {
        this.allies.add(payload.fromId);
        this.flaggedByMe.delete(payload.fromId);
        this.flaggedMe.delete(payload.fromId);
        this.cb.onAllyAccepted(payload.fromId, payload.fromName);
      } else if (payload.kind === 'trade') {
        this.cb.onTradeStart(payload.tradeId, payload.fromId, payload.fromName);
      }
    });

    ch.on('broadcast', { event: 'flag' }, ({ payload }) => {
      if (!payload) return;
      const targetsMyTeam = this.teamId && payload.targetTeamId && payload.targetTeamId === this.teamId;
      if (payload.targetId === this.userId || targetsMyTeam) {
        this.flaggedMe.add(payload.fromId);
        if (payload.fromTeamMembers && Array.isArray(payload.fromTeamMembers)) {
          payload.fromTeamMembers.forEach((mid: string) => {
            if (mid !== this.userId) this.flaggedMe.add(mid);
          });
        }
        this.cb.onEnemyFlagWarning(payload.fromId, payload.fromName, !!targetsMyTeam);
        this.cb.onStateChange();
      }
    });

    ch.on('broadcast', { event: 'unflag_dead' }, ({ payload }) => {
      if (!payload?.deadId) return;
      this.flaggedByMe.delete(payload.deadId);
      this.flaggedMe.delete(payload.deadId);
      this.cb.onStateChange();
    });

    ch.on('broadcast', { event: 'pvp_hit' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      this.cb.onPvpHitReceived(payload.fromId, payload.fromName, payload.damage, !!payload.mutual);
    });

    ch.on('broadcast', { event: 'boss_hit' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      this.cb.onBossHitReceived(payload.bossName || 'Boss', payload.damage || 0, payload.affliction);
    });

    ch.on('broadcast', { event: 'trade_upd' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      this.cb.onTradeUpdate(payload.tradeId, payload.offer);
    });

    ch.on('broadcast', { event: 'trade_cancel' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId) return;
      this.cb.onTradeCancel(payload.tradeId, payload.byId, !!payload.duringCountdown);
    });

    ch.on('broadcast', { event: 'boss_drop' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onBossDropSpawn(payload);
    });

    ch.on('broadcast', { event: 'void_portal_spawn' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onVoidPortalSpawned({
        x: payload.x,
        y: payload.y,
        remaining: payload.remaining ?? 30,
        sourceMapId: payload.sourceMapId,
        openedBy: payload.openedBy || 'An Exile'
      });
    });

    ch.on('broadcast', { event: 'chat' }, ({ payload }) => {
      if (!payload || typeof payload.text !== 'string' || !payload.text.trim()) return;
      if (payload.senderId === this.userId) return;
      this.cb.onChatReceived(payload as ChatMessagePayload);
    });

    ch.on('broadcast', { event: 'skill_fx' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onRemoteSkillFx(payload as RemoteSkillFxPayload);
    });

    ch.on('broadcast', { event: 'team_support' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      if (!this.teamId || payload.teamId !== this.teamId) return;
      this.cb.onTeamSupportReceived(payload as TeamSupportPayload);
    });

    ch.on('broadcast', { event: 'voice_signal' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || payload.fromId === this.userId) return;
      this.cb.onVoiceSignal?.(payload as VoiceSignalPayload);
    });
    ch.on('broadcast', { event: 'voice_state' }, ({ payload }) => {
      if (!payload || !payload.id || payload.id === this.userId) return;
      this.cb.onVoiceState?.(payload as VoiceStatePayload);
    });

    ch.on('broadcast', { event: 'world_delta' }, ({ payload }) => {
      if (!payload) return;
      this.cb.onWorldStateDelta(payload);
    });

    ch.on('broadcast', { event: 'enemy_hit' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onEnemyHitReceived(payload as EnemyHitSyncPayload);
    });

    ch.on('broadcast', { event: 'enemy_kill' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onEnemyKillReceived(payload as EnemyKillSyncPayload);
    });

    ch.on('broadcast', { event: 'enemy_respawn' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onEnemyRespawnReceived(payload as EnemyRespawnSyncPayload);
    });

    ch.on('broadcast', { event: 'ultra_boss_spawn' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onUltraBossSpawnReceived(payload as UltraBossSpawnPayload);
    });

    ch.on('broadcast', { event: 'enemy_batch' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId || !Array.isArray(payload.tuples)) return;
      this.cb.onEnemyBatchReceived(payload.tuples as EnemyBatchSyncTuple[]);
    });

    ch.on('broadcast', { event: 'boss_attack_fx' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onBossAttackFxReceived(payload as BossAttackFxPayload);
    });

    ch.on('broadcast', { event: 'world_event' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onWorldEventReceived(payload as WorldEventSyncPayload);
    });

    ch.on('broadcast', { event: 'shared_loot' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      this.cb.onSharedLootSpawned(payload as SharedLootPayload);
    });

    ch.on('broadcast', { event: 'loot_claim' }, ({ payload }) => {
      if (!payload || payload.byId === this.userId || !payload.syncId) return;
      this.cb.onSharedLootClaimed(payload.syncId, payload.byId);
    });

    ch.on('broadcast', { event: 'summons_sync' }, ({ payload }) => {
      if (!payload || payload.ownerId === this.userId || !Array.isArray(payload.units)) return;
      this.remoteSummons.set(payload.ownerId, payload.units);
      this.cb.onRemoteSummonsReceived(payload as RemoteSummonSnapshot);
    });

    ch.on('broadcast', { event: 'world_sync_req' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      // Only the deterministic map host responds so joining players aren't flooded!
      if (!this.cb.isMapHost()) return;
      ch.send({
        type: 'broadcast',
        event: 'world_sync_res',
        payload: { toId: payload.fromId, state: this.cb.getLocalWorldState() }
      }).catch(() => {});
    });

    ch.on('broadcast', { event: 'world_sync_res' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || !payload.state) return;
      this.syncedFromPeers = true;
      this.cb.onWorldStateSyncReceived(payload.state);
    });

    let settled = false;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    const settlePresence = (force = false) => {
      if (settled || this.channel !== ch) return;
      const keys = Object.keys(ch.presenceState()).filter((k) => k !== this.userId);
      // Only settle immediately if peers are already visible; otherwise wait for grace timer!
      if (keys.length === 0 && !force) return;
      settled = true;
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
      if (keys.length > 0) this.syncedFromPeers = true;
      this.cb.onShardSynced({ mapId, shardId, peerCount: keys.length, isRelogin });
      if (keys.length > 0) this.requestWorldSync();
    };

    ch.on('presence', { event: 'sync' }, () => settlePresence(false));
    ch.on('presence', { event: 'join' }, () => settlePresence(false));

    this.channel = ch;
    await ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.track({ id: this.userId, username: this.username }).catch(() => {});
        if (!settled) {
          syncTimer = setTimeout(() => settlePresence(true), 750);
        }
      }
    });
  }

  broadcastWorldDelta(delta: { openedPropId?: number; shrineReadyAt?: number; slainBossId?: number; bossDefeated?: boolean; bossPortalX?: number; bossPortalY?: number }) {
    if (!this.channel || !this.online) return;
    this.channel.send({ type: 'broadcast', event: 'world_delta', payload: delta }).catch(() => {});
  }

  private lastEnemyHitSent = new Map<number, number>();
  broadcastEnemyHit(enemyId: number, hp: number, maxHp: number, damage: number, crit: boolean) {
    if (!this.channel || !this.online) return;
    const now = performance.now();
    const prev = this.lastEnemyHitSent.get(enemyId) ?? 0;
    if (now - prev < 50 && hp > 0) return;
    this.lastEnemyHitSent.set(enemyId, now);
    this.channel.send({
      type: 'broadcast',
      event: 'enemy_hit',
      payload: { fromId: this.userId, enemyId, hp, maxHp, damage, crit }
    }).catch(() => {});
  }

  broadcastEnemyKill(enemyId: number, isUltraMythical = false, respawnAt?: number, nextUltraBossAt?: number) {
    if (!this.channel || !this.online) return;
    this.lastEnemyHitSent.delete(enemyId);
    this.channel.send({
      type: 'broadcast',
      event: 'enemy_kill',
      payload: { fromId: this.userId, enemyId, isUltraMythical, respawnAt, nextUltraBossAt }
    }).catch(() => {});
  }

  broadcastEnemyRespawn(enemyId: number, x?: number, y?: number, hp?: number, maxHp?: number) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'enemy_respawn',
      payload: { fromId: this.userId, enemyId, x, y, hp, maxHp }
    }).catch(() => {});
  }

  broadcastUltraBossSpawn(data: Omit<UltraBossSpawnPayload, 'fromId'>) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'ultra_boss_spawn',
      payload: { fromId: this.userId, ...data }
    }).catch(() => {});
  }

  broadcastEnemyBatch(tuples: EnemyBatchSyncTuple[]) {
    if (!this.channel || !this.online || tuples.length === 0) return;
    const now = performance.now();
    if (now - this.lastBatchSent < 95) return;
    this.lastBatchSent = now;
    this.channel.send({
      type: 'broadcast',
      event: 'enemy_batch',
      payload: { fromId: this.userId, tuples }
    }).catch(() => {});
  }

  broadcastBossAttackFx(fx: Omit<BossAttackFxPayload, 'fromId'>) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'boss_attack_fx',
      payload: { fromId: this.userId, ...fx }
    }).catch(() => {});
  }

  broadcastWorldEvent(ev: WorldEventSyncPayload) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'world_event',
      payload: ev
    }).catch(() => {});
  }

  broadcastSharedLoot(loot: SharedLootPayload) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'shared_loot',
      payload: loot
    }).catch(() => {});
  }

  broadcastLootClaim(syncId: string) {
    if (!this.channel || !this.online || !syncId) return;
    this.channel.send({
      type: 'broadcast',
      event: 'loot_claim',
      payload: { syncId, byId: this.userId }
    }).catch(() => {});
  }

  broadcastSummonsSync(units: RemoteSummonSnapshot['units']) {
    if (!this.channel || !this.online) return;
    const now = performance.now();
    if (now - this.lastSummonsSent < 190) return;
    this.lastSummonsSent = now;
    this.channel.send({
      type: 'broadcast',
      event: 'summons_sync',
      payload: { ownerId: this.userId, units }
    }).catch(() => {});
  }

  requestWorldSync() {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'world_sync_req',
      payload: { fromId: this.userId }
    }).catch(() => {});
  }

  broadcastPos(state: {
    x: number; y: number; facing: number; moving: boolean;
    hp: number; maxHp: number; mana: number; maxMana: number; shield: number;
    level: number; pvpProtected: boolean; alive: boolean;
    mountedDragonId?: DragonId | null; mountLevel?: number;
    moveAngle?: number; aimAngle?: number; aimActive?: boolean;
    castAnim?: 'attack_1' | 'attack_2' | 'cast' | null;
    faceLeft?: boolean;
    dragonBreathing?: boolean; dragonBreathAngle?: number; dragonTailWhip?: number;
  }, force = false) {
    if (!this.channel || !this.online) return;
    const now = performance.now();
    if (!force && now - this.lastSend < 66) return;
    this.lastSend = now;
    this.channel.send({
      type: 'broadcast',
      event: 'pos',
      payload: {
        id: this.userId,
        username: this.username,
        ...state,
        teamId: this.teamId,
        teamColor: this.teamColor,
        platform: this.platform,
        characterClass: this.characterClass
      }
    }).catch(() => {});
  }

  broadcastLeave() {
    if (!this.channel || !this.online) return;
    this.channel.send({ type: 'broadcast', event: 'leave', payload: { id: this.userId } }).catch(() => {});
  }

  sendRequest(kind: 'friend' | 'team' | 'ally' | 'trade', toId: string) {
    if (!this.channel || !this.online) return;
    if (kind === 'team') {
      if (!this.teamId) {
        this.teamId = `team_${this.userId.slice(0, 6)}_${Date.now().toString(36)}`;
        this.teamColor = this.pickUniqueTeamColor();
        this.teamLeaderId = this.userId;
        void this.joinTeamChannel(this.teamId, this.teamColor, this.userId, this.username);
        this.cb.onTeamJoined(this.teamId, this.teamColor);
      } else if (!this.teamChannel && this.teamColor) {
        void this.joinTeamChannel(this.teamId, this.teamColor, this.teamLeaderId || this.userId, this.username);
      }
      if (this.getTeamMembers().length >= 4) {
        this.cb.onToast('Your team is already full (4 players max).');
        return;
      }
    }
    if (kind === 'ally' && this.allies.has(toId)) {
      this.cb.onToast('Already Allies for this session.');
      return;
    }
    this.channel.send({
      type: 'broadcast',
      event: 'req',
      payload: {
        reqId: `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        fromId: this.userId,
        fromName: this.username,
        toId,
        teamId: this.teamId,
        teamColor: this.teamColor,
        teamLeaderId: this.teamLeaderId
      }
    }).catch(() => {});
    this.cb.onToast(`Sent ${kind} request (15s timeout).`);
  }

  respondRequest(req: SocialRequest, accepted: boolean) {
    if (!this.channel || !this.online) return;
    const tradeId = req.kind === 'trade' && accepted ? `tr_${Date.now().toString(36)}` : undefined;
    if (accepted) {
      if (req.kind === 'friend') {
        this.friends.add(req.fromId);
        this.cb.onFriendAccepted(req.fromId, req.fromName);
      } else if (req.kind === 'team' && req.teamId) {
        const tColor = req.teamColor || this.pickUniqueTeamColor();
        const tLeader = req.teamLeaderId || req.fromId;
        void this.joinTeamChannel(req.teamId, tColor, tLeader, req.fromName);
        this.cb.onTeamJoined(req.teamId, tColor);
      } else if (req.kind === 'ally') {
        this.allies.add(req.fromId);
        this.flaggedByMe.delete(req.fromId);
        this.flaggedMe.delete(req.fromId);
        this.cb.onAllyAccepted(req.fromId, req.fromName);
      } else if (req.kind === 'trade' && tradeId) {
        this.cb.onTradeStart(tradeId, req.fromId, req.fromName);
      }
    }
    this.channel.send({
      type: 'broadcast',
      event: 'res',
      payload: {
        kind: req.kind,
        fromId: this.userId,
        fromName: this.username,
        toId: req.fromId,
        accepted,
        tradeId
      }
    }).catch(() => {});
  }

  flagAsEnemy(targetId: string): boolean {
    if (this.allies.has(targetId)) {
      this.cb.onToast('Cannot flag an Ally as enemy! Mutual Allies stay bound until leaving.');
      return false;
    }
    const target = this.remotePlayers.get(targetId);
    if (!target) return false;
    if (this.teamId && target.teamId === this.teamId) {
      this.cb.onToast('Cannot flag a teammate as enemy.');
      return false;
    }

    this.flaggedByMe.add(targetId);
    // Team Auto-Flag Rule: if target is in another team, flag their ENTIRE team for our team!
    if (target.teamId) {
      for (const p of this.remotePlayers.values()) {
        if (p.teamId === target.teamId && !this.allies.has(p.id)) {
          this.flaggedByMe.add(p.id);
        }
      }
    }
    this.channel?.send({
      type: 'broadcast',
      event: 'flag',
      payload: {
        fromId: this.userId,
        fromName: this.username,
        targetId,
        targetTeamId: target.teamId,
        fromTeamMembers: this.getTeamMembers()
      }
    }).catch(() => {});
    const label = target.teamId ? `${target.username} & their entire team` : target.username;
    this.cb.onToast(`Flagged ${label} as ENEMY!`, 'unique');
    this.cb.onStateChange();
    return true;
  }

  broadcastPvpHit(toId: string, damage: number) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'pvp_hit',
      payload: {
        fromId: this.userId,
        fromName: this.username,
        toId,
        damage,
        mutual: this.isMutualEnemy(toId)
      }
    }).catch(() => {});
  }

  broadcastBossHit(toId: string, bossName: string, damage: number, affliction?: PlayerAfflictionPayload) {
    if (!this.channel || !this.online || !toId || toId === this.userId) return;
    this.channel.send({
      type: 'broadcast',
      event: 'boss_hit',
      payload: { toId, bossName, damage, affliction }
    }).catch(() => {});
  }

  broadcastTeamSupport(payload: TeamSupportPayload) {
    if (!this.online || !this.teamId) return;
    if (this.channel) {
      this.channel.send({ type: 'broadcast', event: 'team_support', payload }).catch(() => {});
    }
    if (this.teamChannel) {
      this.teamChannel.send({ type: 'broadcast', event: 'team_support', payload }).catch(() => {});
    }
  }

  broadcastSkillFx(fx: RemoteSkillFxPayload) {
    if (!this.channel || !this.online) return;
    this.channel.send({ type: 'broadcast', event: 'skill_fx', payload: fx }).catch(() => {});
  }

  broadcastTeamVitals(v: {
    hp: number; maxHp: number; mana: number; maxMana: number; shield: number;
    level: number; mapId: MapId; alive: boolean;
  }) {
    if (!this.teamChannel || !this.teamId || !this.userId) return;
    const now = performance.now();
    if (now - this.lastTeamVitalsSend < 300) return;
    this.lastTeamVitalsSend = now;
    this.teamChannel.send({
      type: 'broadcast',
      event: 'team_vitals',
      payload: {
        id: this.userId,
        teamId: this.teamId,
        username: this.username,
        characterClass: this.characterClass,
        ...v
      }
    }).catch(() => {});
  }

  broadcastDeathUnflag() {
    if (!this.channel || !this.online) return;
    this.flaggedByMe.clear();
    this.flaggedMe.clear();
    this.channel.send({
      type: 'broadcast',
      event: 'unflag_dead',
      payload: { deadId: this.userId }
    }).catch(() => {});
  }

  broadcastTradeUpdate(toId: string, tradeId: string, offer: TradeOffer) {
    this.channel?.send({
      type: 'broadcast',
      event: 'trade_upd',
      payload: { toId, tradeId, offer }
    }).catch(() => {});
  }

  broadcastTradeCancel(toId: string, tradeId: string, duringCountdown: boolean) {
    this.channel?.send({
      type: 'broadcast',
      event: 'trade_cancel',
      payload: { toId, tradeId, byId: this.userId, duringCountdown }
    }).catch(() => {});
  }

  broadcastBossDrop(x: number, y: number, level: number, items: EquipmentItem[], cryptonAmount = 0) {
    this.channel?.send({
      type: 'broadcast',
      event: 'boss_drop',
      payload: {
        fromId: this.userId,
        x, y, level,
        ownerId: this.userId,
        ownerTeamId: this.teamId,
        ownerName: this.username,
        isBoss: true,
        items,
        cryptonAmount
      }
    }).catch(() => {});
  }

  broadcastVoidPortalSpawn(x: number, y: number, remaining: number, sourceMapId: MapId) {
    if (!this.channel || !this.online) return;
    this.channel.send({
      type: 'broadcast',
      event: 'void_portal_spawn',
      payload: {
        fromId: this.userId,
        openedBy: this.username,
        x,
        y,
        remaining,
        sourceMapId
      }
    }).catch(() => {});
  }

  updateRemoteInterpolation(dt: number) {
    const now = performance.now();
    for (const [id, p] of this.remotePlayers.entries()) {
      if (now - p.lastSeen > 8000) {
        this.remotePlayers.delete(id);
        this.remoteSummons.delete(id);
        continue;
      }
      const prevX = p.x;
      const prevY = p.y;
      const lerpAlpha = Math.min(1, dt * 11.5);
      p.x += (p.targetX - p.x) * lerpAlpha;
      p.y += (p.targetY - p.y) * lerpAlpha;
      const stepX = p.x - prevX;
      const stepY = p.y - prevY;
      const instSpeed = dt > 0.0001 ? Math.hypot(stepX, stepY) / dt : 0;
      p.actualSpeed = (p.actualSpeed ?? 0) + (Math.min(340, instSpeed) - (p.actualSpeed ?? 0)) * Math.min(1, dt * 14);
      if (instSpeed > 6 && p.actualSpeed > 4) {
        if (p.moveAngle === undefined) p.moveAngle = Math.atan2(stepY, stepX);
        else {
          const want = Math.atan2(stepY, stepX);
          const diff = Math.atan2(Math.sin(want - p.moveAngle), Math.cos(want - p.moveAngle));
          p.moveAngle += diff * Math.min(1, dt * 12);
        }
      }
      if (typeof p.targetAimAngle === 'number') {
        if (typeof p.aimAngle !== 'number') p.aimAngle = p.targetAimAngle;
        else {
          const adiff = Math.atan2(Math.sin(p.targetAimAngle - p.aimAngle), Math.cos(p.targetAimAngle - p.aimAngle));
          p.aimAngle += adiff * Math.min(1, dt * 18);
        }
      }
      if ((p.actualSpeed ?? 0) > 5) p.anim += ((p.actualSpeed ?? 0) / 84) * dt * 11;
      else p.anim = 0;
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.dragonTailWhip = Math.max(0, (p.dragonTailWhip ?? 0) - dt);
      if (p.dragonBreathing && p.dragonBreathUntil && now > p.dragonBreathUntil) {
        p.dragonBreathing = false;
      }
    }
  }

  // Helper to compute currency swap delta
  static emptyOffer(): TradeOffer {
    return { items: [], mounts: [], currency: { transmutation: 0, alchemy: 0, chaos: 0, void_shard: 0, crypton: 0 }, agreed: false };
  }

  static sanitizeCurrency(c: Record<CurrencyType, number>): Record<CurrencyType, number> {
    return {
      transmutation: Math.max(0, Math.floor(c.transmutation || 0)),
      alchemy: Math.max(0, Math.floor(c.alchemy || 0)),
      chaos: Math.max(0, Math.floor(c.chaos || 0)),
      void_shard: Math.max(0, Math.floor(c.void_shard || 0)),
      crypton: Math.max(0, Math.floor(c.crypton || 0))
    };
  }
}
