import { MAPS, MAP_ORDER, NORMAL_MAP_MOD, SAGA_INFO, TERRITORIES } from './biomes';
import { GameEngine, HudSnapshot } from './engine';
import { CURRENCY_INFO, SUPPORT_GEMS } from './items';
import { PASSIVE_NODES, canAllocateNode } from './passives';
import { QUESTS } from './quests';
import { SKILLS, SKILL_ORDER } from './skills';
import { SUMMON_ORDER, SUMMON_SKILLS, getSummonStats } from './summons';
import {
  sendPasswordResetEmail,
  signInAccount,
  signUpAccount,
  supabase,
  updateAccountPassword
} from './supabase';
import {
  CurrencyType,
  EquipSlot,
  EquipmentItem,
  ItemRarity,
  MapModifier,
  MapSaga,
  RemotePlayer,
  SkillId,
  SocialRequest,
  StatusIconInfo,
  TradeSession
} from './types';

type ModalId = 'bag' | 'tree' | 'gems' | 'summons' | 'quests' | 'map' | null;

export class GameUI {
  engine: GameEngine;
  activeModal: ModalId = null;
  selectedCurrency: CurrencyType | null = null;
  selectedSkill: SkillId = 'split_arrow';
  invFilter: 'all' | ItemRarity = 'all';
  atlasSagaFilter: 'all' | MapSaga = 'all';
  pendingMapMod: MapModifier = { ...NORMAL_MAP_MOD };

  treeOffset = { x: 0, y: 12 };
  treeDragging = false;
  treeDragStart = { x: 0, y: 0 };

  private hoveredStatusId: string | null = null;
  private lastStatusIcons: StatusIconInfo[] = [];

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

    engine.onHudUpdate = (snap) => this.updateHud(snap);
    engine.onTerritoryEnter = (name, sub) => this.showTerritoryBanner(name, sub);
    engine.onToast = (msg, cls) => this.showToast(msg, cls);
    engine.onOpenPortalModal = () => this.openModal('map');
    engine.onDeath = (lostXp) => this.showDeath(lostXp);
    engine.onVictory = () => document.getElementById('victory-overlay')!.classList.remove('hidden');
    engine.onStateChange = () => { if (this.activeModal) this.renderModal(); };
    engine.onRemotePlayerContext = (peer, sx, sy) => this.openPlayerContextMenu(peer, sx, sy);
    engine.onRequestsChange = (reqs) => this.renderSocialRequests(reqs);
    engine.onTradeChange = (tr) => this.renderTradeWindow(tr);
    engine.onTradeSuccess = () => {
      const b = document.getElementById('trade-success-banner')!;
      b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      setTimeout(() => b.classList.add('hidden'), 1050);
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
    img.src = this.engine.sprites.iconDataUrl(key);
    img.style.width = '100%'; img.style.height = '100%'; img.style.imageRendering = 'pixelated'; img.draggable = false;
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
    document.getElementById('hud')!.classList.remove('hidden');
    this.showMobileIfCoarse();
    await this.engine.setOnlineAccount(uid, username, token);
    this.engine.startGame();
  }

