import { applySkillArt } from './skillArt';
import { MAPS, MAP_ORDER, SAGA_INFO, TERRITORIES } from './biomes';
import { DRAGONS, DRAGON_ORDER, MYTHICAL_GEAR_CATALOG, drawMountedDragon, getDragonStats } from './dragons';
import { GameEngine, HudSnapshot } from './engine';
import {
  ALL_SUPPORT_GEM_IDS,
  CURRENCY_INFO,
  MASTERY_SUPPORT_GEM_IDS,
  MYTHICAL_SUPPORT_GEM_IDS,
  STANDARD_SUPPORT_GEM_IDS,
  SUPPORT_GEMS,
  isPerfectGemForSkill
} from './items';
import { drawPoEClusterBackdrop, drawPoENodeFrame } from './passiveIcons';
import {
  CLUSTER_WHEELS,
  PASSIVE_EDGES,
  PASSIVE_MAP,
  PASSIVE_NODES,
  STAT_DISPLAY_LABELS,
  STAT_META,
  canAllocateNode,
  findShortestPathToNode
} from './passives';
import { QUESTS, getQuestTierInfo, getScaledQuest } from './quests';
import { DEFAULT_EQUIPPED_SKILLS, SKILLS, SKILL_ORDER, SKILL_SLOT_KEYS, isUsageLeveledSkill } from './skills';
import { SUMMON_ORDER, SUMMON_SKILLS, getSummonStats } from './summons';
import { ThreeDragonShopPreview } from './threeDragons';
import {
  leavePublicServer,
  sendPasswordResetEmail,
  signInAccount,
  signUpAccount,
  supabase,
  updateAccountPassword
} from './supabase';
import {
  CharacterClass,
  ChatMessagePayload,
  CurrencyType,
  EquipPreference,
  EquipSlot,
  EquipmentItem,
  ItemRarity,
  MapSaga,
  QUICK_CHAT_OPTIONS,
  RemotePlayer,
  SkillCategory,
  SkillId,
  SocialRequest,
  StatusIconInfo,
  SupportGemId,
  TradeSession,
  VoiceHudSnapshot,
  VoiceMode
} from './types';
import { drawJumpscareVisage } from './worldThreats';

type ModalId = 'bag' | 'tree' | 'gems' | 'summons' | 'quests' | 'map' | 'shop' | 'gfx' | null;

export class GameUI {
  engine: GameEngine;
  activeModal: ModalId = null;
  shopTab: 'dragons' | 'skills' | 'gear' = 'dragons';
  questFilter: 'all' | 'ready' | 'active' | 'claimed' = 'all';
  selectedCurrency: CurrencyType | null = null;
  selectedSkill: SkillId = 'split_arrow';
  private gemsLeftScrollTop = 0;
  private gemsRightScrollTop = 0;
  skillCatFilter: 'all' | SkillCategory = 'all';
  skillSearch = '';
  gemsRightTab: 'stash' | 'forge' = 'stash';
  forgeFilter: 'match' | 'all' | 'mythical' | 'mastery' | 'support' = 'match';
  dismantleMode = false;
  selectedStashIndices = new Set<number>();
  invFilter: 'all' | ItemRarity = 'all';
  atlasSagaFilter: 'all' | MapSaga = 'all';
  atlasSearch = '';
  atlasUnlockedOnly = false;
  atlasPage = 0;

  treeOffset = { x: 0, y: 12 };
  treeZoom = 0.88;
  treeFilter: 'all' | 'deadeye' | 'juggernaut' | 'elementalist' | 'dragonrider' | 'keystones' = 'all';
  treeSearch = '';
  selectedPassiveId = 'origin';
  treeDragging = false;
  treeMoved = false;
  treeDragStart = { x: 0, y: 0 };
  private treeRafId = 0;
  private treeCameraInitialized = false;
  private treeInspectorCollapsed = false;
  private refreshActiveTreeUi: (() => void) | null = null;
  private cleanupTreeModal: (() => void) | null = null;
  private shopPreviewRafId = 0;
  private shopThreePreview: ThreeDragonShopPreview | null = null;

  private hoveredStatusId: string | null = null;
  private lastStatusIcons: StatusIconInfo[] = [];
  private immersiveFallback = false;
  private chatOpen = false;
  private chatHistory: ChatMessagePayload[] = [];
  private chatDecayTimer: number | null = null;
  private chatPassiveFaded = true;
  private quickWheelOpen = false;
  private tabListOpen = false;
  private lastHudSnap: HudSnapshot | null = null;
  private closeQuickWheelFn: (() => void) | null = null;
  private voicePanelOpen: 'none' | 'spk' | 'mic' = 'none';
  private statusMarkup = '';
  private questMarkup = '';
  private lastVoiceSnap: VoiceHudSnapshot | null = null;
  private draggingVoicePeerId: string | null = null;

  private tooltip = document.getElementById('item-tooltip')!;
  private uiTooltip = document.getElementById('ui-tooltip')!;
  private modalBackdrop = document.getElementById('modal-backdrop')!;
  private modalTitle = document.getElementById('modal-title')!;
  private modalSubtitle = document.getElementById('modal-subtitle')!;
  private modalBody = document.getElementById('modal-body')!;
  private ctxMenu = document.getElementById('player-ctx-menu')!;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.mountIcons();
    this.buildActionDock();
    this.bindAuth();
    this.bindControls();
    this.bindMobileTouch();
    this.bindUniversalTooltips();
    this.bindChat();
    this.bindQuickChatWheel();
    this.bindVoiceChat();

