import { RealtimeChannel } from '@supabase/supabase-js';
import { TEAM_COLORS } from './mapCatalog';
import { supabase } from './supabase';
import { CurrencyType, EquipmentItem, MapId, PlayerAfflictionPayload, RemotePlayer, ServerWorldState, SocialRequest, TradeOffer } from './types';

export interface NetCallbacks {
  onToast: (msg: string, cls?: string) => void;
  onPvpHitReceived: (fromId: string, fromName: string, damage: number, mutual: boolean) => void;
  onBossHitReceived: (bossName: string, damage: number, affliction?: PlayerAfflictionPayload) => void;
  onEnemyFlagWarning: (fromId: string, fromName: string, teamFlagged: boolean) => void;
  onSocialRequest: (req: SocialRequest) => void;
  onFriendAccepted: (peerId: string, peerName: string) => void;
  onTeamJoined: (teamId: string, teamColor: string) => void;
  onAllyAccepted: (peerId: string, peerName: string) => void;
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
  }) => void;
  onShardSynced: (info: { mapId: MapId; shardId: number; peerCount: number; isRelogin: boolean }) => void;
  onWorldStateDelta: (delta: { openedPropId?: number; slainBossId?: number; bossDefeated?: boolean }) => void;
  onWorldStateSyncReceived: (state: ServerWorldState) => void;
  getLocalWorldState: () => ServerWorldState;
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

  // Social / PvP / Team state (session-scoped for Ally & Enemy flags!)
  friends = new Set<string>();
  allies = new Set<string>(); // Mutual allies: cannot hurt or flag each other this session
  flaggedByMe = new Set<string>(); // Bold solid red outline (until target dies)
  flaggedMe = new Set<string>(); // Flashing red outline warning
  teamId: string | null = null;
  teamColor: string | null = null;

  private lastSend = 0;
  private cb: NetCallbacks;

  constructor(cb: NetCallbacks) {
    this.cb = cb;
  }

  setIdentity(uid: string, username: string) {
    this.userId = uid;
    this.username = username;
    this.online = !!uid;
  }

  clearSessionRelations() {
    this.allies.clear();
    this.flaggedByMe.clear();
    this.flaggedMe.clear();
    this.teamId = null;
    this.teamColor = null;
  }

  getTeamMembers(): string[] {
    if (!this.teamId) return [this.userId];
    const ids = [this.userId];
    for (const p of this.remotePlayers.values()) {
      if (p.teamId === this.teamId) ids.push(p.id);
    }
    return ids;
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
        existing.level = payload.level;
        existing.teamId = payload.teamId ?? null;
        existing.teamColor = payload.teamColor ?? null;
        existing.pvpProtected = !!payload.pvpProtected;
        existing.alive = payload.alive !== false;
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
          level: payload.level ?? 1,
          teamId: payload.teamId ?? null,
          teamColor: payload.teamColor ?? null,
          pvpProtected: !!payload.pvpProtected,
          alive: payload.alive !== false,
          lastSeen: now,
          anim: 0,
          hitFlash: 0
        });
      }
    });

    ch.on('broadcast', { event: 'leave' }, ({ payload }) => {
      if (payload?.id) this.remotePlayers.delete(payload.id);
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

    ch.on('broadcast', { event: 'world_delta' }, ({ payload }) => {
      if (!payload) return;
      this.cb.onWorldStateDelta(payload);
    });

    ch.on('broadcast', { event: 'world_sync_req' }, ({ payload }) => {
      if (!payload || payload.fromId === this.userId) return;
      ch.send({
        type: 'broadcast',
        event: 'world_sync_res',
        payload: { toId: payload.fromId, state: this.cb.getLocalWorldState() }
      }).catch(() => {});
    });

    ch.on('broadcast', { event: 'world_sync_res' }, ({ payload }) => {
      if (!payload || payload.toId !== this.userId || !payload.state) return;
      this.cb.onWorldStateSyncReceived(payload.state);
    });

    let settled = false;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    const settlePresence = () => {
      if (settled || this.channel !== ch) return;
      settled = true;
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
      const keys = Object.keys(ch.presenceState()).filter((k) => k !== this.userId);
      this.cb.onShardSynced({ mapId, shardId, peerCount: keys.length, isRelogin });
      if (keys.length > 0) this.requestWorldSync();
    };

    ch.on('presence', { event: 'sync' }, () => {
      settlePresence();
    });

    this.channel = ch;
    await ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.track({ id: this.userId, username: this.username }).catch(() => {});
        if (!settled) {
          syncTimer = setTimeout(settlePresence, 900);
        }
      }
    });
  }

  broadcastWorldDelta(delta: { openedPropId?: number; slainBossId?: number; bossDefeated?: boolean }) {
    if (!this.channel || !this.online) return;
    this.channel.send({ type: 'broadcast', event: 'world_delta', payload: delta }).catch(() => {});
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
    hp: number; maxHp: number; level: number; pvpProtected: boolean; alive: boolean;
  }) {
    if (!this.channel || !this.online) return;
    const now = performance.now();
    if (now - this.lastSend < 66) return;
    this.lastSend = now;
    this.channel.send({
      type: 'broadcast',
      event: 'pos',
      payload: {
        id: this.userId,
        username: this.username,
        ...state,
        teamId: this.teamId,
        teamColor: this.teamColor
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
        this.cb.onTeamJoined(this.teamId, this.teamColor);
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
        teamColor: this.teamColor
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
        this.teamId = req.teamId;
        this.teamColor = req.teamColor || this.pickUniqueTeamColor();
        this.cb.onTeamJoined(this.teamId, this.teamColor);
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

  broadcastBossDrop(x: number, y: number, level: number, items: EquipmentItem[]) {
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
        items
      }
    }).catch(() => {});
  }

  updateRemoteInterpolation(dt: number) {
    const now = performance.now();
    for (const [id, p] of this.remotePlayers.entries()) {
      if (now - p.lastSeen > 8000) {
        this.remotePlayers.delete(id);
        continue;
      }
      p.x += (p.targetX - p.x) * Math.min(1, dt * 10);
      p.y += (p.targetY - p.y) * Math.min(1, dt * 10);
      if (p.moving) p.anim += dt * 10;
      else p.anim = 0;
      p.hitFlash = Math.max(0, p.hitFlash - dt);
    }
  }

  // Helper to compute currency swap delta
  static emptyOffer(): TradeOffer {
    return { items: [], currency: { transmutation: 0, alchemy: 0, chaos: 0, void_shard: 0 }, agreed: false };
  }

  static sanitizeCurrency(c: Record<CurrencyType, number>): Record<CurrencyType, number> {
    return {
      transmutation: Math.max(0, Math.floor(c.transmutation || 0)),
      alchemy: Math.max(0, Math.floor(c.alchemy || 0)),
      chaos: Math.max(0, Math.floor(c.chaos || 0)),
      void_shard: Math.max(0, Math.floor(c.void_shard || 0))
    };
  }
}