  private showMobileIfCoarse() {
    if (window.matchMedia('(pointer: coarse)').matches || window.innerHeight <= 540) {
      document.getElementById('mobile-controls')!.classList.remove('hidden');
    }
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
      if (this.engine.hasSave()) this.engine.loadSave();
      document.getElementById('title-overlay')!.classList.add('hidden');
      document.getElementById('hud')!.classList.remove('hidden');
      this.showMobileIfCoarse();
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
    add(isAlly ? '🛡 Mutual Ally (Session)' : 'Set as Ally (No Betrayal)', '', isAlly, () => this.engine.net.sendRequest('ally', peer.id));
    add(tradeBanned ? `Trade Banned (${this.engine.formatSec(this.engine.tradeBanRemainingSec)})` : 'Request Trade', '', tradeBanned, () => this.engine.net.sendRequest('trade', peer.id));
    add(
      isAlly ? 'Cannot Flag Ally' : isFlagged ? '⚔ Flagged as Enemy' : '⚔ Flag as Enemy (PvP)',
      'danger',
      isAlly || sameTeam,
      () => this.engine.net.flagAsEnemy(peer.id)
    );

    this.ctxMenu.style.left = `${Math.min(window.innerWidth - 205, sx)}px`;
    this.ctxMenu.style.top = `${Math.min(window.innerHeight - 210, sy)}px`;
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
    myItems.innerHTML = tr.myOffer.items.length ? '' : '<span style="font-size:11px;color:#94a3b8">No items offered</span>';
    tr.myOffer.items.forEach((it) => {
      const chip = document.createElement('span');
      chip.className = `trade-chip rarity-${it.rarity}`;
      chip.textContent = `${it.name} ✕`;
      chip.addEventListener('click', () => this.engine.tradeRemoveItem(it.id));
      myItems.appendChild(chip);
    });

    const myCurr = document.getElementById('trade-my-curr')!;
    myCurr.innerHTML = '';
    (['transmutation', 'alchemy', 'chaos'] as CurrencyType[]).forEach((c) => {
      const lab = document.createElement('label');
      lab.innerHTML = `${CURRENCY_INFO[c].short} (max ${this.engine.currency[c]})`;
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0'; inp.max = String(this.engine.currency[c]); inp.value = String(tr.myOffer.currency[c] || 0);
      inp.addEventListener('change', () => this.engine.tradeSetCurrency(c, Number(inp.value)));
      lab.appendChild(inp); myCurr.appendChild(lab);
    });

    const bag = document.getElementById('trade-my-bag')!;
    bag.innerHTML = '';
    this.engine.inventory.slice(0, 20).forEach((it) => {
      const chip = document.createElement('span');
      chip.className = `trade-chip rarity-${it.rarity}`;
      chip.textContent = it.name;
      chip.addEventListener('click', () => this.engine.tradeAddItem(it.id));
      bag.appendChild(chip);
    });

    const theirItems = document.getElementById('trade-their-items')!;
    theirItems.innerHTML = tr.theirOffer.items.length
      ? tr.theirOffer.items.map((it) => `<span class="trade-chip rarity-${it.rarity}">${it.name}</span>`).join('')
      : '<span style="font-size:11px;color:#94a3b8">Nothing offered yet</span>';

    document.getElementById('trade-their-curr')!.innerHTML =
      `<div style="font-size:11px;color:#e8c780">Transmute: ${tr.theirOffer.currency.transmutation} • Alchemy: ${tr.theirOffer.currency.alchemy} • Chaos: ${tr.theirOffer.currency.chaos}</div>`;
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
    SKILL_ORDER.forEach((sid) => {
      const def = SKILLS[sid];
      const el = document.createElement('div');
      el.className = 'skill-slot'; el.id = `skill-slot-${sid}`;
      el.setAttribute('data-tip-title', `${def.name} (${def.keyLabel})`);
      el.setAttribute('data-tip-body', def.description);
      el.innerHTML = `<span class="slot-key">${def.keyLabel}</span><div class="slot-icon"></div><div class="slot-cd hidden" id="skill-cd-${sid}"></div><div class="slot-sockets" id="skill-sock-${sid}"></div>`;
      el.querySelector('.slot-icon')!.appendChild(this.iconEl(`skill_${sid}`));
      el.addEventListener('click', () => this.engine.castSkill(sid));
      sg.appendChild(el);
    });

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
    const joy = document.getElementById('touch-joystick')!;
    const knob = document.getElementById('touch-stick-knob')!;
    let joyActive = false, jcx = 0, jcy = 0;
    joy.addEventListener('touchstart', (e) => {
      e.preventDefault(); joyActive = true;
      const r = joy.getBoundingClientRect(); jcx = r.left + r.width / 2; jcy = r.top + r.height / 2;
    });
    joy.addEventListener('touchmove', (e) => {
      if (!joyActive) return; e.preventDefault();
      const t = e.touches[0];
      const dx = Math.max(-32, Math.min(32, t.clientX - jcx));
      const dy = Math.max(-32, Math.min(32, t.clientY - jcy));
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.engine.setTouchMove(dx / 32, dy / 32);
    });
    const endJoy = () => { joyActive = false; knob.style.transform = ''; this.engine.setTouchMove(0, 0); };
    joy.addEventListener('touchend', endJoy); joy.addEventListener('touchcancel', endJoy);

    document.getElementById('tb-fire')!.addEventListener('touchstart', (e) => { e.preventDefault(); this.engine.castSkill('split_arrow'); });
    document.getElementById('tb-arc')!.addEventListener('touchstart', (e) => { e.preventDefault(); this.engine.castSkill('arc_shot'); });
    document.getElementById('tb-dash')!.addEventListener('touchstart', (e) => { e.preventDefault(); this.engine.castSkill('whirling_dash'); });
    document.getElementById('tb-rain')!.addEventListener('touchstart', (e) => { e.preventDefault(); this.engine.castSkill('rain_of_arrows'); });
    document.getElementById('tb-interact')!.addEventListener('touchstart', (e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' })); });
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
    document.getElementById('btn-audio')!.addEventListener('click', () => this.showToast(this.engine.audio.toggleMute() ? 'Audio muted' : 'Audio enabled'));
    document.getElementById('btn-guide')!.addEventListener('click', () => this.toggleGuideOverlay());
    document.getElementById('btn-close-guide')!.addEventListener('click', () => this.toggleGuideOverlay(false));
    document.getElementById('btn-logout')!.addEventListener('click', async () => {
      this.engine.saveGame();
      this.engine.net.broadcastLeave();
      await supabase.auth.signOut();
      window.location.reload();
    });

    document.getElementById('trade-agree-btn')!.addEventListener('click', () => this.engine.tradeToggleAgree());
    document.getElementById('trade-cancel-btn')!.addEventListener('click', () => this.engine.tradeCancel());
    document.getElementById('trade-close-btn')!.addEventListener('click', () => this.engine.tradeCancel());
    document.getElementById('modal-close')!.addEventListener('click', () => this.closeModal());
    this.modalBackdrop.addEventListener('click', (e) => { if (e.target === this.modalBackdrop) this.closeModal(); });

    window.addEventListener('keydown', (e) => {
      if (!this.engine.started || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { this.closeModal(); this.toggleGuideOverlay(false); this.ctxMenu.classList.add('hidden'); }
      else if (k === 'b' || k === 'i') this.toggleModal('bag');
      else if (k === 't') this.toggleModal('tree');
      else if (k === 'g') this.toggleModal('gems');
      else if (k === 'u') this.toggleModal('summons');
      else if (k === 'j') this.toggleModal('quests');
      else if (k === 'm') this.toggleModal('map');
      else if (k === 'n') this.showToast(this.engine.audio.toggleMute() ? 'Audio muted' : 'Audio enabled');
    });
  }

  private toggleGuideOverlay(force?: boolean) {
    const el = document.getElementById('ui-guide-overlay')!;
    const show = force !== undefined ? force : el.classList.contains('hidden');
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
    if (id === 'map') this.atlasSagaFilter = 'all';
    this.modalBackdrop.classList.remove('hidden'); this.renderModal();
  }

  closeModal() {
    this.activeModal = null; this.selectedCurrency = null; this.engine.paused = false;
    this.engine.keys.clear(); this.engine.mouse.downL = false; this.engine.mouse.downR = false;
    this.tooltip.classList.add('hidden'); this.modalBackdrop.classList.add('hidden');
  }

  private updateHud(snap: HudSnapshot) {
    document.getElementById('hp-fill')!.style.width = `${(snap.hp / Math.max(1, snap.maxHp)) * 100}%`;
    document.getElementById('hp-text')!.textContent = `${snap.hp} / ${snap.maxHp}`;
    document.getElementById('mana-fill')!.style.width = `${(snap.mana / Math.max(1, snap.maxMana)) * 100}%`;
    document.getElementById('mana-text')!.textContent = `${snap.mana} / ${snap.maxMana}`;
    document.getElementById('level-badge')!.textContent = `LV ${snap.level}`;
    document.getElementById('tp-dot')!.style.background = snap.territoryColor;
    document.getElementById('tp-name')!.textContent = snap.territoryName;
    document.getElementById('tp-lv')!.textContent = snap.territoryLv;
    document.getElementById('tp-online')!.textContent = snap.online ? `● ${snap.remoteCount + 1} Online` : '● Solo';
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
      document.getElementById('void-banner-text')!.textContent = `CO-OP VOID SANCTUM — Defeat Azathul to return!`;
    } else vb.classList.add('hidden');

    // Right-side live status icons with live-refreshing tooltips!
    this.lastStatusIcons = snap.statusIcons;
    const sbBar = document.getElementById('status-icons-bar')!;
    sbBar.innerHTML = snap.statusIcons
      .map((s) => `<div class="status-chip" data-status-id="${s.id}" style="border-color:${s.color};color:${s.color}"><span>${s.icon}</span><span>${s.label}</span></div>`)
      .join('');
    if (this.hoveredStatusId) this.refreshStatusTooltip();

    document.getElementById('tree-badge')!.classList.toggle('hidden', snap.unspentPassives <= 0);
    document.getElementById('tree-badge')!.textContent = String(snap.unspentPassives);
    document.getElementById('quest-badge')!.classList.toggle('hidden', snap.claimableQuests <= 0);
    document.getElementById('quest-badge')!.textContent = String(snap.claimableQuests);
    document.getElementById('summon-badge')!.classList.toggle('hidden', snap.ownedSummonCount <= 0);
    document.getElementById('summon-badge')!.textContent = String(snap.ownedSummonCount);

    document.getElementById('qt-list')!.innerHTML = snap.activeQuests.length === 0
      ? '<div class="qt-row">All quests completed!</div>'
      : snap.activeQuests.map((q) => `<div class="qt-row ${q.complete ? 'done' : ''}"><span>${q.title}</span><span>${q.complete ? 'CLAIM' : `${q.progress}/${q.target}`}</span></div>`).join('');

    document.getElementById('xp-bar-fill')!.style.width = `${(snap.xp / Math.max(1, snap.xpNeeded)) * 100}%`;
    document.getElementById('xp-text')!.textContent = `${snap.xp} / ${snap.xpNeeded} XP • Vaal ${snap.vaalSouls}/100`;

    snap.flasks.forEach((f, i) => { const el = document.getElementById(`flask-fill-${i}`); if (el) el.style.height = `${(f.charges / Math.max(1, f.max)) * 100}%`; });
    snap.skills.forEach((s) => {
      const se = document.getElementById(`skill-slot-${s.id}`), ce = document.getElementById(`skill-cd-${s.id}`), sk = document.getElementById(`skill-sock-${s.id}`);
      if (!se || !ce || !sk) return;
      if (s.id === 'vaal_tempest') { se.classList.toggle('vaal-ready', s.vaalReady); ce.classList.toggle('hidden', s.vaalReady); if (!s.vaalReady) ce.textContent = `${snap.vaalSouls}%`; }
      else if (s.cd > 0.12) { ce.classList.remove('hidden'); ce.textContent = s.cd.toFixed(1); } else ce.classList.add('hidden');
      sk.innerHTML = Array.from({ length: SKILLS[s.id].maxSockets }).map((_, idx) => `<span class="socket-pip ${idx < s.gems.length ? 'filled' : ''}"></span>`).join('');
    });

    snap.summonSlots.forEach((s, i) => {
      const el = document.getElementById(`summon-slot-${i}`), ico = document.getElementById(`summon-ico-${i}`), cd = document.getElementById(`summon-cd-${i}`), cnt = document.getElementById(`summon-cnt-${i}`);
      if (!el || !ico || !cd || !cnt) return;
      if (!s.id) { el.classList.add('empty'); ico.innerHTML = ''; cd.classList.add('hidden'); cnt.classList.add('hidden'); }
      else {
        const def = SUMMON_SKILLS[s.id]; el.classList.remove('empty'); el.style.borderColor = def.color;
        if (ico.getAttribute('data-sid') !== s.id) { ico.innerHTML = ''; ico.appendChild(this.iconEl(`summon_${s.id}`)); ico.setAttribute('data-sid', s.id); }
        cd.classList.toggle('hidden', s.cd <= 0.1); if (s.cd > 0.1) cd.textContent = s.cd.toFixed(0);
        cnt.classList.toggle('hidden', s.activeCount <= 0); cnt.textContent = `×${s.activeCount}`;
      }
    });

    const bh = document.getElementById('boss-hud')!;
    if (snap.boss) {
      bh.classList.remove('hidden');
      const tag = document.getElementById('boss-tag')!;
      tag.textContent = snap.boss.isElite ? 'ELITE BOSS' : 'BOSS'; tag.classList.toggle('mini', !snap.boss.isElite);
      document.getElementById('boss-title')!.textContent = snap.boss.name;
      document.getElementById('boss-level')!.textContent = `Lv. ${snap.boss.level}`;
      document.getElementById('boss-bar-fill')!.style.width = `${(snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100}%`;
      document.getElementById('boss-hp-text')!.textContent = `${snap.boss.hp} / ${snap.boss.maxHp}`;
    } else bh.classList.add('hidden');

    const ip = document.getElementById('interact-prompt')!;
    ip.classList.toggle('hidden', !snap.interactPrompt || !!this.activeModal);
    if (snap.interactPrompt) ip.textContent = snap.interactPrompt;
    document.getElementById('btn-audio')!.classList.toggle('active', snap.muted);
  }

  private showTerritoryBanner(name: string, sub: string) {
    const el = document.getElementById('territory-banner')!;
    document.getElementById('tb-name')!.textContent = name; document.getElementById('tb-sub')!.textContent = sub;
    el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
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
    tt.innerHTML = `<div class="tt-header"><div class="tt-name rarity-${item.rarity}">${item.name}</div><div class="tt-base">${item.baseName} • ${item.slot.toUpperCase()} • iLvl ${item.level}</div></div><div class="tt-stat">${item.implicit.label}</div>${item.affixes.map((a) => `<div class="tt-affix">${a.label}</div>`).join('')}${item.flavor ? `<div class="tt-flavor">"${item.flavor}"</div>` : ''}<div class="tt-hint">${hint}</div>`;
    tt.style.left = `${Math.min(window.innerWidth - 285, ev.clientX + 14)}px`;
    tt.style.top = `${Math.min(window.innerHeight - 200, ev.clientY + 14)}px`;
  }

  private hideTooltip() { this.tooltip.classList.add('hidden'); }

  private renderModal() {
    this.hideTooltip(); this.modalBody.innerHTML = ''; this.modalBody.scrollTop = 0;
    if (this.activeModal === 'bag') this.renderBagModal();
    else if (this.activeModal === 'tree') this.renderTreeModal();
    else if (this.activeModal === 'gems') this.renderGemsModal();
    else if (this.activeModal === 'summons') this.renderSummonsModal();
    else if (this.activeModal === 'quests') this.renderQuestsModal();
    else if (this.activeModal === 'map') this.renderMapModal();
    this.modalSubtitle.textContent = `PAUSED • ${this.modalSubtitle.textContent}`;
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
    stats.innerHTML = `<span>Life: <b>${Math.round(st.maxHp)}</b></span><span>Mana: <b>${Math.round(st.maxMana)}</b></span><span>Phys: <b>${Math.round(st.physDmg)}</b></span><span>Ele: <b>${Math.round(st.fireDmg + st.coldDmg + st.lightDmg)}</b></span><span>Crit: <b>${st.critChance}%</b></span><span>Armour: <b>${Math.round(st.armor)}</b></span>`;
    left.append(eqGrid, stats);

    const right = document.createElement('div'); right.className = 'panel-box';
    right.innerHTML = `<div class="panel-title">Currency Orbs & Unlimited Backpack</div>`;
    const cBar = document.createElement('div'); cBar.className = 'currency-bar';
    (['transmutation', 'alchemy', 'chaos'] as CurrencyType[]).forEach((c) => {
      const btn = document.createElement('button'); btn.className = `curr-btn ${this.selectedCurrency === c ? 'selected' : ''}`;
      const ic = document.createElement('span'); ic.className = 'item-icon'; ic.appendChild(this.iconEl(CURRENCY_INFO[c].iconKey));
      btn.append(ic, document.createTextNode(`${CURRENCY_INFO[c].short} (${this.engine.currency[c]})`));
      btn.addEventListener('click', () => { this.selectedCurrency = this.selectedCurrency === c ? null : c; this.renderModal(); });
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
    this.modalTitle.textContent = 'Summons & Legions';
    this.modalSubtitle.textContent = '10% drop on Mini-Bosses • 20% on Elite Bosses • Duplicates level up & add +1 unit at Lv.5+';
    const grid = document.createElement('div'); grid.className = 'summons-grid';
    SUMMON_ORDER.forEach((sid) => {
      const def = SUMMON_SKILLS[sid], lv = this.engine.summonLevels[sid] ?? 0, owned = lv > 0, st = getSummonStats(sid, Math.max(1, lv));
      const card = document.createElement('div'); card.className = `summon-card ${owned ? 'owned' : 'locked'}`;
      card.innerHTML = `<div class="sc-head"><div class="item-icon"></div><div><div class="sc-name" style="color:${def.color}">${def.name} ${owned ? `• Lv.${lv}` : '• Locked'}</div><div class="sc-race">${def.race} • ${def.traitLabel}</div></div></div><div style="font-size:11px;color:#cbd5e1">${def.description}</div><div class="sc-stats"><span>Units: <b>${st.count}</b></span><span>HP: <b>${st.maxHp}</b></span><span>Atk: <b>${st.damage}</b></span></div><div class="sc-slots"></div>`;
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
    this.modalTitle.textContent = 'Quest Log';
    this.modalSubtitle.textContent = 'Complete objectives across Exile, Torchlight, Minecraft & Void Breaches';
    const list = document.createElement('div'); list.className = 'quest-list';
    QUESTS.forEach((q) => {
      const st = this.engine.quests[q.id] ?? { progress: 0, claimed: false }, done = st.progress >= q.target;
      const card = document.createElement('div'); card.className = `quest-card ${st.claimed ? 'claimed' : done ? 'complete' : ''}`;
      card.innerHTML = `<div><div class="qc-title">${q.title}</div><div class="qc-desc">${q.description}</div><div class="qc-reward">Reward: ${q.rewardText}</div></div><div></div>`;
      const right = card.lastElementChild!;
      if (st.claimed) right.innerHTML = '<span style="color:#6ee7b7;font-weight:700">✓ Claimed</span>';
      else if (done) { const btn = document.createElement('button'); btn.className = 'btn-primary'; btn.textContent = 'Claim'; btn.addEventListener('click', () => this.engine.claimQuest(q.id)); right.appendChild(btn); }
      else right.innerHTML = `<b>${st.progress}/${q.target}</b>`;
      list.appendChild(card);
    });
    this.modalBody.appendChild(list);
  }

  private renderTreeModal() {
    this.modalTitle.textContent = 'Passive Skill Tree';
    this.modalSubtitle.textContent = `${this.engine.unspentPassives} unspent points • Drag to pan, click glowing nodes`;
    const toolbar = document.createElement('div'); toolbar.className = 'tree-toolbar';
    toolbar.innerHTML = `<div class="tree-legend"><span style="color:#63e689">● Deadeye</span><span style="color:#ff7066">● Juggernaut</span><span style="color:#6eb8ff">● Elementalist</span></div>`;
    const rs = document.createElement('button'); rs.className = 'btn-secondary'; rs.style.padding = '4px 10px'; rs.textContent = 'Respec';
    rs.addEventListener('click', () => this.engine.respecPassives()); toolbar.appendChild(rs);
    const canvas = document.createElement('canvas'); canvas.id = 'tree-canvas'; canvas.width = 840; canvas.height = 410;
    this.modalBody.append(toolbar, canvas);
    const ctx = canvas.getContext('2d')!;
    const wingCol = (w: string) => w === 'deadeye' ? '#5fe083' : w === 'juggernaut' ? '#f0665e' : w === 'elementalist' ? '#63aeff' : '#f5d76e';
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const ox = canvas.width / 2 + this.treeOffset.x, oy = canvas.height / 2 + this.treeOffset.y;
      const drawn = new Set<string>();
      for (const n of PASSIVE_NODES) {
        for (const cid of n.connections) {
          const key = n.id < cid ? `${n.id}-${cid}` : `${cid}-${n.id}`;
          if (drawn.has(key)) continue; drawn.add(key);
          const o = PASSIVE_NODES.find((x) => x.id === cid); if (!o) continue;
          const both = this.engine.allocatedPassives.has(n.id) && this.engine.allocatedPassives.has(cid);
          ctx.strokeStyle = both ? '#f5d26a' : 'rgba(130,145,170,0.4)'; ctx.lineWidth = both ? 3 : 1.5;
          ctx.beginPath(); ctx.moveTo(ox + n.x, oy + n.y); ctx.lineTo(ox + o.x, oy + o.y); ctx.stroke();
        }
      }
      for (const n of PASSIVE_NODES) {
        const x = ox + n.x, y = oy + n.y;
        const alloc = this.engine.allocatedPassives.has(n.id);
        const avail = canAllocateNode(n.id, this.engine.allocatedPassives) && this.engine.unspentPassives > 0;
        ctx.fillStyle = alloc ? wingCol(n.wing) : '#181e2c';
        ctx.strokeStyle = avail ? '#f5d76e' : '#525b70'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, n.isKeystone ? 14 : 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '600 10px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f8ecc2';
        ctx.fillText(n.name, x, y + 22);
      }
    };
    canvas.addEventListener('mousedown', (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = ((ev.clientX - r.left) / r.width) * canvas.width, my = ((ev.clientY - r.top) / r.height) * canvas.height;
      const ox = canvas.width / 2 + this.treeOffset.x, oy = canvas.height / 2 + this.treeOffset.y;
      const n = PASSIVE_NODES.find((x) => Math.hypot(mx - (ox + x.x), my - (oy + x.y)) <= 16);
      if (n) { this.engine.allocatePassive(n.id); draw(); return; }
      this.treeDragging = true; this.treeDragStart = { x: ev.clientX - this.treeOffset.x, y: ev.clientY - this.treeOffset.y };
    });
    canvas.addEventListener('mousemove', (ev) => {
      if (this.treeDragging) { this.treeOffset.x = ev.clientX - this.treeDragStart.x; this.treeOffset.y = ev.clientY - this.treeDragStart.y; draw(); }
    });
    window.addEventListener('mouseup', () => { this.treeDragging = false; });
    draw();
  }

  private renderGemsModal() {
    this.modalTitle.textContent = 'Skills & Support Gems';
    this.modalSubtitle.textContent = 'Click an active skill, then click a Support Gem to link it';
    const layout = document.createElement('div'); layout.className = 'gems-layout';
    const left = document.createElement('div'); left.className = 'panel-box'; left.innerHTML = `<div class="panel-title">Active Skills</div>`;
    for (const sid of SKILL_ORDER) {
      const def = SKILLS[sid], slot = this.engine.skillSlots[sid];
      const card = document.createElement('div'); card.className = `skill-card ${this.selectedSkill === sid ? 'selected' : ''}`;
      card.innerHTML = `<div class="skill-card-head"><div class="item-icon"></div><div><div class="skill-card-name">${def.name} (${def.keyLabel})</div><div class="skill-card-meta">${slot.gems.length}/${def.maxSockets} linked</div></div></div><div class="socket-row"></div>`;
      card.querySelector('.item-icon')!.appendChild(this.iconEl(`skill_${sid}`));
      const sr = card.querySelector('.socket-row')!;
      for (let i = 0; i < def.maxSockets; i++) {
        const g = slot.gems[i], pip = document.createElement('span');
        if (g) { pip.className = 'gem-socket'; pip.textContent = `${SUPPORT_GEMS[g].shortTag} ✕`; pip.addEventListener('click', (ev) => { ev.stopPropagation(); this.engine.unsocketGem(sid, g); }); }
        else { pip.className = 'gem-socket empty'; pip.textContent = '+ Socket'; }
        sr.appendChild(pip);
      }
      card.addEventListener('click', () => { this.selectedSkill = sid; this.renderModal(); }); left.appendChild(card);
    }
    const right = document.createElement('div'); right.className = 'panel-box'; right.innerHTML = `<div class="panel-title">Gem Stash → ${SKILLS[this.selectedSkill].name}</div>`;
    this.engine.gemStash.forEach((gid) => {
      const g = SUPPORT_GEMS[gid], row = document.createElement('div'); row.className = 'gem-stash-item';
      row.innerHTML = `<div><div style="color:${g.color};font-weight:700">${g.name} [${g.shortTag}]</div><div style="font-size:10.5px;color:#a6b0c4">${g.description}</div></div><span>LINK →</span>`;
      row.addEventListener('click', () => this.engine.socketGem(this.selectedSkill, gid)); right.appendChild(row);
    });
    layout.append(left, right); this.modalBody.appendChild(layout);
  }

  private renderMapModal() {
    this.modalTitle.textContent = `Atlas Map Device — ${MAP_ORDER.length} Maps + Void Sanctum (${MAP_ORDER.length + 1}/30)`;
    this.modalSubtitle.textContent = 'Exile Realms • Torchlight I / II / III • Minecraft Dimensions • Co-op Void Breach';

    const fBar = document.createElement('div'); fBar.className = 'filter-tabs';
    (['all', 'exile', 'tl1', 'tl2', 'tl3', 'minecraft'] as const).forEach((s) => {
      const b = document.createElement('button');
      b.className = `filter-tab ${this.atlasSagaFilter === s ? 'active' : ''}`;
      b.textContent = s === 'all' ? `All (${MAP_ORDER.length})` : SAGA_INFO[s].label;
      b.addEventListener('click', () => { this.atlasSagaFilter = s; this.renderModal(); });
      fBar.appendChild(b);
    });
    this.modalBody.appendChild(fBar);

    const grid = document.createElement('div'); grid.className = 'atlas-grid';
    MAP_ORDER.filter((mid) => this.atlasSagaFilter === 'all' || MAPS[mid].saga === this.atlasSagaFilter).forEach((mid) => {
      const m = MAPS[mid], unlocked = this.engine.unlockedMaps.has(mid), current = this.engine.world.id === mid, defeated = this.engine.defeatedBosses.has(mid);
      const card = document.createElement('div'); card.className = `atlas-card ${current ? 'current' : unlocked ? 'unlocked' : 'locked'}`;
      card.innerHTML = `<div style="font-size:9.5px;font-weight:700;color:${SAGA_INFO[m.saga].color}">${SAGA_INFO[m.saga].label.toUpperCase()}</div><div class="atlas-title">${m.name}</div><div class="atlas-lv">Lv. ${m.levelRange[0]}–${m.levelRange[1]} ${defeated ? '• ★ Slain' : ''}</div><div style="font-size:10.5px;color:#cbd5e1">${m.subtitle}</div><div>${m.territories.map((tid) => `<div class="terr-row"><span><span class="terr-swatch" style="background:${TERRITORIES[tid].minimapColor}"></span>${TERRITORIES[tid].name}</span><span>${TERRITORIES[tid].isBossArea ? 'BOSS' : `Lv.${TERRITORIES[tid].levelRange[0]}`}</span></div>`).join('')}</div>`;
      const btn = document.createElement('button'); btn.className = unlocked && !this.engine.voidState.inVoidRealm ? 'btn-primary' : 'btn-secondary';
      btn.style.marginTop = 'auto'; btn.style.padding = '6px'; btn.style.fontSize = '11px';
      btn.textContent = this.engine.voidState.inVoidRealm ? 'Locked (Void)' : !unlocked ? 'Slay Prev Boss' : current ? 'Regenerate' : 'Travel';
      btn.disabled = !unlocked || this.engine.voidState.inVoidRealm;
      btn.addEventListener('click', () => { this.engine.travelToMap(mid, { ...this.pendingMapMod }, true); this.closeModal(); });
      card.appendChild(btn); grid.appendChild(card);
    });

    const nm = Math.floor(this.engine.voidState.nextSpawnTimer / 60), ns = Math.floor(this.engine.voidState.nextSpawnTimer % 60);
    const mb = document.createElement('div'); mb.className = 'map-mod-bar';
    mb.innerHTML = `<div><div class="rarity-${this.pendingMapMod.rarity}" style="font-weight:700">${this.pendingMapMod.name}</div><div style="font-size:10.5px;color:#d97aff">Random Void Breach in ${nm}m ${String(ns).padStart(2, '0')}s (Co-op!)</div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn-secondary" id="mod-norm">Normal</button><button class="btn-secondary" id="mod-magic">Magic</button><button class="btn-primary" id="btn-force-void" style="background:linear-gradient(180deg,#8b34cc,#521882);border-color:#e06bff">Tear Void Breach (1 Chaos)</button></div>`;
    this.modalBody.append(grid, mb);
    mb.querySelector('#mod-norm')!.addEventListener('click', () => { this.pendingMapMod = this.engine.rollNextModifier('normal'); this.renderModal(); });
    mb.querySelector('#mod-magic')!.addEventListener('click', () => { this.pendingMapMod = this.engine.rollNextModifier('magic'); this.renderModal(); });
    mb.querySelector('#btn-force-void')!.addEventListener('click', () => { if (this.engine.triggerVoidBreach(true)) this.closeModal(); });
  }
}