    engine.onHudUpdate = (snap) => this.updateHud(snap);
    engine.onTerritoryEnter = (name, sub) => this.showTerritoryBanner(name, sub);
    engine.onToast = (msg, cls) => this.showToast(msg, cls);
    engine.onOpenPortalModal = () => this.openModal('map');
    engine.onDeath = (lostXp) => this.showDeath(lostXp);
    engine.onVictory = () => document.getElementById('victory-overlay')!.classList.remove('hidden');
    engine.onStateChange = () => {
      if (!this.activeModal) return;
      if (this.activeModal === 'tree' && this.refreshActiveTreeUi) {
        this.refreshActiveTreeUi();
        return;
      }
      this.renderModal();
    };
    engine.onRemotePlayerContext = (peer, sx, sy) => this.openPlayerContextMenu(peer, sx, sy);
    engine.onRequestsChange = (reqs) => this.renderSocialRequests(reqs);
    engine.onTradeChange = (tr) => this.renderTradeWindow(tr);
    engine.onTradeSuccess = () => {
      const b = document.getElementById('trade-success-banner')!;
      b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      setTimeout(() => b.classList.add('hidden'), 1050);
    };
    engine.onTeamDismissed = () => this.showTeamDismissedBanner();
    engine.onChatMessage = (msg) => this.pushChatFeedMessage(msg);
    engine.onVoiceChange = (snap) => this.renderVoiceState(snap);
    engine.onServerPortalTransition = (phase, title, sub) => this.updateServerPortalOverlay(phase, title, sub);
    engine.onUltraBossAlert = (bossName, bossTitle, mapName) => {
      const b = document.getElementById('ultra-boss-banner')!;
      document.getElementById('ub-title')!.textContent = `☠ ${bossName.toUpperCase()} — ${mapName.toUpperCase()}!`;
      document.getElementById('ub-sub')!.textContent = `${bossTitle} • Check flashing volcanic beacon on minimap • 100% Crypton (50–200)!`;
      b.classList.remove('hidden');
      setTimeout(() => b.classList.add('hidden'), 11000);
    };
    engine.onJumpscare = (kind, title, durationMs) => {
      const ov = document.getElementById('jumpscare-overlay');
      const jc = document.getElementById('jumpscare-canvas') as HTMLCanvasElement | null;
      const cap = document.getElementById('js-caption');
      if (!ov || !jc || !cap) return;
      jc.width = Math.max(320, Math.min(960, window.innerWidth));
      jc.height = Math.max(200, Math.min(600, window.innerHeight));
      cap.textContent = title;
      ov.classList.remove('hidden');
      const start = performance.now();
      const tick = (now: number) => {
        const p = (now - start) / Math.max(200, durationMs);
        if (p >= 1) {
          ov.classList.add('hidden');
          return;
        }
        drawJumpscareVisage(jc, kind, p);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    // Detect Password Recovery or Email Confirmation redirect from Supabase email link
    let handledAutoLogin = false;
    const autoEnterFromSession = async (session: { user: { id: string; email?: string; user_metadata?: { username?: string } }; access_token: string }) => {
      if (handledAutoLogin || this.engine.started) return;
      handledAutoLogin = true;
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      this.setAuthMsg('Email confirmed! Entering Exile Realms...', true);
      const fallbackName = session.user.user_metadata?.username || session.user.email?.split('@')[0] || 'Exile';
      await this.enterGameOnline(session.user.id, fallbackName, session.access_token);
    };

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        this.showAuthForm('newpw');
      } else if (event === 'SIGNED_IN' && session && !window.location.hash.includes('type=recovery')) {
        autoEnterFromSession(session);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return;
      if (window.location.hash.includes('type=recovery')) {
        this.showAuthForm('newpw');
      } else if (window.location.hash.includes('access_token=') || window.location.hash.includes('type=signup')) {
        autoEnterFromSession(data.session);
      }
    });
  }

  private iconEl(key: string): HTMLImageElement {
    const img = document.createElement('img');
    img.style.width = '100%'; img.style.height = '100%'; img.style.imageRendering = 'pixelated'; img.draggable = false;
    applySkillArt(img,key,()=>this.engine.sprites.iconDataUrl(key));
    return img;
  }

  private mountIcons() {
    document.getElementById('weapon-badge')!.appendChild(this.iconEl('slot_weapon'));
  }

  private showAuthForm(tab: 'signin' | 'signup' | 'reset' | 'newpw') {
    ['signin', 'signup', 'reset', 'newpw'].forEach((t) => {
      document.getElementById(`form-${t}`)!.classList.toggle('hidden', t !== tab);
    });
    document.querySelectorAll('.auth-tab').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-auth-tab') === tab);
    });
    const msg = document.getElementById('auth-msg')!;
    msg.classList.add('hidden');
  }

  private setAuthMsg(text: string, ok = false) {
    const el = document.getElementById('auth-msg')!;
    el.textContent = text;
    el.className = `auth-msg ${ok ? 'ok' : ''}`;
    el.classList.remove('hidden');
  }

  private async enterGameOnline(uid: string, username: string, token: string) {
    document.getElementById('title-overlay')!.classList.add('hidden');
    const res = await this.engine.setOnlineAccount(uid, username, token);
    if (res.needsClassSelect) {
      this.openClassSelectOverlay();
      return;
    }
    document.getElementById('hud')!.classList.remove('hidden');
    this.showMobileIfCoarse();
    this.engine.startGame();
  }

  private openClassSelectOverlay() {
    const ov = document.getElementById('class-select-overlay')!;
    const dpsBtn = document.getElementById('pick-class-dps')!;
    const supBtn = document.getElementById('pick-class-support')!;
    const confirmBtn = document.getElementById('btn-confirm-class')!;
    let picked: CharacterClass = 'damage_dealer';
    const syncPick = () => {
      dpsBtn.classList.toggle('active', picked === 'damage_dealer');
      supBtn.classList.toggle('active', picked === 'support');
      confirmBtn.textContent = picked === 'support'
        ? 'Lock Support Class & Enter Exile Realms'
        : 'Lock Damage Dealer Class & Enter Exile Realms';
    };
    dpsBtn.onclick = () => { picked = 'damage_dealer'; syncPick(); };
    supBtn.onclick = () => { picked = 'support'; syncPick(); };
    confirmBtn.onclick = () => {
      ov.classList.add('hidden');
      this.engine.lockCharacterClass(picked);
      document.getElementById('hud')!.classList.remove('hidden');
      this.showMobileIfCoarse();
      this.buildActionDock();
      this.engine.startGame();
    };
    syncPick();
    ov.classList.remove('hidden');
  }

  private isMobileDevice(): boolean {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 &&
        (/iPhone|iPad|iPod|Android|Mobile|Tablet/i.test(navigator.userAgent) ||
          window.innerHeight <= 600 ||
          window.innerWidth <= 1024))
    );
  }

  private isFullscreenActive(): boolean {
    const d = document as unknown as { fullscreenElement?: Element; webkitFullscreenElement?: Element };
    return !!(d.fullscreenElement || d.webkitFullscreenElement || this.immersiveFallback);
  }

  private syncFullscreenUi() {
    const active = this.isFullscreenActive();
    const hudBtn = document.getElementById('btn-fullscreen');
    if (hudBtn) {
      hudBtn.classList.toggle('active', active);
      const ico = hudBtn.querySelector('span');
      const lbl = document.getElementById('fs-key-lbl');
      if (ico) ico.textContent = active ? '⤢' : '⛶';
      if (lbl) lbl.textContent = active ? 'Exit' : 'FS';
    }
    const titleBtn = document.getElementById('btn-title-fullscreen');
    if (titleBtn) {
      titleBtn.textContent = active ? '⤢ Exit Fullscreen' : '⛶ Enter Fullscreen';
    }
    setTimeout(() => this.engine.triggerResize(), 80);
  }

  private async toggleMobileFullscreen() {
    const d = document as unknown as {
      fullscreenElement?: Element;
      webkitFullscreenElement?: Element;
      exitFullscreen?: () => Promise<void>;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const el = document.documentElement as unknown as {
      requestFullscreen?: () => Promise<void>;
      webkitRequestFullscreen?: () => Promise<void>;
    };

    if (this.isFullscreenActive()) {
      this.immersiveFallback = false;
      document.documentElement.classList.remove('mobile-immersive-fs');
      document.body.classList.remove('mobile-immersive-fs');
      try {
        if (d.fullscreenElement && d.exitFullscreen) await d.exitFullscreen();
        else if (d.webkitFullscreenElement && d.webkitExitFullscreen) await d.webkitExitFullscreen();
      } catch { /* ignore */ }
      this.syncFullscreenUi();
      this.showToast('Exited fullscreen mode.');
      return;
    }

    let enteredNative = false;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        enteredNative = true;
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        enteredNative = true;
      }
      if (enteredNative) {
        const ori = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        ori?.lock?.('landscape').catch(() => {});
      }
    } catch {
      enteredNative = false;
    }

    if (!enteredNative) {
      // iOS Safari / iPhone fallback: maximize viewport height & hide scroll bars
      this.immersiveFallback = true;
      document.documentElement.classList.add('mobile-immersive-fs');
      document.body.classList.add('mobile-immersive-fs');
      window.scrollTo(0, 1);
      this.showToast('Immersive mode active (On iPhone, Share → Add to Home Screen hides Safari bar fully).', 'level');
    } else {
      this.showToast('Fullscreen enabled — tap Exit anytime.', 'level');
    }
    this.syncFullscreenUi();
  }

  private showMobileIfCoarse() {
    const mobile = this.isMobileDevice();
    this.engine.setMobileMode(mobile);
    document.getElementById('mobile-controls')!.classList.toggle('hidden', !mobile);
    document.querySelectorAll('.mobile-only-btn').forEach((el) => {
      el.classList.toggle('hidden', !mobile);
    });
    if (mobile) this.syncFullscreenUi();
  }

  private bindAuth() {
    document.querySelectorAll('.auth-tab').forEach((btn) => {
      btn.addEventListener('click', () => this.showAuthForm(btn.getAttribute('data-auth-tab') as 'signin' | 'signup' | 'reset'));
    });

    document.getElementById('form-signin')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = (document.getElementById('si-identifier') as HTMLInputElement).value;
      const pw = (document.getElementById('si-password') as HTMLInputElement).value;
      this.setAuthMsg('Signing in...', true);
      const res = await signInAccount(id, pw);
      if (res.error || !res.session) { this.setAuthMsg(res.error || 'Sign in failed.'); return; }
      await this.enterGameOnline(res.session.user.id, res.username || id, res.session.access_token);
    });

    document.getElementById('form-signup')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = (document.getElementById('su-username') as HTMLInputElement).value;
      const em = (document.getElementById('su-email') as HTMLInputElement).value;
      const pw = (document.getElementById('su-password') as HTMLInputElement).value;
      this.setAuthMsg('Creating account...', true);
      const res = await signUpAccount(u, em, pw);
      if (res.error) { this.setAuthMsg(res.error); return; }
      if (res.needsConfirm) {
        this.setAuthMsg('Account created! Check your email to confirm, then Sign In.', true);
        return;
      }
      if (res.session) {
        await this.enterGameOnline(res.session.user.id, res.username || u, res.session.access_token);
      }
    });

    document.getElementById('form-reset')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const em = (document.getElementById('rs-email') as HTMLInputElement).value;
      const res = await sendPasswordResetEmail(em);
      if (!res.ok) this.setAuthMsg(res.error || 'Could not send reset email.');
      else this.setAuthMsg('Password reset link sent! Check your email inbox.', true);
    });

    document.getElementById('form-newpw')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = (document.getElementById('np-password') as HTMLInputElement).value;
      const res = await updateAccountPassword(pw);
      if (!res.ok) this.setAuthMsg(res.error || 'Update failed.');
      else {
        this.setAuthMsg('Password updated! You can now sign in.', true);
        setTimeout(() => this.showAuthForm('signin'), 1400);
      }
    });

    document.getElementById('btn-guest')!.addEventListener('click', () => {
      const res = this.engine.enterGuestSession();
      document.getElementById('title-overlay')!.classList.add('hidden');
      if (res.needsClassSelect) {
        this.openClassSelectOverlay();
        return;
      }
      document.getElementById('hud')!.classList.remove('hidden');
      this.showMobileIfCoarse();
      this.buildActionDock();
      this.engine.startGame();
    });
  }

  private bindUniversalTooltips() {
    document.addEventListener('mousemove', (ev) => {
      const target = (ev.target as HTMLElement)?.closest('[data-tip-title], [data-status-id]') as HTMLElement | null;
      if (!target || this.activeModal) {
        this.hoveredStatusId = null;
        this.uiTooltip.classList.add('hidden');
        return;
      }
      const sid = target.getAttribute('data-status-id');
      if (sid) {
        this.hoveredStatusId = sid;
        this.refreshStatusTooltip(ev.clientX, ev.clientY);
        return;
      }
      this.hoveredStatusId = null;
      document.getElementById('ut-title')!.textContent = target.getAttribute('data-tip-title') ?? '';
      document.getElementById('ut-body')!.textContent = target.getAttribute('data-tip-body') ?? '';
      this.uiTooltip.classList.remove('hidden');
      this.uiTooltip.style.left = `${Math.min(window.innerWidth - 295, ev.clientX + 14)}px`;
      this.uiTooltip.style.top = `${Math.min(window.innerHeight - 130, ev.clientY + 14)}px`;
    });
    document.addEventListener('click', (ev) => {
      if (!(ev.target as HTMLElement)?.closest('#player-ctx-menu')) this.ctxMenu.classList.add('hidden');
    });
    document.addEventListener('touchstart', (ev) => {
      if (!this.ctxMenu.classList.contains('hidden') && !(ev.target as HTMLElement)?.closest('#player-ctx-menu')) {
        this.ctxMenu.classList.add('hidden');
      }
    }, { passive: true });
  }

  private lastMousePos = { x: 0, y: 0 };
  private refreshStatusTooltip(mx?: number, my?: number) {
    if (mx !== undefined && my !== undefined) this.lastMousePos = { x: mx, y: my };
    if (!this.hoveredStatusId) return;
    const info = this.lastStatusIcons.find((s) => s.id === this.hoveredStatusId);
    if (!info) { this.hoveredStatusId = null; this.uiTooltip.classList.add('hidden'); return; }
    document.getElementById('ut-title')!.textContent = info.tooltipTitle;
    document.getElementById('ut-body')!.textContent = info.tooltipBody;
    this.uiTooltip.classList.remove('hidden');
    this.uiTooltip.style.left = `${Math.min(window.innerWidth - 295, this.lastMousePos.x - 240)}px`;
    this.uiTooltip.style.top = `${Math.min(window.innerHeight - 120, this.lastMousePos.y + 16)}px`;
  }

  private openPlayerContextMenu(peer: RemotePlayer, sx: number, sy: number) {
    this.engine.mouse.downR = false;
    this.engine.mouse.downL = false;
    const isAlly = this.engine.net.allies.has(peer.id);
    const isFriend = this.engine.net.friends.has(peer.id);
    const isFlagged = this.engine.net.flaggedByMe.has(peer.id);
    const sameTeam = !!this.engine.net.teamId && peer.teamId === this.engine.net.teamId;
    const tradeBanned = this.engine.tradeBanRemainingSec > 0;

    this.ctxMenu.innerHTML = `<div class="ctx-header">${peer.username} (Lv.${peer.level})</div>`;
    const add = (label: string, cls: string, disabled: boolean, fn: () => void) => {
      const b = document.createElement('button');
      b.className = `ctx-item ${cls} ${disabled ? 'disabled' : ''}`;
      b.textContent = label;
      if (!disabled) b.addEventListener('click', () => { this.ctxMenu.classList.add('hidden'); fn(); });
      this.ctxMenu.appendChild(b);
    };

    add(isFriend ? '★ Already Friends' : 'Add Friend', '', isFriend, () => this.engine.net.sendRequest('friend', peer.id));
    add(sameTeam ? 'In Your Team' : 'Add to Team (max 4)', '', sameTeam, () => this.engine.net.sendRequest('team', peer.id));
    if (sameTeam) {
      add('Leave Team', 'danger', false, () => { void this.engine.net.leaveTeam(false); });
    }
    add(isAlly ? '🛡 Mutual Ally (Session)' : 'Set as Ally (No Betrayal)', '', isAlly, () => this.engine.net.sendRequest('ally', peer.id));
    add(tradeBanned ? `Trade Banned (${this.engine.formatSec(this.engine.tradeBanRemainingSec)})` : 'Request Trade', '', tradeBanned, () => this.engine.net.sendRequest('trade', peer.id));
    add(
      isAlly ? 'Cannot Flag Ally' : isFlagged ? '⚔ Flagged as Enemy' : '⚔ Flag as Enemy (PvP)',
      'danger',
      isAlly || sameTeam,
      () => this.engine.net.flagAsEnemy(peer.id)
    );

    this.ctxMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - 210, sx))}px`;
    this.ctxMenu.style.top = `${Math.max(8, Math.min(window.innerHeight - 235, sy))}px`;
    this.ctxMenu.classList.remove('hidden');
  }

  private renderSocialRequests(reqs: SocialRequest[]) {
    const wrap = document.getElementById('social-requests')!;
    wrap.innerHTML = '';
    const labels: Record<string, string> = {
      friend: 'Friend Request',
      team: 'Team Invite (max 4)',
      ally: 'Ally Pact (no betrayal)',
      trade: 'Trade Request'
    };
    for (const r of reqs) {
      const card = document.createElement('div');
      card.className = 'soc-req-card';
      card.innerHTML = `<div class="soc-req-title">${labels[r.kind]} • ${Math.ceil(r.remaining)}s</div><div style="font-size:11.5px;color:#cbd5e1">From <b>${r.fromName}</b></div><div class="soc-req-btns"><button class="btn-primary">Accept</button><button class="btn-secondary">Decline</button></div>`;
      const [acc, dec] = card.querySelectorAll('button');
      acc.addEventListener('click', () => this.engine.respondSocialRequest(r.id, true));
      dec.addEventListener('click', () => this.engine.respondSocialRequest(r.id, false));
      wrap.appendChild(card);
    }
  }

  private renderTradeWindow(tr: TradeSession | null) {
    const bd = document.getElementById('trade-backdrop')!;
    if (!tr) { bd.classList.add('hidden'); return; }
    bd.classList.remove('hidden');
    document.getElementById('trade-my-name')!.textContent = `${this.engine.net.username} (You) ${tr.myOffer.agreed ? '✓ AGREED' : ''}`;
    document.getElementById('trade-their-name')!.textContent = `${tr.partnerName} ${tr.theirOffer.agreed ? '✓ AGREED' : ''}`;

    const myItems = document.getElementById('trade-my-items')!;
    const offeredMounts = tr.myOffer.mounts ?? [];
    myItems.innerHTML = tr.myOffer.items.length || offeredMounts.length ? '' : '<span style="font-size:11px;color:#94a3b8">No items/dragons offered</span>';
    tr.myOffer.items.forEach((it) => {
      const chip = document.createElement('span');
      chip.className = `trade-chip rarity-${it.rarity}`;
      chip.textContent = `${it.name} ✕`;
      chip.addEventListener('click', () => this.engine.tradeRemoveItem(it.id));
      myItems.appendChild(chip);
    });
    offeredMounts.forEach((m) => {
      const chip = document.createElement('span');
      chip.className = 'trade-mount-chip';
      chip.textContent = `🐉 ${m.name} Lv.${m.level} ✕`;
      chip.addEventListener('click', () => this.engine.tradeRemoveMount(m.id));
      myItems.appendChild(chip);
    });

    const myCurr = document.getElementById('trade-my-curr')!;
    myCurr.innerHTML = '';
    (['transmutation', 'alchemy', 'chaos', 'void_shard', 'crypton'] as CurrencyType[]).forEach((c) => {
      const lab = document.createElement('label');
      const have = this.engine.currency[c] || 0;
      lab.innerHTML = `${CURRENCY_INFO[c].short} (max ${have})`;
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0'; inp.max = String(have); inp.value = String(tr.myOffer.currency[c] || 0);
      inp.addEventListener('change', () => this.engine.tradeSetCurrency(c, Number(inp.value)));
      lab.appendChild(inp); myCurr.appendChild(lab);
    });

    const bag = document.getElementById('trade-my-bag')!;
    bag.innerHTML = '';
    this.engine.ownedMounts.forEach((m) => {
      const chip = document.createElement('span');
      chip.className = 'trade-mount-chip';
      chip.textContent = `🐉 ${m.name} Lv.${m.level}`;
      chip.addEventListener('click', () => this.engine.tradeAddMount(m.id));
      bag.appendChild(chip);
    });
    this.engine.inventory.slice(0, 20).forEach((it) => {
      const chip = document.createElement('span');
      chip.className = `trade-chip rarity-${it.rarity}`;
      chip.textContent = it.name;
      chip.addEventListener('click', () => this.engine.tradeAddItem(it.id));
      bag.appendChild(chip);
    });

    const theirItems = document.getElementById('trade-their-items')!;
    const theirMounts = tr.theirOffer.mounts ?? [];
    theirItems.innerHTML =
      tr.theirOffer.items.length || theirMounts.length
        ? [
            ...theirMounts.map((m) => `<span class="trade-mount-chip">🐉 ${m.name} Lv.${m.level}</span>`),
            ...tr.theirOffer.items.map((it) => `<span class="trade-chip rarity-${it.rarity}">${it.name}</span>`)
          ].join('')
        : '<span style="font-size:11px;color:#94a3b8">Nothing offered yet</span>';

    document.getElementById('trade-their-curr')!.innerHTML =
      `<div style="font-size:11px;color:#e8c780">Transmute: ${tr.theirOffer.currency.transmutation} • Alchemy: ${tr.theirOffer.currency.alchemy} • Chaos: ${tr.theirOffer.currency.chaos} • Shards: ${tr.theirOffer.currency.void_shard || 0} • <b style="color:#fb923c">Crypton: ${tr.theirOffer.currency.crypton || 0}</b></div>`;
    document.getElementById('trade-their-status')!.textContent = tr.theirOffer.agreed ? '✓ Partner Agreed!' : 'Waiting for agreement...';
    document.getElementById('trade-countdown-label')!.textContent =
      tr.status === 'countdown' && tr.countdown !== null ? `Completing trade in ${Math.max(0, tr.countdown).toFixed(1)}s...` : '';
    document.getElementById('trade-agree-btn')!.textContent = tr.myOffer.agreed ? 'Unagree' : 'Agree to Trade';
  }

  private buildActionDock() {
    const fg = document.getElementById('flask-group')!;
    fg.innerHTML = '';
    [
      { key: '1', icon: 'flask_life', color: '#e04248', title: 'Life Flask (1)', body: 'Restores 45% HP.' },
      { key: '2', icon: 'flask_mana', color: '#3b8ce6', title: 'Mana Flask (2)', body: 'Restores 65% Mana.' },
      { key: '3', icon: 'flask_quick', color: '#e6b83c', title: 'Quicksilver Flask (3)', body: '+38% Move Speed for 4.5s.' }
    ].forEach((f, idx) => {
      const el = document.createElement('div');
      el.className = 'flask-slot'; el.setAttribute('data-tip-title', f.title); el.setAttribute('data-tip-body', f.body);
      el.innerHTML = `<div class="flask-fill" id="flask-fill-${idx}" style="background:${f.color};height:100%"></div><span class="slot-key">${f.key}</span><div class="slot-icon"></div>`;
      el.querySelector('.slot-icon')!.appendChild(this.iconEl(f.icon));
      el.addEventListener('click', () => this.engine.useFlask(idx));
      fg.appendChild(el);
    });

    const sg = document.getElementById('skill-group')!;
    sg.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const sid = this.engine.equippedSkills[i] ?? DEFAULT_EQUIPPED_SKILLS[i];
      const def = SKILLS[sid] ?? SKILLS.split_arrow;
      const key = SKILL_SLOT_KEYS[i];
      const el = document.createElement('div');
      el.className = 'skill-slot'; el.id = `skill-slot-${i}`;
      el.setAttribute('data-tip-title', `${def.name} (${key})`);
      el.setAttribute('data-tip-body', def.description);
      el.innerHTML = `<span class="slot-key">${key}</span><div class="slot-icon" id="skill-ico-${i}"></div><div class="slot-cd hidden" id="skill-cd-${i}"></div><div class="slot-sockets" id="skill-sock-${i}"></div>`;
      const ico = el.querySelector(`#skill-ico-${i}`)!;
      ico.appendChild(this.iconEl(`skill_${sid}`));
      ico.setAttribute('data-sid', sid);
      el.addEventListener('click', () => this.engine.castSkillSlot(i));
      sg.appendChild(el);
    }

    const smg = document.getElementById('summon-group')!;
    smg.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const el = document.createElement('div');
      el.className = 'summon-slot empty'; el.id = `summon-slot-${i}`;
      el.innerHTML = `<span class="slot-key">${i + 4}</span><div class="slot-icon" id="summon-ico-${i}"></div><div class="slot-cd hidden" id="summon-cd-${i}"></div><span class="slot-count hidden" id="summon-cnt-${i}"></span>`;
      el.addEventListener('click', () => this.engine.castSummonSlot(i));
      smg.appendChild(el);
    }
  }

  private bindMobileTouch() {
    const joyZone = document.getElementById('touch-joy-zone')!;
    const joy = document.getElementById('touch-joystick')!;
    const knob = document.getElementById('touch-stick-knob')!;
    let joyTouchId: number | null = null;
    let jcx = 0, jcy = 0;
    const maxR = 34;

    const findTouch = (list: TouchList, id: number): Touch | null => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    };

    const updateStick = (t: Touch) => {
      let rx = t.clientX - jcx;
      let ry = t.clientY - jcy;
      const dist = Math.hypot(rx, ry);
      if (dist > maxR) {
        rx = (rx / dist) * maxR;
        ry = (ry / dist) * maxR;
      }
      knob.style.transform = `translate(${rx}px, ${ry}px)`;
      this.engine.setTouchMove(rx / maxR, ry / maxR);
    };

    // Flexible floating-origin joystick: wherever you touch near the corner becomes its center!
    joyZone.addEventListener('touchstart', (e) => {
      if (joyTouchId !== null || e.changedTouches.length === 0) return;
      e.preventDefault();
      this.engine.audio.unlock();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      jcx = Math.max(54, Math.min(window.innerWidth * 0.44, t.clientX));
      jcy = Math.max(96, Math.min(window.innerHeight - 54, t.clientY));
      joy.style.left = `${jcx - 46}px`;
      joy.style.top = `${jcy - 46}px`;
      joy.style.bottom = 'auto';
      joy.classList.add('active');
      knob.style.transform = 'translate(0px, 0px)';
      this.engine.setTouchMove(0, 0);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      if (joyTouchId === null) return;
      const t = findTouch(e.touches, joyTouchId);
      if (!t) return;
      e.preventDefault();
      updateStick(t);
    }, { passive: false });

    const endJoy = (e: TouchEvent) => {
      if (joyTouchId === null) return;
      if (findTouch(e.changedTouches, joyTouchId)) {
        joyTouchId = null;
        joy.style.left = '';
        joy.style.top = '';
        joy.style.bottom = '';
        joy.classList.remove('active');
        knob.style.transform = '';
        this.engine.setTouchMove(0, 0);
      }
    };
    joyZone.addEventListener('touchend', endJoy);
    joyZone.addEventListener('touchcancel', endJoy);

    // ATK supports tap & hold auto-fire with smart threat/movement aiming
    const fireBtn = document.getElementById('tb-fire')!;
    fireBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.engine.audio.unlock();
      this.engine.setMobileMode(true);
      this.engine.setMobileHoldFire(true);
      this.engine.castSkillSlot(0);
    }, { passive: false });
    const endFire = () => this.engine.setMobileHoldFire(false);
    fireBtn.addEventListener('touchend', endFire);
    fireBtn.addEventListener('touchcancel', endFire);

    const bindSlotBtn = (id: string, slotIdx: number) => {
      document.getElementById(id)!.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.engine.audio.unlock();
        this.engine.setMobileMode(true);
        this.engine.castSkillSlot(slotIdx);
      }, { passive: false });
    };
    bindSlotBtn('tb-arc', 1);
    bindSlotBtn('tb-dash', 2);
    bindSlotBtn('tb-rain', 3);
    bindSlotBtn('tb-vaal', 4);
    document.getElementById('tb-ride')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.engine.audio.unlock();
      this.engine.toggleMount();
    }, { passive: false });
    document.getElementById('tb-interact')!.addEventListener('touchstart', (e) => {
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
    }, { passive: false });

    // Mobile Fullscreen & Collapsible Drawer / Minimap toggles
    document.getElementById('btn-fullscreen')?.addEventListener('click', () => this.toggleMobileFullscreen());
    document.getElementById('btn-title-fullscreen')?.addEventListener('click', () => this.toggleMobileFullscreen());
    document.addEventListener('fullscreenchange', () => this.syncFullscreenUi());
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreenUi());

    const topRight = document.getElementById('hud-topright');
    const mobMenuBtn = document.getElementById('btn-mobile-menu');
    mobMenuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!topRight) return;
      const open = topRight.classList.toggle('mobile-menu-open');
      mobMenuBtn.classList.toggle('active', open);
    });
    document.querySelectorAll('.mob-drawer-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        topRight?.classList.remove('mobile-menu-open');
        mobMenuBtn?.classList.remove('active');
      });
    });
    const mmWrap = document.getElementById('minimap-wrap');
    mmWrap?.addEventListener('click', () => {
      if (this.engine.mobileMode) mmWrap.classList.toggle('mobile-mm-collapsed');
    });

    // Show mobile fullscreen button on title screen immediately if on mobile/tablet/iPhone
    if (this.isMobileDevice()) {
      document.getElementById('btn-title-fullscreen')?.classList.remove('hidden');
      this.syncFullscreenUi();
    }
  }

  private bindControls() {
    document.getElementById('btn-respawn')!.addEventListener('click', () => {
      document.getElementById('death-overlay')!.classList.add('hidden');
      this.engine.respawnAtWaystone();
    });
    document.getElementById('btn-victory-continue')!.addEventListener('click', () => document.getElementById('victory-overlay')!.classList.add('hidden'));
    document.getElementById('btn-victory-reset')!.addEventListener('click', () => { document.getElementById('victory-overlay')!.classList.add('hidden'); this.engine.resetNewGame(); });

    document.getElementById('btn-bag')!.addEventListener('click', () => this.toggleModal('bag'));
    document.getElementById('btn-tree')!.addEventListener('click', () => this.toggleModal('tree'));
    document.getElementById('btn-gems')!.addEventListener('click', () => this.toggleModal('gems'));
    document.getElementById('btn-summons')!.addEventListener('click', () => this.toggleModal('summons'));
    document.getElementById('btn-quests')!.addEventListener('click', () => this.toggleModal('quests'));
    document.getElementById('quest-tracker')!.addEventListener('click', () => this.toggleModal('quests'));
    document.getElementById('btn-map')!.addEventListener('click', () => this.toggleModal('map'));
    document.getElementById('btn-shop')?.addEventListener('click', () => this.toggleModal('shop'));
    document.getElementById('btn-ride')?.addEventListener('click', () => this.engine.toggleMount());
    document.getElementById('btn-audio')!.addEventListener('click', () => this.showToast(this.engine.audio.toggleMute() ? 'Audio muted' : 'Audio enabled'));
    document.getElementById('btn-gfx')?.addEventListener('click', () => this.toggleModal('gfx'));
    document.getElementById('btn-guide')!.addEventListener('click', () => this.toggleGuideOverlay());
    document.getElementById('btn-close-guide')!.addEventListener('click', () => this.toggleGuideOverlay(false));
    document.getElementById('btn-toggle-jumpscares')?.addEventListener('click', (e) => {
      const on = this.engine.toggleJumpscares();
      (e.currentTarget as HTMLButtonElement).textContent = `👻 Wilderness Jumpscares: ${on ? 'ON' : 'OFF'}`;
    });
    document.getElementById('btn-server-mode')?.addEventListener('click', () => {
      void this.engine.toggleSoloServerMode();
    });
    document.getElementById('territory-pill')?.addEventListener('click', () => {
      if (this.engine.started) this.setTabPlayerList(!this.tabListOpen);
    });
    document.getElementById('btn-leave-team')?.addEventListener('click', () => {
      void this.engine.net.leaveTeam(false);
    });
    document.getElementById('btn-party-leave')?.addEventListener('click', () => {
      void this.engine.net.leaveTeam(false);
    });
    document.getElementById('btn-logout')!.addEventListener('click', async () => {
      this.engine.saveGame();
      await this.engine.net.leaveTeam(true);
      await leavePublicServer(this.engine.net.userId);
      await this.engine.net.leaveServerChannel();
      await this.engine.net.leaveGlobalChat();
      await this.engine.net.leaveChannel();
      await supabase.auth.signOut();
      window.location.reload();
    });

    document.getElementById('trade-agree-btn')!.addEventListener('click', () => this.engine.tradeToggleAgree());
    document.getElementById('trade-cancel-btn')!.addEventListener('click', () => this.engine.tradeCancel());
    document.getElementById('trade-close-btn')!.addEventListener('click', () => this.engine.tradeCancel());
    document.getElementById('modal-close')!.addEventListener('click', () => this.closeModal());
    this.modalBackdrop.addEventListener('click', (e) => { if (e.target === this.modalBackdrop) this.closeModal(); });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (!this.engine.started || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Tab' || e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.setTabPlayerList(true);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'enter' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (!this.chatOpen && !this.activeModal && !this.engine.activeTrade && !this.engine.dead) {
          e.preventDefault();
          e.stopPropagation();
          this.openChatInput();
        }
        return;
      }
      if (k === 'escape') {
        this.setTabPlayerList(false);
        this.closeChatInput();
        this.closeQuickWheelFn?.();
        this.closeModal();
        this.toggleGuideOverlay(false);
        this.ctxMenu.classList.add('hidden');
      }
      else if (k === 'b' || k === 'i') this.toggleModal('bag');
      else if (k === 't') this.toggleModal('tree');
      else if (k === 'g') this.toggleModal('gems');
      else if (k === 'u') this.toggleModal('summons');
      else if (k === 'j') this.toggleModal('quests');
      else if (k === 'm') this.toggleModal('map');
      else if (k === 'p') this.toggleModal('shop');
      else if (k === 'h') this.engine.toggleMount();
      else if (k === 'n') this.showToast(this.engine.audio.toggleMute() ? 'Audio muted' : 'Audio enabled');
      else if (k === 'o') this.toggleModal('gfx');
      else if (e.key === 'F9' || e.code === 'F9') {
        e.preventDefault();
        const active = this.engine.toggleDebugRedMoon();
        this.showToast(active ? '🩸 Red Moon forced ON [F9]' : '☀ Red Moon forced OFF [F9]');
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Tab' || e.code === 'Tab') this.setTabPlayerList(false);
    });
    window.addEventListener('blur', () => {
      this.setTabPlayerList(false);
    });
  }

  private setTabPlayerList(show: boolean) {
    this.tabListOpen = show;
    const el = document.getElementById('tab-player-list');
    if (!el) return;
    el.classList.toggle('hidden', !show);
    if (show && this.lastHudSnap) this.renderTabPlayerList(this.lastHudSnap);
  }

  private renderTabPlayerList(snap: HudSnapshot) {
    const title = document.getElementById('tab-srv-title');
    const sub = document.getElementById('tab-srv-sub');
    const rows = document.getElementById('tab-rows');
    const footer = document.getElementById('tab-footer');
    if (!title || !sub || !rows || !footer) return;

    if (snap.soloServerMode) {
      title.textContent = 'PRIVATE SOLO SERVER (1/1)';
      sub.textContent = 'Locked • Other players cannot join you';
      footer.textContent = 'Click 🌐 Pub to rejoin Public Servers (#1–#99 • 8 players max)';
    } else {
      title.textContent = `SERVER #${snap.serverShard} • PUBLIC (${snap.serverPlayerCount}/${snap.serverMaxPlayers})`;
      sub.textContent = 'PC ↔ Mobile Cross-Play • Priority Fill #1–#99';
      footer.textContent = 'Hold TAB to view players • Click 🔒 Solo to play privately';
    }

    rows.innerHTML = '';
    for (const p of snap.serverRoster) {
      const row = document.createElement('div');
      row.className = `tab-row ${p.isSelf ? 'self' : ''}`;

      const plat = document.createElement('span');
      plat.className = 'tab-plat';
      plat.textContent = p.platform === 'mobile' ? '📱' : '🖥';
      plat.title = p.platform === 'mobile' ? 'Mobile / Tablet' : 'PC / Desktop';

      const cls = document.createElement('span');
      const isSup = p.characterClass === 'support';
      cls.className = `tab-cls ${isSup ? 'sup' : 'dps'}`;
      cls.textContent = isSup ? '✨ SUP' : '⚔ DPS';

      const name = document.createElement('span');
      name.className = 'tab-name';
      const prefix = p.isEnemy ? '⚠ ' : p.isAlly ? '🛡 ' : p.isTeammate ? '👥 ' : p.isFriend ? '★ ' : '';
      name.textContent = `${prefix}${p.username}${p.isSelf ? ' (You)' : ''}`;
      if (p.isEnemy) name.style.color = '#f87171';
      else if (p.isAlly) name.style.color = '#4ade80';
      else if (p.teamColor) name.style.color = p.teamColor;

      const mapEl = document.createElement('span');
      mapEl.className = 'tab-map';
      mapEl.textContent = MAPS[p.mapId]?.name || p.mapId;

      const lv = document.createElement('span');
      lv.className = 'tab-lv';
      lv.textContent = `Lv.${p.level}`;

      const ping = document.createElement('span');
      ping.className = 'tab-ping';
      ping.innerHTML = '<i></i><i></i><i></i><i></i>';

      row.append(plat, cls, name, mapEl, lv, ping);
      rows.appendChild(row);
    }
  }

  private toggleGuideOverlay(force?: boolean) {
    const el = document.getElementById('ui-guide-overlay')!;
    const show = force !== undefined ? force : el.classList.contains('hidden');
    if (show) {
      this.uiTooltip.classList.add('hidden');
      this.tooltip.classList.add('hidden');
    }
    el.classList.toggle('hidden', !show);
    this.engine.paused = show || !!this.activeModal;
  }

  toggleModal(id: Exclude<ModalId, null>) {
    this.engine.audio.unlock(); this.engine.audio.playClick();
    if (this.activeModal === id) this.closeModal(); else this.openModal(id);
  }

  openModal(id: Exclude<ModalId, null>) {
    document.getElementById('ui-guide-overlay')!.classList.add('hidden');
    this.activeModal = id; this.engine.paused = true;
    this.engine.keys.clear(); this.engine.mouse.downL = false; this.engine.mouse.downR = false;
    this.selectedCurrency = null; this.uiTooltip.classList.add('hidden');
    const win = this.modalBackdrop.querySelector('.modal-window');
    if (win) {
      win.classList.toggle('poe-tree-modal', id === 'tree');
      win.classList.toggle('gems-modal', id === 'gems');
    }
    if (id === 'gems') {
      this.dismantleMode = false;
      this.selectedStashIndices.clear();
      this.gemsLeftScrollTop = 0;
      this.gemsRightScrollTop = 0;
      if (!this.engine.equippedSkills.includes(this.selectedSkill) && this.engine.equippedSkills[0]) {
        this.selectedSkill = this.engine.equippedSkills[0];
      }
    }
    if (id === 'map') this.atlasSagaFilter = 'all';
    this.modalBackdrop.classList.remove('hidden'); this.renderModal();
  }

  closeModal() {
    if (this.cleanupTreeModal) { this.cleanupTreeModal(); this.cleanupTreeModal = null; }
    this.refreshActiveTreeUi = null;
    if (this.treeRafId) { cancelAnimationFrame(this.treeRafId); this.treeRafId = 0; }
    if (this.shopPreviewRafId) { cancelAnimationFrame(this.shopPreviewRafId); this.shopPreviewRafId = 0; }
    if (this.shopThreePreview) { this.shopThreePreview.destroy(); this.shopThreePreview = null; }
    this.activeModal = null; this.selectedCurrency = null; this.engine.paused = false;
    this.engine.keys.clear(); this.engine.mouse.downL = false; this.engine.mouse.downR = false;
    const win = this.modalBackdrop.querySelector('.modal-window');
    if (win) {
      win.classList.remove('poe-tree-modal');
      win.classList.remove('gems-modal');
    }
    this.tooltip.classList.add('hidden'); this.modalBackdrop.classList.add('hidden');
  }

  private updateHud(snap: HudSnapshot) {
    this.lastHudSnap = snap;
    document.getElementById('hp-fill')!.style.width = `${(snap.hp / Math.max(1, snap.maxHp)) * 100}%`;
    const shieldFill = document.getElementById('shield-fill');
    if (shieldFill) {
      const pct = snap.shield > 0 ? Math.min(100, (snap.shield / Math.max(1, snap.maxHp)) * 100) : 0;
      shieldFill.style.width = `${pct}%`;
    }
    document.getElementById('hp-text')!.textContent = snap.shield > 0
      ? `${snap.hp} / ${snap.maxHp} (+${snap.shield})`
      : `${snap.hp} / ${snap.maxHp}`;
    document.getElementById('mana-fill')!.style.width = `${(snap.mana / Math.max(1, snap.maxMana)) * 100}%`;
    document.getElementById('mana-text')!.textContent = `${snap.mana} / ${snap.maxMana}`;
    document.getElementById('level-badge')!.textContent = `LV ${snap.level}`;
    const clsBadge = document.getElementById('class-badge');
    if (clsBadge) {
      const isSup = snap.characterClass === 'support';
      clsBadge.className = `class-badge ${isSup ? 'sup' : 'dps'}`;
      clsBadge.textContent = isSup ? '✨ SUP' : '⚔ DPS';
      clsBadge.title = isSup ? 'Permanent Class: Support' : 'Permanent Class: Damage Dealer';
    }
    document.getElementById('tp-dot')!.style.background = snap.territoryColor;
    document.getElementById('tp-name')!.textContent = snap.territoryName;
    document.getElementById('tp-lv')!.textContent = snap.territoryLv;
    document.getElementById('tp-online')!.textContent = this.engine.mobileMode
      ? (snap.soloServerMode ? '🔒 Solo' : `S#${snap.serverShard} (${snap.serverPlayerCount}/${snap.serverMaxPlayers})`)
      : snap.soloServerMode
      ? `🔒 Private Solo (1/1)`
      : `● Server #${snap.serverShard} • ${snap.serverPlayerCount}/${snap.serverMaxPlayers} Online`;

    const dnPill = document.getElementById('daynight-pill');
    if (dnPill && snap.dayNight) {
      const dn = snap.dayNight;
      dnPill.classList.toggle('night-active', dn.isNight);
      dnPill.classList.toggle('redmoon-active', !!dn.redMoonActive);
      const ico = document.getElementById('dn-icon');
      const lbl = document.getElementById('dn-label');
      const bon = document.getElementById('dn-bonus');
      if (ico) ico.textContent = dn.redMoonActive ? '🩸' : dn.phase === 'night' ? '🌙' : dn.phase === 'dusk' ? '🌇' : dn.phase === 'dawn' ? '🌅' : '☀';
      if (lbl) lbl.textContent = dn.redMoonActive ? 'RED MOON' : this.engine.mobileMode ? (dn.phase === 'day' ? 'Day' : dn.phase === 'night' ? 'Night' : dn.label) : dn.label;
      if (bon) bon.textContent = dn.redMoonActive
        ? (this.engine.mobileMode ? '☠ +Loot' : '☠ +60% Luck • [F9]')
        : this.engine.mobileMode
        ? (dn.isNight ? 'Danger' : `+${dn.luckBonusPct}%`)
        : (dn.isNight ? 'Shades • Hidden Threats' : `+${dn.luckBonusPct}% Luck`);
    }

    const srvBtn = document.getElementById('btn-server-mode');
    if (srvBtn) {
      srvBtn.classList.toggle('solo-active', snap.soloServerMode);
      const ico = srvBtn.querySelector('span');
      const lbl = document.getElementById('srv-mode-lbl');
      if (snap.soloServerMode) {
        if (ico) ico.textContent = '🌐';
        if (lbl) lbl.textContent = 'Pub';
        srvBtn.setAttribute('data-tip-title', 'Join Public Servers');
        srvBtn.setAttribute('data-tip-body', 'Auto-join an active non-full server (#1–#99, 8 players max) or Server #1 with PC ↔ Mobile cross-play.');
      } else {
        if (ico) ico.textContent = '🔒';
        if (lbl) lbl.textContent = 'Solo';
        srvBtn.setAttribute('data-tip-title', 'Switch to Private Solo Server');
        srvBtn.setAttribute('data-tip-body', 'Leave public servers and play privately where other players cannot join you.');
      }
    }
    if (this.tabListOpen) this.renderTabPlayerList(snap);

    const teamPill = document.getElementById('team-pill');
    if (teamPill) {
      teamPill.classList.toggle('hidden', !snap.inTeam);
      if (snap.inTeam) {
        document.getElementById('team-dot')!.style.background = snap.teamColor || '#38bdf8';
        document.getElementById('team-pill-text')!.textContent =
          `Team (${snap.teamSize}/4) • ${snap.isTeamLeader ? '👑 Leader' : snap.teamLeaderName}`;
      }
    }

    // Conquer Online–Style Right-Side Team Party Panel (HP, Shield & Mana bars)
    const partyPanel = document.getElementById('team-party-panel');
    const partyList = document.getElementById('team-party-list');
    if (partyPanel && partyList) {
      partyPanel.classList.toggle('hidden', !snap.inTeam);
      if (snap.inTeam) {
        document.getElementById('party-dot')!.style.background = snap.teamColor || '#38bdf8';
        document.getElementById('party-head-text')!.textContent = `PARTY (${snap.teamRoster.length}/4)`;
        // Reuse existing party member cards so mouseenter/mouseleave hover stays rock-solid on minimap!
        const nextIds = `${snap.isTeamLeader ? 'L' : 'M'}|${snap.teamRoster.map((m) => m.id).join('|')}`;
        if (partyList.dataset.rosterKey !== nextIds) {
          partyList.dataset.rosterKey = nextIds;
          partyList.innerHTML = '';
          for (const m of snap.teamRoster) {
            const canLeaderPing = snap.isTeamLeader && !m.isSelf;
            const card = document.createElement('div');
            card.dataset.mid = m.id;
            card.className = `party-member ${m.isSelf ? 'self' : ''} ${canLeaderPing ? 'leader-pingable' : ''}`;
            card.title = m.isSelf
              ? 'You'
              : canLeaderPing
              ? 'Hover to highlight on minimap • Click to ping (5s) • Right-click for menu'
              : 'Hover to highlight on minimap • Click for menu';

            const top = document.createElement('div');
            top.className = 'pm-top';
            const avatar = document.createElement('span');
            avatar.className = `pm-avatar ${m.characterClass === 'support' ? 'support' : 'dps'}`;
            avatar.textContent = m.characterClass === 'support' ? '✨' : '⚔';
            const nm = document.createElement('span');
            nm.className = 'pm-name';
            const lv = document.createElement('span');
            lv.className = 'pm-lv';
            top.append(avatar, nm, lv);

            const hpBar = document.createElement('div');
            hpBar.className = 'pm-bar pm-hp-bar';
            const mpBar = document.createElement('div');
            mpBar.className = 'pm-bar pm-mp-bar';
            card.append(top, hpBar, mpBar);

            if (!m.isSelf) {
              card.addEventListener('pointerenter', () => {
                this.engine.setHoveredTeammate(m.id);
              });
              card.addEventListener('pointerleave', () => {
                if (this.engine.hoveredTeammateId === m.id) this.engine.setHoveredTeammate(null);
              });
              if (canLeaderPing) {
                card.addEventListener('click', () => {
                  this.engine.pingTeammateOnMap(m.id, m.username);
                });
                card.addEventListener('contextmenu', (ev) => {
                  ev.preventDefault();
                  const rp = this.engine.net.remotePlayers.get(m.id);
                  if (rp) this.openPlayerContextMenu(rp, ev.clientX, ev.clientY);
                });
              } else {
                card.addEventListener('click', (ev) => {
                  const rp = this.engine.net.remotePlayers.get(m.id);
                  if (rp) this.openPlayerContextMenu(rp, ev.clientX, ev.clientY);
                });
              }
            }
            partyList.appendChild(card);
          }
        }
        // Update live vitals in-place (zero green flashing circle on the side card itself!)
        for (const m of snap.teamRoster) {
          const card = partyList.querySelector(`[data-mid="${CSS.escape(m.id)}"]`) as HTMLElement | null;
          if (!card) continue;
          card.classList.toggle('dead', !m.alive || m.hp <= 0);
          const nm = card.querySelector('.pm-name');
          const lv = card.querySelector('.pm-lv');
          const speaking = m.isSelf
            ? !!this.engine.voice?.isPeerSpeaking('__local__')
            : !!this.engine.voice?.isPeerSpeaking(m.id);
          if (nm) nm.textContent = `${speaking ? '🔊 ' : ''}${m.isLeader ? '👑 ' : ''}${m.username}`;
          if (lv) lv.textContent = `Lv.${m.level}`;
          const hpPct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
          const shPct = m.shield > 0 ? Math.max(0, Math.min(100, (m.shield / Math.max(1, m.maxHp)) * 100)) : 0;
          const mpPct = Math.max(0, Math.min(100, (m.mana / Math.max(1, m.maxMana)) * 100));
          const hpBar = card.querySelector('.pm-hp-bar');
          const mpBar = card.querySelector('.pm-mp-bar');
          if (hpBar) hpBar.innerHTML = `<div class="pm-fill-hp" style="width:${hpPct.toFixed(1)}%"></div>${shPct > 0 ? `<div class="pm-fill-shield" style="width:${shPct.toFixed(1)}%"></div>` : ''}<span class="pm-bar-txt">${m.hp}/${m.maxHp}${m.shield > 0 ? ` +${m.shield}` : ''}</span>`;
          if (mpBar) mpBar.innerHTML = `<div class="pm-fill-mp" style="width:${mpPct.toFixed(1)}%"></div><span class="pm-bar-txt">${m.mana}/${m.maxMana}</span>`;
        }
      }
    }
    document.getElementById('mm-map-name')!.textContent = snap.mapName.toUpperCase();
    document.getElementById('mm-zoom-label')!.textContent = `${snap.zoomPct}%`;

    const zp = document.getElementById('zoom-pill')!;
    zp.classList.toggle('hidden', this.engine.zoomDisplayTimer <= 0);
    if (this.engine.zoomDisplayTimer > 0) zp.textContent = `Zoom ${snap.zoomPct}%`;

    const vb = document.getElementById('void-banner')!;
    if (snap.voidAlert.active) {
      vb.classList.remove('hidden');
      document.getElementById('void-banner-text')!.textContent = `VOID BREACH OPEN • ${Math.ceil(snap.voidAlert.remaining)}s — Flashing purple icon on Minimap!`;
    } else if (snap.voidAlert.inVoid && snap.voidAlert.returnTimer > 0) {
      vb.classList.remove('hidden');
      document.getElementById('void-banner-text')!.textContent = `AZATHUL SLAIN — Returning in ${snap.voidAlert.returnTimer.toFixed(1)}s...`;
    } else if (snap.voidAlert.inVoid) {
      vb.classList.remove('hidden');
      document.getElementById('void-banner-text')!.textContent = `CO-OP VOID SANCTUM — Defeat Azathul or use Cyan Escape Portal!`;
    } else vb.classList.add('hidden');

    // Right-side live status icons with live-refreshing tooltips!
    this.lastStatusIcons = snap.statusIcons;
    const sbBar = document.getElementById('status-icons-bar')!;
    const statusHtml = snap.statusIcons
      .map((s) => `<div class="status-chip" data-status-id="${s.id}" style="border-color:${s.color};color:${s.color}"><span>${s.icon}</span><span>${s.label}</span></div>`)
      .join('');
    if (statusHtml !== this.statusMarkup) sbBar.innerHTML = this.statusMarkup = statusHtml;
    if (this.hoveredStatusId) this.refreshStatusTooltip();

    document.getElementById('tree-badge')!.classList.toggle('hidden', snap.unspentPassives <= 0);
    document.getElementById('tree-badge')!.textContent = String(snap.unspentPassives);
    document.getElementById('quest-badge')!.classList.toggle('hidden', snap.claimableQuests <= 0);
    document.getElementById('quest-badge')!.textContent = String(snap.claimableQuests);
    document.getElementById('summon-badge')!.classList.toggle('hidden', snap.ownedSummonCount <= 0);
    document.getElementById('summon-badge')!.textContent = String(snap.ownedSummonCount);

    const qtHead = document.querySelector('#quest-tracker .qt-head span');
    if (qtHead) qtHead.textContent = `Quests • T${snap.questTier}`;
    const questHtml = snap.activeQuests.length === 0
      ? `<div class="qt-row done"><span>Ascend to Tier ${snap.questTier + 1}!</span><span>CLAIM</span></div>`
      : snap.activeQuests.map((q) => `<div class="qt-row ${q.complete ? 'done' : ''}"><span>${q.title}</span><span>${q.complete ? 'CLAIM' : `${q.progress}/${q.target}`}</span></div>`).join('');

    if (questHtml !== this.questMarkup) document.getElementById('qt-list')!.innerHTML = this.questMarkup = questHtml;
    document.getElementById('xp-bar-fill')!.style.width = `${(snap.xp / Math.max(1, snap.xpNeeded)) * 100}%`;
    document.getElementById('xp-text')!.textContent = `${snap.xp} / ${snap.xpNeeded} XP • Vaal ${snap.vaalSouls}/100`;

    snap.flasks.forEach((f, i) => { const el = document.getElementById(`flask-fill-${i}`); if (el) el.style.height = `${(f.charges / Math.max(1, f.max)) * 100}%`; });
    document.getElementById('skill-group')!.classList.toggle('silenced-lock', snap.silenced);
    document.getElementById('summon-group')!.classList.toggle('silenced-lock', snap.silenced);

    document.getElementById('btn-ride')?.classList.toggle('active', snap.isMounted);
    document.getElementById('tb-ride')?.classList.toggle('active', snap.isMounted);
    const tbFire = document.getElementById('tb-fire');
    const tbArc = document.getElementById('tb-arc');
    if (snap.isMounted && snap.equippedMount) {
      const dd = DRAGONS[snap.equippedMount.dragonId];
      if (tbFire) tbFire.textContent = dd.skill1.shortLabel;
      if (tbArc) tbArc.textContent = dd.skill2.shortLabel;
    } else {
      if (tbFire) tbFire.textContent = 'ATK';
      if (tbArc) tbArc.textContent = 'ARC';
    }

    snap.skills.forEach((s) => {
      const se = document.getElementById(`skill-slot-${s.slotIndex}`);
      const ico = document.getElementById(`skill-ico-${s.slotIndex}`);
      const ce = document.getElementById(`skill-cd-${s.slotIndex}`);
      const sk = document.getElementById(`skill-sock-${s.slotIndex}`);
      const def = SKILLS[s.id];
      if (!se || !ico || !ce || !sk || !def) return;

      // Dynamically swap Slots 0 & 1 to Ridable Dragon Skills when flying!
      if (snap.isMounted && snap.equippedMount && (s.slotIndex === 0 || s.slotIndex === 1)) {
        const dd = DRAGONS[snap.equippedMount.dragonId];
        const ds = s.slotIndex === 0 ? dd.skill1 : dd.skill2;
        const dKey = `dragon_${snap.equippedMount.dragonId}_${s.slotIndex}`;
        if (ico.getAttribute('data-sid') !== dKey) {
          ico.innerHTML = '';
          ico.appendChild(this.iconEl(dKey));
          ico.setAttribute('data-sid', dKey);
          se.setAttribute('data-tip-title', `🐉 ${ds.name} (${s.keyLabel})`);
          se.setAttribute('data-tip-body', ds.description);
          se.style.borderColor = ds.color;
        }
        const dcd = snap.dragonSkillCds[s.slotIndex];
        se.classList.remove('vaal-ready');
        if (dcd > 0.12) { ce.classList.remove('hidden'); ce.textContent = dcd.toFixed(1); }
        else ce.classList.add('hidden');
        if (sk.firstChild) sk.replaceChildren();
        delete sk.dataset.sockets;
        return;
      }

      if (ico.getAttribute('data-sid') !== s.id) {
        ico.innerHTML = '';
        ico.appendChild(this.iconEl(`skill_${s.id}`));
        ico.setAttribute('data-sid', s.id);
        se.setAttribute('data-tip-title', `${def.name} (${s.keyLabel})`);
        se.setAttribute('data-tip-body', def.description);
        se.style.borderColor = def.color;
      }
      if (s.isVaal) {
        se.classList.toggle('vaal-ready', s.vaalReady);
        ce.classList.toggle('hidden', s.vaalReady);
        if (!s.vaalReady) ce.textContent = `${snap.vaalSouls}%`;
      } else {
        se.classList.remove('vaal-ready');
        if (s.cd > 0.12) { ce.classList.remove('hidden'); ce.textContent = s.cd.toFixed(1); }
        else ce.classList.add('hidden');
      }
      const sockets = def.maxSockets + '/' + s.gems.length;
      if (sk.dataset.sockets === sockets) return;
      sk.dataset.sockets = sockets;
      sk.innerHTML = Array.from({ length: def.maxSockets }).map((_, idx) => `<span class="socket-pip ${idx < s.gems.length ? 'filled' : ''}"></span>`).join('');
    });

    snap.summonSlots.forEach((s, i) => {
      const el = document.getElementById(`summon-slot-${i}`), ico = document.getElementById(`summon-ico-${i}`), cd = document.getElementById(`summon-cd-${i}`), cnt = document.getElementById(`summon-cnt-${i}`);
      if (!el || !ico || !cd || !cnt) return;
      if (!s.id) { el.classList.add('empty'); ico.innerHTML = ''; cd.classList.add('hidden'); cnt.classList.add('hidden'); }
      else {
        const def = SUMMON_SKILLS[s.id]; el.classList.remove('empty'); el.style.borderColor = def.color;
        if (ico.getAttribute('data-sid') !== s.id) { ico.innerHTML = ''; ico.appendChild(this.iconEl(`summon_${s.id}`)); ico.setAttribute('data-sid', s.id); }
        el.setAttribute('data-tip-title', `${def.name} [Key ${i + 4}]`);
        el.setAttribute('data-tip-body', s.activeCount > 0
          ? `Active: ${s.activeCount} unit(s) • ${Math.ceil(s.activeLifeSec)}s until decay (then 45s CD).`
          : s.cd > 0.1
          ? `Recharging: ${Math.ceil(s.cd)}s cooldown remaining.`
          : `Ready! Lasts 30s, then 45s CD after decay or death.`);
        cd.classList.toggle('hidden', s.cd <= 0.1);
        if (s.cd > 0.1) cd.textContent = `${Math.ceil(s.cd)}s`;
        cnt.classList.toggle('hidden', s.activeCount <= 0);
        if (s.activeCount > 0) cnt.textContent = `×${s.activeCount} ${Math.ceil(s.activeLifeSec)}s`;
      }
    });

    const bh = document.getElementById('boss-hud')!;
    if (snap.boss) {
      bh.classList.remove('hidden');
      const tag = document.getElementById('boss-tag')!;
      tag.textContent = snap.boss.isUltra ? 'ULTRA MYTHICAL' : snap.boss.isElite ? 'ELITE BOSS' : 'BOSS';
      tag.classList.toggle('mini', !snap.boss.isElite && !snap.boss.isUltra);
      tag.classList.toggle('ultra', !!snap.boss.isUltra);
      document.getElementById('boss-title')!.textContent = snap.boss.name;
      document.getElementById('boss-level')!.textContent = `Lv. ${snap.boss.level}`;
      document.getElementById('boss-bar-fill')!.style.width = `${(snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100}%`;
      document.getElementById('boss-hp-text')!.textContent = `${snap.boss.hp.toLocaleString()} / ${snap.boss.maxHp.toLocaleString()}`;
      const sr = document.getElementById('boss-skills-row');
      if (sr) {
        if (snap.boss.isUltra && ((snap.boss.passives?.length ?? 0) > 0 || (snap.boss.actives?.length ?? 0) > 0)) {
          sr.classList.remove('hidden');
          sr.innerHTML = [
            ...(snap.boss.passives ?? []).map((p) => `<span class="bs-pill passive">Passive: ${p}</span>`),
            ...(snap.boss.actives ?? []).map((a) => `<span class="bs-pill active">Active: ${a}</span>`)
          ].join('');
        } else {
          sr.classList.add('hidden');
          sr.innerHTML = '';
        }
      }
    } else bh.classList.add('hidden');

    const ip = document.getElementById('interact-prompt')!;
    ip.classList.toggle('hidden', !snap.interactPrompt || !!this.activeModal);
    if (snap.interactPrompt) ip.textContent = snap.interactPrompt;
    document.getElementById('btn-audio')!.classList.toggle('active', snap.muted);
    if (this.activeModal === 'gfx') {
      const badge = document.getElementById('gfx-fps-badge');
      if (badge) {
        const fps = this.engine.getLiveFps();
        badge.textContent = `${fps} FPS`;
        badge.className = `gfx-fps-badge ${fps >= 50 ? '' : fps >= 32 ? 'warn' : 'low'}`;
      }
    }
  }

  private showTerritoryBanner(name: string, sub: string) {
    const el = document.getElementById('territory-banner')!;
    document.getElementById('tb-name')!.textContent = name; document.getElementById('tb-sub')!.textContent = sub;
    el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }

  private teamDismissTimer: number | null = null;
  private showTeamDismissedBanner() {
    const b = document.getElementById('team-dismissed-banner')!;
    if (this.teamDismissTimer !== null) clearTimeout(this.teamDismissTimer);
    b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    this.teamDismissTimer = window.setTimeout(() => {
      b.classList.add('hidden');
      this.teamDismissTimer = null;
    }, 1000);
  }

  private showToast(msg: string, cls?: string) {
    const c = document.getElementById('toast-container')!;
    const t = document.createElement('div'); t.className = `toast ${cls ?? ''}`; t.textContent = msg;
    c.appendChild(t); setTimeout(() => t.remove(), 2900);
  }

  private showDeath(lostXp: number) {
    document.getElementById('death-sub')!.textContent = `Lost ${lostXp} XP progress. Respawn to reclaim your path.`;
    document.getElementById('death-overlay')!.classList.remove('hidden');
  }

  private showItemTooltip(item: EquipmentItem, ev: MouseEvent, hint: string) {
    const tt = this.tooltip; tt.classList.remove('hidden');
    const clsTag = item.itemClass === 'support' ? ' • [SUPPORT GEAR]' : '';
    tt.innerHTML = `<div class="tt-header"><div class="tt-name rarity-${item.rarity}">${item.name}</div><div class="tt-base">${item.baseName} • ${item.slot.toUpperCase()} • iLvl ${item.level}${clsTag}</div></div><div class="tt-stat">${item.implicit.label}</div>${item.affixes.map((a) => `<div class="tt-affix">${a.label}</div>`).join('')}${item.flavor ? `<div class="tt-flavor">"${item.flavor}"</div>` : ''}<div class="tt-hint">${hint}</div>`;
    tt.style.left = `${Math.min(window.innerWidth - 285, ev.clientX + 14)}px`;
    tt.style.top = `${Math.min(window.innerHeight - 200, ev.clientY + 14)}px`;
  }

  private hideTooltip() { this.tooltip.classList.add('hidden'); }

  private renderModal() {
    if (this.cleanupTreeModal) { this.cleanupTreeModal(); this.cleanupTreeModal = null; }
    this.refreshActiveTreeUi = null;
    if (this.treeRafId) { cancelAnimationFrame(this.treeRafId); this.treeRafId = 0; }
    if (this.shopPreviewRafId) { cancelAnimationFrame(this.shopPreviewRafId); this.shopPreviewRafId = 0; }
    if (this.shopThreePreview) { this.shopThreePreview.destroy(); this.shopThreePreview = null; }
    this.hideTooltip(); this.modalBody.innerHTML = ''; this.modalBody.scrollTop = 0;
    if (this.activeModal === 'bag') this.renderBagModal();
    else if (this.activeModal === 'tree') this.renderTreeModal();
    else if (this.activeModal === 'gems') this.renderGemsModal();
    else if (this.activeModal === 'summons') this.renderSummonsModal();
    else if (this.activeModal === 'quests') this.renderQuestsModal();
    else if (this.activeModal === 'map') this.renderMapModal();
    else if (this.activeModal === 'shop') this.renderShopModal();
    else if (this.activeModal === 'gfx') this.renderGfxModal();
    this.modalSubtitle.textContent = `LIVE • UNTARGETABLE • ${this.modalSubtitle.textContent}`;
  }

  private renderBagModal() {
    const cnt = this.engine.inventory.length;
    this.modalTitle.textContent = 'Inventory & Crafting';
    this.modalSubtitle.textContent = `Unlimited Capacity (${cnt} ${cnt === 1 ? 'item' : 'items'} carried) • Kills: ${this.engine.kills}`;
    const layout = document.createElement('div'); layout.className = 'inv-layout';
    const left = document.createElement('div'); left.className = 'panel-box'; left.innerHTML = `<div class="panel-title">Equipped Gear</div>`;
    const eqGrid = document.createElement('div'); eqGrid.className = 'equip-grid';
    (['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet'] as EquipSlot[]).forEach((s) => {
      const it = this.engine.equipped[s], cell = document.createElement('div'); cell.className = 'equip-slot';
      if (it) {
        const ic = document.createElement('div'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(it.iconKey));
        const info = document.createElement('div'); info.style.minWidth = '0';
        info.innerHTML = `<div class="equip-label">${s}</div><div class="equip-name rarity-${it.rarity}">${it.name}</div>`;
        cell.append(ic, info);
        cell.addEventListener('mousemove', (ev) => this.showItemTooltip(it, ev, 'Click to unequip'));
        cell.addEventListener('mouseleave', () => this.hideTooltip());
        cell.addEventListener('click', () => this.engine.unequipSlot(s));
      } else cell.innerHTML = `<div class="equip-label" style="width:100%;text-align:center">${s}</div>`;
      eqGrid.appendChild(cell);
    });
    const st = this.engine.stats;
    const stats = document.createElement('div'); stats.className = 'stats-list';
    const supStats = this.engine.characterClass === 'support'
      ? `<span>Heal Pwr: <b>+${Math.round(st.healPower)}%</b></span><span>Shield Str: <b>+${Math.round(st.shieldPower)}%</b></span><span>Aura Pwr: <b>+${Math.round(st.auraEffect)}%</b></span><span>Ward: <b>+${Math.round(st.threatWard)}%</b></span>`
      : '';
    stats.innerHTML = `<span>Life: <b>${Math.round(st.maxHp)}</b></span><span>Mana: <b>${Math.round(st.maxMana)}</b></span><span>Phys: <b>${Math.round(st.physDmg)}</b></span><span>Ele: <b>${Math.round(st.fireDmg + st.coldDmg + st.lightDmg)}</b></span><span>Crit: <b>${st.critChance}%</b></span><span>Armour: <b>${Math.round(st.armor)}</b></span>${supStats}`;

    // Smart Equip Best Analyzer (reads Passive Tree + Skills + Preference!)
    const profile = this.engine.getSmartBuildProfile();
    const smartBox = document.createElement('div'); smartBox.className = 'smart-equip-box';
    smartBox.innerHTML = `<div class="smart-head"><span>🧠 ${profile.label}</span><span style="color:#94a3b8;font-size:9.5px">${profile.topStats.join(' • ')}</span></div>`;
    const prefRow = document.createElement('div'); prefRow.className = 'pref-row';
    const prefs: { id: EquipPreference; label: string }[] = [
      { id: 'auto', label: 'Auto' },
      { id: 'dps', label: 'DPS' },
      { id: 'tank', label: 'Tank' },
      { id: 'elemental', label: 'Ele' },
      { id: 'speed_mf', label: 'MF/Spd' },
      { id: 'support', label: 'Sup' }
    ];
    prefs.forEach((p) => {
      const pb = document.createElement('button');
      pb.className = `pref-btn ${this.engine.equipPreference === p.id ? 'active' : ''}`;
      pb.textContent = p.label;
      pb.addEventListener('click', () => {
        this.engine.setEquipPreference(p.id);
        this.renderModal();
      });
      prefRow.appendChild(pb);
    });
    const bestBtn = document.createElement('button');
    bestBtn.id = 'btn-equip-best';
    bestBtn.className = 'btn-primary';
    bestBtn.style.cssText = 'width:100%;padding:7px 10px;font-size:12px;margin-top:6px;';
    bestBtn.textContent = '✦ Equip Best';
    bestBtn.setAttribute('data-tip-title', `Smart Equip Best (${profile.label})`);
    bestBtn.setAttribute(
      'data-tip-body',
      `Analyzes your ${this.engine.allocatedPassives.size} allocated passive nodes, active skills & preference to equip highest-matching gear. Top weights: ${profile.topStats.join(', ')}.`
    );
    bestBtn.addEventListener('click', () => this.engine.equipBestGear());
    smartBox.append(prefRow, bestBtn);

    // Ridable Dragon Mount Slot (Cannot drop on death • Tradable!)
    const mountBox = document.createElement('div');
    mountBox.className = 'mount-slot-box';
    const eqMount = this.engine.getEquippedMount();
    mountBox.innerHTML = `<div class="mount-slot-head"><span>🐉 RIDABLE MOUNT SLOT</span><span style="font-size:9px;color:#86efac">No Drop • Tradable</span></div>`;
    if (eqMount) {
      const ds = getDragonStats(eqMount.dragonId, eqMount.level, this.engine.stats);
      const mr = document.createElement('div');
      mr.className = 'mount-row eq';
      const ic = document.createElement('div'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(`mount_${eqMount.dragonId}`));
      const info = document.createElement('div'); info.style.flex = '1';
      info.innerHTML = `<b style="color:#fef08a">${eqMount.name} • Lv.${eqMount.level}/10</b><div style="font-size:9.5px;color:#cbd5e1">HP +${ds.hp} • ATK ${ds.atk} • ${ds.flySpeedMult}× Spd</div>`;
      const rideBtn = document.createElement('button');
      rideBtn.className = this.engine.isMounted ? 'btn-primary' : 'btn-secondary';
      rideBtn.style.cssText = 'padding:3px 7px;font-size:10px;';
      rideBtn.textContent = this.engine.isMounted ? 'Land' : 'Fly [H]';
      rideBtn.addEventListener('click', () => { this.engine.toggleMount(); this.renderModal(); });
      mr.append(ic, info, rideBtn);
      mountBox.appendChild(mr);
    } else {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:10.5px;color:#94a3b8;text-align:center;padding:4px;';
      empty.textContent = 'Empty — Acquire a Dragon in Mythical Shop [P]';
      mountBox.appendChild(empty);
    }
    if (this.engine.ownedMounts.length > 0) {
      const list = document.createElement('div'); list.className = 'mount-owned-list';
      this.engine.ownedMounts.forEach((m) => {
        if (m.id === eqMount?.id) return;
        const row = document.createElement('div'); row.className = 'mount-row';
        const ic = document.createElement('div'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(`mount_${m.dragonId}`));
        const txt = document.createElement('span'); txt.style.flex = '1'; txt.textContent = `${m.name} (Lv.${m.level}/10)`;
        const eb = document.createElement('button'); eb.className = 'btn-secondary'; eb.style.cssText = 'padding:2px 6px;font-size:9.5px;'; eb.textContent = 'Equip';
        eb.addEventListener('click', () => this.engine.equipMount(m.id));
        row.append(ic, txt, eb);
        list.appendChild(row);
      });
      mountBox.appendChild(list);
    }
    left.append(eqGrid, stats, smartBox, mountBox);

    const right = document.createElement('div'); right.className = 'panel-box';
    right.innerHTML = `<div class="panel-title">Currency Orbs & Unlimited Backpack</div>`;
    const cBar = document.createElement('div'); cBar.className = 'currency-bar';
    (['transmutation', 'alchemy', 'chaos', 'void_shard', 'crypton'] as CurrencyType[]).forEach((c) => {
      const btn = document.createElement('button');
      btn.className = `curr-btn ${this.selectedCurrency === c ? 'selected' : ''}`;
      if (c === 'void_shard') btn.style.borderColor = '#c026d3';
      if (c === 'crypton') { btn.style.borderColor = '#fb923c'; btn.style.background = 'rgba(124,45,18,0.6)'; }
      btn.setAttribute('data-tip-title', CURRENCY_INFO[c].name);
      btn.setAttribute('data-tip-body', CURRENCY_INFO[c].desc);
      const ic = document.createElement('span'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(CURRENCY_INFO[c].iconKey));
      btn.append(ic, document.createTextNode(`${CURRENCY_INFO[c].short} (${this.engine.currency[c] || 0})`));
      btn.addEventListener('click', () => {
        if (c === 'void_shard') {
          this.showToast(`Void Shards (${this.engine.currency.void_shard || 0}/100): Open a Void Breach Portal in Atlas [M].`, 'void');
          return;
        }
        if (c === 'crypton') {
          this.openModal('shop');
          return;
        }
        this.selectedCurrency = this.selectedCurrency === c ? null : c;
        this.renderModal();
      });
      cBar.appendChild(btn);
    });
    const sa = document.createElement('button'); sa.className = 'btn-secondary'; sa.style.marginLeft = 'auto'; sa.style.padding = '4px 9px'; sa.style.fontSize = '11px'; sa.textContent = 'Salvage Normals';
    sa.addEventListener('click', () => this.engine.salvageAllNormals());
    cBar.appendChild(sa); right.appendChild(cBar);

    const fBar = document.createElement('div'); fBar.className = 'filter-tabs';
    (['all', 'unique', 'rare', 'magic', 'normal'] as const).forEach((f) => {
      const b = document.createElement('button'); b.className = `filter-tab ${this.invFilter === f ? 'active' : ''}`; b.textContent = f.toUpperCase();
      b.addEventListener('click', () => { this.invFilter = f; this.renderModal(); }); fBar.appendChild(b);
    });
    right.appendChild(fBar);

    const bg = document.createElement('div'); bg.className = 'bag-grid';
    this.engine.inventory.filter((it) => this.invFilter === 'all' || it.rarity === this.invFilter).forEach((it) => {
      const cell = document.createElement('div'); cell.className = `bag-slot r-${it.rarity}`;
      const ic = document.createElement('div'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(it.iconKey));
      cell.appendChild(ic);
      if (this.engine.isSmartUpgrade(it)) {
        const up = document.createElement('span');
        up.className = 'bag-upg-badge';
        up.textContent = '▲';
        cell.appendChild(up);
      }
      cell.addEventListener('mousemove', (ev) => this.showItemTooltip(it, ev, this.selectedCurrency ? `Apply ${CURRENCY_INFO[this.selectedCurrency].short}` : 'LMB Equip • RMB Salvage'));
      cell.addEventListener('mouseleave', () => this.hideTooltip());
      cell.addEventListener('click', () => {
        if (this.selectedCurrency) { this.engine.useCurrencyOnItem(this.selectedCurrency, it.id); this.selectedCurrency = null; this.renderModal(); }
        else this.engine.equipItem(it.id);
      });
      cell.addEventListener('contextmenu', (ev) => { ev.preventDefault(); this.engine.salvageItem(it.id); });
      bg.appendChild(cell);
    });
    right.appendChild(bg); layout.append(left, right); this.modalBody.appendChild(layout);
  }

  private renderSummonsModal() {
    this.modalTitle.textContent = `Summons & Legions — ${SUMMON_ORDER.length} Races`;
    this.modalSubtitle.textContent = '10% drop on Mini-Bosses • 20% on Elite Bosses • 24s active decay • 68s CD after decay or death • +1 unit at Lv.6/9/12';
    const grid = document.createElement('div'); grid.className = 'summons-grid';
    SUMMON_ORDER.forEach((sid) => {
      const def = SUMMON_SKILLS[sid], lv = this.engine.summonLevels[sid] ?? 0, owned = lv > 0;
      const mapLv = MAPS[this.engine.world.id]?.bossLevel ?? 1;
      const st = getSummonStats(sid, Math.max(1, lv), this.engine.level, mapLv, this.engine.getPlayerBonusDmg());
      const card = document.createElement('div'); card.className = `summon-card ${owned ? 'owned' : 'locked'}`;
      card.innerHTML = `<div class="sc-head"><div class="item-icon"></div><div><div class="sc-name" style="color:${def.color}">${def.name} ${owned ? `• Lv.${lv}` : '• Locked'}</div><div class="sc-race">${def.race} • ${def.traitLabel}</div></div></div><div style="font-size:11px;color:#cbd5e1">${def.description}</div><div class="sc-stats"><span>Units: <b>${st.count}</b></span><span>HP: <b>${st.maxHp}</b></span><span>Atk: <b>${st.damage}</b></span><span>Spd: <b>${st.speed}</b></span></div><div class="sc-slots"></div>`;
      card.querySelector('.item-icon')!.appendChild(this.iconEl(`summon_${sid}`));
      const srow = card.querySelector('.sc-slots')!;
      if (owned) {
        for (let i = 0; i < 4; i++) {
          const isEq = this.engine.equippedSummons[i] === sid;
          const b = document.createElement('button'); b.className = isEq ? 'btn-primary' : 'btn-secondary'; b.style.padding = '3px 8px'; b.style.fontSize = '10.5px';
          b.textContent = isEq ? `Key [${i + 4}] ✓` : `Set [${i + 4}]`;
          b.addEventListener('click', () => this.engine.equipSummon(sid, i)); srow.appendChild(b);
        }
      }
      grid.appendChild(card);
    });
    this.modalBody.appendChild(grid);
  }

  private renderQuestsModal() {
    const tier = this.engine.questTier;
    const tInfo = getQuestTierInfo(tier);
    const items = QUESTS.map((q) => {
      const sq = getScaledQuest(q, tier);
      const st = this.engine.quests[q.id] ?? { progress: 0, claimed: false };
      const done = st.progress >= sq.target;
      const pct = Math.min(100, (st.progress / Math.max(1, sq.target)) * 100);
      return { sq, st, done, pct };
    });

    const claimedCnt = items.filter((x) => x.st.claimed).length;
    const readyCnt = items.filter((x) => !x.st.claimed && x.done).length;
    const activeCnt = items.filter((x) => !x.st.claimed && !x.done).length;
    const tierPct = Math.round((claimedCnt / Math.max(1, items.length)) * 100);

    this.modalTitle.textContent = `Infinite Quest Log — ${tInfo.name}`;
    this.modalSubtitle.textContent = `Clearing all ${items.length} quests resets them at Tier ${tier + 1} with harder goals & bigger rewards!`;

    // Infinite Tier Ascension Banner
    const banner = document.createElement('div');
    banner.className = 'quest-tier-banner';
    banner.style.borderColor = tInfo.color;
    banner.innerHTML = `
      <div class="qtb-top">
        <div class="qtb-title" style="color:${tInfo.color}">⚡ ${tInfo.name}</div>
        <div class="qtb-meta">
          <span>${tInfo.diffMultLabel}</span>
          <span>•</span>
          <span>${tInfo.rewardMultLabel}</span>
          <span>•</span>
          <span>Lifetime Done: <b>${this.engine.totalQuestsCompleted.toLocaleString()}</b></span>
        </div>
      </div>
      <div class="qtb-bar-outer">
        <div class="qtb-bar-fill" style="width:${tierPct}%;background:${tInfo.color}"></div>
        <span class="qtb-bar-txt">${claimedCnt} / ${items.length} Cleared — Complete all to Ascend to Tier ${tier + 1} (+2 Passive Pts, +${25 * tier} Crypton, +${20 * tier} Void Shards)</span>
      </div>
    `;
    this.modalBody.appendChild(banner);

    // Filter tabs + Claim All Ready button
    const controls = document.createElement('div');
    controls.className = 'quest-controls-row';
    const tabs = document.createElement('div');
    tabs.className = 'filter-tabs';
    tabs.style.margin = '0';
    ([
      ['all', `All (${items.length})`],
      ['ready', `Ready (${readyCnt})`],
      ['active', `Active (${activeCnt})`],
      ['claimed', `Claimed (${claimedCnt})`]
    ] as const).forEach(([id, label]) => {
      const b = document.createElement('button');
      b.className = `filter-tab ${this.questFilter === id ? 'active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => { this.questFilter = id; this.renderModal(); });
      tabs.appendChild(b);
    });
    controls.appendChild(tabs);

    if (readyCnt > 0) {
      const claimAll = document.createElement('button');
      claimAll.className = 'btn-primary';
      claimAll.style.cssText = 'padding:5px 12px;font-size:11.5px;white-space:nowrap;';
      claimAll.textContent = `✦ Claim All Ready (${readyCnt})`;
      claimAll.addEventListener('click', () => this.engine.claimAllReadyQuests());
      controls.appendChild(claimAll);
    }
    this.modalBody.appendChild(controls);

    const filtered = items
      .filter((x) => {
        if (this.questFilter === 'ready') return !x.st.claimed && x.done;
        if (this.questFilter === 'active') return !x.st.claimed && !x.done;
        if (this.questFilter === 'claimed') return x.st.claimed;
        return true;
      })
      .sort((a, b) => {
        if (a.st.claimed !== b.st.claimed) return a.st.claimed ? 1 : -1;
        if (a.done !== b.done) return a.done ? -1 : 1;
        return b.pct - a.pct;
      });

    const list = document.createElement('div');
    list.className = 'quest-list';
    if (filtered.length === 0) {
      list.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:18px;font-size:12px;">No quests match this filter.</div>`;
    } else {
      filtered.forEach(({ sq, st, done, pct }) => {
        const card = document.createElement('div');
        card.className = `quest-card ${st.claimed ? 'claimed' : done ? 'complete' : ''}`;
        card.innerHTML = `
          <div style="flex:1;min-width:0">
            <div class="qc-title">${sq.title} <span class="qc-tier-tag" style="border-color:${tInfo.color};color:${tInfo.color}">T${tier}</span></div>
            <div class="qc-desc">${sq.description}</div>
            <div class="qc-prog-bar"><div class="qc-prog-fill ${done || st.claimed ? 'done' : ''}" style="width:${pct}%"></div></div>
            <div class="qc-reward">Reward: ${sq.rewardText}</div>
          </div>
          <div class="qc-right"></div>
        `;
        const right = card.querySelector('.qc-right')!;
        if (st.claimed) {
          right.innerHTML = '<span style="color:#6ee7b7;font-weight:700;font-size:11.5px">✓ Claimed</span>';
        } else if (done) {
          const btn = document.createElement('button');
          btn.className = 'btn-primary';
          btn.textContent = 'Claim';
          btn.addEventListener('click', () => this.engine.claimQuest(sq.id));
          right.appendChild(btn);
        } else {
          right.innerHTML = `<b>${st.progress.toLocaleString()} / ${sq.target.toLocaleString()}</b>`;
        }
        list.appendChild(card);
      });
    }
    this.modalBody.appendChild(list);
  }

  private renderGfxModal() {
    const s = this.engine.getGraphicsSettings();
    const b = this.engine.getActiveQualityBudget();
    const fps = this.engine.getLiveFps();
    const resPct = this.engine.getRenderScalePct();
    const fpsCls = fps >= 50 ? '' : fps >= 32 ? 'warn' : 'low';
    const curRenderScale = Math.round((s.renderScale ?? 1.0) * 100);
    const curParticlePct = Math.round((s.particleDensity ?? b.particleScale) * 100);
    const curWater = s.waterQuality ?? b.waterQuality;
    const curShadow = s.shadowQuality ?? b.shadowQuality;
    const curFoliage = s.foliageAnim ?? b.terrainAnimations;
    const curBloom = s.bloomEnabled ?? b.bloom;
    this.modalTitle.textContent = 'Graphics & VFX Settings';
    this.modalSubtitle.textContent = 'Presets, Water Shader, Shadows, Resolution & Comfort Controls';
    this.modalBody.innerHTML = `
      <div class="gfx-panel">
        <div class="gfx-top-row">
          <div>
            <div style="font-weight:700;color:#fef3c7;font-size:13.5px">Target: 60 FPS Cross-Play</div>
            <div style="font-size:11px;color:#94a3b8">Dynamic 3D scale: ${resPct}% • Changes apply live and save automatically.</div>
          </div>
          <span class="gfx-fps-badge ${fpsCls}" id="gfx-fps-badge">${fps} FPS</span>
        </div>
        <div>
          <div class="gfx-section-label">Visual Quality Preset</div>
          <div class="gfx-preset-row" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">
            <button type="button" class="gfx-preset-btn ${s.quality === 'auto' ? 'active' : ''}" data-gfx-q="auto">
              <span class="gfx-preset-name">Auto</span>
              <span class="gfx-preset-sub">Hardware-aware adaptive quality</span>
            </button>
            <button type="button" class="gfx-preset-btn ${s.quality === 'ultra_smooth' ? 'active' : ''}" data-gfx-q="ultra_smooth">
              <span class="gfx-preset-name">Ultra Smooth</span>
              <span class="gfx-preset-sub">Max FPS, no water/foliage anim</span>
            </button>
            <button type="button" class="gfx-preset-btn ${s.quality === 'low' ? 'active' : ''}" data-gfx-q="low">
              <span class="gfx-preset-name">Low</span>
              <span class="gfx-preset-sub">Fast lighting, low water &amp; shadows</span>
            </button>
            <button type="button" class="gfx-preset-btn ${s.quality === 'medium' ? 'active' : ''}" data-gfx-q="medium">
              <span class="gfx-preset-name">Medium</span>
              <span class="gfx-preset-sub">Balanced ripples, fog &amp; shadows</span>
            </button>
            <button type="button" class="gfx-preset-btn ${s.quality === 'high' ? 'active' : ''}" data-gfx-q="high">
              <span class="gfx-preset-name">High</span>
              <span class="gfx-preset-sub">High water, bloom &amp; full shadows</span>
            </button>
            <button type="button" class="gfx-preset-btn ${s.quality === 'ultra_hd' ? 'active' : ''}" data-gfx-q="ultra_hd">
              <span class="gfx-preset-name">Ultra HD</span>
              <span class="gfx-preset-sub">Max resolution, shafts &amp; VFX</span>
            </button>
          </div>
        </div>
        <div class="gfx-slider-card" style="gap:10px">
          <div>
            <div class="gfx-slider-head">
              <span>Render Resolution Scale</span>
              <span class="gfx-slider-val" id="gfx-res-val">${curRenderScale}%</span>
            </div>
            <input class="gfx-slider" id="gfx-res-slider" type="range" min="60" max="125" step="5" value="${curRenderScale}" />
          </div>
          <div>
            <div class="gfx-slider-head">
              <span>Particle &amp; Spell Density</span>
              <span class="gfx-slider-val" id="gfx-part-val">${curParticlePct}%</span>
            </div>
            <input class="gfx-slider" id="gfx-part-slider" type="range" min="25" max="125" step="5" value="${curParticlePct}" />
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
            <div>
              <div class="gfx-slider-head" style="margin-bottom:4px"><span>Water Shader Quality</span></div>
              <div style="display:flex;gap:4px">
                ${(['off', 'low', 'medium', 'high'] as const).map((lv) => `<button type="button" class="gfx-preset-btn ${curWater === lv ? 'active' : ''}" style="padding:4px 6px;flex:1;align-items:center;text-align:center" data-gfx-water="${lv}"><span style="font-size:11px;font-weight:700;text-transform:capitalize">${lv}</span></button>`).join('')}
              </div>
            </div>
            <div>
              <div class="gfx-slider-head" style="margin-bottom:4px"><span>Shadow Quality</span></div>
              <div style="display:flex;gap:4px">
                ${(['off', 'low', 'medium', 'high'] as const).map((lv) => `<button type="button" class="gfx-preset-btn ${curShadow === lv ? 'active' : ''}" style="padding:4px 6px;flex:1;align-items:center;text-align:center" data-gfx-shadow="${lv}"><span style="font-size:11px;font-weight:700;text-transform:capitalize">${lv}</span></button>`).join('')}
              </div>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <button type="button" class="gfx-preset-btn ${curFoliage ? 'active' : ''}" style="padding:6px 10px;flex:1" id="gfx-foliage-btn">
              <span style="font-size:11.5px;font-weight:700">Foliage &amp; Wind Anim: ${curFoliage ? 'ON' : 'OFF'}</span>
            </button>
            <button type="button" class="gfx-preset-btn ${curBloom ? 'active' : ''}" style="padding:6px 10px;flex:1" id="gfx-bloom-btn">
              <span style="font-size:11.5px;font-weight:700">Bloom Glow: ${curBloom ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <div>
            <div class="gfx-slider-head">
              <span>Screen Shake Intensity</span>
              <span class="gfx-slider-val" id="gfx-shake-val">${Math.round(s.shakeIntensity * 100)}%</span>
            </div>
            <input class="gfx-slider" id="gfx-shake-slider" type="range" min="0" max="100" step="5" value="${Math.round(s.shakeIntensity * 100)}" />
          </div>
          <div>
            <div class="gfx-slider-head">
              <span>Flash &amp; Bloom Intensity</span>
              <span class="gfx-slider-val" id="gfx-flash-val">${Math.round(s.flashIntensity * 100)}%</span>
            </div>
            <input class="gfx-slider" id="gfx-flash-slider" type="range" min="0" max="100" step="5" value="${Math.round(s.flashIntensity * 100)}" />
          </div>
        </div>
        <div class="gfx-note">
          HUD and text always remain native crisp resolution independently of 3D scale. Add ?perf=1 to the URL for live frame-time telemetry.
        </div>
      </div>
    `;
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-gfx-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.gfxQ as 'auto' | 'ultra_smooth' | 'low' | 'medium' | 'high' | 'ultra_hd';
        this.engine.setGraphicsSettings({ quality: q }, true);
        this.showToast(`Graphics preset set to ${q.replace('_', ' ').toUpperCase()}`);
        this.renderGfxModal();
      });
    });
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-gfx-water]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = btn.dataset.gfxWater as 'off' | 'low' | 'medium' | 'high';
        this.engine.setGraphicsSettings({ waterQuality: lv });
        this.renderGfxModal();
      });
    });
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-gfx-shadow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = btn.dataset.gfxShadow as 'off' | 'low' | 'medium' | 'high';
        this.engine.setGraphicsSettings({ shadowQuality: lv });
        this.renderGfxModal();
      });
    });
    document.getElementById('gfx-foliage-btn')?.addEventListener('click', () => {
      this.engine.setGraphicsSettings({ foliageAnim: !curFoliage });
      this.renderGfxModal();
    });
    document.getElementById('gfx-bloom-btn')?.addEventListener('click', () => {
      this.engine.setGraphicsSettings({ bloomEnabled: !curBloom });
      this.renderGfxModal();
    });
    const resEl = document.getElementById('gfx-res-slider') as HTMLInputElement | null;
    const resVal = document.getElementById('gfx-res-val');
    resEl?.addEventListener('input', () => {
      const pct = Number(resEl.value);
      if (resVal) resVal.textContent = `${pct}%`;
      this.engine.setGraphicsSettings({ renderScale: pct / 100 });
    });
    const partEl = document.getElementById('gfx-part-slider') as HTMLInputElement | null;
    const partVal = document.getElementById('gfx-part-val');
    partEl?.addEventListener('input', () => {
      const pct = Number(partEl.value);
      if (partVal) partVal.textContent = `${pct}%`;
      this.engine.setGraphicsSettings({ particleDensity: pct / 100 });
    });
    const shakeEl = document.getElementById('gfx-shake-slider') as HTMLInputElement | null;
    const shakeVal = document.getElementById('gfx-shake-val');
    shakeEl?.addEventListener('input', () => {
      const pct = Number(shakeEl.value);
      if (shakeVal) shakeVal.textContent = `${pct}%`;
      this.engine.setGraphicsSettings({ shakeIntensity: pct / 100 });
    });
    const flashEl = document.getElementById('gfx-flash-slider') as HTMLInputElement | null;
    const flashVal = document.getElementById('gfx-flash-val');
    flashEl?.addEventListener('input', () => {
      const pct = Number(flashEl.value);
      if (flashVal) flashVal.textContent = `${pct}%`;
      this.engine.setGraphicsSettings({ flashIntensity: pct / 100 });
    });
  }

  private renderShopModal() {
    const have = this.engine.currency.crypton ?? 0;
    this.modalTitle.textContent = 'Mythical Crypton Shop';
    this.modalSubtitle.textContent = 'Crypton drops 100% (50–200) from Ultra Mythical Bosses (every 10 minutes • unique per map • shared with team!)';

    const topBar = document.createElement('div');
    topBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;';
    const tabs = document.createElement('div'); tabs.className = 'filter-tabs'; tabs.style.margin = '0';
    ([
      ['dragons', '🐉 Ridable Dragons'],
      ['skills', '✦ Mythical Skills'],
      ['gear', '⚔ Mythic Equipment']
    ] as const).forEach(([id, lbl]) => {
      const b = document.createElement('button');
      b.className = `filter-tab ${this.shopTab === id ? 'active' : ''}`;
      b.textContent = lbl;
      b.addEventListener('click', () => { this.shopTab = id; this.renderModal(); });
      tabs.appendChild(b);
    });
    const pill = document.createElement('div');
    pill.className = 'crypton-pill';
    const cIcon = document.createElement('span'); cIcon.style.cssText = 'width:18px;height:18px;display:inline-flex;'; cIcon.appendChild(this.iconEl('orb_crypton'));
    pill.append(cIcon, document.createTextNode(`${have.toLocaleString()} Crypton`));
    topBar.append(tabs, pill);
    this.modalBody.appendChild(topBar);

    const grid = document.createElement('div'); grid.className = 'shop-grid';
    if (this.shopTab === 'dragons') {
      const previews: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; dragonId: (typeof DRAGON_ORDER)[number]; hovered: boolean }[] = [];
      DRAGON_ORDER.forEach((did) => {
        const def = DRAGONS[did];
        const ownedInstances = this.engine.ownedMounts.filter((m) => m.dragonId === did);
        const st = getDragonStats(did, 1, this.engine.stats);
        const card = document.createElement('div');
        card.className = `shop-card ${ownedInstances.length ? 'owned' : ''}`;
        card.innerHTML = `
          <div class="dragon-preview-stage" style="border-color:${def.glowColor}66">
            <canvas class="dragon-preview-canvas" width="220" height="118"></canvas>
            <span class="dp-badge">LIVE MODEL</span>
          </div>
          <div class="shop-card-head">
            <div class="item-icon"></div>
            <div><div class="shop-name" style="color:${def.glowColor}">${def.name}</div><div class="shop-tag">${def.styleTag}</div></div>
          </div>
          <div style="font-size:11px;color:#cbd5e1">${def.description}</div>
          <div class="shop-stats"><span>HP: <b>${st.hp}</b></span><span>ATK: <b>${st.atk}</b></span><span>Fly: <b>${st.flySpeedMult}×</b></span><span>Max: <b>Lv.10</b></span></div>
          <div style="font-size:10px;color:#fde68a"><b>[LMB] ${def.skill1.name}:</b> ${def.skill1.cooldown}s CD • 20% MP</div>
          <div style="font-size:10px;color:#fed7aa"><b>[RMB/Q] ${def.skill2.name}:</b> ${def.skill2.cooldown}s CD • 35% MP</div>
        `;
        const pCanvas = card.querySelector('.dragon-preview-canvas') as HTMLCanvasElement;
        const pCtx = pCanvas.getContext('2d')!;
        const entry = { canvas: pCanvas, ctx: pCtx, dragonId: did, hovered: false };
        previews.push(entry);
        const stage = card.querySelector('.dragon-preview-stage')!;
        stage.addEventListener('mouseenter', () => { entry.hovered = true; });
        stage.addEventListener('mouseleave', () => { entry.hovered = false; });
        stage.addEventListener('touchstart', () => { entry.hovered = !entry.hovered; }, { passive: true });
        card.querySelector('.item-icon')!.appendChild(this.iconEl(`mount_${did}`));
        const buyBtn = document.createElement('button');
        buyBtn.className = have >= def.priceCrypton ? 'btn-primary' : 'btn-secondary';
        buyBtn.style.cssText = 'margin-top:auto;padding:6px;font-size:11.5px;';
        buyBtn.textContent = `Buy for ${def.priceCrypton} Crypton`;
        buyBtn.addEventListener('click', () => this.engine.buyDragon(did));
        card.appendChild(buyBtn);

        ownedInstances.forEach((inst) => {
          const ist = getDragonStats(inst.dragonId, inst.level, this.engine.stats);
          const upBtn = document.createElement('button');
          upBtn.className = 'btn-secondary';
          upBtn.style.cssText = 'padding:5px;font-size:10.5px;border-color:#fb923c;';
          upBtn.textContent = inst.level >= 10
            ? `★ Lv.10/10 MAX (HP ${ist.hp} • ATK ${ist.atk})`
            : `Upgrade Lv.${inst.level}→${inst.level + 1} (${ist.upgradeCost} Crypton)`;
          upBtn.disabled = inst.level >= 10;
          upBtn.addEventListener('click', () => this.engine.upgradeDragon(inst.id));
          card.appendChild(upBtn);
        });
        grid.appendChild(card);
      });

      this.shopThreePreview = new ThreeDragonShopPreview();
      const use3dShop = this.shopThreePreview.isActive();
      const startMs = performance.now();
      let previousPreview = -Infinity;
      const animatePreviews = (now: number) => {
        if (this.activeModal !== 'shop' || this.shopTab !== 'dragons') {
          this.shopPreviewRafId = 0;
          if (this.shopThreePreview) { this.shopThreePreview.destroy(); this.shopThreePreview = null; }
          return;
        }
        if (now - previousPreview < 32) {
          this.shopPreviewRafId = requestAnimationFrame(animatePreviews);
          return;
        }
        previousPreview = now;
        const t = (now - startMs) / 1000;
        for (const p of previews) {
          const breathOn = p.hovered || (t % 4.6) > 3.1;
          const tailWhip = p.hovered ? 0.65 : 0;
          if (use3dShop && this.shopThreePreview?.renderToCanvas(p.canvas, p.dragonId, t, breathOn, tailWhip)) continue;
          const c = p.ctx;
          const w = p.canvas.width, h = p.canvas.height;
          c.clearRect(0, 0, w, h);

          const bgCol = p.dragonId === 'nemesis_dragon'
            ? 'rgba(14, 165, 233, 0.28)'
            : p.dragonId === 'inferno_dragon'
            ? 'rgba(245, 158, 11, 0.28)'
            : 'rgba(255, 82, 27, 0.30)';
          const grad = c.createRadialGradient(w * 0.48, h * 0.56, 8, w * 0.48, h * 0.56, 98);
          grad.addColorStop(0, bgCol);
          grad.addColorStop(1, 'rgba(6, 8, 16, 0.96)');
          c.fillStyle = grad;
          c.fillRect(0, 0, w, h);

          c.save();
          c.translate(w * 0.46, h * 0.72);
          c.scale(1.62, 1.62);
          drawMountedDragon(c, 0, 0, 0, t, p.dragonId, 1, true, tailWhip, breathOn, 0, '#d93848');
          c.restore();
        }
        this.shopPreviewRafId = requestAnimationFrame(animatePreviews);
      };
      this.shopPreviewRafId = requestAnimationFrame(animatePreviews);
    } else if (this.shopTab === 'skills') {
      SKILL_ORDER.filter((sid) => !!SKILLS[sid].mythicShopCost).forEach((sid) => {
        const def = SKILLS[sid];
        const unlocked = this.engine.unlockedMythicSkills.has(sid);
        const card = document.createElement('div');
        card.className = `shop-card ${unlocked ? 'owned' : ''}`;
        card.innerHTML = `
          <div class="shop-card-head">
            <div class="item-icon"></div>
            <div><div class="shop-name" style="color:${def.color}">${def.name}</div><div class="shop-tag">MYTHICAL • ${def.category.toUpperCase()} • ${def.baseCooldown}s CD</div></div>
          </div>
          <div style="font-size:11px;color:#cbd5e1">${def.description}</div>
        `;
        card.querySelector('.item-icon')!.appendChild(this.iconEl(`skill_${sid}`));
        const btn = document.createElement('button');
        btn.className = unlocked ? 'btn-secondary' : 'btn-primary';
        btn.style.cssText = 'margin-top:auto;padding:6px;font-size:11.5px;';
        btn.textContent = unlocked ? '✓ Unlocked (Equip in Skills [G])' : `Unlock for ${def.mythicShopCost} Crypton`;
        btn.disabled = unlocked;
        btn.addEventListener('click', () => this.engine.buyMythicSkill(sid));
        card.appendChild(btn);
        grid.appendChild(card);
      });
    } else {
      MYTHICAL_GEAR_CATALOG.forEach((g) => {
        const card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = `
          <div class="shop-card-head">
            <div class="item-icon"></div>
            <div><div class="shop-name" style="color:#ff922b">${g.name}</div><div class="shop-tag">${g.slot.toUpperCase()} • ${g.classTag.toUpperCase()}</div></div>
          </div>
          <div style="font-size:11px;color:#e2e8f0">${g.summary}</div>
          <div style="font-size:10px;color:#94a3b8;font-style:italic">"${g.flavor}"</div>
        `;
        card.querySelector('.item-icon')!.appendChild(this.iconEl(`slot_${g.slot}`));
        const btn = document.createElement('button');
        btn.className = have >= g.priceCrypton ? 'btn-primary' : 'btn-secondary';
        btn.style.cssText = 'margin-top:auto;padding:6px;font-size:11.5px;';
        btn.textContent = `Buy for ${g.priceCrypton} Crypton`;
        btn.addEventListener('click', () => this.engine.buyMythicGear(g.id));
        card.appendChild(btn);
        grid.appendChild(card);
      });
    }
    this.modalBody.appendChild(grid);
  }

  private renderTreeModal() {
    const isMobile = this.isMobileDevice() || this.engine.mobileMode;
    this.modalTitle.textContent = `Atlas Passive Skill Tree — ${PASSIVE_NODES.length.toLocaleString()} Upgrades`;
    this.modalSubtitle.textContent = `${this.engine.unspentPassives} ${this.engine.unspentPassives === 1 ? 'Point' : 'Points'} Available • 4 Highway Rings • 34 Cluster Wheels • +100 Ridables Nodes`;

    const wingCol = (w: string) =>
      w === 'deadeye' ? '#4ee083' : w === 'juggernaut' ? '#f0645b' : w === 'elementalist' ? '#5ea8ff' : w === 'dragonrider' ? '#f97316' : '#f2cf72';
    const wingLabel = (w: string) =>
      w === 'deadeye' ? 'Deadeye (Ranger)' : w === 'juggernaut' ? 'Juggernaut (Marauder)' : w === 'elementalist' ? 'Elementalist (Witch)' : w === 'dragonrider' ? 'Dragonrider (Ridables)' : 'Atlas Origin';

    // Wide deterministic starfield spanning full Atlas (skipped on mobile for crisp 60 FPS)
    const stars = isMobile ? [] : Array.from({ length: 180 }, (_, i) => ({
      x: ((i * 617 + 193) % 4200) - 2100,
      y: ((i * 991 + 317) % 4200) - 2100,
      r: (i % 4 === 0 ? 2.4 : i % 2 === 0 ? 1.5 : 0.9),
      a: 0.12 + (i % 5) * 0.08
    }));

    let treeDirty = true;
    let isGliding = false;
    const allocRipples: { x: number; y: number; startedAt: number; color: string }[] = [];

    const toolbar = document.createElement('div');
    toolbar.className = 'tree-toolbar-poe';
    const leftTools = document.createElement('div');
    leftTools.className = 'tree-tool-group';

    const ptPill = document.createElement('span');
    ptPill.className = 'tree-pts-pill';
    ptPill.textContent = `✦ ${this.engine.unspentPassives} Pts`;
    leftTools.appendChild(ptPill);

    (['all', 'deadeye', 'juggernaut', 'elementalist', 'dragonrider', 'keystones'] as const).forEach((f) => {
      const btn = document.createElement('button');
      btn.className = `filter-tab ${this.treeFilter === f ? 'active' : ''}`;
      btn.textContent = f === 'all' ? 'All' : f === 'dragonrider' ? '🐉 Ridables' : f === 'keystones' ? '◆ Keystones' : f.charAt(0).toUpperCase() + f.slice(1);
      btn.addEventListener('click', () => {
        this.treeFilter = f;
        toolbar.querySelectorAll('.filter-tab').forEach((el) => el.classList.remove('active'));
        btn.classList.add('active');
        treeDirty = true;
      });
      leftTools.appendChild(btn);
    });

    const searchInp = document.createElement('input');
    searchInp.type = 'text';
    searchInp.className = 'tree-search-input';
    searchInp.placeholder = isMobile ? 'Search nodes...' : `Search ${PASSIVE_NODES.length.toLocaleString()} nodes (Enter = jump)...`;
    searchInp.value = this.treeSearch;

    const matchBadge = document.createElement('span');
    matchBadge.className = 'tree-match-badge hidden';
    let searchCycleIdx = 0;

    const refreshSearchBadge = () => {
      const q = this.treeSearch.trim().toLowerCase();
      if (!q) { matchBadge.classList.add('hidden'); return; }
      const cnt = PASSIVE_NODES.filter((n) => matchesSearch(n)).length;
      matchBadge.textContent = `${cnt} ${cnt === 1 ? 'match' : 'matches'}`;
      matchBadge.classList.remove('hidden');
    };

    const syncZoomLabels = () => {
      const txt = `${Math.round(this.treeZoom * 100)}%`;
      zLbl.textContent = txt;
      fZoomLbl.textContent = txt;
    };

    searchInp.addEventListener('input', () => {
      this.treeSearch = searchInp.value;
      searchCycleIdx = 0;
      refreshSearchBadge();
      treeDirty = true;
    });
    searchInp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        const hits = PASSIVE_NODES.filter((n) => matchesSearch(n));
        if (hits.length > 0) {
          const target = hits[searchCycleIdx % hits.length];
          searchCycleIdx += 1;
          this.selectedPassiveId = target.id;
          this.treeZoom = Math.max(0.68, this.treeZoom);
          this.treeOffset = { x: -target.x * this.treeZoom, y: -target.y * this.treeZoom };
          syncZoomLabels();
          renderInspector(target.id);
          treeDirty = true;
        }
      }
    });
    leftTools.append(searchInp, matchBadge);

    const rightTools = document.createElement('div');
    rightTools.className = 'tree-tool-group';
    const zOut = document.createElement('button'); zOut.className = 'tree-mini-btn tree-desktop-zoom'; zOut.textContent = '−'; zOut.title = 'Zoom Out';
    const zLbl = document.createElement('span'); zLbl.className = 'tree-zoom-lbl tree-desktop-zoom'; zLbl.textContent = `${Math.round(this.treeZoom * 100)}%`;
    const zIn = document.createElement('button'); zIn.className = 'tree-mini-btn tree-desktop-zoom'; zIn.textContent = '+'; zIn.title = 'Zoom In';
    const zCore = document.createElement('button'); zCore.className = 'tree-mini-btn tree-desktop-zoom'; zCore.textContent = 'Core';
    const zFull = document.createElement('button'); zFull.className = 'tree-mini-btn tree-desktop-zoom'; zFull.textContent = 'Full Atlas';
    const rs = document.createElement('button'); rs.className = 'btn-secondary'; rs.style.padding = '4px 10px'; rs.style.fontSize = '11px'; rs.textContent = 'Respec All';
    rs.addEventListener('click', () => this.engine.respecPassives());
    rightTools.append(zOut, zLbl, zIn, zCore, zFull, rs);
    toolbar.append(leftTools, rightTools);

    const workspace = document.createElement('div');
    workspace.className = `tree-workspace${this.treeInspectorCollapsed ? ' inspector-collapsed' : ''}`;

    const stage = document.createElement('div');
    stage.className = 'tree-stage';
    const canvas = document.createElement('canvas');
    canvas.id = 'tree-canvas';
    const stageHint = document.createElement('div');
    stageHint.className = 'tree-stage-hint';
    stageHint.textContent = isMobile
      ? 'Drag • Pinch to zoom • Tap node'
      : `Drag to pan • Scroll to zoom • Full Atlas shows all ${PASSIVE_NODES.length.toLocaleString()} upgrades`;

    // Floating compact controls overlaid inside .tree-stage for mobile view
    const floatControls = document.createElement('div');
    floatControls.className = 'tree-float-controls';
    const fOut = document.createElement('button'); fOut.className = 'tree-float-btn'; fOut.textContent = '−'; fOut.title = 'Zoom Out';
    const fZoomLbl = document.createElement('span'); fZoomLbl.className = 'tree-zoom-lbl'; fZoomLbl.style.color = '#e2e8f0'; fZoomLbl.style.minWidth = '32px'; fZoomLbl.textContent = `${Math.round(this.treeZoom * 100)}%`;
    const fIn = document.createElement('button'); fIn.className = 'tree-float-btn'; fIn.textContent = '+'; fIn.title = 'Zoom In';
    const fCore = document.createElement('button'); fCore.className = 'tree-float-btn'; fCore.textContent = 'Core';
    const fFull = document.createElement('button'); fFull.className = 'tree-float-btn'; fFull.textContent = 'Full';
    const fInfo = document.createElement('button'); fInfo.className = `tree-float-btn${this.treeInspectorCollapsed ? '' : ' active'}`; fInfo.textContent = this.treeInspectorCollapsed ? 'ℹ Info' : '✕ Info'; fInfo.title = 'Toggle Inspector Panel';
    floatControls.append(fOut, fZoomLbl, fIn, fCore, fFull, fInfo);

    stage.append(canvas, stageHint, floatControls);

    const inspector = document.createElement('div');
    inspector.className = 'tree-inspector';
    workspace.append(stage, inspector);

    this.modalBody.append(toolbar, workspace);

    const dpr = Math.min(isMobile ? 1.15 : 2, window.devicePixelRatio || 1);
    const ctx = canvas.getContext('2d')!;
    let cssW = 0;
    let cssH = 0;
    let cachedBgGrad: CanvasGradient | null = null;

    const resizeTreeCanvas = () => {
      const rect = stage.getBoundingClientRect();
      const nextW = Math.max(240, Math.round(rect.width || 880));
      const nextH = Math.max(180, Math.round(rect.height || 540));
      if (nextW === cssW && nextH === cssH) return;
      cssW = nextW;
      cssH = nextH;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!isMobile) {
        const bg = ctx.createRadialGradient(cssW / 2, cssH / 2, 24, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.72);
        bg.addColorStop(0, '#181c30');
        bg.addColorStop(0.55, '#0d1120');
        bg.addColorStop(1, '#05070d');
        cachedBgGrad = bg;
      } else {
        cachedBgGrad = null;
      }
      treeDirty = true;
    };
    resizeTreeCanvas();

    // Performance caches: avoid running BFS & measureText 60x/sec!
    let cachedPathKey = '';
    let cachedPathList: string[] = [];
    let cachedPathSet = new Set<string>();
    let cachedPathEdgeSet = new Set<string>();
    const labelWidthCache = new Map<string, number>();

    const setInspectorCollapsed = (collapsed: boolean) => {
      this.treeInspectorCollapsed = collapsed;
      workspace.classList.toggle('inspector-collapsed', collapsed);
      fInfo.classList.toggle('active', !collapsed);
      fInfo.textContent = collapsed ? 'ℹ Info' : '✕ Info';
      requestAnimationFrame(() => resizeTreeCanvas());
    };
    fInfo.addEventListener('click', () => setInspectorCollapsed(!this.treeInspectorCollapsed));

    const focusCore = () => {
      this.treeZoom = +Math.max(0.46, Math.min(0.82, Math.min(cssW / 920, cssH / 760))).toFixed(2);
      this.treeOffset = { x: 0, y: -35 * this.treeZoom };
      syncZoomLabels();
      treeDirty = true;
    };
    const fitFullAtlas = () => {
      this.treeZoom = +Math.max(0.12, Math.min(0.28, Math.min(cssW / 4900, cssH / 4900) * 0.96)).toFixed(2);
      this.treeOffset = { x: 0, y: 0 };
      syncZoomLabels();
      treeDirty = true;
    };

    // Preserve camera pan & zoom across re-renders while the tree is being used!
    if (!this.treeCameraInitialized) {
      focusCore();
      this.treeCameraInitialized = true;
    } else {
      syncZoomLabels();
    }

    let hoveredId: string | null = null;
    let activeInspectorId = this.selectedPassiveId;

    const getStateOf = (id: string): 'allocated' | 'available' | 'locked' => {
      if (this.engine.allocatedPassives.has(id)) return 'allocated';
      if (canAllocateNode(id, this.engine.allocatedPassives)) return 'available';
      return 'locked';
    };

    const matchesFilter = (n: (typeof PASSIVE_NODES)[number]) => {
      if (this.treeFilter === 'all') return true;
      if (this.treeFilter === 'keystones') return !!n.isKeystone;
      return n.wing === this.treeFilter || n.wing === 'origin';
    };

    const matchesSearch = (n: (typeof PASSIVE_NODES)[number]) => {
      const q = this.treeSearch.trim().toLowerCase();
      if (!q) return false;
      const hay = `${n.name} ${n.wing} ${n.tier} ${n.statLines.join(' ')} ${n.summary}`.toLowerCase();
      return hay.includes(q);
    };

    const spawnAllocRipple = (nodeId: string) => {
      const nd = PASSIVE_MAP[nodeId];
      if (!nd) return;
      allocRipples.push({ x: nd.x, y: nd.y, startedAt: performance.now() * 0.001, color: wingCol(nd.wing) });
      treeDirty = true;
    };

    const refreshTreeInPlace = () => {
      ptPill.textContent = `✦ ${this.engine.unspentPassives} Pts`;
      this.modalSubtitle.textContent = `LIVE • UNTARGETABLE • ${this.engine.unspentPassives} ${this.engine.unspentPassives === 1 ? 'Point' : 'Points'} Available • 4 Highway Rings • 34 Cluster Wheels • +100 Ridables Nodes`;
      cachedPathKey = '';
      renderInspector(this.selectedPassiveId);
      treeDirty = true;
    };
    this.refreshActiveTreeUi = refreshTreeInPlace;

    const renderInspector = (targetId?: string) => {
      const showId = targetId ?? hoveredId ?? this.selectedPassiveId;
      activeInspectorId = showId;
      const node = PASSIVE_MAP[showId] ?? PASSIVE_NODES[0];
      const st = getStateOf(node.id);
      const col = wingCol(node.wing);
      const path = st === 'allocated' ? [] : findShortestPathToNode(node.id, this.engine.allocatedPassives);
      const canBuy = st === 'available' && this.engine.unspentPassives > 0;
      const canBuyPath = st === 'locked' && path.length > 0 && this.engine.unspentPassives >= path.length;

      // Before -> After live stat comparison using this.engine.stats
      const statMap = this.engine.stats as unknown as Record<string, number>;
      const diffRows = Object.entries(node.stats)
        .filter(([, v]) => typeof v === 'number' && v > 0)
        .map(([k, v]) => {
          const meta = STAT_META[k] ?? { label: k, suffix: '' };
          const cur = Math.round(statMap[k] ?? 0);
          const next = cur + (v as number);
          return `<div class="ti-diff-row"><span>${meta.label}</span><span class="ti-diff-val">${cur}${meta.suffix} → ${next}${meta.suffix} (+${v}${meta.suffix})</span></div>`;
        })
        .join('');

      // Total cumulative bonuses from allocated nodes
      const totals: Record<string, number> = {};
      for (const id of this.engine.allocatedPassives) {
        const nd = PASSIVE_MAP[id];
        if (!nd) continue;
        for (const [k, v] of Object.entries(nd.stats)) {
          if (typeof v === 'number') totals[k] = (totals[k] ?? 0) + v;
        }
      }
      const totalLines = Object.entries(totals)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => STAT_DISPLAY_LABELS[k]?.(v) ?? `+${v} ${k}`);

      const pathHtml =
        st === 'locked' && path.length > 0
          ? `<div class="ti-path-box"><b>Shortest Path (${path.length} ${path.length === 1 ? 'pt' : 'pts'}):</b><br/>${path.map((pid) => PASSIVE_MAP[pid]?.name ?? pid).join(' → ')}</div>`
          : '';

      inspector.innerHTML = `
        <div class="ti-card ${node.tier}">
          <div class="ti-banner ${node.tier}">
            <div class="ti-tier" style="color:${col}">${node.tier.toUpperCase()} • ${wingLabel(node.wing)}</div>
            <span style="font-size:10px;color:#fde68a;font-weight:700">${st === 'allocated' ? 'ACTIVE' : st === 'available' ? 'READY' : `${path.length} PTS`}</span>
          </div>
          <div class="ti-body">
            <div class="ti-head">
              <canvas class="ti-preview" width="84" height="84"></canvas>
              <div style="min-width:0">
                <div class="ti-name">${node.name}</div>
                <div style="font-size:10.5px;color:#94a3b8;margin-top:2px">${node.isKeystone ? 'Build-defining Keystone' : node.isStart ? 'Origin Starting Hub' : 'Ascendancy Notable'}</div>
              </div>
            </div>
            <div class="ti-stats">
              ${node.statLines.map((line) => `<div class="ti-stat-line">✦ ${line}</div>`).join('')}
            </div>
            ${st !== 'allocated' && diffRows ? `<div class="ti-stats" style="gap:2px">${diffRows}</div>` : ''}
            <div class="ti-summary">${node.summary}</div>
            ${pathHtml}
            <div class="ti-action"></div>
          </div>
        </div>
        <div class="ti-totals">
          <div class="ti-totals-title">Total Tree Bonuses (${this.engine.allocatedPassives.size}/${PASSIVE_NODES.length})</div>
          <div class="ti-totals-list">
            ${totalLines.map((l) => `<span>${l}</span>`).join('')}
          </div>
        </div>
      `;

      // Render ornate large PoE preview medallion
      const pCanvas = inspector.querySelector('.ti-preview') as HTMLCanvasElement;
      const pctx = pCanvas.getContext('2d')!;
      pctx.clearRect(0, 0, 84, 84);
      drawPoENodeFrame(pctx, node, 42, 42, node.tier === 'keystone' ? 27 : 24, col, st, true, false, false, 1);

      const act = inspector.querySelector('.ti-action')!;
      if (st === 'allocated') {
        act.innerHTML = `<div class="ti-status allocated">✓ Upgrade Allocated</div>`;
      } else if (canBuy) {
        const btn = document.createElement('button');
        btn.className = 'btn-primary';
        btn.style.width = '100%';
        btn.textContent = 'Allocate Upgrade (1 Point)';
        btn.addEventListener('click', () => {
          if (this.engine.allocatePassive(node.id)) {
            spawnAllocRipple(node.id);
            refreshTreeInPlace();
          }
        });
        act.appendChild(btn);
      } else if (canBuyPath) {
        const btn = document.createElement('button');
        btn.className = 'btn-primary';
        btn.style.width = '100%';
        btn.textContent = `Allocate Path (${path.length} Points)`;
        btn.addEventListener('click', () => {
          let changed = false;
          for (const pid of path) {
            if (this.engine.allocatePassive(pid)) {
              spawnAllocRipple(pid);
              changed = true;
            }
          }
          if (changed) refreshTreeInPlace();
        });
        act.appendChild(btn);
      } else if (st === 'available') {
        act.innerHTML = `<div class="ti-status locked">No unspent points remaining</div>`;
      } else {
        act.innerHTML = `<div class="ti-status locked">Need ${path.length} points to reach this node</div>`;
      }
    };

    let touchMode: 'none' | 'pan' | 'pinch' = 'none';

    const draw = (nowSec: number) => {
      ctx.clearRect(0, 0, cssW, cssH);
      // Cached obsidian backdrop on desktop, crisp flat fill on mobile for maximum smoothness
      ctx.fillStyle = cachedBgGrad ?? '#090d18';
      ctx.fillRect(0, 0, cssW, cssH);

      const previewTarget = hoveredId ?? (getStateOf(this.selectedPassiveId) === 'locked' ? this.selectedPassiveId : null);
      const nextPathKey = `${previewTarget ?? ''}|${this.engine.allocatedPassives.size}`;
      if (nextPathKey !== cachedPathKey) {
        cachedPathKey = nextPathKey;
        cachedPathList = previewTarget ? findShortestPathToNode(previewTarget, this.engine.allocatedPassives) : [];
        cachedPathSet = new Set<string>(cachedPathList);
        cachedPathEdgeSet = new Set<string>();
        if (cachedPathList.length > 0) {
          const first = PASSIVE_MAP[cachedPathList[0]];
          if (first) {
            for (const cid of first.connections) {
              if (this.engine.allocatedPassives.has(cid)) {
                cachedPathEdgeSet.add(first.id < cid ? `${first.id}-${cid}` : `${cid}-${first.id}`);
                break;
              }
            }
          }
          for (let i = 0; i < cachedPathList.length - 1; i++) {
            const a = cachedPathList[i], b = cachedPathList[i + 1];
            cachedPathEdgeSet.add(a < b ? `${a}-${b}` : `${b}-${a}`);
          }
        }
      }
      const pathSet = cachedPathSet;
      const pathEdgeSet = cachedPathEdgeSet;

      ctx.save();
      ctx.translate(cssW / 2 + this.treeOffset.x, cssH / 2 + this.treeOffset.y);
      ctx.scale(this.treeZoom, this.treeZoom);

      // Viewport culling bounds in world coordinates (keeps 1,271 nodes at locked 60 FPS!)
      const pad = 120 / Math.max(0.16, this.treeZoom);
      const view = {
        minX: (-cssW / 2 - this.treeOffset.x) / this.treeZoom - pad,
        maxX: (cssW / 2 - this.treeOffset.x) / this.treeZoom + pad,
        minY: (-cssH / 2 - this.treeOffset.y) / this.treeZoom - pad,
        maxY: (cssH / 2 - this.treeOffset.y) / this.treeZoom + pad
      };

      // Starfield (skipped on mobile)
      if (!isMobile && this.treeZoom >= 0.25) {
        for (const s of stars) {
          if (s.x < view.minX || s.x > view.maxX || s.y < view.minY || s.y > view.maxY) continue;
          ctx.fillStyle = `rgba(240, 232, 206, ${s.a})`;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Authentic PoE Cluster Wheels, Nebulae, Rotating Astrolabe & Framed Wing Crests
      drawPoEClusterBackdrop(ctx, nowSec, CLUSTER_WHEELS, view, this.treeZoom, isMobile);

      // Precomputed conduits (viewport culled): BATCH all unallocated edges into ONE stroke for silky 60 FPS!
      const specialEdges: { n: (typeof PASSIVE_NODES)[number]; o: (typeof PASSIVE_NODES)[number]; kind: 'both' | 'path' | 'next' }[] = [];
      ctx.strokeStyle = 'rgba(92, 106, 134, 0.30)';
      ctx.lineWidth = this.treeZoom < 0.3 ? 1.8 : 1.25;
      ctx.beginPath();
      for (const [n, o] of PASSIVE_EDGES) {
        if (
          (n.x < view.minX && o.x < view.minX) ||
          (n.x > view.maxX && o.x > view.maxX) ||
          (n.y < view.minY && o.y < view.minY) ||
          (n.y > view.maxY && o.y > view.maxY)
        ) continue;
        const a1 = this.engine.allocatedPassives.has(n.id);
        const a2 = this.engine.allocatedPassives.has(o.id);
        if (a1 && a2) { specialEdges.push({ n, o, kind: 'both' }); continue; }
        const key = n.id < o.id ? `${n.id}-${o.id}` : `${o.id}-${n.id}`;
        if (pathEdgeSet.has(key)) { specialEdges.push({ n, o, kind: 'path' }); continue; }
        if (a1 || a2) { specialEdges.push({ n, o, kind: 'next' }); continue; }
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(o.x, o.y);
      }
      ctx.stroke();

      for (const { n, o, kind } of specialEdges) {
        if (kind === 'both') {
          ctx.strokeStyle = 'rgba(245, 206, 95, 0.36)';
          ctx.lineWidth = this.treeZoom < 0.35 ? 11 : 8;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.stroke();
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = this.treeZoom < 0.35 ? 5 : 2.8;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.stroke();
          if (!isMobile && this.treeZoom >= 0.42) {
            const t = (nowSec * 0.45 + (n.x + o.y) * 0.002) % 1;
            ctx.fillStyle = '#fff9db';
            ctx.beginPath(); ctx.arc(n.x + (o.x - n.x) * t, n.y + (o.y - n.y) * t, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        } else if (kind === 'path') {
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
          ctx.lineWidth = this.treeZoom < 0.35 ? 10 : 6.5;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.stroke();
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = this.treeZoom < 0.35 ? 4.5 : 2.4;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(218, 179, 98, 0.62)';
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.stroke();
        }
      }

      // Viewport-culled PoE node medallions & LOD labels
      const hasSearch = this.treeSearch.trim().length > 0;
      const isMovingTouch = touchMode !== 'none' || isGliding;
      for (const n of PASSIVE_NODES) {
        if (n.x < view.minX || n.x > view.maxX || n.y < view.minY || n.y > view.maxY) continue;
        const st = getStateOf(n.id);
        const r = n.tier === 'keystone' ? 24 : n.tier === 'origin' ? 22 : n.tier === 'notable' ? 17 : 9.5;
        const searchHit = hasSearch && matchesSearch(n);
        const onPath = pathSet.has(n.id);
        const dimmed = (!matchesFilter(n)) || (hasSearch && !searchHit && !onPath);

        drawPoENodeFrame(
          ctx, n, n.x, n.y, r, wingCol(n.wing), st,
          hoveredId === n.id, this.selectedPassiveId === n.id, dimmed, nowSec,
          searchHit, onPath, this.treeZoom, isMobile && (isMovingTouch || n.tier === 'minor')
        );

        const showLabel =
          hoveredId === n.id ||
          this.selectedPassiveId === n.id ||
          onPath ||
          searchHit ||
          (n.tier === 'keystone' && this.treeZoom >= 0.42) ||
          ((n.tier === 'notable' || n.tier === 'origin') && this.treeZoom >= (isMobile ? 0.78 : 0.68)) ||
          (n.tier === 'minor' && this.treeZoom >= 1.35);

        if (showLabel) {
          ctx.save();
          if (dimmed && !onPath && !searchHit) ctx.globalAlpha = 0.28;
          const fontStr = n.tier === 'keystone'
            ? '700 8.5px Cinzel, Georgia, serif'
            : n.tier === 'minor'
            ? '600 7px Inter, sans-serif'
            : '600 7.5px Inter, sans-serif';
          ctx.font = fontStr;
          ctx.textAlign = 'center';
          const cacheKey = `${n.tier}|${n.name}`;
          let tw = labelWidthCache.get(cacheKey);
          if (tw === undefined) {
            tw = ctx.measureText(n.name).width;
            labelWidthCache.set(cacheKey, tw);
          }
          const ly = n.y + r + 11;
          ctx.fillStyle = 'rgba(7, 10, 18, 0.8)';
          ctx.fillRect(n.x - tw / 2 - 3, ly - 7.5, tw + 6, 10);
          ctx.fillStyle = onPath ? '#a5f3fc' : searchHit ? '#fecdd3' : st === 'allocated' ? '#fef3c7' : st === 'available' ? '#fde68a' : '#cbd5e1';
          ctx.fillText(n.name, n.x, ly);
          ctx.restore();
        }
      }

      // Crisp expanding allocation ripple rings (0.45s tactile feedback on upgrade)
      const rippleNow = performance.now() * 0.001;
      for (let i = allocRipples.length - 1; i >= 0; i--) {
        const rp = allocRipples[i];
        const age = rippleNow - rp.startedAt;
        if (age >= 0.45) { allocRipples.splice(i, 1); continue; }
        const p = age / 0.45;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = Math.max(1.5, (1 - p) * 5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 14 + p * 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    const getNodeAtCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * cssW;
      const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * cssH;
      const wx = (sx - (cssW / 2 + this.treeOffset.x)) / this.treeZoom;
      const wy = (sy - (cssH / 2 + this.treeOffset.y)) / this.treeZoom;
      const zoomBoost = isMobile ? Math.min(1.65, Math.max(1, 0.72 / Math.max(0.22, this.treeZoom))) : 1;
      let best: (typeof PASSIVE_NODES)[number] | null = null;
      let bestDist = Infinity;
      for (const n of PASSIVE_NODES) {
        const baseR = isMobile
          ? (n.tier === 'keystone' ? 34 : n.tier === 'minor' ? 20 : 28)
          : (n.tier === 'keystone' ? 30 : n.tier === 'minor' ? 14 : 23);
        const hitR = baseR * zoomBoost;
        const dx = wx - n.x;
        const dy = wy - n.y;
        const d = Math.hypot(dx, dy);
        if (d <= hitR && d < bestDist) {
          bestDist = d;
          best = n;
        }
      }
      return best;
    };
    const getNodeAt = (ev: MouseEvent) => getNodeAtCoords(ev.clientX, ev.clientY);

    const clampOffset = () => {
      const lim = Math.max(480, 2100 * this.treeZoom);
      this.treeOffset.x = Math.max(-lim, Math.min(lim, this.treeOffset.x));
      this.treeOffset.y = Math.max(-lim, Math.min(lim, this.treeOffset.y));
    };

    const updateZoom = (next: number, clientX?: number, clientY?: number) => {
      const clamped = Math.max(0.16, Math.min(1.85, +next.toFixed(2)));
      if (clientX !== undefined && clientY !== undefined) {
        const rect = canvas.getBoundingClientRect();
        const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * cssW - cssW / 2;
        const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * cssH - cssH / 2;
        const wx = (sx - this.treeOffset.x) / this.treeZoom;
        const wy = (sy - this.treeOffset.y) / this.treeZoom;
        this.treeZoom = clamped;
        this.treeOffset.x = sx - wx * clamped;
        this.treeOffset.y = sy - wy * clamped;
      } else {
        this.treeZoom = clamped;
      }
      clampOffset();
      syncZoomLabels();
      treeDirty = true;
    };
    zOut.addEventListener('click', () => updateZoom(this.treeZoom * 0.8));
    zIn.addEventListener('click', () => updateZoom(this.treeZoom * 1.25));
    zCore.addEventListener('click', () => focusCore());
    zFull.addEventListener('click', () => fitFullAtlas());
    fOut.addEventListener('click', () => updateZoom(this.treeZoom * 0.8));
    fIn.addEventListener('click', () => updateZoom(this.treeZoom * 1.25));
    fCore.addEventListener('click', () => focusCore());
    fFull.addEventListener('click', () => fitFullAtlas());

    canvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      updateZoom(this.treeZoom * (ev.deltaY < 0 ? 1.15 : 0.86), ev.clientX, ev.clientY);
    }, { passive: false });

    canvas.addEventListener('mousedown', (ev) => {
      this.treeDragging = true;
      this.treeMoved = false;
      velX = 0;
      velY = 0;
      isGliding = false;
      this.treeDragStart = { x: ev.clientX - this.treeOffset.x, y: ev.clientY - this.treeOffset.y };
    });

    canvas.addEventListener('mousemove', (ev) => {
      if (this.treeDragging) {
        const nx = ev.clientX - this.treeDragStart.x;
        const ny = ev.clientY - this.treeDragStart.y;
        if (Math.hypot(nx - this.treeOffset.x, ny - this.treeOffset.y) > 4) this.treeMoved = true;
        this.treeOffset.x = nx;
        this.treeOffset.y = ny;
        clampOffset();
        treeDirty = true;
        return;
      }
      const n = getNodeAt(ev);
      const nextId = n?.id ?? null;
      if (nextId !== hoveredId) {
        hoveredId = nextId;
        canvas.style.cursor = n ? 'pointer' : 'grab';
        if (nextId !== activeInspectorId) renderInspector(nextId ?? this.selectedPassiveId);
        treeDirty = true;
      }
      if (n) {
        const st = getStateOf(n.id);
        const path = st === 'allocated' ? [] : findShortestPathToNode(n.id, this.engine.allocatedPassives);
        const hdrCls = n.tier === 'keystone' ? 'tt-poe-keystone' : 'tt-poe-notable';
        this.tooltip.classList.remove('hidden');
        this.tooltip.innerHTML = `
          <div class="${hdrCls}">
            <div class="tt-name" style="color:${wingCol(n.wing)}">${n.name}</div>
            <div class="tt-base">${n.tier.toUpperCase()} • ${wingLabel(n.wing)}</div>
          </div>
          ${n.statLines.map((l) => `<div class="tt-affix">✦ ${l}</div>`).join('')}
          <div class="tt-flavor" style="color:#d6dce8;font-style:normal">${n.summary}</div>
          <div class="tt-hint" style="color:${st === 'allocated' ? '#6ee7b7' : st === 'available' ? '#fde68a' : '#67e8f9'}">${
            st === 'allocated'
              ? '✓ Already Allocated'
              : st === 'available'
              ? (this.engine.unspentPassives > 0 ? '✦ Click to Allocate (1 Point)' : 'No points remaining')
              : `Click to inspect • ${path.length} ${path.length === 1 ? 'point' : 'points'} away`
          }</div>
        `;
        const cRect = canvas.getBoundingClientRect();
        const tipW = 285, tipH = 195;
        const leftPos = ev.clientX + 16 + tipW > cRect.right
          ? Math.max(cRect.left + 8, ev.clientX - tipW - 14)
          : ev.clientX + 16;
        const topPos = Math.max(cRect.top + 8, Math.min(cRect.bottom - tipH, ev.clientY + 14));
        this.tooltip.style.left = `${leftPos}px`;
        this.tooltip.style.top = `${topPos}px`;
      } else {
        this.hideTooltip();
      }
    });

    const handleNodeTap = (n: (typeof PASSIVE_NODES)[number]) => {
      this.selectedPassiveId = n.id;
      const st = getStateOf(n.id);
      if (st === 'available' && this.engine.unspentPassives > 0) {
        if (this.engine.allocatePassive(n.id)) {
          spawnAllocRipple(n.id);
          refreshTreeInPlace();
          return;
        }
      } else if (isMobile && this.treeInspectorCollapsed && st === 'locked') {
        setInspectorCollapsed(false);
      }
      renderInspector(n.id);
      treeDirty = true;
    };

    canvas.addEventListener('mouseup', (ev) => {
      const wasDrag = this.treeMoved;
      this.treeDragging = false;
      if (wasDrag) return;
      const n = getNodeAt(ev);
      if (!n) return;
      handleNodeTap(n);
    });

    // Touch Pan + Inertia, Tap-to-Select/Allocate & Simultaneous Two-Finger Pinch+Pan
    let touchStartPt = { x: 0, y: 0 };
    let touchMoved = false;
    let treePinchDist = 0;
    let prevPinchMidX = 0;
    let prevPinchMidY = 0;
    let velX = 0;
    let velY = 0;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let lastTouchTs = 0;

    canvas.addEventListener('touchstart', (ev) => {
      ev.preventDefault();
      if (ev.touches.length === 1) {
        touchMode = 'pan';
        touchMoved = false;
        velX = 0;
        velY = 0;
        isGliding = false;
        const t = ev.touches[0];
        touchStartPt = { x: t.clientX, y: t.clientY };
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        lastTouchTs = performance.now();
        this.treeDragStart = { x: t.clientX - this.treeOffset.x, y: t.clientY - this.treeOffset.y };
      } else if (ev.touches.length === 2) {
        touchMode = 'pinch';
        touchMoved = true;
        velX = 0;
        velY = 0;
        isGliding = false;
        treePinchDist = Math.hypot(
          ev.touches[0].clientX - ev.touches[1].clientX,
          ev.touches[0].clientY - ev.touches[1].clientY
        );
        prevPinchMidX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2;
        prevPinchMidY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (ev) => {
      ev.preventDefault();
      if (touchMode === 'pan' && ev.touches.length === 1) {
        const t = ev.touches[0];
        const now = performance.now();
        const dt = Math.max(8, now - lastTouchTs);
        const frameScale = 16.67 / dt;
        const dx = t.clientX - lastTouchX;
        const dy = t.clientY - lastTouchY;
        velX = velX * 0.35 + dx * frameScale * 0.65;
        velY = velY * 0.35 + dy * frameScale * 0.65;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        lastTouchTs = now;
        if (Math.hypot(t.clientX - touchStartPt.x, t.clientY - touchStartPt.y) > 6) touchMoved = true;
        this.treeOffset.x = t.clientX - this.treeDragStart.x;
        this.treeOffset.y = t.clientY - this.treeDragStart.y;
        clampOffset();
        treeDirty = true;
      } else if (ev.touches.length === 2) {
        const curDist = Math.hypot(
          ev.touches[0].clientX - ev.touches[1].clientX,
          ev.touches[0].clientY - ev.touches[1].clientY
        );
        const midX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2;
        const midY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2;
        if (treePinchDist > 10) {
          this.treeOffset.x += midX - prevPinchMidX;
          this.treeOffset.y += midY - prevPinchMidY;
          updateZoom(this.treeZoom * (curDist / treePinchDist), midX, midY);
        }
        prevPinchMidX = midX;
        prevPinchMidY = midY;
        treePinchDist = curDist;
        touchMode = 'pinch';
        treeDirty = true;
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (ev) => {
      if (touchMode === 'pan' && !touchMoved && ev.changedTouches.length > 0) {
        const t = ev.changedTouches[0];
        const n = getNodeAtCoords(t.clientX, t.clientY);
        if (n) handleNodeTap(n);
      } else if (touchMode === 'pan' && touchMoved && performance.now() - lastTouchTs < 90) {
        velX = Math.max(-36, Math.min(36, velX));
        velY = Math.max(-36, Math.min(36, velY));
        isGliding = Math.abs(velX) > 0.18 || Math.abs(velY) > 0.18;
      } else {
        velX = 0;
        velY = 0;
        isGliding = false;
      }
      if (ev.touches.length === 0) {
        touchMode = 'none';
        treePinchDist = 0;
      } else if (ev.touches.length === 1) {
        touchMode = 'pan';
        touchMoved = true;
        velX = 0;
        velY = 0;
        isGliding = false;
        const t = ev.touches[0];
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        lastTouchTs = performance.now();
        this.treeDragStart = { x: t.clientX - this.treeOffset.x, y: t.clientY - this.treeOffset.y };
      }
    });

    const onWindowMouseUp = () => { this.treeDragging = false; };
    window.addEventListener('mouseup', onWindowMouseUp);

    let resizeObs: ResizeObserver | null = null;
    const onWindowResize = () => resizeTreeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => resizeTreeCanvas());
      resizeObs.observe(stage);
    } else {
      window.addEventListener('resize', onWindowResize);
    }

    this.cleanupTreeModal = () => {
      window.removeEventListener('mouseup', onWindowMouseUp);
      if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
      else { window.removeEventListener('resize', onWindowResize); }
    };

    canvas.addEventListener('mouseleave', () => {
      hoveredId = null;
      this.hideTooltip();
      refreshSearchBadge();
      renderInspector(this.selectedPassiveId);
      treeDirty = true;
    });

    refreshSearchBadge();
    renderInspector(this.selectedPassiveId);

    const idleIntervalMs = isMobile ? 95 : 34;
    let lastDrawTs = 0;
    const tick = (ts: number) => {
      if (this.activeModal !== 'tree') { this.treeRafId = 0; return; }
      if (Math.abs(velX) > 0.18 || Math.abs(velY) > 0.18) {
        this.treeOffset.x += velX;
        this.treeOffset.y += velY;
        clampOffset();
        velX *= 0.9;
        velY *= 0.9;
        isGliding = true;
        treeDirty = true;
      } else if (isGliding) {
        velX = 0;
        velY = 0;
        isGliding = false;
        treeDirty = true;
      }
      if (allocRipples.length > 0) treeDirty = true;
      if (treeDirty || ts - lastDrawTs >= idleIntervalMs) {
        draw(ts * 0.001);
        lastDrawTs = ts;
        treeDirty = false;
      }
      this.treeRafId = requestAnimationFrame(tick);
    };
    this.treeRafId = requestAnimationFrame(tick);
  }

  private renderGemsModal() {
    this.modalTitle.textContent = `Skills Grimoire & Gems — ${SKILL_ORDER.length} Active + ${SUMMON_ORDER.length} Summons`;
    this.modalSubtitle.textContent = 'Link gems to skills • Dismantle unequipped gems for Shards • Forge skill-matched Perfection Gems';

    // Keep selected indices valid after any drop/link/dismantle update
    for (const idx of Array.from(this.selectedStashIndices)) {
      if (idx < 0 || idx >= this.engine.gemStash.length) this.selectedStashIndices.delete(idx);
    }

    const topStrip = document.createElement('div');
    topStrip.className = 'gems-top-strip';

    // Category filter bar
    const cats: { id: 'all' | SkillCategory; label: string }[] = [
      { id: 'all', label: `All (${SKILL_ORDER.length})` },
      { id: 'core', label: 'Core' },
      { id: 'aoe', label: 'AoE' },
      { id: 'positional', label: 'Positional' },
      { id: 'spell', label: 'Spells' },
      { id: 'area', label: 'Zones' },
      { id: 'support', label: 'Support' },
      { id: 'vaal', label: 'Vaal' }
    ];
    const bar = document.createElement('div');
    bar.className = 'filter-tabs gems-cat-tabs';
    cats.forEach((c) => {
      const b = document.createElement('button');
      b.className = `filter-tab ${this.skillCatFilter === c.id ? 'active' : ''}`;
      b.textContent = c.label;
      b.addEventListener('click', () => { this.skillCatFilter = c.id; this.renderModal(); });
      bar.appendChild(b);
    });
    topStrip.appendChild(bar);

    const ctrl = document.createElement('div');
    ctrl.className = 'atlas-controls gems-ctrl-row';
    const sInp = document.createElement('input');
    sInp.type = 'text'; sInp.className = 'atlas-search-input';
    sInp.placeholder = `Search ${SKILL_ORDER.length} skills (heal, nova, backstab...)`;
    sInp.value = this.skillSearch;
    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = 'autolink-btn';
    autoBtn.textContent = '✦ Smart Auto-Link Best';
    autoBtn.title = 'Pools stash + equipped skill gems, prioritizes Perfection Gems, and fills all 4 sockets per equipped skill';
    autoBtn.addEventListener('click', () => {
      this.selectedStashIndices.clear();
      this.engine.autoLinkBestGems();
      this.renderModal();
    });
    ctrl.append(sInp, autoBtn);
    topStrip.appendChild(ctrl);

    // Current 5-slot hotbar preview strip
    const hotbar = document.createElement('div');
    hotbar.className = 'hotbar-preview gems-hotbar';
    this.engine.equippedSkills.forEach((sid, idx) => {
      const def = SKILLS[sid] ?? SKILLS.split_arrow;
      const slv = this.engine.skillProgress[sid]?.level ?? 1;
      const slot = this.engine.skillSlots[sid];
      const linked = slot ? slot.gems.length : 0;
      const chip = document.createElement('div');
      chip.className = `hotbar-chip ${this.selectedSkill === def.id ? 'selected' : ''}`;
      chip.style.borderColor = def.color;
      chip.title = def.name;
      chip.innerHTML = `<span class="hc-ico"></span><span class="hc-name">${def.name}</span>
        <span class="hc-info"><span class="hc-key">${SKILL_SLOT_KEYS[idx]}</span>
        <span class="hc-lv">${linked}/${def.maxSockets}•L${slv}</span></span>`;
      chip.querySelector('.hc-ico')!.appendChild(this.iconEl(`skill_${def.id}`));
      chip.addEventListener('click', () => {
        this.selectedSkill = def.id;
        this.gemsLeftScrollTop = 0;
        this.gemsRightScrollTop = 0;
        this.renderModal();
      });
      hotbar.appendChild(chip);
    });
    topStrip.appendChild(hotbar);
    this.modalBody.appendChild(topStrip);

    const layout = document.createElement('div'); layout.className = 'gems-layout';
    const left = document.createElement('div'); left.className = 'panel-box gems-pane';
    const leftHead = document.createElement('div'); leftHead.className = 'panel-title gems-pane-head';
    leftHead.innerHTML = `<span>Active Skills</span><span class="gems-head-sub">Tap to target</span>`;
    const leftScroll = document.createElement('div'); leftScroll.className = 'gems-scroll-list';
    leftScroll.addEventListener('scroll', () => { this.gemsLeftScrollTop = leftScroll.scrollTop; });
    left.append(leftHead, leftScroll);

    const right = document.createElement('div'); right.className = 'panel-box gems-pane';

    const syncHotbarSelection = () => {
      hotbar.querySelectorAll<HTMLElement>('.hotbar-chip').forEach((ch, idx) => {
        const sid = this.engine.equippedSkills[idx];
        ch.classList.toggle('selected', sid === this.selectedSkill);
      });
    };

    const renderList = (resetScroll = false) => {
      const prevTop = resetScroll ? 0 : this.gemsLeftScrollTop;
      leftScroll.innerHTML = '';
      const q = this.skillSearch.trim().toLowerCase();
      const list = SKILL_ORDER.filter((sid) => {
        const d = SKILLS[sid];
        if (d.classRestriction && d.classRestriction !== this.engine.characterClass) return false;
        if (d.mythicShopCost && !this.engine.unlockedMythicSkills.has(sid)) return false;
        if (this.skillCatFilter !== 'all' && d.category !== this.skillCatFilter) return false;
        if (q && !`${d.name} ${d.description} ${d.category} ${d.element ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
      // Pin the currently selected skill to the very top of the left Active Skills list!
      const selIdx = list.indexOf(this.selectedSkill);
      if (selIdx > 0) {
        const [selId] = list.splice(selIdx, 1);
        list.unshift(selId);
      }
      if (list.length === 0) {
        leftScroll.innerHTML = `<div style="color:#94a3b8;font-size:12px;padding:18px;text-align:center">No skills match "${this.skillSearch}".</div>`;
        return;
      }
      for (const sid of list) {
        const def = SKILLS[sid];
        const slot = this.engine.skillSlots[sid] ?? { id: sid, cooldown: 0, gems: [] };
        const eqIdx = this.engine.equippedSkills.indexOf(sid);
        const prog = this.engine.skillProgress[sid] ?? { level: 1, kills: 0 };
        const byUsage = isUsageLeveledSkill(sid);
        const isMax = prog.level >= 100;
        const need = isMax ? 1 : this.engine.progressNeededForSkillLevel(sid, prog.level);
        const pct = isMax ? 100 : Math.min(100, Math.round((prog.kills / Math.max(1, need)) * 100));
        const mults = this.engine.getSkillLevelMultipliers(sid);
        const bonusTxt = prog.level > 1
          ? byUsage
            ? `+${Math.round((mults.healMult - 1) * 100)}% Eff • +${Math.round((mults.healMult - 1) * 45)}% Dur • -${Math.round((1 - mults.cdMult) * 100)}% CD`
            : `+${Math.round((mults.dmgMult - 1) * 100)}% Pwr • -${Math.round((1 - mults.cdMult) * 100)}% CD`
          : byUsage
            ? 'Use skill to level'
            : 'Kill foes to level';
        const card = document.createElement('div');
        card.className = `skill-card ${this.selectedSkill === sid ? 'selected' : ''}`;
        card.style.borderLeftColor = def.color;
        card.style.borderLeftWidth = '3px';
        card.innerHTML = `
          <div class="skill-card-head">
            <div class="item-icon"></div>
            <div style="flex:1;min-width:0">
              <div class="skill-card-name" style="color:${def.color}">${def.name} <span class="skill-cat-pill">${def.category.toUpperCase()}</span><span class="skill-lv-badge ${isMax ? 'max' : ''}">${isMax ? '★ MAX' : `LV.${prog.level}`}</span></div>
              <div class="skill-card-meta">${def.isVaal ? '100 Souls' : `${def.manaCost} MP`} • ${def.baseCooldown}s CD • ${slot.gems.length}/${def.maxSockets} gems${eqIdx >= 0 ? ` • <b style="color:#6ee7b7">[${SKILL_SLOT_KEYS[eqIdx]}]</b>` : ''}</div>
            </div>
          </div>
          <div class="skill-xp-wrap">
            <div class="skill-xp-bar"><div class="skill-xp-fill ${isMax ? 'max' : ''}" style="width:${pct}%"></div></div>
            <div class="skill-xp-meta"><span>${isMax ? 'Mastered Lv.100' : `${prog.kills}/${need} ${byUsage ? 'uses' : 'kills'}`}</span><span>${bonusTxt}</span></div>
          </div>
          <div class="skill-card-desc">${def.description}</div>
          <div class="skill-equip-row"></div>
          <div class="socket-row"></div>`;
        card.querySelector('.item-icon')!.appendChild(this.iconEl(`skill_${sid}`));

        const eqRow = card.querySelector('.skill-equip-row')!;
        SKILL_SLOT_KEYS.forEach((kl, idx) => {
          const b = document.createElement('button');
          const active = eqIdx === idx;
          b.className = active ? 'btn-primary skill-eq-btn' : 'btn-secondary skill-eq-btn';
          b.textContent = active ? `${kl} ✓` : kl;
          b.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.gemsLeftScrollTop = leftScroll.scrollTop;
            const curR = right.querySelector('.gems-scroll-list') as HTMLElement | null;
            if (curR) this.gemsRightScrollTop = curR.scrollTop;
            this.engine.equipActiveSkill(sid, idx);
          });
          eqRow.appendChild(b);
        });

        const sr = card.querySelector('.socket-row')!;
        for (let i = 0; i < def.maxSockets; i++) {
          const g = slot.gems[i], pip = document.createElement('span');
          if (g) {
            const gd = SUPPORT_GEMS[g];
            const isMyth = gd.tier === 'mythical';
            const isPerf = isPerfectGemForSkill(sid, g);
            pip.className = `gem-socket ${isMyth ? 'mythical' : gd.tier === 'mastery' ? 'mastery' : ''} ${isPerf && !isMyth ? 'perfect' : ''}`;
            pip.style.borderColor = isMyth ? '#ff66e5' : isPerf ? '#facc15' : gd.color;
            pip.textContent = `${isMyth ? '✧ ' : isPerf ? '★ ' : ''}${gd.shortTag} ✕`;
            pip.addEventListener('click', (ev) => {
              ev.stopPropagation();
              this.gemsLeftScrollTop = leftScroll.scrollTop;
              const curR = right.querySelector('.gems-scroll-list') as HTMLElement | null;
              if (curR) this.gemsRightScrollTop = curR.scrollTop;
              this.engine.unsocketGem(sid, g);
            });
          } else {
            pip.className = 'gem-socket empty';
            pip.textContent = '+ Socket';
          }
          sr.appendChild(pip);
        }
        card.addEventListener('click', () => {
          this.selectedSkill = sid;
          this.gemsLeftScrollTop = 0;
          syncHotbarSelection();
          renderList(true);
          renderRight(true);
        });
        leftScroll.appendChild(card);
      }
      leftScroll.scrollTop = prevTop;
    };

    const renderRight = (preserveScroll = false) => {
      const prevScrollEl = right.querySelector('.gems-scroll-list') as HTMLElement | null;
      const prevTop = preserveScroll ? (prevScrollEl ? prevScrollEl.scrollTop : this.gemsRightScrollTop) : 0;
      this.gemsRightScrollTop = prevTop;
      const selDef = SKILLS[this.selectedSkill] ?? SKILLS.split_arrow;

      // Prune stale indices
      for (const idx of Array.from(this.selectedStashIndices)) {
        if (idx < 0 || idx >= this.engine.gemStash.length) this.selectedStashIndices.delete(idx);
      }

      right.innerHTML = '';

      // Header row with Tab switch + live Gem Shards counter
      const tabHeader = document.createElement('div');
      tabHeader.className = 'gems-right-header';
      const tabBtns = document.createElement('div');
      tabBtns.className = 'gems-right-tabs';

      const stashTab = document.createElement('button');
      stashTab.type = 'button';
      stashTab.className = `gems-rtab ${this.gemsRightTab === 'stash' ? 'active' : ''}`;
      stashTab.textContent = `Gem Stash (${this.engine.gemStash.length})`;
      stashTab.addEventListener('click', () => { this.gemsRightTab = 'stash'; renderRight(false); });

      const forgeTab = document.createElement('button');
      forgeTab.type = 'button';
      forgeTab.className = `gems-rtab forge ${this.gemsRightTab === 'forge' ? 'active' : ''}`;
      forgeTab.textContent = `✦ Gem Forge`;
      forgeTab.addEventListener('click', () => { this.gemsRightTab = 'forge'; renderRight(false); });

      tabBtns.append(stashTab, forgeTab);

      const shardPill = document.createElement('div');
      shardPill.className = 'gem-shards-pill';
      shardPill.innerHTML = `💎 <b>${this.engine.gemShards}</b> Shards`;

      tabHeader.append(tabBtns, shardPill);
      right.appendChild(tabHeader);

      if (this.gemsRightTab === 'stash') {
        // Target skill title + Dismantle toolbar directly above the Gem Stash list
        const titleBar = document.createElement('div');
        titleBar.className = 'panel-title gems-stash-title';
        titleBar.innerHTML = `<span>Gem Stash → <span style="color:${selDef.color}">${selDef.name}</span></span><span class="gems-head-sub">Unequipped only</span>`;
        right.appendChild(titleBar);

        const selCount = this.selectedStashIndices.size;
        let selYield = 0;
        for (const i of this.selectedStashIndices) {
          const gid = this.engine.gemStash[i];
          if (gid) selYield += SUPPORT_GEMS[gid]?.dismantleValue ?? 5;
        }

        const actBar = document.createElement('div');
        actBar.className = 'gem-dismantle-bar';

        const disBtn = document.createElement('button');
        disBtn.type = 'button';
        disBtn.className = `gem-action-btn dismantle ${this.dismantleMode ? 'active' : ''} ${selCount > 0 ? 'confirm' : ''}`;
        if (selCount > 0) {
          disBtn.textContent = `♻ Dismantle (${selCount}) → +${selYield}`;
          disBtn.title = 'Dismantle all selected unequipped gems into Gem Shards (equipped skills are never touched)';
        } else {
          disBtn.textContent = this.dismantleMode ? 'Cancel Dismantle' : '♻ Dismantle';
          disBtn.title = 'Toggle selection mode to dismantle unequipped gems into Gem Shards';
        }
        disBtn.disabled = this.engine.gemStash.length === 0 && !this.dismantleMode;
        disBtn.addEventListener('click', () => {
          if (selCount > 0) {
            const toBurn = Array.from(this.selectedStashIndices);
            this.selectedStashIndices.clear();
            this.dismantleMode = false;
            this.engine.dismantleGems(toBurn);
            return;
          }
          this.dismantleMode = !this.dismantleMode;
          this.selectedStashIndices.clear();
          renderRight(true);
        });

        const selAllBtn = document.createElement('button');
        selAllBtn.type = 'button';
        selAllBtn.className = 'gem-action-btn';
        const allSelected = this.engine.gemStash.length > 0 && selCount === this.engine.gemStash.length;
        selAllBtn.textContent = allSelected ? 'Unselect All' : `Select All (${this.engine.gemStash.length})`;
        selAllBtn.title = 'Select all unequipped gems in Gem Stash (does NOT select skills or linked gems)';
        selAllBtn.disabled = this.engine.gemStash.length === 0;
        selAllBtn.addEventListener('click', () => {
          if (allSelected) {
            this.selectedStashIndices.clear();
          } else {
            this.dismantleMode = true;
            this.selectedStashIndices.clear();
            for (let i = 0; i < this.engine.gemStash.length; i++) this.selectedStashIndices.add(i);
          }
          renderRight(true);
        });

        actBar.append(disBtn, selAllBtn);

        if (selCount > 0) {
          const clrBtn = document.createElement('button');
          clrBtn.type = 'button';
          clrBtn.className = 'gem-action-btn subtle';
          clrBtn.textContent = 'Clear';
          clrBtn.addEventListener('click', () => {
            this.selectedStashIndices.clear();
            this.dismantleMode = false;
            renderRight(true);
          });
          actBar.appendChild(clrBtn);
        }

        right.appendChild(actBar);

        const scrollList = document.createElement('div');
        scrollList.className = 'gems-scroll-list gem-stash-scroll';
        scrollList.addEventListener('scroll', () => { this.gemsRightScrollTop = scrollList.scrollTop; });

        if (this.engine.gemStash.length === 0) {
          scrollList.innerHTML = `<div class="gems-empty-note">No unequipped gems in stash.<br/>Slay monsters & chests to find more — or open <b>✦ Gem Forge</b> to combine Gem Shards!</div>`;
          right.appendChild(scrollList);
          return;
        }

        // Build sorted view while preserving original stash index for safe dismantle
        const entries = this.engine.gemStash.map((gid, origIdx) => {
          const g = SUPPORT_GEMS[gid];
          const isMyth = g.tier === 'mythical';
          const isPerf = isPerfectGemForSkill(this.selectedSkill, gid);
          const isMaster = g.tier === 'mastery';
          const rank = isMyth ? (isPerf ? 5 : 4) : isPerf ? 3 : isMaster ? 1 : 0;
          return { gid, origIdx, g, isMyth, isPerf, isMaster, rank };
        });
        entries.sort((a, b) => b.rank - a.rank || a.origIdx - b.origIdx);

        entries.forEach(({ gid, origIdx, g, isMyth, isPerf, isMaster }) => {
          const checked = this.selectedStashIndices.has(origIdx);
          const row = document.createElement('div');
          row.className = `gem-stash-item ${isMyth ? 'is-mythical' : isPerf ? 'is-perfect' : isMaster ? 'is-mastery' : ''} ${checked ? 'is-selected' : ''}`;

          const chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.className = 'gem-chk';
          chk.checked = checked;
          chk.setAttribute('aria-label', `Select ${g.name} for dismantle`);
          chk.addEventListener('click', (ev) => ev.stopPropagation());
          chk.addEventListener('change', () => {
            if (chk.checked) {
              this.selectedStashIndices.add(origIdx);
              this.dismantleMode = true;
            } else {
              this.selectedStashIndices.delete(origIdx);
            }
            renderRight(true);
          });

          const info = document.createElement('div');
          info.className = 'gem-stash-info';
          const badge = isMyth
            ? `<span class="gem-tier-pill mythical">✧ MYTHICAL${isPerf ? ' ★' : ''}</span>`
            : isPerf
              ? `<span class="gem-tier-pill perfect">★ PERFECT</span>`
              : isMaster
                ? `<span class="gem-tier-pill mastery">MASTER</span>`
                : `<span class="gem-tier-pill">+${g.dismantleValue ?? 5}</span>`;
          const shardHint = isMyth || isPerf || isMaster ? `<span class="gem-shard-val">+${g.dismantleValue ?? 15}💎</span>` : '';
          info.innerHTML = `<div class="gem-stash-name" style="color:${g.color}">${g.name} [${g.shortTag}] ${badge} ${shardHint}</div><div class="gem-stash-desc">${g.description}</div>`;

          const rightAct = document.createElement('span');
          rightAct.className = `gem-stash-cta ${this.dismantleMode ? 'dis' : ''}`;
          rightAct.textContent = this.dismantleMode
            ? (checked ? `✓ +${g.dismantleValue ?? 5}💎` : `SELECT`)
            : 'LINK →';

          row.append(chk, info, rightAct);
          row.addEventListener('click', () => {
            if (this.dismantleMode) {
              if (this.selectedStashIndices.has(origIdx)) this.selectedStashIndices.delete(origIdx);
              else this.selectedStashIndices.add(origIdx);
              renderRight(true);
              return;
            }
            this.selectedStashIndices.clear();
            this.gemsLeftScrollTop = leftScroll.scrollTop;
            this.gemsRightScrollTop = scrollList.scrollTop;
            this.engine.socketGem(this.selectedSkill, gid);
          });
          scrollList.appendChild(row);
        });

        right.appendChild(scrollList);
        if (preserveScroll) scrollList.scrollTop = prevTop;
      } else {
        // ==================== Gem Forge / Combine Tab ====================
        const titleBar = document.createElement('div');
        titleBar.className = 'panel-title gems-stash-title';
        titleBar.innerHTML = `<span>Forge Gems for <span style="color:${selDef.color}">${selDef.name}</span></span><span class="gems-head-sub">Combine Shards</span>`;
        right.appendChild(titleBar);

        const matchIds = ALL_SUPPORT_GEM_IDS
          .filter((id) => isPerfectGemForSkill(this.selectedSkill, id))
          .sort((a, b) => Number(SUPPORT_GEMS[b].tier === 'mythical') - Number(SUPPORT_GEMS[a].tier === 'mythical'));
        const fBar = document.createElement('div');
        fBar.className = 'filter-tabs forge-filter-tabs';
        const fOpts: { id: 'match' | 'all' | 'mythical' | 'mastery' | 'support'; label: string }[] = [
          { id: 'match', label: `★ Match (${matchIds.length})` },
          { id: 'mythical', label: `✧ Mythical (${MYTHICAL_SUPPORT_GEM_IDS.length})` },
          { id: 'mastery', label: `Perfection (${MASTERY_SUPPORT_GEM_IDS.length})` },
          { id: 'support', label: `Support (${STANDARD_SUPPORT_GEM_IDS.length})` },
          { id: 'all', label: `All (${ALL_SUPPORT_GEM_IDS.length})` }
        ];
        fOpts.forEach((f) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `filter-tab ${this.forgeFilter === f.id ? 'active' : ''}${f.id === 'mythical' ? ' mythic-tab' : ''}`;
          b.textContent = f.label;
          b.addEventListener('click', () => { this.forgeFilter = f.id; renderRight(false); });
          fBar.appendChild(b);
        });
        right.appendChild(fBar);

        const scrollList = document.createElement('div');
        scrollList.className = 'gems-scroll-list gem-stash-scroll';
        scrollList.addEventListener('scroll', () => { this.gemsRightScrollTop = scrollList.scrollTop; });

        const rankForge = (id: SupportGemId) => {
          const tier = SUPPORT_GEMS[id].tier;
          const m = isPerfectGemForSkill(this.selectedSkill, id) ? 1 : 0;
          return (tier === 'mythical' ? 4 : tier === 'mastery' ? 2 : 0) + m;
        };
        const listIds = this.forgeFilter === 'match'
          ? matchIds
          : this.forgeFilter === 'mythical'
            ? [...MYTHICAL_SUPPORT_GEM_IDS].sort((a, b) => Number(isPerfectGemForSkill(this.selectedSkill, b)) - Number(isPerfectGemForSkill(this.selectedSkill, a)))
            : this.forgeFilter === 'mastery'
              ? [...MASTERY_SUPPORT_GEM_IDS].sort((a, b) => Number(isPerfectGemForSkill(this.selectedSkill, b)) - Number(isPerfectGemForSkill(this.selectedSkill, a)))
              : this.forgeFilter === 'support'
                ? STANDARD_SUPPORT_GEM_IDS
                : [...ALL_SUPPORT_GEM_IDS].sort((a, b) => rankForge(b) - rankForge(a));

        listIds.forEach((gid) => {
          const g = SUPPORT_GEMS[gid];
          const cost = g.shardCost ?? 15;
          const canAfford = this.engine.gemShards >= cost;
          const isMyth = g.tier === 'mythical';
          const isPerf = isPerfectGemForSkill(this.selectedSkill, gid);
          const isMaster = g.tier === 'mastery';
          const row = document.createElement('div');
          row.className = `gem-stash-item forge-row ${isMyth ? 'is-mythical' : isPerf ? 'is-perfect' : isMaster ? 'is-mastery' : ''}`;

          const info = document.createElement('div');
          info.className = 'gem-stash-info';
          const pill = isMyth
            ? `<span class="gem-tier-pill mythical">✧ MYTHICAL${isPerf ? ' ★' : ''}</span>`
            : isPerf
              ? `<span class="gem-tier-pill perfect">★ PERFECT</span>`
              : isMaster
                ? `<span class="gem-tier-pill mastery">MASTER</span>`
                : `<span class="gem-tier-pill">SUPPORT</span>`;
          info.innerHTML = `<div class="gem-stash-name" style="color:${g.color}">${g.name} [${g.shortTag}] ${pill}</div><div class="gem-stash-desc">${g.description}</div>`;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `gem-forge-btn ${isMyth ? 'mythical ' : ''}${canAfford ? 'ready' : 'locked'}`;
          btn.disabled = !canAfford;
          btn.textContent = `FORGE ${cost}💎`;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.gemsLeftScrollTop = leftScroll.scrollTop;
            this.gemsRightScrollTop = scrollList.scrollTop;
            this.engine.craftGemWithShards(gid);
          });

          row.append(info, btn);
          scrollList.appendChild(row);
        });

        right.appendChild(scrollList);
        if (preserveScroll) scrollList.scrollTop = prevTop;
      }
    };

    sInp.addEventListener('input', () => { this.skillSearch = sInp.value; renderList(true); });
    renderList(false);
    renderRight(true);
    layout.append(left, right); this.modalBody.appendChild(layout);
  }

  private renderMapModal() {
    this.modalTitle.textContent = `Atlas Map Device — ${MAP_ORDER.length} Maps + Void Sanctum (${MAP_ORDER.length + 1}/180)`;
    this.modalSubtitle.textContent = '10 Sagas • 10× Massive Realms (304×304) • Varied Bosses, Multi-Bridge Rivers & Dread Zones';

    const sagas: ('all' | MapSaga)[] = [
      'all', 'exile', 'tl1', 'tl2', 'tl3', 'minecraft',
      'atlas_shaper', 'abyssal_depths', 'celestial_rift', 'nether_dominion', 'eternal_void'
    ];
    const fBar = document.createElement('div'); fBar.className = 'filter-tabs';
    sagas.forEach((s) => {
      const b = document.createElement('button');
      b.className = `filter-tab ${this.atlasSagaFilter === s ? 'active' : ''}`;
      b.textContent = s === 'all' ? `All (${MAP_ORDER.length})` : SAGA_INFO[s].label;
      b.addEventListener('click', () => { this.atlasSagaFilter = s; this.atlasPage = 0; this.renderModal(); });
      fBar.appendChild(b);
    });
    this.modalBody.appendChild(fBar);

    const ctrl = document.createElement('div'); ctrl.className = 'atlas-controls';
    const sInp = document.createElement('input');
    sInp.type = 'text'; sInp.className = 'atlas-search-input';
    sInp.placeholder = `Search ${MAP_ORDER.length} maps, bosses, or levels...`;
    sInp.value = this.atlasSearch;
    sInp.addEventListener('input', () => {
      this.atlasSearch = sInp.value;
      this.atlasPage = 0;
      renderGrid();
    });
    const unlBtn = document.createElement('button');
    unlBtn.className = `filter-tab ${this.atlasUnlockedOnly ? 'active' : ''}`;
    unlBtn.textContent = `Unlocked Only (${this.engine.unlockedMaps.size})`;
    unlBtn.addEventListener('click', () => {
      this.atlasUnlockedOnly = !this.atlasUnlockedOnly;
      this.atlasPage = 0;
      unlBtn.classList.toggle('active', this.atlasUnlockedOnly);
      renderGrid();
    });
    ctrl.append(sInp, unlBtn);
    this.modalBody.appendChild(ctrl);

    const grid = document.createElement('div'); grid.className = 'atlas-grid';
    const pag = document.createElement('div'); pag.className = 'atlas-pagination';
    this.modalBody.append(grid, pag);

    const PAGE_SIZE = 12;
    const renderGrid = () => {
      grid.innerHTML = '';
      pag.innerHTML = '';
      const q = this.atlasSearch.trim().toLowerCase();
      const filtered = MAP_ORDER.filter((mid) => {
        const m = MAPS[mid];
        if (this.atlasSagaFilter !== 'all' && m.saga !== this.atlasSagaFilter) return false;
        if (this.atlasUnlockedOnly && !this.engine.unlockedMaps.has(mid)) return false;
        if (q && !`${m.name} ${m.subtitle} ${m.bossName} lv.${m.levelRange[0]}-${m.levelRange[1]}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      this.atlasPage = Math.max(0, Math.min(totalPages - 1, this.atlasPage));
      const slice = filtered.slice(this.atlasPage * PAGE_SIZE, (this.atlasPage + 1) * PAGE_SIZE);

      if (slice.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:24px">No maps match "${this.atlasSearch}".</div>`;
      } else {
        slice.forEach((mid) => {
          const m = MAPS[mid], unlocked = this.engine.unlockedMaps.has(mid), current = this.engine.world.id === mid, defeated = this.engine.defeatedBosses.has(mid);
          const card = document.createElement('div'); card.className = `atlas-card ${current ? 'current' : unlocked ? 'unlocked' : 'locked'}`;
          card.innerHTML = `<div style="font-size:9.5px;font-weight:700;color:${SAGA_INFO[m.saga].color}">${SAGA_INFO[m.saga].label.toUpperCase()}</div><div class="atlas-title">${m.name}</div><div class="atlas-lv">Lv. ${m.levelRange[0]}–${m.levelRange[1]} ${defeated ? '• ★ Slain' : ''}</div><div style="font-size:10.5px;color:#cbd5e1">${m.subtitle}</div><div>${m.territories.map((tid) => `<div class="terr-row"><span><span class="terr-swatch" style="background:${TERRITORIES[tid].minimapColor}"></span>${TERRITORIES[tid].name}</span><span>${TERRITORIES[tid].isBossArea ? 'BOSS' : `Lv.${TERRITORIES[tid].levelRange[0]}`}</span></div>`).join('')}</div>`;
          const btn = document.createElement('button');
          btn.className = unlocked && !current && !this.engine.voidState.inVoidRealm ? 'btn-primary' : 'btn-secondary';
          btn.style.marginTop = 'auto'; btn.style.padding = '6px'; btn.style.fontSize = '11px';
          btn.textContent = this.engine.voidState.inVoidRealm ? 'Locked (Void)' : !unlocked ? 'Slay Prev Boss' : current ? 'Current Map' : 'Travel';
          btn.disabled = current || !unlocked || this.engine.voidState.inVoidRealm;
          btn.addEventListener('click', () => {
            if (current) return;
            this.engine.travelToMap(mid, true);
            this.closeModal();
          });
          card.appendChild(btn); grid.appendChild(card);
        });
      }

      const prevBtn = document.createElement('button');
      prevBtn.className = 'btn-secondary'; prevBtn.style.padding = '4px 10px'; prevBtn.style.fontSize = '11px';
      prevBtn.textContent = '◀ Prev'; prevBtn.disabled = this.atlasPage === 0;
      prevBtn.addEventListener('click', () => { this.atlasPage -= 1; renderGrid(); });

      const info = document.createElement('span');
      info.textContent = `Page ${this.atlasPage + 1} of ${totalPages} (${filtered.length} maps)`;

      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-secondary'; nextBtn.style.padding = '4px 10px'; nextBtn.style.fontSize = '11px';
      nextBtn.textContent = 'Next ▶'; nextBtn.disabled = this.atlasPage >= totalPages - 1;
      nextBtn.addEventListener('click', () => { this.atlasPage += 1; renderGrid(); });

      pag.append(prevBtn, info, nextBtn);
    };
    renderGrid();

    const nm = Math.floor(this.engine.voidState.nextSpawnTimer / 60), ns = Math.floor(this.engine.voidState.nextSpawnTimer % 60);
    const shards = this.engine.currency.void_shard ?? 0;
    const voidLv = MAPS[this.engine.world.id]?.bossLevel ?? 6;
    const mb = document.createElement('div'); mb.className = 'map-mod-bar';
    mb.innerHTML = `<div><div style="font-weight:700;color:#7dd3fc">Active Realm: Server #${this.engine.serverShard} • Persistent Shared 10× Map</div><div style="font-size:10.5px;color:#d97aff">Random Void Breach in ${nm}m ${String(ns).padStart(2, '0')}s • Void Scales to Map Lv.${voidLv} • Shards: 10% (3–5) Mobs • 25% (10–50) Bosses</div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn-primary" id="btn-force-void" style="background:linear-gradient(180deg,#8b34cc,#521882);border-color:#e06bff">Open Void Breach (${shards}/100 Void Shards)</button></div>`;
    this.modalBody.appendChild(mb);
    mb.querySelector('#btn-force-void')!.addEventListener('click', () => { if (this.engine.triggerVoidBreach(true)) this.closeModal(); });
  }

  private updateServerPortalOverlay(phase: 'start' | 'arrive' | 'end', title: string, sub: string) {
    const ov = document.getElementById('server-portal-overlay');
    const tEl = document.getElementById('spo-title');
    const sEl = document.getElementById('spo-sub');
    if (!ov || !tEl || !sEl) return;
    if (phase === 'start') {
      tEl.textContent = title;
      sEl.textContent = sub;
      ov.classList.remove('hidden', 'arriving');
      void ov.offsetWidth;
      ov.classList.add('entering');
    } else if (phase === 'arrive') {
      tEl.textContent = title;
      sEl.textContent = sub;
      ov.classList.remove('entering');
      ov.classList.add('arriving');
    } else {
      ov.classList.add('hidden');
      ov.classList.remove('entering', 'arriving');
    }
  }

  private openChatInput() {
    const wrap = document.getElementById('chat-input-wrap');
    const inp = document.getElementById('chat-input') as HTMLInputElement | null;
    const btn = document.getElementById('btn-chat');
    if (!wrap || !inp || !btn) return;
    if (this.chatDecayTimer !== null) {
      clearTimeout(this.chatDecayTimer);
      this.chatDecayTimer = null;
    }
    this.closeQuickWheelFn?.();
    this.chatOpen = true;
    this.engine.keys.clear();
    this.engine.mouse.downL = false;
    this.engine.mouse.downR = false;
    wrap.classList.remove('hidden');
    btn.classList.add('active');
    this.renderChatFeed();
    // Must stay synchronous inside user gesture for Android/iOS keyboard popup!
    inp.focus();
  }

  private closeChatInput() {
    const wrap = document.getElementById('chat-input-wrap');
    const inp = document.getElementById('chat-input') as HTMLInputElement | null;
    const btn = document.getElementById('btn-chat');
    if (!wrap || !inp || !btn) return;
    this.chatOpen = false;
    wrap.classList.add('hidden');
    btn.classList.remove('active');
    inp.blur();
    btn.blur();
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && active.blur) active.blur();
    this.renderChatFeed();
    if (this.chatHistory.length > 0 && !this.chatPassiveFaded) {
      this.scheduleChatDecay();
    }
  }

  private scheduleChatDecay() {
    if (this.chatDecayTimer !== null) clearTimeout(this.chatDecayTimer);
    this.chatDecayTimer = window.setTimeout(() => {
      this.chatDecayTimer = null;
      if (!this.chatOpen) {
        this.chatPassiveFaded = true;
        this.renderChatFeed();
      }
    }, 4000);
  }

  private bindChat() {
    const btn = document.getElementById('btn-chat');
    const form = document.getElementById('chat-input-wrap') as HTMLFormElement | null;
    const inp = document.getElementById('chat-input') as HTMLInputElement | null;
    if (!btn || !form || !inp) return;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.audio.unlock();
      if (this.chatOpen) this.closeChatInput();
      else this.openChatInput();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = inp.value.trim();
      inp.value = '';
      this.closeChatInput();
      if (text) void this.engine.sendChatMessage(text, 'global');
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        inp.value = '';
        this.closeChatInput();
      }
    });
  }

  private buildChatRowEl(msg: ChatMessagePayload, dim = false): HTMLDivElement {
    const row = document.createElement('div');
    row.className = `chat-msg ${msg.kind === 'quick' ? 'quick-msg' : ''} ${dim ? 'prev-dim' : ''}`;

    const sender = document.createElement('span');
    sender.className = 'chat-sender';
    sender.textContent = `${msg.senderName}:`;
    if (msg.teamColor) sender.style.color = msg.teamColor;

    const body = document.createElement('span');
    body.textContent = msg.text;

    row.append(sender, body);
    return row;
  }

  private renderChatFeed() {
    const feed = document.getElementById('chat-feed');
    if (!feed) return;
    feed.innerHTML = '';

    if (this.chatOpen) {
      feed.className = 'expanded';
      if (this.chatHistory.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'chat-empty-note';
        empty.textContent = 'No messages in this session yet.';
        feed.appendChild(empty);
        return;
      }
      for (const m of this.chatHistory) {
        feed.appendChild(this.buildChatRowEl(m, false));
      }
      feed.scrollTop = feed.scrollHeight;
      return;
    }

    if (this.chatHistory.length === 0) {
      feed.className = 'passive empty';
      return;
    }
    feed.className = `passive ${this.chatPassiveFaded ? 'faded' : ''}`;
    const recent = this.chatHistory.slice(-3);
    recent.forEach((m, idx) => {
      const isNewest = idx === recent.length - 1;
      feed.appendChild(this.buildChatRowEl(m, !isNewest));
    });
  }

  private pushChatFeedMessage(msg: ChatMessagePayload) {
    this.chatHistory.push(msg);
    while (this.chatHistory.length > 50) {
      this.chatHistory.shift();
    }
    this.chatPassiveFaded = false;
    this.renderChatFeed();
    if (!this.chatOpen) {
      this.scheduleChatDecay();
    }
  }

  private bindQuickChatWheel() {
    const wheel = document.getElementById('quick-chat-wheel');
    const optsWrap = document.getElementById('qc-options');
    const center = document.getElementById('qc-center');
    const pointer = document.getElementById('qc-pointer');
    const canvas = this.engine.canvas;
    if (!wheel || !optsWrap || !center || !pointer) return;

    optsWrap.innerHTML = '';
    const optEls: HTMLDivElement[] = QUICK_CHAT_OPTIONS.map((opt) => {
      const el = document.createElement('div');
      el.className = 'qc-opt';
      el.textContent = `${opt.icon} ${opt.label}`;
      optsWrap.appendChild(el);
      return el;
    });

    let pressTimer: number | null = null;
    let startX = 0;
    let startY = 0;
    let cx = 0;
    let cy = 0;
    let selectedIdx = -1;
    let activeTouchId: number | null = null;

    const layoutOptions = (radius: number) => {
      optEls.forEach((el, idx) => {
        const ang = ((-90 + idx * 60) * Math.PI) / 180;
        el.style.left = `${Math.round(Math.cos(ang) * radius)}px`;
        el.style.top = `${Math.round(Math.sin(ang) * radius)}px`;
      });
    };

    const clearTimer = () => {
      if (pressTimer !== null) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const updateSelection = (clientX: number, clientY: number) => {
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 22) {
        selectedIdx = -1;
        pointer.classList.remove('visible');
        center.textContent = '×';
        optEls.forEach((el) => el.classList.remove('active'));
        return;
      }
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      selectedIdx = ((Math.round((deg + 90) / 60) % 6) + 6) % 6;
      optEls.forEach((el, idx) => el.classList.toggle('active', idx === selectedIdx));
      const pDist = Math.min(28, dist);
      const ang = Math.atan2(dy, dx);
      pointer.style.transform = `translate(${Math.cos(ang) * pDist}px, ${Math.sin(ang) * pDist}px)`;
      pointer.classList.add('visible');
      center.textContent = QUICK_CHAT_OPTIONS[selectedIdx].icon;
    };

    const openWheel = (clientX: number, clientY: number) => {
      const compact = window.innerHeight <= 540 || window.matchMedia('(pointer: coarse)').matches;
      layoutOptions(compact ? 64 : 74);
      const padX = compact ? 115 : 132;
      const padY = compact ? 88 : 102;
      cx = Math.max(padX, Math.min(window.innerWidth - padX, clientX));
      cy = Math.max(padY, Math.min(window.innerHeight - padY, clientY));
      wheel.style.left = `${cx}px`;
      wheel.style.top = `${cy}px`;
      wheel.classList.remove('hidden');
      this.quickWheelOpen = true;
      this.engine.quickWheelOpen = true;
      this.engine.mouse.downL = false;
      this.engine.mouse.downR = false;
      selectedIdx = -1;
      pointer.classList.remove('visible');
      center.textContent = '×';
      optEls.forEach((el) => el.classList.remove('active'));
      this.engine.audio.playClick();
    };

    const closeWheel = (commit: boolean) => {
      clearTimer();
      const chosen = selectedIdx;
      const wasOpen = this.quickWheelOpen;
      this.quickWheelOpen = false;
      this.engine.quickWheelOpen = false;
      activeTouchId = null;
      selectedIdx = -1;
      wheel.classList.add('hidden');
      if (commit && wasOpen && chosen >= 0 && chosen < QUICK_CHAT_OPTIONS.length) {
        void this.engine.sendChatMessage(QUICK_CHAT_OPTIONS[chosen].label, 'quick');
      }
    };

    this.closeQuickWheelFn = () => closeWheel(false);

    // PC: Hold V key to open Quick Chat wheel at cursor (does NOT trigger on left-click!)
    let lastMouseX = window.innerWidth / 2;
    let lastMouseY = window.innerHeight / 2;
    let vHeld = false;

    window.addEventListener('mousemove', (e) => {
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (this.quickWheelOpen && activeTouchId === null) {
        updateSelection(e.clientX, e.clientY);
      }
    });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code !== 'KeyV' && e.key.toLowerCase() !== 'v') return;
      if (!this.engine.started || this.engine.dead || this.engine.isGuiUntargetable || this.chatOpen) return;
      if (e.repeat) return;
      e.preventDefault();
      vHeld = true;
      openWheel(lastMouseX, lastMouseY);
    });

    window.addEventListener('keyup', (e) => {
      if (e.code !== 'KeyV' && e.key.toLowerCase() !== 'v') return;
      if (vHeld || (this.quickWheelOpen && activeTouchId === null)) {
        vHeld = false;
        closeWheel(true);
      }
    });

    window.addEventListener('blur', () => {
      if (this.quickWheelOpen) {
        vHeld = false;
        closeWheel(false);
      }
    });

    // Mobile: Long-press single finger on canvas (ignores player taps & pinch zoom)
    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) {
          clearTimer();
          if (this.quickWheelOpen) closeWheel(false);
          return;
        }
        if (!this.engine.started || this.engine.dead || this.engine.isGuiUntargetable || this.chatOpen) return;
        const t = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const sx = ((t.clientX - rect.left) / Math.max(1, rect.width)) * this.engine.logicalW;
        const sy = ((t.clientY - rect.top) / Math.max(1, rect.height)) * this.engine.logicalH;
        if (this.engine.getRemotePlayerAtWorld(sx + this.engine.camX, sy + this.engine.camY, 34)) return;
        activeTouchId = t.identifier;
        startX = t.clientX;
        startY = t.clientY;
        clearTimer();
        pressTimer = window.setTimeout(() => {
          pressTimer = null;
          if (activeTouchId !== null && this.engine.started && !this.engine.dead && !this.engine.isGuiUntargetable && !this.chatOpen) {
            openWheel(startX, startY);
          }
        }, 450);
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) {
          clearTimer();
          if (this.quickWheelOpen) closeWheel(false);
          return;
        }
        if (activeTouchId === null) return;
        const t = Array.from(e.touches).find((tc) => tc.identifier === activeTouchId);
        if (!t) return;
        if (this.quickWheelOpen) {
          e.preventDefault();
          updateSelection(t.clientX, t.clientY);
        } else if (pressTimer !== null && Math.hypot(t.clientX - startX, t.clientY - startY) > 18) {
          clearTimer();
          activeTouchId = null;
        }
      },
      { passive: false }
    );

    const endTouch = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      const ended = Array.from(e.changedTouches).some((tc) => tc.identifier === activeTouchId);
      if (!ended) return;
      if (this.quickWheelOpen) closeWheel(true);
      else {
        clearTimer();
        activeTouchId = null;
      }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  private bindVoiceChat() {
    const spkBtn = document.getElementById('btn-voice-spk');
    const micBtn = document.getElementById('btn-voice-mic');
    const spkPanel = document.getElementById('voice-panel');
    const micPanel = document.getElementById('voice-mic-panel');
    const openMicBtn = document.getElementById('vp-open-mic');
    if (!spkBtn || !micBtn || !spkPanel || !micPanel) return;

    const syncPanels = () => {
      spkPanel.classList.toggle('hidden', this.voicePanelOpen !== 'spk');
      micPanel.classList.toggle('hidden', this.voicePanelOpen !== 'mic');
      spkBtn.classList.toggle('panel-open', this.voicePanelOpen === 'spk');
      micBtn.classList.toggle('panel-open', this.voicePanelOpen === 'mic');
      if (this.voicePanelOpen !== 'none' && this.engine.voice) {
        this.renderVoiceState(this.engine.voice.getSnapshot());
      }
    };

    spkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.voice?.unlockAudio();
      this.voicePanelOpen = this.voicePanelOpen === 'spk' ? 'none' : 'spk';
      syncPanels();
    });
    micBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.voice?.unlockAudio();
      this.voicePanelOpen = this.voicePanelOpen === 'mic' ? 'none' : 'mic';
      syncPanels();
    });
    openMicBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.voicePanelOpen = 'mic';
      syncPanels();
    });

    spkPanel.querySelectorAll<HTMLButtonElement>('[data-hear]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const mode = (b.dataset.hear as VoiceMode) || 'all';
        this.engine.voice?.setHearMode(mode);
      });
    });

    micPanel.querySelectorAll<HTMLButtonElement>('[data-speak]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const mode = (b.dataset.speak as VoiceMode) || 'off';
        void this.engine.voice?.setSpeakMode(mode);
      });
    });

    document.addEventListener('click', (e) => {
      if (this.voicePanelOpen === 'none') return;
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t.closest('#voice-panel') || t.closest('#voice-mic-panel') || t.closest('#voice-dock')) return;
      this.voicePanelOpen = 'none';
      syncPanels();
    });

    if (this.engine.voice) {
      this.renderVoiceState(this.engine.voice.getSnapshot());
    }
  }

  private renderVoiceState(snap: VoiceHudSnapshot) {
    this.lastVoiceSnap = snap;
    const spkBtn = document.getElementById('btn-voice-spk');
    const micBtn = document.getElementById('btn-voice-mic');
    const spkLbl = document.getElementById('vc-spk-lbl');
    const micLbl = document.getElementById('vc-mic-lbl');
    const spkBadge = document.getElementById('vc-spk-badge');
    const micBadge = document.getElementById('vc-mic-badge');
    const modeLabel = (m: VoiceMode) => (m === 'all' ? 'All' : m === 'team' ? 'Team' : 'Off');

    if (spkBtn) {
      spkBtn.classList.remove('mode-all', 'mode-team', 'mode-off', 'speaking-pulse');
      spkBtn.classList.add(`mode-${snap.hearMode}`);
      if (snap.peers.some((p) => p.speaking)) spkBtn.classList.add('speaking-pulse');
    }
    if (spkLbl) spkLbl.textContent = modeLabel(snap.hearMode);
    if (spkBadge) {
      spkBadge.className = 'vc-sub-badge';
      if (snap.hearMode === 'team') { spkBadge.classList.add('team'); spkBadge.textContent = '👥'; }
      else if (snap.hearMode === 'off') { spkBadge.classList.add('off'); spkBadge.textContent = '⊘'; }
      else spkBadge.classList.add('hidden');
    }

    if (micBtn) {
      micBtn.classList.remove('mode-all', 'mode-team', 'mode-off', 'speaking-pulse');
      micBtn.classList.add(`mode-${snap.speakMode}`);
      if (snap.selfSpeaking) micBtn.classList.add('speaking-pulse');
    }
    if (micLbl) micLbl.textContent = modeLabel(snap.speakMode);
    if (micBadge) {
      micBadge.className = 'vc-sub-badge';
      if (snap.speakMode === 'team') { micBadge.classList.add('team'); micBadge.textContent = '👥'; }
      else if (snap.speakMode === 'off') { micBadge.classList.add('off'); micBadge.textContent = '⊘'; }
      else micBadge.classList.add('hidden');
    }

    document.querySelectorAll<HTMLButtonElement>('#vp-hear-modes [data-hear]').forEach((b) => {
      b.classList.toggle('active', b.dataset.hear === snap.hearMode);
    });
    document.querySelectorAll<HTMLButtonElement>('#vp-speak-modes [data-speak]').forEach((b) => {
      b.classList.toggle('active', b.dataset.speak === snap.speakMode);
    });

    const comboEl = document.getElementById('vp-combo-status');
    if (comboEl) {
      comboEl.textContent = `Hear: ${modeLabel(snap.hearMode)} • Mic: ${modeLabel(snap.speakMode)}${snap.speakMode === 'team' ? ' (Private)' : ''}`;
    }

    const micNote = document.getElementById('vp-mic-note');
    if (micNote) {
      if (snap.micError) {
        micNote.textContent = `⚠ ${snap.micError} — allow mic access in browser`;
      } else if (snap.speakMode === 'all') {
        micNote.textContent = snap.hearMode === 'team'
          ? 'Speaking to ALL • Hearing TEAM only'
          : 'Speaking to Team (anywhere) + Public (proximity)';
      } else if (snap.speakMode === 'team') {
        micNote.textContent = snap.hearMode === 'all'
          ? 'Mixed: Hear ALL • Speak TEAM only (private!)'
          : 'Teammates only • Public cannot hear you';
      } else {
        micNote.textContent = 'Microphone is muted';
      }
    }

    if (this.voicePanelOpen === 'spk' && !this.draggingVoicePeerId) {
      this.renderVoiceSliders(snap);
    }
  }

  private renderVoiceSliders(snap: VoiceHudSnapshot) {
    const host = document.getElementById('vp-sliders');
    if (!host) return;
    host.innerHTML = '';

    if (snap.peers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'vp-empty';
      empty.textContent = this.engine.soloServerMode
        ? 'Private Solo Server — switch to Public to talk with players.'
        : 'Waiting for teammates or players in this server...';
      host.appendChild(empty);
      return;
    }

    snap.peers.forEach((peer) => {
      const row = document.createElement('div');
      row.className = `vp-row ${peer.speaking ? 'speaking' : ''} ${peer.volume === 0 ? 'muted' : ''}`;

      const badge = document.createElement('div');
      badge.className = 'vp-slot-badge';
      badge.style.background = peer.slotColor;
      badge.textContent = String(peer.slotNumber);
      badge.title = `${peer.username}${peer.isTeammate ? ' (Team)' : ''}`;

      const track = document.createElement('div');
      track.className = 'vp-track';

      const fill = document.createElement('div');
      fill.className = `vp-fill ${peer.isTeammate ? 'team' : 'pub'}`;
      fill.style.width = `${peer.volume}%`;

      const center = document.createElement('div');
      center.className = 'vp-track-label';
      const iconHtml = peer.volume === 0
        ? `<span class="vp-vol-ico muted">🔇</span>`
        : `<span class="vp-vol-ico">${peer.speaking ? '🔊' : '🔉'}</span>`;
      center.innerHTML = `${iconHtml}<span class="vp-pct">${peer.volume}%</span>`;

      const thumb = document.createElement('div');
      thumb.className = 'vp-thumb';
      thumb.style.left = `calc(${peer.volume}% - 5px)`;

      const meta = document.createElement('div');
      meta.className = 'vp-peer-meta';
      const distM = peer.sameMap && peer.distancePx < 90000 ? `${Math.max(1, Math.round(peer.distancePx / 32))}m` : '';
      const tag = peer.isTeammate
        ? (peer.sameMap ? `TEAM${distM ? ` • ${distM}` : ''}` : 'TEAM • OTHER MAP')
        : (peer.sameMap
          ? (peer.distancePx > 520 ? `AWAY • ${distM}` : `NEAR • ${distM}`)
          : 'OTHER MAP');
      const stateDot = peer.speakMode === 'off'
        ? '<span class="vp-st muted">Mic Off</span>'
        : peer.speakMode === 'team' && !peer.isTeammate
          ? '<span class="vp-st locked">Team Only</span>'
          : peer.speaking
            ? '<span class="vp-st live">● Speaking</span>'
            : (peer.audible ? `<span class="vp-st ok">${tag}</span>` : `<span class="vp-st muted">${tag}</span>`);
      meta.innerHTML = `<span class="vp-pname">${peer.username}</span>${stateDot}`;

      const applyFromClientX = (clientX: number) => {
        const rect = track.getBoundingClientRect();
        if (rect.width <= 0) return;
        const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
        fill.style.width = `${pct}%`;
        thumb.style.left = `calc(${pct}% - 5px)`;
        const pctEl = center.querySelector('.vp-pct');
        if (pctEl) pctEl.textContent = `${pct}%`;
        const icoEl = center.querySelector('.vp-vol-ico');
        if (icoEl) {
          icoEl.textContent = pct === 0 ? '🔇' : (peer.speaking ? '🔊' : '🔉');
          icoEl.classList.toggle('muted', pct === 0);
        }
        row.classList.toggle('muted', pct === 0);
        this.engine.voice?.setPeerVolume(peer.id, pct);
      };

      track.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.draggingVoicePeerId = peer.id;
        track.setPointerCapture?.(ev.pointerId);
        applyFromClientX(ev.clientX);
      });
      track.addEventListener('pointermove', (ev) => {
        if (this.draggingVoicePeerId !== peer.id) return;
        ev.preventDefault();
        applyFromClientX(ev.clientX);
      });
      const finishDrag = () => {
        if (this.draggingVoicePeerId !== peer.id) return;
        this.draggingVoicePeerId = null;
        if (this.lastVoiceSnap) this.renderVoiceSliders(this.lastVoiceSnap);
      };
      track.addEventListener('pointerup', finishDrag);
      track.addEventListener('pointercancel', finishDrag);

      track.append(fill, center, thumb);

      const quickBtn = document.createElement('button');
      quickBtn.type = 'button';
      quickBtn.className = 'vp-quick-btn';
      quickBtn.textContent = peer.volume === 0 ? '+' : '×';
      quickBtn.title = peer.volume === 0 ? 'Restore volume to 100%' : 'Mute player (0%)';
      quickBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.engine.voice?.setPeerVolume(peer.id, peer.volume === 0 ? 100 : 0);
      });

      const barLine = document.createElement('div');
      barLine.className = 'vp-bar-line';
      barLine.append(badge, track, quickBtn);

      row.append(meta, barLine);
      host.appendChild(row);
    });
  }
}
