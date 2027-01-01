import { PropGrid, ResolutionControl } from './performance';
import { SoundEngine, resolveMapAmbience } from './audio';
import {
  DynamicLightSource,
  GraphicsSettings,
  QualityBudget,
  SolarLunarState,
  computeSolarLunarState,
  getQualityBudget,
  loadGraphicsSettings,
  saveGraphicsSettings,
  smoothstep
} from './lighting';
import { DEFAULT_UNLOCKED_MAPS, MAPS, MAP_ORDER, NORMAL_MAP_MOD, TERRITORIES, rollMapModifier } from './biomes';
import {
  DRAGONS,
  DRAGON_ORDER,
  MYTHICAL_GEAR_CATALOG,
  drawDragonBreathStream,
  drawDragonSkillStrike,
  drawMountedDragon,
  getDragonStats,
  makeMountItem
} from './dragons';
import {
  CURRENCY_INFO,
  SUPPORT_GEMS,
  applyCurrencyToItem,
  createMythicShopItem,
  createStarterGear,
  gemAppliesToSkill,
  generateItem,
  isPerfectGemForSkill,
  resolveGemProjectileVisual,
  rollChestBossUltraRare,
  rollDropGemId,
  rollUltraMythicalGear
} from './items';
import {
  ULTRA_ACTIVES,
  ULTRA_BOSS_CATALOG,
  ULTRA_BOSS_INTERVAL_MS,
  ULTRA_PASSIVES,
  createUltraMythicalBoss,
  getMapUltraBossProfile,
  renderUltraMythicalBoss
} from './ultraBosses';
import {
  getBiomeHazardEpochPhase,
  getMapBiomeHazards,
  getMapThreatScale,
  isGroundLayerHazard,
  makeOpThreatEntity,
  renderExtraWorldHazard,
  renderGroundBiomeHazard,
  renderOpThreatEntity
} from './worldThreats';
import { NetManager } from './net';
import { VoiceChatManager } from './voice';
import { PASSIVE_MAP, canAllocateNode } from './passives';
import { QUESTS, getQuestTierInfo, getScaledQuest } from './quests';
import { DEFAULT_EQUIPPED_SKILLS, SKILLS, SKILL_ORDER, SKILL_SLOT_KEYS, getDefaultSkillsForClass, isUsageLeveledSkill } from './skills';
import { SkillVfxManager, THEME_PALETTES, getSkillVfxProfile, resolveSkillTheme } from './skillVfx';
import { SpriteBank } from './sprites';
import { SUMMON_DECAY_SEC, SUMMON_ORDER, SUMMON_POST_CD_SEC, SUMMON_SKILLS, getSummonStats } from './summons';
import { DragonRenderEntry, DragonStrikeEntry } from './threeDragons';
import { ThreeEnemyRenderer } from './threeEnemies';
import { HeroRenderEntry, SummonRenderEntry } from './threeWorld';
import {
  claimNextGuestId,
  claimPublicServer,
  claimWorldDrop,
  fetchFriendIds,
  fetchMapServerState,
  fetchOrCreateProfile,
  fetchServerPlayers,
  fetchWorldDrops,
  getCachedGuestId,
  getLockedGuestClass,
  heartbeatPublicServer,
  leavePublicServer,
  lockAccountCharacterClass,
  lockGuestClass,
  pushCloudSave,
  resetMapServerState,
  saveFriendship,
  saveMapServerState,
  sendCombatLogDrop,
  sendLeavePublicServerBeacon,
  supabase
} from './supabase';
import {
  ActiveBuff,
  Afterimage,
  BossAttackFxPayload,
  CharacterClass,
  ChatMessagePayload,
  ComputedStats,
  Critter,
  CurrencyType,
  DragonId,
  DreadZone,
  DynamicEnemySnapshot,
  Enemy,
  EnemyArchetype,
  EnemyBatchSyncTuple,
  EnemyRarity,
  EquipPreference,
  EquipSlot,
  EquipmentItem,
  FloatingText,
  GroundLoot,
  GroundZone,
  JumpscareKind,
  LightningArc,
  MapId,
  MapModifier,
  MountItem,
  Particle,
  PlayerAfflictionPayload,
  PlayerDebuffKind,
  Projectile,
  QuestDef,
  QuestProgressState,
  RemotePlayer,
  RemoteSkillFxPayload,
  VoiceHudSnapshot,
  RemoteSummonSnapshot,
  SaveData,
  ServerPlayerInfo,
  ServerWorldState,
  SharedLootPayload,
  SkillDef,
  SkillId,
  SkillProgress,
  SkillSlotState,
  SocialRequest,
  StatusIconInfo,
  StatKey,
  SummonSkillId,
  SummonUnit,
  SupportGemId,
  TeamMemberVitals,
  TeamSupportPayload,
  Telegraph,
  TerritoryId,
  TradeOffer,
  TradeSession,
  UltraBossActiveId,
  UltraBossId,
  VoidPortalState,
  WorldDropPayloadItem,
  WorldEventSyncPayload,
  WorldHazard,
  WorldMap
} from './types';
import { MAX_PLAYERS_PER_SERVER, SERVER_SHARD_COUNT, drawWorldTerrain, findRandomWalkablePoint, generateVoidSanctum, generateWorld, getFixedMapSeed, getTerritoryAt, isTileWalkable } from './worldGen';

const SAVE_KEY = 'exile_realms_save_v2';
const SHARD_KEY = 'exile_last_shards_v1';
export const WORLD_LOOT_LIFETIME_SEC = 60;
export const SKILL_MAX_LEVEL = 100;
export const PLAYER_MAX_LEVEL = 1000;
export const DAY_NIGHT_CYCLE_SEC = 360;

export type DayNightPhase = 'morning' | 'day' | 'dusk' | 'night' | 'dawn';

export interface DayNightState {
  phase: DayNightPhase;
  isNight: boolean;
  nightIntensity: number; // 0 = bright sunny, 1 = deep night
  label: string;
  luckBonusPct: number;
  progressPct: number;
  redMoonActive?: boolean;
}

interface AfkAmbushEvent {
  kind: 'tree' | 'rock' | 'roots';
  propId: number | null;
  x: number;
  y: number;
  lethal: boolean;
  phase: 'awaken' | 'attack' | 'revert' | 'retract';
  timer: number;
  progress: number;
  strikesDone: number;
  maxStrikes: number;
  strikeCooldown: number;
  lungeAnim: number;
  elapsedTotal: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  characterClass: CharacterClass;
  mana: number;
  maxMana: number;
  level: number;
  xp: number;
  xpNeeded: number;
  unspentPassives: number;
  vaalSouls: number;
  territoryName: string;
  territoryColor: string;
  territoryLv: string;
  mapName: string;
  buffs: ActiveBuff[];
  flasks: { charges: number; max: number }[];
  skills: { slotIndex: number; keyLabel: string; id: SkillId; cd: number; maxCd: number; gems: SupportGemId[]; vaalReady: boolean; isVaal: boolean; level: number }[];
  summonSlots: { id: SummonSkillId | null; level: number; cd: number; activeCount: number; activeLifeSec: number; maxLifeSec: number }[];
  dayNight: DayNightState;
  boss: { name: string; level: number; hp: number; maxHp: number; isElite: boolean; isUltra?: boolean; title?: string; passives?: string[]; actives?: string[] } | null;
  interactPrompt: string | null;
  muted: boolean;
  zoomPct: number;
  voidAlert: { active: boolean; remaining: number; inVoid: boolean; returnTimer: number; nextSpawnSec: number };
  claimableQuests: number;
  questTier: number;
  questTierName: string;
  totalQuestsCompleted: number;
  ownedSummonCount: number;
  activeQuests: { id: string; title: string; progress: number; target: number; complete: boolean }[];
  statusIcons: StatusIconInfo[];
  username: string;
  online: boolean;
  soloServerMode: boolean;
  serverShard: number;
  serverPlayerCount: number;
  serverMaxPlayers: number;
  serverRoster: ServerPlayerInfo[];
  remoteCount: number;
  teamColor: string | null;
  teamSize: number;
  teamRoster: TeamMemberVitals[];
  inTeam: boolean;
  isTeamLeader: boolean;
  teamLeaderName: string;
  silenced: boolean;
  crypton: number;
  isMounted: boolean;
  equippedMount: MountItem | null;
  ownedMounts: MountItem[];
  dragonSkillCds: [number, number];
  dragonBreathing: boolean;
  ultraBossAlert: { name: string; title: string; active: boolean; nextSpawnSec: number; hpPct: number } | null;
}

export class GameEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  overlayCanvas: HTMLCanvasElement;
  octx: CanvasRenderingContext2D;
  minimapCanvas: HTMLCanvasElement;
  mctx: CanvasRenderingContext2D;
  threeEnemies: ThreeEnemyRenderer;
  sprites: SpriteBank;
  audio: SoundEngine;
  private lastFrameDt = 0.016;
  private minimapTimer = 0;
  private enemyBatchTimer = 0;
  private dynamicResyncTimer = 0;
  private lastMissingSyncReqAt = 0;
  private pendingResumePos: { mapId: MapId; x: number; y: number; fromVoid: boolean } | null = null;
  private lastAutoSavePosAt = 0;
  private fireGrassBurnTimer = 0;
  private lastActiveBossId: number | null = null;
  private summonsSyncTimer = 0;
  private hazardSyncTimer = 0;
  private biomeSlowMult = 1;
  private quicksandSinkTimer = 0;
  private quicksandLastWarnSec = 0;
  private lavaBurnTickTimer = 0;
  private bogTickTimer = 0;
  private lastHazardEpochCycle = new Map<number, number>();
  teammateMapPings = new Map<string, { expiresAt: number; username: string }>();
  hoveredTeammateId: string | null = null;
  private lastDayNightPhase: DayNightPhase = 'morning';
  private nightThreatSpawnTimer = 8;
  private recentSupportSkillId: SkillId | null = null;
  private recentSupportSkillTimer = 0;

  baseLogicalH = 270;
  logicalW = 480;
  logicalH = 270;
  currentZoom = 1.0;
  targetZoom = 1.0;
  zoomDisplayTimer = 0;

  world: WorldMap;
  started = false;
  paused = false;
  get isGuiUntargetable(): boolean {
    return this.paused || !!this.activeTrade;
  }
  dead = false;

  // Player state
  player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 0,
    anim: 0,
    hp: 100,
    maxHp: 100,
    shield: 0,
    maxShield: 0,
    shieldTimer: 0,
    mana: 60,
    maxMana: 60,
    iFrames: 0,
    hitFlash: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    attackRecoil: 0,
    stepDustTimer: 0
  };

  characterClass: CharacterClass = 'damage_dealer';
  classLocked = false;
  level = 1;
  xp = 0;
  unspentPassives = 3;
  allocatedPassives = new Set<string>(['origin']);
  equipped: Partial<Record<EquipSlot, EquipmentItem>> = createStarterGear();
  inventory: EquipmentItem[] = [];
  currency: Record<CurrencyType, number> = { transmutation: 3, alchemy: 1, chaos: 2, void_shard: 0, crypton: 0 };
  gemStash: SupportGemId[] = ['gmp', 'added_fire', 'fork'];
  gemShards = 0;
  equippedSkills: SkillId[] = [...DEFAULT_EQUIPPED_SKILLS];
  equipPreference: EquipPreference = 'auto';
  ownedMounts: MountItem[] = [];
  equippedMountId: string | null = null;
  unlockedMythicSkills: Set<SkillId> = new Set();
  isMounted = false;
  playerMoveAngle = 0;
  playerAimAngle = 0;
  playerAimWorldX = 0;
  playerAimWorldY = 0;
  aimEngageTimer = 0;
  castAnimState: 'attack_1' | 'attack_2' | 'cast' | null = null;
  playerFaceLeft = false;
  playerGroundSpeed = 0;
  dragonSkillCooldowns: [number, number] = [0, 0];
  dragonBreathState: { active: boolean; remaining: number; maxDur: number; tickTimer: number; angle: number; dragonId: DragonId } | null = null;
  dragonTailWhipTimer = 0;
  dragonStrikes: { x: number; y: number; timer: number; duration: number; dragonId: DragonId; damage: number; hit: boolean; visualOnly?: boolean }[] = [];
  shrineCooldowns = new Map<number, number>();
  private shrineCheckTimer = 0;
  respawnQueue = new Map<number, { respawnAt: number; archetype: EnemyArchetype; name: string; level: number; rarity: EnemyRarity; territory: TerritoryId; homeX: number; homeY: number; mods: string[] }>();
  private respawnCheckTimer = 0;
  private bossesDormant = false;
  private miniBossWakeAt = 0;
  private eliteBossWakeAt = 0;
  private ultraBossSpawnAt = 0;
  private lastUltraBossAt = 0;
  private activeUltraBossId: number | null = null;
  skillSlots: Record<SkillId, SkillSlotState> = Object.fromEntries(
    SKILL_ORDER.map((id) => [
      id,
      {
        id,
        cooldown: 0,
        gems:
          id === 'split_arrow' ? ['gmp']
          : id === 'arc_shot' ? ['chain']
          : id === 'rain_of_arrows' ? ['added_fire']
          : []
      }
    ])
  );
  skillProgress: Record<SkillId, SkillProgress> = Object.fromEntries(
    SKILL_ORDER.map((id) => [id, { level: 1, kills: 0 }])
  ) as Record<SkillId, SkillProgress>;

  // Summoning skills & autonomous units
  summonLevels: Partial<Record<SummonSkillId, number>> = {};
  equippedSummons: (SummonSkillId | null)[] = [null, null, null, null];
  summonCooldowns: Record<SummonSkillId, number> = Object.fromEntries(
    SUMMON_ORDER.map((id) => [id, 0])
  ) as Record<SummonSkillId, number>;
  summonUnits: SummonUnit[] = [];

  // Quests & exploration (Infinite escalating quest tiers!)
  quests: Record<string, QuestProgressState> = {};
  questTier = 1;
  totalQuestsCompleted = 0;
  tierTerritories: Set<TerritoryId> = new Set();
  discoveredTerritories: Set<TerritoryId> = new Set();

  // Void Breach Portal (10/15/20m random spawn, 30s active flashing icon, locked sanctum, auto-return)
  voidState: VoidPortalState = {
    nextSpawnTimer: [600, 900, 1200][Math.floor(Math.random() * 3)],
    activePortal: null,
    inVoidRealm: false,
    voidReturnTimer: 0
  };
  returnSnapshot: { world: WorldMap; x: number; y: number } | null = null;

  unlockedMaps: Set<MapId> = new Set(DEFAULT_UNLOCKED_MAPS);
  defeatedBosses: Set<MapId> = new Set();
  kills = 0;
  vaalSouls = 40;
  tempestTimer = 0;
  tempestFireTimer = 0;

  // Multiplayer, PvP, Trading & Status state
  net: NetManager;
  accessToken = '';
  serverShard = 1;
  private enteredNewServerOnLogin = false;
  private sessionShardStates = new Map<string, ServerWorldState>();
  pvpProtectTimer = 5.0; // 5s PvPvE protection on map/portal entry!
  inPvpCombatTimer = 0; // Active mid-fight timer for 5% combat-log penalty
  tradeBanRemainingSec = 0; // Persisted in Supabase — only counts down while online playing!
  tradeCancelCount = 0; // 5 cancels in one session = 30m ban
  pendingRequests: SocialRequest[] = [];
  activeTrade: TradeSession | null = null;
  tradeSuccessTimer = 0;
  private cloudSaveTimer = 0;
  private serverHeartbeatTimer = 0;
  isAuthenticated = false;
  soloServerMode = false;
  private dreadPulseTimer = 0;
  private touchMoveVec = { x: 0, y: 0 };
  mobileMode = false;
  private lastMoveDir = { x: 1, y: 0 };
  private mobileAimAngle = 0;
  private mobileAimTarget: { x: number; y: number; dist: number; isThreat: boolean; enemyId?: number } | null = null;
  private mobileLockedEnemyId: number | null = null;
  private mobileTouchAimTimer = 0;
  private mobileTouchAimId: number | null = null;
  private mobileHoldFire = false;
  private pinchStartDist = 0;
  private pinchStartZoom = 1;

  playerDebuffs: Record<PlayerDebuffKind, number> = {
    blindness: 0, slowness: 0, nausea: 0, dizziness: 0, no_healing: 0, poison: 0, silenced: 0
  };
  private playerPoisonDps = 0;
  private playerPoisonTick = 0;
  private silenceWarnCooldown = 0;

  // Spooky AFK Environmental Ambush System (30s Stage 1 -> +30s Stage 2 Lethal / Black Roots)
  private afkTimer = 0;
  private afkStage = 0;
  private afkEvent: AfkAmbushEvent | null = null;
  private lastMouseClient = { x: -1, y: -1 };

  flasks = [
    { kind: 'life', charges: 3, max: 3 },
    { kind: 'mana', charges: 3, max: 3 },
    { kind: 'quick', charges: 2, max: 2 }
  ];
  buffs: ActiveBuff[] = [];

  stats: ComputedStats = {
    maxHp: 100, maxMana: 60, physDmg: 16, fireDmg: 0, coldDmg: 0, lightDmg: 0,
    attackSpeed: 0, critChance: 8, moveSpeed: 0, armor: 18, eleResist: 0,
    lifeOnKill: 2, itemRarity: 0, manaRegen: 4, lifeRegen: 1, extraProj: 0,
    aoeScale: 0, cooldownRed: 0, lifeLeech: 0, vaalChargeRate: 0,
    healPower: 0, shieldPower: 0, auraEffect: 0, threatWard: 0,
    mountHp: 0, mountDmg: 0, mountSpeed: 0, mountManaEff: 0, cryptonFind: 0
  };

  projectiles: Projectile[] = [];
  telegraphs: Telegraph[] = [];
  groundZones: GroundZone[] = [];
  lightningArcs: LightningArc[] = [];
  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  groundLoot: GroundLoot[] = [];
  afterimages: Afterimage[] = [];

  camX = 0;
  camY = 0;
  shakeTime = 0;
  shakeMag = 0;
  time = 0;
  lastTerritory: TerritoryId | null = null;
  activeBoss: Enemy | null = null;
  nearestPrompt: string | null = null;
  hoveredLoot: GroundLoot | null = null;

  keys = new Set<string>();
  mouse = { sx: 0, sy: 0, wx: 0, wy: 0, downL: false, downR: false };
  private nextEntityId = 10000;
  private rafId = 0;
  private lastTs = 0;
  private hudEmitTimer = 0;
  private ambientTimer = 0;
  private leafTimer = 0;
  private cssW = 1280;
  private cssH = 720;

  onHudUpdate: (snap: HudSnapshot) => void = () => {};
  onTerritoryEnter: (tName: string, sub: string) => void = () => {};
  onToast: (msg: string, cls?: string) => void = () => {};
  onOpenPortalModal: () => void = () => {};
  onDeath: (lostXp: number) => void = () => {};
  onVictory: () => void = () => {};
  onStateChange: () => void = () => {};
  onRemotePlayerContext: (player: RemotePlayer, screenX: number, screenY: number) => void = () => {};
  onRequestsChange: (reqs: SocialRequest[]) => void = () => {};
  onTradeChange: (trade: TradeSession | null) => void = () => {};
  onTradeSuccess: () => void = () => {};
  onTeamDismissed: () => void = () => {};
  onChatMessage: (msg: ChatMessagePayload) => void = () => {};
  onVoiceChange: (snap: VoiceHudSnapshot) => void = () => {};
  onServerPortalTransition: (phase: 'start' | 'arrive' | 'end', title: string, sub: string) => void = () => {};
  onUltraBossAlert: (bossName: string, bossTitle: string, mapName: string) => void = () => {};
  onJumpscare: (kind: JumpscareKind, title: string, durationMs: number) => void = () => {};

  jumpscaresEnabled = true;
  redMoonActive = false;
  redMoonForced = false;
  private lastRolledNightIdx = -1;
  private redMoonBannerTimer = 0;
  private redMoonSpawnTimer = 4;
  private wildernessScareCooldown = 48;
  private wildernessWhisperPlayed = false;
  voice!: VoiceChatManager;
  gfxSettings: GraphicsSettings;
  private dynamicLights: DynamicLightSource[] = [];
  private skillVfx = new SkillVfxManager();
  private hitStopTimer = 0;
  private castPoseTimer = 0;
  private castPoseDur = 0.24;
  private nightMaskCanvas: HTMLCanvasElement;
  private nightMaskCtx: CanvasRenderingContext2D;
  private propGrid = new PropGrid();
  private resolution = new ResolutionControl();
  private renderRatio() {
    const cap = getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings).pixelRatioCap;
    const pixels = this.mobileMode ? 1100000 : 2400000;
    const ratio = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(pixels / (this.cssW * this.cssH)));
    return Math.max(Math.min(0.5, ratio), ratio * this.resolution.scale);
  }
  private fpsSmoothed = 60;
  private perfWarmupTimer = 1.5;
  private meter?: HTMLDivElement;
  private meterFrames: number[] = [];

  chatBubbles = new Map<string, { text: string; createdAt: number; duration: number; isQuick: boolean }>();
  quickWheelOpen = false;
  private guestIdReady: Promise<string> | null = null;
  private serverSwitching = false;
  private serverPortalFx: { x: number; y: number; timer: number; maxTimer: number; phase: 'out' | 'in' } | null = null;

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, minimapCanvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.overlayCanvas = overlayCanvas;
    this.octx = overlayCanvas.getContext('2d')!;
    this.minimapCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d')!;
    this.mobileMode = window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && (/iPhone|iPad|iPod|Android|Mobile|Tablet/i.test(navigator.userAgent) ||
        window.innerHeight <= 600 || window.innerWidth <= 1024));
    const threeEl = document.getElementById('three-canvas') as HTMLCanvasElement | null;
    this.threeEnemies = new ThreeEnemyRenderer(threeEl ?? document.createElement('canvas'), this.mobileMode);
    this.gfxSettings = loadGraphicsSettings(this.mobileMode);
    this.nightMaskCanvas = document.createElement('canvas');
    this.nightMaskCtx = this.nightMaskCanvas.getContext('2d')!;
    this.sprites = new SpriteBank();
    this.audio = new SoundEngine();

    this.net = new NetManager({
      onToast: (m, c) => this.onToast(m, c),
      onPvpHitReceived: (fromId, fromName, dmg, mutual) => this.handleIncomingPvpHit(fromId, fromName, dmg, mutual),
      onBossHitReceived: (bossName, dmg, aff) => this.handleIncomingBossHit(bossName, dmg, aff),
      onEnemyFlagWarning: (_fromId, fromName, teamFlagged) => {
        this.onToast(
          teamFlagged
            ? `⚠ WARNING: ${fromName}'s team flagged your team as ENEMY!`
            : `⚠ WARNING: ${fromName} flagged you as ENEMY! (Flashing red outline)`,
          'unique'
        );
        this.audio.playBossRoar();
      },
      onSocialRequest: (req) => {
        if (!this.pendingRequests.some((r) => r.fromId === req.fromId && r.kind === req.kind)) {
          this.pendingRequests.push(req);
          this.audio.playClick();
          this.onRequestsChange([...this.pendingRequests]);
        }
      },
      onFriendAccepted: (peerId, peerName) => {
        if (this.isAuthenticated) saveFriendship(this.net.userId, peerId).catch(() => {});
        this.onToast(`You and ${peerName} are now Friends!`, 'level');
      },
      onTeamJoined: (_tid, color) => {
        this.voice?.notifyContextChanged();
        this.onToast(`Joined team! Outline color assigned.`, 'level');
        void color;
      },
      onTeamDismissed: () => {
        this.voice?.notifyContextChanged();
        this.onTeamDismissed();
      },
      onTeamLeaderChanged: (_leaderId, leaderName, isMe) => {
        this.onToast(
          isMe ? '👑 You are now the Team Leader!' : `👑 ${leaderName} is now the Team Leader.`,
          'level'
        );
      },
      onVoidPortalSpawned: (data) => {
        this.handleRemoteVoidPortalSpawn(data);
      },
      onChatReceived: (msg) => {
        this.handleIncomingChat(msg);
      },
      onTeamSupportReceived: (payload) => {
        this.handleIncomingTeamSupport(payload);
      },
      onRemoteSkillFx: (fx) => {
        this.handleRemoteSkillFx(fx);
      },
      onVoiceSignal: (sig) => {
        void this.voice?.handleSignal(sig);
      },
      onVoiceState: (st) => {
        this.voice?.handleRemoteState(st);
      },
      onAllyAccepted: (_peerId, peerName) => {
        this.onToast(`${peerName} is now your ALLY for this session (cannot betray)!`, 'level');
      },
      onTradeStart: (tradeId, partnerId, partnerName) => {
        if (this.tradeBanRemainingSec > 0) {
          this.net.broadcastTradeCancel(partnerId, tradeId, false);
          this.onToast(`Trade blocked — timeout active (${this.formatSec(this.tradeBanRemainingSec)}).`, 'unique');
          return;
        }
        this.activeTrade = {
          tradeId, partnerId, partnerName,
          myOffer: NetManager.emptyOffer(),
          theirOffer: NetManager.emptyOffer(),
          countdown: null,
          status: 'open'
        };
        this.onTradeChange(this.activeTrade);
      },
      onTradeUpdate: (tradeId, offer) => {
        if (!this.activeTrade || this.activeTrade.tradeId !== tradeId) return;
        this.activeTrade.theirOffer = offer;
        if (this.activeTrade.myOffer.agreed && this.activeTrade.theirOffer.agreed) {
          this.activeTrade.status = 'countdown';
          this.activeTrade.countdown = 3.0;
        } else {
          this.activeTrade.status = 'open';
          this.activeTrade.countdown = null;
        }
        this.onTradeChange({ ...this.activeTrade });
      },
      onTradeCancel: (tradeId, _byId, duringCountdown) => {
        if (!this.activeTrade || this.activeTrade.tradeId !== tradeId) return;
        this.activeTrade = null;
        this.onTradeChange(null);
        this.onToast(
          duringCountdown ? 'Partner cancelled during countdown — trade aborted.' : 'Trade cancelled.',
          'rare'
        );
      },
      onBossDropSpawn: (d) => {
        // Shared team boss drops immediately appear on teammate screens!
        for (const item of d.items) {
          this.groundLoot.push({
            id: this.nextEntityId++, kind: 'item',
            x: d.x + (Math.random() - 0.5) * 28, y: d.y + (Math.random() - 0.5) * 20,
            z: 6, vz: 60, vx: 0, vy: 0,
            item, label: item.name,
            color: item.rarity === 'unique' ? '#ef7f32' : item.rarity === 'rare' ? '#f5d76e' : '#7ca4ff',
            beamColor: item.rarity === 'unique' ? '#ff7b29' : item.rarity === 'rare' ? '#ffe066' : undefined,
            life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
            ownerId: d.ownerId, ownerTeamId: d.ownerTeamId, ownerName: d.ownerName,
            isBossDrop: true, protectedUntil: Date.now() + 20000
          });
        }
        if (d.cryptonAmount && d.cryptonAmount > 0 && d.ownerTeamId && d.ownerTeamId === this.net.teamId) {
          const a = Math.random() * Math.PI * 2;
          this.groundLoot.push({
            id: this.nextEntityId++, kind: 'currency',
            x: d.x + Math.cos(a) * 16, y: d.y + Math.sin(a) * 16,
            z: 8, vz: 78, vx: Math.cos(a) * 22, vy: Math.sin(a) * 22,
            currency: 'crypton', amount: d.cryptonAmount,
            label: `🔥 ${d.cryptonAmount} Crypton`, color: '#ff9800', beamColor: '#ff3d00',
            life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
            ownerId: d.ownerId, ownerTeamId: d.ownerTeamId, ownerName: d.ownerName,
            isBossDrop: true, protectedUntil: Date.now() + 30000
          });
          this.onToast(`🔥 Shared Team Ultra Drop: ${d.cryptonAmount} Crypton!`, 'unique');
        }
      },
      onShardSynced: ({ mapId, shardId, peerCount, isRelogin }) => {
        if (mapId !== this.world.id || shardId !== this.serverShard) return;
        const key = `${mapId}:${shardId}`;
        if (peerCount > 0) {
          this.bossesDormant = false;
          fetchMapServerState(mapId, shardId).then((st) => {
            if (st && mapId === this.world.id && shardId === this.serverShard) {
              this.applyServerWorldState(st);
            }
          }).catch(() => {});
          this.net.requestWorldSync();
          if (isRelogin) {
            this.onToast(
              `Connected to Server #${shardId} on ${MAPS[mapId].name} (${peerCount + 1} players active).`,
              'level'
            );
          }
        } else {
          // Empty server: wake boss/ultra-boss timers ONLY when first player enters!
          this.startEmptyServerSpawnTimers();
          if (isRelogin) {
            if (this.isAuthenticated) resetMapServerState(mapId, shardId).catch(() => {});
            this.sessionShardStates.delete(key);
            this.onToast(
              this.enteredNewServerOnLogin
                ? `✦ Joined fresh Server #${shardId} — boss & Ultra Mythical counters started!`
                : `Server #${shardId} awakened — boss & Ultra Mythical counters started!`,
              'level'
            );
          } else {
            fetchMapServerState(mapId, shardId).then((st) => {
              if (st && mapId === this.world.id && shardId === this.serverShard) {
                this.applyServerWorldState(st);
              }
            }).catch(() => {});
          }
        }
        this.onStateChange();
      },
      onWorldStateDelta: (delta) => {
        if (delta.openedPropId !== undefined) {
          const prop = this.world.props.find((p) => p.id === delta.openedPropId);
          if (prop) {
            prop.used = true;
            if (delta.shrineReadyAt && prop.type.startsWith('shrine_')) {
              this.shrineCooldowns.set(prop.id, delta.shrineReadyAt);
            }
          }
        }
        if (delta.slainBossId !== undefined) {
          const boss = this.world.enemies.find((e) => e.id === delta.slainBossId);
          if (boss) { boss.dead = true; boss.hp = 0; }
        }
        if (delta.bossDefeated) {
          this.applyBossDefeatedState(delta.bossPortalX, delta.bossPortalY);
        }
        this.sessionShardStates.set(`${this.world.id}:${this.serverShard}`, this.getLocalWorldState());
      },
      onEnemyHitReceived: (data) => {
        const e = this.world.enemies.find((x) => x.id === data.enemyId);
        if (!e || e.dead) return;
        // Damage-delta sync so simultaneous multi-player hits never overwrite each other!
        const nextHp = data.hp <= 0 ? 0 : Math.max(1, Math.min(e.hp, e.hp - Math.max(1, data.damage)));
        e.hp = nextHp;
        e.hitFlash = 0.12;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 360) {
          this.burstParticles(e.x, e.y - 6, data.crit ? '#ffe066' : '#cbd5e1', 2);
          if (this.floatingTexts.length < (this.mobileMode ? 10 : 18)) {
            this.spawnFloat(e.x + (Math.random() - 0.5) * 8, e.y - e.radius - 10, data.crit ? `${data.damage}!` : `${data.damage}`, data.crit ? '#fde047' : '#cbd5e1', 0.85);
          }
        }
      },
      onEnemyKillReceived: (data) => {
        const e = this.world.enemies.find((x) => x.id === data.enemyId);
        if (!e || e.dead) return;
        e.dead = true; e.hp = 0;
        this.threeEnemies.triggerDeath(e);
        this.resetEnemyStatusEffects(e);
        this.kills += 1;

        const isElite = e.rarity === 'elite_boss';
        const isMini = e.rarity === 'miniboss';
        const isUltra = !!data.isUltraMythical || !!e.isUltraMythical;
        const nearKill = !this.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 480;

        if (nearKill) {
          const xpBase = isUltra ? 260 : isElite ? 120 : isMini ? 55 : e.rarity === 'rare' ? 28 : e.rarity === 'magic' ? 18 : 12;
          this.gainXp(Math.round((xpBase + e.level * 4) * this.world.modifier.xpMult));
          this.vaalSouls = Math.min(100, this.vaalSouls + (isElite || isMini ? 16 : 4) * (1 + this.stats.vaalChargeRate / 100));
          const credit = isUltra ? 25 : isElite ? 12 : isMini ? 6 : e.rarity === 'rare' ? 3 : e.rarity === 'magic' ? 2 : 1;
          if (this.recentSupportSkillId && this.recentSupportSkillTimer > 0 && !isUsageLeveledSkill(this.recentSupportSkillId)) {
            this.awardSkillProgress(this.recentSupportSkillId, credit);
          }
        }

        if (isUltra) {
          this.activeBoss = null;
          this.activeUltraBossId = null;
          this.lastUltraBossAt = Date.now();
          if (data.nextUltraBossAt) this.ultraBossSpawnAt = data.nextUltraBossAt;
          this.onToast(`☠ ${e.name} was slain! Next Ultra Mythical Boss in 10m.`, 'unique');
        } else {
          if (isElite) {
            this.world.bossDefeated = true;
            this.activeBoss = null;
            if (this.world.id === 'void_sanctum') {
              this.voidState.voidReturnTimer = 4.2;
              this.onToast('AZATHUL DEFEATED! Returning to overworld in 4s...', 'void');
            } else {
              this.defeatedBosses.add(this.world.id);
              this.applyBossDefeatedState();
              this.onToast(`${e.name} SLAIN! Portal opened!`, 'unique');
            }
          }
          if (data.respawnAt) {
            this.respawnQueue.set(e.id, {
              respawnAt: data.respawnAt, archetype: e.archetype, name: e.name,
              level: e.level, rarity: e.rarity, territory: e.territory,
              homeX: e.homeX, homeY: e.homeY, mods: [...e.mods]
            });
          }
        }
        this.onStateChange();
      },
      onEnemyRespawnReceived: (data) => {
        this.respawnQueue.delete(data.enemyId);
        const e = this.world.enemies.find((x) => x.id === data.enemyId);
        if (e) {
          e.dead = false;
          e.dormant = false;
          this.resetEnemyStatusEffects(e);
          e.x = data.x ?? e.homeX;
          e.y = data.y ?? e.homeY;
          e.netTargetX = e.x;
          e.netTargetY = e.y;
          e.hp = data.hp ?? e.maxHp;
          if (e.opThreatKind === 'skinwalker') e.disguised = true;
          if (e.opThreatKind === 'night_crawler') e.burrowed = true;
          e.ghostAlerted = false;
          this.burstParticles(e.x, e.y - 6, '#38bdf8', 8);
        }
      },
      onUltraBossSpawnReceived: (data) => {
        if (data.mapId !== this.world.id) return;
        this.spawnUltraBossLocal(data.id, data.ultraBossId, data.x, data.y, data.hp, data.maxHp, data.level, data.damage, data.nextUltraBossAt);
      },
      onEnemyBatchReceived: (tuples) => this.applyEnemyBatch(tuples),
      onBossAttackFxReceived: (fx) => this.handleBossAttackFxReceived(fx),
      onWorldEventReceived: (ev) => this.handleWorldEventReceived(ev),
      onSharedLootSpawned: (loot) => this.handleSharedLootSpawned(loot),
      onSharedLootClaimed: (syncId) => this.handleSharedLootClaimed(syncId),
      onRemoteSummonsReceived: () => { /* stored directly in net.remoteSummons */ },
      onWorldStateSyncReceived: (state) => {
        this.applyServerWorldState(state);
      },
      getLocalWorldState: () => this.getLocalWorldState(),
      isMapHost: () => this.isMapHost(),
      onStateChange: () => {
        this.voice?.notifyContextChanged();
        this.onStateChange();
      }
    });

    this.voice = new VoiceChatManager({
      getSelfId: () => this.net.userId,
      getSelfName: () => this.net.username,
      getSelfMapId: () => this.world?.id ?? 'verdant_expanse',
      getSelfPos: () => ({ x: this.player.x, y: this.player.y }),
      getTeamId: () => this.net.teamId,
      isOnline: () => this.net.online && !this.soloServerMode && !!this.net.userId,
      getRosterPeers: () => {
        const myId = this.net.userId;
        const myTeam = this.net.teamId;
        const myMap = this.world?.id ?? 'verdant_expanse';
        const seen = new Map<string, {
          id: string; username: string; mapId: MapId; isTeammate: boolean;
          x?: number; y?: number; sameMap: boolean;
        }>();
        // Server-wide roster (cross-map!)
        for (const row of this.net.serverRoster.values()) {
          if (!row.id || row.id === myId) continue;
          const rp = this.net.remotePlayers.get(row.id);
          const tv = this.net.teamVitals.get(row.id);
          const isTeam = !!myTeam && (this.net.teamMembers.has(row.id) || rp?.teamId === myTeam);
          const mapId = tv?.mapId ?? (rp ? myMap : row.mapId);
          seen.set(row.id, {
            id: row.id,
            username: row.username || rp?.username || 'Exile',
            mapId,
            isTeammate: isTeam,
            x: rp?.x,
            y: rp?.y,
            sameMap: mapId === myMap
          });
        }
        // Guarantee same-map remotePlayers are included even if presence lags
        for (const rp of this.net.remotePlayers.values()) {
          if (!rp.id || rp.id === myId) continue;
          const prev = seen.get(rp.id);
          const isTeam = !!myTeam && (this.net.teamMembers.has(rp.id) || rp.teamId === myTeam);
          seen.set(rp.id, {
            id: rp.id,
            username: rp.username || prev?.username || 'Exile',
            mapId: myMap,
            isTeammate: isTeam || !!prev?.isTeammate,
            x: rp.x,
            y: rp.y,
            sameMap: true
          });
        }
        // Guarantee team members on other maps are included even if presence lags
        if (myTeam) {
          for (const tm of this.net.teamMembers.values()) {
            if (!tm.id || tm.id === myId || seen.has(tm.id)) continue;
            const tv = this.net.teamVitals.get(tm.id);
            const mapId = tv?.mapId ?? myMap;
            seen.set(tm.id, {
              id: tm.id,
              username: tm.username || 'Teammate',
              mapId,
              isTeammate: true,
              sameMap: mapId === myMap
            });
          }
        }
        return Array.from(seen.values());
      },
      sendSignal: (payload) => this.net.broadcastVoiceSignal(payload),
      broadcastState: (payload) => this.net.broadcastVoiceState(payload),
      onToast: (msg, cls) => this.onToast(msg, cls),
      onSnapshot: (snap) => this.onVoiceChange(snap)
    });

    this.initQuests();
    this.recomputeStats();
    this.world = generateWorld('verdant_expanse', getFixedMapSeed('verdant_expanse'), { ...NORMAL_MAP_MOD });
    this.placePlayerAtSpawn();
    const t0 = getTerritoryAt(this.world, this.player.x, this.player.y);
    this.lastTerritory = t0;
    this.recordTerritoryDiscovery(t0);
    this.seedAmbientParticles();

    if (new URLSearchParams(location.search).get('perf') === '1') {
      this.meter = document.createElement('div');
      this.meter.id = 'perf-meter';
      document.querySelector('#hud-topleft .topleft-pills-row')!.after(this.meter);
    }
    this.bindEvents();
    this.handleResize();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private initQuests() {
    for (const q of QUESTS) {
      if (!this.quests[q.id]) this.quests[q.id] = { progress: 0, claimed: false };
    }
    // If an old save already finished all quests, immediately roll into the next tier!
    this.ascendQuestTierIfComplete(true);
  }

  private ascendQuestTierIfComplete(silent = false): boolean {
    if (!QUESTS.every((q) => this.quests[q.id]?.claimed)) return false;
    this.questTier += 1;
    for (const q of QUESTS) {
      this.quests[q.id] = { progress: 0, claimed: false };
    }
    this.tierTerritories.clear();
    if (!silent) {
      const t = this.questTier - 1;
      const bonusCrypton = 25 * t;
      const bonusShards = 20 * t;
      this.unspentPassives += 2;
      this.currency.crypton += bonusCrypton;
      this.currency.void_shard += bonusShards;
      this.player.hp = this.player.maxHp;
      const info = getQuestTierInfo(this.questTier);
      this.audio.playLevelUp();
      this.audio.playLoot('unique');
      this.burstParticles(this.player.x, this.player.y - 12, '#facc15', 28);
      this.burstParticles(this.player.x, this.player.y - 12, '#c084fc', 24);
      this.onToast(
        `⚡ QUEST TIER ASCENSION! ${info.name} — All ${QUESTS.length} Quests Reset at Higher Difficulty! (+2 Passive Pts, +${bonusCrypton} Crypton, +${bonusShards} Void Shards)`,
        'unique'
      );
    }
    return true;
  }

  formatSec(sec: number): string {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
  }

  private chooseLoginShard(mapId: MapId): { shardId: number; isNewServer: boolean } {
    let saved: Record<string, number> = {};
    try {
      const raw = localStorage.getItem(SHARD_KEY);
      if (raw) saved = JSON.parse(raw) as Record<string, number>;
    } catch { /* ignore */ }
    const hasPrev = typeof saved[mapId] === 'number' && saved[mapId] >= 1 && saved[mapId] <= SERVER_SHARD_COUNT;
    const prev = hasPrev ? saved[mapId] : 1;
    const allShards = Array.from({ length: SERVER_SHARD_COUNT }, (_, i) => i + 1);
    let chosen: number;
    if (!hasPrev) {
      chosen = allShards[Math.floor(Math.random() * allShards.length)];
    } else if (Math.random() < 0.45) {
      const others = allShards.filter((s) => s !== prev);
      chosen = others[Math.floor(Math.random() * others.length)] ?? prev;
    } else {
      chosen = prev;
    }
    saved[mapId] = chosen;
    try { localStorage.setItem(SHARD_KEY, JSON.stringify(saved)); } catch { /* ignore */ }
    return { shardId: chosen, isNewServer: hasPrev && chosen !== prev };
  }

  private getMapHostId(): string {
    if (this.soloServerMode || !this.net.online) return this.net.userId || 'local';
    const myId = this.net.userId || 'local';
    const ids = [myId, ...this.net.remotePlayers.keys()].sort();
    return ids[0];
  }

  isMapHost(): boolean {
    if (this.soloServerMode || !this.net.online || this.net.remotePlayers.size === 0) return true;
    return this.getMapHostId() === (this.net.userId || 'local');
  }

  private isEnemyAuthority(e: Enemy): boolean {
    if (this.soloServerMode || !this.net.online || this.net.remotePlayers.size === 0) return true;
    const myId = this.net.userId || 'local';
    const near: string[] = [];
    if (!this.dead && !this.isGuiUntargetable && Math.hypot(this.player.x - e.x, this.player.y - e.y) <= 600) {
      near.push(myId);
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.alive && !rp.pvpProtected && Math.hypot(rp.x - e.x, rp.y - e.y) <= 600) {
        near.push(rp.id);
      }
    }
    if (near.length === 0) return this.isMapHost();
    near.sort();
    return near[0] === myId;
  }

  private genSharedEnemyId(): number {
    return 500000 + ((Date.now() & 0x0fffff) * 16 + (this.nextEntityId++ & 15));
  }

  private genSyncLootId(): string {
    return `lt_${(this.net.userId || 'loc').slice(0, 6)}_${Date.now().toString(36)}_${(this.nextEntityId++).toString(36)}`;
  }

  private serializeDynamicEnemy(e: Enemy): DynamicEnemySnapshot {
    return {
      id: e.id, archetype: e.archetype, name: e.name, level: e.level, rarity: e.rarity,
      mods: [...e.mods], territory: e.territory,
      x: Math.round(e.x), y: Math.round(e.y), homeX: Math.round(e.homeX), homeY: Math.round(e.homeY),
      hp: Math.round(e.hp), maxHp: Math.round(e.maxHp), damage: e.damage, speed: e.speed,
      radius: e.radius, aggroRange: e.aggroRange, attackRange: e.attackRange, attackCooldown: e.attackCooldown,
      behavior: e.behavior, ghostVariant: e.ghostVariant, stealthCloak: e.stealthCloak,
      ghostAlerted: e.ghostAlerted, chestBoss: e.chestBoss, opThreatKind: e.opThreatKind,
      disguised: e.disguised, burrowed: e.burrowed, isNightThreat: e.isNightThreat,
      isRedMoonOnly: e.isRedMoonOnly,
      ultraBossId: e.ultraBossId, isUltraMythical: e.isUltraMythical
    };
  }

  private applyDynamicEnemySnapshots(list: DynamicEnemySnapshot[]) {
    for (const s of list) {
      const existing = this.world.enemies.find((x) => x.id === s.id);
      if (existing) {
        if (s.hp <= 0) { existing.dead = true; existing.hp = 0; }
        else if (!existing.dead) {
          existing.hp = Math.min(existing.maxHp, s.hp);
          existing.netTargetX = s.x; existing.netTargetY = s.y;
          existing.ghostAlerted = s.ghostAlerted ?? existing.ghostAlerted;
          existing.disguised = s.disguised ?? existing.disguised;
          existing.burrowed = s.burrowed ?? existing.burrowed;
        }
        continue;
      }
      if (s.hp <= 0) continue;
      this.world.enemies.push({
        id: s.id, archetype: s.archetype, name: s.name, level: s.level, rarity: s.rarity,
        mods: [...(s.mods || [])], territory: s.territory,
        x: s.x, y: s.y, vx: 0, vy: 0, netTargetX: s.x, netTargetY: s.y,
        homeX: s.homeX, homeY: s.homeY, hp: s.hp, maxHp: s.maxHp, damage: s.damage,
        speed: s.speed, radius: s.radius, aggroRange: s.aggroRange, attackRange: s.attackRange,
        attackCooldown: s.attackCooldown, attackTimer: 0.4, behavior: s.behavior,
        ghostVariant: s.ghostVariant, stealthCloak: s.stealthCloak, ghostAlerted: s.ghostAlerted,
        chestBoss: s.chestBoss, opThreatKind: s.opThreatKind, disguised: s.disguised, burrowed: s.burrowed, isNightThreat: s.isNightThreat, isRedMoonOnly: s.isRedMoonOnly,
        ultraBossId: s.ultraBossId, isUltraMythical: s.isUltraMythical, dynamicSpawn: true,
        animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0, igniteDps: 0,
        shockTimer: 0, facing: 1, aiStateTimer: 0
      });
    }
  }

  private applyEnemyBatch(tuples: EnemyBatchSyncTuple[]) {
    for (const [id, x, y, hp, facing, flags] of tuples) {
      const e = this.world.enemies.find((w) => w.id === id);
      if (!e) {
        // Missing dynamic enemy / night threat! Self-heal via throttled world sync
        if (!this.respawnQueue.has(id) && this.net.online && !this.soloServerMode) {
          const nowMs = Date.now();
          if (nowMs - this.lastMissingSyncReqAt > 1800) {
            this.lastMissingSyncReqAt = nowMs;
            this.net.requestWorldSync();
          }
        }
        continue;
      }
      if (this.isEnemyAuthority(e)) continue; // Never overwrite locally simulated enemies!
      if ((flags & 32) || hp <= 0) {
        if (!e.dead) {
          e.dead = true; e.hp = 0;
          this.threeEnemies.triggerDeath(e);
          this.resetEnemyStatusEffects(e);
        }
        continue;
      }
      if (e.dead && hp > 0) {
        e.dead = false; e.dormant = false;
        this.resetEnemyStatusEffects(e);
        e.x = x; e.y = y;
      }
      e.netTargetX = x;
      e.netTargetY = y;
      if (Math.abs(e.x - x) > 120 || Math.abs(e.y - y) > 120) { e.x = x; e.y = y; }
      e.hp = Math.min(e.maxHp, hp);
      e.facing = facing < 0 ? -1 : 1;
      if (flags & 1) e.attackAnim = Math.max(e.attackAnim ?? 0, 0.85);
      if (flags & 2) e.specialAnim = Math.max(e.specialAnim ?? 0, 0.9);
      e.ghostAlerted = !!(flags & 4);
      if (e.opThreatKind === 'skinwalker') e.disguised = !!(flags & 8);
      if (e.opThreatKind === 'night_crawler') e.burrowed = !!(flags & 16);
    }
  }

  private getNearestEnemyTarget(e: Enemy, isGroundOnly: boolean): { id: string; isLocal: boolean; x: number; y: number; dist: number } | null {
    const myId = this.net.userId || 'local';
    let best: { id: string; isLocal: boolean; x: number; y: number; dist: number } | null = null;
    if (!this.dead && !this.isGuiUntargetable && !this.hasBuff('invis') && this.pvpProtectTimer <= 0 && (!this.isMounted || !isGroundOnly)) {
      const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (d < e.aggroRange) best = { id: myId, isLocal: true, x: this.player.x, y: this.player.y, dist: d };
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (!rp.alive || rp.pvpProtected) continue;
      if (rp.mountedDragonId && isGroundOnly) continue;
      const d = Math.hypot(rp.x - e.x, rp.y - e.y);
      if (d < e.aggroRange && (!best || d < best.dist)) {
        best = { id: rp.id, isLocal: false, x: rp.x, y: rp.y, dist: d };
      }
    }
    return best;
  }

  private handleBossAttackFxReceived(fx: BossAttackFxPayload) {
    const e = this.world.enemies.find((w) => w.id === fx.enemyId);
    if (e) {
      if (fx.telegraphs?.length || fx.floatText) e.specialAnim = 1.0;
      else e.attackAnim = 1.0;
    } else if (!this.respawnQueue.has(fx.enemyId) && this.net.online && !this.soloServerMode) {
      // Attack FX arrived for a spawned threat (e.g. night phantom) we missed — sync immediately!
      const nowMs = Date.now();
      if (nowMs - this.lastMissingSyncReqAt > 1800) {
        this.lastMissingSyncReqAt = nowMs;
        this.net.requestWorldSync();
      }
    }
    if (fx.floatText) {
      this.audio.playBossRoar();
      this.spawnFloat(fx.x, fx.y - 26, fx.floatText, fx.floatColor || '#e879f9', 1.1);
    }
    if (fx.projs) {
      for (const p of fx.projs) {
        this.projectiles.push({
          id: this.nextEntityId++, fromPlayer: false, kind: p.kind,
          x: p.x, y: p.y, vx: p.vx, vy: p.vy,
          damage: p.damage, crit: false, life: p.life, maxLife: p.life,
          radius: p.radius, color: p.color, hitIds: new Set(),
          forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
          affliction: p.affliction
        });
      }
    }
    if (fx.telegraphs) {
      for (const t of fx.telegraphs) {
        this.telegraphs.push({
          id: this.nextEntityId++, kind: t.kind,
          x: t.x, y: t.y, radius: t.radius, timer: 0, duration: t.duration,
          color: t.color, damage: t.damage, fromPlayer: false, affliction: t.affliction
        });
      }
    }
  }

  private handleWorldEventReceived(ev: WorldEventSyncPayload) {
    if (ev.kind === 'dynamic_enemies') {
      if (ev.openedPropId !== undefined) {
        const prop = this.world.props.find((p) => p.id === ev.openedPropId);
        if (prop) prop.used = true;
        this.world.props = this.world.props.filter((p) => p.id !== ev.openedPropId);
      }
      if (ev.triggeredDreadZoneId !== undefined && this.world.dreadZones) {
        const z = this.world.dreadZones.find((dz) => dz.id === ev.triggeredDreadZoneId);
        if (z) z.triggered = true;
      }
      if (ev.hazardId !== undefined && this.world.worldHazards) {
        const h = this.world.worldHazards.find((hz) => hz.id === ev.hazardId);
        if (h) { h.cooldown = ev.hazardCooldown ?? 20; h.active = false; h.charge = 0; }
      }
      if (ev.enemies?.length) {
        this.applyDynamicEnemySnapshots(ev.enemies);
        const first = ev.enemies[0];
        if (first.chestBoss) {
          this.audio.playBossRoar();
          this.burstParticles(first.x, first.y - 10, '#ffd452', 20);
        }
      }
      if (ev.toast) this.onToast(ev.toast, ev.toastCls);
      this.onStateChange();
    } else if (ev.kind === 'hazard_state' && this.world.worldHazards) {
      const h = this.world.worldHazards.find((hz) => hz.id === ev.hazardId);
      if (!h) return;
      if (ev.fired) {
        h.active = false;
        h.charge = 0;
        h.cooldown = ev.cooldown;
        h.targetIds = [];
        h.fireFlash = 0.28;
        const mDef = MAPS[this.world.id] ?? MAPS.verdant_expanse;
        const hScale = getMapThreatScale(mDef, Math.floor((mDef.order ?? 0) / 8)).dmgMult;
        const scaleBoost = Math.min(2.4, 0.9 + hScale * 0.08);
        const ids = ev.targetIds ?? [];
        const myId = this.net.userId || 'local';
        if (h.kind === 'blood_totem') {
          if (Math.hypot(this.player.x - h.x, this.player.y - h.y) <= 460) {
            this.audio.playHorrorShriek();
          }
          for (const tid of ids) {
            if (tid === myId) {
              if (!this.hasBuff('threat_ward') && !this.hasBuff('invis') && !this.hasBuff('team_invuln') && !this.isGuiUntargetable && !this.dead && this.pvpProtectTimer <= 0) {
                const dmg = Math.max(48, Math.round(this.player.maxHp * 0.55 * scaleBoost));
                this.damagePlayer(dmg);
                this.applyPlayerAffliction({ kind: 'no_healing', duration: 5.0 });
                this.applyPlayerAffliction({ kind: 'blindness', duration: 3.0 });
                this.addShake(0.38, 4.2);
                this.burstParticles(this.player.x, this.player.y - 6, '#ef4444', 16);
                this.spawnFloat(this.player.x, this.player.y - 28, 'BLOOD-EYE BEAM!', '#ef4444', 1.15);
              }
            } else {
              const rp = this.net.remotePlayers.get(tid);
              if (rp) {
                rp.hitFlash = 0.2;
                this.burstParticles(rp.x, rp.y - 6, '#ef4444', 14);
                this.spawnFloat(rp.x, rp.y - 28, 'BLOOD-EYE BEAM!', '#ef4444', 1.05);
              }
            }
          }
        } else {
          // Spectator-only themed VFX for biome hazards (no double-damage on bystanders)
          const near = Math.hypot(this.player.x - h.x, this.player.y - h.y) <= 480;
          if (near) {
            if (h.kind === 'quicksand') {
              this.audio.playMawSnap();
              for (const tid of ids) {
                const rp = this.net.remotePlayers.get(tid);
                const tx = rp ? rp.x : h.x;
                const ty = rp ? rp.y : h.y;
                this.burstParticles(tx, ty - 4, '#d9a452', 18);
                this.spawnFloat(tx, ty - 28, ev.eventLabel || '⏳ SWALLOWED BY SAND!', '#f59e0b', 1.15);
              }
            } else if (h.kind === 'ice_geyser') {
              this.audio.playSpookyCreak();
              this.burstParticles(h.x, h.y - 4, '#7dd3fc', 20);
              this.spawnFloat(h.x, h.y - 26, ev.eventLabel || '❄ ICE GEYSER!', '#38bdf8', 1.1);
            } else if (h.kind === 'thorns_snare') {
              this.audio.playRootsErupt(false);
              this.burstParticles(h.x, h.y - 4, '#84cc16', 16);
              this.spawnFloat(h.x, h.y - 26, ev.eventLabel || '🌿 BRIAR SNARE!', '#84cc16', 1.08);
            } else if (h.kind === 'sculk_shrieker') {
              this.audio.playHorrorShriek();
              this.burstParticles(h.x, h.y - 6, '#22d3ee', 20);
              this.spawnFloat(h.x, h.y - 28, ev.eventLabel || '🔊 SCULK SHRIEK!', '#22d3ee', 1.12);
            } else if (h.kind === 'lightning_pylon') {
              this.audio.playArc();
              for (const tid of ids) {
                const rp = this.net.remotePlayers.get(tid);
                if (rp) {
                  this.spawnLightningArc(h.x, h.y - 36, rp.x, rp.y - 8, '#fef08a');
                }
              }
            } else if (h.kind === 'gravity_anomaly') {
              this.audio.playRootsErupt(true);
              this.burstParticles(h.x, h.y - 4, '#e879f9', 22);
            }
          }
        }
      } else {
        if (h.kind === 'blood_totem' && !h.active && ev.active && Math.hypot(this.player.x - h.x, this.player.y - h.y) <= 460) {
          this.audio.playReaperToll();
          const cnt = ev.targetIds?.length ?? 0;
          this.spawnFloat(h.x, h.y - 26, cnt > 1 ? `👁 MULTI-LOCK (×${cnt})!` : '👁 BLOOD-EYE LOCKED!', '#ef4444', 1.1);
        }
        h.active = ev.active;
        h.cooldown = ev.cooldown;
        h.charge = ev.charge;
        h.targetIds = ev.targetIds ? [...ev.targetIds] : [];
      }
    } else if (ev.kind === 'void_portal_close' && this.voidState.activePortal) {
      const pid = this.voidState.activePortal.propId;
      this.world.props = this.world.props.filter((p) => p.id !== pid);
      this.voidState.activePortal = null;
      this.onToast('The Void Breach Portal sealed itself.', 'void');
    }
  }

  private handleSharedLootSpawned(loot: SharedLootPayload) {
    if (this.groundLoot.some((l) => l.syncId === loot.syncId)) return;
    this.groundLoot.push({
      id: this.nextEntityId++, syncId: loot.syncId, kind: loot.kind,
      x: loot.x, y: loot.y, z: 6, vz: 52, vx: 0, vy: 0,
      item: loot.item, currency: loot.currency, amount: loot.amount,
      gemId: loot.gemId, summonId: loot.summonId,
      label: loot.label, color: loot.color, beamColor: loot.beamColor,
      life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
      ownerId: loot.ownerId, ownerTeamId: loot.ownerTeamId, ownerName: loot.ownerName,
      isBossDrop: loot.isBossDrop, protectedUntil: loot.protectedUntil
    });
  }

  private handleSharedLootClaimed(syncId: string) {
    this.groundLoot = this.groundLoot.filter((l) => l.syncId !== syncId);
  }

  private emitSharedLoot(l: GroundLoot) {
    if (!this.net.online || this.soloServerMode || !l.syncId) return;
    if (l.kind === 'hp_globe' || l.kind === 'mana_globe') return;
    this.net.broadcastSharedLoot({
      syncId: l.syncId, fromId: this.net.userId, kind: l.kind,
      x: Math.round(l.x), y: Math.round(l.y),
      item: l.item, currency: l.currency, amount: l.amount,
      gemId: l.gemId, summonId: l.summonId,
      label: l.label, color: l.color, beamColor: l.beamColor,
      ownerId: l.ownerId, ownerTeamId: l.ownerTeamId, ownerName: l.ownerName,
      isBossDrop: l.isBossDrop, protectedUntil: l.protectedUntil
    });
  }

  getLocalWorldState(): ServerWorldState {
    const openedProps = this.world.props.filter((p) => p.used).map((p) => p.id);
    const slainBosses = this.world.enemies
      .filter((e) => (e.rarity === 'miniboss' || e.rarity === 'elite_boss') && e.dead && !e.isUltraMythical)
      .map((e) => e.id);
    const shrineCooldowns: { propId: number; readyAt: number }[] = [];
    const now = Date.now();
    for (const [propId, readyAt] of this.shrineCooldowns.entries()) {
      if (readyAt > now) shrineCooldowns.push({ propId, readyAt });
    }
    const respawnTimers: { id: number; respawnAt: number }[] = [];
    for (const [id, info] of this.respawnQueue.entries()) {
      if (info.respawnAt > now) respawnTimers.push({ id, respawnAt: info.respawnAt });
    }
    const ub = this.activeUltraBossId !== null
      ? this.world.enemies.find((e) => e.id === this.activeUltraBossId && !e.dead && e.isUltraMythical)
      : undefined;
    const triggeredDreadZones = (this.world.dreadZones || []).filter((z) => z.triggered).map((z) => z.id);
    const dynamicEnemies = this.world.enemies
      .filter((e) => e.dynamicSpawn && !e.dead && !e.isUltraMythical)
      .slice(0, 24)
      .map((e) => this.serializeDynamicEnemy(e));
    const enemyStates: EnemyBatchSyncTuple[] = this.world.enemies
      .filter((e) => !e.dynamicSpawn && (e.dead || e.hp < e.maxHp || Math.abs(e.x - e.homeX) > 20 || Math.abs(e.y - e.homeY) > 20))
      .slice(0, 96)
      .map((e) => [e.id, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.facing, (e.dead ? 32 : 0) | (e.ghostAlerted ? 4 : 0)]);
    const sharedLoot: SharedLootPayload[] = this.groundLoot
      .filter((l) => !!l.syncId && l.kind !== 'hp_globe' && l.kind !== 'mana_globe')
      .slice(0, 24)
      .map((l) => ({
        syncId: l.syncId!, fromId: this.net.userId, kind: l.kind as SharedLootPayload['kind'],
        x: Math.round(l.x), y: Math.round(l.y),
        item: l.item, currency: l.currency, amount: l.amount,
        gemId: l.gemId, summonId: l.summonId,
        label: l.label, color: l.color, beamColor: l.beamColor,
        ownerId: l.ownerId, ownerTeamId: l.ownerTeamId, ownerName: l.ownerName,
        isBossDrop: l.isBossDrop, protectedUntil: l.protectedUntil
      }));
    return {
      openedProps,
      slainBosses,
      bossDefeated: this.world.bossDefeated,
      shrineCooldowns,
      respawnTimers,
      activeUltraBoss: ub
        ? { id: ub.id, ultraBossId: ub.ultraBossId!, x: ub.x, y: ub.y, hp: ub.hp, maxHp: ub.maxHp, level: ub.level, damage: ub.damage }
        : null,
      lastUltraBossAt: this.lastUltraBossAt,
      nextUltraBossAt: this.ultraBossSpawnAt,
      triggeredDreadZones,
      dynamicEnemies,
      enemyStates,
      activeVoidPortal: this.voidState.activePortal
        ? { x: this.voidState.activePortal.x, y: this.voidState.activePortal.y, remaining: this.voidState.activePortal.remaining, sourceMapId: this.world.id }
        : null,
      sharedLoot
    };
  }

  private deduplicateMapPortals() {
    if (!this.world || this.world.id === 'void_sanctum') return;
    let kept: (typeof this.world.props)[number] | null = null;
    const cleaned: typeof this.world.props = [];
    for (const p of this.world.props) {
      if (p.type === 'map_portal') {
        if (!kept) {
          kept = p;
          cleaned.push(p);
        }
      } else {
        cleaned.push(p);
      }
    }
    if (cleaned.length !== this.world.props.length) {
      this.world.props = cleaned;
    }
  }

  private upsertBossMapPortal(worldX: number, worldY: number, territory?: TerritoryId) {
    if (this.world.id === 'void_sanctum') return;
    const px = worldX;
    const py = worldY - 26;
    const terr = territory ?? getTerritoryAt(this.world, worldX, worldY);
    let kept: (typeof this.world.props)[number] | null = null;
    const filtered: typeof this.world.props = [];
    for (const p of this.world.props) {
      if (p.type === 'map_portal') {
        if (!kept) {
          p.x = px;
          p.y = py;
          p.territory = terr;
          p.glowColor = '#5fd4ff';
          p.glowRadius = 72;
          kept = p;
          filtered.push(p);
        }
        // Drop any duplicate map_portal props!
      } else {
        filtered.push(p);
      }
    }
    if (!kept) {
      filtered.push({
        id: this.nextEntityId++, type: 'map_portal',
        x: px, y: py, solid: true, radius: 10, variant: 0,
        territory: terr, glowColor: '#5fd4ff', glowRadius: 72
      });
    }
    this.world.props = filtered;
  }

  private applyBossDefeatedState(portalX?: number, portalY?: number) {
    this.world.bossDefeated = true;
    const elite = this.world.enemies.find((e) => e.rarity === 'elite_boss');
    if (elite) { elite.dead = true; elite.hp = 0; }
    if (this.world.id !== 'void_sanctum') {
      const tx = typeof portalX === 'number' ? portalX : (elite ? elite.x : this.world.bossArenaX);
      const ty = typeof portalY === 'number' ? portalY : (elite ? elite.y : this.world.bossArenaY);
      this.upsertBossMapPortal(tx, ty, elite?.territory);
    }
  }

  applyServerWorldState(state: ServerWorldState) {
    if (!state) return;
    const now = Date.now();
    if (Array.isArray(state.openedProps) && state.openedProps.length > 0) {
      const set = new Set(state.openedProps);
      for (const p of this.world.props) {
        if (set.has(p.id)) p.used = true;
      }
    }
    if (Array.isArray(state.shrineCooldowns)) {
      for (const sc of state.shrineCooldowns) {
        const p = this.world.props.find((x) => x.id === sc.propId && x.type.startsWith('shrine_'));
        if (!p) continue;
        if (sc.readyAt > now) {
          p.used = true;
          this.shrineCooldowns.set(sc.propId, sc.readyAt);
        } else {
          p.used = false;
          this.shrineCooldowns.delete(sc.propId);
        }
      }
    }
    if (Array.isArray(state.slainBosses) && state.slainBosses.length > 0) {
      const set = new Set(state.slainBosses);
      for (const e of this.world.enemies) {
        if (set.has(e.id) && (e.rarity === 'miniboss' || e.rarity === 'elite_boss')) {
          e.dead = true;
          e.hp = 0;
        }
      }
    }
    if (Array.isArray(state.respawnTimers)) {
      for (const rt of state.respawnTimers) {
        if (rt.respawnAt <= now) continue;
        const e = this.world.enemies.find((x) => x.id === rt.id);
        if (e) {
          e.dead = true; e.hp = 0;
          this.respawnQueue.set(e.id, {
            respawnAt: rt.respawnAt, archetype: e.archetype, name: e.name,
            level: e.level, rarity: e.rarity, territory: e.territory,
            homeX: e.homeX, homeY: e.homeY, mods: [...e.mods]
          });
        }
      }
    }
    if (state.lastUltraBossAt) this.lastUltraBossAt = Math.max(this.lastUltraBossAt, state.lastUltraBossAt);
    if (state.nextUltraBossAt) this.ultraBossSpawnAt = state.nextUltraBossAt;
    if (state.activeUltraBoss && !this.world.enemies.some((e) => e.id === state.activeUltraBoss!.id && !e.dead)) {
      const ab = state.activeUltraBoss;
      this.spawnUltraBossLocal(ab.id, ab.ultraBossId, ab.x, ab.y, ab.hp, ab.maxHp, ab.level, ab.damage, state.nextUltraBossAt || this.ultraBossSpawnAt);
    }
    if (state.bossDefeated) {
      this.applyBossDefeatedState();
    }
    if (Array.isArray(state.triggeredDreadZones) && this.world.dreadZones) {
      const dset = new Set(state.triggeredDreadZones);
      for (const z of this.world.dreadZones) if (dset.has(z.id)) z.triggered = true;
    }
    if (Array.isArray(state.dynamicEnemies) && state.dynamicEnemies.length > 0) {
      this.applyDynamicEnemySnapshots(state.dynamicEnemies);
    }
    if (Array.isArray(state.enemyStates) && state.enemyStates.length > 0) {
      this.applyEnemyBatch(state.enemyStates);
    }
    if (state.activeVoidPortal && !this.voidState.activePortal && !this.voidState.inVoidRealm && state.activeVoidPortal.sourceMapId === this.world.id) {
      this.handleRemoteVoidPortalSpawn({ ...state.activeVoidPortal, openedBy: 'Server' });
    }
    if (Array.isArray(state.sharedLoot)) {
      for (const sl of state.sharedLoot) this.handleSharedLootSpawned(sl);
    }
    // Always purge any duplicate boss portals that may already exist on this map
    this.deduplicateMapPortals();
    this.sessionShardStates.set(`${this.world.id}:${this.serverShard}`, this.getLocalWorldState());
  }

  private recordWorldMutation(delta: { openedPropId?: number; shrineReadyAt?: number; slainBossId?: number; bossDefeated?: boolean; bossPortalX?: number; bossPortalY?: number }) {
    const state = this.getLocalWorldState();
    this.sessionShardStates.set(`${this.world.id}:${this.serverShard}`, state);
    if (this.net.online) {
      this.net.broadcastWorldDelta(delta);
      // Guests can broadcast live changes, but cannot persist public shard state.
      if (this.isAuthenticated) saveMapServerState(this.world.id, this.serverShard, state).catch(() => {});
    }
  }

  private startEmptyServerSpawnTimers() {
    if (this.world.id === 'void_sanctum') return;
    const now = Date.now();
    this.bossesDormant = true;
    this.miniBossWakeAt = now + 6000;
    this.eliteBossWakeAt = now + 10000;
    // Empty servers have NO spawned Ultra Boss until a player joins, then spawn every 10 minutes (first spawn 25s if none in last 10m)!
    if (this.activeUltraBossId === null && (this.lastUltraBossAt === 0 || now - this.lastUltraBossAt >= ULTRA_BOSS_INTERVAL_MS)) {
      this.ultraBossSpawnAt = now + 25_000;
    } else if (this.ultraBossSpawnAt <= now) {
      this.ultraBossSpawnAt = this.lastUltraBossAt + ULTRA_BOSS_INTERVAL_MS;
    }
    for (const e of this.world.enemies) {
      if ((e.rarity === 'miniboss' || e.rarity === 'elite_boss') && !e.dead && !e.isUltraMythical && !e.chestBoss) {
        e.dormant = true;
      }
    }
  }

  private spawnUltraBossLocal(
    id: number,
    ultraBossId: UltraBossId,
    x: number,
    y: number,
    hp: number,
    maxHp: number,
    level: number,
    damage: number,
    nextUltraBossAt: number
  ) {
    // Strictly prevent 2 overlapping Ultra Mythical Bosses on one map!
    if (this.activeUltraBossId !== null && this.world.enemies.some((e) => e.id === this.activeUltraBossId && !e.dead)) {
      return;
    }
    const boss = createUltraMythicalBoss(
      id, ultraBossId, x, y, getTerritoryAt(this.world, x, y),
      MAPS[this.world.id], Math.max(this.level, level - 5), this.world.modifier
    );
    boss.hp = hp;
    boss.maxHp = maxHp;
    boss.level = level;
    boss.damage = damage;
    this.world.enemies.push(boss);
    this.activeUltraBossId = boss.id;
    this.ultraBossSpawnAt = nextUltraBossAt;
    this.audio.playReaperToll();
    this.audio.playBossRoar();
    this.dreadPulseTimer = 5.0;
    this.onUltraBossAlert(boss.name, boss.ultraTitle || ULTRA_BOSS_CATALOG[ultraBossId].title, MAPS[this.world.id].name);
    this.onToast(`☠ ULTRA MYTHICAL BOSS SPAWNED: ${boss.name}! Check the flashing volcanic beacon on the minimap!`, 'unique');
    this.onStateChange();
  }

  triggerUltraMythicalBossSpawn() {
    if (this.world.id === 'void_sanctum') return;
    if (this.activeUltraBossId !== null && this.world.enemies.some((e) => e.id === this.activeUltraBossId && !e.dead)) {
      return;
    }
    const mapDef = MAPS[this.world.id];
    const prof = getMapUltraBossProfile(mapDef);
    const pt = findRandomWalkablePoint(this.world, 28);
    const boss = createUltraMythicalBoss(
      this.nextEntityId++, prof.ultraBossId, pt.x, pt.y, pt.territory,
      mapDef, this.level, this.world.modifier
    );
    const nextAt = Date.now() + ULTRA_BOSS_INTERVAL_MS; // Every 10 minutes!
    this.world.enemies.push(boss);
    this.activeUltraBossId = boss.id;
    this.ultraBossSpawnAt = nextAt;
    this.audio.playReaperToll();
    this.audio.playBossRoar();
    this.dreadPulseTimer = 5.0;
    this.onUltraBossAlert(boss.name, boss.ultraTitle || prof.title, mapDef.name);
    this.onToast(
      `☠ ULTRA MYTHICAL BOSS: ${boss.name} appeared! (${ULTRA_PASSIVES[prof.passives[0]].short} • ${ULTRA_PASSIVES[prof.passives[1]].short} | Every 10m • 100% 50–200 Crypton!)`,
      'unique'
    );
    if (this.net.online && !this.soloServerMode) {
      this.net.broadcastUltraBossSpawn({
        id: boss.id, ultraBossId: prof.ultraBossId, x: pt.x, y: pt.y,
        hp: boss.hp, maxHp: boss.maxHp, level: boss.level, damage: boss.damage,
        mapId: this.world.id, nextUltraBossAt: nextAt
      });
      if (this.isAuthenticated) saveMapServerState(this.world.id, this.serverShard, this.getLocalWorldState()).catch(() => {});
    }
    this.onStateChange();
  }

  async connectToPublicServer(mapId: MapId) {
    if (!this.net.userId) return;
    this.soloServerMode = false;
    this.net.online = true;
    const plat = this.mobileMode ? 'mobile' : 'pc';
    this.net.setMeta(plat, this.characterClass);
    const res = await claimPublicServer(this.net.userId, this.net.username, mapId, plat, this.characterClass, this.level);
    this.serverShard = res.serverId;
    this.serverHeartbeatTimer = 0;
    await this.net.joinServerChannel(res.serverId, mapId, this.level);
    const initialRows = await fetchServerPlayers(res.serverId);
    for (const row of initialRows) {
      if (!this.net.serverRoster.has(row.id)) this.net.serverRoster.set(row.id, row);
    }
    await this.net.joinMap(mapId, res.serverId, false);
    this.voice?.notifyContextChanged();
    this.onToast(`🌐 Public Server #${res.serverId} (${res.playerCount}/${MAX_PLAYERS_PER_SERVER} • PC ↔ Mobile Cross-Play)`, 'level');
    this.onStateChange();
  }

  async toggleSoloServerMode() {
    if (this.serverSwitching || !this.started || this.dead) return;
    this.serverSwitching = true;
    const goingSolo = !this.soloServerMode;
    const savedX = this.player.x;
    const savedY = this.player.y;
    const savedFacing = this.player.facing;
    this.keys.clear();
    this.mouse.downL = false;
    this.mouse.downR = false;
    this.player.vx = 0;
    this.player.vy = 0;
    this.pvpProtectTimer = Math.max(this.pvpProtectTimer, 5.5);

    try {
      // Phase 1: Spooky departure rift portal
      this.serverPortalFx = { x: savedX, y: savedY, timer: 0.9, maxTimer: 0.9, phase: 'out' };
      this.audio.playReaperToll();
      this.audio.playVoidRift();
      this.addShake(0.55, 3.6);
      this.burstParticles(savedX, savedY - 8, '#c026d3', 28);
      this.burstParticles(savedX, savedY - 8, '#ef4444', 16);
      this.onServerPortalTransition(
        'start',
        goingSolo ? 'TEARING INTO PRIVATE REALM...' : 'CROSSING THE RIFT...',
        goingSolo ? 'Sealing Private Solo Server' : 'Seeking Public Server (#1–#99)'
      );
      await new Promise((r) => setTimeout(r, 850));

      // Phase 2: Perform actual server switch at peak darkness
      if (goingSolo) {
        if (this.net.userId) await leavePublicServer(this.net.userId);
        await this.net.leaveServerChannel();
        await this.net.leaveChannel();
        this.soloServerMode = true;
        this.net.online = false;
        this.net.remotePlayers.clear();
        this.net.serverRoster.clear();
        this.voice?.clearAllPeers();
        this.onToast('🔒 Switched to Private Solo Server — other players cannot join you.', 'level');
      } else {
        await this.connectToPublicServer(this.world.id);
      }

      // Restore exact pre-switch coordinates (teleport right back where the player stood!)
      this.player.x = savedX;
      this.player.y = savedY;
      this.player.facing = savedFacing;
      this.repositionSummonsNearPlayer();
      this.camX = this.player.x - this.logicalW / 2;
      this.camY = this.player.y - this.logicalH / 2;
      this.pvpProtectTimer = 5.0;
      this.onStateChange();

      // Phase 3: Spooky arrival teleport burst
      this.serverPortalFx = { x: savedX, y: savedY, timer: 0.85, maxTimer: 0.85, phase: 'in' };
      this.audio.playGhostWail();
      this.audio.playVoidRift();
      this.addShake(0.32, 3.2);
      this.burstParticles(savedX, savedY - 8, '#d946ef', 24);
      this.burstParticles(savedX, savedY - 8, '#38bdf8', 18);
      this.burstParticles(savedX, savedY - 8, '#fde68a', 12);
      this.spawnFloat(savedX, savedY - 30, '✦ RIFT ARRIVAL!', '#e879f9', 1.25);
      this.onServerPortalTransition(
        'arrive',
        goingSolo ? 'PRIVATE REALM SEALED' : `ARRIVED ON SERVER #${this.serverShard}`,
        'Materializing at previous location...'
      );
      await new Promise((r) => setTimeout(r, 750));
    } finally {
      this.onServerPortalTransition('end', '', '');
      this.serverSwitching = false;
    }
  }

  getServerRoster(): ServerPlayerInfo[] {
    const selfInfo: ServerPlayerInfo = {
      id: this.net.userId || '__local__',
      username: this.net.username || 'Guest',
      level: this.level,
      mapId: this.world.id,
      platform: this.mobileMode ? 'mobile' : 'pc',
      characterClass: this.characterClass,
      teamColor: this.net.teamColor,
      isSelf: true
    };
    if (this.soloServerMode) return [selfInfo];

    const byId = new Map<string, ServerPlayerInfo>();
    byId.set(selfInfo.id, selfInfo);

    for (const [id, info] of this.net.serverRoster.entries()) {
      if (id === selfInfo.id) continue;
      const rp = this.net.remotePlayers.get(id);
      byId.set(id, {
        ...info,
        level: rp?.level ?? info.level,
        platform: rp?.platform ?? info.platform,
        characterClass: rp?.characterClass ?? info.characterClass,
        teamColor: rp?.teamColor ?? info.teamColor,
        isTeammate: !!(this.net.teamId && rp?.teamId === this.net.teamId),
        isAlly: this.net.allies.has(id),
        isFriend: this.net.friends.has(id),
        isEnemy: this.net.flaggedByMe.has(id) || this.net.flaggedMe.has(id)
      });
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (byId.has(rp.id) || rp.id === selfInfo.id) continue;
      byId.set(rp.id, {
        id: rp.id,
        username: rp.username,
        level: rp.level,
        mapId: this.world.id,
        platform: rp.platform ?? 'pc',
        characterClass: rp.characterClass ?? 'damage_dealer',
        teamColor: rp.teamColor,
        isTeammate: !!(this.net.teamId && rp.teamId === this.net.teamId),
        isAlly: this.net.allies.has(rp.id),
        isFriend: this.net.friends.has(rp.id),
        isEnemy: this.net.flaggedByMe.has(rp.id) || this.net.flaggedMe.has(rp.id)
      });
    }
    return Array.from(byId.values()).sort((a, b) => {
      if (a.isSelf) return -1;
      if (b.isSelf) return 1;
      return a.username.localeCompare(b.username);
    });
  }

  async setOnlineAccount(uid: string, username: string, accessToken: string): Promise<{ needsClassSelect: boolean }> {
    this.isAuthenticated = true;
    this.soloServerMode = false;
    this.net.setIdentity(uid, username);
    this.accessToken = accessToken;
    let targetMap: MapId = 'verdant_expanse';
    let needsClassSelect = false;
    const prof = await fetchOrCreateProfile(uid, username);
    if (prof) {
      this.net.username = prof.username;
      this.tradeBanRemainingSec = prof.trade_ban_remaining_sec || 0;
      this.tradeCancelCount = prof.trade_cancel_count || 0;
      const savedHasLevel = !!(prof.save_data && typeof prof.save_data === 'object' && prof.save_data.level);
      if (prof.character_class === 'damage_dealer' || prof.character_class === 'support') {
        this.characterClass = prof.character_class;
        this.classLocked = true;
      } else if (savedHasLevel) {
        const legacyCls = prof.save_data.characterClass === 'support' ? 'support' : 'damage_dealer';
        this.characterClass = legacyCls;
        this.classLocked = true;
        void lockAccountCharacterClass(uid, legacyCls);
      } else {
        this.classLocked = false;
        needsClassSelect = true;
      }
      if (savedHasLevel) {
        targetMap = this.applySaveData(prof.save_data as SaveData);
      }
    } else {
      needsClassSelect = true;
    }
    this.serverShard = 1;
    this.enteredNewServerOnLogin = false;
    this.sessionShardStates.clear();

    const fids = await fetchFriendIds(uid);
    this.net.friends = new Set(fids);
    if (!needsClassSelect) {
      this.travelToMap(targetMap, false, { forceReload: true, isRelogin: true, skipNetJoin: true });
      void this.connectToPublicServer(targetMap);
    }
    this.onStateChange();
    return { needsClassSelect };
  }

  enterGuestSession(): { needsClassSelect: boolean } {
    this.isAuthenticated = false;
    this.soloServerMode = false;
    const cachedGuestId = getCachedGuestId();
    if (cachedGuestId) {
      this.net.setGuestIdentity(cachedGuestId, true);
      this.guestIdReady = Promise.resolve(cachedGuestId);
    } else {
      this.guestIdReady = claimNextGuestId().then((id) => {
        this.net.setGuestIdentity(id, !this.soloServerMode);
        if (!this.soloServerMode && this.classLocked) {
          void this.connectToPublicServer(this.world.id);
        }
        this.onStateChange();
        return id;
      });
    }
    const lockedGuestCls = getLockedGuestClass();
    let needsClassSelect = false;
    let targetMap: MapId = 'verdant_expanse';
    if (this.hasSave()) {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SaveData;
          if (lockedGuestCls) {
            this.characterClass = lockedGuestCls;
            this.classLocked = true;
          } else {
            const cls: CharacterClass = parsed.characterClass === 'support' ? 'support' : 'damage_dealer';
            this.characterClass = lockGuestClass(cls);
            this.classLocked = true;
          }
          targetMap = this.applySaveData(parsed);
        }
      } catch { /* ignore */ }
    } else if (lockedGuestCls) {
      this.characterClass = lockedGuestCls;
      this.classLocked = true;
    } else {
      this.classLocked = false;
      needsClassSelect = true;
    }
    this.serverShard = 1;
    this.enteredNewServerOnLogin = false;
    this.sessionShardStates.clear();
    if (!needsClassSelect) {
      this.travelToMap(targetMap, false, { forceReload: true, isRelogin: true, skipNetJoin: true });
      if (this.net.userId) void this.connectToPublicServer(targetMap);
    }
    return { needsClassSelect };
  }

  lockCharacterClass(cls: CharacterClass) {
    if (this.classLocked) {
      this.onToast('Character class is permanently locked and cannot be changed.', 'unique');
      return;
    }
    this.characterClass = cls;
    this.classLocked = true;
    this.equipped = createStarterGear(cls);
    this.equippedSkills = getDefaultSkillsForClass(cls);
    this.equipPreference = cls === 'support' ? 'support' : 'auto';
    if (cls === 'support') {
      this.skillSlots['radiant_bolt'] = { id: 'radiant_bolt', cooldown: 0, gems: ['gmp'] };
      this.skillSlots['sanctuary_heal'] = { id: 'sanctuary_heal', cooldown: 0, gems: ['conc_area'] };
    }
    this.recomputeStats();
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    if (this.isAuthenticated && this.net.userId) {
      void lockAccountCharacterClass(this.net.userId, cls);
    } else {
      lockGuestClass(cls);
    }
    this.net.setMeta(this.mobileMode ? 'mobile' : 'pc', cls);
    this.travelToMap('verdant_expanse', false, { forceReload: true, isRelogin: false, skipNetJoin: true });
    if (!this.soloServerMode && this.net.userId) void this.connectToPublicServer('verdant_expanse');
    this.saveGame();
    this.onToast(
      cls === 'support'
        ? '✨ Permanently locked as SUPPORT! Healing, Shields, Wards & Team Invulnerability unlocked.'
        : '⚔ Permanently locked as DAMAGE DEALER! High DPS, Volleys & Critical Strikes unlocked.',
      'level'
    );
    this.onStateChange();
  }

  private async loadMapWorldDrops(mapId: MapId) {
    if (!this.isAuthenticated) return;
    const rows = await fetchWorldDrops(mapId);
    for (const row of rows) {
      for (const entry of row.payload || []) {
        if (entry.kind === 'item' && entry.item) {
          this.groundLoot.push({
            id: this.nextEntityId++, kind: 'item',
            x: row.x + (Math.random() - 0.5) * 18, y: row.y + (Math.random() - 0.5) * 18,
            z: 0, vz: 0, vx: 0, vy: 0,
            item: entry.item, label: `${entry.item.name} (${row.owner_name}'s Drop)`,
            color: entry.item.rarity === 'unique' ? '#ef7f32' : entry.item.rarity === 'rare' ? '#f5d76e' : '#cbd5e1',
            beamColor: '#f87171', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 1, worldDropId: row.id
          });
        } else if (entry.kind === 'currency' && entry.currency) {
          this.groundLoot.push({
            id: this.nextEntityId++, kind: 'currency',
            x: row.x + (Math.random() - 0.5) * 18, y: row.y + (Math.random() - 0.5) * 18,
            z: 0, vz: 0, vx: 0, vy: 0,
            currency: entry.currency, amount: entry.amount ?? 1,
            label: `${entry.amount ?? 1}× ${CURRENCY_INFO[entry.currency].short}`,
            color: '#e0be7c', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 1, worldDropId: row.id
          });
        }
      }
    }
  }

  private buildSaveObject(): SaveData {
    const skillGems = {} as Record<SkillId, SupportGemId[]>;
    const skillProgress: Partial<Record<SkillId, SkillProgress>> = {};
    for (const s of SKILL_ORDER) {
      if (this.skillSlots[s]?.gems?.length) skillGems[s] = [...this.skillSlots[s].gems];
      const sp = this.skillProgress[s];
      if (sp && (sp.level > 1 || sp.kills > 0)) skillProgress[s] = { level: sp.level, kills: sp.kills };
    }
    const inVoidWithSnap = this.voidState.inVoidRealm && !!this.returnSnapshot;
    const saveMapId = inVoidWithSnap ? this.returnSnapshot!.world.id : (this.world.id === 'void_sanctum' ? 'verdant_expanse' : this.world.id);
    const saveX = inVoidWithSnap ? Math.round(this.returnSnapshot!.x) : Math.round(this.player.x);
    const saveY = inVoidWithSnap ? Math.round(this.returnSnapshot!.y) : Math.round(this.player.y);
    return {
      characterClass: this.characterClass,
      level: this.level, xp: this.xp, unspentPassives: this.unspentPassives,
      allocatedPassives: Array.from(this.allocatedPassives), equipped: this.equipped,
      inventory: this.inventory, currency: this.currency, gemStash: this.gemStash, gemShards: this.gemShards, skillGems, skillProgress,
      equippedSkills: [...this.equippedSkills],
      equipPreference: this.equipPreference,
      ownedMounts: this.ownedMounts.map((m) => ({ ...m })),
      equippedMountId: this.equippedMountId,
      unlockedMythicSkills: Array.from(this.unlockedMythicSkills),
      summonLevels: this.summonLevels, equippedSummons: this.equippedSummons,
      quests: this.quests,
      questTier: this.questTier,
      totalQuestsCompleted: this.totalQuestsCompleted,
      tierTerritories: Array.from(this.tierTerritories),
      discoveredTerritories: Array.from(this.discoveredTerritories),
      unlockedMaps: Array.from(this.unlockedMaps), defeatedBosses: Array.from(this.defeatedBosses),
      currentMap: saveMapId,
      playerX: saveX,
      playerY: saveY,
      loggedOffInVoid: inVoidWithSnap,
      kills: this.kills
    };
  }

  private applySaveData(d: Partial<SaveData>): MapId {
    if (!this.classLocked && (d.characterClass === 'damage_dealer' || d.characterClass === 'support')) {
      this.characterClass = d.characterClass;
      this.classLocked = true;
    }
    this.level = d.level || 1;
    this.xp = d.xp || 0;
    this.unspentPassives = d.unspentPassives ?? 0;
    this.allocatedPassives = new Set(d.allocatedPassives?.length ? d.allocatedPassives : ['origin']);
    this.equipped = d.equipped || createStarterGear(this.characterClass);
    this.inventory = d.inventory || [];
    this.currency = {
      transmutation: d.currency?.transmutation ?? 2,
      alchemy: d.currency?.alchemy ?? 1,
      chaos: d.currency?.chaos ?? 1,
      void_shard: d.currency?.void_shard ?? 0,
      crypton: d.currency?.crypton ?? 0
    };
    this.ownedMounts = Array.isArray(d.ownedMounts) ? d.ownedMounts.map((m) => ({ ...m })) : [];
    this.equippedMountId = d.equippedMountId && this.ownedMounts.some((m) => m.id === d.equippedMountId)
      ? d.equippedMountId
      : (this.ownedMounts[0]?.id ?? null);
    this.unlockedMythicSkills = new Set(Array.isArray(d.unlockedMythicSkills) ? d.unlockedMythicSkills : []);
    this.isMounted = false;
    this.dragonBreathState = null;
    this.gemStash = d.gemStash || [];
    this.gemShards = Math.max(0, Math.floor(d.gemShards ?? 0));
    for (const s of SKILL_ORDER) {
      this.skillSlots[s] = { id: s, cooldown: 0, gems: d.skillGems?.[s] ? [...d.skillGems[s]] : [] };
      const savedP = d.skillProgress?.[s];
      this.skillProgress[s] = {
        level: Math.max(1, Math.min(SKILL_MAX_LEVEL, savedP?.level ?? 1)),
        kills: Math.max(0, savedP?.kills ?? 0)
      };
    }
    if (d.equippedSkills?.length === 5 && d.equippedSkills.every((sid) => !!SKILLS[sid])) {
      this.equippedSkills = [...d.equippedSkills];
    } else {
      this.equippedSkills = getDefaultSkillsForClass(this.characterClass);
    }
    this.equipPreference = d.equipPreference && ['auto', 'dps', 'tank', 'elemental', 'speed_mf', 'support'].includes(d.equipPreference)
      ? d.equipPreference
      : (this.characterClass === 'support' ? 'support' : 'auto');
    this.summonLevels = d.summonLevels || {};
    this.equippedSummons = d.equippedSummons?.length === 4 ? [...d.equippedSummons] : [null, null, null, null];
    this.quests = d.quests || {};
    this.questTier = Math.max(1, Math.floor(d.questTier ?? 1));
    this.totalQuestsCompleted = Math.max(0, Math.floor(d.totalQuestsCompleted ?? 0));
    this.tierTerritories = new Set(d.tierTerritories || []);
    this.initQuests();
    this.discoveredTerritories = new Set(d.discoveredTerritories || []);
    const mergedUnlocked = new Set<MapId>(DEFAULT_UNLOCKED_MAPS);
    (d.unlockedMaps || []).forEach((m) => mergedUnlocked.add(m));
    this.unlockedMaps = mergedUnlocked;
    this.defeatedBosses = new Set(d.defeatedBosses || []);
    this.kills = d.kills || 0;
    this.recomputeStats();
    const resumeMap: MapId = d.currentMap && MAPS[d.currentMap] && d.currentMap !== 'void_sanctum' ? d.currentMap : 'verdant_expanse';
    if (typeof d.playerX === 'number' && typeof d.playerY === 'number' && Number.isFinite(d.playerX) && Number.isFinite(d.playerY)) {
      this.pendingResumePos = { mapId: resumeMap, x: d.playerX, y: d.playerY, fromVoid: !!d.loggedOffInVoid };
    } else {
      this.pendingResumePos = null;
    }
    return resumeMap;
  }

  hasSave(): boolean {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  saveGame() {
    const data = this.buildSaveObject();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
    if (this.isAuthenticated && this.net.userId) {
      pushCloudSave(this.net.userId, this.net.username, data, this.tradeBanRemainingSec, this.tradeCancelCount).catch(() => {});
    }
  }

  loadSave(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      this.applySaveData(JSON.parse(raw) as SaveData);
      return true;
    } catch { return false; }
  }

  resetNewGame() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    this.level = 1;
    this.xp = 0;
    this.unspentPassives = 3;
    this.allocatedPassives = new Set(['origin']);
    this.equipped = createStarterGear(this.characterClass);
    this.inventory = [];
    this.currency = { transmutation: 3, alchemy: 1, chaos: 2, void_shard: 0, crypton: 0 };
    this.ownedMounts = [];
    this.equippedMountId = null;
    this.unlockedMythicSkills.clear();
    this.isMounted = false;
    this.dragonBreathState = null;
    this.gemStash = ['gmp', 'added_fire', 'fork'];
    this.gemShards = 0;
    this.equippedSkills = getDefaultSkillsForClass(this.characterClass);
    this.equipPreference = this.characterClass === 'support' ? 'support' : 'auto';
    this.player.shield = 0; this.player.maxShield = 0; this.player.shieldTimer = 0;
    this.skillSlots = Object.fromEntries(
      SKILL_ORDER.map((id) => [
        id,
        {
          id,
          cooldown: 0,
          gems:
            id === 'split_arrow' ? ['gmp']
            : id === 'arc_shot' ? ['chain']
            : id === 'rain_of_arrows' ? ['added_fire']
            : []
        }
      ])
    );
    this.groundZones = [];
    this.summonLevels = {};
    this.equippedSummons = [null, null, null, null];
    this.summonUnits = [];
    this.quests = {};
    this.questTier = 1;
    this.totalQuestsCompleted = 0;
    this.tierTerritories = new Set();
    this.initQuests();
    this.discoveredTerritories = new Set();
    this.voidState = {
      nextSpawnTimer: [600, 900, 1200][Math.floor(Math.random() * 3)],
      activePortal: null,
      inVoidRealm: false,
      voidReturnTimer: 0
    };
    this.returnSnapshot = null;
    this.unlockedMaps = new Set(DEFAULT_UNLOCKED_MAPS);
    this.defeatedBosses = new Set();
    this.kills = 0;
    this.vaalSouls = 40;
    this.net.clearSessionRelations();
    this.sessionShardStates.clear();
    this.recomputeStats();
    this.travelToMap('verdant_expanse', false, { forceReload: true, isRelogin: true });
  }

  startGame() {
    this.audio.unlock();
    this.started = true;
    this.dead = false;
    this.pvpProtectTimer = 5.0;
    this.announceTerritory(getTerritoryAt(this.world, this.player.x, this.player.y));
    this.onStateChange();
  }

  setMobileMode(enabled: boolean) {
    this.mobileMode = enabled;
    if (enabled && Math.abs(this.targetZoom - 1.0) < 0.01) {
      this.targetZoom = 0.88; // ~14% wider viewport on phones for clearer gameplay visibility
    }
    this.net.setMeta(enabled ? 'mobile' : 'pc', this.characterClass);
    if (!this.soloServerMode && this.net.online) {
      this.net.updateServerPresence(this.world.id, this.level);
    }
    if (!enabled) {
      this.mobileAimTarget = null;
      this.mobileHoldFire = false;
    }
  }

  setMobileHoldFire(active: boolean) {
    this.mobileHoldFire = active;
    if (active) this.registerPlayerActivity();
  }

  setTouchMove(x: number, y: number) {
    this.mobileMode = true;
    this.touchMoveVec.x = x;
    this.touchMoveVec.y = y;
    const len = Math.hypot(x, y);
    if (len > 0.12) {
      this.lastMoveDir.x = x / len;
      this.lastMoveDir.y = y / len;
    }
    if (x !== 0 || y !== 0) this.registerPlayerActivity();
  }

  triggerResize() {
    this.handleResize();
  }

  private updateMobileAim() {
    // Respect manual touch-aim drag on canvas first (independent of movement joystick!)
    if (this.mobileTouchAimTimer > 0) {
      const dx = this.mouse.wx - this.player.x;
      const dy = this.mouse.wy - (this.player.y - 6);
      if (Math.hypot(dx, dy) > 4) {
        this.mobileAimAngle = Math.atan2(dy, dx);
        this.mobileAimTarget = { x: this.mouse.wx, y: this.mouse.wy, dist: Math.hypot(dx, dy), isThreat: true };
        if (Math.abs(dx) > Math.abs(dy)) this.player.facing = dx < 0 ? 1 : 2;
        else this.player.facing = dy < 0 ? 3 : 0;
        return;
      }
    }

    const lockRange = this.mobileAimTarget?.isThreat ? 260 : 235;
    // Target retention hysteresis: keep current locked enemy unless another is > 32px closer
    // (prevents enemies behind the player from causing repeated erratic orientation flips!)
    let currentTarget: { x: number; y: number; dist: number; id: number } | null = null;
    if (this.mobileLockedEnemyId !== null) {
      const locked = this.world.enemies.find((e) => e.id === this.mobileLockedEnemyId);
      if (locked && !locked.dead && !(locked.stealthCloak && !locked.ghostAlerted)) {
        const d = Math.hypot(locked.x - this.player.x, locked.y - this.player.y);
        if (d <= lockRange + 28) {
          currentTarget = { x: locked.x, y: locked.y - 6, dist: d, id: locked.id };
        }
      }
      if (!currentTarget) this.mobileLockedEnemyId = null;
    }

    let bestD = lockRange;
    let bestX = 0;
    let bestY = 0;
    let bestEnemyId: number | undefined = undefined;
    let found = false;

    // 1. Closest living enemy (skip unalerted cloaked Night-Stalkers)
    for (const e of this.world.enemies) {
      if (e.dead || (e.stealthCloak && !e.ghostAlerted)) continue;
      const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (d < bestD) { bestD = d; bestX = e.x; bestY = e.y - 6; bestEnemyId = e.id; found = true; }
    }
    if (currentTarget && (!found || currentTarget.dist <= bestD + 32)) {
      bestD = currentTarget.dist;
      bestX = currentTarget.x;
      bestY = currentTarget.y;
      bestEnemyId = currentTarget.id;
      found = true;
    }
    // 2. Closest flagged PvP enemy player
    if (this.net.online) {
      for (const rp of this.net.remotePlayers.values()) {
        if (!rp.alive || rp.pvpProtected || !this.net.isEnemyTarget(rp.id)) continue;
        const d = Math.hypot(rp.x - this.player.x, rp.y - this.player.y);
        if (d < bestD) { bestD = d; bestX = rp.x; bestY = rp.y - 6; bestEnemyId = undefined; found = true; }
      }
    }
    // 3. Active AFK ambush monster if attacking
    if (this.afkEvent && this.afkEvent.phase === 'attack') {
      const ax = this.afkEvent.x;
      const ay = this.afkEvent.y - 8;
      const d = Math.hypot(ax - this.player.x, ay - this.player.y);
      if (d < bestD) { bestD = d; bestX = ax; bestY = ay; bestEnemyId = undefined; found = true; }
    }

    if (found) {
      this.mobileLockedEnemyId = bestEnemyId ?? null;
      this.mobileAimTarget = { x: bestX, y: bestY, dist: bestD, isThreat: true, enemyId: bestEnemyId };
      this.mobileAimAngle = Math.atan2(bestY - (this.player.y - 6), bestX - this.player.x);
      this.mouse.wx = bestX;
      this.mouse.wy = bestY;
      // Keep hero pointing at the locked threat even while kiting / moving!
      const dx = bestX - this.player.x;
      const dy = bestY - (this.player.y - 6);
      if (Math.abs(dx) > Math.abs(dy)) this.player.facing = dx < 0 ? 1 : 2;
      else this.player.facing = dy < 0 ? 3 : 0;
    } else {
      this.mobileLockedEnemyId = null;
      this.mobileAimTarget = null;
      this.mobileAimAngle = Math.atan2(this.lastMoveDir.y, this.lastMoveDir.x);
      this.mouse.wx = this.player.x + Math.cos(this.mobileAimAngle) * 110;
      this.mouse.wy = this.player.y - 6 + Math.sin(this.mobileAimAngle) * 110;
    }
  }

  /**
   * Shared authoritative 360° aiming calculation used by hero animation, weapon sockets,
   * projectile spawning, spell casting, mobile targeting, and multiplayer replication.
   */
  getAuthoritativeAim(withBlindJitter = false): { angle: number; worldX: number; worldY: number; active: boolean } {
    if (!this.mobileMode) {
      // Keep world cursor synchronized with camera motion even when the mouse stays stationary while running WASD!
      this.mouse.wx = this.mouse.sx + this.camX;
      this.mouse.wy = this.mouse.sy + this.camY;
    }
    const worldX = this.mouse.wx;
    const worldY = this.mouse.wy;
    const dx = worldX - this.player.x;
    const dy = worldY - (this.player.y - 6);
    const hasDelta = dx * dx + dy * dy > 1;
    let angle = this.mobileMode
      ? this.mobileAimAngle
      : (hasDelta ? Math.atan2(dy, dx) : this.playerAimAngle);
    if (withBlindJitter && this.playerDebuffs.blindness > 0) {
      angle += (Math.random() - 0.5) * 0.28;
    }
    const active =
      this.aimEngageTimer > 0 ||
      this.mouse.downL ||
      this.mouse.downR ||
      this.castPoseTimer > 0 ||
      (this.mobileMode && (this.mobileHoldFire || !!this.mobileAimTarget?.isThreat || this.mobileTouchAimTimer > 0));
    this.playerAimAngle = angle;
    this.playerAimWorldX = worldX;
    this.playerAimWorldY = worldY;
    return { angle, worldX, worldY, active };
  }

  /**
   * Synchronously align hero rig to aimAngle, sample animated weapon socket (zero 1-frame lag),
   * and return exact projectile spawn origin + convergent flight angle to the intended target.
   */
  private getProjectileLaunch(
    aimAngle: number,
    targetX: number,
    targetY: number,
    spreadOffset = 0,
    castAnim: 'attack_1' | 'attack_2' | 'cast' = 'attack_1'
  ): { x: number; y: number; angle: number } {
    const sock = this.threeEnemies.syncHeroAimImmediate(
      'local_player',
      this.playerMoveAngle,
      aimAngle,
      true,
      this.playerGroundSpeed > 4,
      castAnim
    );
    const originX = sock ? this.player.x + sock.dx : this.player.x + Math.cos(aimAngle) * 10;
    const originY = sock ? this.player.y + 2 + sock.dy : this.player.y - 6 + Math.sin(aimAngle) * 8;
    const dtx = targetX - originX;
    const dty = targetY - originY;
    // Converge directly onto the target point when > 24px away so socket height never causes misses!
    const baseAngle =
      this.playerDebuffs.blindness <= 0 && dtx * dtx + dty * dty > 576
        ? Math.atan2(dty, dtx)
        : aimAngle;
    return { x: originX, y: originY, angle: baseAngle + spreadOffset };
  }

  adjustZoomBy(delta: number) {
    this.targetZoom = Math.max(0.65, Math.min(2.0, +(this.targetZoom + delta).toFixed(2)));
    this.zoomDisplayTimer = 1.6;
  }

  respondSocialRequest(reqId: string, accepted: boolean) {
    const idx = this.pendingRequests.findIndex((r) => r.id === reqId);
    if (idx === -1) return;
    const [req] = this.pendingRequests.splice(idx, 1);
    this.net.respondRequest(req, accepted);
    this.onRequestsChange([...this.pendingRequests]);
  }

  // ================= Trading System & Punishment =================
  private syncTradeOffer() {
    if (!this.activeTrade) return;
    if (this.activeTrade.myOffer.agreed && this.activeTrade.theirOffer.agreed) {
      this.activeTrade.status = 'countdown';
      this.activeTrade.countdown = 3.0;
    } else {
      this.activeTrade.status = 'open';
      this.activeTrade.countdown = null;
    }
    this.net.broadcastTradeUpdate(this.activeTrade.partnerId, this.activeTrade.tradeId, this.activeTrade.myOffer);
    this.onTradeChange({ ...this.activeTrade });
  }

  tradeAddItem(itemId: string) {
    if (!this.activeTrade || this.activeTrade.status === 'countdown') return;
    const it = this.inventory.find((i) => i.id === itemId);
    if (!it || this.activeTrade.myOffer.items.some((x) => x.id === itemId)) return;
    this.activeTrade.myOffer.items.push(it);
    this.activeTrade.myOffer.agreed = false;
    this.syncTradeOffer();
  }

  tradeRemoveItem(itemId: string) {
    if (!this.activeTrade || this.activeTrade.status === 'countdown') return;
    this.activeTrade.myOffer.items = this.activeTrade.myOffer.items.filter((x) => x.id !== itemId);
    this.activeTrade.myOffer.agreed = false;
    this.syncTradeOffer();
  }

  tradeSetCurrency(curr: CurrencyType, amount: number) {
    if (!this.activeTrade || this.activeTrade.status === 'countdown') return;
    const max = this.currency[curr] || 0;
    this.activeTrade.myOffer.currency[curr] = Math.max(0, Math.min(max, Math.floor(amount || 0)));
    this.activeTrade.myOffer.agreed = false;
    this.syncTradeOffer();
  }

  tradeToggleAgree() {
    if (!this.activeTrade) return;
    this.activeTrade.myOffer.agreed = !this.activeTrade.myOffer.agreed;
    this.syncTradeOffer();
  }

  tradeCancel() {
    if (!this.activeTrade) return;
    const duringCountdown = this.activeTrade.status === 'countdown';
    this.net.broadcastTradeCancel(this.activeTrade.partnerId, this.activeTrade.tradeId, duringCountdown);
    this.activeTrade = null;
    this.onTradeChange(null);

    if (duringCountdown) {
      this.tradeCancelCount += 1;
      if (this.tradeCancelCount >= 5) {
        this.tradeBanRemainingSec = 1800; // 30 minutes persisted in cloud (only ticks down while playing!)
        this.onToast('TRADE BANNED 30m: Cancelled mid-countdown 5 times!', 'unique');
      } else {
        this.tradeBanRemainingSec = Math.max(this.tradeBanRemainingSec, 60); // 1 minute timeout
        this.onToast(`Trade Timeout (1m): Cancelled during countdown (${this.tradeCancelCount}/5 before 30m ban).`, 'unique');
      }
      this.saveGame();
    } else {
      this.onToast('Trade cancelled.');
    }
  }

  private completeTrade() {
    if (!this.activeTrade) return;
    const t = this.activeTrade;
    // Remove my offered items, mounts & currency
    const offeredIds = new Set(t.myOffer.items.map((x) => x.id));
    this.inventory = this.inventory.filter((it) => !offeredIds.has(it.id));
    const offeredMountIds = new Set((t.myOffer.mounts ?? []).map((m) => m.id));
    if (offeredMountIds.size > 0) {
      if (this.equippedMountId && offeredMountIds.has(this.equippedMountId)) {
        this.isMounted = false;
        this.dragonBreathState = null;
        this.equippedMountId = null;
      }
      this.ownedMounts = this.ownedMounts.filter((m) => !offeredMountIds.has(m.id));
    }
    (['transmutation', 'alchemy', 'chaos', 'void_shard', 'crypton'] as CurrencyType[]).forEach((c) => {
      this.currency[c] = Math.max(0, (this.currency[c] || 0) - (t.myOffer.currency[c] || 0));
      this.currency[c] += t.theirOffer.currency[c] || 0;
    });
    // Receive their offered items & mounts
    for (const it of t.theirOffer.items) this.inventory.push(it);
    for (const m of t.theirOffer.mounts ?? []) {
      this.ownedMounts.push({ ...m });
      if (!this.equippedMountId) this.equippedMountId = m.id;
    }
    this.activeTrade = null;
    this.tradeSuccessTimer = 1.0;
    this.recomputeStats();
    this.onTradeChange(null);
    this.onTradeSuccess();
    this.audio.playLoot('unique');
    this.saveGame();
    this.onStateChange();
  }

  tradeAddMount(mountId: string) {
    if (!this.activeTrade || this.activeTrade.status === 'countdown') return;
    const m = this.ownedMounts.find((x) => x.id === mountId);
    if (!m) return;
    if (!this.activeTrade.myOffer.mounts) this.activeTrade.myOffer.mounts = [];
    if (this.activeTrade.myOffer.mounts.some((x) => x.id === mountId)) return;
    if (this.equippedMountId === mountId && this.isMounted) {
      this.isMounted = false;
      this.dragonBreathState = null;
    }
    this.activeTrade.myOffer.mounts.push({ ...m });
    this.activeTrade.myOffer.agreed = false;
    this.syncTradeOffer();
  }

  tradeRemoveMount(mountId: string) {
    if (!this.activeTrade || this.activeTrade.status === 'countdown') return;
    this.activeTrade.myOffer.mounts = (this.activeTrade.myOffer.mounts ?? []).filter((x) => x.id !== mountId);
    this.activeTrade.myOffer.agreed = false;
    this.syncTradeOffer();
  }

  // ================= Ridable Dragons & Mythical Crypton Shop =================
  getEquippedMount(): MountItem | null {
    if (!this.equippedMountId) return null;
    return this.ownedMounts.find((m) => m.id === this.equippedMountId) ?? null;
  }

  equipMount(mountId: string) {
    const m = this.ownedMounts.find((x) => x.id === mountId);
    if (!m) return;
    this.equippedMountId = m.id;
    this.audio.warmDragonSfx(m.dragonId);
    this.recomputeStats();
    this.audio.playClick();
    this.onToast(`Equipped ${m.name} (Lv.${m.level}) in Mount Slot! Press [H] or 🐉 to fly.`, 'level');
    this.saveGame();
    this.onStateChange();
  }

  private ensureSafeDismountPosition() {
    const ts = this.world.tileSize;
    const isClear = (wx: number, wy: number) => {
      if (!isTileWalkable(this.world, Math.floor(wx / ts), Math.floor(wy / ts), false)) return false;
      for (const p of this.propGrid.query(this.world.props, wx - 48, wy - 48, wx + 48, wy + 48)) {
        if (!p.solid) continue;
        if (Math.abs(p.x - wx) > 48 || Math.abs(p.y - wy) > 48) continue;
        if (Math.hypot(p.x - wx, p.y - wy) < p.radius + 5) return false;
      }
      return true;
    };
    if (isClear(this.player.x, this.player.y)) return;
    const tx = Math.floor(this.player.x / ts);
    const ty = Math.floor(this.player.y / ts);
    for (let r = 1; r <= 28; r++) {
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const ntx = tx + Math.round(Math.cos(ang) * r);
        const nty = ty + Math.round(Math.sin(ang) * r);
        const wx = ntx * ts + 8;
        const wy = nty * ts + 8;
        if (isClear(wx, wy)) {
          this.player.x = wx;
          this.player.y = wy;
          return;
        }
      }
    }
    this.player.x = this.world.spawnX;
    this.player.y = this.world.spawnY;
  }

  unequipMount() {
    if (!this.equippedMountId) return;
    const wasMounted = this.isMounted;
    this.isMounted = false;
    this.dragonBreathState = null;
    this.equippedMountId = null;
    if (wasMounted) {
      this.ensureSafeDismountPosition();
      this.flushDragonPos(true);
    }
    this.recomputeStats();
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  toggleMount() {
    if (this.dead || !this.started) return;
    const m = this.getEquippedMount();
    if (!m) {
      this.onToast('No Dragon equipped! Visit the Mythical Shop [P] to acquire a flying dragon with Crypton.', 'rare');
      return;
    }
    this.isMounted = !this.isMounted;
    this.dragonBreathState = null;
    this.audio.fadeOutDragonSkillSfx('local_breath', 0.42);
    this.recomputeStats();
    if (this.isMounted) {
      this.breakInvisibility('mounted dragon');
      this.quicksandSinkTimer = 0;
      this.quicksandLastWarnSec = 0;
      this.biomeSlowMult = 1;
      const ds = getDragonStats(m.dragonId, m.level, this.stats);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(ds.hp * 0.25));
      this.audio.playBossRoar();
      this.burstParticles(this.player.x, this.player.y - 10, DRAGONS[m.dragonId].glowColor, 26);
      this.addShake(0.22, 2.8);
      this.onToast(`🐉 Mounted ${m.name} (Lv.${m.level})! ${ds.flySpeedMult}× Flight Speed • Flies over all obstacles & water • Ground units cannot hit you!`, 'unique');
    } else {
      this.ensureSafeDismountPosition();
      this.audio.playClick();
      this.onToast(`Dismounted ${m.name}.`);
    }
    this.flushDragonPos(true);
    if (this.isMounted) {
      this.net.broadcastSkillFx({
        fromId: this.net.userId,
        fromName: this.net.username,
        skillId: 'dragon_mount',
        skillName: m.name,
        category: 'support',
        x: this.player.x,
        y: this.player.y,
        color: DRAGONS[m.dragonId].glowColor,
        accentColor: '#fef08a',
        showTag: true,
        dragonId: m.dragonId
      });
    }
    this.onStateChange();
  }

  private flushDragonPos(force = false) {
    const activeMount = this.isMounted ? this.getEquippedMount() : null;
    const breathOn = !!this.dragonBreathState?.active;
    const breathAng = this.dragonBreathState?.angle ?? 0;
    const faceLeft = breathOn
      ? (Math.abs(Math.cos(breathAng)) > 0.08 ? Math.cos(breathAng) < 0 : this.playerFaceLeft)
      : this.playerFaceLeft;
    const aimActive =
      this.aimEngageTimer > 0 ||
      this.mouse.downL ||
      this.mouse.downR ||
      this.castPoseTimer > 0 ||
      (this.mobileMode && (this.mobileHoldFire || !!this.mobileAimTarget?.isThreat || this.mobileTouchAimTimer > 0));
    this.net.broadcastPos({
      x: this.player.x, y: this.player.y, facing: this.player.facing,
      moving: Math.hypot(this.player.vx, this.player.vy) > 5,
      hp: Math.round(this.player.hp), maxHp: this.player.maxHp,
      mana: Math.round(this.player.mana), maxMana: this.player.maxMana,
      shield: Math.round(this.player.shield),
      level: this.level,
      pvpProtected: this.pvpProtectTimer > 0 || this.isGuiUntargetable, alive: !this.dead,
      mountedDragonId: activeMount?.dragonId ?? null,
      mountLevel: activeMount?.level ?? 1,
      moveAngle: +this.playerMoveAngle.toFixed(2),
      aimAngle: +this.playerAimAngle.toFixed(2),
      aimActive,
      castAnim: this.castPoseTimer > 0 ? this.castAnimState : null,
      faceLeft,
      dragonBreathing: breathOn,
      dragonBreathAngle: breathAng,
      dragonTailWhip: this.dragonTailWhipTimer
    }, force);
  }

  buyDragon(dragonId: DragonId): boolean {
    const def = DRAGONS[dragonId];
    if ((this.currency.crypton ?? 0) < def.priceCrypton) {
      this.onToast(`Need ${def.priceCrypton} Crypton (${this.currency.crypton ?? 0}/${def.priceCrypton})! Slay Ultra Mythical Bosses (100% 50–200 drop).`, 'unique');
      return false;
    }
    this.currency.crypton -= def.priceCrypton;
    const item = makeMountItem(dragonId, 1);
    this.ownedMounts.push(item);
    if (!this.equippedMountId) this.equippedMountId = item.id;
    this.audio.playLevelUp();
    this.burstParticles(this.player.x, this.player.y - 10, def.glowColor, 28);
    this.onToast(`🔥 Acquired ${def.name}! Press [H] or 🐉 to mount & fly! (Tradable • Cannot drop on death)`, 'unique');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  upgradeDragon(mountId: string): boolean {
    const m = this.ownedMounts.find((x) => x.id === mountId);
    if (!m) return false;
    const def = DRAGONS[m.dragonId];
    if (m.level >= def.maxLevel) {
      this.onToast(`${m.name} is already MAX Level (${def.maxLevel})!`, 'level');
      return false;
    }
    const { upgradeCost } = getDragonStats(m.dragonId, m.level, this.stats);
    if ((this.currency.crypton ?? 0) < upgradeCost) {
      this.onToast(`Need ${upgradeCost} Crypton to level ${m.name} to Lv.${m.level + 1}.`, 'unique');
      return false;
    }
    this.currency.crypton -= upgradeCost;
    m.level += 1;
    this.recomputeStats();
    this.audio.playLevelUp();
    const st = getDragonStats(m.dragonId, m.level, this.stats);
    this.onToast(`★ ${m.name} leveled up to Lv.${m.level}/10! (HP ${st.hp} • ATK ${st.atk})`, 'unique');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  buyMythicSkill(skillId: SkillId): boolean {
    const def = SKILLS[skillId];
    if (!def || !def.mythicShopCost) return false;
    if (this.unlockedMythicSkills.has(skillId)) {
      this.onToast(`${def.name} is already unlocked!`, 'level');
      return false;
    }
    if ((this.currency.crypton ?? 0) < def.mythicShopCost) {
      this.onToast(`Need ${def.mythicShopCost} Crypton to unlock ${def.name}.`, 'unique');
      return false;
    }
    this.currency.crypton -= def.mythicShopCost;
    this.unlockedMythicSkills.add(skillId);
    this.audio.playLevelUp();
    this.onToast(`✦ Unlocked Mythical Skill: ${def.name}! Equip it in Skills [G].`, 'unique');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  buyMythicGear(gearId: string): boolean {
    const def = MYTHICAL_GEAR_CATALOG.find((g) => g.id === gearId);
    if (!def) return false;
    if ((this.currency.crypton ?? 0) < def.priceCrypton) {
      this.onToast(`Need ${def.priceCrypton} Crypton to buy ${def.name}.`, 'unique');
      return false;
    }
    const item = createMythicShopItem(gearId, Math.max(15, this.level), this.characterClass);
    if (!item) return false;
    this.currency.crypton -= def.priceCrypton;
    this.inventory.push(item);
    this.audio.playLoot('unique');
    this.onToast(`🔥 Purchased Mythic Gear: ${item.name}! Check your Backpack [B].`, 'unique');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  // ================= PvP & Inventory Drop Penalty Helpers =================
  private dropInventoryPercentage(pct: number, reason: string, persistToWorldDrops = false): WorldDropPayloadItem[] {
    const droppedPayload: WorldDropPayloadItem[] = [];
    // Unstackable items
    const itemDropCount = Math.floor(this.inventory.length * pct);
    for (let i = 0; i < itemDropCount && this.inventory.length > 0; i++) {
      const idx = Math.floor(Math.random() * this.inventory.length);
      const [item] = this.inventory.splice(idx, 1);
      droppedPayload.push({ kind: 'item', item });
      if (!persistToWorldDrops) {
        this.groundLoot.push({
          id: this.nextEntityId++, kind: 'item',
          x: this.player.x + (Math.random() - 0.5) * 26, y: this.player.y + (Math.random() - 0.5) * 20,
          z: 5, vz: 60, vx: 0, vy: 0, item, label: item.name,
          color: item.rarity === 'unique' ? '#ef7f32' : item.rarity === 'rare' ? '#f5d76e' : '#e2e8f0',
          beamColor: '#ef4444', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
        });
      }
    }
    // Stackable currency
    (['transmutation', 'alchemy', 'chaos', 'void_shard'] as CurrencyType[]).forEach((c) => {
      const dropAmt = Math.floor((this.currency[c] || 0) * pct);
      if (dropAmt > 0) {
        this.currency[c] -= dropAmt;
        droppedPayload.push({ kind: 'currency', currency: c, amount: dropAmt });
        if (!persistToWorldDrops) {
          this.groundLoot.push({
            id: this.nextEntityId++, kind: 'currency',
            x: this.player.x + (Math.random() - 0.5) * 26, y: this.player.y + (Math.random() - 0.5) * 20,
            z: 5, vz: 60, vx: 0, vy: 0, currency: c, amount: dropAmt,
            label: `${dropAmt}× ${CURRENCY_INFO[c].short}`, color: '#e0be7c', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
          });
        }
      }
    });
    if (droppedPayload.length > 0) {
      this.onToast(`Dropped ${Math.round(pct * 100)}% of inventory (${reason}).`, 'unique');
    }
    return droppedPayload;
  }

  private handleIncomingBossHit(bossName: string, damage: number, affliction?: PlayerAfflictionPayload) {
    if (this.dead || this.pvpProtectTimer > 0 || this.isGuiUntargetable) return;
    void bossName;
    this.damagePlayer(damage);
    if (affliction) this.applyPlayerAffliction(affliction);
  }

  private remoteHitKey(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = ((h << 5) - h + id.charCodeAt(i)) | 0;
    return -(Math.abs(h) % 1000000) - 2;
  }

  private isAreaAuthority(x: number, y: number, range = 380): boolean {
    const myId = this.net.userId || 'local';
    const ids: string[] = [];
    if (!this.dead && !this.isGuiUntargetable && Math.hypot(this.player.x - x, this.player.y - y) <= range) {
      ids.push(myId);
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.alive && !rp.pvpProtected && Math.hypot(rp.x - x, rp.y - y) <= range) {
        ids.push(rp.id);
      }
    }
    if (ids.length === 0) return false;
    ids.sort();
    return ids[0] === myId;
  }

  private getBossCombatTargets(e: Enemy) {
    const myId = this.net.userId || 'local';
    const maxR = e.aggroRange + 40;
    const targets: { id: string; isLocal: boolean; x: number; y: number; vx: number; vy: number; dist: number }[] = [];
    if (!this.dead && !this.isGuiUntargetable && this.pvpProtectTimer <= 0) {
      const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (dist <= maxR) {
        targets.push({ id: myId, isLocal: true, x: this.player.x, y: this.player.y, vx: this.player.vx, vy: this.player.vy, dist });
      }
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (!rp.alive || rp.pvpProtected) continue;
      const dist = Math.hypot(rp.x - e.x, rp.y - e.y);
      if (dist <= maxR) {
        targets.push({ id: rp.id, isLocal: false, x: rp.x, y: rp.y, vx: 0, vy: 0, dist });
      }
    }
    targets.sort((a, b) => a.dist - b.dist);
    const authorityId = targets.length > 0 ? targets.map((t) => t.id).sort()[0] : '';
    const isAuthority = authorityId === myId;
    if (targets.length === 0) {
      return { targets, tied: targets, primary: null, isEqualRange: false, isAuthority };
    }
    const closest = targets[0];
    const tied = targets.filter((t) => Math.abs(t.dist - closest.dist) <= 26);
    const isEqualRange = tied.length >= 2;
    const primary = isEqualRange ? tied[Math.floor(Math.random() * tied.length)] : closest;
    return { targets, tied, primary, isEqualRange, isAuthority };
  }

  private applyBossHitToTarget(
    t: { id: string; isLocal: boolean; x: number; y: number },
    bossName: string,
    damage: number,
    isAuthority: boolean,
    affliction?: PlayerAfflictionPayload
  ) {
    if (t.isLocal) {
      this.damagePlayer(damage);
      if (affliction) this.applyPlayerAffliction(affliction);
    } else {
      const rp = this.net.remotePlayers.get(t.id);
      if (rp) rp.hitFlash = 0.16;
      this.burstParticles(t.x, t.y - 6, '#ff6666', 6);
      if (isAuthority) {
        this.net.broadcastBossHit(t.id, bossName, damage, affliction);
      }
    }
  }

  private handleIncomingPvpHit(fromId: string, fromName: string, dmg: number, mutual: boolean) {
    if (this.dead || this.pvpProtectTimer > 0 || this.isGuiUntargetable) return;
    if (this.net.allies.has(fromId)) return; // Allies can never hurt each other
    const p = this.net.remotePlayers.get(fromId);
    if (this.net.teamId && p?.teamId === this.net.teamId) return; // Teammates never hurt each other

    this.inPvpCombatTimer = 15; // Mid-fight combat-log timer!
    this.player.hp -= dmg;
    this.player.hitFlash = 0.16;
    this.spawnFloat(this.player.x, this.player.y - 20, `-${dmg} PvP`, '#ff4d6d', 1.1);
    this.burstParticles(this.player.x, this.player.y - 6, '#ff3355', 6);
    this.audio.playHit(true);

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.dead = true;
      this.inPvpCombatTimer = 0;
      const pct = mutual ? 0.15 : 0.10; // 10% one-way flag, 15% mutual flag!
      this.dropInventoryPercentage(pct, mutual ? 'Mutual PvP Defeat' : `Slain by ${fromName}`);
      this.net.broadcastDeathUnflag();
      this.onDeath(Math.round(this.xp * 0.1));
      this.xp = Math.max(0, Math.round(this.xp * 0.9));
      this.saveGame();
    }
  }

  canPickupLoot(l: GroundLoot): { ok: boolean; reason?: string } {
    const now = Date.now();
    if (!l.protectedUntil || now >= l.protectedUntil) return { ok: true };
    const leftSec = Math.ceil((l.protectedUntil - now) / 1000);
    if (l.isBossDrop) {
      // Boss drops: shared across ALL members of the killing team! Foreign players blocked!
      const isMyTeam =
        l.ownerId === this.net.userId ||
        (!!l.ownerTeamId && l.ownerTeamId === this.net.teamId);
      if (isMyTeam) return { ok: true };
      return { ok: false, reason: `Team Protected (${leftSec}s)` };
    }
    // Normal mob drops: teammates blocked for 10s; foreign players CAN take immediately!
    const isTeammate =
      l.ownerId !== this.net.userId &&
      !!l.ownerTeamId &&
      l.ownerTeamId === this.net.teamId;
    if (isTeammate) {
      return { ok: false, reason: `${l.ownerName}'s Loot (${leftSec}s)` };
    }
    return { ok: true };
  }

  xpNeededForLevel(lv: number): number {
    if (lv >= PLAYER_MAX_LEVEL) return 999999999;
    // Smooth polynomial curve designed for Lv.1–1000 (rewarding progression without exponential blowup)
    const base = 80 + (lv - 1) * 65 + Math.pow(lv - 1, 1.38) * 18;
    return Math.round(base / 0.3);
  }

  recomputeStats() {
    const prevMaxHp = this.player.maxHp || 100;
    const prevMaxMana = this.player.maxMana || 60;
    const isSup = this.characterClass === 'support';
    // Soft-cap base level scaling after Lv.100 (0.5x rate) so Lv.1000 feels strong yet fair vs bosses & threats
    const effLv = this.level <= 100 ? this.level - 1 : 99 + (this.level - 100) * 0.5;
    const s: ComputedStats = {
      maxHp: Math.round(100 + effLv * 4.2),
      maxMana: Math.round((60 + effLv * 1.6) * (isSup ? 1.12 : 1)),
      physDmg: Math.round(8 + effLv * 0.55), fireDmg: 0, coldDmg: 0, lightDmg: isSup ? Math.round(6 + effLv * 0.5) : 0,
      attackSpeed: 0, critChance: 8, moveSpeed: 0, armor: 10, eleResist: 0,
      lifeOnKill: 2, itemRarity: 0, manaRegen: isSup ? 6.5 : 5, lifeRegen: isSup ? 2.5 : 1.5, extraProj: 0,
      aoeScale: isSup ? 6 : 0, cooldownRed: isSup ? 6 : 0, lifeLeech: 0, vaalChargeRate: 0,
      healPower: isSup ? 12 : 0, shieldPower: isSup ? 12 : 0, auraEffect: isSup ? 10 : 0, threatWard: isSup ? 10 : 0,
      mountHp: 0, mountDmg: 0, mountSpeed: 0, mountManaEff: 0, cryptonFind: 0
    };
    for (const item of Object.values(this.equipped)) {
      if (!item) continue;
      s[item.implicit.stat] += item.implicit.value;
      for (const a of item.affixes) s[a.stat] += a.value;
    }
    for (const nid of this.allocatedPassives) {
      const node = PASSIVE_MAP[nid];
      if (!node) continue;
      for (const [k, v] of Object.entries(node.stats)) {
        if (typeof v === 'number') s[k as keyof ComputedStats] += v;
      }
    }
    // Smart balance caps so endgame Lv.1000 / full-tree builds stay challenging against bosses & world threats
    s.aoeScale = Math.min(60, s.aoeScale);
    s.cooldownRed = Math.min(32, s.cooldownRed);
    s.critChance = Math.min(75, s.critChance);
    s.lifeLeech = Math.min(15, s.lifeLeech);
    s.eleResist = Math.min(70, s.eleResist);
    s.attackSpeed = Math.min(140, s.attackSpeed);
    s.moveSpeed = Math.min(85, s.moveSpeed);
    if (this.isMounted) {
      const m = this.getEquippedMount();
      if (m) {
        const ds = getDragonStats(m.dragonId, m.level, s);
        s.maxHp += ds.hp;
      }
    }
    this.stats = s;
    this.player.maxHp = Math.round(s.maxHp);
    this.player.maxMana = Math.round(s.maxMana);
    if (this.player.hp >= prevMaxHp) this.player.hp = this.player.maxHp;
    else this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.max(0, this.player.maxHp - prevMaxHp));
    if (this.player.mana >= prevMaxMana) this.player.mana = this.player.maxMana;
    else this.player.mana = Math.min(this.player.maxMana, this.player.mana);
  }

  // Exact duplicate check for auto-magnet exclusion
  isExactDuplicateInInventory(item: EquipmentItem): boolean {
    const keyOf = (it: EquipmentItem) => {
      const affs = [...it.affixes]
        .map((a) => `${a.stat}:${a.value}`)
        .sort()
        .join('|');
      return `${it.name}|${it.baseName}|${it.rarity}|${it.slot}|${it.implicit.stat}:${it.implicit.value}|${affs}`;
    };
    const target = keyOf(item);
    return this.inventory.some((inv) => keyOf(inv) === target);
  }

  // ================= Void Breach Portal System =================
  private rollNextVoidTimer(): number {
    const choices = [600, 900, 1200]; // 10, 15, or 20 minutes
    return choices[Math.floor(Math.random() * choices.length)];
  }

  triggerVoidBreach(forceCostShards = false): boolean {
    if (this.voidState.inVoidRealm) {
      this.onToast('Already inside the Void Sanctum!', 'void');
      return false;
    }
    if (this.voidState.activePortal) {
      this.onToast('A Void Breach Portal is already active on the minimap!', 'void');
      return false;
    }
    if (forceCostShards) {
      if ((this.currency.void_shard ?? 0) < 100) {
        this.onToast(
          `Requires 100 Void Shards (${this.currency.void_shard ?? 0}/100) — 10% (3–5) from mobs, 25% (10–50) from Bosses.`,
          'void'
        );
        return false;
      }
      this.currency.void_shard -= 100;
    }
    // Find random walkable tile within 160–340px of player
    let px = this.player.x + 96;
    let py = this.player.y;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * 200;
      const tx = Math.floor((this.player.x + Math.cos(a) * dist) / 16);
      const ty = Math.floor((this.player.y + Math.sin(a) * dist) / 16);
      if (isTileWalkable(this.world, tx, ty) && this.world.tiles[ty * this.world.width + tx] !== 'bridge') {
        px = tx * 16 + 8;
        py = ty * 16 + 8;
        break;
      }
    }
    const propId = this.nextEntityId++;
    this.world.props.push({
      id: propId,
      type: 'void_breach_portal',
      x: px,
      y: py,
      solid: false,
      radius: 12,
      variant: 0,
      territory: getTerritoryAt(this.world, px, py),
      glowColor: '#d94fff',
      glowRadius: 88
    });
    this.voidState.activePortal = { x: px, y: py, remaining: 30, propId };
    this.voidState.nextSpawnTimer = this.rollNextVoidTimer();
    this.audio.playVoidRift();
    this.addShake(0.32, 3.2);
    this.burstParticles(px, py - 8, '#d957ff', 28);
    this.onToast('⚡ VOID BREACH OPENED! Check the flashing purple icon on the Minimap! (30s)', 'void');
    this.net.broadcastVoidPortalSpawn(px, py, 30, this.world.id);
    this.onStateChange();
    return true;
  }

  private handleRemoteVoidPortalSpawn(data: { x: number; y: number; remaining: number; sourceMapId: MapId; openedBy: string }) {
    if (this.voidState.inVoidRealm || this.voidState.activePortal) return;
    if (data.sourceMapId !== this.world.id) return;
    const propId = this.nextEntityId++;
    this.world.props.push({
      id: propId,
      type: 'void_breach_portal',
      x: data.x,
      y: data.y,
      solid: false,
      radius: 12,
      variant: 0,
      territory: getTerritoryAt(this.world, data.x, data.y),
      glowColor: '#d94fff',
      glowRadius: 88
    });
    this.voidState.activePortal = { x: data.x, y: data.y, remaining: Math.max(5, data.remaining || 30), propId };
    this.voidState.nextSpawnTimer = this.rollNextVoidTimer();
    this.audio.playVoidRift();
    this.addShake(0.28, 2.8);
    this.burstParticles(data.x, data.y - 8, '#d957ff', 24);
    this.onToast(`⚡ ${data.openedBy} opened a shared VOID BREACH! Check the flashing purple icon on the Minimap!`, 'void');
    this.onStateChange();
  }

  enterVoidSanctum() {
    if (!this.voidState.activePortal || this.voidState.inVoidRealm) return;
    // Remove portal prop from overworld before snapshotting
    this.world.props = this.world.props.filter((p) => p.id !== this.voidState.activePortal!.propId);
    this.returnSnapshot = { world: this.world, x: this.player.x, y: this.player.y };
    this.voidState.activePortal = null;
    this.voidState.inVoidRealm = true;
    this.voidState.voidReturnTimer = 0;

    const sourceMapId = this.world.id;
    const sourceBossLv = MAPS[sourceMapId]?.bossLevel ?? 6;
    // Deterministic Void Sanctum modifier & level so ALL players entering from the same map share the exact same Sanctum!
    const detMod: MapModifier = {
      id: `coop_void_${sourceMapId}`,
      name: `Co-op Void Breach (Lv.${sourceBossLv})`,
      rarity: 'rare',
      packSizeMult: 1.15,
      rarityMult: 1.55,
      monsterDmgMult: 1.12,
      monsterHpMult: 1.22,
      xpMult: 1.45,
      lines: ['Shared Co-op Void Sanctum', 'All players see identical bosses & drops']
    };
    this.clearPlayerDebuffs();
    this.resetAfkState();
    this.world = generateVoidSanctum(getFixedMapSeed('void_sanctum') ^ getFixedMapSeed(sourceMapId), detMod, sourceBossLv + 2, sourceMapId);
    this.projectiles = [];
    this.telegraphs = [];
    this.groundZones = [];
    this.lightningArcs = [];
    this.groundLoot = [];
    this.afterimages = [];
    this.particles = [];
    this.activeBoss = null;
    this.placePlayerAtSpawn();
    this.repositionSummonsNearPlayer();
    this.audio.setScale('phrygian');
    this.audio.setMapAmbience('void_celestial');
    this.audio.playVoidRift();
    this.pvpProtectTimer = 5.0;
    if (!this.soloServerMode && this.net.online) {
      this.net.joinMap('void_sanctum', this.serverShard, false);
      this.net.updateServerPresence('void_sanctum', this.level);
    }
    this.announceTerritory('void_sanctum_arena');
    this.onToast(`PULLED INTO VOID SANCTUM (Map Lv.${sourceBossLv} Scaled)! Defeat Azathul — or use the Cyan Escape Portal behind you to leave.`, 'void');
    this.onStateChange();
  }

  private returnFromVoidSanctum(escaped = false) {
    if (!this.returnSnapshot) {
      this.voidState.inVoidRealm = false;
      this.voidState.voidReturnTimer = 0;
      this.travelToMap('verdant_expanse', true, { forceReload: true });
      return;
    }
    const snap = this.returnSnapshot;
    this.returnSnapshot = null;
    this.voidState.inVoidRealm = false;
    this.voidState.voidReturnTimer = 0;
    this.world = snap.world;
    const safePos = this.findNearestWalkablePos(this.world, snap.x, snap.y);
    this.player.x = safePos.x;
    this.player.y = safePos.y;
    this.pvpProtectTimer = 5.0;
    this.clearPlayerDebuffs();
    this.resetAfkState();
    this.projectiles = [];
    this.telegraphs = [];
    this.groundZones = [];
    this.lightningArcs = [];
    this.groundLoot = [];
    this.afterimages = [];
    this.activeBoss = null;
    this.repositionSummonsNearPlayer();
    this.camX = this.player.x - this.logicalW / 2;
    this.camY = this.player.y - this.logicalH / 2;
    this.audio.setScale(MAPS[this.world.id].musicScale);
    this.audio.setMapAmbience(resolveMapAmbience(MAPS[this.world.id]));
    this.audio.playVoidRift();
    if (!this.soloServerMode && this.net.online) {
      this.net.joinMap(this.world.id, this.serverShard, false);
      this.net.updateServerPresence(this.world.id, this.level);
    }
    this.loadMapWorldDrops(this.world.id);
    this.burstParticles(this.player.x, this.player.y - 8, escaped ? '#38bdf8' : '#c96bff', 24);
    this.announceTerritory(getTerritoryAt(this.world, this.player.x, this.player.y));
    this.onToast(
      escaped ? 'Escaped through the Void Exit Portal — returned safely!' : 'Returned safely from the Void Sanctum!',
      escaped ? 'level' : 'unique'
    );
    this.saveGame();
    this.onStateChange();
  }

  private repositionSummonsNearPlayer() {
    this.summonUnits.forEach((u, i) => {
      const a = (i / Math.max(1, this.summonUnits.length)) * Math.PI * 2;
      u.x = this.player.x + Math.cos(a) * 20;
      u.y = this.player.y + Math.sin(a) * 20;
    });
  }

  travelToMap(mapId: MapId, announce = true, opts?: { forceReload?: boolean; isRelogin?: boolean; skipNetJoin?: boolean }) {
    if (this.voidState.inVoidRealm) {
      this.onToast('Use the Cyan Escape Portal at Sanctum Entry (or defeat Azathul) to leave the Void Sanctum.', 'void');
      return;
    }
    if (mapId === this.world.id && !opts?.forceReload) {
      this.onToast('You are already on this map — maps cannot be regenerated.');
      return;
    }
    if (!opts?.isRelogin) {
      this.sessionShardStates.set(`${this.world.id}:${this.serverShard}`, this.getLocalWorldState());
    }
    this.world = generateWorld(mapId, getFixedMapSeed(mapId), { ...NORMAL_MAP_MOD });
    this.deduplicateMapPortals();
    if (!opts?.isRelogin) {
      const cached = this.sessionShardStates.get(`${mapId}:${this.serverShard}`);
      if (cached) this.applyServerWorldState(cached);
    }
    this.voidState.activePortal = null;
    this.shrineCooldowns.clear();
    this.respawnQueue.clear();
    this.activeUltraBossId = null;
    this.bossesDormant = false;
    this.projectiles = [];
    this.telegraphs = [];
    this.groundZones = [];
    this.lightningArcs = [];
    this.groundLoot = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.particles = [];
    this.activeBoss = null;
    this.placePlayerAtSpawn();
    if (opts?.isRelogin && this.pendingResumePos && this.pendingResumePos.mapId === mapId) {
      const rp = this.pendingResumePos;
      this.pendingResumePos = null;
      const safe = this.findNearestWalkablePos(this.world, rp.x, rp.y);
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.camX = this.player.x - this.logicalW / 2;
      this.camY = this.player.y - this.logicalH / 2;
      this.revealFog();
      if (rp.fromVoid) {
        this.onToast(`Returned to your Void Breach portal location on ${MAPS[mapId].name}.`, 'void');
      } else {
        this.onToast(`Resumed on ${MAPS[mapId].name} where you left off.`, 'level');
      }
    }
    this.repositionSummonsNearPlayer();
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    this.dead = false;
    this.quicksandSinkTimer = 0;
    this.quicksandLastWarnSec = 0;
    this.biomeSlowMult = 1;
    this.lavaBurnTickTimer = 0;
    this.bogTickTimer = 0;
    this.lastHazardEpochCycle.clear();
    this.teammateMapPings.clear();
    this.hoveredTeammateId = null;
    this.audio.fadeOutAllDragonSfx(0.32);
    this.clearPlayerDebuffs();
    this.resetAfkState();
    this.pvpProtectTimer = 5.0; // 5s PvPvE protection entering any map!
    this.seedAmbientParticles();
    this.audio.setScale(MAPS[mapId].musicScale);
    this.audio.setMapAmbience(resolveMapAmbience(MAPS[mapId]));
    this.audio.setBossMusic(null);
    if (!this.soloServerMode && this.net.online && !opts?.skipNetJoin) {
      this.net.joinMap(mapId, this.serverShard, !!opts?.isRelogin);
      this.net.updateServerPresence(mapId, this.level);
      void heartbeatPublicServer(this.net.userId, this.net.username, mapId, this.serverShard, this.mobileMode ? 'mobile' : 'pc', this.characterClass, this.level);
    }
    this.loadMapWorldDrops(mapId);
    const tid = getTerritoryAt(this.world, this.player.x, this.player.y);
    this.lastTerritory = tid;
    this.recordTerritoryDiscovery(tid);
    if (announce) {
      this.announceTerritory(tid);
      const bHaz = getMapBiomeHazards(MAPS[mapId]);
      this.onToast(`Entered ${MAPS[mapId].name} (Server #${this.serverShard}) • Hazards: ${bHaz.themeLabel}`);
    }
    this.saveGame();
    this.onStateChange();
  }

  rollNextModifier(rarity: 'normal' | 'magic' | 'rare'): MapModifier {
    return rollMapModifier(rarity);
  }

  private findNearestWalkablePos(world: WorldMap, x: number, y: number): { x: number; y: number } {
    const maxX = Math.max(32, world.width * 16 - 32);
    const maxY = Math.max(32, world.height * 16 - 32);
    const cx = Math.max(32, Math.min(maxX, x));
    const cy = Math.max(32, Math.min(maxY, y));
    if (isTileWalkable(world, Math.floor(cx / 16), Math.floor(cy / 16))) {
      return { x: cx, y: cy };
    }
    for (let r = 1; r <= 4; r++) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const tx = Math.max(32, Math.min(maxX, cx + Math.cos(a) * r * 16));
        const ty = Math.max(32, Math.min(maxY, cy + Math.sin(a) * r * 16));
        if (isTileWalkable(world, Math.floor(tx / 16), Math.floor(ty / 16))) {
          return { x: tx, y: ty };
        }
      }
    }
    return { x: world.spawnX, y: world.spawnY };
  }

  placePlayerAtSpawn() {
    this.player.x = this.world.spawnX;
    this.player.y = this.world.spawnY;
    this.camX = this.player.x - this.logicalW / 2;
    this.camY = this.player.y - this.logicalH / 2;
    this.revealFog();
  }

  respawnAtWaystone() {
    this.dead = false;
    this.quicksandSinkTimer = 0;
    this.quicksandLastWarnSec = 0;
    this.biomeSlowMult = 1;
    this.lavaBurnTickTimer = 0;
    this.bogTickTimer = 0;
    this.lastHazardEpochCycle.clear();
    this.teammateMapPings.clear();
    this.hoveredTeammateId = null;
    this.audio.fadeOutAllDragonSfx(0.32);
    this.clearPlayerDebuffs();
    this.resetAfkState();
    this.placePlayerAtSpawn();
    this.repositionSummonsNearPlayer();
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    this.player.iFrames = 1.6;
    this.pvpProtectTimer = 5.0;
    this.flasks.forEach((f) => (f.charges = f.max));
    this.onToast(
      this.voidState.inVoidRealm
        ? 'Revived at Sanctum Entry — defeat Azathul or use the Cyan Escape Portal to leave.'
        : 'Revived at Waystone',
      'level'
    );
  }

  private recordTerritoryDiscovery(tid: TerritoryId) {
    this.discoveredTerritories.add(tid);
    if (!this.tierTerritories.has(tid)) {
      this.tierTerritories.add(tid);
      this.advanceQuest('discover_territories', { absoluteVal: this.tierTerritories.size });
    }
  }

  private advanceQuest(
    kind: QuestDef['kind'],
    opts?: { mapId?: MapId; amount?: number; absoluteVal?: number }
  ) {
    const mapSaga = opts?.mapId ? MAPS[opts.mapId]?.saga : undefined;
    for (const q of QUESTS) {
      const st = this.quests[q.id];
      if (!st || st.claimed || q.kind !== kind) continue;
      if (q.mapId && q.mapId !== opts?.mapId) continue;
      if (q.sagas && (!mapSaga || !q.sagas.includes(mapSaga))) continue;
      const sq = getScaledQuest(q, this.questTier);
      const wasDone = st.progress >= sq.target;
      if (opts?.absoluteVal !== undefined) st.progress = Math.min(sq.target, Math.max(st.progress, opts.absoluteVal));
      else st.progress = Math.min(sq.target, st.progress + (opts?.amount ?? 1));
      if (!wasDone && st.progress >= sq.target) {
        this.audio.playLevelUp();
        this.onToast(`Quest Complete: ${q.title}! Press [J] to claim!`, 'level');
      }
    }
  }

  claimQuest(id: string) {
    const q = QUESTS.find((x) => x.id === id);
    const st = this.quests[id];
    if (!q || !st || st.claimed) return;
    const sq = getScaledQuest(q, this.questTier);
    if (st.progress < sq.target) return;
    st.claimed = true;
    this.totalQuestsCompleted += 1;
    this.gainXp(sq.xpReward);
    if (sq.passivePoints) this.unspentPassives += sq.passivePoints;
    if (sq.currencyRewards) {
      for (const [k, v] of Object.entries(sq.currencyRewards)) {
        if (v) this.currency[k as CurrencyType] += v;
      }
    }
    if (sq.itemReward) {
      const itemLv = Math.max(this.level, 1) + (this.questTier - 1) * 3;
      this.inventory.push(generateItem(itemLv, sq.itemReward.rarity, sq.itemReward.slot, this.characterClass));
    }
    const ascended = this.ascendQuestTierIfComplete(false);
    if (!ascended) {
      this.audio.playLoot('unique');
      this.onToast(`Claimed: ${sq.title} (${sq.rewardText})`, 'unique');
    }
    this.saveGame();
    this.onStateChange();
  }

  claimAllReadyQuests(): number {
    let claimed = 0;
    let ascended = false;
    for (const q of QUESTS) {
      const st = this.quests[q.id];
      if (!st || st.claimed) continue;
      const sq = getScaledQuest(q, this.questTier);
      if (st.progress < sq.target) continue;
      st.claimed = true;
      this.totalQuestsCompleted += 1;
      claimed += 1;
      this.gainXp(sq.xpReward);
      if (sq.passivePoints) this.unspentPassives += sq.passivePoints;
      if (sq.currencyRewards) {
        for (const [k, v] of Object.entries(sq.currencyRewards)) {
          if (v) this.currency[k as CurrencyType] += v;
        }
      }
      if (sq.itemReward) {
        const itemLv = Math.max(this.level, 1) + (this.questTier - 1) * 3;
        this.inventory.push(generateItem(itemLv, sq.itemReward.rarity, sq.itemReward.slot, this.characterClass));
      }
      if (this.ascendQuestTierIfComplete(false)) {
        ascended = true;
        break;
      }
    }
    if (claimed > 0) {
      if (!ascended) {
        this.audio.playLoot('unique');
        this.onToast(`Claimed ${claimed} quest reward${claimed === 1 ? '' : 's'}!`, 'unique');
      }
      this.saveGame();
      this.onStateChange();
    }
    return claimed;
  }

  private announceTerritory(tid: TerritoryId) {
    const tDef = TERRITORIES[tid];
    const mDef = MAPS[tDef.mapId];
    const lvText =
      tDef.levelRange[0] === tDef.levelRange[1]
        ? `LV. ${tDef.levelRange[0]} BOSS`
        : `LV. ${tDef.levelRange[0]}–${tDef.levelRange[1]}`;
    this.onTerritoryEnter(tDef.name, `${mDef.name.toUpperCase()} • ${lvText}`);
  }

  async sendChatMessage(rawText: string, kind: 'global' | 'quick') {
    const text = rawText.trim().slice(0, 120);
    if (!text) return;
    if (!this.net.online && this.guestIdReady) {
      await this.guestIdReady;
    }
    const msg: ChatMessagePayload = {
      id: `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: this.net.userId || '__local__',
      senderName: this.net.username || 'Guest 00000001',
      text,
      kind,
      mapId: this.world.id,
      shardId: this.serverShard,
      teamColor: this.net.teamColor
    };
    this.chatBubbles.set('__local__', {
      text,
      createdAt: performance.now(),
      duration: 4.2,
      isQuick: kind === 'quick'
    });
    this.onChatMessage(msg);
    this.audio.playClick();
    this.net.broadcastChat(msg);
    this.registerPlayerActivity();
  }

  private handleIncomingChat(msg: ChatMessagePayload) {
    if (msg.kind === 'quick') {
      const sameMap = msg.mapId === this.world.id && msg.shardId === this.serverShard;
      if (!sameMap && !this.net.remotePlayers.has(msg.senderId)) return;
    }
    this.chatBubbles.set(msg.senderId, {
      text: msg.text,
      createdAt: performance.now(),
      duration: 4.2,
      isQuick: msg.kind === 'quick'
    });
    this.onChatMessage(msg);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('beforeunload', () => {
      // Save exact last coordinates (or Void entry portal spot if inside the Void Sanctum!)
      if (this.started && this.classLocked && !this.dead) {
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.buildSaveObject())); } catch { /* ignore */ }
      }
      if (this.isAuthenticated && this.inPvpCombatTimer > 0 && !this.dead && this.accessToken) {
        // Combat-log penalty: die on spot & drop 5% random inventory into persistent world_drops!
        const dropped = this.dropInventoryPercentage(0.05, 'Combat Log Penalty', true);
        sendCombatLogDrop(
          this.accessToken,
          this.world.id,
          this.player.x,
          this.player.y,
          this.net.username,
          dropped,
          this.buildSaveObject()
        );
      }
      if (!this.soloServerMode && this.net.userId) {
        sendLeavePublicServerBeacon(this.net.userId);
      }
      void this.net.leaveTeam(true);
      this.net.broadcastLeave();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.started && this.classLocked) {
        this.saveGame();
      }
    });
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      this.keys.add(k);
      if (!this.started || this.dead || this.isGuiUntargetable) return;
      this.registerPlayerActivity();

      if (k === '1') this.useFlask(0);
      else if (k === '2') this.useFlask(1);
      else if (k === '3') this.useFlask(2);
      else if (k === '4') this.castSummonSlot(0);
      else if (k === '5') this.castSummonSlot(1);
      else if (k === '6') this.castSummonSlot(2);
      else if (k === '7') this.castSummonSlot(3);
      else if (k === 'shift' || k === ' ') this.castSkillSlot(2);
      else if (k === 'q') this.castSkillSlot(1);
      else if (k === 'e') this.castSkillSlot(3);
      else if (k === 'r') this.castSkillSlot(4);
      else if (k === 'f') this.interactNearest();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    this.canvas.addEventListener('mousemove', (e) => {
      this.updateMouseWorldFromClient(e.clientX, e.clientY);
      if (this.started && !this.dead && !this.isGuiUntargetable) {
        if (
          this.lastMouseClient.x < 0 ||
          Math.hypot(e.clientX - this.lastMouseClient.x, e.clientY - this.lastMouseClient.y) > 4
        ) {
          this.lastMouseClient.x = e.clientX;
          this.lastMouseClient.y = e.clientY;
          this.registerPlayerActivity();
        }
        this.canvas.style.cursor = this.getRemotePlayerAtWorld(this.mouse.wx, this.mouse.wy) ? 'pointer' : 'crosshair';
      }
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.isGuiUntargetable) return;
        e.preventDefault();
        this.registerPlayerActivity();
        const delta = e.deltaY < 0 ? 0.14 : -0.14;
        this.targetZoom = Math.max(0.65, Math.min(2.0, +(this.targetZoom + delta).toFixed(2)));
        this.zoomDisplayTimer = 1.6;
      },
      { passive: false }
    );
    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (!this.started || this.dead || this.isGuiUntargetable) return;
      this.registerPlayerActivity();
      this.updateMouseWorldFromClient(e.clientX, e.clientY);
      if (e.button === 0) {
        if (this.hoveredLoot && Math.hypot(this.hoveredLoot.x - this.player.x, this.hoveredLoot.y - this.player.y) < 120) {
          this.pickupLoot(this.hoveredLoot);
          return;
        }
        this.mouse.downL = true;
      }
      if (e.button === 2) {
        e.preventDefault();
        // Check if right-clicking a remote player to open Social/PvP/Trade context menu!
        const hitPeer = this.getRemotePlayerAtWorld(this.mouse.wx, this.mouse.wy);
        if (hitPeer) {
          this.mouse.downR = false;
          this.onRemotePlayerContext(hitPeer, e.clientX, e.clientY);
          return;
        }
        this.mouse.downR = true;
        this.castSkillSlot(1);
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.downL = false;
      if (e.button === 2) this.mouse.downR = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Two-finger pinch-to-zoom, single-finger tap-on-player menu & independent touch-aiming on mobile
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1 && this.mobileMode && this.started && !this.dead && !this.isGuiUntargetable) {
          const t = e.touches[0];
          const rect = this.canvas.getBoundingClientRect();
          const sx = ((t.clientX - rect.left) / Math.max(1, rect.width)) * this.logicalW;
          const sy = ((t.clientY - rect.top) / Math.max(1, rect.height)) * this.logicalH;
          const wx = sx + this.camX;
          const wy = sy + this.camY;
          const hitPeer = this.getRemotePlayerAtWorld(wx, wy, 34);
          if (hitPeer) {
            e.preventDefault();
            this.onRemotePlayerContext(hitPeer, t.clientX, t.clientY);
            return;
          }
          // Independent touch aim on canvas: point weapon & aim toward tapped/dragged world location
          this.mobileTouchAimId = t.identifier;
          this.mobileTouchAimTimer = 1.8;
          this.mouse.sx = sx;
          this.mouse.sy = sy;
          this.mouse.wx = wx;
          this.mouse.wy = wy;
          this.mobileAimAngle = Math.atan2(wy - (this.player.y - 6), wx - this.player.x);
          this.aimEngageTimer = Math.max(this.aimEngageTimer, 1.2);
          this.registerPlayerActivity();
        }
        if (e.touches.length === 2 && !this.isGuiUntargetable) {
          e.preventDefault();
          this.mobileMode = true;
          this.mobileTouchAimId = null;
          this.pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          this.pinchStartZoom = this.targetZoom;
        }
      },
      { passive: false }
    );
    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 1 && this.mobileMode && this.mobileTouchAimId !== null && !this.isGuiUntargetable) {
          const t = e.touches[0];
          if (t.identifier === this.mobileTouchAimId) {
            const rect = this.canvas.getBoundingClientRect();
            const sx = ((t.clientX - rect.left) / Math.max(1, rect.width)) * this.logicalW;
            const sy = ((t.clientY - rect.top) / Math.max(1, rect.height)) * this.logicalH;
            this.mouse.sx = sx;
            this.mouse.sy = sy;
            this.mouse.wx = sx + this.camX;
            this.mouse.wy = sy + this.camY;
            this.mobileAimAngle = Math.atan2(this.mouse.wy - (this.player.y - 6), this.mouse.wx - this.player.x);
            this.mobileTouchAimTimer = 1.8;
            this.aimEngageTimer = Math.max(this.aimEngageTimer, 1.2);
          }
        }
        if (e.touches.length === 2 && this.pinchStartDist > 10 && !this.isGuiUntargetable) {
          e.preventDefault();
          const curDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const scale = curDist / this.pinchStartDist;
          this.targetZoom = Math.max(0.65, Math.min(2.0, +(this.pinchStartZoom * scale).toFixed(2)));
          this.zoomDisplayTimer = 1.6;
        }
      },
      { passive: false }
    );
    const endPinch = (e: TouchEvent) => {
      if (e.touches.length < 2) this.pinchStartDist = 0;
      if (e.touches.length === 0) this.mobileTouchAimId = null;
    };
    this.canvas.addEventListener('touchend', endPinch);
    this.canvas.addEventListener('touchcancel', endPinch);
  }

  private updateMouseWorldFromClient(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.sx = ((clientX - rect.left) / Math.max(1, rect.width)) * this.logicalW;
    this.mouse.sy = ((clientY - rect.top) / Math.max(1, rect.height)) * this.logicalH;
    this.mouse.wx = this.mouse.sx + this.camX;
    this.mouse.wy = this.mouse.sy + this.camY;
  }

  getRemotePlayerAtWorld(wx: number, wy: number, pad = 24): RemotePlayer | null {
    let best: RemotePlayer | null = null;
    let bestDist = Infinity;
    for (const p of this.net.remotePlayers.values()) {
      if (Math.abs(p.x - wx) <= pad && wy >= p.y - (pad + 16) && wy <= p.y + Math.max(10, pad * 0.6)) {
        const d = Math.hypot(p.x - wx, p.y - 12 - wy);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
    }
    return best;
  }

  handleResize = () => {
    this.cssW = Math.max(320, window.innerWidth);
    this.cssH = Math.max(240, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.mobileMode ? 1.2 : 1.5, Math.sqrt(3400000/(this.cssW*this.cssH)));
    this.overlayCanvas.width = Math.round(this.cssW * dpr);
    this.overlayCanvas.height = Math.round(this.cssH * dpr);
    this.overlayCanvas.style.width = `${this.cssW}px`;
    this.overlayCanvas.style.height = `${this.cssH}px`;
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.threeEnemies.resize(this.cssW, this.cssH, this.mobileMode, this.renderRatio());
    this.applyLogicalSize();
  };

  getGraphicsSettings(): GraphicsSettings {
    return { ...this.gfxSettings };
  }

  setGraphicsSettings(partial: Partial<GraphicsSettings>, clearOverrides = false) {
    const base: GraphicsSettings = clearOverrides
      ? {
          quality: partial.quality ?? this.gfxSettings.quality,
          shakeIntensity: Math.max(0, Math.min(1, partial.shakeIntensity ?? this.gfxSettings.shakeIntensity)),
          flashIntensity: Math.max(0, Math.min(1, partial.flashIntensity ?? this.gfxSettings.flashIntensity))
        }
      : {
          ...this.gfxSettings,
          ...partial,
          quality: partial.quality ?? this.gfxSettings.quality,
          shakeIntensity: Math.max(0, Math.min(1, partial.shakeIntensity ?? this.gfxSettings.shakeIntensity)),
          flashIntensity: Math.max(0, Math.min(1, partial.flashIntensity ?? this.gfxSettings.flashIntensity))
        };
    this.gfxSettings = base;
    saveGraphicsSettings(this.gfxSettings);
    const budget = getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings);
    this.threeEnemies.applyQuality(this.cssW, this.cssH, { ...budget, pixelRatioCap: this.renderRatio() });
    this.onStateChange();
  }

  getActiveQualityBudget() {
    return getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings);
  }

  getRenderScalePct(): number {
    return Math.round(this.resolution.scale * 100);
  }

  getLiveFps(): number {
    return Math.round(this.fpsSmoothed);
  }

  private applyLogicalSize() {
    const aspect = Math.max(1.2, Math.min(2.35, this.cssW / Math.max(1, this.cssH)));
    const nextH = Math.round(this.baseLogicalH / this.currentZoom);
    const nextW = Math.round(nextH * aspect);
    this.logicalH = nextH;
    this.logicalW = nextW;
    // Keep the backing store stable while zooming. Reallocating both axes on
    // every pinch frame used to repeatedly flush the browser's canvas buffers.
    const ceiling = this.mobileMode ? 850 : 1120;
    const w = Math.min(this.cssW, Math.round(ceiling * (this.resolution.scale < .75 ? .66 : 1)));
    const h = Math.round(w * this.cssH / this.cssW);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.setTransform(w/nextW,0,0,h/nextH,0,0);
  }

  private resetEnemyStatusEffects(e: Enemy) {
    e.igniteTimer = 0;
    e.igniteDps = 0;
    e.poisonTimer = 0;
    e.poisonDps = 0;
    e.chillTimer = 0;
    e.shockTimer = 0;
    e.hitFlash = 0;
    e.attackTimer = Math.max(0.65, e.attackTimer || 0.65);
    e.attackAnim = 0;
    e.specialAnim = 0;
    e.vx = 0;
    e.vy = 0;
    e.lastHitSkillId = undefined;
  }

  getDayNightState(): DayNightState {
    const t = ((Date.now() / 1000) % DAY_NIGHT_CYCLE_SEC + DAY_NIGHT_CYCLE_SEC) % DAY_NIGHT_CYCLE_SEC;
    const progressPct = Math.round((t / DAY_NIGHT_CYCLE_SEC) * 100);
    if (this.redMoonActive) {
      return { phase: 'night', isNight: true, nightIntensity: 0.96, label: 'Red Moon', luckBonusPct: 60, progressPct, redMoonActive: true };
    }
    // Smooth Hermite transitions across Dusk (255..272s) & Dawn (340..360s) with zero popping
    if (t < 120) return { phase: 'morning', isNight: false, nightIntensity: 0, label: 'Morning', luckBonusPct: 25, progressPct, redMoonActive: false };
    if (t < 255) return { phase: 'day', isNight: false, nightIntensity: 0, label: 'Sunny Day', luckBonusPct: 25, progressPct, redMoonActive: false };
    if (t < 272) {
      const p = smoothstep((t - 255) / 17);
      return { phase: 'dusk', isNight: p > 0.5, nightIntensity: p, label: 'Dusk', luckBonusPct: Math.round(25 * (1 - p)), progressPct, redMoonActive: false };
    }
    if (t < 340) return { phase: 'night', isNight: true, nightIntensity: 1, label: 'Deadly Night', luckBonusPct: 0, progressPct, redMoonActive: false };
    const p = smoothstep((t - 340) / 20);
    return { phase: 'dawn', isNight: p < 0.5, nightIntensity: 1 - p, label: 'Dawn', luckBonusPct: Math.round(15 * p), progressPct, redMoonActive: false };
  }

  private getNaturalNightPhase(): DayNightPhase {
    const t = ((Date.now() / 1000) % DAY_NIGHT_CYCLE_SEC + DAY_NIGHT_CYCLE_SEC) % DAY_NIGHT_CYCLE_SEC;
    if (t < 120) return 'morning';
    if (t < 255) return 'day';
    if (t < 272) return 'dusk';
    if (t < 340) return 'night';
    return 'dawn';
  }

  private isRedMoonEligible(e: Enemy): boolean {
    return Boolean(
      e.isNightThreat ||
      e.isRedMoonOnly ||
      e.ghostVariant ||
      e.opThreatKind ||
      e.rarity === 'miniboss' ||
      e.rarity === 'elite_boss' ||
      e.isUltraMythical ||
      e.chestBoss
    );
  }

  private applyRedMoonEmpowerment(e: Enemy) {
    if (e.dead || e.redMoonEmpowered) return;
    e.redMoonOrigMaxHp = e.maxHp;
    e.redMoonOrigDmg = e.damage;
    e.maxHp = Math.round(e.maxHp * 1.5);
    e.hp = Math.min(e.maxHp, Math.round(e.hp * 1.5));
    e.damage = Math.round(e.damage * 1.3);
    e.redMoonEmpowered = true;
    e.redMoonLethalCd = 2.5 + Math.random() * 4.5;
  }

  private revertRedMoonEmpowerment(e: Enemy) {
    if (!e.redMoonEmpowered) return;
    const hpRatio = e.maxHp > 0 ? Math.max(0, Math.min(1, e.hp / e.maxHp)) : 1;
    if (typeof e.redMoonOrigMaxHp === 'number') {
      e.maxHp = e.redMoonOrigMaxHp;
      e.hp = Math.max(1, Math.round(e.maxHp * hpRatio));
    }
    if (typeof e.redMoonOrigDmg === 'number') e.damage = e.redMoonOrigDmg;
    e.redMoonEmpowered = false;
    e.redMoonOrigMaxHp = undefined;
    e.redMoonOrigDmg = undefined;
    e.redMoonLethalCd = undefined;
  }

  toggleDebugRedMoon(): boolean {
    if (this.redMoonActive) {
      this.deactivateRedMoon();
      return false;
    }
    this.redMoonForced = true;
    this.activateRedMoon(true);
    return true;
  }

  activateRedMoon(isDebug = false) {
    if (this.redMoonActive) return;
    this.redMoonActive = true;
    this.redMoonBannerTimer = 7.5;
    this.redMoonSpawnTimer = 6.0;
    this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 6.0);
    this.audio.setRedMoonActive(true);
    this.audio.playRedMoonOmen();
    for (const e of this.world.enemies) {
      if (!e.dead && this.isRedMoonEligible(e)) {
        this.applyRedMoonEmpowerment(e);
      }
    }
    this.onToast(
      `🩸 RED MOON RISES${isDebug ? ' [DEBUG F9]' : ''} — Night threats & bosses empowered (+50% HP, +30% DMG, Lethal Strikes)! Boosted Loot active!`,
      'unique'
    );
    if (this.started && !this.dead && this.isMapHost()) {
      this.spawnRedMoonThreat('crimson_stalker');
      this.spawnRedMoonThreat('blood_harbinger');
      this.spawnRedMoonThreat('sanguine_revenant');
    }
    this.onStateChange();
  }

  deactivateRedMoon() {
    if (!this.redMoonActive && !this.redMoonForced) return;
    this.redMoonActive = false;
    this.redMoonForced = false;
    this.redMoonBannerTimer = 0;
    this.audio.setRedMoonActive(false);
    for (let i = this.world.enemies.length - 1; i >= 0; i--) {
      const e = this.world.enemies[i];
      if (e.isRedMoonOnly) {
        this.burstParticles(e.x, e.y - 8, '#ff4d6d', 14);
        this.world.enemies.splice(i, 1);
      } else if (e.redMoonEmpowered) {
        this.revertRedMoonEmpowerment(e);
      }
    }
    this.audio.playLevelUp();
    this.onToast('☀ The Red Moon fades — realms return to normal.', 'level');
    this.onStateChange();
  }

  private spawnRedMoonThreat(forcedVariant?: 'crimson_stalker' | 'blood_harbinger' | 'sanguine_revenant') {
    const candidates: { x: number; y: number }[] = [];
    if (Math.hypot(this.player.x - this.world.spawnX, this.player.y - this.world.spawnY) >= 120 || this.redMoonForced) {
      candidates.push({ x: this.player.x, y: this.player.y });
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.alive) candidates.push({ x: rp.x, y: rp.y });
    }
    if (candidates.length === 0) return;

    const anchor = candidates[Math.floor(Math.random() * candidates.length)];
    const ang = Math.random() * Math.PI * 2;
    const dist = 135 + Math.random() * 80;
    const maxX = this.world.width * 16 - 32;
    const maxY = this.world.height * 16 - 32;
    const sx = Math.max(32, Math.min(maxX, anchor.x + Math.cos(ang) * dist));
    const sy = Math.max(32, Math.min(maxY, anchor.y + Math.sin(ang) * dist));
    const mDef = MAPS[this.world.id] ?? MAPS.verdant_expanse;
    const sc = getMapThreatScale(mDef, Math.floor((mDef.order ?? 0) / 8));
    const lv = Math.max(mDef.levelRange[0] + 3, this.level + 1, sc.effectiveLv);
    const gv = forcedVariant ?? (Math.random() < 0.36 ? 'crimson_stalker' : Math.random() < 0.65 ? 'blood_harbinger' : 'sanguine_revenant');
    const hpMult = gv === 'sanguine_revenant' ? 2.8 : gv === 'blood_harbinger' ? 1.85 : 1.45;
    const dmgMult = gv === 'sanguine_revenant' ? 1.75 : gv === 'blood_harbinger' ? 1.45 : 1.38;
    const baseHp = Math.round((95 + lv * 30) * sc.hpMult * 0.28 * hpMult);
    const baseDmg = Math.round((15 + lv * 2.8) * sc.dmgMult * 0.30 * dmgMult);
    const spawned: Enemy = {
      id: this.genSharedEnemyId(),
      archetype: 'ashen_wraith',
      name: gv === 'sanguine_revenant' ? 'Sanguine Revenant' : gv === 'blood_harbinger' ? 'Blood-Moon Harbinger' : 'Crimson Eclipse Stalker',
      level: lv,
      rarity: gv === 'sanguine_revenant' ? 'miniboss' : 'rare',
      mods: ['Red Moon', 'Lethal'],
      territory: getTerritoryAt(this.world, sx, sy),
      x: sx, y: sy, vx: 0, vy: 0, homeX: sx, homeY: sy,
      hp: baseHp, maxHp: baseHp, damage: baseDmg,
      speed: Math.round((gv === 'crimson_stalker' ? 104 : gv === 'blood_harbinger' ? 80 : 74) * sc.speedMult),
      radius: gv === 'sanguine_revenant' ? 13 : 10,
      aggroRange: 520, attackRange: gv === 'blood_harbinger' ? 120 : 26,
      attackCooldown: +((gv === 'crimson_stalker' ? 0.95 : 1.25) * sc.cdMult).toFixed(2), attackTimer: 0.4,
      behavior: 'ghost', ghostVariant: gv, isNightThreat: true, isRedMoonOnly: true,
      ghostAlerted: false, dynamicSpawn: true,
      phaseTimer: 2.2, animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0,
      igniteDps: 0, shockTimer: 0, facing: 1, aiStateTimer: 0
    };
    this.applyRedMoonEmpowerment(spawned);
    this.world.enemies.push(spawned);
    this.burstParticles(sx, sy - 8, '#ff1744', 18);
    if (this.net.online && !this.soloServerMode) {
      this.net.broadcastWorldEvent({
        kind: 'dynamic_enemies', fromId: this.net.userId,
        enemies: [this.serializeDynamicEnemy(spawned)]
      });
    }
  }

  killsNeededForSkillLevel(level: number): number {
    // Smooth polynomial curve achievable up to Skill Lv.100 (8 kills at Lv.1 -> ~1,750 kills at Lv.99)
    return Math.round(8 + Math.pow(Math.max(0, level - 1), 1.55) * 1.4);
  }

  usesNeededForSkillLevel(level: number): number {
    // Fair cast-based curve for healing, buff, shield, ward & utility skills (4 uses at Lv.1 -> ~226 uses at Lv.99)
    return Math.max(3, Math.round(4 + Math.pow(Math.max(0, level - 1), 1.32) * 0.52));
  }

  progressNeededForSkillLevel(skillId: SkillId, level: number): number {
    return isUsageLeveledSkill(skillId)
      ? this.usesNeededForSkillLevel(level)
      : this.killsNeededForSkillLevel(level);
  }

  getSkillLevelMultipliers(skillId: SkillId) {
    const lv = Math.max(1, Math.min(SKILL_MAX_LEVEL, this.skillProgress[skillId]?.level ?? 1));
    const t = (lv - 1) / Math.max(1, SKILL_MAX_LEVEL - 1); // 0..1 across Lv.1..100
    // Smart concave scaling: tightly nerfed AoE radius (max +22% at Lv.100) & fair CD cap (-18% at Lv.100)
    return {
      level: lv,
      dmgMult: 1 + 1.15 * Math.pow(t, 0.72),
      healMult: 1 + 0.90 * Math.pow(t, 0.72),
      cdMult: Math.max(0.82, 1 - 0.18 * Math.pow(t, 0.75)),
      aoeMult: 1 + 0.22 * Math.pow(t, 0.8)
    };
  }

  private awardSkillProgress(skillId: SkillId, credit: number) {
    if (!SKILLS[skillId]) return;
    if (!this.skillProgress[skillId]) this.skillProgress[skillId] = { level: 1, kills: 0 };
    const prog = this.skillProgress[skillId];
    if (prog.level >= SKILL_MAX_LEVEL) return;
    prog.kills += credit;
    let leveled = false;
    while (prog.level < SKILL_MAX_LEVEL) {
      const need = this.progressNeededForSkillLevel(skillId, prog.level);
      if (prog.kills < need) break;
      prog.kills -= need;
      prog.level += 1;
      leveled = true;
    }
    if (prog.level >= SKILL_MAX_LEVEL) prog.kills = 0;
    if (leveled) {
      this.audio.playLevelUp();
      this.burstParticles(this.player.x, this.player.y - 12, '#fde047', 18);
      this.spawnFloat(this.player.x, this.player.y - 34, `★ ${SKILLS[skillId].name} LV.${prog.level}!`, '#fde047', 1.2);
      this.onToast(`✦ ${SKILLS[skillId].name} reached Skill Lv.${prog.level}/${SKILL_MAX_LEVEL}!`, 'level');
      this.saveGame();
      this.onStateChange();
    }
  }

  private scoreGemForSkill(skillId: SkillId, gemId: SupportGemId): number {
    const def = SKILLS[skillId];
    const gem = SUPPORT_GEMS[gemId];
    if (!def || !gem || !gemAppliesToSkill(gem, skillId)) return -1;
    const isProj = ['arrow_volley', 'pos_longshot', 'pos_pointblank', 'pos_ricochet', 'spell_fireball', 'spell_frost', 'spell_homing', 'spell_chaos', 'spell_venom', 'sup_radiant_bolt'].includes(def.mechanism);
    const isChain = ['chain_lightning', 'spell_beam', 'pos_ricochet', 'arrow_volley', 'spell_homing', 'sup_chain_heal'].includes(def.mechanism);
    const isArea = def.category === 'aoe' || def.category === 'area' || def.mechanism === 'rain_telegraph' || def.mechanism === 'spell_starfall' || def.mechanism === 'sup_burst_heal';
    const isSupport = def.category === 'support' || def.mechanism.startsWith('sup_');

    // Exact Mythical & skill-matched Perfection / Mastery gems get top priority!
    if (gem.tier === 'mythical') {
      if (gem.perfectFor?.includes(skillId)) return 520;
      if (gem.matchCategories?.includes(def.category)) return 360;
      return 260;
    }
    if (gem.tier === 'mastery') {
      if (gem.perfectFor?.includes(skillId)) return 320;
      if (gemId === 'perf_omni') return 210;
      if (gem.matchCategories?.includes(def.category)) return 145;
      return 78;
    }

    if (gemId === 'gmp') return isProj ? 124 : 28;
    if (gemId === 'chain') return isChain ? 116 : isProj ? 90 : 32;
    if (gemId === 'fork') return isProj ? 102 : 24;
    if (gemId === 'conc_area') return isArea ? 122 : def.mechanism === 'pos_flank' || def.mechanism === 'pos_orbital' ? 98 : 54;
    if (gemId === 'added_fire') return isSupport ? 36 : def.element === 'fire' ? 112 : 94;
    if (gemId === 'faster_attacks') return isSupport ? 126 : 98;
    if (gemId === 'hypothermia') return def.element === 'cold' ? 110 : isArea ? 82 : 70;
    if (gemId === 'life_leech') return isSupport ? 58 : def.category === 'aoe' || def.mechanism === 'spell_drain' ? 92 : 68;
    return 40;
  }

  autoLinkBestGems(): number {
    // Pool all gems from gemStash + currently equipped active skills
    const pool: SupportGemId[] = [...this.gemStash];
    for (const sid of this.equippedSkills) {
      const slot = this.skillSlots[sid];
      if (!slot) continue;
      pool.push(...slot.gems);
      slot.gems = [];
    }
    if (pool.length === 0) {
      this.onToast('No Support Gems available to auto-link!');
      return 0;
    }

    let linkedCount = 0;
    let totalSockets = 0;
    const slotOrder = [0, 1, 3, 4, 2];
    const validSkills = slotOrder
      .map((sIdx) => this.equippedSkills[sIdx])
      .filter((sid): sid is SkillId => !!sid && !!SKILLS[sid]);

    for (const sid of validSkills) {
      totalSockets += SKILLS[sid].maxSockets;
      if (!this.skillSlots[sid]) this.skillSlots[sid] = { id: sid, cooldown: 0, gems: [] };
    }

    // Pass 1: Give every equipped skill its single best exact Perfection gem first
    for (const sid of validSkills) {
      const slot = this.skillSlots[sid];
      if (slot.gems.length >= SKILLS[sid].maxSockets) continue;
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < pool.length; i++) {
        const g = pool[i];
        if (!isPerfectGemForSkill(sid, g) || slot.gems.includes(g)) continue;
        const sc = this.scoreGemForSkill(sid, g);
        if (sc > bestScore) { bestScore = sc; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        const [picked] = pool.splice(bestIdx, 1);
        slot.gems.push(picked);
        linkedCount += 1;
      }
    }

    // Pass 2: Round-robin fill ALL remaining sockets (up to maxSockets = 4) on every equipped skill
    for (let round = 0; round < 4; round++) {
      for (const sid of validSkills) {
        const slot = this.skillSlots[sid];
        if (slot.gems.length >= SKILLS[sid].maxSockets) continue;
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < pool.length; i++) {
          const g = pool[i];
          if (slot.gems.includes(g)) continue;
          const sc = this.scoreGemForSkill(sid, g);
          if (sc > bestScore) { bestScore = sc; bestIdx = i; }
        }
        if (bestIdx >= 0 && bestScore >= 0) {
          const [picked] = pool.splice(bestIdx, 1);
          slot.gems.push(picked);
          linkedCount += 1;
        }
      }
    }

    // Pass 3: Backfill any still-open socket with ANY remaining non-duplicate compatible gem
    for (const sid of validSkills) {
      const slot = this.skillSlots[sid];
      while (slot.gems.length < SKILLS[sid].maxSockets) {
        const idx = pool.findIndex((g) => gemAppliesToSkill(SUPPORT_GEMS[g], sid) && !slot.gems.includes(g));
        if (idx === -1) break;
        const [picked] = pool.splice(idx, 1);
        slot.gems.push(picked);
        linkedCount += 1;
      }
    }

    this.gemStash = pool;
    this.audio.playLoot('gem');
    this.saveGame();
    this.onStateChange();
    const skillCount = validSkills.length;
    this.onToast(`✦ Smart Auto-Link filled ${linkedCount}/${totalSockets} sockets across ${skillCount} equipped skills!`, 'level');
    return linkedCount;
  }

  private getGemBonuses(skillId: SkillId, gems: SupportGemId[]) {
    let manaMult = 1;
    let dmgMult = 1;
    let cdMult = 1;
    let aoeMult = 1;
    let durMult = 1;
    let healMult = 1;
    let shieldMult = 1;
    let extraProj = 0;
    let extraChain = 0;
    let extraFork = 0;
    let lifeLeech = 0;
    let addFire = 0;
    let addCold = false;
    let addShock = false;
    let addPoison = false;
    let iFrameBonus = 0;
    let vaalCostMult = 1;
    let cleansePoison = false;
    // Un-nerfed OP Mythical multipliers & creative special procs
    let mythDmgMult = 1;
    let mythCdMult = 1;
    let mythAoeMult = 1;
    let mythDurMult = 1;
    let mythHealMult = 1;
    let mythShieldMult = 1;
    let mythLeech = 0;
    let mythFire = 0;
    let mythIFrame = 0;
    let mythVaalCostMult = 1;
    let cleanseAll = false;
    let manaRefundPct = 0;
    let echoBlast = false;
    let grantHasteBuff = false;
    let grantPhaseBuff = false;
    let grantDivineHalo = 0;
    let resetNonVaalCdPct = 0;

    for (const gid of gems) {
      const g = SUPPORT_GEMS[gid];
      if (!g) continue;
      manaMult *= g.manaMult;
      const scale = g.tier === 'mastery'
        ? (isPerfectGemForSkill(skillId, gid) ? 1 : 0.42)
        : g.tier === 'mythical'
          ? (isPerfectGemForSkill(skillId, gid) ? 1 : 0.65)
          : 1;
      switch (gid) {
        case 'gmp': extraProj += 2; break;
        case 'fork': extraFork += 1; break;
        case 'chain': extraChain += 2; break;
        case 'added_fire': addFire += 1; break;
        case 'hypothermia': addCold = true; break;
        case 'life_leech': lifeLeech += 0.05; break;
        case 'faster_attacks': cdMult *= 0.78; break;
        case 'conc_area': dmgMult *= 1.4; break;
        case 'perf_volley':
          extraProj += scale >= 1 ? 2 : 1;
          extraChain += scale >= 1 ? 1 : 0;
          dmgMult *= 1 + 0.22 * scale;
          cdMult *= 1 - 0.12 * scale;
          break;
        case 'perf_tempest':
          dmgMult *= 1 + 0.28 * scale;
          extraChain += scale >= 1 ? 3 : 1;
          cdMult *= 1 - 0.18 * scale;
          addShock = true;
          break;
        case 'perf_sanctuary':
          healMult *= 1 + 0.40 * scale;
          cdMult *= 1 - 0.22 * scale;
          aoeMult *= 1 + 0.25 * scale;
          durMult *= 1 + 0.25 * scale;
          if (scale >= 1) cleansePoison = true;
          break;
        case 'perf_radiant':
          dmgMult *= 1 + 0.25 * scale;
          healMult *= 1 + 0.25 * scale;
          extraProj += scale >= 1 ? 1 : 0;
          aoeMult *= 1 + 0.20 * scale;
          durMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.18 * scale;
          break;
        case 'perf_aegis':
          shieldMult *= 1 + 0.35 * scale;
          cdMult *= 1 - 0.24 * scale;
          durMult *= 1 + 0.25 * scale;
          break;
        case 'perf_aura':
          durMult *= 1 + 0.35 * scale;
          healMult *= 1 + 0.15 * scale;
          shieldMult *= 1 + 0.15 * scale;
          cdMult *= 1 - 0.24 * scale;
          break;
        case 'perf_veil':
          cdMult *= 1 - 0.26 * scale;
          durMult *= 1 + 0.30 * scale;
          aoeMult *= 1 + 0.20 * scale;
          iFrameBonus += 0.25 * scale;
          break;
        case 'perf_cataclysm':
          dmgMult *= 1 + 0.35 * scale;
          aoeMult *= 1 + 0.25 * scale;
          cdMult *= 1 - 0.15 * scale;
          break;
        case 'perf_assassin':
          dmgMult *= 1 + 0.38 * scale;
          lifeLeech += 0.06 * scale;
          cdMult *= 1 - 0.18 * scale;
          break;
        case 'perf_pyro':
          dmgMult *= 1 + 0.36 * scale;
          addFire += scale >= 1 ? 1 : 0.4;
          aoeMult *= 1 + 0.18 * scale;
          cdMult *= 1 - 0.14 * scale;
          break;
        case 'perf_glacier':
          dmgMult *= 1 + 0.34 * scale;
          addCold = true;
          aoeMult *= 1 + 0.22 * scale;
          durMult *= 1 + 0.22 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_chaos':
          dmgMult *= 1 + 0.34 * scale;
          lifeLeech += 0.08 * scale;
          aoeMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_venom':
          dmgMult *= 1 + 0.36 * scale;
          extraProj += scale >= 1 ? 2 : 1;
          addPoison = true;
          aoeMult *= 1 + 0.25 * scale;
          durMult *= 1 + 0.25 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_zone':
          durMult *= 1 + 0.32 * scale;
          aoeMult *= 1 + 0.26 * scale;
          dmgMult *= 1 + 0.22 * scale;
          healMult *= 1 + 0.22 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_vaal':
          dmgMult *= 1 + 0.45 * scale;
          aoeMult *= 1 + 0.28 * scale;
          durMult *= 1 + 0.28 * scale;
          lifeLeech += 0.06 * scale;
          vaalCostMult *= 1 - 0.15 * scale;
          break;
        case 'perf_omni':
          dmgMult *= 1.24;
          healMult *= 1.18;
          shieldMult *= 1.18;
          cdMult *= 0.85;
          aoeMult *= 1.15;
          durMult *= 1.15;
          lifeLeech += 0.04;
          break;
        // ---- 28 New Category-Matched Perfect / Mastery Gems ----
        case 'perf_core_pierce':
          extraProj += scale >= 1 ? 2 : 1;
          extraFork += scale >= 1 ? 1 : 0;
          dmgMult *= 1 + 0.26 * scale;
          cdMult *= 1 - 0.12 * scale;
          break;
        case 'perf_core_ricochet':
          extraChain += scale >= 1 ? 3 : 1;
          extraFork += scale >= 1 ? 1 : 0;
          dmgMult *= 1 + 0.20 * scale;
          addShock = true;
          break;
        case 'perf_core_tempo':
          cdMult *= 1 - 0.28 * scale;
          dmgMult *= 1 + 0.22 * scale;
          iFrameBonus += 0.20 * scale;
          break;
        case 'perf_core_breaker':
          dmgMult *= 1 + 0.38 * scale;
          aoeMult *= 1 + 0.18 * scale;
          addFire += scale >= 1 ? 1 : 0.4;
          break;
        case 'perf_aoe_tremor':
          dmgMult *= 1 + 0.36 * scale;
          aoeMult *= 1 + 0.28 * scale;
          durMult *= 1 + 0.15 * scale;
          cdMult *= 1 - 0.14 * scale;
          break;
        case 'perf_aoe_inferno':
          dmgMult *= 1 + 0.40 * scale;
          addFire += scale >= 1 ? 1 : 0.5;
          aoeMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.14 * scale;
          break;
        case 'perf_aoe_siphon':
          dmgMult *= 1 + 0.34 * scale;
          lifeLeech += 0.10 * scale;
          aoeMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_aoe_shatter':
          dmgMult *= 1 + 0.36 * scale;
          addCold = true;
          aoeMult *= 1 + 0.22 * scale;
          durMult *= 1 + 0.22 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_pos_ambush':
          dmgMult *= 1 + 0.44 * scale;
          iFrameBonus += 0.30 * scale;
          cdMult *= 1 - 0.20 * scale;
          lifeLeech += 0.06 * scale;
          break;
        case 'perf_pos_sniper':
          dmgMult *= 1 + 0.42 * scale;
          extraProj += scale >= 1 ? 2 : 1;
          extraFork += scale >= 1 ? 1 : 0;
          cdMult *= 1 - 0.15 * scale;
          break;
        case 'perf_pos_rail':
          dmgMult *= 1 + 0.38 * scale;
          extraChain += scale >= 1 ? 3 : 1;
          addShock = true;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_pos_duelist':
          dmgMult *= 1 + 0.36 * scale;
          lifeLeech += 0.08 * scale;
          cdMult *= 1 - 0.22 * scale;
          aoeMult *= 1 + 0.16 * scale;
          break;
        case 'perf_spell_barrage':
          extraProj += scale >= 1 ? 3 : 1;
          extraFork += scale >= 1 ? 1 : 0;
          dmgMult *= 1 + 0.26 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_spell_conduit':
          dmgMult *= 1 + 0.36 * scale;
          extraChain += scale >= 1 ? 3 : 1;
          addShock = true;
          cdMult *= 1 - 0.20 * scale;
          break;
        case 'perf_spell_leech':
          dmgMult *= 1 + 0.36 * scale;
          lifeLeech += 0.12 * scale;
          aoeMult *= 1 + 0.18 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_spell_eclipse':
          dmgMult *= 1 + 0.38 * scale;
          addPoison = true;
          addCold = true;
          aoeMult *= 1 + 0.22 * scale;
          durMult *= 1 + 0.22 * scale;
          break;
        case 'perf_area_domain':
          aoeMult *= 1 + 0.38 * scale;
          durMult *= 1 + 0.36 * scale;
          dmgMult *= 1 + 0.20 * scale;
          healMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.14 * scale;
          break;
        case 'perf_area_tempest':
          dmgMult *= 1 + 0.34 * scale;
          addShock = true;
          extraChain += scale >= 1 ? 2 : 1;
          durMult *= 1 + 0.30 * scale;
          cdMult *= 1 - 0.18 * scale;
          break;
        case 'perf_area_plague':
          dmgMult *= 1 + 0.36 * scale;
          addPoison = true;
          durMult *= 1 + 0.32 * scale;
          aoeMult *= 1 + 0.26 * scale;
          cdMult *= 1 - 0.16 * scale;
          break;
        case 'perf_area_bastion':
          healMult *= 1 + 0.34 * scale;
          shieldMult *= 1 + 0.34 * scale;
          durMult *= 1 + 0.35 * scale;
          aoeMult *= 1 + 0.24 * scale;
          cdMult *= 1 - 0.20 * scale;
          if (scale >= 1) cleansePoison = true;
          break;
        case 'perf_sup_grace':
          healMult *= 1 + 0.46 * scale;
          shieldMult *= 1 + 0.24 * scale;
          durMult *= 1 + 0.25 * scale;
          cdMult *= 1 - 0.22 * scale;
          if (scale >= 1) cleansePoison = true;
          break;
        case 'perf_sup_citadel':
          shieldMult *= 1 + 0.45 * scale;
          durMult *= 1 + 0.35 * scale;
          aoeMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.26 * scale;
          break;
        case 'perf_sup_anthem':
          durMult *= 1 + 0.40 * scale;
          healMult *= 1 + 0.25 * scale;
          shieldMult *= 1 + 0.25 * scale;
          aoeMult *= 1 + 0.20 * scale;
          cdMult *= 1 - 0.26 * scale;
          break;
        case 'perf_sup_eclipse':
          durMult *= 1 + 0.32 * scale;
          aoeMult *= 1 + 0.32 * scale;
          cdMult *= 1 - 0.28 * scale;
          iFrameBonus += 0.35 * scale;
          if (scale >= 1) cleansePoison = true;
          break;
        case 'perf_vaal_harvest':
          vaalCostMult *= 1 - 0.30 * scale;
          dmgMult *= 1 + 0.38 * scale;
          aoeMult *= 1 + 0.22 * scale;
          lifeLeech += 0.08 * scale;
          break;
        case 'perf_vaal_cataclysm':
          dmgMult *= 1 + 0.52 * scale;
          aoeMult *= 1 + 0.34 * scale;
          addFire += scale >= 1 ? 1 : 0.5;
          addShock = true;
          break;
        case 'perf_vaal_epoch':
          durMult *= 1 + 0.46 * scale;
          dmgMult *= 1 + 0.36 * scale;
          aoeMult *= 1 + 0.26 * scale;
          addCold = true;
          break;
        case 'perf_vaal_ascend':
          dmgMult *= 1 + 0.44 * scale;
          healMult *= 1 + 0.36 * scale;
          shieldMult *= 1 + 0.36 * scale;
          lifeLeech += 0.12 * scale;
          vaalCostMult *= 1 - 0.20 * scale;
          break;
        // ---- 7 OP Mythical Gems (Applied UN-NERFED!) ----
        case 'myth_core_eclipse':
          mythDmgMult *= 1 + 0.85 * scale;
          extraProj += scale >= 1 ? 4 : 2;
          extraChain += scale >= 1 ? 3 : 2;
          extraFork += scale >= 1 ? 2 : 1;
          mythCdMult *= 1 - 0.32 * scale;
          mythFire += 1.0 * scale;
          addCold = true; addShock = true;
          manaRefundPct = Math.max(manaRefundPct, 0.25 * scale);
          break;
        case 'myth_aoe_supernova':
          mythDmgMult *= 1 + 1.10 * scale;
          mythAoeMult *= 1 + 0.48 * scale;
          mythCdMult *= 1 - 0.28 * scale;
          mythLeech += 0.12 * scale;
          mythFire += 1.0 * scale;
          addCold = true; addShock = true;
          echoBlast = true;
          break;
        case 'myth_pos_phantom':
          mythDmgMult *= 1 + 1.05 * scale;
          extraProj += scale >= 1 ? 3 : 2;
          extraFork += scale >= 1 ? 2 : 1;
          extraChain += scale >= 1 ? 3 : 2;
          mythCdMult *= 1 - 0.34 * scale;
          mythLeech += 0.14 * scale;
          mythIFrame += 0.55 * scale;
          grantPhaseBuff = true;
          break;
        case 'myth_spell_archmage':
          mythDmgMult *= 1 + 1.00 * scale;
          extraProj += scale >= 1 ? 3 : 2;
          extraChain += scale >= 1 ? 4 : 2;
          extraFork += scale >= 1 ? 2 : 1;
          mythCdMult *= 1 - 0.32 * scale;
          mythFire += 1.0 * scale;
          addCold = true; addShock = true; addPoison = true;
          mythLeech += 0.10 * scale;
          manaRefundPct = Math.max(manaRefundPct, 0.35 * scale);
          break;
        case 'myth_area_genesis':
          mythDmgMult *= 1 + 0.80 * scale;
          mythHealMult *= 1 + 0.80 * scale;
          mythShieldMult *= 1 + 0.80 * scale;
          mythAoeMult *= 1 + 0.55 * scale;
          mythDurMult *= 1 + 0.75 * scale;
          mythCdMult *= 1 - 0.32 * scale;
          cleanseAll = true;
          echoBlast = true;
          break;
        case 'myth_support_seraph':
          mythHealMult *= 1 + 1.10 * scale;
          mythShieldMult *= 1 + 1.10 * scale;
          mythDurMult *= 1 + 0.70 * scale;
          mythAoeMult *= 1 + 0.45 * scale;
          mythCdMult *= 1 - 0.38 * scale;
          cleanseAll = true;
          grantHasteBuff = true;
          grantDivineHalo = Math.max(grantDivineHalo, 1.4 * scale);
          break;
        case 'myth_vaal_sovereign':
          mythDmgMult *= 1 + 1.35 * scale;
          mythAoeMult *= 1 + 0.60 * scale;
          mythDurMult *= 1 + 0.75 * scale;
          mythVaalCostMult *= 1 - 0.42 * scale;
          mythLeech += 0.15 * scale;
          cleanseAll = true;
          grantDivineHalo = Math.max(grantDivineHalo, 1.2 * scale);
          resetNonVaalCdPct = Math.max(resetNonVaalCdPct, 0.50 * scale);
          break;
      }
    }
    // 50% balance nerf to standard/mastery gem bonuses; Mythical gems bypass nerf for true endgame power!
    const h = (v: number) => 1 + (v - 1) * 0.5;
    const hAoe = (v: number) => 1 + (v - 1) * 0.25;
    return {
      manaMult,
      dmgMult: h(dmgMult) * mythDmgMult,
      cdMult: Math.max(0.32, h(cdMult) * mythCdMult),
      aoeMult: hAoe(aoeMult) * mythAoeMult,
      durMult: h(durMult) * mythDurMult,
      healMult: h(healMult) * mythHealMult,
      shieldMult: h(shieldMult) * mythShieldMult,
      extraProj, extraChain, extraFork,
      lifeLeech: lifeLeech * 0.5 + mythLeech,
      addFire: addFire * 0.5 + mythFire,
      addCold, addShock, addPoison,
      iFrameBonus: iFrameBonus * 0.5 + mythIFrame,
      vaalCostMult: Math.max(0.35, h(vaalCostMult) * mythVaalCostMult),
      cleansePoison,
      cleanseAll,
      manaRefundPct,
      echoBlast,
      grantHasteBuff,
      grantPhaseBuff,
      grantDivineHalo,
      resetNonVaalCdPct
    };
  }

  dismantleGems(indices: number[]): number {
    // Strictly dismantles UNEQUIPPED gems from this.gemStash only (never skills/linked gems)
    const uniqueSorted = Array.from(new Set(indices))
      .filter((i) => Number.isInteger(i) && i >= 0 && i < this.gemStash.length)
      .sort((a, b) => b - a);
    if (uniqueSorted.length === 0) return 0;

    let gained = 0;
    for (const idx of uniqueSorted) {
      const [gid] = this.gemStash.splice(idx, 1);
      gained += SUPPORT_GEMS[gid]?.dismantleValue ?? 5;
    }
    this.gemShards += gained;
    this.audio.playClick();
    this.onToast(`Dismantled ${uniqueSorted.length} unequipped gem${uniqueSorted.length === 1 ? '' : 's'} → +${gained} Gem Shards!`, 'level');
    this.saveGame();
    this.onStateChange();
    return gained;
  }

  craftGemWithShards(gemId: SupportGemId): boolean {
    const gem = SUPPORT_GEMS[gemId];
    if (!gem) return false;
    const cost = gem.shardCost ?? 15;
    if (this.gemShards < cost) {
      this.onToast(`Need ${cost} Gem Shards (have ${this.gemShards}). Dismantle unequipped gems first!`);
      return false;
    }
    this.gemShards -= cost;
    this.gemStash.push(gemId);
    this.audio.playLoot('gem');
    this.onToast(`✦ Forged ${gem.name} [${gem.shortTag}] for ${cost} Shards!`, 'level');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  private damageSummon(u: SummonUnit, rawDamage: number) {
    if (u.dead) return;
    const dr = u.skillId === 'crystal_golems' ? 0.55 : u.skillId === 'ironforge_automata' ? 0.65 : 1;
    u.hp -= rawDamage * dr;
    u.hitFlash = 0.12;
    if (u.hp <= 0) {
      u.dead = true;
      u.hp = 0;
      this.summonCooldowns[u.skillId] = Math.max(this.summonCooldowns[u.skillId], SUMMON_POST_CD_SEC);
      this.burstParticles(u.x, u.y - 6, '#ef4444', 10);
      this.spawnFloat(u.x, u.y - 20, 'SUMMON SLAIN (45s CD)', '#fb7185', 0.95);
    }
  }

  private updateDayNightCycle(dt: number) {
    if (this.redMoonBannerTimer > 0) this.redMoonBannerTimer = Math.max(0, this.redMoonBannerTimer - dt);
    const natPhase = this.getNaturalNightPhase();
    const dn = this.getDayNightState();
    if (natPhase !== this.lastDayNightPhase) {
      const prev = this.lastDayNightPhase;
      this.lastDayNightPhase = natPhase;
      if (natPhase === 'night') {
        const nightIdx = Math.floor(Date.now() / 1000 / DAY_NIGHT_CYCLE_SEC);
        const hash = ((Math.sin(nightIdx * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1;
        if (nightIdx !== this.lastRolledNightIdx && hash < 0.05) {
          this.lastRolledNightIdx = nightIdx;
          this.activateRedMoon(false);
        } else {
          this.lastRolledNightIdx = nightIdx;
          this.audio.playReaperToll();
          this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.0);
          this.onToast('🌙 NIGHTFALL — Creeping shades close in! Deadly phantoms hunt you in the dark...', 'unique');
        }
      } else if (natPhase === 'morning' && (prev === 'dawn' || prev === 'night')) {
        if (this.redMoonActive && !this.redMoonForced) {
          this.deactivateRedMoon();
        } else {
          this.audio.playLevelUp();
          this.onToast('☀ MORNING DAWNS — Night phantoms burn away! +25% Luck active.', 'level');
        }
      }
    }

    if (this.redMoonActive && this.started && !this.dead && !this.isGuiUntargetable && this.isMapHost()) {
      this.redMoonSpawnTimer -= dt;
      const rmCount = this.world.enemies.filter((e) => !e.dead && e.isRedMoonOnly).length;
      if (this.redMoonSpawnTimer <= 0 && rmCount < 5) {
        this.redMoonSpawnTimer = 11 + Math.random() * 6;
        this.spawnRedMoonThreat();
      }
    }

    if (!this.redMoonActive && dn.nightIntensity < 0.2) {
      for (let i = this.world.enemies.length - 1; i >= 0; i--) {
        const e = this.world.enemies[i];
        if (e.isNightThreat || e.isRedMoonOnly) {
          this.burstParticles(e.x, e.y - 8, '#fde047', 12);
          this.world.enemies.splice(i, 1);
        }
      }
      this.nightThreatSpawnTimer = 6;
      return;
    }

    if (!dn.isNight || !this.started || this.dead || this.isGuiUntargetable || this.world.id === 'void_sanctum') return;
    // Only Map Host spawns Night Chasers & broadcasts them so all 1–8 players fight the exact same threats!
    if (!this.isMapHost()) return;
    const candidates: { x: number; y: number }[] = [];
    if (Math.hypot(this.player.x - this.world.spawnX, this.player.y - this.world.spawnY) >= 160) {
      candidates.push({ x: this.player.x, y: this.player.y });
    }
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.alive && Math.hypot(rp.x - this.world.spawnX, rp.y - this.world.spawnY) >= 160) {
        candidates.push({ x: rp.x, y: rp.y });
      }
    }
    if (candidates.length === 0) return;

    this.nightThreatSpawnTimer -= dt;
    const activeNightCount = this.world.enemies.filter((e) => !e.dead && e.isNightThreat).length;
    if (this.nightThreatSpawnTimer <= 0 && activeNightCount < 4) {
      this.nightThreatSpawnTimer = 14 + Math.random() * 6;
      const anchor = candidates[Math.floor(Math.random() * candidates.length)];
      const ang = Math.random() * Math.PI * 2;
      const dist = 165 + Math.random() * 75;
      const maxX = this.world.width * 16 - 32;
      const maxY = this.world.height * 16 - 32;
      const sx = Math.max(32, Math.min(maxX, anchor.x + Math.cos(ang) * dist));
      const sy = Math.max(32, Math.min(maxY, anchor.y + Math.sin(ang) * dist));
      const mDef = MAPS[this.world.id] ?? MAPS.verdant_expanse;
      const sc = getMapThreatScale(mDef, Math.floor((mDef.order ?? 0) / 8));
      const lv = Math.max(mDef.levelRange[0] + 2, this.level, sc.effectiveLv);
      const r = Math.random();
      const gv = r < 0.5 ? 'phantom' : r < 0.8 ? 'banshee' : 'reaper';
      const baseHp = Math.round((78 + lv * 26) * sc.hpMult * 0.24 * (gv === 'reaper' ? 2.15 : gv === 'banshee' ? 1.45 : 1.0));
      const baseDmg = Math.round((13 + lv * 2.4) * sc.dmgMult * 0.28 * (gv === 'reaper' ? 1.6 : gv === 'banshee' ? 1.28 : 1.12));
      const spawned: Enemy = {
        id: this.genSharedEnemyId(),
        archetype: 'ashen_wraith',
        name: gv === 'reaper' ? 'Nightmare Reaper' : gv === 'banshee' ? 'Nightfall Banshee' : 'Stalking Phantom',
        level: lv,
        rarity: gv === 'reaper' ? 'miniboss' : 'rare',
        mods: ['Nightstalker', 'Lethal'],
        territory: getTerritoryAt(this.world, sx, sy),
        x: sx, y: sy, vx: 0, vy: 0, homeX: sx, homeY: sy,
        hp: baseHp, maxHp: baseHp, damage: baseDmg,
        speed: Math.round((gv === 'reaper' ? 84 : gv === 'phantom' ? 92 : 76) * 1.15 * sc.speedMult),
        radius: gv === 'reaper' ? 12 : 9,
        aggroRange: 480, attackRange: gv === 'banshee' ? 95 : 22,
        attackCooldown: +((gv === 'reaper' ? 1.05 : 1.2) * sc.cdMult).toFixed(2), attackTimer: 0.4,
        behavior: 'ghost', ghostVariant: gv, isNightThreat: true, ghostAlerted: false, dynamicSpawn: true,
        phaseTimer: 2.0, animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0,
        igniteDps: 0, shockTimer: 0, facing: 1, aiStateTimer: 0
      };
      this.world.enemies.push(spawned);
      if (this.net.online && !this.soloServerMode) {
        this.net.broadcastWorldEvent({
          kind: 'dynamic_enemies', fromId: this.net.userId,
          enemies: [this.serializeDynamicEnemy(spawned)]
        });
      }
    }
  }

  // ================= RPG Actions =================
  equipItem(itemId: string) {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    const prev = this.equipped[item.slot];
    this.inventory.splice(idx, 1);
    if (prev) this.inventory.push(prev);
    this.equipped[item.slot] = item;
    this.recomputeStats();
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  setEquipPreference(pref: EquipPreference) {
    this.equipPreference = pref;
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  getSmartBuildProfile(): { label: string; weights: Record<StatKey, number>; topStats: string[] } {
    const w: Record<StatKey, number> = {
      physDmg: 3.4, fireDmg: 3.4, coldDmg: 3.4, lightDmg: 3.4,
      attackSpeed: 3.0, critChance: 4.4, extraProj: 42, aoeScale: 2.2,
      cooldownRed: 2.6, lifeLeech: 8.5, maxHp: 0.95, armor: 0.85,
      eleResist: 2.3, lifeRegen: 3.2, lifeOnKill: 2.6, maxMana: 0.65,
      manaRegen: 2.4, moveSpeed: 2.4, itemRarity: 1.4, vaalChargeRate: 1.5,
      healPower: 0.8, shieldPower: 0.8, auraEffect: 0.8, threatWard: 0.8,
      mountHp: 1.5, mountDmg: 2.0, mountSpeed: 1.6, mountManaEff: 1.5, cryptonFind: 2.2
    };
    if (this.characterClass === 'support') {
      w.healPower = 6.2; w.shieldPower = 6.0; w.auraEffect = 5.6; w.threatWard = 4.8;
      w.cooldownRed *= 2.2; w.manaRegen *= 2.0; w.aoeScale *= 1.8; w.maxMana *= 1.6;
      w.physDmg *= 0.45; w.extraProj *= 0.4;
    }
    const wingCounts = { deadeye: 0, juggernaut: 0, elementalist: 0 };
    const statHits: Partial<Record<StatKey, number>> = {};

    // 1. Analyze Allocated Passive Tree Upgrades
    for (const pid of this.allocatedPassives) {
      const node = PASSIVE_MAP[pid];
      if (!node) continue;
      if (node.wing === 'deadeye') wingCounts.deadeye += 1;
      else if (node.wing === 'juggernaut') wingCounts.juggernaut += 1;
      else if (node.wing === 'elementalist') wingCounts.elementalist += 1;
      for (const k of Object.keys(node.stats) as StatKey[]) {
        statHits[k] = (statHits[k] ?? 0) + (node.tier === 'keystone' ? 3 : node.tier === 'notable' ? 2 : 1);
      }
    }
    for (const [k, cnt] of Object.entries(statHits) as [StatKey, number][]) {
      w[k] *= 1 + Math.min(1.5, cnt * 0.16);
    }
    if (wingCounts.deadeye > 0) {
      const m = 1 + Math.min(0.65, wingCounts.deadeye * 0.05);
      w.physDmg *= m; w.attackSpeed *= m; w.critChance *= m; w.moveSpeed *= m; w.extraProj *= m;
    }
    if (wingCounts.juggernaut > 0) {
      const m = 1 + Math.min(0.65, wingCounts.juggernaut * 0.05);
      w.maxHp *= m; w.armor *= m; w.eleResist *= m; w.lifeRegen *= m; w.lifeLeech *= m; w.lifeOnKill *= m;
    }
    if (wingCounts.elementalist > 0) {
      const m = 1 + Math.min(0.65, wingCounts.elementalist * 0.05);
      w.fireDmg *= m; w.coldDmg *= m; w.lightDmg *= m; w.maxMana *= m; w.manaRegen *= m; w.cooldownRed *= m; w.aoeScale *= m;
    }

    // 2. Analyze Equipped Active Skills
    for (const sid of this.equippedSkills) {
      const sd = SKILLS[sid];
      if (!sd) continue;
      if (sd.element === 'fire') w.fireDmg *= 1.18;
      else if (sd.element === 'cold') w.coldDmg *= 1.18;
      else if (sd.element === 'light') w.lightDmg *= 1.18;
      else if (sd.element === 'phys') w.physDmg *= 1.15;
      if (sd.category === 'aoe' || sd.category === 'area') { w.aoeScale *= 1.16; w.cooldownRed *= 1.1; }
      if (sd.category === 'spell' || sd.category === 'support') { w.manaRegen *= 1.14; w.cooldownRed *= 1.14; }
    }

    // 3. Apply Player Preference Override
    const pref = this.equipPreference;
    let label = 'Auto • Balanced';
    if (pref === 'dps') {
      label = 'DPS Focus';
      (['physDmg', 'fireDmg', 'coldDmg', 'lightDmg', 'attackSpeed', 'critChance', 'extraProj'] as StatKey[]).forEach((k) => { w[k] *= 2.1; });
      w.aoeScale *= 1.4; w.lifeLeech *= 1.4;
    } else if (pref === 'tank') {
      label = 'Tank & Sustain';
      (['maxHp', 'armor', 'eleResist', 'lifeRegen', 'lifeLeech', 'lifeOnKill'] as StatKey[]).forEach((k) => { w[k] *= 2.3; });
    } else if (pref === 'elemental') {
      label = 'Elemental & Caster';
      (['fireDmg', 'coldDmg', 'lightDmg', 'maxMana', 'manaRegen', 'cooldownRed', 'aoeScale'] as StatKey[]).forEach((k) => { w[k] *= 2.2; });
    } else if (pref === 'speed_mf') {
      label = 'Speed & Loot (MF)';
      (['moveSpeed', 'itemRarity', 'attackSpeed', 'vaalChargeRate', 'extraProj'] as StatKey[]).forEach((k) => { w[k] *= 2.3; });
    } else if (pref === 'support') {
      label = 'Support & Auras';
      (['healPower', 'shieldPower', 'auraEffect', 'threatWard', 'cooldownRed', 'manaRegen', 'aoeScale'] as StatKey[]).forEach((k) => { w[k] = Math.max(4, w[k]) * 2.2; });
    } else {
      const topWing = (Object.entries(wingCounts) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
      if (this.characterClass === 'support') label = 'Auto • Support';
      else if (topWing && topWing[1] >= 1) {
        label = `Auto • ${topWing[0][0].toUpperCase()}${topWing[0].slice(1)}`;
      }
    }

    const nice: Record<StatKey, string> = {
      physDmg: 'Phys Dmg', fireDmg: 'Fire Dmg', coldDmg: 'Cold Dmg', lightDmg: 'Light Dmg',
      attackSpeed: 'Atk Speed', critChance: 'Crit %', extraProj: '+Proj', aoeScale: 'AoE',
      cooldownRed: 'CDR', lifeLeech: 'Leech', maxHp: 'Max Life', armor: 'Armour',
      eleResist: 'Ele Res', lifeRegen: 'Life Regen', lifeOnKill: 'Life/Kill', maxMana: 'Max Mana',
      manaRegen: 'Mana Regen', moveSpeed: 'Move Spd', itemRarity: 'Rarity %', vaalChargeRate: 'Vaal Rate',
      healPower: 'Heal Pwr', shieldPower: 'Shield Str', auraEffect: 'Aura Pwr', threatWard: 'Ward %',
      mountHp: 'Mount HP', mountDmg: 'Dragon Atk', mountSpeed: 'Fly Spd', mountManaEff: 'Dragon Mana', cryptonFind: 'Crypton %'
    };
    const topStats = (Object.keys(w) as StatKey[])
      .sort((a, b) => (b === 'extraProj' ? w[b] * 0.14 : w[b]) - (a === 'extraProj' ? w[a] * 0.14 : w[a]))
      .slice(0, 3)
      .map((k) => nice[k]);
    return { label, weights: w, topStats };
  }

  scoreItemForBuild(item: EquipmentItem, weights?: Record<StatKey, number>): number {
    const w = weights ?? this.getSmartBuildProfile().weights;
    let score = item.level * 1.2 + (item.rarity === 'unique' ? 18 : item.rarity === 'rare' ? 8 : item.rarity === 'magic' ? 3 : 0);
    score += item.implicit.value * (w[item.implicit.stat] ?? 1);
    for (const a of item.affixes) score += a.value * (w[a.stat] ?? 1);
    return score;
  }

  isSmartUpgrade(item: EquipmentItem): boolean {
    const cur = this.equipped[item.slot];
    if (!cur) return true;
    const w = this.getSmartBuildProfile().weights;
    return this.scoreItemForBuild(item, w) > this.scoreItemForBuild(cur, w) + 0.5;
  }

  equipBestGear(): { changed: number; profileLabel: string } {
    const profile = this.getSmartBuildProfile();
    const w = profile.weights;
    let changed = 0;

    for (const slot of ['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet'] as EquipSlot[]) {
      const cur = this.equipped[slot];
      const curScore = cur ? this.scoreItemForBuild(cur, w) : -1;
      let bestIdx = -1;
      let bestScore = curScore;

      for (let i = 0; i < this.inventory.length; i++) {
        const cand = this.inventory[i];
        if (cand.slot !== slot) continue;
        const sc = this.scoreItemForBuild(cand, w);
        if (sc > bestScore + 0.5) {
          bestScore = sc;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        const [winner] = this.inventory.splice(bestIdx, 1);
        if (cur) this.inventory.push(cur);
        this.equipped[slot] = winner;
        changed += 1;
      }
    }

    if (changed > 0) {
      this.recomputeStats();
      this.audio.playLevelUp();
      this.onToast(`✦ Equipped ${changed} best ${changed === 1 ? 'upgrade' : 'upgrades'} (${profile.label})!`, 'level');
      this.saveGame();
      this.onStateChange();
    } else {
      this.audio.playClick();
      this.onToast(`✓ Already wearing best gear for ${profile.label}!`, 'level');
    }
    return { changed, profileLabel: profile.label };
  }

  unequipSlot(slot: EquipSlot) {
    const item = this.equipped[slot];
    if (!item) return;
    delete this.equipped[slot];
    this.inventory.push(item);
    this.recomputeStats();
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  salvageItem(itemId: string) {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [item] = this.inventory.splice(idx, 1);
    if (item.rarity === 'unique' || item.rarity === 'rare') {
      this.currency.chaos += 1;
      this.onToast(`Salvaged ${item.name} → +1 Chaos Orb`, 'rare');
    } else {
      this.currency.transmutation += 1;
      this.onToast(`Salvaged ${item.name} → +1 Transmute`);
    }
    this.audio.playLoot('currency');
    this.saveGame();
    this.onStateChange();
  }

  salvageAllNormals() {
    let count = 0;
    this.inventory = this.inventory.filter((it) => {
      if (it.rarity === 'normal') { count += 1; return false; }
      return true;
    });
    if (count > 0) {
      this.currency.transmutation += count;
      this.audio.playLoot('currency');
      this.onToast(`Salvaged ${count} Normal items → +${count} Transmute`);
      this.saveGame();
      this.onStateChange();
    } else {
      this.onToast('No Normal items in backpack.');
    }
  }

  useCurrencyOnItem(curr: CurrencyType, itemId: string): { ok: boolean; msg: string } {
    if (this.currency[curr] <= 0) return { ok: false, msg: 'None remaining.' };
    const item = this.inventory.find((i) => i.id === itemId) ?? Object.values(this.equipped).find((i) => i?.id === itemId);
    if (!item) return { ok: false, msg: 'Item not found.' };
    const res = applyCurrencyToItem(item, curr);
    if (res.ok) {
      this.currency[curr] -= 1;
      this.advanceQuest('craft_item');
      this.recomputeStats();
      this.audio.playLoot(curr === 'chaos' ? 'unique' : 'rare');
      this.onToast(res.msg, curr === 'chaos' ? 'rare' : undefined);
      this.saveGame();
      this.onStateChange();
    }
    return res;
  }

  allocatePassive(id: string): boolean {
    if (this.unspentPassives <= 0 || !canAllocateNode(id, this.allocatedPassives)) return false;
    this.allocatedPassives.add(id);
    this.unspentPassives -= 1;
    this.recomputeStats();
    this.audio.playLevelUp();
    this.onToast(`Allocated ${PASSIVE_MAP[id].name}`, 'level');
    this.saveGame();
    this.onStateChange();
    return true;
  }

  respecPassives() {
    if (this.allocatedPassives.size <= 1) return;
    const refunded = this.allocatedPassives.size - 1;
    this.allocatedPassives = new Set(['origin']);
    this.unspentPassives += refunded;
    this.recomputeStats();
    this.audio.playClick();
    this.onToast(`Refunded ${refunded} passive points`);
    this.saveGame();
    this.onStateChange();
  }

  socketGem(skillId: SkillId, gemId: SupportGemId): boolean {
    const slot = this.skillSlots[skillId];
    const def = SKILLS[skillId];
    const gem = SUPPORT_GEMS[gemId];
    if (!gemAppliesToSkill(gem, skillId)) { this.onToast(`${gem.name} cannot support ${def.name}`); return false; }
    if (slot.gems.length >= def.maxSockets) { this.onToast(`${def.name} sockets are full`); return false; }
    if (slot.gems.includes(gemId)) { this.onToast(`${gem.shortTag} already linked`); return false; }
    const idx = this.gemStash.indexOf(gemId);
    if (idx === -1) return false;
    this.gemStash.splice(idx, 1);
    slot.gems.push(gemId);
    this.audio.playLoot('gem');
    this.onToast(`Linked ${gem.shortTag} → ${def.name}`);
    this.saveGame();
    this.onStateChange();
    return true;
  }

  unsocketGem(skillId: SkillId, gemId: SupportGemId) {
    const slot = this.skillSlots[skillId];
    const idx = slot.gems.indexOf(gemId);
    if (idx === -1) return;
    slot.gems.splice(idx, 1);
    this.gemStash.push(gemId);
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  // ================= Summoning Skills =================
  equipSummon(id: SummonSkillId, slotIndex?: number) {
    if (!this.summonLevels[id]) return;
    // Remove if already in another slot
    for (let i = 0; i < 4; i++) if (this.equippedSummons[i] === id) this.equippedSummons[i] = null;
    const idx = slotIndex ?? this.equippedSummons.findIndex((s) => s === null);
    this.equippedSummons[idx >= 0 ? idx : 0] = id;
    this.audio.playClick();
    this.saveGame();
    this.onStateChange();
  }

  castSummonSlot(slotIdx: number) {
    const sid = this.equippedSummons[slotIdx];
    if (!sid) {
      this.onToast(`Slot ${slotIdx + 4} empty — Press [U] to equip a Summon Skill`);
      return;
    }
    this.castSummon(sid);
  }

  clearPlayerDebuffs() {
    this.playerDebuffs = {
      blindness: 0, slowness: 0, nausea: 0, dizziness: 0, no_healing: 0, poison: 0, silenced: 0
    };
    this.playerPoisonDps = 0;
    this.playerPoisonTick = 0;
  }

  private healPlayer(amount: number): number {
    if (amount <= 0) return 0;
    if (this.playerDebuffs.no_healing > 0) return 0;
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
    return this.player.hp - before;
  }

  applyPlayerAffliction(aff: PlayerAfflictionPayload) {
    if (this.dead || this.pvpProtectTimer > 0 || this.isGuiUntargetable || this.serverSwitching) return;
    if (this.hasBuff('team_invuln')) {
      this.spawnFloat(this.player.x, this.player.y - 30, 'IMMUNE!', '#fde047', 1.0);
      return;
    }
    if (this.hasBuff('threat_ward') && ['blindness', 'dizziness', 'nausea', 'silenced'].includes(aff.kind)) {
      this.spawnFloat(this.player.x, this.player.y - 30, 'WARDED!', '#e879f9', 1.0);
      return;
    }
    if (this.hasBuff('hazard_ward') && ['poison', 'no_healing', 'slowness'].includes(aff.kind)) {
      this.spawnFloat(this.player.x, this.player.y - 30, 'WARDED!', '#2dd4bf', 1.0);
      return;
    }
    const wardRed = Math.min(0.65, this.stats.threatWard / 100);
    const dur = Math.max(0.4, aff.duration * (1 - wardRed));
    this.playerDebuffs[aff.kind] = Math.max(this.playerDebuffs[aff.kind], dur);
    if (aff.kind === 'poison') {
      this.playerPoisonDps = Math.max(this.playerPoisonDps, aff.poisonDps ?? 6);
    }
    const meta: Record<PlayerDebuffKind, [string, string]> = {
      blindness: ['BLINDED!', '#cbd5e1'],
      slowness: ['SLOWED!', '#7dd3fc'],
      nausea: ['NAUSEATED!', '#86efac'],
      dizziness: ['DIZZY!', '#fde047'],
      no_healing: ['NO HEALING!', '#fb7185'],
      poison: ['POISONED!', '#4ade80'],
      silenced: ['SILENCED (2s)!', '#e879f9']
    };
    const [label, col] = meta[aff.kind];
    this.spawnFloat(this.player.x, this.player.y - 30, label, col, 1.05);
    this.burstParticles(this.player.x, this.player.y - 8, col, 6);
  }

  private pickBossMeleeAffliction(e: Enemy): PlayerAfflictionPayload {
    const isVoid = this.world.id === 'void_sanctum' || e.archetype === 'boss_azathul' || e.archetype === 'boss_malakor';
    const isFire = e.archetype === 'boss_ignis' || e.archetype === 'pyromancer';
    const r = Math.random();
    if (isVoid) {
      if (r < 0.34) return { kind: 'blindness', duration: 3.5 };
      if (r < 0.67) return { kind: 'dizziness', duration: 3.0 };
      return { kind: 'silenced', duration: 2.0 };
    }
    if (isFire) {
      if (r < 0.52) return { kind: 'no_healing', duration: 5.0 };
      return { kind: 'nausea', duration: 4.0 };
    }
    if (r < 0.52) return { kind: 'poison', duration: 5.5, poisonDps: Math.max(4, Math.round(e.damage * 0.22)) };
    return { kind: 'slowness', duration: 4.0 };
  }

  castSummon(id: SummonSkillId) {
    if (this.dead || !this.started) return;
    if (this.playerDebuffs.silenced > 0) {
      if (this.silenceWarnCooldown <= 0) {
        this.silenceWarnCooldown = 0.55;
        this.spawnFloat(this.player.x, this.player.y - 24, 'SILENCED!', '#e879f9', 1.0);
      }
      return;
    }
    const lv = this.summonLevels[id];
    if (!lv) return;
    const def = SUMMON_SKILLS[id];
    if (this.summonCooldowns[id] > 0) {
      this.onToast(`${def.name} recharging (${Math.ceil(this.summonCooldowns[id])}s CD)`);
      return;
    }
    const existing = this.summonUnits.filter((u) => u.skillId === id && !u.dead);
    if (existing.length > 0) {
      const rem = Math.max(0, Math.ceil(Math.max(...existing.map((u) => u.life))));
      this.onToast(`${def.name} active (${rem}s until decay)`);
      return;
    }
    if (this.player.mana < def.manaCost) {
      this.onToast(`Not enough Mana (${def.manaCost} MP)`);
      return;
    }
    this.player.mana -= def.manaCost;
    this.breakInvisibility(`summoned ${def.name}`);
    // Cooldown starts ONLY after units decay (30s) or die from an enemy attack!

    const mapLv = MAPS[this.world.id]?.bossLevel ?? 1;
    const st = getSummonStats(id, lv, this.level, mapLv, this.getPlayerBonusDmg());
    for (let i = 0; i < st.count; i++) {
      const a = (i / st.count) * Math.PI * 2;
      this.summonUnits.push({
        id: this.nextEntityId++,
        skillId: id,
        level: lv,
        x: this.player.x + Math.cos(a) * 24,
        y: this.player.y + Math.sin(a) * 24,
        vx: 0,
        vy: 0,
        hp: st.maxHp,
        maxHp: st.maxHp,
        damage: st.damage,
        speed: st.speed,
        attackRange: def.attackRange,
        attackCooldown: st.attackCooldown,
        attackTimer: 0.15,
        specialTimer: 1.5,
        facing: 1,
        anim: Math.random() * 5,
        hitFlash: 0,
        orbitAngle: a,
        life: SUMMON_DECAY_SEC,
        maxLife: SUMMON_DECAY_SEC
      });
    }
    this.audio.playSummon();
    this.burstParticles(this.player.x, this.player.y - 6, def.color, 20);
    if (this.net.online && !this.soloServerMode) {
      this.net.broadcastSkillFx({
        fromId: this.net.userId, fromName: this.net.username,
        skillId: id, skillName: def.name, category: 'support',
        x: this.player.x, y: this.player.y, color: def.color, accentColor: def.accentColor, showTag: true
      });
    }
    this.onToast(`Summoned ${st.count}× ${def.name} (Lv.${lv}) — 30s lifetime!`, 'summon');
  }

  getPlayerBonusDmg(): number {
    return this.stats.physDmg + this.stats.fireDmg + this.stats.coldDmg + this.stats.lightDmg;
  }

  private grantSummonSkill(id: SummonSkillId) {
    const def = SUMMON_SKILLS[id];
    const prev = this.summonLevels[id] ?? 0;
    const next = prev + 1;
    this.summonLevels[id] = next;
    this.advanceQuest('obtain_summon');

    if (prev === 0) {
      const empty = this.equippedSummons.findIndex((s) => s === null);
      if (empty >= 0) this.equippedSummons[empty] = id;
      this.onToast(`NEW SUMMON SKILL: ${def.name} (Lv.1)! [Key ${empty >= 0 ? empty + 4 : 'U'}]`, 'summon');
    } else {
      const st = getSummonStats(id, next);
      this.onToast(`${def.name} LEVELED UP → Lv.${next} (${st.count} units)!`, 'summon');
    }
    this.audio.playLoot('summon');
    this.saveGame();
    this.onStateChange();
  }

  useFlask(idx: number) {
    const f = this.flasks[idx];
    if (!f || f.charges <= 0) return;
    if (idx === 0) {
      if (this.playerDebuffs.no_healing > 0) {
        this.spawnFloat(this.player.x, this.player.y - 24, 'HEALING BLOCKED!', '#fb7185', 1.0);
        this.onToast('Cannot heal while cursed with No Healing!', 'unique');
        return;
      }
      if (this.player.hp >= this.player.maxHp) return;
      const heal = Math.round(this.player.maxHp * 0.45);
      this.healPlayer(heal);
      this.spawnFloat(this.player.x, this.player.y - 20, `+${heal}`, '#6eff8f', 1.1);
    } else if (idx === 1) {
      if (this.player.mana >= this.player.maxMana) return;
      const gain = Math.round(this.player.maxMana * 0.65);
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + gain);
      this.spawnFloat(this.player.x, this.player.y - 20, `+${gain} MP`, '#66b8ff', 1);
    } else {
      this.addBuff('quicksilver', 'Quicksilver', 4.5, '#ffd966');
    }
    f.charges -= 1;
    this.audio.playFlask();
    this.burstParticles(this.player.x, this.player.y - 6, idx === 0 ? '#5ef27c' : idx === 1 ? '#61b8ff' : '#ffe47d', 8);
  }

  private addBuff(id: ActiveBuff['id'], label: string, duration: number, color: string) {
    const existing = this.buffs.find((b) => b.id === id);
    if (existing) existing.remaining = Math.max(existing.remaining, duration);
    else this.buffs.push({ id, label, remaining: duration, color });
  }

  private hasBuff(id: ActiveBuff['id']): boolean {
    return this.buffs.some((b) => b.id === id);
  }

  private breakInvisibility(reason?: string) {
    const idx = this.buffs.findIndex((b) => b.id === 'invis');
    if (idx === -1) return;
    this.buffs.splice(idx, 1);
    this.spawnFloat(this.player.x, this.player.y - 28, 'REVEALED!', '#cbd5e1', 1.15);
    this.burstParticles(this.player.x, this.player.y - 8, '#cbd5e1', 14);
    if (reason) this.onToast(`Invisibility broken — ${reason}!`);
  }

  private rollPlayerDamage(mult = 1): { damage: number; crit: boolean; fire: number; cold: boolean; light: number } {
    const base = this.stats.physDmg + this.stats.fireDmg + this.stats.coldDmg + this.stats.lightDmg;
    const spread = 0.88 + Math.random() * 0.24;
    // 50% balance nerf to player buffs & skill damage output (enemies/bosses untouched)
    const furyDmg = (this.hasBuff('fury') ? 1.175 : 1) * (this.hasBuff('crit_aura') ? 1.15 : 1) * (this.hasBuff('sanctuary_blessing') ? 1.125 : 1);
    const runeDmg = this.hasBuff('runic_overdrive') ? 1.15 : 1;
    const critBonus = (this.hasBuff('fury') ? 10 : 0) + (this.hasBuff('crit_aura') ? 17.5 : 0) + (this.hasBuff('chorus_aura') ? 12.5 : 0) + (this.hasBuff('sanctuary_blessing') ? 12.5 : 0);
    const crit = Math.random() * 100 < (this.stats.critChance + critBonus);
    const dmg = Math.max(1, Math.round(base * mult * 0.5 * furyDmg * runeDmg * spread * (crit ? 1.75 : 1)));
    return { damage: dmg, crit, fire: this.stats.fireDmg, cold: this.stats.coldDmg > 0, light: this.stats.lightDmg };
  }

  equipActiveSkill(skillId: SkillId, slotIndex: number) {
    if (!SKILLS[skillId] || slotIndex < 0 || slotIndex > 4) return;
    const prevIdx = this.equippedSkills.indexOf(skillId);
    if (prevIdx !== -1 && prevIdx !== slotIndex) {
      const displaced = this.equippedSkills[slotIndex];
      this.equippedSkills[prevIdx] = displaced;
    }
    this.equippedSkills[slotIndex] = skillId;
    this.audio.playClick();
    this.onToast(`Equipped ${SKILLS[skillId].name} → [${SKILL_SLOT_KEYS[slotIndex]}]`, 'level');
    this.saveGame();
    this.onStateChange();
  }

  castSkillSlot(slotIdx: number) {
    if (this.isMounted && (slotIdx === 0 || slotIdx === 1)) {
      this.castDragonSkill(slotIdx);
      return;
    }
    const sid = this.equippedSkills[slotIdx];
    if (sid && SKILLS[sid]) this.castSkill(sid);
  }

  private castDragonSkill(slotIdx: 0 | 1) {
    if (this.dead || !this.started || !this.isMounted) return;
    const mount = this.getEquippedMount();
    if (!mount) { this.isMounted = false; return; }
    const def = DRAGONS[mount.dragonId];
    const sk = slotIdx === 0 ? def.skill1 : def.skill2;
    if (this.dragonSkillCooldowns[slotIdx] > 0) return;

    const ds = getDragonStats(mount.dragonId, mount.level, this.stats);
    this.breakInvisibility('cast dragon skill');
    const cdr = Math.max(0.62, 1 - this.stats.cooldownRed / 100);
    const manaFrac = sk.manaCostPct * ds.manaCostMult;
    const fullCost = Math.round(this.player.maxMana * manaFrac);

    if (slotIdx === 0) {
      // Skill 1: Channeled Fire Charge / Solar Blaze / Abyssal Frost Torrent (drains 20% Mana over duration!)
      if (this.player.mana < Math.max(5, Math.round(fullCost * 0.25))) {
        this.spawnFloat(this.player.x, this.player.y - 34, 'LOW MANA!', '#60a5fa', 1.0);
        return;
      }
      const aimAngle = this.mobileMode
        ? this.mobileAimAngle
        : Math.atan2(this.mouse.wy - (this.player.y - 16), this.mouse.wx - this.player.x);
      this.dragonSkillCooldowns[0] = sk.cooldown * 1.35 * cdr;
      this.dragonBreathState = {
        active: true,
        remaining: sk.duration,
        maxDur: sk.duration,
        tickTimer: 0.05,
        angle: aimAngle,
        dragonId: mount.dragonId
      };
      this.audio.playDragonSkillSfx(mount.dragonId, 1, sk.duration, {
        volume: 0.78,
        fadeOutSec: 0.75,
        channelKey: 'local_breath'
      });
      this.addShake(0.24, 2.6);
      this.spawnFloat(this.player.x, this.player.y - 42, `🔥 ${sk.name.toUpperCase()}!`, sk.accentColor, 1.15);
      this.flushDragonPos(true);
      this.net.broadcastSkillFx({
        fromId: this.net.userId,
        fromName: this.net.username,
        skillId: sk.id,
        skillName: sk.name,
        category: 'aoe',
        x: this.player.x,
        y: this.player.y,
        color: sk.color,
        accentColor: sk.accentColor,
        radius: sk.radius,
        showTag: true,
        dragonId: mount.dragonId,
        dragonBreath: { duration: sk.duration, angle: aimAngle, radius: sk.radius }
      });
      this.onStateChange();
    } else {
      // Skill 2: Abomination / Cinder Cataclysm / Nemesis Maelstrom — tail shakes left/right & strikes EVERY enemy beneath!
      if (this.player.mana < fullCost) {
        this.spawnFloat(this.player.x, this.player.y - 34, `NEED ${Math.round(manaFrac * 100)}% MANA`, '#60a5fa', 0.95);
        return;
      }
      this.player.mana -= fullCost;
      this.dragonSkillCooldowns[1] = sk.cooldown * 1.35 * cdr;
      this.dragonTailWhipTimer = sk.duration;
      this.audio.playDragonSkillSfx(mount.dragonId, 2, sk.duration + 1.5, {
        volume: 0.84,
        fadeOutSec: 0.75,
        channelKey: 'local_skill2'
      });
      this.addShake(0.42, 4.2);

      const playerBase = this.stats.physDmg + this.stats.fireDmg + this.stats.coldDmg + this.stats.lightDmg;
      const totalDmg = Math.max(40, Math.round((playerBase + ds.atk) * sk.dmgMult));
      const targets = this.world.enemies.filter(
        (e) => !e.dead && !e.dormant && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= sk.radius
      );
      if (targets.length === 0) {
        this.burstParticles(this.player.x, this.player.y - 12, sk.color, 18);
        this.spawnFloat(this.player.x, this.player.y - 42, `${sk.name.toUpperCase()}!`, sk.accentColor, 1.15);
      } else {
        this.spawnFloat(this.player.x, this.player.y - 42, `☠ ${sk.name.toUpperCase()} (${targets.length})!`, sk.accentColor, 1.25);
        targets.forEach((e, idx) => {
          this.dragonStrikes.push({
            x: e.x, y: e.y,
            timer: -Math.min(0.45, idx * 0.04),
            duration: 0.42,
            dragonId: mount.dragonId,
            damage: totalDmg,
            hit: false
          });
        });
      }
      const strikeList = targets.slice(0, 24).map((e, idx) => ({
        x: Math.round(e.x),
        y: Math.round(e.y),
        delay: +Math.min(0.45, idx * 0.04).toFixed(2),
        duration: 0.42,
        dragonId: mount.dragonId
      }));
      this.flushDragonPos(true);
      this.net.broadcastSkillFx({
        fromId: this.net.userId,
        fromName: this.net.username,
        skillId: sk.id,
        skillName: sk.name,
        category: 'aoe',
        x: this.player.x,
        y: this.player.y,
        color: sk.color,
        accentColor: sk.accentColor,
        radius: sk.radius,
        showTag: true,
        dragonId: mount.dragonId,
        dragonTailWhip: sk.duration,
        dragonStrikes: strikeList.length ? strikeList : undefined
      });
      this.onStateChange();
    }
  }

  castSkill(skillId: SkillId) {
    if (this.dead || !this.started) return;
    const def = SKILLS[skillId];
    if (!def) return;
    // Purify Cleanse & Truesight Ward can be used even while SILENCED!
    if (this.playerDebuffs.silenced > 0 && skillId !== 'purify_cleanse' && skillId !== 'truesight_ward') {
      if (this.silenceWarnCooldown <= 0) {
        this.silenceWarnCooldown = 0.55;
        this.spawnFloat(this.player.x, this.player.y - 24, 'SILENCED!', '#e879f9', 1.0);
      }
      return;
    }
    if (!this.skillSlots[skillId]) this.skillSlots[skillId] = { id: skillId, cooldown: 0, gems: [] };
    const slot = this.skillSlots[skillId];
    if (slot.cooldown > 0) return;

    const gems = slot.gems;
    let manaMult = 1;
    const gb = this.getGemBonuses(skillId, gems);
    const manaCost = Math.round(def.manaCost * gb.manaMult);

    if (def.isVaal) {
      const needSouls = Math.round((def.vaalCost ?? 100) * gb.vaalCostMult);
      if (this.vaalSouls < needSouls) {
        this.onToast(`Need ${needSouls} Vaal Souls (${Math.floor(this.vaalSouls)}/${needSouls})`);
        return;
      }
      this.vaalSouls = 0;
    } else if (this.player.mana < manaCost) return;
    else this.player.mana -= manaCost;

    const skLv = this.getSkillLevelMultipliers(skillId);
    const haste = gb.cdMult;
    const clarityCd = (this.hasBuff('clarity') ? 0.825 : 1) * (this.hasBuff('speed_aura') ? 0.875 : 1);
    const cdr = Math.max(0.62, (1 - this.stats.cooldownRed / 100) * clarityCd * skLv.cdMult);
    const aspdBuff = (this.hasBuff('haste') ? 0.125 : 0) + (this.hasBuff('fury') ? 0.125 : 0) + (this.hasBuff('chrono') ? 0.175 : 0) + (this.hasBuff('speed_aura') ? 0.2 : 0) + (this.hasBuff('chorus_aura') ? 0.15 : 0);
    const aspd = Math.max(0.58, 1 / (1 + this.stats.attackSpeed / 100 + aspdBuff));
    slot.cooldown = ((skillId === 'split_arrow' || skillId === 'radiant_bolt') ? def.baseCooldown * aspd : def.baseCooldown * cdr) * haste;
    // Healing, buff, shield, ward & utility abilities level up by usage on both PC and mobile!
    if (isUsageLeveledSkill(skillId)) {
      this.awardSkillProgress(skillId, 1);
    } else if (def.category === 'support' || def.mechanism.startsWith('sup_')) {
      this.recentSupportSkillId = skillId;
      this.recentSupportSkillTimer = 12;
    }
    if (gb.cleansePoison) {
      this.playerDebuffs.poison = 0;
      this.playerDebuffs.no_healing = 0;
    }
    if (gb.cleanseAll) {
      this.clearPlayerDebuffs();
    }
    if (gb.manaRefundPct > 0 && !def.isVaal) {
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + Math.round(manaCost * gb.manaRefundPct));
    }
    if (gb.grantHasteBuff) {
      this.addBuff('haste', 'Mythic Haste', 4.5, '#fde047');
    }
    if (gb.grantPhaseBuff) {
      this.player.iFrames = Math.max(this.player.iFrames, 0.55 + gb.iFrameBonus);
      this.addBuff('speed_aura', 'Dimensional Phase', 2.5, '#e879f9');
    }
    if (gb.grantDivineHalo > 0) {
      this.addBuff('team_invuln', 'Mythic Divine Halo', gb.grantDivineHalo, '#fff176');
    }
    if (gb.resetNonVaalCdPct > 0) {
      const keep = 1 - Math.min(0.85, gb.resetNonVaalCdPct);
      for (const [sid, st] of Object.entries(this.skillSlots)) {
        if (sid === skillId || SKILLS[sid]?.isVaal) continue;
        if (st.cooldown > 0) st.cooldown *= keep;
      }
      this.spawnFloat(this.player.x, this.player.y - 34, 'ETERNITY RESET!', '#ff66e5', 1.15);
    }
    // Any cast/skill breaks invisibility immediately (except casting the invisibility veil/sanctuary itself!)
    if (def.mechanism !== 'sup_invis_veil' && def.mechanism !== 'sup_invis_dome') {
      this.breakInvisibility(`cast ${def.name}`);
    }

    const authAim = this.getAuthoritativeAim(true);
    const dx = authAim.worldX - this.player.x;
    const dy = authAim.worldY - (this.player.y - 6);
    const angle = authAim.angle;
    const vfxProf = getSkillVfxProfile(skillId, def);
    this.aimEngageTimer = Math.max(this.aimEngageTimer, 0.85);
    this.castAnimState = vfxProf.castGesture;
    if (Math.abs(dx) > Math.abs(dy)) this.player.facing = dx < 0 ? 1 : 2;
    else this.player.facing = dy < 0 ? 3 : 0;
    const launch = this.getProjectileLaunch(angle, authAim.worldX, authAim.worldY, 0, this.castAnimState);

    const addFire = gb.addFire;
    const addCold = gb.addCold;
    const vampBonus = this.hasBuff('vampiric') ? 0.08 : 0;
    const lifeLeech = Math.max(gb.lifeLeech, this.stats.lifeLeech / 100) + vampBonus;
    const conc = gb.dmgMult;
    const aoeMult = (1 + this.stats.aoeScale / 100) * skLv.aoeMult * gb.aoeMult;
    const gemDurMult = gb.durMult * (1 + (skLv.healMult - 1) * 0.45);
    const gemHealMult = gb.healMult * skLv.healMult;
    const gemShieldMult = gb.shieldMult * skLv.healMult;
    const extraProj = gb.extraProj + Math.floor(this.stats.extraProj);
    const txCur = this.player.x + Math.cos(angle) * Math.min(155, Math.hypot(dx, dy));
    const tyCur = this.player.y + Math.sin(angle) * Math.min(155, Math.hypot(dx, dy));
    const dmgM = ((def.dmgMult ?? 1.5) * conc + (addFire ? 0.35 : 0)) * skLv.dmgMult;
    const elemFire = def.element === 'fire' || addFire > 0;
    const elemCold = def.element === 'cold' || addCold;
    const elemPoison = def.element === 'poison' || gb.addPoison;
    const elemShock = def.element === 'light' || gb.addShock;

    const prevProjLen = this.projectiles.length;
    const prevArcLen = this.lightningArcs.length;
    const prevTeleLen = this.telegraphs.length;
    const prevZoneLen = this.groundZones.length;

    // Complete 81-skill VFX Anticipation + Shape-Distinct Impact + Hero Cast Keyframe Pose!
    const vfxTheme = vfxProf.theme;
    const vfxPal = THEME_PALETTES[vfxTheme];
    this.castPoseDur = def.category === 'aoe' || def.category === 'vaal' ? 0.30 : 0.22;
    this.castPoseTimer = this.castPoseDur;
    this.skillVfx.spawnCastAnticipation(launch.x, launch.y, angle, vfxTheme, Math.min(34, (def.radius ?? 32) * 0.48), vfxProf.shape);
    if (def.category === 'aoe' || def.category === 'vaal' || def.category === 'area') {
      const impactX = def.mechanism === 'aoe_nova' || def.mechanism === 'aoe_waves' ? this.player.x : txCur;
      const impactY = def.mechanism === 'aoe_nova' || def.mechanism === 'aoe_waves' ? this.player.y : tyCur;
      const impR = (def.radius ?? 68) * aoeMult;
      const isHeavy = def.category === 'vaal' || impR >= 60;
      this.skillVfx.spawnSkillImpact(impactX, impactY, angle, vfxTheme, impR, isHeavy, vfxProf.shape);
      if (isHeavy) {
        this.skillVfx.spawnSecondaryBursts(impactX, impactY, vfxPal.primary, vfxPal.core, impR, def.category === 'vaal' ? 6 : 4);
        this.hitStopTimer = Math.max(this.hitStopTimer, vfxProf.hitStop * 0.72);
      }
    }

    switch (def.mechanism) {
      case 'arrow_volley': {
        this.player.attackRecoil = 0.14;
        const count = 1 + extraProj;
        const spreadStep = count > 1 ? 0.14 : 0;
        for (let i = 0; i < count; i++) {
          const a = launch.angle + (i - (count - 1) / 2) * spreadStep;
          const r = this.rollPlayerDamage(1 + (addFire ? 0.35 : 0));
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: addFire ? 'fire_arrow' : 'arrow',
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 245, vy: Math.sin(a) * 245,
            damage: r.damage, crit: r.crit, life: 0.72, maxLife: 0.72, radius: 4,
            color: addFire ? '#ff9944' : addCold || r.cold ? '#88ddff' : '#fff0b3',
            hitIds: new Set(), forkLeft: gb.extraFork, chainLeft: gb.extraChain,
            addFire: addFire + (r.fire > 0 ? 0.5 : 0), addCold: addCold || r.cold, lifeLeech, pierce: 0
          });
        }
        this.audio.playBow();
        break;
      }
      case 'chain_lightning':
      case 'spell_beam': {
        const jumps = (def.mechanism === 'spell_beam' ? 6 : 3) + gb.extraChain;
        const hitSet = new Set<number>();
        let ox = launch.x, oy = launch.y, hitAny = false;
        for (let j = 0; j < jumps; j++) {
          let best: Enemy | null = null, bestD = 175;
          for (const e of this.world.enemies) {
            if (e.dead || hitSet.has(e.id)) continue;
            const d = Math.hypot(e.x - ox, e.y - oy);
            if (d < bestD) { bestD = d; best = e; }
          }
          if (!best) {
            if (j === 0) this.spawnLightningArc(ox, oy, ox + Math.cos(launch.angle) * 100, oy + Math.sin(launch.angle) * 100, def.color);
            break;
          }
          hitAny = true; hitSet.add(best.id);
          this.spawnLightningArc(ox, oy, best.x, best.y - 6, addFire ? '#ffaa55' : def.color);
          const r = this.rollPlayerDamage(def.mechanism === 'spell_beam' ? dmgM : 1.35 * conc + (addFire ? 0.35 : 0));
          this.damageEnemy(best, r.damage, r.crit, elemFire, elemCold, lifeLeech, true, elemPoison, undefined, skillId);
          ox = best.x; oy = best.y - 6;
        }
        this.audio.playArc();
        if (hitAny) this.addShake(0.09, 1.8);
        break;
      }
      case 'dash_shock': {
        let mx = this.touchMoveVec.x, my = this.touchMoveVec.y;
        if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
        if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
        if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
        if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
        const dAng = mx !== 0 || my !== 0 ? Math.atan2(my, mx) : angle;
        this.player.dashTimer = 0.2; this.player.dashVx = Math.cos(dAng) * 285; this.player.dashVy = Math.sin(dAng) * 285;
        this.player.iFrames = Math.max(this.player.iFrames, 0.32 + gb.iFrameBonus); this.audio.playDash();
        const shockR = 42 * aoeMult;
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= shockR) {
            const r = this.rollPlayerDamage(0.95 * conc);
            this.damageEnemy(e, r.damage, r.crit, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
          }
        }
        this.burstParticles(this.player.x, this.player.y - 4, '#a3e4ff', 10);
        break;
      }
      case 'rain_telegraph': {
        const rad = (44 + (gems.includes('conc_area') || gems.includes('perf_cataclysm') ? 14 : 0)) * aoeMult;
        const r = this.rollPlayerDamage(1.85 * conc + (addFire ? 0.45 : 0));
        this.telegraphs.push({
          id: this.nextEntityId++, kind: 'rain_arrows', x: txCur, y: tyCur, radius: rad,
          timer: 0, duration: 0.42, color: addFire ? '#ff8b3d' : '#f5d76e', damage: r.damage, fromPlayer: true
        });
        this.audio.playRain();
        break;
      }
      case 'vaal_tempest': {
        this.tempestTimer = 5.2; this.tempestFireTimer = 0;
        this.addBuff('tempest', 'Vaal Tempest', 5.2, '#ff8e42');
        this.addShake(0.22, 3); this.audio.playVaal();
        this.burstParticles(this.player.x, this.player.y - 8, '#ffb85c', 22);
        this.onToast('VAAL TEMPEST UNLEASHED!', 'unique');
        break;
      }
      case 'aoe_nova': {
        const rad = (def.radius ?? 90) * aoeMult;
        const novaLeech = def.id === 'blood_maelstrom' ? lifeLeech + 0.14 : lifeLeech;
        this.telegraphs.push({ id: this.nextEntityId++, kind: 'shrine_ring', x: this.player.x, y: this.player.y, radius: rad, timer: 0, duration: 0.25, color: def.color, damage: 0, fromPlayer: true });
        this.burstParticles(this.player.x, this.player.y - 6, def.color, 26);
        this.addShake(0.18, 2.6); this.audio.playVaal();
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, r.crit, elemFire, elemCold, novaLeech, elemShock, elemPoison, undefined, skillId);
          }
        }
        break;
      }
      case 'aoe_meteor': {
        const rad = (def.radius ?? 64) * aoeMult;
        const r = this.rollPlayerDamage(dmgM);
        this.telegraphs.push({
          id: this.nextEntityId++, kind: 'rain_arrows', x: txCur, y: tyCur, radius: rad,
          timer: 0, duration: 0.55, color: def.color, damage: r.damage, fromPlayer: true
        });
        this.audio.playBossRoar(); this.burstParticles(txCur, tyCur - 20, '#fde047', 12);
        break;
      }
      case 'aoe_waves': {
        const rad = (def.radius ?? 105) * aoeMult;
        for (let w = 0; w < 3; w++) {
          const r = this.rollPlayerDamage(dmgM);
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'rain_arrows', x: this.player.x, y: this.player.y,
            radius: rad * (0.48 + w * 0.28), timer: 0, duration: 0.18 + w * 0.22,
            color: def.color, damage: r.damage, fromPlayer: true
          });
        }
        this.addShake(0.24, 3.2); this.audio.playBossRoar();
        break;
      }
      case 'aoe_vortex': {
        const rad = (def.radius ?? 100) * aoeMult;
        this.burstParticles(txCur, tyCur, def.color, 24);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(e.x - txCur, e.y - tyCur);
          if (dist <= rad && dist > 6) {
            const pa = Math.atan2(tyCur - e.y, txCur - e.x);
            e.x += Math.cos(pa) * Math.min(dist * 0.65, 55);
            e.y += Math.sin(pa) * Math.min(dist * 0.65, 55);
          }
        }
        const r = this.rollPlayerDamage(dmgM);
        this.telegraphs.push({ id: this.nextEntityId++, kind: 'rain_arrows', x: txCur, y: tyCur, radius: rad * 0.72, timer: 0, duration: 0.48, color: def.color, damage: r.damage, fromPlayer: true });
        this.audio.playVoidRift();
        break;
      }
      case 'pos_backstab': {
        let target: Enemy | null = null, bestD = 150;
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - txCur, e.y - tyCur);
          if (d < bestD) { bestD = d; target = e; }
        }
        if (target) {
          const behindX = target.x - target.facing * 20;
          const behindY = target.y;
          this.burstParticles(this.player.x, this.player.y - 6, '#c084fc', 10);
          if (isTileWalkable(this.world, Math.floor(behindX / 16), Math.floor(behindY / 16))) {
            this.player.x = behindX; this.player.y = behindY;
          }
          this.player.iFrames = Math.max(this.player.iFrames, 0.3);
          const isBehind = (this.player.x - target.x) * target.facing < 0;
          const r = this.rollPlayerDamage(dmgM * (isBehind ? 2.1 : 1.0));
          this.damageEnemy(target, r.damage, true, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
          this.spawnFloat(target.x, target.y - 26, isBehind ? 'BACKSTAB +110%!' : 'STRIKE!', '#e879f9', 1.2);
          this.burstParticles(target.x, target.y - 6, '#fae8ff', 14);
        } else {
          this.onToast('No enemy near cursor to backstab!');
        }
        this.audio.playDash();
        break;
      }
      case 'pos_longshot': {
        const r = this.rollPlayerDamage(dmgM);
        this.projectiles.push({
          id: this.nextEntityId++, fromPlayer: true, kind: 'spirit_arrow',
          x: launch.x, y: launch.y,
          startX: this.player.x, startY: this.player.y, bonusRangeScale: true,
          vx: Math.cos(launch.angle) * 320, vy: Math.sin(launch.angle) * 320,
          damage: r.damage, crit: r.crit, life: 0.95, maxLife: 0.95, radius: 5,
          color: def.color, hitIds: new Set(), forkLeft: gb.extraFork, chainLeft: gb.extraChain,
          addFire, addCold: elemCold, addShock: elemShock, addPoison: elemPoison, lifeLeech, pierce: 3
        });
        this.audio.playBow();
        break;
      }
      case 'pos_pointblank': {
        const count = 5 + extraProj;
        for (let i = 0; i < count; i++) {
          const a = launch.angle + (i - (count - 1) / 2) * 0.16;
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'fire_arrow',
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
            damage: r.damage, crit: r.crit, life: 0.34, maxLife: 0.34, radius: 4,
            color: def.color, hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 1, addCold: elemCold, lifeLeech, pierce: 0,
            startX: this.player.x, startY: this.player.y
          });
        }
        // Instant close-range +90% shockwave!
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d <= 70) {
            const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            if (Math.abs(Math.atan2(Math.sin(ea - angle), Math.cos(ea - angle))) <= 0.72) {
              const r = this.rollPlayerDamage(dmgM * 1.9);
              this.damageEnemy(e, r.damage, true, true, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
              this.spawnFloat(e.x, e.y - 24, 'POINT-BLANK!', '#fb7185', 1.15);
            }
          }
        }
        this.audio.playRain(); this.addShake(0.14, 2.2);
        break;
      }
      case 'pos_flank': {
        const rad = (def.radius ?? 72) * aoeMult;
        this.burstParticles(this.player.x + Math.cos(angle) * 28, this.player.y - 6 + Math.sin(angle) * 28, def.color, 18);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d <= rad) {
            const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            if (Math.abs(Math.atan2(Math.sin(ea - angle), Math.cos(ea - angle))) <= 1.25) {
              const flank = Math.abs(this.player.x - e.x) > Math.abs(this.player.y - e.y) * 0.45;
              const r = this.rollPlayerDamage(dmgM * (flank ? 1.75 : 1.0));
              this.damageEnemy(e, r.damage, flank ? true : r.crit, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
              if (flank) this.spawnFloat(e.x, e.y - 22, 'FLANK CRIT!', '#2dd4bf', 1.1);
            }
          }
        }
        this.audio.playDash();
        break;
      }
      case 'pos_lunge': {
        const startX = this.player.x, startY = this.player.y;
        const endX = startX + Math.cos(angle) * 110;
        const endY = startY + Math.sin(angle) * 110;
        this.player.dashTimer = 0.16; this.player.dashVx = Math.cos(angle) * 340; this.player.dashVy = Math.sin(angle) * 340;
        this.player.iFrames = 0.3;
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const t = Math.max(0, Math.min(1, ((e.x - startX) * (endX - startX) + (e.y - startY) * (endY - startY)) / (110 * 110)));
          const px = startX + (endX - startX) * t, py = startY + (endY - startY) * t;
          if (Math.hypot(e.x - px, e.y - py) <= 24) {
            const exec = e.hp < e.maxHp * 0.5;
            const r = this.rollPlayerDamage(dmgM * (exec ? 1.85 : 1.0));
            this.damageEnemy(e, r.damage, exec ? true : r.crit, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
            if (exec) this.spawnFloat(e.x, e.y - 24, 'EXECUTE +85%!', '#ef4444', 1.2);
          }
        }
        this.audio.playDash();
        break;
      }
      case 'pos_orbital': {
        for (let k = 0; k < 4 + extraProj; k++) {
          const a = angle + (k * Math.PI * 2) / (4 + extraProj);
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'frost_shard',
            x: this.player.x + Math.cos(a) * 16, y: this.player.y - 6 + Math.sin(a) * 16,
            vx: Math.cos(a) * 185, vy: Math.sin(a) * 185,
            damage: r.damage, crit: r.crit, life: 0.72, maxLife: 0.72, radius: 5,
            color: def.color, hitIds: new Set(), forkLeft: 0, chainLeft: 2, addFire, addCold: elemCold, lifeLeech, pierce: 2,
            startX: this.player.x, startY: this.player.y
          });
        }
        // Sweet-spot ring bonus (60-115px)
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d >= 58 && d <= 118) {
            const r = this.rollPlayerDamage(dmgM * 1.7);
            this.damageEnemy(e, r.damage, true, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
            this.spawnFloat(e.x, e.y - 22, 'SWEET SPOT!', '#67e8f9', 1.1);
          }
        }
        this.audio.playArc();
        break;
      }
      case 'pos_ricochet': {
        const count = 3 + extraProj;
        for (let i = 0; i < count; i++) {
          const a = launch.angle + (i - (count - 1) / 2) * 0.22;
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'arrow',
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 240, vy: Math.sin(a) * 240,
            damage: r.damage, crit: r.crit, life: 0.85, maxLife: 0.85, radius: 4,
            color: def.color, hitIds: new Set(), forkLeft: 0, chainLeft: 4 + gb.extraChain,
            addFire, addCold: elemCold, lifeLeech, pierce: 0
          });
        }
        this.audio.playBow();
        break;
      }
      case 'pos_impale': {
        const hits: { e: Enemy; d: number }[] = [];
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const proj = (e.x - this.player.x) * Math.cos(angle) + (e.y - this.player.y) * Math.sin(angle);
          if (proj < 0 || proj > 210) continue;
          const perp = Math.abs((e.x - this.player.x) * -Math.sin(angle) + (e.y - this.player.y) * Math.cos(angle));
          if (perp <= 20) hits.push({ e, d: proj });
        }
        hits.sort((a, b) => a.d - b.d);
        this.spawnLightningArc(launch.x, launch.y, launch.x + Math.cos(launch.angle) * 205, launch.y + Math.sin(launch.angle) * 205, def.color);
        hits.forEach((h, i) => {
          const isFar = i === hits.length - 1 && hits.length >= 2;
          const r = this.rollPlayerDamage(dmgM * (isFar ? 1.7 : 1.0));
          this.damageEnemy(h.e, r.damage, isFar ? true : r.crit, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
          if (isFar) this.spawnFloat(h.e.x, h.e.y - 24, 'IMPALE +70%!', '#f43f5e', 1.15);
        });
        this.audio.playBow(); this.addShake(0.1, 1.8);
        break;
      }
      case 'spell_fireball':
      case 'spell_frost':
      case 'spell_chaos':
      case 'spell_venom': {
        const cnt = def.mechanism === 'spell_chaos' ? 1 + (extraProj > 0 ? 1 : 0) : def.mechanism === 'spell_venom' ? 7 + extraProj : def.mechanism === 'spell_frost' ? 5 + extraProj : 3 + extraProj;
        const spread = def.mechanism === 'spell_venom' ? 0.14 : def.mechanism === 'spell_frost' ? 0.16 : 0.22;
        const kind = def.mechanism === 'spell_fireball' ? 'fireball' : def.mechanism === 'spell_frost' ? 'frost_shard' : def.mechanism === 'spell_chaos' ? 'void_orb' : 'thorn_dart';
        for (let i = 0; i < cnt; i++) {
          const a = launch.angle + (i - (cnt - 1) / 2) * spread;
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind,
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * (def.mechanism === 'spell_chaos' ? 195 : 225),
            vy: Math.sin(a) * (def.mechanism === 'spell_chaos' ? 195 : 225),
            damage: r.damage, crit: r.crit, life: 0.9, maxLife: 0.9,
            radius: def.mechanism === 'spell_chaos' ? 7 : 5,
            color: def.color, hitIds: new Set(),
            forkLeft: gb.extraFork, chainLeft: gb.extraChain,
            addFire: elemFire ? 1 : 0, addCold: elemCold, addPoison: elemPoison, addShock: elemShock,
            splashRadius: def.mechanism === 'spell_chaos' ? 48 : def.mechanism === 'spell_fireball' ? 32 : undefined,
            lifeLeech, pierce: 0
          });
        }
        this.audio.playArc();
        break;
      }
      case 'spell_homing': {
        const cnt = 5 + extraProj;
        for (let i = 0; i < cnt; i++) {
          const a = launch.angle + (i - (cnt - 1) / 2) * 0.35;
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'light_bolt', homing: true,
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
            damage: r.damage, crit: r.crit, life: 1.4, maxLife: 1.4, radius: 4,
            color: def.color, hitIds: new Set(), forkLeft: 0, chainLeft: gb.extraChain,
            addFire, addCold: elemCold, addShock: elemShock, addPoison: elemPoison, lifeLeech, pierce: 0
          });
        }
        this.audio.playSummon();
        break;
      }
      case 'spell_drain': {
        this.spawnLightningArc(launch.x, launch.y, launch.x + Math.cos(launch.angle) * 185, launch.y + Math.sin(launch.angle) * 185, def.color);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const proj = (e.x - this.player.x) * Math.cos(angle) + (e.y - this.player.y) * Math.sin(angle);
          if (proj < 0 || proj > 190) continue;
          const perp = Math.abs((e.x - this.player.x) * -Math.sin(angle) + (e.y - this.player.y) * Math.cos(angle));
          if (perp <= 22) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, r.crit, elemFire, elemCold, lifeLeech + 0.18, elemShock, elemPoison, undefined, skillId);
          }
        }
        this.audio.playArc();
        break;
      }
      case 'spell_starfall': {
        const rad = (def.radius ?? 42) * aoeMult;
        for (let s = 0; s < 4; s++) {
          const r = this.rollPlayerDamage(dmgM);
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'rain_arrows',
            x: txCur + (Math.random() - 0.5) * 65, y: tyCur + (Math.random() - 0.5) * 55,
            radius: rad, timer: 0, duration: 0.25 + s * 0.16, color: def.color, damage: r.damage, fromPlayer: true
          });
        }
        this.audio.playRain();
        break;
      }
      case 'area_zone': {
        const zKind = def.zoneKind ?? 'consecrated';
        const isSelf = zKind === 'consecrated' || zKind === 'runic';
        const zx = isSelf ? this.player.x : txCur;
        const zy = isSelf ? this.player.y : tyCur;
        const r = this.rollPlayerDamage(dmgM);
        this.groundZones.push({
          id: this.nextEntityId++, kind: zKind, x: zx, y: zy,
          radius: (def.radius ?? 80) * aoeMult,
          life: (def.duration ?? 6.5) * gemDurMult, maxLife: (def.duration ?? 6.5) * gemDurMult, tickTimer: 0.1,
          color: def.color, accent: def.accentColor, damage: r.damage,
          healPlayerPct: zKind === 'consecrated' ? 0.06 * gemHealMult : undefined,
          pullStrength: zKind === 'gravity' ? 48 : undefined,
          chill: zKind === 'blizzard' || zKind === 'bramble',
          ignite: zKind === 'magma',
          poison: zKind === 'miasma' || zKind === 'bramble',
          shock: zKind === 'storm',
          overdrive: zKind === 'runic'
        });
        this.burstParticles(zx, zy, def.color, 18);
        this.audio.playSummon();
        break;
      }
      case 'support_buff': {
        const dur = (def.duration ?? 6) * gemDurMult;
        if (def.buffKind === 'aegis') {
          this.addBuff('aegis', 'Divine Aegis (-45% Dmg)', dur, def.color);
          this.playerDebuffs.poison = 0; this.playerDebuffs.no_healing = 0;
          this.onToast('DIVINE AEGIS: -45% Damage Taken!', 'level');
        } else if (def.buffKind === 'fury') {
          this.addBuff('fury', 'Fury (+35% Dmg/Crit)', dur, def.color);
          this.onToast('BATTLE CRY: +35% Damage, +25% ASPD, +20% Crit!', 'unique');
        } else if (def.buffKind === 'clarity') {
          this.player.mana = Math.min(this.player.maxMana, this.player.mana + Math.round(this.player.maxMana * 0.75));
          this.addBuff('clarity', 'Arcane Clarity (-35% CD)', dur, def.color);
          this.onToast('ARCANE CLARITY: +75% Mana & -35% Cooldowns!', 'level');
        } else if (def.buffKind === 'vampiric') {
          this.addBuff('vampiric', 'Vampiric Pact (+16% Leech)', dur, def.color);
          this.onToast('VAMPIRIC PACT: +16% Leech & +30% Summon Dmg!', 'void');
        }
        this.burstParticles(this.player.x, this.player.y - 8, def.color, 20);
        this.audio.playLevelUp();
        break;
      }
      case 'support_heal': {
        const heal = Math.round(this.player.maxHp * 0.19 * gemHealMult);
        const gained = this.healPlayer(heal);
        for (const u of this.summonUnits) if (!u.dead) u.hp = u.maxHp;
        this.addBuff('regen', 'Healing Wave', (def.duration ?? 6) * gemDurMult, def.color);
        this.spawnFloat(this.player.x, this.player.y - 24, gained > 0 ? `+${heal} HP` : 'HEAL BLOCKED', gained > 0 ? '#4ade80' : '#fb7185', 1.2);
        this.burstParticles(this.player.x, this.player.y - 6, '#4ade80', 22);
        this.audio.playFlask();
        break;
      }
      case 'support_cleanse': {
        this.clearPlayerDebuffs();
        const heal = Math.round(this.player.maxHp * 0.2);
        this.healPlayer(heal);
        this.addBuff('haste', 'Purified Haste', def.duration ?? 4, '#38bdf8');
        this.spawnFloat(this.player.x, this.player.y - 26, 'PURIFIED!', '#e0f2fe', 1.25);
        this.burstParticles(this.player.x, this.player.y - 8, '#38bdf8', 24);
        this.audio.playLevelUp();
        break;
      }
      case 'support_blink': {
        this.burstParticles(this.player.x, this.player.y - 6, def.color, 12);
        if (isTileWalkable(this.world, Math.floor(txCur / 16), Math.floor(tyCur / 16))) {
          this.player.x = txCur; this.player.y = tyCur;
        }
        this.player.iFrames = Math.max(this.player.iFrames, 0.45 + gb.iFrameBonus);
        this.burstParticles(this.player.x, this.player.y - 6, def.accentColor, 16);
        this.audio.playDash();
        break;
      }
      case 'support_chrono': {
        const rad = (def.radius ?? 135) * aoeMult;
        this.addBuff('chrono', 'Time Dilation (+35% Spd)', def.duration ?? 5, def.color);
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            e.chillTimer = 5.0;
          }
        }
        this.burstParticles(this.player.x, this.player.y - 6, def.color, 22);
        this.audio.playVoidRift();
        this.onToast('TIME DILATION: Nearby foes chilled & +35% Speed!', 'level');
        break;
      }
      // ==================== 17 Dedicated Support Class Skill Mechanisms ====================
      case 'sup_radiant_bolt': {
        this.player.attackRecoil = 0.12;
        const count = 1 + extraProj;
        for (let i = 0; i < count; i++) {
          const a = launch.angle + (i - (count - 1) / 2) * (count > 1 ? 0.16 : 0);
          const r = this.rollPlayerDamage(dmgM);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'light_bolt',
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 240, vy: Math.sin(a) * 240,
            damage: r.damage, crit: r.crit, life: 0.78, maxLife: 0.78, radius: 5,
            color: '#fde68a', hitIds: new Set(),
            forkLeft: gb.extraFork, chainLeft: gb.extraChain,
            addFire, addCold: elemCold, addShock: true, lifeLeech, pierce: 0,
            splashRadius: 20
          });
        }
        const microHeal = Math.round(this.player.maxHp * 0.02 * (1 + this.stats.healPower / 100) * gemHealMult);
        this.healPlayer(microHeal);
        for (const u of this.summonUnits) if (!u.dead) u.hp = Math.min(u.maxHp, u.hp + microHeal);
        this.audio.playArc();
        break;
      }
      case 'sup_burst_heal': {
        const healMult = (1 + this.stats.healPower / 100) * gemHealMult;
        const heal = Math.round(this.player.maxHp * 0.18 * healMult);
        this.healPlayer(heal);
        for (const u of this.summonUnits) if (!u.dead) u.hp = Math.min(u.maxHp, u.hp + heal);
        const dur = (def.duration ?? 6) * (1 + this.stats.auraEffect / 200) * gemDurMult;
        this.addBuff('regen', 'Sanctuary Regen', dur, '#4ade80');
        this.spawnFloat(this.player.x, this.player.y - 26, `+${heal} HP`, '#4ade80', 1.25);
        this.burstParticles(this.player.x, this.player.y - 6, '#4ade80', 24);
        this.audio.playFlask();
        this.shareTeamSupport(def.name, {
          healPct: 0.36 * healMult,
          buffs: [{ id: 'regen', label: 'Sanctuary Regen', duration: dur, color: '#4ade80' }],
          floatText: 'HEALED!', color: '#4ade80'
        });
        break;
      }
      case 'sup_chain_heal': {
        const healMult = (1 + this.stats.healPower / 100) * gemHealMult;
        const heal = Math.round(this.player.maxHp * 0.15 * healMult);
        this.healPlayer(heal);
        for (const u of this.summonUnits) if (!u.dead) u.hp = Math.min(u.maxHp, u.hp + heal);
        this.playerDebuffs.poison = 0; this.playerDebuffs.slowness = 0;
        for (const rp of this.net.remotePlayers.values()) {
          if (this.net.teamId && rp.teamId === this.net.teamId) {
            this.spawnLightningArc(this.player.x, this.player.y - 8, rp.x, rp.y - 8, '#86efac');
          }
        }
        this.spawnFloat(this.player.x, this.player.y - 26, `MEND +${heal}!`, '#86efac', 1.2);
        this.burstParticles(this.player.x, this.player.y - 6, '#86efac', 20);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          healPct: 0.3 * healMult,
          cleansePoisonNoHeal: true,
          floatText: 'SOUL MEND!', color: '#86efac'
        });
        break;
      }
      case 'sup_aegis_dome': {
        const rad = (def.radius ?? 105) * aoeMult;
        const dur = (def.duration ?? 8) * (1 + this.stats.auraEffect / 220) * gemDurMult;
        const r = this.rollPlayerDamage((def.dmgMult ?? 0.45) * conc);
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'aegis_dome', x: this.player.x, y: this.player.y,
          radius: rad, life: dur, maxLife: dur, tickTimer: 0.1,
          color: '#facc15', accent: '#fef3c7', damage: r.damage,
          healPlayerPct: 0.07 * (1 + this.stats.healPower / 100) * gemHealMult,
          shieldPerSec: this.player.maxHp * 0.08 * (1 + this.stats.shieldPower / 100) * gemShieldMult,
          grantCritSpeed: true
        });
        this.grantShield(Math.round(this.player.maxHp * 0.25 * (1 + this.stats.shieldPower / 100) * gemShieldMult), dur);
        this.burstParticles(this.player.x, this.player.y - 6, '#facc15', 28);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          shieldPct: 0.25 * (1 + this.stats.shieldPower / 100) * gemShieldMult,
          healPct: 0.15 * (1 + this.stats.healPower / 100) * gemHealMult,
          buffs: [{ id: 'sanctuary_blessing', label: 'Aegis Sanctuary', duration: dur, color: '#facc15' }],
          floatText: 'AEGIS SANCTUARY!', color: '#facc15'
        });
        this.onToast('AEGIS SANCTUARY: Healing, Shielding, +25% Crit & +30% Speed!', 'level');
        break;
      }
      case 'sup_crit_banner': {
        const dur = (def.duration ?? 9) * (1 + this.stats.auraEffect / 180) * gemDurMult;
        this.addBuff('crit_aura', 'Precision (+35% Crit)', dur, '#f97316');
        this.burstParticles(this.player.x, this.player.y - 8, '#f97316', 22);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          buffs: [{ id: 'crit_aura', label: 'Precision (+35% Crit)', duration: dur, color: '#f97316' }],
          floatText: '+35% CRIT!', color: '#f97316'
        });
        this.onToast('BANNER OF PRECISION: +35% Crit & +30% Damage to team!', 'unique');
        break;
      }
      case 'sup_speed_hymn': {
        const dur = (def.duration ?? 9) * (1 + this.stats.auraEffect / 180) * gemDurMult;
        this.addBuff('speed_aura', 'Zephyr (+45% Spd)', dur, '#38bdf8');
        this.burstParticles(this.player.x, this.player.y - 8, '#38bdf8', 22);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          buffs: [{ id: 'speed_aura', label: 'Zephyr (+45% Spd)', duration: dur, color: '#38bdf8' }],
          floatText: '+45% SPEED!', color: '#38bdf8'
        });
        this.onToast('ZEPHYR HYMN: +45% Move, +40% Atk Speed & -25% CDR!', 'level');
        break;
      }
      case 'sup_chorus_aura': {
        const dur = (def.duration ?? 10) * (1 + this.stats.auraEffect / 180) * gemDurMult;
        const healMult = (1 + this.stats.healPower / 100) * gemHealMult;
        this.healPlayer(Math.round(this.player.maxHp * 0.22 * healMult));
        this.addBuff('chorus_aura', 'Celestial Chorus', dur, '#f5d0fe');
        this.addBuff('regen', 'Chorus Regen', 6, '#4ade80');
        this.burstParticles(this.player.x, this.player.y - 8, '#f5d0fe', 30);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          healPct: 0.22 * healMult,
          buffs: [
            { id: 'chorus_aura', label: 'Celestial Chorus', duration: dur, color: '#f5d0fe' },
            { id: 'regen', label: 'Chorus Regen', duration: 6, color: '#4ade80' }
          ],
          floatText: 'CHORUS AURA!', color: '#f5d0fe'
        });
        this.onToast('CELESTIAL CHORUS: +25% Crit, +30% Spd, +30% Def & Heal!', 'level');
        break;
      }
      case 'sup_absorb_shield': {
        const sp = (1 + this.stats.shieldPower / 100) * gemShieldMult;
        const amt = Math.round(this.player.maxHp * 0.24 * sp);
        this.grantShield(amt, (def.duration ?? 5) * gemDurMult);
        this.burstParticles(this.player.x, this.player.y - 8, '#22d3ee', 24);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, { shieldPct: 0.24 * sp, floatText: 'KINETIC SHIELD!', color: '#22d3ee' });
        this.onToast(`KINETIC BARRIER: +${amt} Absorb Shield!`, 'level');
        break;
      }
      case 'sup_reflect_shield': {
        const sp = (1 + this.stats.shieldPower / 100) * gemShieldMult;
        const amt = Math.round(this.player.maxHp * 0.16 * sp);
        const dur = (def.duration ?? 4.5) * gemDurMult;
        this.grantShield(amt, dur);
        this.addBuff('reflect_shield', 'Mirror Reflect (75%)', dur, '#c084fc');
        this.burstParticles(this.player.x, this.player.y - 8, '#c084fc', 24);
        this.audio.playVoidRift();
        this.shareTeamSupport(def.name, {
          shieldPct: 0.16 * sp,
          buffs: [{ id: 'reflect_shield', label: 'Mirror Reflect (75%)', duration: dur, color: '#c084fc' }],
          floatText: 'MIRROR SHIELD!', color: '#c084fc'
        });
        this.onToast(`MIRROR THORN SHIELD: +${amt} Shield & 75% Reflect!`, 'void');
        break;
      }
      case 'sup_elem_shield': {
        const sp = (1 + this.stats.shieldPower / 100) * gemShieldMult;
        const amt = Math.round(this.player.maxHp * 0.18 * sp);
        const dur = (def.duration ?? 5) * gemDurMult;
        this.grantShield(amt, dur);
        this.addBuff('elem_shield', 'Prismatic Ward', dur, '#818cf8');
        this.burstParticles(this.player.x, this.player.y - 8, '#818cf8', 24);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          shieldPct: 0.18 * sp,
          buffs: [{ id: 'elem_shield', label: 'Prismatic Ward', duration: dur, color: '#818cf8' }],
          floatText: 'PRISMATIC SHIELD!', color: '#818cf8'
        });
        this.onToast(`PRISMATIC SHIELD: +${amt} Shield, +22.5% Res & +25% Armor!`, 'level');
        break;
      }
      case 'sup_bulwark_shield': {
        const sp = (1 + this.stats.shieldPower / 100) * gemShieldMult;
        const amt = Math.round(this.player.maxHp * 0.14 * sp);
        const dur = (def.duration ?? 4.5) * gemDurMult;
        this.grantShield(amt, dur);
        this.addBuff('bulwark_shield', 'Bulwark Nova Shield', dur, '#fbbf24');
        this.burstParticles(this.player.x, this.player.y - 8, '#fbbf24', 24);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          shieldPct: 0.28 * sp,
          buffs: [{ id: 'bulwark_shield', label: 'Bulwark Nova Shield', duration: dur, color: '#fbbf24' }],
          floatText: 'BULWARK SHIELD!', color: '#fbbf24'
        });
        this.onToast(`BULWARK NOVA SHIELD: +${amt} Shield (explodes when broken)!`, 'level');
        break;
      }
      case 'sup_truesight_ward': {
        const dur = (def.duration ?? 12) * (1 + this.stats.auraEffect / 220) * gemDurMult;
        this.addBuff('threat_ward', 'Truesight Ward (No Eye/Blind)', dur, '#e879f9');
        this.playerDebuffs.blindness = 0; this.playerDebuffs.dizziness = 0;
        this.playerDebuffs.nausea = 0; this.playerDebuffs.silenced = 0;
        if (this.world.worldHazards) {
          const myId = this.net.userId || 'local';
          for (const h of this.world.worldHazards) {
            if (h.kind !== 'blood_totem') continue;
            if (h.targetIds?.length) {
              h.targetIds = h.targetIds.filter((id) => id !== myId);
              if (h.targetIds.length === 0) { h.active = false; h.charge = 0; }
            } else {
              h.active = false; h.charge = 0;
            }
          }
        }
        this.burstParticles(this.player.x, this.player.y - 8, '#e879f9', 26);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          buffs: [{ id: 'threat_ward', label: 'Truesight Ward', duration: dur, color: '#e879f9' }],
          floatText: 'TRUESIGHT WARD!', color: '#e879f9'
        });
        this.onToast('TRUESIGHT WARD: Immune to Blood-Eye Totems, Blindness, Dizzy & Silence!', 'void');
        break;
      }
      case 'sup_hazard_ward': {
        const dur = (def.duration ?? 12) * (1 + this.stats.auraEffect / 220) * gemDurMult;
        this.addBuff('hazard_ward', 'Sanctuary Tether (No Trap/Poison)', dur, '#2dd4bf');
        this.playerDebuffs.poison = 0; this.playerDebuffs.no_healing = 0; this.playerDebuffs.slowness = 0;
        if (this.world.worldHazards) {
          for (const h of this.world.worldHazards) if (h.kind === 'abyss_maw') { h.active = false; h.charge = 0; }
        }
        this.burstParticles(this.player.x, this.player.y - 8, '#2dd4bf', 26);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          cleansePoisonNoHeal: true,
          buffs: [{ id: 'hazard_ward', label: 'Sanctuary Tether', duration: dur, color: '#2dd4bf' }],
          floatText: 'HAZARD WARD!', color: '#2dd4bf'
        });
        this.onToast('SANCTUARY TETHER: Immune to Abyssal Maws, Poison, No-Heal & Slow!', 'level');
        break;
      }
      case 'sup_invis_veil': {
        const dur = (def.duration ?? 5.5) * (1 + this.stats.auraEffect / 240) * gemDurMult;
        this.addBuff('invis', 'Invisible (Stealth Veil)', dur, '#94a3b8');
        if (gb.iFrameBonus > 0) this.player.iFrames = Math.max(this.player.iFrames, gb.iFrameBonus);
        if (this.world.worldHazards) {
          for (const h of this.world.worldHazards) { h.active = false; h.charge = 0; }
        }
        this.burstParticles(this.player.x, this.player.y - 8, '#cbd5e1', 20);
        this.audio.playDash();
        this.shareTeamSupport(def.name, {
          buffs: [{ id: 'invis', label: 'Invisible (Stealth Veil)', duration: dur, color: '#94a3b8' }],
          floatText: 'INVISIBLE!', color: '#cbd5e1'
        });
        this.onToast('PHANTOM VEIL: Invisible to monsters, ghosts & traps (+30% Speed)!', 'level');
        break;
      }
      case 'sup_invis_dome': {
        const rad = (def.radius ?? 96) * aoeMult;
        const dur = (def.duration ?? 8) * gemDurMult;
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'shadow_sanctuary', x: this.player.x, y: this.player.y,
          radius: rad, life: dur, maxLife: dur, tickTimer: 0.25,
          color: '#64748b', accent: '#cbd5e1', damage: 0,
          healPlayerPct: 0.05 * (1 + this.stats.healPower / 100) * gemHealMult,
          shieldPerSec: this.player.maxHp * 0.06 * (1 + this.stats.shieldPower / 100) * gemShieldMult,
          grantInvis: true
        });
        this.burstParticles(this.player.x, this.player.y - 6, '#94a3b8', 22);
        this.audio.playVoidRift();
        this.onToast('CLOAKED SANCTUARY: Stand inside to vanish from world threats!', 'level');
        break;
      }
      case 'sup_team_invuln': {
        const dur = (def.duration ?? 4.5) * (1 + this.stats.auraEffect / 260) * gemDurMult;
        this.clearPlayerDebuffs();
        this.addBuff('team_invuln', 'IMMORTAL SANCTUM (INVULN)', dur, '#fde047');
        this.grantShield(Math.round(this.player.maxHp * 0.5 * (1 + this.stats.shieldPower / 100) * gemShieldMult), dur + 2);
        this.burstParticles(this.player.x, this.player.y - 8, '#fde047', 40);
        this.addShake(0.28, 3.0);
        this.audio.playLevelUp();
        this.shareTeamSupport(def.name, {
          cleanseAll: true,
          shieldPct: 0.5 * (1 + this.stats.shieldPower / 100) * gemShieldMult,
          buffs: [{ id: 'team_invuln', label: 'IMMORTAL SANCTUM', duration: dur, color: '#fde047' }],
          floatText: 'INVULNERABLE!', color: '#fde047'
        });
        this.onToast(`✦ IMMORTAL SANCTUM: Team INVULNERABLE for ${dur.toFixed(1)}s! (45s CD)`, 'unique');
        break;
      }
      case 'vaal_supernova': {
        const rad = (def.radius ?? 155) * aoeMult;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const r = this.rollPlayerDamage(2.2);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'fireball',
            x: this.player.x, y: this.player.y - 6, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
            damage: r.damage, crit: true, life: 0.9, maxLife: 0.9, radius: 6, color: '#fb923c',
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 1, addCold: false, splashRadius: 36, lifeLeech: 0.08, pierce: 0
          });
        }
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, true, true, false, 0.08, false, false, undefined, skillId);
          }
        }
        this.addShake(0.38, 4.2); this.audio.playVaal(); this.audio.playBossRoar();
        this.onToast('★ VAAL SUPERNOVA UNLEASHED!', 'unique');
        break;
      }
      case 'vaal_winter': {
        const rad = (def.radius ?? 150) * aoeMult;
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, true, false, true, 0, false, false, undefined, skillId);
            e.chillTimer = 6.0;
          }
        }
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'blizzard', x: this.player.x, y: this.player.y,
          radius: rad, life: 8, maxLife: 8, tickTimer: 0.1, color: '#38bdf8', accent: '#ffffff',
          damage: this.rollPlayerDamage(1.1).damage, chill: true
        });
        this.addShake(0.35, 3.8); this.audio.playVaal();
        this.onToast('★ VAAL FROST EPOCH!', 'level');
        break;
      }
      case 'vaal_eclipse': {
        const rad = (def.radius ?? 145) * aoeMult;
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, true, false, false, 1.0, false, true, undefined, skillId);
          }
        }
        this.burstParticles(this.player.x, this.player.y - 8, '#e11d48', 32);
        this.addShake(0.35, 4.0); this.audio.playVaal();
        this.onToast('★ VAAL BLOOD ECLIPSE!', 'void');
        break;
      }
      case 'vaal_legion': {
        this.addBuff('fury', 'Legion Fury', 8, '#ef4444');
        this.addBuff('aegis', 'Legion Aegis', 8, '#fbbf24');
        for (const u of this.summonUnits) if (!u.dead) u.hp = u.maxHp;
        this.tempestTimer = 4.0;
        this.burstParticles(this.player.x, this.player.y - 8, '#fde047', 30);
        this.addShake(0.3, 3.5); this.audio.playLevelUp();
        this.onToast('★ VAAL LEGION CALL!', 'unique');
        break;
      }

      // ==================== 10 New Signature Class & Relic Skills (Phase 3) ====================
      case 'forged_furnace': {
        const rad = (def.radius ?? 112) * aoeMult;
        this.skillVfx.spawnThemedSpecial('steam_vent', { x: this.player.x, y: this.player.y - 8, angle: angle + Math.PI, radius: 42, duration: 0.55, color: '#e2e8f0', accent: '#94a3b8', lightHex: 0xff8c3b });
        this.skillVfx.spawnDebrisBurst(this.player.x + Math.cos(angle) * 42, this.player.y + Math.sin(angle) * 42, '#f97316', '#fef08a', 10, rad);
        this.skillVfx.spawnDecal('scorch', this.player.x + Math.cos(angle) * 52, this.player.y + Math.sin(angle) * 52, rad * 0.65, '#f97316', '#fef08a', 5.0, angle);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d <= rad) {
            const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            const diff = Math.abs(Math.atan2(Math.sin(ea - angle), Math.cos(ea - angle)));
            if (diff <= 0.72) {
              const r = this.rollPlayerDamage(dmgM);
              this.damageEnemy(e, r.damage, r.crit, true, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
            }
          }
        }
        this.addShake(0.24, 3.6); this.hitStopTimer = 0.036; this.audio.playBossRoar();
        break;
      }
      case 'rail_train': {
        const range = (def.radius ?? 138) * aoeMult;
        const endX = this.player.x + Math.cos(angle) * range;
        const endY = this.player.y + Math.sin(angle) * range;
        this.skillVfx.spawnDecal('rail_tracks', (this.player.x + endX) * 0.5, (this.player.y + endY) * 0.5, range * 0.52, '#64748b', '#f59e0b', 5.5, angle);
        this.skillVfx.spawnThemedSpecial('rail_train', { x: this.player.x - Math.cos(angle) * 18, y: this.player.y - Math.sin(angle) * 18, tx: endX, ty: endY, angle, radius: 48, duration: 0.72, color: '#f59e0b', accent: '#fde68a', lightHex: 0xf59e0b });
        this.skillVfx.spawnSecondaryBursts((this.player.x + endX) * 0.5, (this.player.y + endY) * 0.5, '#f59e0b', '#fef08a', range * 0.5, 5);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const vx = endX - this.player.x, vy = endY - this.player.y;
          const len2 = vx * vx + vy * vy || 1;
          const t = Math.max(0, Math.min(1, ((e.x - this.player.x) * vx + (e.y - this.player.y) * vy) / len2));
          const px = this.player.x + vx * t, py = this.player.y + vy * t;
          if (Math.hypot(e.x - px, e.y - py) <= 34 + e.radius) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, r.crit, elemFire, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
            e.x += Math.cos(angle) * 20; e.y += Math.sin(angle) * 20;
          }
        }
        this.addShake(0.32, 4.4); this.hitStopTimer = 0.044; this.audio.playHit(true);
        break;
      }
      case 'dusk_harmonic': {
        this.addBuff('harmonic_form', 'Harmonic Form (+25% Dmg/Spd)', (def.duration ?? 5) * gemDurMult, '#facc15');
        this.skillVfx.spawnThemedSpecial('harmonic_aura', { x: this.player.x, y: this.player.y - 4, radius: 56, duration: 1.1, color: '#facc15', accent: '#a855f7', lightHex: 0xe8b948 });
        for (let i = -2; i <= 2; i++) {
          const a = launch.angle + i * 0.16;
          const isLight = Math.abs(i) % 2 === 0;
          const r = this.rollPlayerDamage(dmgM * 0.65);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: isLight ? 'light_bolt' : 'void_orb',
            x: launch.x, y: launch.y,
            vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
            damage: r.damage, crit: r.crit, life: 0.9, maxLife: 0.9, radius: 5,
            color: isLight ? '#facc15' : '#a855f7', hitIds: new Set(), forkLeft: gb.extraFork, chainLeft: gb.extraChain,
            addFire: addFire, addCold: elemCold, lifeLeech, pierce: 1
          });
        }
        this.audio.playVaal();
        break;
      }
      case 'sharp_ghost_vis': {
        const dashX = this.player.x + Math.cos(angle) * 78;
        const dashY = this.player.y + Math.sin(angle) * 78;
        this.skillVfx.spawnThemedSpecial('ghost_dash', { x: this.player.x, y: this.player.y - 8, tx: dashX, ty: dashY - 8, radius: 36, duration: 0.45, color: '#7dd3fc', accent: '#f0f9ff', lightHex: 0x67e8f9 });
        const mv = this.resolveSolidMove(this.player.x, this.player.y, dashX - this.player.x, dashY - this.player.y, 7);
        this.player.x = mv.x; this.player.y = mv.y;
        this.player.iFrames = Math.max(this.player.iFrames, 0.35);
        for (let i = -2; i <= 2; i++) {
          const a = launch.angle + i * 0.14;
          const r = this.rollPlayerDamage(dmgM * 0.6);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'spirit_arrow',
            x: this.player.x + Math.cos(a) * 8, y: this.player.y - 6 + Math.sin(a) * 8,
            vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
            damage: r.damage, crit: r.crit, life: 0.72, maxLife: 0.72, radius: 4,
            color: '#7dd3fc', hitIds: new Set(), forkLeft: gb.extraFork, chainLeft: gb.extraChain,
            addFire: addFire, addCold: elemCold, lifeLeech, pierce: 2
          });
        }
        this.audio.playBow();
        break;
      }
      case 'cursed_broadside': {
        const rad = (def.radius ?? 94) * aoeMult;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + angle;
          const bx = txCur + Math.cos(a) * rad * 0.42;
          const by = tyCur + Math.sin(a) * rad * 0.30;
          this.skillVfx.spawnThemedSpecial('cannon_barrel', { x: bx, y: by, duration: 0.78, radius: 22, color: '#14b8a6', accent: '#99f6e4', lightHex: 0x2dd4bf });
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'meteor', x: bx, y: by, radius: rad * 0.52,
            timer: 0, duration: 0.65 + i * 0.12, color: '#14b8a6',
            damage: this.rollPlayerDamage(dmgM * 0.7).damage, fromPlayer: true
          });
        }
        this.skillVfx.spawnSecondaryBursts(txCur, tyCur, '#14b8a6', '#99f6e4', rad, 5);
        this.addShake(0.26, 3.4); this.audio.playBossRoar();
        break;
      }
      case 'flame_molten_cleave': {
        const rad = (def.radius ?? 88) * aoeMult;
        this.skillVfx.spawnThemedSpecial('molten_cleave', { x: this.player.x, y: this.player.y - 4, angle, radius: rad, duration: 0.38, color: '#ff4500', accent: '#fef08a', lightHex: 0xff5a1a });
        this.skillVfx.spawnDebrisBurst(this.player.x + Math.cos(angle) * 32, this.player.y + Math.sin(angle) * 32, '#ff4500', '#fef08a', 12, rad);
        this.addBuff('flame_cloak', 'Flame Cloak (+20% Fire)', (def.duration ?? 4) * gemDurMult, '#ff5a1a');
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'magma', age: 0, placementDur: 0.25,
          x: this.player.x + Math.cos(angle) * 36, y: this.player.y + Math.sin(angle) * 36,
          radius: rad * 0.62, life: 3.2, maxLife: 3.2, tickTimer: 0.2,
          color: '#ff4500', accent: '#fef08a', damage: Math.max(8, Math.round(this.rollPlayerDamage(0.32).damage)), ignite: true
        });
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, r.crit, true, elemCold, lifeLeech, elemShock, elemPoison, undefined, skillId);
          }
        }
        this.addShake(0.26, 3.8); this.hitStopTimer = 0.04; this.audio.playHit(true);
        break;
      }
      case 'electrode_storm': {
        const rad = (def.radius ?? 92) * aoeMult;
        const dur = (def.duration ?? 5.5) * gemDurMult;
        this.skillVfx.spawnThemedSpecial('storm_cloud', { x: txCur, y: tyCur, radius: rad, duration: dur, color: '#38bdf8', accent: '#818cf8', lightHex: 0x60a5fa });
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'storm', age: 0, placementDur: 0.28,
          x: txCur, y: tyCur, radius: rad, life: dur, maxLife: dur, tickTimer: 0.25,
          color: '#38bdf8', accent: '#e0f2fe', damage: Math.max(8, Math.round(this.rollPlayerDamage(dmgM * 0.36).damage)), shock: true
        });
        this.audio.playArc();
        break;
      }
      case 'cold_ice_wall': {
        const rad = (def.radius ?? 86) * aoeMult;
        this.skillVfx.spawnThemedSpecial('ice_wall', { x: txCur, y: tyCur, angle: angle + Math.PI * 0.5, radius: rad, duration: 1.6, color: '#67e8f9', accent: '#e0f2fe', lightHex: 0x38bdf8 });
        this.skillVfx.spawnDecal('frost_crack', txCur, tyCur, rad * 0.85, '#38bdf8', '#e0f2fe', 5.0, angle);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = this.rollPlayerDamage(dmgM * 0.52);
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: true, kind: 'frost_shard',
            x: txCur, y: tyCur - 4, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195,
            damage: r.damage, crit: r.crit, life: 0.55, maxLife: 0.55, radius: 4,
            color: '#67e8f9', hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: true, lifeLeech, pierce: 1
          });
        }
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - txCur, e.y - tyCur) <= rad) {
            const r = this.rollPlayerDamage(dmgM * 0.65);
            this.damageEnemy(e, r.damage, r.crit, false, true, lifeLeech, false, false, undefined, skillId);
          }
        }
        this.addShake(0.18, 2.6); this.audio.playHit(true);
        break;
      }
      case 'blood_siphon': {
        const rad = (def.radius ?? 118) * aoeMult;
        let drained = 0;
        for (const e of this.world.enemies) {
          if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad) {
            this.skillVfx.spawnThemedSpecial('blood_tendril', { x: this.player.x, y: this.player.y - 8, tx: e.x, ty: e.y - 8, duration: 0.5, color: '#e11d48', accent: '#fda4af', lightHex: 0xff2450 });
            const r = this.rollPlayerDamage(dmgM);
            this.damageEnemy(e, r.damage, r.crit, false, false, 0.22 + lifeLeech, false, false, undefined, skillId);
            drained++;
          }
        }
        this.skillVfx.spawnDecal('blood_pool', this.player.x, this.player.y, 34, '#7f1d1d', '#e11d48', 4.5);
        if (drained > 0) this.addShake(0.18, 2.5);
        this.audio.playVaal();
        break;
      }
      case 'bane_spiders': {
        const rad = (def.radius ?? 90) * aoeMult;
        const dur = (def.duration ?? 5.0) * gemDurMult;
        this.skillVfx.spawnThemedSpecial('spider_swarm', { x: txCur, y: tyCur, radius: rad * 0.85, duration: dur, color: '#4ade80', accent: '#14532d', lightHex: 0x22c55e });
        this.groundZones.push({
          id: this.nextEntityId++, kind: 'miasma', age: 0, placementDur: 0.28,
          x: txCur, y: tyCur, radius: rad, life: dur, maxLife: dur, tickTimer: 0.25,
          color: '#22c55e', accent: '#dcfce7', damage: Math.max(8, Math.round(this.rollPlayerDamage(dmgM * 0.34).damage)), poison: true
        });
        this.audio.playHit(false);
        break;
      }
    }

    // Tag newly spawned projectiles/telegraphs/zones with sourceSkillId AND distinct gem visual styles!
    const gemVis = resolveGemProjectileVisual(gems);
    if (gb.echoBlast) {
      const er = (def.radius ?? 68) * Math.min(1.85, aoeMult) * 0.95;
      const echoDmg = this.rollPlayerDamage(Math.max(1.2, (def.dmgMult ?? 1.5) * 0.65 * conc)).damage;
      this.telegraphs.push({
        id: this.nextEntityId++, kind: 'rain_arrows', x: txCur, y: tyCur, radius: er,
        timer: 0, duration: 0.42, color: gemVis?.color ?? '#ff3b5c', damage: echoDmg, fromPlayer: true
      });
    }
    for (let i = prevProjLen; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      p.sourceSkillId = skillId;
      if (gemVis) {
        p.gemStyle = gemVis.gemStyle;
        p.gemCore = gemVis.core;
        p.gemAccent = gemVis.accent;
        p.color = gemVis.color;
      }
    }
    for (let i = prevTeleLen; i < this.telegraphs.length; i++) this.telegraphs[i].sourceSkillId = skillId;
    for (let i = prevZoneLen; i < this.groundZones.length; i++) this.groundZones[i].sourceSkillId = skillId;

    if (this.net.online && !this.soloServerMode) {
      const projs = this.projectiles.slice(prevProjLen, prevProjLen + 16).map((p) => ({
        kind: p.kind, x: p.x, y: p.y, vx: p.vx, vy: p.vy,
        life: p.life, radius: p.radius, color: p.color,
        homing: p.homing, splashRadius: p.splashRadius, pierce: p.pierce,
        gemStyle: p.gemStyle, gemCore: p.gemCore, gemAccent: p.gemAccent
      }));
      const arcs = this.lightningArcs.slice(prevArcLen, prevArcLen + 8).map((a) => ({
        points: a.points, color: a.color, life: a.maxLife
      }));
      const telegraphs = this.telegraphs.slice(prevTeleLen, prevTeleLen + 6).map((t) => ({
        kind: t.kind, x: t.x, y: t.y, radius: t.radius, duration: t.duration, color: t.color
      }));
      const zones = this.groundZones.slice(prevZoneLen, prevZoneLen + 2).map((z) => ({
        kind: z.kind, x: z.x, y: z.y, radius: z.radius, life: z.life, color: z.color, accent: z.accent
      }));
      this.net.broadcastSkillFx({
        fromId: this.net.userId,
        fromName: this.net.username,
        skillId: def.id,
        skillName: def.name,
        category: def.category,
        x: this.player.x,
        y: this.player.y,
        color: def.color,
        accentColor: def.accentColor,
        radius: def.radius,
        showTag: def.manaCost >= 10 || def.category === 'support' || def.category === 'area' || def.category === 'aoe' || def.category === 'vaal',
        projs: projs.length ? projs : undefined,
        arcs: arcs.length ? arcs : undefined,
        telegraphs: telegraphs.length ? telegraphs : undefined,
        zones: zones.length ? zones : undefined
      });
    }
  }

  private handleRemoteSkillFx(fx: RemoteSkillFxPayload) {
    if (fx.projs) {
      for (const p of fx.projs) {
        this.projectiles.push({
          id: this.nextEntityId++, fromPlayer: true, visualOnly: true,
          kind: p.kind, x: p.x, y: p.y, vx: p.vx, vy: p.vy,
          damage: 0, crit: false, life: p.life, maxLife: p.life,
          radius: p.radius, color: p.color, hitIds: new Set(),
          forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0,
          pierce: p.pierce ?? 0, homing: p.homing, splashRadius: p.splashRadius,
          gemStyle: p.gemStyle, gemCore: p.gemCore, gemAccent: p.gemAccent
        });
      }
    }
    if (fx.arcs) {
      for (const a of fx.arcs) {
        this.lightningArcs.push({ points: a.points, color: a.color, life: a.life, maxLife: a.life });
      }
    }
    if (fx.telegraphs) {
      for (const t of fx.telegraphs) {
        this.telegraphs.push({
          id: this.nextEntityId++, visualOnly: true, kind: t.kind,
          x: t.x, y: t.y, radius: t.radius, timer: 0, duration: t.duration,
          color: t.color, damage: 0, fromPlayer: true
        });
      }
    }
    if (fx.zones) {
      for (const z of fx.zones) {
        this.groundZones.push({
          id: this.nextEntityId++, visualOnly: true, kind: z.kind,
          x: z.x, y: z.y, radius: z.radius, life: z.life, maxLife: z.life,
          tickTimer: 0.45, color: z.color, accent: z.accent, damage: 0
        });
      }
    }
    this.burstParticles(fx.x, fx.y - 8, fx.color, fx.category === 'aoe' || fx.category === 'vaal' ? 20 : 10);
    if (fx.showTag) {
      this.spawnFloat(fx.x, fx.y - 34, `✦ ${fx.skillName}`, fx.color, 0.92);
    }
    const rp = this.net.remotePlayers.get(fx.fromId);
    if (rp) {
      rp.hitFlash = 0.08;
      if (fx.dragonId) rp.mountedDragonId = fx.dragonId;
      if (fx.dragonBreath) {
        rp.dragonBreathing = true;
        rp.dragonBreathAngle = fx.dragonBreath.angle;
        rp.dragonBreathUntil = performance.now() + fx.dragonBreath.duration * 1000;
        if (Math.abs(Math.cos(fx.dragonBreath.angle)) > 0.08) rp.faceLeft = Math.cos(fx.dragonBreath.angle) < 0;
      }
      if (fx.dragonTailWhip) {
        rp.dragonTailWhip = Math.max(rp.dragonTailWhip ?? 0, fx.dragonTailWhip);
      }
    }
    if (fx.dragonId) {
      const spatial = SoundEngine.computeSpatial(fx.x, fx.y, this.player.x, this.player.y, 820);
      if (spatial) {
        const vol = Math.max(0.10, spatial.gain * 0.72);
        if (fx.dragonBreath) {
          this.audio.playDragonSkillSfx(fx.dragonId, 1, fx.dragonBreath.duration, {
            volume: vol,
            fadeOutSec: 0.7,
            channelKey: `remote_breath_${fx.fromId}`,
            spatial
          });
        } else if (fx.dragonTailWhip) {
          this.audio.playDragonSkillSfx(fx.dragonId, 2, fx.dragonTailWhip + 1.4, {
            volume: vol,
            fadeOutSec: 0.7,
            channelKey: `remote_s2_${fx.fromId}`,
            spatial
          });
        }
      }
    } else {
      // Directional stereo spatial SFX for remote players' basic attacks, spells, AoE, dashes & heals
      this.audio.playRemoteSkillSfx(
        fx.fromId,
        String(fx.skillId ?? ''),
        fx.category,
        fx.x,
        fx.y,
        this.player.x,
        this.player.y,
        Boolean(fx.arcs && fx.arcs.length > 0),
        Boolean(fx.zones && fx.zones.length > 0)
      );
    }
    if (fx.dragonStrikes) {
      for (const ds of fx.dragonStrikes) {
        this.dragonStrikes.push({
          x: ds.x,
          y: ds.y,
          timer: -ds.delay,
          duration: ds.duration,
          dragonId: ds.dragonId,
          damage: 0,
          hit: false,
          visualOnly: true
        });
      }
    }
  }

  getTeamPartyRoster(): TeamMemberVitals[] {
    if (!this.net.teamId) return [];
    const list: TeamMemberVitals[] = [];
    const selfId = this.net.userId || '__local__';
    list.push({
      id: selfId,
      username: this.net.username || 'You',
      level: this.level,
      hp: Math.max(0, Math.round(this.player.hp)),
      maxHp: Math.max(1, Math.round(this.player.maxHp)),
      mana: Math.max(0, Math.round(this.player.mana)),
      maxMana: Math.max(1, Math.round(this.player.maxMana)),
      shield: Math.max(0, Math.round(this.player.shield)),
      characterClass: this.characterClass,
      mapId: this.world.id,
      isLeader: this.net.isTeamLeader(),
      isSelf: true,
      alive: !this.dead
    });

    const ids = new Set<string>();
    for (const id of this.net.teamMembers.keys()) if (id !== selfId) ids.add(id);
    for (const id of this.net.teamVitals.keys()) if (id !== selfId) ids.add(id);
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.id !== selfId && rp.teamId === this.net.teamId) ids.add(rp.id);
    }

    for (const id of ids) {
      const vit = this.net.teamVitals.get(id);
      const rp = this.net.remotePlayers.get(id);
      const mem = this.net.teamMembers.get(id);
      list.push({
        id,
        username: rp?.username || vit?.username || mem?.username || 'Teammate',
        level: rp?.level ?? vit?.level ?? 1,
        hp: Math.max(0, Math.round(rp?.hp ?? vit?.hp ?? 100)),
        maxHp: Math.max(1, Math.round(rp?.maxHp ?? vit?.maxHp ?? 100)),
        mana: Math.max(0, Math.round(rp?.mana ?? vit?.mana ?? 60)),
        maxMana: Math.max(1, Math.round(rp?.maxMana ?? vit?.maxMana ?? 60)),
        shield: Math.max(0, Math.round(rp?.shield ?? vit?.shield ?? 0)),
        characterClass: rp?.characterClass ?? vit?.characterClass ?? 'damage_dealer',
        mapId: vit?.mapId || this.world.id,
        isLeader: this.net.teamLeaderId === id,
        isSelf: false,
        alive: rp ? rp.alive : (vit ? vit.alive : true)
      });
    }

    return list.sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      return a.username.localeCompare(b.username);
    });
  }

  setHoveredTeammate(memberId: string | null) {
    if (this.hoveredTeammateId === memberId) return;
    this.hoveredTeammateId = memberId;
    this.renderMinimap();
  }

  pingTeammateOnMap(memberId: string, username?: string): boolean {
    if (!this.net.isTeamLeader()) {
      this.onToast('Only the Team Leader can ping teammates on the map.');
      return false;
    }
    if (!memberId || memberId === this.net.userId) return false;
    const rp = this.net.remotePlayers.get(memberId);
    const vit = this.net.teamVitals.get(memberId);
    const label = rp?.username || vit?.username || username || 'Teammate';
    if (!rp) {
      const where = vit?.mapId ? (MAPS[vit.mapId]?.name || vit.mapId) : 'another map';
      this.onToast(`📍 ${label} is in ${where} (not on your current map).`);
      return false;
    }
    this.teammateMapPings.set(memberId, { expiresAt: Date.now() + 5000, username: label });
    this.audio.playClick();
    this.onToast(`📍 Locating ${label} — flashing green on the map (5s)!`, 'level');
    this.renderMinimap();
    this.onStateChange();
    return true;
  }

  private spawnLightningArc(x0: number, y0: number, x1: number, y1: number, color: string) {
    const pts: { x: number; y: number }[] = [{ x: x0, y: y0 }];
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      pts.push({ x: x0 + (x1 - x0) * t + (Math.random() - 0.5) * 12, y: y0 + (y1 - y0) * t + (Math.random() - 0.5) * 12 });
    }
    pts.push({ x: x1, y: y1 });
    this.lightningArcs.push({ points: pts, color, life: 0.16, maxLife: 0.16 });
  }

  private interactNearest() {
    let bestLoot: GroundLoot | null = null, bestLD = 42;
    for (const l of this.groundLoot) {
      const d = Math.hypot(l.x - this.player.x, l.y - this.player.y);
      if (d < bestLD) { bestLD = d; bestLoot = l; }
    }
    if (bestLoot) { this.pickupLoot(bestLoot); return; }

    for (const p of this.world.props) {
      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      if (d > 38) continue;
      if (p.type === 'void_breach_portal') { this.enterVoidSanctum(); return; }
      if (p.type === 'void_exit_portal') { this.returnFromVoidSanctum(true); return; }
      if (p.type === 'map_portal') { this.onOpenPortalModal(); return; }
      if (p.type === 'chest' && !p.used) {
        p.used = true;
        this.advanceQuest('open_chest');
        this.recordWorldMutation({ openedPropId: p.id });
        if (Math.random() < 0.05) {
          this.world.props = this.world.props.filter((x) => x.id !== p.id);
          this.spawnChestMimicBoss(p.x, p.y, p.id);
          return;
        }
        this.audio.playLoot('rare');
        this.burstParticles(p.x, p.y - 6, '#ffe066', 14);
        this.dropLootAt(p.x, p.y, this.level + (MAPS[this.world.id].levelRange[0] - 1) * 0.5, 2, true);
        this.tryDropVoidShard(p.x, p.y, false);
        return;
      }
      if (p.type.startsWith('shrine_') && !p.used) {
        p.used = true;
        this.advanceQuest('use_shrine');
        const readyAt = Date.now() + 120_000; // Synced 2-minute Energy Pole respawn cooldown!
        this.shrineCooldowns.set(p.id, readyAt);
        this.recordWorldMutation({ openedPropId: p.id, shrineReadyAt: readyAt });
        this.audio.playLevelUp();
        if (p.type === 'shrine_regen') {
          this.addBuff('regen', 'Rejuvenation', 14, '#5ef27c');
          if (this.playerDebuffs.no_healing <= 0) this.player.hp = this.player.maxHp;
          this.onToast(this.playerDebuffs.no_healing > 0 ? 'Energy Pole of Life: Regen active (Heal blocked!) • Recharges in 2m' : 'Energy Pole of Life: Full heal + Regen! • Recharges in 2m', 'level');
        } else if (p.type === 'shrine_haste') {
          this.addBuff('haste', 'Haste Pole', 14, '#66b8ff');
          this.onToast('Energy Pole of Speed: +25% Speed! • Recharges in 2m', 'level');
        } else if (p.type === 'shrine_invis') {
          this.addBuff('invis', 'Shadow Invisibility', 10, '#c084fc');
          this.onToast('Energy Pole of Invisibility: Invisible to threats for 10s! • Recharges in 2m', 'void');
        } else {
          this.addBuff('fortune', 'Fortune Pole', 18, '#ffd966');
          this.onToast('Energy Pole of Fortune: +60% Item Rarity! • Recharges in 2m', 'rare');
        }
        this.burstParticles(p.x, p.y - 10, p.glowColor ?? '#fff', 18);
        return;
      }
    }
  }

  private pickupLoot(l: GroundLoot) {
    const idx = this.groundLoot.indexOf(l);
    if (idx === -1) return;
    const elig = this.canPickupLoot(l);
    if (!elig.ok) {
      this.onToast(elig.reason || 'Loot protected.');
      return;
    }
    if (l.worldDropId && this.net.online) {
      // Atomic claim in Supabase so two players can't duplicate a combat-log drop
      const wid = l.worldDropId;
      this.groundLoot = this.groundLoot.filter((x) => x.worldDropId !== wid);
      claimWorldDrop(wid, this.net.userId).then((won) => {
        if (won) {
          if (l.kind === 'item' && l.item) this.inventory.push(l.item);
          if (l.kind === 'currency' && l.currency) this.currency[l.currency] += l.amount ?? 1;
          this.onToast(`Picked up ${l.label}`, 'rare');
          this.saveGame();
        } else {
          this.onToast('Another player already grabbed that drop.');
        }
      });
      return;
    }
    if (l.syncId && this.net.online && !this.soloServerMode) {
      const isTeamSharedBossDrop = !!l.isBossDrop && !!this.net.teamId && l.ownerTeamId === this.net.teamId;
      if (!isTeamSharedBossDrop) {
        this.net.broadcastLootClaim(l.syncId);
      }
    }
    if (l.kind === 'summon_skill' && l.summonId) {
      this.groundLoot.splice(idx, 1);
      this.grantSummonSkill(l.summonId);
      return;
    }
    if (l.kind === 'item' && l.item) {
      // Unlimited inventory!
      this.inventory.push(l.item);
      this.groundLoot.splice(idx, 1);
      this.audio.playClick();
      if (this.floatingTexts.length < 6) {
        this.spawnFloat(this.player.x, this.player.y - 24, `+ ${l.item.name}`, l.color, 0.85);
      }
    } else if (l.kind === 'currency' && l.currency) {
      const amt = l.amount ?? 1;
      this.currency[l.currency] += amt;
      if (l.currency === 'void_shard') this.advanceQuest('collect_void_shards', { amount: amt });
      this.groundLoot.splice(idx, 1);
      this.audio.playLoot('currency');
      if (this.floatingTexts.length < 6) {
        this.spawnFloat(l.x, l.y - 10, `+${l.amount ?? 1} ${CURRENCY_INFO[l.currency].short}`, '#f0cf86', 0.85);
      }
    } else if (l.kind === 'gem' && l.gemId) {
      this.gemStash.push(l.gemId);
      this.groundLoot.splice(idx, 1);
      this.audio.playLoot('gem');
      this.onToast(`Found Gem: ${SUPPORT_GEMS[l.gemId].name}`);
    } else if (l.kind === 'hp_globe') {
      const heal = Math.round(this.player.maxHp * 0.25);
      const gained = this.healPlayer(heal);
      this.groundLoot.splice(idx, 1);
      this.spawnFloat(this.player.x, this.player.y - 18, gained > 0 ? `+${heal}` : 'NO HEAL', gained > 0 ? '#6eff8f' : '#fb7185', 0.9);
    } else if (l.kind === 'mana_globe') {
      const gain = Math.round(this.player.maxMana * 0.35);
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + gain);
      this.groundLoot.splice(idx, 1);
    }
    this.saveGame();
    this.onStateChange();
  }

  private tryDropVoidShard(x: number, y: number, isBoss = false) {
    if (this.world.id === 'void_sanctum') return;
    const chance = isBoss ? 0.25 : 0.1;
    if (Math.random() < chance) {
      const amt = isBoss ? 10 + Math.floor(Math.random() * 41) : 3 + Math.floor(Math.random() * 3);
      const a = Math.random() * Math.PI * 2;
      const gl: GroundLoot = {
        id: this.nextEntityId++, syncId: this.genSyncLootId(), kind: 'currency',
        x, y, z: 5, vz: 66, vx: Math.cos(a) * 24, vy: Math.sin(a) * 24,
        currency: 'void_shard', amount: amt, label: `${amt}× Void Shards`,
        color: '#d97aff', beamColor: isBoss ? '#e879f9' : '#c026d3', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      };
      this.groundLoot.push(gl);
      this.emitSharedLoot(gl);
      this.audio.playLoot('currency');
    }
  }

  private dropSummonTomeAt(x: number, y: number) {
    const sid = SUMMON_ORDER[Math.floor(Math.random() * SUMMON_ORDER.length)];
    const def = SUMMON_SKILLS[sid];
    const a = Math.random() * Math.PI * 2;
    const gl: GroundLoot = {
      id: this.nextEntityId++, syncId: this.genSyncLootId(), kind: 'summon_skill',
      x, y, z: 6, vz: 84, vx: Math.cos(a) * 28, vy: Math.sin(a) * 28,
      summonId: sid, label: `Tome: ${def.name}`, color: def.color, beamColor: def.color,
      life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
    };
    this.groundLoot.push(gl);
    this.emitSharedLoot(gl);
    this.audio.playLoot('summon');
  }

  private dropLootAt(x: number, y: number, lv: number, count = 1, guaranteedRare = false, isBossDrop = false) {
    const itemLv = Math.max(1, Math.round(lv));
    const rmBoost = this.redMoonActive ? 1 : 0;
    const totalCount = count + (rmBoost && count >= 1 ? 1 : 0);
    const dnLuck = this.getDayNightState().luckBonusPct;
    const rarityBonus = (this.stats.itemRarity + dnLuck + (this.hasBuff('fortune') ? 30 : 0) + (rmBoost ? 45 : 0)) / 100;
    const mapR = this.world.modifier.rarityMult * (rmBoost ? 1.35 : 1.0);
    const droppedItemsForTeam: EquipmentItem[] = [];
    const protectMs = isBossDrop ? 20000 : 10000;

    for (let i = 0; i < totalCount; i++) {
      const roll = Math.random();
      let item: EquipmentItem;
      if (guaranteedRare && i === 0) item = generateItem(itemLv, Math.random() < 0.2 * mapR ? 'unique' : 'rare', undefined, this.characterClass);
      else if (roll < 0.055 * (1 + rarityBonus * 0.5) * mapR) item = generateItem(itemLv, 'unique', undefined, this.characterClass);
      else if (roll < 0.25 * (1 + rarityBonus * 0.5) * mapR) item = generateItem(itemLv, 'rare', undefined, this.characterClass);
      else if (roll < 0.65) item = generateItem(itemLv, 'magic', undefined, this.characterClass);
      else item = generateItem(itemLv, 'normal', undefined, this.characterClass);

      droppedItemsForTeam.push(item);
      const a = Math.random() * Math.PI * 2;
      const color =
        item.rarity === 'unique' ? '#ef7f32' : item.rarity === 'rare' ? '#f5d76e' : item.rarity === 'magic' ? '#7ca4ff' : '#e2e8f0';
      const beam = item.rarity === 'unique' ? '#ff7b29' : undefined;
      const gl: GroundLoot = {
        id: this.nextEntityId++, syncId: this.genSyncLootId(), kind: 'item',
        x, y, z: 4, vz: 48 + Math.random() * 16,
        vx: Math.cos(a) * (18 + Math.random() * 14), vy: Math.sin(a) * (18 + Math.random() * 14),
        item, label: item.name, color, beamColor: beam, life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
        ownerId: this.net.userId, ownerTeamId: this.net.teamId, ownerName: this.net.username,
        isBossDrop, protectedUntil: Date.now() + protectMs
      };
      this.groundLoot.push(gl);
      this.emitSharedLoot(gl);
      this.audio.playLoot(item.rarity);
    }

    // Shared loot already synced to all players via emitSharedLoot(gl) above!
    void droppedItemsForTeam;

    if (guaranteedRare || Math.random() < 0.36 * mapR) {
      const cr = Math.random();
      const curr: CurrencyType = cr < 0.18 ? 'chaos' : cr < 0.46 ? 'alchemy' : 'transmutation';
      const a = Math.random() * Math.PI * 2;
      const gl: GroundLoot = {
        id: this.nextEntityId++, syncId: this.genSyncLootId(), kind: 'currency',
        x, y, z: 4, vz: 62, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26,
        currency: curr, amount: 1, label: CURRENCY_INFO[curr].short,
        color: '#e0be7c', beamColor: curr === 'chaos' ? '#e8c468' : undefined, life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      };
      this.groundLoot.push(gl);
      this.emitSharedLoot(gl);
    }

    if (Math.random() < (guaranteedRare ? 0.42 : 0.08)) {
      const gemId = rollDropGemId(guaranteedRare);
      const a = Math.random() * Math.PI * 2;
      const gl: GroundLoot = {
        id: this.nextEntityId++, syncId: this.genSyncLootId(), kind: 'gem',
        x, y, z: 4, vz: 72, vx: Math.cos(a) * 28, vy: Math.sin(a) * 28,
        gemId, label: `${SUPPORT_GEMS[gemId].shortTag} Gem`, color: SUPPORT_GEMS[gemId].tier === 'mastery' ? '#fde047' : '#48d1b5', beamColor: SUPPORT_GEMS[gemId].tier === 'mastery' ? '#fde047' : '#48d1b5', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      };
      this.groundLoot.push(gl);
      this.emitSharedLoot(gl);
    }
  }

  private damageCritter(c: Critter, dmg: number) {
    if (c.dead || (c.kind !== 'rat' && c.kind !== 'cow')) return;
    if (c.maxHp === undefined) c.maxHp = c.kind === 'cow' ? 45 : 18;
    if (c.hp === undefined) c.hp = c.maxHp;
    c.hp -= Math.max(1, Math.round(dmg));
    c.hitFlash = 0.14;
    this.burstParticles(c.x, c.y - 4, '#f87171', 4);
    if (c.hp <= 0) {
      c.dead = true;
      c.hp = 0;
      c.respawnTimer = 5.0; // Rats & cows respawn after 5 seconds!
      c.hideKind = undefined;
      c.hideTargetId = undefined;
      c.vx = 0; c.vy = 0;
      const healPct = c.kind === 'cow' ? 0.14 : 0.06;
      const healAmt = Math.max(4, Math.round(this.player.maxHp * healPct));
      this.healPlayer(healAmt);
      this.burstParticles(c.x, c.y - 6, '#4ade80', c.kind === 'cow' ? 14 : 9);
      this.spawnFloat(c.x, c.y - 18, `+${healAmt} HP`, '#4ade80', c.kind === 'cow' ? 1.15 : 0.95);
      this.audio.playFlask();
    } else if (c.kind === 'cow') {
      // Wounded cow trots away briskly
      const a = Math.atan2(c.y - this.player.y, c.x - this.player.x);
      c.vx = Math.cos(a) * 24; c.vy = Math.sin(a) * 24;
      c.yaw = Math.atan2(c.vx, c.vy);
      c.state = 'walk'; c.timer = 1.6;
    }
  }

  private damageEnemy(
    e: Enemy,
    dmg: number,
    crit: boolean,
    ignite: boolean,
    chill: boolean,
    lifeLeech: number,
    shock: boolean,
    poison = false,
    sourceSummon?: SummonUnit,
    sourceSkillId?: SkillId
  ) {
    if (e.dead) return;
    if (!sourceSummon) this.breakInvisibility('hit enemy');
    if (sourceSkillId) e.lastHitSkillId = sourceSkillId;
    if (e.opThreatKind === 'skinwalker' && e.disguised) {
      e.disguised = false;
      e.ghostAlerted = true;
      this.triggerJumpscare('skull_maw', 'IT WAS NOT AN ANIMAL!', 540);
    }
    if (e.opThreatKind === 'night_crawler' && e.burrowed) {
      e.burrowed = false;
      e.ghostAlerted = true;
      this.audio.playMawSnap();
      this.triggerJumpscare('shadow_wraith', 'FROM BENEATH THE EARTH!', 540);
    }
    const ultraMit =
      e.isUltraMythical
        ? (e.ultraPassives?.includes('juggernaut_hide') && e.hp > e.maxHp * 0.5 ? 0.75 : 1) *
          ((e.ultraShieldTimer ?? 0) > 0 ? 0.5 : 1)
        : 1;
    const vulnMult = (e.vulnerableTimer ?? 0) > 0 ? 1.25 : 1;
    const mod = (e.shockTimer > 0 ? 1.2 : 1) * vulnMult * (e.opThreatKind === 'weeping_statue' && e.frozenByGaze ? 0.35 : 1) * ultraMit;
    const finalDmg = Math.max(1, Math.round(dmg * mod));
    e.hp -= finalDmg;
    // Multi-phase Boss Transitions (65% -> Phase II, 30% -> Phase III) with readable stagger & vulnerability window!
    if (e.hp > 0 && e.behavior === 'boss' && (e.rarity === 'elite_boss' || e.isUltraMythical || e.archetype === 'boss_azathul')) {
      const curPhase = e.bossPhaseReached ?? 1;
      const hpPct = e.hp / Math.max(1, e.maxHp);
      const nextPhase = hpPct <= 0.30 ? 3 : hpPct <= 0.65 ? 2 : 1;
      if (nextPhase > curPhase) {
        e.bossPhaseReached = nextPhase;
        e.vulnerableTimer = 1.6;
        e.specialAnim = 1.0;
        const isVoidB = this.world.id === 'void_sanctum' || e.archetype === 'boss_azathul';
        const pCol = isVoidB ? '#d946ef' : nextPhase === 3 ? '#ff3d00' : '#f59e0b';
        this.audio.playBossRoar();
        this.addShake(0.32, 3.6);
        this.skillVfx.spawnSkillImpact(e.x, e.y, 0, isVoidB ? 'cursed_captain' : 'flaming_destroyer', 96, true, isVoidB ? 'void_rift' : 'nova_ring');
        this.spawnFloat(
          e.x,
          e.y - 44,
          nextPhase === 3 ? `☠ ${e.name.toUpperCase()} — FINAL PHASE! (+25% VULN)` : `⚡ ${e.name.toUpperCase()} — PHASE II! (+25% VULN)`,
          pCol,
          1.22
        );
        // Fair, telegraphed phase transition shockwave ring (dodgeable!)
        this.telegraphs.push({
          id: this.nextEntityId++,
          kind: 'boss_nova',
          x: e.x,
          y: e.y,
          radius: isVoidB ? 115 : 98,
          timer: 0,
          duration: 1.15,
          color: pCol,
          damage: Math.round(e.damage * (nextPhase === 3 ? 1.25 : 0.95)),
          fromPlayer: false
        });
      }
    }
    if (e.isUltraMythical && !sourceSummon && !this.isGuiUntargetable && !this.dead) {
      if (e.ultraPassives?.includes('thorns_carapace') && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 240) {
        const ref = Math.min(Math.round(this.player.maxHp * 0.14), Math.max(4, Math.round(finalDmg * 0.12)));
        this.damagePlayer(ref);
      }
      if ((e.ultraShieldTimer ?? 0) > 0 && Math.random() < 0.35) {
        const ra = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        this.projectiles.push({
          id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
          x: e.x, y: e.y - 10, vx: Math.cos(ra) * 160, vy: Math.sin(ra) * 160,
          damage: Math.round(e.damage * 0.28), crit: false, life: 1.8, maxLife: 1.8, radius: 5, color: '#e879f9',
          hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0, homing: false
        });
      }
      if (e.ultraPassives?.includes('undying_ward') && !e.ultraUndyingUsed && e.hp > 0 && e.hp <= e.maxHp * 0.25) {
        e.ultraUndyingUsed = true;
        e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.15));
        this.audio.playLevelUp();
        this.addShake(0.38, 4.2);
        this.burstParticles(e.x, e.y - 12, '#facc15', 24);
        this.spawnFloat(e.x, e.y - 42, '★ UNDYING WARD (+15% HP)!', '#facc15', 1.25);
      }
    }
    e.hitFlash = 0.12;
    if (ignite) { e.igniteTimer = 3; e.igniteDps = Math.max(e.igniteDps, finalDmg * 0.28); }
    if (chill) e.chillTimer = 2.6;
    if (shock) e.shockTimer = 2.2;
    if (poison) { e.poisonTimer = 3.5; e.poisonDps = Math.max(e.poisonDps ?? 0, finalDmg * 0.25); }
    if (lifeLeech > 0) {
      if (sourceSummon) {
        sourceSummon.hp = Math.min(sourceSummon.maxHp, sourceSummon.hp + finalDmg * lifeLeech);
        this.burstParticles(sourceSummon.x, sourceSummon.y - 6, '#ff4d6d', 2);
      } else {
        this.healPlayer(finalDmg * lifeLeech);
      }
    }
    this.spawnFloat(
      e.x + (Math.random() - 0.5) * 10, e.y - e.radius - 10,
      crit ? `${finalDmg}!` : `${finalDmg}`,
      crit ? '#ffdf5e' : sourceSummon ? SUMMON_SKILLS[sourceSummon.skillId].accentColor : '#ffffff',
      crit ? 1.25 : 0.9
    );
    this.burstParticles(e.x, e.y - 6, crit ? '#ffe066' : ignite ? '#ff8833' : chill ? '#8be8ff' : '#d6e3f0', crit ? 6 : 3);
    this.audio.playHit(crit);
    if (!e.dead && this.net.online && !this.soloServerMode && !sourceSummon) {
      this.net.broadcastEnemyHit(e.id, Math.max(0, Math.round(e.hp)), e.maxHp, finalDmg, crit);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy) {
    const creditedSkill = e.lastHitSkillId;
    e.dead = true;
    e.hp = 0;
    this.kills += 1;
    this.threeEnemies.triggerDeath(e);
    this.resetEnemyStatusEffects(e);

    const isElite = e.rarity === 'elite_boss';
    const isMini = e.rarity === 'miniboss';
    const isUltra = !!e.isUltraMythical;

    // Skill Leveling (Lv.1 → Max Lv.100): damage skills level by kills; healing/buff/utility skills level by usage!
    const killCredit = isUltra ? 25 : isElite ? 12 : isMini ? 6 : e.rarity === 'rare' ? 3 : e.rarity === 'magic' ? 2 : 1;
    if (creditedSkill && !isUsageLeveledSkill(creditedSkill)) this.awardSkillProgress(creditedSkill, killCredit);
    if (this.recentSupportSkillId && this.recentSupportSkillTimer > 0 && this.recentSupportSkillId !== creditedSkill && !isUsageLeveledSkill(this.recentSupportSkillId)) {
      this.awardSkillProgress(this.recentSupportSkillId, killCredit);
    }

    // Differentiated synced respawn timers: normal/threats 1m (60s), mini-boss 2m (120s), elite boss 5m (300s)
    if (!isUltra && !e.chestBoss && !e.isNightThreat && this.world.id !== 'void_sanctum') {
      const respawnSec = isElite ? 300 : isMini ? 120 : 60;
      const respawnAt = Date.now() + respawnSec * 1000;
      this.respawnQueue.set(e.id, {
        respawnAt, archetype: e.archetype, name: e.name, level: e.level,
        rarity: e.rarity, territory: e.territory, homeX: e.homeX, homeY: e.homeY, mods: [...e.mods]
      });
      if (this.net.online && !this.soloServerMode) {
        this.net.broadcastEnemyKill(e.id, false, respawnAt);
      }
    }

    // Ultra Mythical Boss Kill: 100% Crypton Drop (50–200 items!) + 2 Mythic Gear, shared with team!
    if (isUltra) {
      this.activeBoss = null;
      this.activeUltraBossId = null;
      this.lastUltraBossAt = Date.now();
      const nextAt = this.lastUltraBossAt + ULTRA_BOSS_INTERVAL_MS; // Every 10 minutes!
      this.ultraBossSpawnAt = nextAt;
      const cryptonBase = 50 + Math.floor(Math.random() * 151); // 50–200!
      const cryptonAmt = Math.round(cryptonBase * (1 + this.stats.cryptonFind / 100));
      const ca = Math.random() * Math.PI * 2;
      this.groundLoot.push({
        id: this.nextEntityId++, kind: 'currency',
        x: e.x + Math.cos(ca) * 14, y: e.y + Math.sin(ca) * 14,
        z: 10, vz: 96, vx: Math.cos(ca) * 26, vy: Math.sin(ca) * 26,
        currency: 'crypton', amount: cryptonAmt,
        label: `🔥 ${cryptonAmt} Crypton`, color: '#ff9800', beamColor: '#ff3d00',
        life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
        ownerId: this.net.userId, ownerTeamId: this.net.teamId, ownerName: this.net.username,
        isBossDrop: true, protectedUntil: Date.now() + 30000
      });
      const mythicDrops: EquipmentItem[] = [];
      for (let m = 0; m < 2; m++) {
        const mi = rollUltraMythicalGear(Math.max(this.level, e.level), this.characterClass);
        mythicDrops.push(mi);
        const ma = Math.random() * Math.PI * 2;
        this.groundLoot.push({
          id: this.nextEntityId++, kind: 'item',
          x: e.x + Math.cos(ma) * 22, y: e.y + Math.sin(ma) * 22,
          z: 9, vz: 88, vx: Math.cos(ma) * 32, vy: Math.sin(ma) * 32,
          item: mi, label: `★ ${mi.name}`, color: '#ff922b', beamColor: '#ff4fd8',
          life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
          ownerId: this.net.userId, ownerTeamId: this.net.teamId, ownerName: this.net.username,
          isBossDrop: true, protectedUntil: Date.now() + 30000
        });
      }
      if (this.net.online && this.net.teamId) {
        this.net.broadcastBossDrop(e.x, e.y, e.level, mythicDrops, cryptonAmt);
      }
      if (this.net.online && !this.soloServerMode) {
        this.net.broadcastEnemyKill(e.id, true, undefined, nextAt);
        if (this.isAuthenticated) saveMapServerState(this.world.id, this.serverShard, this.getLocalWorldState()).catch(() => {});
      }
      this.tryDropVoidShard(e.x, e.y, true);
      this.tryDropVoidShard(e.x, e.y, true);
      if (Math.random() < 0.35) this.dropSummonTomeAt(e.x, e.y);
      this.gainXp(Math.round((22 + e.level * 12) * 32 * this.world.modifier.xpMult));
      this.advanceQuest('kill_ultra');
      this.advanceQuest('kill_any');
      this.advanceQuest('kill_map', { mapId: this.world.id });
      this.advanceQuest('kill_saga', { mapId: this.world.id });
      this.audio.playLevelUp();
      this.audio.playLoot('unique');
      this.addShake(0.55, 5.2);
      this.burstParticles(e.x, e.y - 12, '#ff6d00', 28);
      this.burstParticles(e.x, e.y - 12, '#facc15', 22);
      this.onToast(`🔥 ULTRA MYTHICAL SLAIN! Dropped ${cryptonAmt} Crypton + 2 Mythic Items! (Shared with Team)`, 'unique');
      this.saveGame();
      this.onStateChange();
      return;
    }

    const xpGain = Math.round(
      (22 + e.level * 12) *
        (isElite ? 16 : isMini ? 7 : e.rarity === 'rare' ? 3.5 : e.rarity === 'magic' ? 1.8 : 1) *
        this.world.modifier.xpMult
    );
    this.gainXp(xpGain);

    // Quest progress (tracks map, saga, global, rarity, night, ghosts, bosses & Void)
    this.advanceQuest('kill_any');
    this.advanceQuest('kill_map', { mapId: this.world.id });
    this.advanceQuest('kill_saga', { mapId: this.world.id });
    if (e.rarity === 'magic' || e.rarity === 'rare') this.advanceQuest('kill_rare');
    if (e.isNightThreat || this.getDayNightState().isNight) this.advanceQuest('kill_night');
    if (e.behavior === 'ghost' || !!e.ghostVariant) this.advanceQuest('kill_ghost');
    if (isMini) this.advanceQuest('kill_miniboss', { mapId: this.world.id });
    if (isElite) {
      if (this.world.id === 'void_sanctum') this.advanceQuest('void_boss', { mapId: 'void_sanctum' });
      else this.advanceQuest('kill_elite', { mapId: this.world.id });
    }

    this.healPlayer(this.stats.lifeOnKill);
    const soulGain = (isElite ? 45 : isMini ? 24 : e.rarity === 'rare' ? 16 : 6) * (1 + this.stats.vaalChargeRate / 100);
    this.vaalSouls = Math.min(100, this.vaalSouls + soulGain);
    if (Math.random() < (e.rarity === 'normal' ? 0.3 : 0.72)) {
      const f = this.flasks[Math.floor(Math.random() * this.flasks.length)];
      f.charges = Math.min(f.max, f.charges + 1);
    }

    // Void Shard drop: 10% (3-5) from normal units, 25% (10-50) from bosses/elite bosses!
    this.tryDropVoidShard(e.x, e.y, isMini || isElite);

    // Volatile Core death threat: forces players to dodge dangerous bursts!
    if (e.mods.includes('Volatile') || (isMini && Math.random() < 0.45)) {
      this.telegraphs.push({
        id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y, radius: 44,
        timer: 0, duration: 1.15, color: '#ff4466', damage: Math.round(e.damage * 1.45), fromPlayer: false
      });
      this.spawnFloat(e.x, e.y - 20, 'VOLATILE!', '#ff6b81', 1.15);
    }

    // Summoning Skill Drop Chance: 10% from normal bosses (miniboss), 20% from elite bosses!
    if (isMini && Math.random() < 0.1) this.dropSummonTomeAt(e.x, e.y);
    if (isElite && Math.random() < 0.2) this.dropSummonTomeAt(e.x, e.y);

    // Giant Chest Boss (Mimic): 3x normal chest loot + guaranteed Ultra-Rare OP Weapon/Body Armor!
    // Handled before isElite so it never marks the map's main citadel boss defeated or exits Void Sanctum.
    if (e.chestBoss) {
      this.activeBoss = null;
      const itemLv = this.level + (MAPS[this.world.id].levelRange[0] - 1) * 0.5 + 2;
      this.dropLootAt(e.x, e.y, itemLv, 6, true, true);
      // Extra 2 currency orbs (total 3x with dropLootAt's 1) + 2 bonus Support Gems + 3 Void Shard rolls
      for (let c = 0; c < 2; c++) {
        const cr = Math.random();
        const curr: CurrencyType = cr < 0.3 ? 'chaos' : cr < 0.65 ? 'alchemy' : 'transmutation';
        const a = Math.random() * Math.PI * 2;
        this.groundLoot.push({
          id: this.nextEntityId++, kind: 'currency',
          x: e.x, y: e.y, z: 4, vz: 68, vx: Math.cos(a) * 32, vy: Math.sin(a) * 32,
          currency: curr, amount: 1, label: CURRENCY_INFO[curr].short,
          color: '#e0be7c', beamColor: curr === 'chaos' ? '#e8c468' : undefined, life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
        });
      }
      for (let g = 0; g < 2; g++) {
        const gemId = rollDropGemId(true);
        const a = Math.random() * Math.PI * 2;
        this.groundLoot.push({
          id: this.nextEntityId++, kind: 'gem',
          x: e.x, y: e.y, z: 4, vz: 76, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34,
          gemId, label: `${SUPPORT_GEMS[gemId].shortTag} Gem`, color: SUPPORT_GEMS[gemId].tier === 'mastery' ? '#fde047' : '#48d1b5', beamColor: SUPPORT_GEMS[gemId].tier === 'mastery' ? '#fde047' : '#48d1b5', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
        });
      }
      this.tryDropVoidShard(e.x, e.y, true);
      this.tryDropVoidShard(e.x, e.y, true);

      const ultraItem = rollChestBossUltraRare(Math.max(this.level, e.level), this.characterClass);
      const ua = Math.random() * Math.PI * 2;
      this.groundLoot.push({
        id: this.nextEntityId++, kind: 'item',
        x: e.x, y: e.y, z: 8, vz: 96, vx: Math.cos(ua) * 20, vy: Math.sin(ua) * 20,
        item: ultraItem, label: `★ ${ultraItem.name}`, color: '#ff922b', beamColor: '#ff4fd8',
        life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0,
        ownerId: this.net.userId, ownerTeamId: this.net.teamId, ownerName: this.net.username,
        isBossDrop: true, protectedUntil: Date.now() + 20000
      });
      if (this.net.online && this.net.teamId) {
        this.net.broadcastBossDrop(e.x, e.y, e.level, [ultraItem]);
      }

      this.audio.playLoot('unique');
      this.audio.playLevelUp();
      this.addShake(0.4, 4.2);
      this.burstParticles(e.x, e.y - 12, '#ffd452', 20);
      this.burstParticles(e.x, e.y - 12, '#ff4fd8', 18);
      this.onToast(`★ ULTRA-RARE CHEST BOSS DROP: ${ultraItem.name} (${ultraItem.slot === 'weapon' ? 'OP Weapon' : 'OP Body Armor'})!`, 'unique');
      this.saveGame();
      this.onStateChange();
      return;
    }

    // OP Progression-Scaled Wilderness Threat Kill Rewards!
    if (e.opThreatKind) {
      this.activeBoss = null;
      const mapOrderBonus = Math.floor((MAPS[this.world.id]?.order ?? 0) / 10);
      const cryptonAmt = Math.round((10 + Math.floor(Math.random() * 26) + mapOrderBonus) * (1 + this.stats.cryptonFind / 100));
      const shardAmt = 12 + Math.floor(Math.random() * 17);
      const ca = Math.random() * Math.PI * 2;
      this.groundLoot.push({
        id: this.nextEntityId++, kind: 'currency',
        x: e.x + Math.cos(ca) * 14, y: e.y + Math.sin(ca) * 14,
        z: 8, vz: 78, vx: Math.cos(ca) * 24, vy: Math.sin(ca) * 24,
        currency: 'crypton', amount: cryptonAmt,
        label: `🔥 ${cryptonAmt} Crypton`, color: '#ff9800', beamColor: '#ff3d00',
        life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      });
      this.groundLoot.push({
        id: this.nextEntityId++, kind: 'currency',
        x: e.x - Math.cos(ca) * 14, y: e.y - Math.sin(ca) * 14,
        z: 6, vz: 68, vx: -Math.cos(ca) * 22, vy: -Math.sin(ca) * 22,
        currency: 'void_shard', amount: shardAmt,
        label: `${shardAmt} Void Shards`, color: '#d8b4fe', beamColor: '#a855f7',
        life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      });
      this.dropLootAt(e.x, e.y, e.level + 2, 2, true, true);
      this.burstParticles(e.x, e.y - 10, '#ef4444', 24);
      this.audio.playLoot('unique');
      this.addShake(0.32, 3.6);
      this.onToast(`☠ Banished OP Threat: ${e.name}! (+${cryptonAmt} Crypton, +${shardAmt} Shards)`, 'unique');
      this.saveGame();
      this.onStateChange();
      return;
    }

    // Wandering Ghost / Stealth Night-Stalker banish reward
    if (e.ghostVariant || e.stealthCloak) {
      const shardAmt = 8 + Math.floor(Math.random() * 13);
      const sa = Math.random() * Math.PI * 2;
      this.groundLoot.push({
        id: this.nextEntityId++, kind: 'currency',
        x: e.x, y: e.y, z: 4, vz: 68, vx: Math.cos(sa) * 28, vy: Math.sin(sa) * 28,
        currency: 'void_shard', amount: shardAmt, label: `${shardAmt} Void Shards`,
        color: '#d8b4fe', beamColor: '#a855f7', life: WORLD_LOOT_LIFETIME_SEC, landedTimer: 0
      });
      this.dropLootAt(e.x, e.y, e.level + 1, e.ghostVariant === 'reaper' ? 3 : 2, true);
      this.burstParticles(e.x, e.y - 8, e.ghostVariant === 'reaper' ? '#ef4444' : '#67e8f9', 24);
      this.onToast(`✦ Banished ${e.name}!`, 'void');
      if (isMini) this.recordWorldMutation({ slainBossId: e.id });
      this.addShake(0.24, 2.8);
      this.audio.playLoot('rare');
      this.saveGame();
      this.onStateChange();
      return;
    }

    if (isElite) {
      this.world.bossDefeated = true;
      this.activeBoss = null;
      this.recordWorldMutation({ slainBossId: e.id, bossDefeated: true, bossPortalX: Math.round(e.x), bossPortalY: Math.round(e.y) });
      this.dropLootAt(e.x, e.y, e.level + 2, this.world.id === 'void_sanctum' ? 6 : 5, true, true);
      this.addShake(0.35, 4);
      this.burstParticles(e.x, e.y - 10, '#ffd452', 32);
      this.audio.playLevelUp();

      if (this.world.id === 'void_sanctum') {
        const srcBossLv = this.returnSnapshot ? (MAPS[this.returnSnapshot.world.id]?.bossLevel ?? 6) : 6;
        const chaosBonus = 3 + Math.floor(Math.max(0, srcBossLv - 6) / 8);
        this.currency.chaos += chaosBonus;
        this.voidState.voidReturnTimer = 4.2;
        this.onToast(`AZATHUL DEFEATED! +${chaosBonus} Chaos Orbs — returning in 4s...`, 'void');
      } else {
        this.defeatedBosses.add(this.world.id);
        const orderIdx = MAP_ORDER.indexOf(this.world.id);
        const nextMap = MAP_ORDER[orderIdx + 1];
        if (nextMap && MAPS[nextMap].saga === MAPS[this.world.id].saga && !this.unlockedMaps.has(nextMap)) {
          this.unlockedMaps.add(nextMap);
          this.onToast(`ATLAS UNLOCKED: ${MAPS[nextMap].name}!`, 'unique');
        }
        // Move the single existing boss portal to the slain boss's location (never spawn duplicate portals!)
        this.upsertBossMapPortal(e.x, e.y, e.territory);
        if (this.world.id === 'frostveil_reach') this.onVictory();
        else this.onToast(`${e.name} SLAIN! Portal moved to boss location!`, 'unique');
      }
      this.saveGame();
      this.onStateChange();
    } else if (isMini) {
      this.recordWorldMutation({ slainBossId: e.id });
      this.dropLootAt(e.x, e.y, e.level + 1, 3, true, true);
      this.addShake(0.22, 2.5);
      this.audio.playLoot('rare');
      this.onToast(`Defeated Boss: ${e.name}!`, 'rare');
    } else if (e.rarity === 'rare') {
      this.dropLootAt(e.x, e.y, e.level, 2, true);
    } else if (e.rarity === 'magic') {
      if (Math.random() < 0.72) this.dropLootAt(e.x, e.y, e.level, 1);
    } else if (Math.random() < 0.36) {
      this.dropLootAt(e.x, e.y, e.level, 1);
    }

    if (Math.random() < 0.24) {
      this.groundLoot.push({
        id: this.nextEntityId++, kind: Math.random() < 0.65 ? 'hp_globe' : 'mana_globe',
        x: e.x, y: e.y, z: 4, vz: 50, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20,
        label: '', color: '#5ef27c', life: 22, landedTimer: 0
      });
    }
    this.burstParticles(e.x, e.y - 4, isMini || e.rarity === 'rare' ? '#f5d76e' : '#a8e09e', 10);
  }

  private gainXp(amount: number) {
    if (this.level >= PLAYER_MAX_LEVEL) {
      this.xp = 0;
      return;
    }
    this.xp += amount;
    let needed = this.xpNeededForLevel(this.level);
    while (this.xp >= needed && this.level < PLAYER_MAX_LEVEL) {
      this.xp -= needed;
      this.level += 1;
      this.unspentPassives += 1;
      this.recomputeStats();
      this.player.hp = this.player.maxHp;
      this.player.mana = this.player.maxMana;
      this.audio.playLevelUp();
      this.burstParticles(this.player.x, this.player.y - 8, '#ffe678', 22);
      this.spawnFloat(this.player.x, this.player.y - 26, `LEVEL ${this.level}!`, '#ffe678', 1.35);
      this.onToast(
        this.level >= PLAYER_MAX_LEVEL
          ? `★ MAX LEVEL ${PLAYER_MAX_LEVEL} REACHED!`
          : `Reached Level ${this.level}/${PLAYER_MAX_LEVEL}! +1 Passive Point`,
        'level'
      );
      if (this.level >= PLAYER_MAX_LEVEL) { this.xp = 0; break; }
      needed = this.xpNeededForLevel(this.level);
      this.saveGame();
      this.onStateChange();
    }
  }

  grantShield(amount: number, duration = 10) {
    if (amount <= 0) return;
    this.player.shield = Math.min(Math.round(this.player.maxHp * 1.4), Math.max(this.player.shield, Math.round(amount)));
    this.player.maxShield = Math.max(this.player.maxShield, this.player.shield);
    this.player.shieldTimer = Math.max(this.player.shieldTimer, duration);
  }

  private shareTeamSupport(skillName: string, opts: Omit<TeamSupportPayload, 'fromId' | 'fromName' | 'teamId' | 'skillName'>) {
    if (!this.net.online || !this.net.teamId) return;
    this.net.broadcastTeamSupport({
      fromId: this.net.userId,
      fromName: this.net.username,
      teamId: this.net.teamId,
      skillName,
      ...opts
    });
  }

  private handleIncomingTeamSupport(p: TeamSupportPayload) {
    if (this.dead) return;
    if (p.cleanseAll) this.clearPlayerDebuffs();
    else if (p.cleansePoisonNoHeal) {
      this.playerDebuffs.poison = 0; this.playerDebuffs.no_healing = 0; this.playerDebuffs.slowness = 0;
    }
    if (p.healPct) this.healPlayer(Math.round(this.player.maxHp * p.healPct));
    if (p.shieldPct) this.grantShield(Math.round(this.player.maxHp * p.shieldPct), 10);
    if (p.buffs) {
      for (const b of p.buffs) this.addBuff(b.id, b.label, b.duration, b.color);
    }
    this.spawnFloat(this.player.x, this.player.y - 28, p.floatText || p.skillName, p.color || '#fde68a', 1.15);
    this.burstParticles(this.player.x, this.player.y - 6, p.color || '#fde68a', 14);
    this.audio.playLevelUp();
    this.onToast(`✨ ${p.fromName} cast ${p.skillName} on your team!`, 'level');
  }

  private damagePlayer(raw: number) {
    if (this.player.iFrames > 0 || this.pvpProtectTimer > 0 || this.isGuiUntargetable || this.serverSwitching || this.dead) return;
    if (this.hasBuff('team_invuln')) {
      this.spawnFloat(this.player.x, this.player.y - 24, 'IMMUNE!', '#fde047', 1.1);
      this.burstParticles(this.player.x, this.player.y - 6, '#fde047', 6);
      return;
    }
    const bonusArmor = (this.hasBuff('elem_shield') ? this.stats.armor * 0.25 : 0) + (this.hasBuff('chorus_aura') ? this.stats.armor * 0.15 : 0);
    const totalArmor = this.stats.armor + bonusArmor;
    const armorMit = totalArmor / (totalArmor + 110);
    const bonusRes = (this.hasBuff('elem_shield') ? 22.5 : 0) + (this.hasBuff('chorus_aura') ? 15 : 0);
    const resMit = Math.min(0.82, (this.stats.eleResist + bonusRes) / 100);
    const aegisMult = this.hasBuff('aegis') ? 0.775 : 1;
    let mitigated = Math.max(1, Math.round(raw * (1 - armorMit * 0.65 - resMit * 0.25) * aegisMult));

    // Mirror Thorn Shield reflects 75% damage back to nearest attacker (50% balance nerf)
    if (this.hasBuff('reflect_shield')) {
      let nearest: Enemy | null = null, bd = 140;
      for (const e of this.world.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (d < bd) { bd = d; nearest = e; }
      }
      if (nearest) {
        const refDmg = Math.max(4, Math.round(raw * 0.75));
        this.damageEnemy(nearest, refDmg, false, false, true, 0, false, false);
        this.spawnFloat(nearest.x, nearest.y - 18, `REFLECT ${refDmg}!`, '#c084fc', 0.95);
      }
    }

    // Absorb Shield takes damage BEFORE HP!
    if (this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, mitigated);
      this.player.shield -= absorbed;
      mitigated -= absorbed;
      this.spawnFloat(this.player.x, this.player.y - 26, `🛡 -${absorbed}`, '#22d3ee', 0.95);
      if (this.player.shield <= 0) {
        this.player.shield = 0;
        this.player.maxShield = 0;
        if (this.hasBuff('bulwark_shield')) {
          this.burstParticles(this.player.x, this.player.y - 6, '#fbbf24', 28);
          this.addShake(0.24, 3.0);
          this.spawnFloat(this.player.x, this.player.y - 30, 'BULWARK NOVA!', '#fbbf24', 1.25);
          const novaDmg = Math.max(18, Math.round(this.player.maxHp * 0.325 * (1 + this.stats.shieldPower / 100)));
          for (const e of this.world.enemies) {
            if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 115) {
              this.damageEnemy(e, novaDmg, true, false, true, 0, true, false);
            }
          }
        }
      }
      if (mitigated <= 0) {
        this.player.iFrames = 0.25;
        return;
      }
    }

    this.player.hp -= mitigated;
    this.player.hitFlash = 0.16;
    this.player.iFrames = 0.42;
    this.addShake(0.12, 2.2);
    this.spawnFloat(this.player.x, this.player.y - 20, `-${mitigated}`, '#ff6666', 1.05);
    this.burstParticles(this.player.x, this.player.y - 6, '#e04242', 8);
    if (this.player.hp <= 0) {
      this.player.hp = 0; this.dead = true;
      const lost = Math.round(this.xp * 0.1);
      this.xp = Math.max(0, this.xp - lost);
      this.onDeath(lost);
      this.saveGame();
    }
  }

  private addShake(dur: number, mag: number) {
    const scale = this.gfxSettings.shakeIntensity;
    if (scale <= 0.01) return;
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeMag = Math.max(this.shakeMag, mag * scale);
  }

  private spawnFloat(x: number, y: number, text: string, color: string, scale = 1) {
    const cap = this.mobileMode ? 12 : 22;
    if (scale <= 1.0) {
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        if (ft.life > ft.maxLife - 0.14 && Math.abs(ft.x - x) < 20 && Math.abs(ft.y - y) < 20) return;
      }
    }
    if (this.floatingTexts.length >= cap) {
      this.floatingTexts.splice(0, this.floatingTexts.length - cap + 1);
    }
    const clampedScale = Math.min(1.12, Math.max(0.82, scale));
    this.floatingTexts.push({ x, y, vy: -18, text, color, life: 0.58, maxLife: 0.58, scale: clampedScale });
  }

  private burstParticles(x: number, y: number, color: string, count: number) {
    const budget = getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings);
    const cap = Math.round((this.mobileMode ? 75 : 170) * budget.particleScale * this.resolution.scale);
    const adjCount = Math.max(2, Math.round(count * (this.mobileMode ? 0.58 : 1.0) * budget.particleScale));
    if (this.particles.length >= cap) {
      this.particles.splice(0, Math.min(adjCount, this.particles.length));
    }
    const spawnCnt = Math.min(adjCount, Math.max(1, cap - this.particles.length));
    for (let i = 0; i < spawnCnt; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 22 + Math.random() * 52;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 12,
        size: Math.random() < 0.35 ? 2 : 1, color,
        life: 0.24 + Math.random() * 0.22, maxLife: 0.46, gravity: 75, glow: true
      });
    }
  }

  private seedAmbientParticles() {
    const n = this.mobileMode ? 12 : 24;
    for (let i = 0; i < n; i++) {
      this.spawnAmbientParticle(this.camX + Math.random() * this.logicalW, this.camY + Math.random() * this.logicalH);
    }
  }

  private spawnAmbientParticle(x: number, y: number) {
    const tDef = TERRITORIES[getTerritoryAt(this.world, x, y)];
    if (tDef.ambientType === 'none') return;
    let vx = (Math.random() - 0.5) * 14;
    let vy = (Math.random() - 0.5) * 10;
    if (tDef.ambientType === 'ember') vy = -14 - Math.random() * 14;
    if (tDef.ambientType === 'snow') { vx = -10 + Math.random() * 6; vy = 16 + Math.random() * 12; }
    if (tDef.ambientType === 'void_mote') vy = -6 - Math.random() * 8;
    this.particles.push({
      x, y, vx, vy, size: tDef.ambientType === 'snow' ? 1 : Math.random() < 0.4 ? 2 : 1,
      color: tDef.ambientColor, life: 2.2 + Math.random() * 2.5, maxLife: 4.7, glow: tDef.ambientType !== 'snow', ambient: true
    });
  }

  private resolveSolidMove(x: number, y: number, dx: number, dy: number, radius: number, flying = false): { x: number; y: number } {
    const canStand = (nx: number, ny: number) => {
      const ts = this.world.tileSize;
      for (const [sx, sy] of [
        [nx - radius, ny - radius * 0.4], [nx + radius, ny - radius * 0.4],
        [nx - radius, ny + radius * 0.5], [nx + radius, ny + radius * 0.5]
      ]) {
        if (!isTileWalkable(this.world, Math.floor(sx / ts), Math.floor(sy / ts), flying)) return false;
      }
      if (flying) return true; // Flying dragons glide freely over water & ground props!
      for (const p of this.propGrid.query(this.world.props, nx-40, ny-40, nx+40, ny+40)) {
        if (!p.solid) continue;
        if (Math.abs(p.x - nx) > 40 || Math.abs(p.y - ny) > 40) continue;
        if (Math.hypot(p.x - nx, p.y - ny) < p.radius + radius * 0.7) return false;
      }
      return true;
    };
    let rx = x, ry = y;
    if (canStand(x + dx, y)) rx = x + dx;
    if (canStand(rx, y + dy)) ry = y + dy;
    return { x: rx, y: ry };
  }

  private revealFog() {
    const ts = this.world.tileSize;
    const ptx = Math.floor(this.player.x / ts), pty = Math.floor(this.player.y / ts);
    for (let dy = -10; dy <= 10; dy++) {
      for (let dx = -10; dx <= 10; dx++) {
        if (dx * dx + dy * dy > 100) continue;
        const tx = ptx + dx, ty = pty + dy;
        if (tx >= 0 && ty >= 0 && tx < this.world.width && ty < this.world.height) {
          this.world.explored[ty * this.world.width + tx] = 1;
        }
      }
    }
  }

  // ================= Loop =================
  private loop = (ts: number) => {
    const elapsed = Math.max(0, (ts - this.lastTs) / 1000);
    const dt = Math.min(0.05, elapsed);
    if (this.started && !document.hidden) {
      if (this.perfWarmupTimer > 0) {
        this.perfWarmupTimer = Math.max(0, this.perfWarmupTimer - dt);
      } else if (this.resolution.sample(elapsed)) {
        this.threeEnemies.resize(this.cssW, this.cssH, this.mobileMode, this.renderRatio());
        this.applyLogicalSize();
      }
    }
    this.lastFrameDt = dt;
    this.lastTs = ts;
    this.time += dt;
    if (elapsed > 0.001 && elapsed < 2) {
      this.fpsSmoothed = 1 / (0.92 / this.fpsSmoothed + elapsed * 0.08);
    }

    // Smooth scrollwheel zoom interpolation even when viewing world
    if (Math.abs(this.targetZoom - this.currentZoom) > 0.002) {
      this.currentZoom += (this.targetZoom - this.currentZoom) * Math.min(1, dt * 12);
      this.applyLogicalSize();
    }
    if (this.zoomDisplayTimer > 0) this.zoomDisplayTimer = Math.max(0, this.zoomDisplayTimer - dt);

    // Keep the world running live even when a GUI is open (player becomes untargetable/untouchable!)
    this.update(dt);
    this.render();

    if (this.meter && this.started && !document.hidden && elapsed>0 && elapsed<2) {
      this.meterFrames.push(elapsed*1000);
      if (this.meterFrames.length>=30) {
        const ms=this.meterFrames.sort((a,b)=>a-b);
        const fps=30000/ms.reduce((a,b)=>a+b);
        const calls=this.threeEnemies.drawCalls();
        this.meter.textContent = `${fps.toFixed(0)} FPS · p95 ${ms[28].toFixed(1)} ms · ${calls} draws · ${Math.round(this.resolution.scale*100)}%`;
        ms.length=0;
      }
    }
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.castPoseTimer > 0) this.castPoseTimer = Math.max(0, this.castPoseTimer - dt);
    this.skillVfx.update(dt);
    // Brief micro hit-stop freeze on heavy crits/slams (keeps camera, net & audio responsive!)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      return;
    }
    // Camera smoothly centered
    const targetCamX = this.player.x - this.logicalW / 2;
    const targetCamY = this.player.y - this.logicalH / 2;
    this.camX += (targetCamX - this.camX) * (1 - Math.exp(-dt * 8.5));
    this.camY += (targetCamY - this.camY) * (1 - Math.exp(-dt * 8.5));
    this.camX = Math.max(0, Math.min(Math.max(0, this.world.width * 16 - this.logicalW), this.camX));
    this.camY = Math.max(0, Math.min(Math.max(0, this.world.height * 16 - this.logicalH), this.camY));
    this.mouse.wx = this.mouse.sx + this.camX;
    this.mouse.wy = this.mouse.sy + this.camY;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Ambient particles & drifting tree leaves (skipped in Ultra Smooth mode for max mobile FPS!)
    const animBudget = getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings);
    if (animBudget.terrainAnimations) {
      this.ambientTimer += dt;
      if (this.ambientTimer > 0.14) {
        this.ambientTimer = 0;
        this.spawnAmbientParticle(this.camX + Math.random() * this.logicalW, this.camY + Math.random() * this.logicalH);
      }
      this.leafTimer += dt;
      if (this.leafTimer > 0.55) {
        this.leafTimer = 0;
        const visTrees = this.world.props.filter(
          (p) => (p.type === 'oak' || p.type === 'conifer' || p.type === 'frost_pine') &&
                 p.x > this.camX && p.x < this.camX + this.logicalW && p.y > this.camY && p.y < this.camY + this.logicalH
        );
        if (visTrees.length > 0) {
          const tree = visTrees[Math.floor(Math.random() * visTrees.length)];
          const col = tree.type === 'oak' ? '#8ea847' : tree.type === 'frost_pine' ? '#dff2ff' : '#3d6e55';
          this.particles.push({
            x: tree.x + (Math.random() - 0.5) * 16, y: tree.y - 20 + Math.random() * 8,
            vx: 10 + Math.random() * 8, vy: 8 + Math.random() * 6, size: 2, color: col,
            life: 2.2, maxLife: 2.2, leaf: true, rot: Math.random() * 6, rotSpd: (Math.random() - 0.5) * 5
          });
        }
      }
    }

    // Alive neutral pets & wildlife (culled for 10x map performance!)
    // Cows & Sheep eat grass • Dogs & Rats flee & hide under rocks or over trees • Rats & Cows killable for HP + 5s respawn!
    const patches = this.world.grassPatches;
    for (const c of this.world.critters) {
      if (c.dead) {
        c.respawnTimer = (c.respawnTimer ?? 5) - dt;
        if (c.respawnTimer <= 0) {
          c.dead = false;
          c.hp = c.maxHp ?? (c.kind === 'cow' ? 45 : 18);
          c.hideKind = undefined;
          c.hideTargetId = undefined;
          const hx = c.homeX ?? c.x;
          const hy = c.homeY ?? c.y;
          const spot = this.findNearestWalkablePos(
            this.world,
            hx + (Math.random() - 0.5) * 48,
            hy + (Math.random() - 0.5) * 48
          );
          c.x = spot.x; c.y = spot.y;
          c.state = 'idle'; c.vx = 0; c.vy = 0; c.timer = 1.0;
          if (Math.hypot(c.x - this.player.x, c.y - this.player.y) < 380) {
            this.burstParticles(c.x, c.y - 4, '#bbf7d0', 6);
          }
        }
        continue;
      }
      if (c.hitFlash && c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (Math.abs(c.x - this.player.x) > 420 || Math.abs(c.y - this.player.y) > 420) continue;
      c.breathPhase += dt * (c.kind === 'cow' ? 2.2 : c.kind === 'rat' ? 5.6 : c.kind === 'cat' ? 3.8 : 3.2);
      if (c.hopZ > 0 || c.hopVz > 0) {
        c.hopVz -= 130 * dt; c.hopZ += c.hopVz * dt;
        if (c.hopZ <= 0) { c.hopZ = 0; c.hopVz = 0; }
      }

      // Skittish Dog & Rat flee + hide under rocks or climb up over trees when player approaches!
      const isFleeingKind = c.kind === 'dog' || c.kind === 'rat';
      if (isFleeingKind && !this.hasBuff('invis')) {
        const pd = Math.hypot(c.x - this.player.x, c.y - this.player.y);
        if (c.hideKind) {
          c.vx = 0; c.vy = 0;
          if (pd > 155) {
            c.hideKind = undefined;
            c.hideTargetId = undefined;
            c.state = 'idle';
            c.timer = 1.0;
          }
          continue;
        }
        if (pd < (c.kind === 'rat' ? 115 : 95)) {
          // Look for nearest rock (under_rock) or tree (over_tree for rats!)
          let bestProp: (typeof this.world.props)[number] | null = null;
          let bestPD = 135;
          for (const pr of this.world.props) {
            const isRock = pr.type === 'rock' || pr.type === 'stump' || pr.type === 'gravestone';
            const isTree = pr.type.includes('tree') || pr.type.includes('pine') || pr.type.includes('oak') || pr.type.includes('conifer');
            if (!isRock && !(c.kind === 'rat' && isTree)) continue;
            const dProp = Math.hypot(pr.x - c.x, pr.y - c.y);
            if (dProp < bestPD) { bestPD = dProp; bestProp = pr; }
          }
          const fleeSpd = c.kind === 'rat' ? 46 : 38;
          if (bestProp && bestPD > 10) {
            const ang = Math.atan2(bestProp.y - c.y, bestProp.x - c.x);
            c.vx = Math.cos(ang) * fleeSpd;
            c.vy = Math.sin(ang) * fleeSpd;
            c.facing = c.vx < 0 ? -1 : 1;
            c.yaw = Math.atan2(c.vx, c.vy);
            c.state = 'walk';
            c.hideTargetId = bestProp.id;
            const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
            c.x = nx; c.y = ny;
            c.anim += fleeSpd * dt * 0.45;
            if (Math.hypot(bestProp.x - c.x, bestProp.y - c.y) <= 13) {
              const isTree = bestProp.type.includes('tree') || bestProp.type.includes('pine') || bestProp.type.includes('oak') || bestProp.type.includes('conifer');
              c.hideKind = c.kind === 'rat' && isTree ? 'over_tree' : 'under_rock';
              c.x = bestProp.x;
              c.y = bestProp.y + (c.hideKind === 'over_tree' ? 2 : 0);
              c.vx = 0; c.vy = 0;
            }
            continue;
          } else {
            // No cover nearby — sprint away from player!
            const ang = Math.atan2(c.y - this.player.y, c.x - this.player.x);
            c.vx = Math.cos(ang) * fleeSpd;
            c.vy = Math.sin(ang) * fleeSpd;
            c.facing = c.vx < 0 ? -1 : 1;
            c.yaw = Math.atan2(c.vx, c.vy);
            const res = this.resolveSolidMove(c.x, c.y, c.vx * dt, c.vy * dt, 3);
            c.x = res.x; c.y = res.y;
            c.anim += fleeSpd * dt * 0.45;
            c.state = 'walk';
            continue;
          }
        }
      }

      const isGrazer = c.kind === 'cow' || c.kind === 'rabbit'; // 'rabbit' renders our articulated Meadow Sheep!
      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = 1.6 + Math.random() * 2.8;
        const r = Math.random();
        if (isGrazer && patches && patches.length > 0 && r < 0.72) {
          // Seek nearest fresh edible (non-burning, not regrowing!) grass patch within 170px
          let bestIdx = -1;
          let bestD = 170;
          for (let gi = 0; gi < patches.length; gi++) {
            const gp = patches[gi];
            if (gp.kind === 'fire_lava' || gp.eaten > 0.72 || (gp.regrowTimer ?? 0) > 0) continue;
            const d = Math.hypot(gp.x - c.x, gp.y - c.y);
            if (d < bestD) { bestD = d; bestIdx = gi; }
          }
          if (bestIdx >= 0) {
            const target = patches[bestIdx];
            if (bestD <= 16) {
              c.state = 'graze';
              c.vx = 0; c.vy = 0;
              c.grazePatchIdx = bestIdx;
              c.timer = 2.6 + Math.random() * 2.0;
            } else {
              const spd = c.kind === 'cow' ? 11.5 : 15;
              const ang = Math.atan2(target.y - c.y, target.x - c.x);
              c.vx = Math.cos(ang) * spd;
              c.vy = Math.sin(ang) * spd;
              c.facing = c.vx < 0 ? -1 : 1;
              c.yaw = Math.atan2(c.vx, c.vy);
              c.grazePatchIdx = bestIdx;
              c.state = 'walk';
              c.timer = Math.min(5.0, bestD / spd + 0.6);
            }
          } else {
            c.state = r < 0.35 ? 'idle' : 'graze';
            c.vx = 0; c.vy = 0;
            c.grazePatchIdx = undefined;
          }
        } else if (r < 0.32) {
          c.state = 'idle'; c.vx = 0; c.vy = 0;
        } else if (r < 0.56 && c.kind === 'chicken') {
          c.state = 'peck'; c.vx = 0; c.vy = 0;
        } else {
          const a = Math.random() * Math.PI * 2;
          const spd = c.kind === 'cow' ? 11 : c.kind === 'cat' ? 22 : c.kind === 'dog' ? 24 : c.kind === 'rat' ? 26 : c.kind === 'rabbit' ? 14 : 16;
          c.vx = Math.cos(a) * spd; c.vy = Math.sin(a) * spd;
          c.facing = c.vx < 0 ? -1 : 1;
          c.yaw = Math.atan2(c.vx, c.vy);
          c.state = 'walk';
          if (c.kind === 'cat' && Math.random() < 0.25) c.hopVz = 34;
        }
      }
      if (c.state === 'walk' || c.state === 'hop') {
        const res = this.resolveSolidMove(c.x, c.y, c.vx * dt, c.vy * dt, 4);
        const moved = Math.hypot(res.x - c.x, res.y - c.y);
        c.x = res.x; c.y = res.y;
        c.anim += (moved / Math.max(0.001, dt)) * dt * 0.42;
        if (moved < 0.05 && dt > 0.005) {
          c.state = 'idle'; c.vx = 0; c.vy = 0; c.timer = 0.6;
        }
        if (isGrazer && patches && c.grazePatchIdx !== undefined) {
          const gp = patches[c.grazePatchIdx];
          if (gp && (gp.regrowTimer ?? 0) <= 0 && Math.hypot(gp.x - c.x, gp.y - c.y) <= 16) {
            c.state = 'graze';
            c.vx = 0; c.vy = 0;
            c.timer = 2.8 + Math.random() * 1.6;
          }
        }
      } else if (c.state === 'graze' && isGrazer && patches) {
        const gp = c.grazePatchIdx !== undefined ? patches[c.grazePatchIdx] : undefined;
        if (gp && gp.kind !== 'fire_lava' && (gp.regrowTimer ?? 0) <= 0 && Math.hypot(gp.x - c.x, gp.y - c.y) <= 22) {
          gp.eaten = Math.min(1, gp.eaten + dt * 0.28);
          gp.bend = Math.max(gp.bend, 0.72);
          if (this.particles.length < (this.mobileMode ? 75 : 150) && Math.random() < dt * 2.5) {
            this.particles.push({
              x: gp.x + (Math.random() - 0.5) * 6,
              y: gp.y + (Math.random() - 0.5) * 4,
              vx: (Math.random() - 0.5) * 14,
              vy: -16 - Math.random() * 10,
              life: 0.35, maxLife: 0.35,
              color: gp.tipColor, size: 1.8
            });
          }
          // Fully eaten → disappears & regrows in 10 seconds at a RANDOM walkable location!
          if (gp.eaten >= 0.9) {
            gp.regrowTimer = 10.0;
            c.grazePatchIdx = undefined;
            c.timer = 0;
          }
        }
      }
    }

    // Update interactive grass patches: 10s random-location regrowth after being eaten, spring back & fire grass burn!
    if (patches && patches.length > 0 && this.started) {
      const pvx = this.player.vx;
      const pvy = this.player.vy;
      const pSpd = Math.hypot(pvx, pvy);
      let standingOnFireGrass = false;
      for (let gi = 0; gi < patches.length; gi++) {
        const gp = patches[gi];
        // Handle eaten patch 10-second regrowth timer → pops back at a new random walkable ground spot!
        if ((gp.regrowTimer ?? 0) > 0) {
          gp.regrowTimer = (gp.regrowTimer ?? 0) - dt;
          if (gp.regrowTimer <= 0) {
            gp.regrowTimer = 0;
            gp.eaten = 0;
            gp.bend = 0;
            const rp = findRandomWalkablePoint(this.world, 6);
            gp.x = rp.x;
            gp.y = rp.y;
          }
          continue;
        }
        if (Math.abs(gp.x - this.player.x) > 400 || Math.abs(gp.y - this.player.y) > 400) continue;
        if (gp.bend > 0) gp.bend = Math.max(0, gp.bend - dt * 0.26);
        // Player step-on trace
        const pd = Math.hypot(this.player.x - gp.x, this.player.y - gp.y);
        if (pd <= gp.radius + 5 && !this.isMounted) {
          if (pSpd > 8) {
            gp.bend = 1;
            const len = Math.max(1, pSpd);
            gp.bendDirX = pvx / len;
            gp.bendDirY = pvy / len;
          } else {
            gp.bend = Math.max(gp.bend, 0.55);
          }
          if (gp.kind === 'fire_lava') standingOnFireGrass = true;
        }
        if (this.net.remotePlayers.size > 0) {
          for (const rp of this.net.remotePlayers.values()) {
            if (!rp.alive || rp.mountedDragonId) continue;
            if (Math.hypot(rp.x - gp.x, rp.y - gp.y) <= gp.radius + 4) gp.bend = 1;
          }
        }
        for (const c of this.world.critters) {
          if (c.dead || c.hideKind === 'over_tree') continue;
          if (Math.abs(c.x - gp.x) > 20 || Math.abs(c.y - gp.y) > 20) continue;
          if (Math.hypot(c.x - gp.x, c.y - gp.y) <= gp.radius && Math.hypot(c.vx, c.vy) > 4) {
            gp.bend = Math.max(gp.bend, 0.85);
            const cl = Math.max(1, Math.hypot(c.vx, c.vy));
            gp.bendDirX = c.vx / cl;
            gp.bendDirY = c.vy / cl;
          }
        }
      }
      // Lava map burning red grass deals real burn damage over time (can kill player if standing too long!)
      if (standingOnFireGrass && !this.dead && !this.isGuiUntargetable && !this.isMounted && this.pvpProtectTimer <= 0) {
        this.fireGrassBurnTimer += dt;
        if (this.fireGrassBurnTimer >= 0.45) {
          this.fireGrassBurnTimer = 0;
          const mLv = MAPS[this.world.id]?.levelRange?.[0] ?? 1;
          const burnDmg = Math.max(8, Math.round(this.player.maxHp * 0.08 + mLv * 1.4));
          this.damagePlayer(burnDmg);
          this.spawnFloat(this.player.x, this.player.y - 24, `🔥 BURN -${burnDmg}`, '#ff5a1a', 0.95);
          this.burstParticles(this.player.x, this.player.y - 4, '#ff7b24', 5);
        }
      } else {
        this.fireGrassBurnTimer = Math.max(0, this.fireGrassBurnTimer - dt * 0.8);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt + (p.leaf ? Math.sin(this.time * 4 + p.rot!) * 8 * dt : 0);
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.rot !== undefined && p.rotSpd !== undefined) p.rot += p.rotSpd * dt;
    }

    if (!this.started || this.dead) return;

    // Void Breach Portal countdown & automatic return
    if (this.voidState.inVoidRealm) {
      if (this.voidState.voidReturnTimer > 0) {
        this.voidState.voidReturnTimer -= dt;
        if (this.voidState.voidReturnTimer <= 0) {
          this.returnFromVoidSanctum();
          return;
        }
      }
    } else if (this.voidState.activePortal) {
      this.voidState.activePortal.remaining -= dt;
      const dist = Math.hypot(this.player.x - this.voidState.activePortal.x, this.player.y - this.voidState.activePortal.y);
      if (dist < 22) {
        this.enterVoidSanctum();
        return;
      }
      if (this.voidState.activePortal.remaining <= 0) {
        const pid = this.voidState.activePortal.propId;
        this.world.props = this.world.props.filter((p) => p.id !== pid);
        this.voidState.activePortal = null;
        this.onToast('The Void Breach Portal sealed itself.', 'void');
        if (this.net.online && !this.soloServerMode && this.isMapHost()) {
          this.net.broadcastWorldEvent({ kind: 'void_portal_close', fromId: this.net.userId });
        }
      }
    } else if (this.isMapHost()) {
      this.voidState.nextSpawnTimer -= dt;
      if (this.voidState.nextSpawnTimer <= 0) {
        this.triggerVoidBreach(false);
      }
    }

    // Cooldowns, regen & live status timers (trade ban ONLY ticks down while playing!)
    this.pvpProtectTimer = Math.max(0, this.pvpProtectTimer - dt);
    this.inPvpCombatTimer = Math.max(0, this.inPvpCombatTimer - dt);
    this.tradeSuccessTimer = Math.max(0, this.tradeSuccessTimer - dt);
    if (this.tradeBanRemainingSec > 0) {
      const prev = Math.ceil(this.tradeBanRemainingSec);
      this.tradeBanRemainingSec = Math.max(0, this.tradeBanRemainingSec - dt);
      if (this.tradeBanRemainingSec === 0 && prev > 0) {
        this.tradeCancelCount = 0;
        this.onToast('Trade timeout expired — trading unlocked!', 'level');
        this.saveGame();
      }
    }
    // Periodic cloud save so trade ban progress persists reliably
    if (this.isAuthenticated) {
      this.cloudSaveTimer += dt;
      if (this.cloudSaveTimer >= 15) { this.cloudSaveTimer = 0; this.saveGame(); }
    }
    // Public Server heartbeat (keeps 8-player server roster alive within 45s TTL)
    if (!this.soloServerMode && this.net.online && this.net.userId && this.started) {
      this.serverHeartbeatTimer += dt;
      if (this.serverHeartbeatTimer >= 18) {
        this.serverHeartbeatTimer = 0;
        void heartbeatPublicServer(this.net.userId, this.net.username, this.world.id, this.serverShard, this.mobileMode ? 'mobile' : 'pc', this.characterClass, this.level);
        this.net.updateServerPresence(this.world.id, this.level);
      }
    }
    // Social request 15s timers
    let reqChanged = false;
    for (let i = this.pendingRequests.length - 1; i >= 0; i--) {
      this.pendingRequests[i].remaining -= dt;
      if (this.pendingRequests[i].remaining <= 0) {
        this.pendingRequests.splice(i, 1);
        reqChanged = true;
      }
    }
    if (reqChanged) this.onRequestsChange([...this.pendingRequests]);
    // Trade 3s countdown
    if (this.activeTrade && this.activeTrade.status === 'countdown' && this.activeTrade.countdown !== null) {
      this.activeTrade.countdown -= dt;
      if (this.activeTrade.countdown <= 0) this.completeTrade();
      else this.onTradeChange({ ...this.activeTrade });
    }
    // Interpolate remote players & broadcast own position (including dragon mount state!)
    this.updateAfkSystem(dt);
    this.net.updateRemoteInterpolation(dt);
    for (const rp of this.net.remotePlayers.values()) {
      if (rp.alive && rp.mountedDragonId && rp.dragonBreathing && Math.random() < dt * 14) {
        const ddef = DRAGONS[rp.mountedDragonId];
        const ang = rp.dragonBreathAngle ?? rp.moveAngle ?? 0;
        const tipX = rp.x + Math.cos(ang) * (ddef.skill1.radius * 0.72);
        const tipY = rp.y - 14 + Math.sin(ang) * (ddef.skill1.radius * 0.72);
        this.burstParticles(tipX, tipY, ddef.skill1.color, 2);
      }
    }
    this.flushDragonPos(false);

    // Tick Dragon Skill Cooldowns, Tail Whip, Active Breath Stream & Falling Abomination Strikes
    this.dragonSkillCooldowns[0] = Math.max(0, this.dragonSkillCooldowns[0] - dt);
    this.dragonSkillCooldowns[1] = Math.max(0, this.dragonSkillCooldowns[1] - dt);
    if (this.dragonTailWhipTimer > 0) this.dragonTailWhipTimer = Math.max(0, this.dragonTailWhipTimer - dt);
    if (this.dragonBreathState && this.dragonBreathState.active) {
      const bs = this.dragonBreathState;
      const mount = this.getEquippedMount();
      if (!this.isMounted || !mount || this.dead) {
        this.dragonBreathState = null;
        this.audio.fadeOutDragonSkillSfx('local_breath', 0.42);
      } else {
        const def = DRAGONS[mount.dragonId];
        const ds = getDragonStats(mount.dragonId, mount.level, this.stats);
    this.breakInvisibility('cast dragon skill');
        bs.remaining -= dt;
        bs.angle = this.mobileMode
          ? this.mobileAimAngle
          : Math.atan2(this.mouse.wy - (this.player.y - 16), this.mouse.wx - this.player.x);
        const manaDrainPerSec = (this.player.maxMana * def.skill1.manaCostPct * ds.manaCostMult) / bs.maxDur;
        this.player.mana = Math.max(0, this.player.mana - manaDrainPerSec * dt);
        bs.tickTimer -= dt;
        if (bs.tickTimer <= 0) {
          bs.tickTimer = 0.22;
          const playerBase = this.stats.physDmg + this.stats.fireDmg + this.stats.coldDmg + this.stats.lightDmg;
          const isSolar = mount.dragonId === 'inferno_dragon';
          const isFrost = mount.dragonId === 'nemesis_dragon';
          // Each dragon has a distinct Skill 1 combat shape matching its 3D VFX!
          // Abyssal: wide roaring fire cone | Inferno: tight long piercing solar beam | Nemesis: wide sweeping frost wave
          const coneHalf = isSolar ? 0.25 : isFrost ? 0.54 : 0.44;
          const closeRad = isSolar ? 24 : 32;
          const tickFactor = isSolar ? 0.48 : 0.42;
          const tickDmg = Math.max(12, Math.round((playerBase + ds.atk) * def.skill1.dmgMult * tickFactor));
          const range = def.skill1.radius;
          for (const e of this.world.enemies) {
            if (e.dead || e.dormant) continue;
            const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
            if (d > range + e.radius) continue;
            const angTo = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            const diff = Math.abs(Math.atan2(Math.sin(angTo - bs.angle), Math.cos(angTo - bs.angle)));
            if (diff <= coneHalf || d < closeRad) {
              this.damageEnemy(e, tickDmg, Math.random() < (isSolar ? 0.3 : 0.22), !isFrost, isFrost, isSolar ? 0.06 : 0.03, isFrost);
            }
          }
          const tipX = this.player.x + Math.cos(bs.angle) * (range * 0.72);
          const tipY = this.player.y - 14 + Math.sin(bs.angle) * (range * 0.72);
          this.burstParticles(tipX, tipY, def.skill1.color, 3);
        }
        if (bs.remaining <= 0 || this.player.mana <= 0.5) {
          this.dragonBreathState = null;
          this.audio.fadeOutDragonSkillSfx('local_breath', bs.remaining > 0 ? 0.42 : 0.35);
          this.flushDragonPos(true);
        }
      }
    }
    for (let i = this.dragonStrikes.length - 1; i >= 0; i--) {
      const st = this.dragonStrikes[i];
      st.timer += dt;
      if (st.timer >= st.duration && !st.hit) {
        st.hit = true;
        const col = st.dragonId === 'nemesis_dragon' ? '#38bdf8' : st.dragonId === 'inferno_dragon' ? '#f59e0b' : '#ff3d00';
        const isFrost = st.dragonId === 'nemesis_dragon';
        this.burstParticles(st.x, st.y, col, 16);
        this.skillVfx.spawnDecal(isFrost ? 'frost_crack' : 'scorch', st.x, st.y, 44, col, isFrost ? '#e0f2fe' : '#fef08a', 5.8);
        this.skillVfx.spawnDebrisBurst(st.x, st.y, col, isFrost ? '#e0f2fe' : '#fef08a', 10, 56);
        this.skillVfx.spawnSecondaryBursts(st.x, st.y, col, isFrost ? '#e0f2fe' : '#fef08a', 48, 3);
        this.addShake(0.18, 2.8);
        this.audio.playHit(true);
        if (!st.visualOnly) {
          for (const e of this.world.enemies) {
            if (e.dead || e.dormant) continue;
            if (Math.hypot(e.x - st.x, e.y - st.y) <= 44 + e.radius) {
              const isFrost = st.dragonId === 'nemesis_dragon';
              this.damageEnemy(e, st.damage, true, !isFrost, isFrost, 0.05, isFrost);
            }
          }
          this.groundZones.push({
            id: this.nextEntityId++, kind: st.dragonId === 'nemesis_dragon' ? 'blizzard' : 'magma',
            x: st.x, y: st.y, radius: 36, life: 4.0, maxLife: 4.0, tickTimer: 0.25,
            color: col, accent: st.dragonId === 'nemesis_dragon' ? '#e0f2fe' : '#fef08a',
            damage: Math.max(8, Math.round(st.damage * 0.16)),
            ignite: st.dragonId !== 'nemesis_dragon', chill: st.dragonId === 'nemesis_dragon'
          });
        } else {
          this.groundZones.push({
            id: this.nextEntityId++, visualOnly: true,
            kind: st.dragonId === 'nemesis_dragon' ? 'blizzard' : 'magma',
            x: st.x, y: st.y, radius: 36, life: 4.0, maxLife: 4.0, tickTimer: 0.45,
            color: col, accent: st.dragonId === 'nemesis_dragon' ? '#e0f2fe' : '#fef08a',
            damage: 0, ignite: false, chill: false
          });
        }
        this.dragonStrikes.splice(i, 1);
      }
    }

    // Synced 2-Minute Energy Pole (Shrine) Recharge Check
    this.shrineCheckTimer += dt;
    if (this.shrineCheckTimer >= 0.5 && this.shrineCooldowns.size > 0) {
      this.shrineCheckTimer = 0;
      const now = Date.now();
      for (const [propId, readyAt] of Array.from(this.shrineCooldowns.entries())) {
        if (now >= readyAt) {
          this.shrineCooldowns.delete(propId);
          const prop = this.world.props.find((p) => p.id === propId);
          if (prop) {
            prop.used = false;
            this.burstParticles(prop.x, prop.y - 12, prop.glowColor ?? '#6eff9a', 14);
          }
        }
      }
    }

    // Differentiated Synced Respawn Queue + Empty Server Wake + Ultra Mythical Boss Scheduler
    this.respawnCheckTimer += dt;
    if (this.respawnCheckTimer >= 0.75) {
      this.respawnCheckTimer = 0;
      const now = Date.now();
      if (this.bossesDormant) {
        if (now >= this.miniBossWakeAt) {
          for (const e of this.world.enemies) if (e.rarity === 'miniboss' && e.dormant) e.dormant = false;
        }
        if (now >= this.eliteBossWakeAt) {
          for (const e of this.world.enemies) if (e.rarity === 'elite_boss' && e.dormant) e.dormant = false;
          this.bossesDormant = false;
        }
      }
      for (const [eid, info] of Array.from(this.respawnQueue.entries())) {
        if (now >= info.respawnAt) {
          this.respawnQueue.delete(eid);
          const e = this.world.enemies.find((x) => x.id === eid);
          if (e) {
            e.dead = false;
            e.dormant = false;
            this.resetEnemyStatusEffects(e);
            e.x = info.homeX; e.y = info.homeY;
            e.hp = e.maxHp;
            if (e.opThreatKind === 'skinwalker') e.disguised = true;
            if (e.opThreatKind === 'night_crawler') e.burrowed = true;
            e.ghostAlerted = false;
            this.burstParticles(e.x, e.y - 6, e.rarity === 'normal' ? '#67e8f9' : '#f59e0b', 10);
            if (this.net.online && !this.soloServerMode && this.isAreaAuthority(e.x, e.y, 9999)) {
              this.net.broadcastEnemyRespawn(e.id, e.x, e.y, e.hp, e.maxHp);
            }
          }
        }
      }
      if (
        this.world.id !== 'void_sanctum' &&
        this.ultraBossSpawnAt > 0 &&
        now >= this.ultraBossSpawnAt &&
        this.activeUltraBossId === null
      ) {
        const myId = this.net.userId || 'local';
        const peerIds = Array.from(this.net.remotePlayers.keys()).concat([myId]).sort();
        if (peerIds[0] === myId || this.soloServerMode) {
          this.triggerUltraMythicalBossSpawn();
        }
      }
    }
    if (this.net.teamId) {
      this.net.broadcastTeamVitals({
        hp: Math.round(this.player.hp), maxHp: this.player.maxHp,
        mana: Math.round(this.player.mana), maxMana: this.player.maxMana,
        shield: Math.round(this.player.shield),
        level: this.level, mapId: this.world.id, alive: !this.dead
      });
    }

    for (const s of SKILL_ORDER) this.skillSlots[s].cooldown = Math.max(0, this.skillSlots[s].cooldown - dt);
    for (const sid of SUMMON_ORDER) this.summonCooldowns[sid] = Math.max(0, this.summonCooldowns[sid] - dt);
    if (this.recentSupportSkillTimer > 0) {
      this.recentSupportSkillTimer = Math.max(0, this.recentSupportSkillTimer - dt);
      if (this.recentSupportSkillTimer <= 0) this.recentSupportSkillId = null;
    }
    this.updateDayNightCycle(dt);
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      this.buffs[i].remaining -= dt;
      if (this.buffs[i].remaining <= 0) this.buffs.splice(i, 1);
    }
    this.player.iFrames = Math.max(0, this.player.iFrames - dt);
    this.player.hitFlash = Math.max(0, this.player.hitFlash - dt);
    this.player.attackRecoil = Math.max(0, this.player.attackRecoil - dt);

    // Tick player afflictions (Blindness, Slowness, Nausea, Dizziness, No Healing, Poison, Silence)
    if (this.silenceWarnCooldown > 0) this.silenceWarnCooldown = Math.max(0, this.silenceWarnCooldown - dt);
    (Object.keys(this.playerDebuffs) as PlayerDebuffKind[]).forEach((dk) => {
      if (this.playerDebuffs[dk] > 0) this.playerDebuffs[dk] = Math.max(0, this.playerDebuffs[dk] - dt);
    });
    if (this.playerDebuffs.poison > 0 && !this.dead && !this.isGuiUntargetable) {
      this.playerPoisonTick += dt;
      if (this.playerPoisonTick >= 0.5) {
        this.playerPoisonTick = 0;
        const tickDmg = Math.max(1, Math.round(this.playerPoisonDps * 0.5));
        this.player.hp = Math.max(0, this.player.hp - tickDmg);
        this.spawnFloat(this.player.x, this.player.y - 22, `-${tickDmg}`, '#4ade80', 0.85);
        this.burstParticles(this.player.x, this.player.y - 6, '#4ade80', 2);
        if (this.player.hp <= 0) {
          this.dead = true;
          const lost = Math.round(this.xp * 0.1);
          this.xp = Math.max(0, this.xp - lost);
          this.onDeath(lost);
          this.saveGame();
        }
      }
    } else {
      this.playerPoisonTick = 0;
      if (this.playerDebuffs.poison <= 0) this.playerPoisonDps = 0;
    }

    // Shield timer decay
    if (this.player.shield > 0) {
      this.player.shieldTimer -= dt;
      if (this.player.shieldTimer <= 0) {
        this.player.shield = 0;
        this.player.maxShield = 0;
        this.player.shieldTimer = 0;
      }
    }

    const regenMult = this.hasBuff('regen') ? 4.5 : 1;
    this.healPlayer(this.stats.lifeRegen * regenMult * dt);
    const manaMultRegen = this.hasBuff('clarity') ? 3.0 : 1;
    this.player.mana = Math.min(this.player.maxMana, this.player.mana + this.stats.manaRegen * manaMultRegen * dt);

    // Server-switch spooky portal rift effect wisps
    if (this.serverPortalFx) {
      this.serverPortalFx.timer -= dt;
      if (Math.random() < 0.7) {
        const a = Math.random() * Math.PI * 2;
        const r = 10 + Math.random() * 18;
        this.particles.push({
          x: this.serverPortalFx.x + Math.cos(a) * r,
          y: this.serverPortalFx.y - 6 + Math.sin(a) * r * 0.6,
          vx: this.serverPortalFx.phase === 'out' ? -Math.cos(a) * 28 : Math.cos(a) * 34,
          vy: -18 - Math.random() * 20,
          size: 2, color: Math.random() < 0.5 ? '#e879f9' : '#38bdf8',
          life: 0.45, maxLife: 0.45, glow: true
        });
      }
      if (this.serverPortalFx.timer <= 0) this.serverPortalFx = null;
    }

    // Real-physics player movement: smooth momentum acceleration/braking, wall-slide true speed & synced gait cadence
    if (this.isGuiUntargetable || this.serverSwitching) {
      this.player.vx = 0; this.player.vy = 0; this.player.anim = 0;
      this.playerGroundSpeed = 0;
    } else if (this.player.dashTimer > 0) {
      this.player.dashTimer -= dt;
      const px0 = this.player.x, py0 = this.player.y;
      const res = this.resolveSolidMove(this.player.x, this.player.y, this.player.dashVx * dt, this.player.dashVy * dt, 5, this.isMounted);
      this.player.x = res.x; this.player.y = res.y;
      this.playerGroundSpeed = dt > 0.0001 ? Math.hypot(res.x - px0, res.y - py0) / dt : 0;
      if (Math.hypot(this.player.dashVx, this.player.dashVy) > 2) {
        this.playerMoveAngle = Math.atan2(this.player.dashVy, this.player.dashVx);
        if (Math.abs(this.player.dashVx) > 2) this.playerFaceLeft = this.player.dashVx < 0;
      }
      this.afterimages.push({ x: this.player.x, y: this.player.y, facing: this.player.facing, life: 0.18, maxLife: 0.18 });
    } else {
      let mx = this.touchMoveVec.x, my = this.touchMoveVec.y;
      if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
      if (this.playerDebuffs.dizziness > 0) { mx = -mx; my = -my; }
      const hasInput = mx !== 0 || my !== 0;
      if (hasInput) {
        const len = Math.hypot(mx, my); mx /= len; my /= len;
        const slowMult = this.playerDebuffs.slowness > 0 ? 0.5 : 1;
        const flyMult = this.isMounted ? 1.5 * (1 + this.stats.mountSpeed / 100) : 1;
        const maxSpeed = 84 * slowMult * this.biomeSlowMult * flyMult * (1 + this.stats.moveSpeed / 100 + (this.hasBuff('quicksilver') ? 0.38 : 0) + (this.hasBuff('haste') ? 0.25 : 0) + (this.hasBuff('chrono') ? 0.35 : 0) + (this.hasBuff('runic_overdrive') ? 0.25 : 0) + (this.hasBuff('speed_aura') ? 0.45 : 0) + (this.hasBuff('chorus_aura') ? 0.3 : 0) + (this.hasBuff('sanctuary_blessing') ? 0.3 : 0) + (this.hasBuff('invis') ? 0.3 : 0));
        const targetVx = mx * maxSpeed;
        const targetVy = my * maxSpeed;
        // Snappier reversal when changing direction so controls stay crisp yet physically weighty
        const reversing = this.player.vx * targetVx + this.player.vy * targetVy < 0;
        const accel = this.isMounted ? 8.5 : (reversing ? 19.0 : 14.0);
        const alpha = Math.min(1, dt * accel);
        this.player.vx += (targetVx - this.player.vx) * alpha;
        this.player.vy += (targetVy - this.player.vy) * alpha;
      } else {
        // Natural ground friction / braking deceleration
        const decel = this.isMounted ? 6.5 : 16.0;
        const damp = Math.max(0, 1 - dt * decel);
        this.player.vx *= damp;
        this.player.vy *= damp;
        if (Math.hypot(this.player.vx, this.player.vy) < 1.8) {
          this.player.vx = 0; this.player.vy = 0;
        }
      }

      const velMag = Math.hypot(this.player.vx, this.player.vy);
      if (velMag > 0.5) {
        const px0 = this.player.x, py0 = this.player.y;
        const res = this.resolveSolidMove(this.player.x, this.player.y, this.player.vx * dt, this.player.vy * dt, 5, this.isMounted);
        this.player.x = res.x; this.player.y = res.y;
        const movedDist = Math.hypot(res.x - px0, res.y - py0);
        const actualSpeed = dt > 0.0001 ? movedDist / dt : 0;
        this.playerGroundSpeed = actualSpeed;
        // Face actual travel direction (or input direction while pressed against thin edge)
        const dirX = movedDist > 0.08 ? res.x - px0 : (hasInput ? mx : this.player.vx);
        const dirY = movedDist > 0.08 ? res.y - py0 : (hasInput ? my : this.player.vy);
        if (Math.hypot(dirX, dirY) > 0.01) {
          this.playerMoveAngle = Math.atan2(dirY, dirX);
          if (Math.abs(dirX) > 0.05) this.playerFaceLeft = dirX < 0;
          if (Math.abs(dirX) > Math.abs(dirY)) this.player.facing = dirX < 0 ? 1 : 2;
          else this.player.facing = dirY < 0 ? 3 : 0;
        }
        // Sync stride animation & footstep dust / water-wake mist strictly to true ground speed!
        if (actualSpeed > 4) {
          this.player.anim += (actualSpeed / 84) * dt * 11;
          this.player.stepDustTimer -= dt;
          if (this.player.stepDustTimer <= 0) {
            const ptx = Math.floor(this.player.x / this.world.tileSize);
            const pty = Math.floor(this.player.y / this.world.tileSize);
            const underTile =
              ptx >= 0 && pty >= 0 && ptx < this.world.width && pty < this.world.height
                ? this.world.tiles[pty * this.world.width + ptx]
                : 'ground';
            if (this.isMounted && underTile === 'water') {
              // Subtle aerodynamic water-spray wake when skimming low over rivers/lava/void on a dragon!
              this.player.stepDustTimer = 0.12;
              const rs = MAPS[this.world.id]?.riverStyle ?? 'water';
              const isVoidMap = this.world.id === 'void_sanctum' || MAPS[this.world.id]?.bossMusic === 'void';
              const sprayCol = rs === 'lava' ? 'rgba(255,165,65,0.72)' : isVoidMap ? 'rgba(216,180,254,0.68)' : 'rgba(210,244,255,0.68)';
              const nx = -Math.cos(this.playerMoveAngle);
              const ny = -Math.sin(this.playerMoveAngle);
              for (const side of [-1, 1]) {
                this.particles.push({
                  x: this.player.x + side * -ny * 7,
                  y: this.player.y + side * nx * 7,
                  vx: nx * 18 + side * -ny * 22,
                  vy: ny * 14 + side * nx * 18 - 6,
                  size: 2,
                  color: sprayCol,
                  life: 0.34,
                  maxLife: 0.34,
                  glow: rs === 'lava' || isVoidMap
                });
              }
            } else if (!this.isMounted) {
              this.player.stepDustTimer = Math.max(0.08, Math.min(0.42, 0.22 * (84 / Math.max(24, actualSpeed))));
              const nx = -Math.cos(this.playerMoveAngle);
              const ny = -Math.sin(this.playerMoveAngle);
              this.particles.push({
                x: this.player.x + (Math.random() - 0.5) * 6,
                y: this.player.y,
                vx: nx * Math.min(28, actualSpeed * 0.14),
                vy: ny * Math.min(18, actualSpeed * 0.08) - 4,
                size: 2,
                color: 'rgba(210,198,175,0.65)',
                life: 0.35,
                maxLife: 0.35
              });
            }
          }
          this.revealFog();
        } else {
          this.player.anim = 0;
        }
      } else {
        this.playerGroundSpeed = 0;
        this.player.anim = 0;
      }
    }

    const curTid = getTerritoryAt(this.world, this.player.x, this.player.y);
    if (curTid !== this.lastTerritory) {
      this.lastTerritory = curTid;
      this.recordTerritoryDiscovery(curTid);
      this.announceTerritory(curTid);
    }

    // Mobile-only smart movement + closest-threat auto-aiming + shared authoritative 360° aim refresh
    if (this.aimEngageTimer > 0) this.aimEngageTimer = Math.max(0, this.aimEngageTimer - dt);
    if (this.mobileTouchAimTimer > 0) this.mobileTouchAimTimer = Math.max(0, this.mobileTouchAimTimer - dt);
    if (this.mobileMode && !this.isGuiUntargetable) {
      this.updateMobileAim();
    }
    this.getAuthoritativeAim(false);

    if (!this.isGuiUntargetable) {
      if (this.mouse.downL || (this.mobileMode && this.mobileHoldFire)) this.castSkillSlot(0);
      if (this.mouse.downR && !this.getRemotePlayerAtWorld(this.mouse.wx, this.mouse.wy)) this.castSkillSlot(1);
    }

    // Vaal Tempest
    if (this.tempestTimer > 0) {
      this.tempestTimer -= dt;
      this.tempestFireTimer -= dt;
      if (this.tempestFireTimer <= 0) {
        this.tempestFireTimer = 0.14;
        let target: Enemy | null = null, bestD = 190;
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d < bestD) { bestD = d; target = e; }
        }
        const a = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : this.time * 9;
        const r = this.rollPlayerDamage(1.05);
        this.projectiles.push({
          id: this.nextEntityId++, fromPlayer: true, kind: 'spirit_arrow',
          x: this.player.x + Math.cos(this.time * 12) * 14, y: this.player.y - 6 + Math.sin(this.time * 12) * 14,
          vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
          damage: r.damage, crit: r.crit, life: 0.72, maxLife: 0.72, radius: 4,
          color: '#ffaa4c', hitIds: new Set(), forkLeft: 0, chainLeft: 1, addFire: 0.6, addCold: false, lifeLeech: 0.03, pierce: 0
        });
      }
    }

    // Autonomous Summon Units AI (attacks ANY nearby enemy even if NOT in aggro mode!)
    this.updateSummons(dt);
    // Persistent Area Zone Skills
    this.updateGroundZones(dt);

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) { this.projectiles.splice(i, 1); continue; }
      if (pr.homing && pr.fromPlayer) {
        let best: Enemy | null = null, bd = 180;
        for (const e of this.world.enemies) {
          if (e.dead || pr.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - pr.x, e.y - 6 - pr.y);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const wantA = Math.atan2(best.y - 6 - pr.y, best.x - pr.x);
          const curA = Math.atan2(pr.vy, pr.vx);
          const diff = Math.atan2(Math.sin(wantA - curA), Math.cos(wantA - curA));
          const na = curA + Math.max(-7.5 * dt, Math.min(7.5 * dt, diff));
          const spd = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(na) * spd; pr.vy = Math.sin(na) * spd;
        }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      // Lightweight gem-styled flying trails (distinct embers, sparks, frost glints, poison drops, void & prismatic motes!)
      if (pr.gemStyle && this.particles.length < (this.mobileMode ? 90 : 180) && Math.random() < (this.mobileMode ? 0.3 : 0.55)) {
        const tc =
          pr.gemStyle === 'omni'
            ? ['#f43f5e', '#facc15', '#4ade80', '#38bdf8', '#c084fc'][Math.floor((this.time * 18 + pr.id) % 5)]
            : pr.gemStyle === 'flame' || pr.gemStyle === 'solar_flame' || pr.gemStyle === 'magma'
              ? (Math.random() < 0.5 ? pr.color : (pr.gemAccent || '#fde047'))
              : pr.gemStyle === 'poison'
                ? (Math.random() < 0.55 ? '#4ade80' : '#a3e635')
                : pr.gemStyle === 'spark' || pr.gemStyle === 'spark_arc'
                  ? (Math.random() < 0.5 ? '#e0f2fe' : pr.color)
                  : (pr.gemAccent || pr.color);
        this.particles.push({
          x: pr.x + (Math.random() - 0.5) * 4,
          y: pr.y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * (pr.gemStyle === 'spark' || pr.gemStyle === 'spark_arc' ? 36 : 16),
          vy: (pr.gemStyle === 'flame' || pr.gemStyle === 'solar_flame' ? -20 : pr.gemStyle === 'poison' ? 14 : (Math.random() - 0.5) * 14),
          life: pr.gemStyle === 'flame' || pr.gemStyle === 'solar_flame' ? 0.22 : 0.16,
          maxLife: pr.gemStyle === 'flame' || pr.gemStyle === 'solar_flame' ? 0.22 : 0.16,
          color: tc,
          size: pr.gemStyle === 'magma' || pr.gemStyle === 'void' ? 2.5 : 1.8
        });
      }
      const ttile = this.world.tiles[Math.floor(pr.y / 16) * this.world.width + Math.floor(pr.x / 16)];
      if (ttile === 'cliff') { this.burstParticles(pr.x, pr.y, pr.color, 3); this.projectiles.splice(i, 1); continue; }

      if (pr.visualOnly) {
        for (const e of this.world.enemies) {
          if (e.dead || pr.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - 6 - pr.y) <= e.radius + pr.radius) {
            pr.hitIds.add(e.id);
            this.burstParticles(pr.x, pr.y, pr.color, pr.splashRadius ? 8 : 4);
            if (pr.pierce > 0) { pr.pierce -= 1; continue; }
            this.projectiles.splice(i, 1);
            break;
          }
        }
        continue;
      }

      if (pr.fromPlayer) {
        let hitDone = false;
        // Player projectiles can hunt & kill rats & cows (for a small HP restore; they respawn after 5s!)
        for (const c of this.world.critters) {
          if (c.dead || (c.kind !== 'rat' && c.kind !== 'cow')) continue;
          const hitR = c.kind === 'cow' ? 12 : 8;
          if (Math.hypot(c.x - pr.x, c.y - 4 - pr.y) <= hitR + pr.radius) {
            this.damageCritter(c, pr.damage);
            if (pr.pierce <= 0) { hitDone = true; break; }
          }
        }
        if (hitDone) { this.projectiles.splice(i, 1); continue; }
        for (const e of this.world.enemies) {
          if (e.dead || pr.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - 6 - pr.y) <= e.radius + pr.radius) {
            pr.hitIds.add(e.id);
            const srcSummon = pr.fromSummon ? this.summonUnits.find((u) => u.skillId === pr.summonId) : undefined;
            let hitDmg = pr.damage;
            if (pr.bonusRangeScale && pr.startX !== undefined && pr.startY !== undefined) {
              const dist = Math.hypot(e.x - pr.startX, e.y - pr.startY);
              const bonus = Math.min(1, dist / 190);
              hitDmg = Math.round(pr.damage * (1 + bonus));
              if (bonus > 0.45) this.spawnFloat(e.x, e.y - 24, `LONGSHOT +${Math.round(bonus * 100)}%!`, '#facc15', 1.12);
            }
            this.damageEnemy(e, hitDmg, pr.crit, pr.addFire > 0, pr.addCold, pr.lifeLeech, !!pr.addShock, !!pr.addPoison, srcSummon, pr.sourceSkillId);
            if (pr.splashRadius) {
              this.burstParticles(pr.x, pr.y, pr.color, 8);
              for (const o of this.world.enemies) {
                if (o.dead || o.id === e.id) continue;
                if (Math.hypot(o.x - pr.x, o.y - pr.y) <= pr.splashRadius) {
                  this.damageEnemy(o, Math.round(pr.damage * 0.6), false, pr.addFire > 0, pr.addCold, 0, false, false, undefined, pr.sourceSkillId);
                }
              }
            }
            if (pr.forkLeft > 0) {
              const baseA = Math.atan2(pr.vy, pr.vx);
              for (const off of [-0.45, 0.45]) {
                this.projectiles.push({
                  ...pr, id: this.nextEntityId++, vx: Math.cos(baseA + off) * 230, vy: Math.sin(baseA + off) * 230,
                  life: 0.45, maxLife: 0.45, forkLeft: 0, chainLeft: 0, hitIds: new Set([e.id]), damage: Math.round(pr.damage * 0.78)
                });
              }
              if (pr.pierce > 0) {
              pr.pierce -= 1;
              continue;
            }
            hitDone = true; break;
            }
            if (pr.chainLeft > 0) {
              let next: Enemy | null = null, bd = 125;
              for (const o of this.world.enemies) {
                if (o.dead || pr.hitIds.has(o.id)) continue;
                const d = Math.hypot(o.x - e.x, o.y - e.y);
                if (d < bd) { bd = d; next = o; }
              }
              if (next) {
                const na = Math.atan2(next.y - 6 - pr.y, next.x - pr.x);
                pr.vx = Math.cos(na) * 255; pr.vy = Math.sin(na) * 255; pr.chainLeft -= 1; pr.life = 0.48;
                break;
              }
            }
            if (pr.pierce > 0) {
              pr.pierce -= 1;
              continue;
            }
            hitDone = true; break;
          }
        }
        // PvP projectile hit test against FLAGGED enemy players only!
        if (!hitDone && !pr.fromSummon && this.net.online) {
          for (const rp of this.net.remotePlayers.values()) {
            if (!rp.alive || rp.pvpProtected) continue;
            if (!this.net.isEnemyTarget(rp.id)) continue; // 0 damage unless flagged!
            if (Math.hypot(rp.x - pr.x, rp.y - 6 - pr.y) <= 10 + pr.radius) {
              this.inPvpCombatTimer = 15;
              this.net.broadcastPvpHit(rp.id, Math.round(pr.damage * 0.55));
              rp.hitFlash = 0.14;
              this.burstParticles(rp.x, rp.y - 6, '#ff4d6d', 6);
              this.audio.playHit(pr.crit);
              if (pr.pierce > 0) {
              pr.pierce -= 1;
              continue;
            }
            hitDone = true; break;
            }
          }
        }
        if (hitDone) this.projectiles.splice(i, 1);
      } else {
        // Enemy projectile can hit player OR nearby Ironforge Automata/summons
        let hit = false;
        for (const u of this.summonUnits) {
          if (u.dead) continue;
          if (Math.hypot(u.x - pr.x, u.y - 6 - pr.y) <= 8 + pr.radius) {
            this.damageSummon(u, pr.damage);
            hit = true; break;
          }
        }
        if (!hit && !this.isGuiUntargetable && !pr.hitIds.has(-1) && Math.hypot(this.player.x - pr.x, this.player.y - 6 - pr.y) <= 6 + pr.radius) {
          pr.hitIds.add(-1);
          this.damagePlayer(pr.damage);
          if (pr.affliction) this.applyPlayerAffliction(pr.affliction);
          hit = true;
        }
        // Visual impact on remote players (peers simulate damage from boss_attack_fx directly — no double hit!)
        const isAoEOrb = pr.kind === 'spore' || pr.kind === 'void_orb';
        if (this.net.online && (!hit || isAoEOrb)) {
          for (const rp of this.net.remotePlayers.values()) {
            if (!rp.alive || rp.pvpProtected) continue;
            const rKey = this.remoteHitKey(rp.id);
            if (pr.hitIds.has(rKey)) continue;
            if (Math.hypot(rp.x - pr.x, rp.y - 6 - pr.y) <= (isAoEOrb ? 12 : 8) + pr.radius) {
              pr.hitIds.add(rKey);
              rp.hitFlash = 0.16;
              this.burstParticles(rp.x, rp.y - 6, pr.color, 5);
              if (!isAoEOrb) { hit = true; break; }
            }
          }
        }
        if (hit && !isAoEOrb) this.projectiles.splice(i, 1);
      }
    }

    // Telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.timer += dt;
      if (tg.timer >= tg.duration) {
        if (tg.visualOnly) {
          this.burstParticles(tg.x, tg.y, tg.color, 14);
          this.telegraphs.splice(i, 1);
          continue;
        }
        if (tg.kind === 'rain_arrows') {
          this.burstParticles(tg.x, tg.y, tg.color, 18); this.addShake(0.12, 2); this.audio.playHit(true);
          for (const e of this.world.enemies) {
            if (!e.dead && Math.hypot(e.x - tg.x, e.y - tg.y) <= tg.radius) {
              this.damageEnemy(e, tg.damage, Math.random() < 0.25, tg.color === '#ff8b3d', false, 0, false, false, undefined, tg.sourceSkillId);
            }
          }
        } else if (tg.kind === 'boss_nova' || tg.kind === 'meteor' || tg.kind === 'void_beam' || tg.kind === 'shrine_ring' || tg.kind === 'red_moon_lethal') {
          this.burstParticles(tg.x, tg.y, tg.color, tg.kind === 'red_moon_lethal' ? 28 : tg.kind === 'void_beam' ? 24 : 20);
          this.addShake(tg.kind === 'red_moon_lethal' ? 0.28 : 0.18, tg.kind === 'red_moon_lethal' ? 4.2 : 3.0);
          if (tg.damage > 0 && !this.isGuiUntargetable && Math.hypot(this.player.x - tg.x, this.player.y - tg.y) <= tg.radius) {
            this.damagePlayer(tg.damage);
            if (tg.affliction) this.applyPlayerAffliction(tg.affliction);
          }
          // Visual hit flash on remote players (each peer takes damage directly from boss_attack_fx — no double hit!)
          if (tg.damage > 0 && this.net.online) {
            for (const rp of this.net.remotePlayers.values()) {
              if (!rp.alive || rp.pvpProtected) continue;
              if (Math.hypot(rp.x - tg.x, rp.y - tg.y) <= tg.radius) {
                rp.hitFlash = 0.16;
                this.burstParticles(rp.x, rp.y - 6, tg.color, 6);
              }
            }
          }
        }
        this.telegraphs.splice(i, 1);
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt; ft.y += ft.vy * dt; ft.vy *= 0.94;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Ground Loot physics + Auto-Magnet Pull (skips exact duplicates already in inventory!)
    this.hoveredLoot = null;
    let bestHoverD = 18;
    for (let i = this.groundLoot.length - 1; i >= 0; i--) {
      const l = this.groundLoot[i];
      l.life -= dt;
      if (l.life <= 0) { this.groundLoot.splice(i, 1); continue; }
      if (l.z > 0 || l.vz > 0) {
        l.vz -= 240 * dt; l.z += l.vz * dt; l.x += l.vx * dt; l.y += l.vy * dt;
        if (l.z <= 0) { l.z = 0; l.vz = 0; l.vx = 0; l.vy = 0; }
      } else {
        l.landedTimer = (l.landedTimer ?? 0) + dt;
        if (l.kind === 'item' && l.item) l.isDuplicate = this.isExactDuplicateInInventory(l.item);
        const elig = this.canPickupLoot(l);
        const pd = Math.hypot(l.x - this.player.x, l.y - this.player.y);
        const canMagnet = l.landedTimer > 0.35 && !l.isDuplicate && elig.ok && !l.worldDropId;
        if (canMagnet && pd < 240) {
          l.magnetActive = true;
          const ang = Math.atan2(this.player.y - l.y, this.player.x - l.x);
          const pullSpd = 210 + (1 - Math.min(1, pd / 240)) * 180;
          l.x += Math.cos(ang) * pullSpd * dt;
          l.y += Math.sin(ang) * pullSpd * dt;
          if (pd < 18) { this.pickupLoot(l); continue; }
        } else if (l.kind === 'hp_globe' || l.kind === 'mana_globe') {
          if (pd < 22) { this.pickupLoot(l); continue; }
        }
      }
      if (l.kind !== 'hp_globe' && l.kind !== 'mana_globe') {
        const md = Math.hypot(l.x - this.mouse.wx, l.y - 6 - this.mouse.wy);
        if (md < bestHoverD) { bestHoverD = md; this.hoveredLoot = l; }
      }
    }

    // Cursed Dread Ambush Zones & fear vignette timer
    if (this.dreadPulseTimer > 0) this.dreadPulseTimer = Math.max(0, this.dreadPulseTimer - dt);
    if (this.world.dreadZones && !this.isGuiUntargetable) {
      for (const z of this.world.dreadZones) {
        if (z.triggered) continue;
        if (Math.abs(z.x - this.player.x) < z.radius && Math.abs(z.y - this.player.y) < z.radius) {
          if (Math.hypot(z.x - this.player.x, z.y - this.player.y) <= z.radius) {
            this.triggerDreadAmbush(z);
          }
        }
      }
    }

    // Lethal World Hazards (Blood-Eye Totems, Abyssal Maws, Cursed Mirrors, Soul Gallows, Void Fissures)
    this.updateWorldHazards(dt);
    // Wilderness Jumpscare Ambient Horror Director
    this.updateWildernessJumpscareSystem(dt);

    // Update Enemies (spatially culled + authoritative live sync across 1–8 players!)
    this.activeBoss = null;
    const syncActive = this.net.online && !this.soloServerMode && this.net.remotePlayers.size > 0;
    const enemyBatch: EnemyBatchSyncTuple[] = [];
    this.enemyBatchTimer += dt;
    const shouldSendBatch = syncActive && this.enemyBatchTimer >= 0.1;

    const aiFrameIdx = Math.floor(this.time * 60);
    for (const e of this.world.enemies) {
      if (e.dead || e.dormant) continue;
      if (Math.abs(this.player.x - e.x) > 560 || Math.abs(this.player.y - e.y) > 560) continue;
      const dSqFast = (this.player.x - e.x) * (this.player.x - e.x) + (this.player.y - e.y) * (this.player.y - e.y);
      // Distance-based AI simulation throttling for far non-boss wildlife/packs (> 390px) to save CPU in crowded maps!
      if (dSqFast > 152100 && e.behavior !== 'boss' && e.rarity === 'normal' && ((e.id + aiFrameIdx) % 3 !== 0)) {
        continue;
      }
      e.animTimer += dt * 4;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.chillTimer = Math.max(0, e.chillTimer - dt);
      e.shockTimer = Math.max(0, e.shockTimer - dt);
      if (e.vulnerableTimer && e.vulnerableTimer > 0) e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
      if (e.attackAnim && e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 2.4);
      if (e.specialAnim && e.specialAnim > 0) e.specialAnim = Math.max(0, e.specialAnim - dt * 1.4);

      const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if ((e.rarity === 'elite_boss' || e.rarity === 'miniboss') && d < 250 && !(e.stealthCloak && !e.ghostAlerted)) {
        if (!this.activeBoss || e.rarity === 'elite_boss') this.activeBoss = e;
      }

      const isAuth = !syncActive || this.isEnemyAuthority(e);
      if (!isAuth) {
        // Non-authoritative peer: smoothly interpolate toward authoritative host position!
        const tx = e.netTargetX ?? e.x;
        const ty = e.netTargetY ?? e.y;
        const k = Math.min(1, dt * 12);
        e.vx = (tx - e.x) * k / Math.max(0.008, dt);
        e.vy = (ty - e.y) * k / Math.max(0.008, dt);
        e.x += (tx - e.x) * k;
        e.y += (ty - e.y) * k;
        continue;
      }

      if (e.igniteTimer > 0) {
        e.igniteTimer -= dt; e.hp -= e.igniteDps * dt;
        if (Math.random() < 0.14) this.burstParticles(e.x, e.y - 8, '#ff7e30', 1);
        if (e.hp <= 0) { this.killEnemy(e); continue; }
      }
      if (e.poisonTimer && e.poisonTimer > 0) {
        e.poisonTimer -= dt; e.hp -= (e.poisonDps ?? 0) * dt;
        if (Math.random() < 0.1) this.burstParticles(e.x, e.y - 6, '#50e888', 1);
        if (e.hp <= 0) { this.killEnemy(e); continue; }
      }

      if (d > 420 && !syncActive) continue;
      if (e.stealthCloak && !e.ghostAlerted && !this.isGuiUntargetable && !this.hasBuff('invis') && d < 125) {
        e.ghostAlerted = true;
        e.aggroRange = 285;
        this.audio.playHorrorShriek();
        this.triggerJumpscare('shadow_wraith', 'BEHIND YOU!', 480);
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 2.8);
        this.burstParticles(e.x, e.y - 8, '#a855f7', 18);
        this.spawnFloat(e.x, e.y - 24, '☠ SHADOW AMBUSH!', '#f43f5e', 1.15);
      }
      // OP Wilderness Threat Special Behaviors (Skinwalker, Wendigo, Weeping Statue, Night-Crawler, Doppelgänger!)
      if (e.opThreatKind === 'skinwalker' && e.disguised) {
        if (!this.isGuiUntargetable && !this.hasBuff('invis') && d < 95) {
          e.disguised = false;
          e.ghostAlerted = true;
          this.triggerJumpscare('skull_maw', 'IT WAS NOT AN ANIMAL!', 580);
          this.burstParticles(e.x, e.y - 10, '#ef4444', 22);
          this.spawnFloat(e.x, e.y - 30, '☠ HOLLOW SKINWALKER!', '#ff1f44', 1.25);
        } else {
          // Innocent-looking critter wander until player approaches
          e.aiStateTimer -= dt;
          if (e.aiStateTimer <= 0) {
            e.aiStateTimer = 2.2 + Math.random() * 2;
            const wa = Math.random() * Math.PI * 2;
            e.vx = Math.cos(wa) * 18; e.vy = Math.sin(wa) * 18;
            e.facing = e.vx < 0 ? -1 : 1;
          }
          const wr = this.resolveSolidMove(e.x, e.y, e.vx * dt, e.vy * dt, 5);
          e.x = wr.x; e.y = wr.y;
          continue;
        }
      }
      if (e.opThreatKind === 'night_crawler' && e.burrowed) {
        if (!this.isGuiUntargetable && !this.hasBuff('invis') && d < 90) {
          e.burrowed = false;
          e.ghostAlerted = true;
          this.audio.playMawSnap();
          this.triggerJumpscare('shadow_wraith', 'FROM BENEATH THE EARTH!', 560);
          this.burstParticles(e.x, e.y - 6, '#ef4444', 24);
          this.spawnFloat(e.x, e.y - 30, '☠ NIGHT-CRAWLER!', '#ef4444', 1.25);
          for (let k = 0; k < 10; k++) {
            const ba = (k / 10) * Math.PI * 2;
            this.projectiles.push({
              id: this.nextEntityId++, fromPlayer: false, kind: 'spore',
              x: e.x, y: e.y - 6, vx: Math.cos(ba) * 125, vy: Math.sin(ba) * 125,
              damage: Math.round(e.damage * 0.72), crit: false, life: 1.9, maxLife: 1.9, radius: 4, color: '#ef4444',
              hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
              affliction: { kind: 'poison', duration: 5.5, poisonDps: Math.max(5, Math.round(this.player.maxHp * 0.05)) }
            });
          }
        } else {
          continue;
        }
      }
      if (e.opThreatKind === 'weeping_statue') {
        const pLookAng = this.mobileMode
          ? this.mobileAimAngle
          : Math.atan2(this.mouse.wy - this.player.y, this.mouse.wx - this.player.x);
        const angToStatue = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        const lookDiff = Math.abs(Math.atan2(Math.sin(pLookAng - angToStatue), Math.cos(pLookAng - angToStatue)));
        const wasFrozen = !!e.frozenByGaze;
        e.frozenByGaze = lookDiff < 1.15 && d < 320;
        if (e.frozenByGaze) continue;
        if (wasFrozen && d < 280) {
          e.ghostAlerted = true;
          this.audio.playStatueScrape();
          this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 2.2);
        }
      }
      if (e.opThreatKind === 'wendigo' && !e.ghostAlerted && d < 260 && !this.isGuiUntargetable && !this.hasBuff('invis')) {
        e.ghostAlerted = true;
        this.audio.playWhisperStalker();
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.0);
        this.spawnFloat(e.x, e.y - 34, '☠ STARVING WENDIGO!', '#ef4444', 1.2);
      }
      if ((e.rarity === 'elite_boss' || e.rarity === 'miniboss') && d < 250 && !(e.stealthCloak && !e.ghostAlerted)) {
        if (!this.activeBoss || e.rarity === 'elite_boss') this.activeBoss = e;
      }

      const spd = e.speed * (e.chillTimer > 0 ? 0.65 : 1);
      e.attackTimer = Math.max(0, e.attackTimer - dt);

      // Red Moon Event: Empowered existing bosses & night threats gain a dodgeable lethal attack!
      if (this.redMoonActive && e.redMoonEmpowered && !e.isRedMoonOnly && d < 255 && !this.hasBuff('invis') && !this.isGuiUntargetable) {
        e.redMoonLethalCd = (e.redMoonLethalCd ?? 6.5) - dt;
        if (e.redMoonLethalCd <= 0) {
          const isBig = e.rarity === 'elite_boss' || e.isUltraMythical || e.chestBoss;
          e.redMoonLethalCd = isBig ? 5.8 + Math.random() * 2.2 : 7.0 + Math.random() * 2.5;
          this.audio.playLethalTelegraphWarn();
          this.spawnFloat(e.x, e.y - 26, '☠ RED MOON LETHAL!', '#ff1744', 1.15);
          if (isBig) {
            const perp = Math.atan2(this.player.y - e.y, this.player.x - e.x) + Math.PI * 0.5;
            for (const s of [-1, 1]) {
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'red_moon_lethal',
                x: this.player.x + Math.cos(perp) * s * 44,
                y: this.player.y + Math.sin(perp) * s * 44,
                radius: 52, timer: 0, duration: 1.5, color: '#ff1744',
                damage: Math.max(Math.round(e.damage * 2.1), Math.round(this.player.maxHp * 0.48)),
                fromPlayer: false, affliction: { kind: 'no_healing', duration: 4.0 }
              });
            }
          } else {
            this.telegraphs.push({
              id: this.nextEntityId++, kind: 'red_moon_lethal', x: this.player.x, y: this.player.y,
              radius: 44, timer: 0, duration: 1.4, color: '#ff1744',
              damage: Math.max(Math.round(e.damage * 2.0), Math.round(this.player.maxHp * 0.42)),
              fromPlayer: false, affliction: { kind: 'blindness', duration: 2.5 }
            });
          }
        }
      }

      const bossCtx = e.behavior === 'boss' && !this.hasBuff('invis') ? this.getBossCombatTargets(e) : null;
      const bossActive = !!(bossCtx && bossCtx.primary);

      const isGroundOnly = e.behavior === 'melee' || e.behavior === 'hop' || e.behavior === 'charge';
      const nearestTgt = bossActive ? null : this.getNearestEnemyTarget(e, isGroundOnly);
      const tgtX = bossActive ? bossCtx!.primary!.x : nearestTgt ? nearestTgt.x : this.player.x;
      const tgtY = bossActive ? bossCtx!.primary!.y : nearestTgt ? nearestTgt.y : this.player.y;
      const prevEnemyProjLen = this.projectiles.length;
      const prevEnemyTeleLen = this.telegraphs.length;
      if (bossActive || nearestTgt) {
        const ang = Math.atan2(tgtY - e.y, tgtX - e.x);
        const effD = bossActive ? bossCtx!.primary!.dist : nearestTgt!.dist;
        e.facing = Math.cos(ang) < 0 ? -1 : 1;
        e.lookAngle = ang;

        if (e.behavior === 'ranged' || e.behavior === 'caster') {
          if (d < 62) {
            const res = this.resolveSolidMove(e.x, e.y, -Math.cos(ang) * spd * 0.8 * dt, -Math.sin(ang) * spd * 0.8 * dt, e.radius * 0.6);
            e.x = res.x; e.y = res.y;
          } else if (d > e.attackRange) {
            const res = this.resolveSolidMove(e.x, e.y, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt, e.radius * 0.6);
            e.x = res.x; e.y = res.y;
          }
          if (d <= e.attackRange + 25 && e.attackTimer <= 0) {
            e.attackTimer = e.attackCooldown;
            this.projectiles.push({
              id: this.nextEntityId++, fromPlayer: false, kind: 'enemy_bolt',
              x: e.x, y: e.y - 6, vx: Math.cos(ang) * 125, vy: Math.sin(ang) * 125,
              damage: e.damage, crit: false, life: 1.9, maxLife: 1.9, radius: 3,
              color: e.behavior === 'caster' ? '#a878ff' : '#ffae66',
              hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0
            });
          }
        } else if (e.behavior === 'boss' && bossCtx && bossCtx.primary) {
          const isVoidBoss = this.world.id === 'void_sanctum' || e.archetype === 'boss_azathul';
          const isElite = e.rarity === 'elite_boss';
          const enraged = e.hp < e.maxHp * 0.5;
          const ironRage = e.isUltraMythical && e.ultraPassives?.includes('juggernaut_hide') && enraged ? 1.35 : 1;
          const bossSpd = spd * (enraged ? 1.21 : 1) * ironRage;
          if (e.isUltraMythical) this.updateUltraBossPassives(e, dt, d);
          const focus = bossCtx.primary;
          const focusDist = focus.dist;
          const activeFighters = bossCtx.targets.filter((t) => t.dist <= 300);
          const focusList = bossCtx.isEqualRange ? bossCtx.tied : [focus];

          if (focusDist > e.attackRange + 14) {
            const res = this.resolveSolidMove(e.x, e.y, Math.cos(ang) * bossSpd * dt, Math.sin(ang) * bossSpd * dt, e.radius * 0.6);
            e.x = res.x; e.y = res.y;
          } else if (e.attackTimer <= 0) {
            e.attackTimer = e.attackCooldown * (enraged ? 0.8 : 1);
            if (e.isUltraMythical && e.ultraPassives?.includes('soul_siphon')) {
              e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.025));
            }
            if (bossCtx.isEqualRange) {
              // 2+ players at equal range: simultaneous randomized dual strike hitting BOTH!
              for (const t of bossCtx.targets) {
                if (bossCtx.tied.includes(t) || t.dist <= e.attackRange + 26) {
                  const aff = Math.random() < 0.495 ? this.pickBossMeleeAffliction(e) : undefined;
                  this.applyBossHitToTarget(t, e.name, e.damage, bossCtx.isAuthority, aff);
                }
              }
              this.spawnFloat(e.x, e.y - 26, 'DUAL STRIKE!', '#fb7185', 1.15);
            } else {
              const aff = Math.random() < 0.495 ? this.pickBossMeleeAffliction(e) : undefined;
              this.applyBossHitToTarget(focus, e.name, e.damage, bossCtx.isAuthority, aff);
            }
          }
          e.bossPhaseTimer = (e.bossPhaseTimer ?? 3.5) - dt;
          if (e.bossPhaseTimer <= 0) {
            const isUltra = !!e.isUltraMythical;
            e.specialAnim = 1.0;
            const maxPatterns = isUltra ? 12 : isVoidBoss ? 8 : isElite ? (e.hp < e.maxHp * 0.75 ? 8 : 7) : 6;
            const baseCd = isUltra ? 2.55 : isVoidBoss ? 3.08 : isElite ? 3.41 : 4.51;
            e.bossPhaseTimer = baseCd * (enraged ? 0.78 : 1);
            e.bossPattern = ((e.bossPattern ?? 0) + 1) % maxPatterns;
            this.audio.playBossRoar();
            const bCol = isUltra ? (ULTRA_BOSS_CATALOG[e.ultraBossId ?? 'blob_annihilation'].accentColor) : e.archetype === 'boss_ignis' ? '#ff6a26' : e.archetype === 'boss_malakor' || e.archetype === 'boss_azathul' ? '#d978ff' : '#7ae868';
            const poisonDps = Math.max(3, Math.round(e.damage * 0.215));

            if (isUltra && e.ultraActives?.length && (e.bossPattern % 2 === 1)) {
              const techIdx = Math.floor(e.bossPattern / 2) % e.ultraActives.length;
              this.executeUltraBossActiveTechnique(e, e.ultraActives[techIdx], focus, focusList, activeFighters, poisonDps);
            } else if (isVoidBoss && !isUltra && (e.bossPattern === 6 || e.bossPattern === 7)) {
              // Void Boss Exclusive Signature Mechanics: Gravitational Singularity Pull & Rotating Spatial Rift Cross!
              if (e.bossPattern === 6) {
                this.skillVfx.spawnSkillImpact(focus.x, focus.y, 0, 'cursed_captain', 86, true, 'void_rift');
                this.spawnFloat(e.x, e.y - 38, '✦ GRAVITY SINGULARITY!', '#d946ef', 1.2);
                this.groundZones.push({
                  id: this.nextEntityId++, kind: 'gravity', x: focus.x, y: focus.y,
                  radius: 82, life: 3.2, maxLife: 3.2, tickTimer: 0.25,
                  color: '#a855f7', accent: '#f0abfc', damage: 0, pullStrength: 34
                });
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'void_beam', x: focus.x, y: focus.y,
                  radius: 62, timer: 0, duration: 1.25, color: '#e879f9',
                  damage: Math.round(e.damage * 1.22), fromPlayer: false,
                  affliction: { kind: 'dizziness', duration: 2.5 }
                });
              } else {
                const rotBase = this.time * 0.9;
                this.spawnFloat(e.x, e.y - 38, '✦ SPATIAL RIFT CROSS!', '#c084fc', 1.2);
                for (let arm = 0; arm < 4; arm++) {
                  const a = rotBase + (arm * Math.PI) / 2;
                  for (let step = 1; step <= 4; step++) {
                    this.telegraphs.push({
                      id: this.nextEntityId++, kind: 'void_beam',
                      x: e.x + Math.cos(a) * step * 38, y: e.y + Math.sin(a) * step * 38,
                      radius: 24, timer: 0, duration: 0.85 + step * 0.12, color: '#c084fc',
                      damage: Math.round(e.damage * 1.15), fromPlayer: false
                    });
                  }
                }
                e.vulnerableTimer = Math.max(e.vulnerableTimer ?? 0, 1.3);
              }
            } else if (e.bossPattern >= 8 && isUltra) {
              // 4 Exclusive Ultra Mythical Boss Patterns (2× Void Boss Power!)
              const ubDef = ULTRA_BOSS_CATALOG[e.ultraBossId ?? 'blob_annihilation'];
              if (e.bossPattern === 8) {
                for (let k = 0; k < 12; k++) {
                  const a = (k / 12) * Math.PI * 2 + this.time;
                  this.projectiles.push({
                    id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
                    x: e.x, y: e.y - 8, vx: Math.cos(a) * 145, vy: Math.sin(a) * 145,
                    damage: Math.round(e.damage * 0.95), crit: false, life: 2.5, maxLife: 2.5, radius: 5.5, color: ubDef.accentColor,
                    hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
                    affliction: { kind: ubDef.signatureAffliction, duration: 3.5, poisonDps }
                  });
                }
                this.spawnFloat(e.x, e.y - 36, '☠ MYTHICAL STARBURST!', ubDef.accentColor, 1.25);
              } else if (e.bossPattern === 9) {
                for (let m = 0; m < 5; m++) {
                  const tgt = activeFighters.length > 0 ? activeFighters[m % activeFighters.length] : focus;
                  this.telegraphs.push({
                    id: this.nextEntityId++, kind: 'meteor',
                    x: tgt.x + (Math.random() - 0.5) * 95, y: tgt.y + (Math.random() - 0.5) * 95,
                    radius: 42, timer: 0, duration: 0.72 + m * 0.14, color: '#ff3d00',
                    damage: Math.round(e.damage * 1.25), fromPlayer: false,
                    affliction: { kind: 'no_healing', duration: 4.5 }
                  });
                }
                this.spawnFloat(e.x, e.y - 36, '☠ APOCALYPSE CASCADE!', '#ff6d00', 1.25);
              } else if (e.bossPattern === 10) {
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y,
                  radius: 118, timer: 0, duration: 1.05, color: ubDef.primaryColor,
                  damage: Math.round(e.damage * 1.35), fromPlayer: false,
                  affliction: { kind: 'silenced', duration: 2.0 }
                });
                this.spawnFloat(e.x, e.y - 36, '☠ CATACLYSM RING!', '#facc15', 1.25);
              } else {
                const rot = this.time * 1.3;
                for (let arm = 0; arm < 8; arm++) {
                  const a = rot + (arm * Math.PI * 2) / 8;
                  for (let step = 1; step <= 4; step++) {
                    this.telegraphs.push({
                      id: this.nextEntityId++, kind: 'void_beam',
                      x: e.x + Math.cos(a) * step * 42, y: e.y + Math.sin(a) * step * 42,
                      radius: 26, timer: 0, duration: 0.65 + step * 0.14, color: '#ff4fd8',
                      damage: Math.round(e.damage * 1.28), fromPlayer: false,
                      affliction: { kind: ubDef.signatureAffliction, duration: 3.0, poisonDps }
                    });
                  }
                }
                this.spawnFloat(e.x, e.y - 36, '☠ OBLIVION CROSS!', '#ff4fd8', 1.25);
              }
            } else if (e.bossPattern === 0) {
              // 0: Spiral Venom / Frost Barrage (hits all players in 360° AoE path!)
              const cnt = isVoidBoss ? 16 : isElite ? 12 : 7;
              const aff: PlayerAfflictionPayload = e.archetype === 'boss_malakor'
                ? { kind: 'slowness', duration: 4.0 }
                : { kind: 'poison', duration: 5.5, poisonDps };
              const col = aff.kind === 'poison' ? '#4ade80' : '#7dd3fc';
              for (let k = 0; k < cnt; k++) {
                const a = (k / cnt) * Math.PI * 2 + this.time * 1.3;
                this.projectiles.push({
                  id: this.nextEntityId++, fromPlayer: false, kind: 'spore',
                  x: e.x, y: e.y - 8, vx: Math.cos(a) * (enraged ? 108 : 88), vy: Math.sin(a) * (enraged ? 108 : 88),
                  damage: Math.round(e.damage * 0.765), crit: false, life: 2.3, maxLife: 2.3, radius: 4.5, color: col,
                  hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
                  affliction: aff
                });
              }
              this.spawnFloat(e.x, e.y - 24, aff.kind === 'poison' ? 'VENOM SPIRAL!' : 'FROST BARRAGE!', col, 1.05);
            } else if (e.bossPattern === 1) {
              // 1: Shadow-Shroud Blindness Nova on EVERY player in focusList (+ boss center)
              const r = isVoidBoss ? 52 : isElite ? 43 : 34;
              const spots: [number, number][] = [[e.x, e.y]];
              for (const ft of focusList) spots.push([ft.x, ft.y]);
              for (const [tx, ty] of spots) {
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'boss_nova', x: tx, y: ty,
                  radius: r, timer: 0, duration: enraged ? 0.9 : 1.08, color: '#94a3b8',
                  damage: Math.round(e.damage * 1.125), fromPlayer: false,
                  affliction: { kind: 'blindness', duration: 3.5 }
                });
              }
              this.spawnFloat(e.x, e.y - 24, bossCtx.isEqualRange ? 'DUAL SHADOW SHROUD!' : 'SHADOW SHROUD!', '#cbd5e1', 1.05);
            } else if (e.bossPattern === 2) {
              // 2: Toxic Meteor Storm distributed across ALL active fighters!
              const mCount = isVoidBoss ? 6 : isElite ? 4 : 3;
              for (let m = 0; m < mCount; m++) {
                const tgt = activeFighters.length > 0 ? activeFighters[m % activeFighters.length] : focus;
                const leadX = tgt.vx * 0.35;
                const leadY = tgt.vy * 0.35;
                const aff: PlayerAfflictionPayload = m % 2 === 0
                  ? { kind: 'nausea', duration: 4.0 }
                  : { kind: 'slowness', duration: 4.0 };
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'meteor',
                  x: tgt.x + leadX + (Math.random() - 0.5) * 110,
                  y: tgt.y + leadY + (Math.random() - 0.5) * 110,
                  radius: 27, timer: 0, duration: 0.88 + m * 0.17, color: aff.kind === 'nausea' ? '#86efac' : '#7dd3fc',
                  damage: Math.round(e.damage * 1.1), fromPlayer: false,
                  affliction: aff
                });
              }
              this.spawnFloat(e.x, e.y - 24, 'PLAGUE METEORS!', '#86efac', 1.05);
            } else if (e.bossPattern === 3) {
              // 3: Arcane Suppression Pulse (2.0s Silence on focusList / both tied players!)
              for (const ft of focusList) {
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'void_beam', x: ft.x, y: ft.y,
                  radius: isVoidBoss ? 50 : 40, timer: 0, duration: enraged ? 0.86 : 1.01, color: '#e879f9',
                  damage: Math.round(e.damage * 1.035), fromPlayer: false,
                  affliction: { kind: 'silenced', duration: 2.0 }
                });
              }
              this.spawnFloat(e.x, e.y - 24, bossCtx.isEqualRange ? 'DUAL SILENCE!' : 'SILENCE PULSE!', '#e879f9', 1.1);
            } else if (e.bossPattern === 4) {
              // 4: Hemomancy Curse Wave aimed at EVERY player in focusList (both if tied!)
              const cnt = isVoidBoss ? 8 : isElite ? 6 : 4;
              for (const ft of focusList) {
                const baseA = Math.atan2(ft.y - e.y, ft.x - e.x);
                for (let k = 0; k < cnt; k++) {
                  const a = baseA + (k - (cnt - 1) / 2) * 0.2;
                  this.projectiles.push({
                    id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
                    x: e.x, y: e.y - 8, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130,
                    damage: Math.round(e.damage * 0.855), crit: false, life: 2.0, maxLife: 2.0, radius: 5, color: '#fb7185',
                    hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
                    affliction: { kind: 'no_healing', duration: 5.0 }
                  });
                }
              }
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y,
                radius: 43, timer: 0, duration: 0.99, color: '#fb7185',
                damage: Math.round(e.damage * 1.08), fromPlayer: false,
                affliction: { kind: 'no_healing', duration: 5.0 }
              });
              this.spawnFloat(e.x, e.y - 24, 'CURSE: NO HEAL!', '#fb7185', 1.05);
            } else if (e.bossPattern === 5) {
              // 5: Phantom Blink Ambush & Concussive Slam (hits all players in slam AoE, dual slam if tied!)
              this.burstParticles(e.x, e.y - 6, bCol, 14);
              const bAng = Math.random() * Math.PI * 2;
              const tx = focus.x + Math.cos(bAng) * 34;
              const ty = focus.y + Math.sin(bAng) * 34;
              if (isTileWalkable(this.world, Math.floor(tx / 16), Math.floor(ty / 16))) {
                e.x = tx; e.y = ty;
              }
              this.burstParticles(e.x, e.y - 6, '#fde047', 16);
              for (const ft of focusList) {
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'boss_nova', x: ft.x, y: ft.y,
                  radius: isVoidBoss ? 45 : 36, timer: 0, duration: 0.88, color: '#fde047',
                  damage: Math.round(e.damage * 1.215), fromPlayer: false,
                  affliction: { kind: 'dizziness', duration: 3.0 }
                });
              }
              this.spawnFloat(e.x, e.y - 24, bossCtx.isEqualRange ? 'DUAL SLAM!' : 'PHANTOM SLAM!', '#fde047', 1.1);
            } else if (e.bossPattern === 6) {
              // 6: Sweeping Void Laser Cross (4-arm Elite / 8-arm Void Boss!)
              const arms = isVoidBoss ? 8 : 4;
              const rot = this.time;
              for (let arm = 0; arm < arms; arm++) {
                const a = rot + (arm * Math.PI * 2) / arms;
                for (let step = 1; step <= 4; step++) {
                  const rx = e.x + Math.cos(a) * step * 36;
                  const ry = e.y + Math.sin(a) * step * 36;
                  this.telegraphs.push({
                    id: this.nextEntityId++, kind: 'void_beam', x: rx, y: ry,
                    radius: 20, timer: 0, duration: 0.72 + step * 0.17, color: '#c084fc',
                    damage: Math.round(e.damage * 1.15), fromPlayer: false,
                    affliction: step % 2 === 0
                      ? { kind: 'silenced', duration: 2.0 }
                      : { kind: 'blindness', duration: 3.5 }
                  });
                }
              }
              this.spawnFloat(e.x, e.y - 24, isVoidBoss ? 'VOID OCTA-BEAM!' : 'VOID CROSS!', '#c084fc', 1.15);
            } else {
              // 7: Dread Reinforcement Summon (Elite & Void Bosses when <75% HP)
              const nearAdds = this.world.enemies.filter((o) => !o.dead && o.id !== e.id && Math.hypot(o.x - e.x, o.y - e.y) < 280).length;
              if (nearAdds < 6) {
                const addCnt = isVoidBoss ? 3 : 2;
                const tid = e.territory;
                const tDef = TERRITORIES[tid];
                const spawnedBossAdds: Enemy[] = [];
                for (let i = 0; i < addCnt; i++) {
                  const a = (i / addCnt) * Math.PI * 2 + Math.random();
                  const sx = e.x + Math.cos(a) * 44;
                  const sy = e.y + Math.sin(a) * 44;
                  const arch = isVoidBoss ? 'void_stalker' : (tDef.enemies[i % tDef.enemies.length] ?? 'skeleton');
                  const bAdd: Enemy = {
                    id: this.genSharedEnemyId(), archetype: arch, dynamicSpawn: true,
                    name: isVoidBoss ? 'Void Acolyte' : 'Boss Guard',
                    level: Math.max(1, e.level - 1), rarity: 'magic',
                    mods: i === 0 ? ['Nightmare', 'Volatile'] : ['Stalker'],
                    territory: tid, x: sx, y: sy, vx: 0, vy: 0, homeX: sx, homeY: sy,
                    hp: Math.round(e.maxHp * 0.125), maxHp: Math.round(e.maxHp * 0.125),
                    damage: Math.round(e.damage * 0.495), speed: 62, radius: 8,
                    aggroRange: 260, attackRange: 18, attackCooldown: 1.0, attackTimer: 0.4,
                    behavior: 'charge', animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0,
                    igniteDps: 0, shockTimer: 0, facing: 1, aiStateTimer: 0
                  };
                  this.world.enemies.push(bAdd);
                  spawnedBossAdds.push(bAdd);
                }
                if (this.net.online && !this.soloServerMode) {
                  this.net.broadcastWorldEvent({
                    kind: 'dynamic_enemies', fromId: this.net.userId,
                    enemies: spawnedBossAdds.map((a) => this.serializeDynamicEnemy(a))
                  });
                }
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'shrine_ring', x: e.x, y: e.y,
                  radius: 52, timer: 0, duration: 0.7, color: '#a855f7', damage: 0, fromPlayer: false
                });
                this.spawnFloat(e.x, e.y - 24, 'REINFORCEMENTS!', '#a855f7', 1.15);
              }
            }
          }
        } else if (e.behavior === 'ghost') {
          const maxX = this.world.width * 16 - 24;
          const maxY = this.world.height * 16 - 24;
          if (!e.ghostAlerted) {
            e.ghostAlerted = true;
            if (this.getDayNightState().isNight && d < 120) {
              this.triggerJumpscare('shadow_wraith', 'LURKING IN THE NIGHT!', 540);
            } else if (e.ghostVariant === 'reaper') {
              this.audio.playReaperToll();
              this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.6);
              this.onToast('☠ A GRIM REAPER HAS FOUND YOU!', 'unique');
            } else {
              this.audio.playGhostWail();
              this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 2.0);
              this.spawnFloat(e.x, e.y - 24, e.ghostVariant === 'banshee' ? 'WAILING BANSHEE!' : 'PALE PHANTOM!', '#67e8f9', 1.05);
            }
          }
          if (Math.random() < 0.22) {
            const pCol = e.isRedMoonOnly ? '#ff1744' : e.ghostVariant === 'reaper' ? '#ef4444' : e.ghostVariant === 'banshee' ? '#c084fc' : '#67e8f9';
            this.burstParticles(e.x, e.y - 8, pCol, 1);
          }
          e.phaseTimer = (e.phaseTimer ?? 2.0) - dt;

          if (e.ghostVariant === 'crimson_stalker') {
            // Fast lunging crimson assassin with dodgeable lethal ambush strike!
            e.x = Math.max(24, Math.min(maxX, e.x + Math.cos(ang) * spd * 1.24 * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + Math.sin(ang) * spd * 1.24 * dt));
            if (e.phaseTimer <= 0 && d < 185) {
              e.phaseTimer = 3.2;
              this.audio.playLethalTelegraphWarn();
              this.spawnFloat(e.x, e.y - 26, '☠ ECLIPSE REND!', '#ff1744', 1.15);
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'red_moon_lethal', x: this.player.x, y: this.player.y,
                radius: 46, timer: 0, duration: 1.4, color: '#ff1744',
                damage: Math.max(Math.round(e.damage * 2.2), Math.round(this.player.maxHp * 0.45)),
                fromPlayer: false, affliction: { kind: 'no_healing', duration: 3.5 }
              });
            }
            if (d <= e.attackRange && e.attackTimer <= 0) {
              e.attackTimer = e.attackCooldown;
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.24)));
            }
          } else if (e.ghostVariant === 'blood_harbinger') {
            // Floating scarlet ritualist dropping twin offset blood rings (clear safe corridor!)
            const moveDir = d > 105 ? 1 : d < 72 ? -0.6 : 0;
            const orbitA = ang + Math.PI * 0.5;
            e.x = Math.max(24, Math.min(maxX, e.x + (Math.cos(ang) * moveDir + Math.cos(orbitA) * 0.55) * spd * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + (Math.sin(ang) * moveDir + Math.sin(orbitA) * 0.55) * spd * dt));
            if (e.phaseTimer <= 0 && d < 220) {
              e.phaseTimer = 4.2;
              this.audio.playLethalTelegraphWarn();
              this.spawnFloat(e.x, e.y - 26, '☠ BLOOD SIGILS!', '#ff1744', 1.15);
              const perp = ang + Math.PI * 0.5;
              for (const side of [-1, 1]) {
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'red_moon_lethal',
                  x: this.player.x + Math.cos(perp) * side * 38,
                  y: this.player.y + Math.sin(perp) * side * 38,
                  radius: 42, timer: 0, duration: 1.5, color: '#ff1744',
                  damage: Math.max(Math.round(e.damage * 2.3), Math.round(this.player.maxHp * 0.48)),
                  fromPlayer: false, affliction: { kind: 'blindness', duration: 2.5 }
                });
              }
            }
            if (d <= e.attackRange && e.attackTimer <= 0) {
              e.attackTimer = e.attackCooldown;
              this.projectiles.push({
                id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
                x: e.x, y: e.y - 8, vx: Math.cos(ang) * 145, vy: Math.sin(ang) * 145,
                damage: Math.round(e.damage * 0.9), crit: false, life: 2.0, maxLife: 2.0, radius: 5, color: '#ff1744',
                hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0
              });
            }
          } else if (e.ghostVariant === 'sanguine_revenant') {
            // Relentless armored juggernaut slamming massive crimson shockwaves!
            e.x = Math.max(24, Math.min(maxX, e.x + Math.cos(ang) * spd * 1.05 * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + Math.sin(ang) * spd * 1.05 * dt));
            if (e.phaseTimer <= 0 && d < 205) {
              e.phaseTimer = 4.6;
              this.audio.playLethalTelegraphWarn();
              this.spawnFloat(e.x, e.y - 30, '☠ SANGUINE CATACLYSM!', '#ff1744', 1.25);
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'red_moon_lethal', x: this.player.x, y: this.player.y,
                radius: 64, timer: 0, duration: 1.6, color: '#ff1744',
                damage: Math.max(Math.round(e.damage * 2.6), Math.round(this.player.maxHp * 0.56)),
                fromPlayer: false, affliction: { kind: 'slowness', duration: 2.5 }
              });
            }
            if (d <= e.attackRange && e.attackTimer <= 0) {
              e.attackTimer = e.attackCooldown;
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.30)));
            }
          } else if (e.ghostVariant === 'phantom') {
            e.x = Math.max(24, Math.min(maxX, e.x + Math.cos(ang) * spd * 1.15 * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + Math.sin(ang) * spd * 1.15 * dt));
            if (e.phaseTimer <= 0 && d < 120) {
              e.phaseTimer = 2.8;
              e.x = Math.max(24, Math.min(maxX, e.x + Math.cos(ang) * 28));
              e.y = Math.max(24, Math.min(maxY, e.y + Math.sin(ang) * 28));
              this.burstParticles(e.x, e.y - 8, '#67e8f9', 10);
            }
            if (d <= e.attackRange && e.attackTimer <= 0) {
              e.attackTimer = e.attackCooldown;
              this.damagePlayer(Math.max(Math.round(e.damage * 1.4), Math.round(this.player.maxHp * 0.28)));
              this.applyPlayerAffliction({ kind: 'blindness', duration: 3.5 });
              this.burstParticles(this.player.x, this.player.y - 6, '#67e8f9', 8);
            }
          } else if (e.ghostVariant === 'banshee') {
            // Orbit / hover around 72px incorporeally
            const moveDir = d > 82 ? 1 : d < 58 ? -0.6 : 0;
            const orbitA = ang + Math.PI * 0.5;
            e.x = Math.max(24, Math.min(maxX, e.x + (Math.cos(ang) * moveDir + Math.cos(orbitA) * 0.55) * spd * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + (Math.sin(ang) * moveDir + Math.sin(orbitA) * 0.55) * spd * dt));
            if (e.phaseTimer <= 0 && d < 165) {
              e.phaseTimer = 3.4;
              this.audio.playGhostWail();
              this.spawnFloat(e.x, e.y - 24, 'SOUL SCREAM!', '#c084fc', 1.15);
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y, radius: 82,
                timer: 0, duration: 0.85, color: '#c084fc',
                damage: Math.max(Math.round(e.damage * 1.6), Math.round(this.player.maxHp * 0.42)),
                fromPlayer: false, affliction: { kind: 'silenced', duration: 2.0 }
              });
              for (let k = -2; k <= 2; k++) {
                const ba = ang + k * 0.22;
                this.projectiles.push({
                  id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
                  x: e.x, y: e.y - 8, vx: Math.cos(ba) * 125, vy: Math.sin(ba) * 125,
                  damage: Math.round(e.damage * 0.72), crit: false, life: 1.9, maxLife: 1.9, radius: 4, color: '#e879f9',
                  hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
                  affliction: { kind: 'nausea', duration: 4.0 }
                });
              }
            }
          } else {
            // Grim Reaper: relentless stalk + blink behind player + Soul Reap!
            e.x = Math.max(24, Math.min(maxX, e.x + Math.cos(ang) * spd * 1.1 * dt));
            e.y = Math.max(24, Math.min(maxY, e.y + Math.sin(ang) * spd * 1.1 * dt));
            if (e.phaseTimer <= 0 && d < 210) {
              e.phaseTimer = 3.2;
              this.audio.playReaperToll();
              this.burstParticles(e.x, e.y - 10, '#ef4444', 14);
              e.x = Math.max(24, Math.min(maxX, this.player.x - Math.cos(ang) * 30));
              e.y = Math.max(24, Math.min(maxY, this.player.y - Math.sin(ang) * 30));
              this.burstParticles(e.x, e.y - 10, '#09090b', 16);
              this.spawnFloat(e.x, e.y - 26, '☠ SOUL REAP!', '#ef4444', 1.2);
              this.telegraphs.push({
                id: this.nextEntityId++, kind: 'void_beam', x: this.player.x, y: this.player.y, radius: 46,
                timer: 0, duration: 0.78, color: '#ef4444',
                damage: Math.max(Math.round(e.damage * 1.85), Math.round(this.player.maxHp * 0.55)),
                fromPlayer: false, affliction: { kind: 'no_healing', duration: 5.0 }
              });
            }
            if (d <= e.attackRange && e.attackTimer <= 0) {
              e.attackTimer = e.attackCooldown;
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.3)));
              this.applyPlayerAffliction({ kind: 'dizziness', duration: 3.0 });
            }
          }
        } else {
          const hopBoost = e.behavior === 'hop' ? (Math.sin(e.animTimer * 1.6) > 0.35 ? 1.45 : 0.45) : 1;
          if (d > e.attackRange - 2) {
            const res = this.resolveSolidMove(e.x, e.y, Math.cos(ang) * spd * hopBoost * dt, Math.sin(ang) * spd * hopBoost * dt, e.radius * 0.55);
            e.x = res.x; e.y = res.y;
          } else if (e.attackTimer <= 0) {
            e.attackTimer = e.attackCooldown;
            e.attackAnim = 1.0;
            if (e.opThreatKind === 'weeping_statue') {
              this.triggerJumpscare('weeping_face', "DON'T BLINK!", 560);
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.58)));
              this.applyPlayerAffliction({ kind: 'blindness', duration: 3.5 });
              this.applyPlayerAffliction({ kind: 'silenced', duration: 2.0 });
            } else if (e.opThreatKind === 'wendigo') {
              const wDmg = Math.max(e.damage, Math.round(this.player.maxHp * 0.34));
              this.damagePlayer(wDmg);
              e.hp = Math.min(e.maxHp, e.hp + Math.round(wDmg * 0.28));
              this.applyPlayerAffliction({ kind: 'no_healing', duration: 4.5 });
              this.applyPlayerAffliction({ kind: 'slowness', duration: 3.5 });
            } else if (e.opThreatKind === 'skinwalker') {
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.32)));
              this.applyPlayerAffliction({ kind: 'blindness', duration: 3.0 });
              this.applyPlayerAffliction({ kind: 'silenced', duration: 2.0 });
            } else if (e.opThreatKind === 'night_crawler') {
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.3)));
              this.applyPlayerAffliction({ kind: 'poison', duration: 6.0, poisonDps: Math.max(6, Math.round(this.player.maxHp * 0.055)) });
              this.applyPlayerAffliction({ kind: 'no_healing', duration: 4.0 });
            } else if (e.stealthCloak) {
              const hitCount = (e.phaseTimer ?? 0) + 1;
              e.phaseTimer = hitCount;
              this.damagePlayer(Math.max(e.damage, Math.round(this.player.maxHp * 0.28)));
              this.applyPlayerAffliction({ kind: 'poison', duration: 4.5, poisonDps: Math.max(5, Math.round(this.player.maxHp * 0.04)) });
              this.applyPlayerAffliction({ kind: 'blindness', duration: 2.2 });
              if (hitCount % 3 === 0) this.applyPlayerAffliction({ kind: 'silenced', duration: 2.0 });
            } else {
              this.damagePlayer(e.damage);
              if (nearestTgt && !nearestTgt.isLocal && syncActive) {
                this.net.broadcastBossHit(nearestTgt.id, e.name, e.damage);
              }
            }
            void effD;
          }
          // Enemies can also strike nearby summons (killing one triggers 45s CD immediately!)
          if (e.attackTimer <= 0.15) {
            for (const u of this.summonUnits) {
              if (u.dead) continue;
              if (Math.hypot(u.x - e.x, u.y - e.y) <= e.attackRange + 8) {
                e.attackTimer = e.attackCooldown;
                e.attackAnim = 1.0;
                this.damageSummon(u, e.damage * 0.85);
                break;
              }
            }
          }
        }
      } else {
        e.aiStateTimer -= dt;
        if (e.behavior === 'ghost') {
          if (e.aiStateTimer <= 0) {
            e.aiStateTimer = 2.6 + Math.random() * 3.0;
            const a = Math.random() * Math.PI * 2;
            e.vx = Math.cos(a) * spd * 0.38; e.vy = Math.sin(a) * spd * 0.38;
            e.facing = e.vx < 0 ? -1 : 1;
          }
          e.x = Math.max(24, Math.min(this.world.width * 16 - 24, e.x + e.vx * dt));
          e.y = Math.max(24, Math.min(this.world.height * 16 - 24, e.y + e.vy * dt));
        } else {
          if (e.aiStateTimer <= 0) {
            e.aiStateTimer = 2 + Math.random() * 2.5;
            const distHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
            const a = distHome > 48 ? Math.atan2(e.homeY - e.y, e.homeX - e.x) : Math.random() * Math.PI * 2;
            e.vx = Math.cos(a) * spd * 0.3; e.vy = Math.sin(a) * spd * 0.3;
            e.facing = e.vx < 0 ? -1 : 1;
            e.lookAngle = a;
          }
          const res = this.resolveSolidMove(e.x, e.y, e.vx * dt, e.vy * dt, e.radius * 0.55);
          e.x = res.x; e.y = res.y;
        }
      }

      // Broadcast newly emitted enemy projectiles & telegraphs so ALL players dodge & fight the exact same attack!
      if (syncActive && (this.projectiles.length > prevEnemyProjLen || this.telegraphs.length > prevEnemyTeleLen)) {
        const outProjs = this.projectiles.slice(prevEnemyProjLen).filter((p) => !p.fromPlayer).slice(0, 18).map((p) => ({
          kind: p.kind, x: Math.round(p.x), y: Math.round(p.y),
          vx: Math.round(p.vx), vy: Math.round(p.vy),
          damage: p.damage, life: p.life, radius: p.radius, color: p.color, affliction: p.affliction
        }));
        const outTeles = this.telegraphs.slice(prevEnemyTeleLen).filter((t) => !t.fromPlayer).slice(0, 12).map((t) => ({
          kind: t.kind, x: Math.round(t.x), y: Math.round(t.y),
          radius: t.radius, duration: t.duration, color: t.color, damage: t.damage, affliction: t.affliction
        }));
        if (outProjs.length > 0 || outTeles.length > 0) {
          this.net.broadcastBossAttackFx({
            enemyId: e.id, x: Math.round(e.x), y: Math.round(e.y),
            projs: outProjs.length ? outProjs : undefined,
            telegraphs: outTeles.length ? outTeles : undefined
          });
        }
      }

      const eSpd = Math.hypot(e.vx, e.vy);
      if (!e.dead && (e.isNightThreat || e.behavior === 'ghost' || !!e.opThreatKind || e.rarity === 'miniboss' || e.rarity === 'elite_boss') && eSpd > 20 && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 165) {
        this.audio.playChaseTension(SoundEngine.computeSpatial(e.x, e.y, this.player.x, this.player.y, 460) ?? undefined);
      }
      // Collect compact enemy state tuple for 10 Hz live multiplayer batch sync
      if (shouldSendBatch && enemyBatch.length < 32) {
        const flags =
          ((e.attackAnim ?? 0) > 0.3 ? 1 : 0) |
          ((e.specialAnim ?? 0) > 0.3 ? 2 : 0) |
          (e.ghostAlerted ? 4 : 0) |
          (e.disguised ? 8 : 0) |
          (e.burrowed ? 16 : 0) |
          (e.dead ? 32 : 0);
        enemyBatch.push([e.id, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.facing, flags]);
      }
    }
    if (shouldSendBatch) {
      this.enemyBatchTimer = 0;
      if (enemyBatch.length > 0) this.net.broadcastEnemyBatch(enemyBatch);
    }

    // Periodic lightweight local position autosave (every 6s) so reloads/crashes resume exact spot
    if (this.started && this.classLocked && !this.dead) {
      const nowSaveMs = Date.now();
      if (nowSaveMs - this.lastAutoSavePosAt > 6000) {
        this.lastAutoSavePosAt = nowSaveMs;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.buildSaveObject())); } catch { /* ignore */ }
      }
    }

    // Periodic host re-broadcast of ALL live dynamic enemies (night threats, ghosts, OP threats, chest bosses)
    // so late-joining teammates or players who dropped a packet can ALWAYS see, target & kill them!
    if (syncActive && this.isMapHost()) {
      this.dynamicResyncTimer += dt;
      if (this.dynamicResyncTimer >= 3.5) {
        this.dynamicResyncTimer = 0;
        const liveDyn = this.world.enemies
          .filter((e) => e.dynamicSpawn && !e.dead && !e.isUltraMythical)
          .slice(0, 20)
          .map((e) => this.serializeDynamicEnemy(e));
        if (liveDyn.length > 0) {
          this.net.broadcastWorldEvent({
            kind: 'dynamic_enemies',
            fromId: this.net.userId,
            enemies: liveDyn
          });
        }
      }
    }

    // Interact prompt
    // Dynamic Boss Fight Music + cinematic Boss/Elite/Void War Horn on engagement!
    const curBossId = this.activeBoss ? this.activeBoss.id : null;
    if (curBossId !== null && curBossId !== this.lastActiveBossId) {
      this.audio.playBossEngageHorn();
    }
    this.lastActiveBossId = curBossId;
    this.audio.setBossMusic(this.activeBoss ? MAPS[this.world.id].bossMusic : null);

    this.nearestPrompt = null;
    for (const l of this.groundLoot) {
      if (l.kind !== 'hp_globe' && l.kind !== 'mana_globe' && Math.hypot(l.x - this.player.x, l.y - this.player.y) < 38) {
        this.nearestPrompt = `[F] Pick up ${l.label}${l.isDuplicate ? ' (Exact Duplicate)' : ''}`;
        break;
      }
    }
    if (!this.nearestPrompt) {
      for (const p of this.propGrid.query(this.world.props, this.player.x-38, this.player.y-38, this.player.x+38, this.player.y+38)) {
        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) > 38) continue;
        if (p.type === 'void_breach_portal') this.nearestPrompt = '[F] Enter Void Breach Portal!';
        else if (p.type === 'void_exit_portal') this.nearestPrompt = '[F] Leave Void Sanctum (Escape Portal)';
        else if (p.type === 'map_portal') this.nearestPrompt = '[F] Open Atlas Map Device';
        else if (p.type === 'chest' && !p.used) this.nearestPrompt = '[F] Open Treasure Chest';
        else if (p.type.startsWith('shrine_')) {
          if (!p.used) this.nearestPrompt = '[F] Activate Energy Pole';
          else {
            const rem = ((this.shrineCooldowns.get(p.id) ?? 0) - Date.now()) / 1000;
            this.nearestPrompt = rem > 0 ? `Energy Pole recharging (${this.formatSec(rem)})` : '[F] Activate Energy Pole';
          }
        }
        if (this.nearestPrompt) break;
      }
    }
  }

  private updateSummons(dt: number) {
    let seraphHealing = false;
    for (let i = this.summonUnits.length - 1; i >= 0; i--) {
      const u = this.summonUnits[i];
      if (u.dead) { this.summonUnits.splice(i, 1); continue; }
      const def = SUMMON_SKILLS[u.skillId];
      u.life -= dt;
      if (u.life <= 0) {
        u.dead = true;
        this.summonCooldowns[u.skillId] = Math.max(this.summonCooldowns[u.skillId], SUMMON_POST_CD_SEC);
        this.burstParticles(u.x, u.y - 6, def.color, 10);
        this.spawnFloat(u.x, u.y - 20, 'DECAYED (45s CD)', '#cbd5e1', 0.9);
        this.summonUnits.splice(i, 1);
        continue;
      }
      u.anim += dt * 7;
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.attackTimer = Math.max(0, u.attackTimer - dt);
      u.specialTimer = Math.max(0, u.specialTimer - dt);

      // Solar Seraphim passive heal aura / Runic Sentinels passive mana aura!
      if (u.skillId === 'solar_seraphim' && Math.hypot(u.x - this.player.x, u.y - this.player.y) < 130) {
        if (this.playerDebuffs.no_healing <= 0) {
          this.healPlayer(this.player.maxHp * 0.04 * dt);
          seraphHealing = true;
        }
      } else if (u.skillId === 'runic_sentinels' && Math.hypot(u.x - this.player.x, u.y - this.player.y) < 140) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + this.player.maxMana * 0.045 * dt);
      }

      // Autonomous threat acquisition: skips while GUI is open/untargetable!
      let target: Enemy | null = null;
      let bestD = Infinity;
      if (!this.isGuiUntargetable) {
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          const dp = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          const du = Math.hypot(e.x - u.x, e.y - u.y);
          if (dp < 185 || du < 140) {
            if (du < bestD) { bestD = du; target = e; }
          }
        }
      }

      if (target) {
        const ang = Math.atan2(target.y - u.y, target.x - u.x);
        u.facing = Math.cos(ang) < 0 ? -1 : 1;

        // Void Stalker & Shadow Reaper blink strike behind target!
        if ((u.skillId === 'void_stalkers' || u.skillId === 'shadow_reapers') && bestD > 36 && bestD < 150 && u.specialTimer <= 0) {
          u.specialTimer = 4.2;
          this.burstParticles(u.x, u.y - 6, u.skillId === 'shadow_reapers' ? '#7e22ce' : '#c77dff', 8);
          u.x = target.x + Math.cos(ang) * 16;
          u.y = target.y + Math.sin(ang) * 16;
          this.burstParticles(u.x, u.y - 6, '#f0b8ff', 8);
          bestD = Math.hypot(target.x - u.x, target.y - u.y);
        }

        const vampSummonMult = this.hasBuff('vampiric') ? 1.3 : 1;
        if (bestD > u.attackRange) {
          u.x += Math.cos(ang) * u.speed * dt;
          u.y += Math.sin(ang) * u.speed * dt;
        } else if (u.attackTimer <= 0) {
          u.attackTimer = u.attackCooldown;
          const uDmg = Math.round(u.damage * vampSummonMult);
          if (def.ranged) {
            if (u.skillId === 'storm_djinn' || u.skillId === 'thunder_titans') {
              const chainMax = u.skillId === 'thunder_titans' ? 4 : 3;
              const hitSet = new Set<number>();
              let ox = u.x, oy = u.y - 8;
              for (let j = 0; j < chainMax; j++) {
                let next: Enemy | null = null, bd = 140;
                for (const e of this.world.enemies) {
                  if (e.dead || hitSet.has(e.id)) continue;
                  const d = Math.hypot(e.x - ox, e.y - oy);
                  if (d < bd) { bd = d; next = e; }
                }
                if (!next) break;
                hitSet.add(next.id);
                this.spawnLightningArc(ox, oy, next.x, next.y - 6, def.color);
                this.damageEnemy(next, uDmg, false, false, false, 0, true, false, u);
                ox = next.x; oy = next.y - 6;
              }
            } else {
              const isFireSplash = u.skillId === 'pyre_drakelings' || u.skillId === 'astral_phoenix';
              const isPoison = u.skillId === 'sylvan_dryads' || u.skillId === 'plague_alchemists';
              this.projectiles.push({
                id: this.nextEntityId++, fromPlayer: true, fromSummon: true, summonId: u.skillId,
                kind: isFireSplash ? 'fireball' : isPoison ? 'thorn_dart' : u.skillId === 'bone_archers' ? 'arrow' : 'light_bolt',
                x: u.x, y: u.y - 8, vx: Math.cos(ang) * (u.skillId === 'bone_archers' ? 245 : 200), vy: Math.sin(ang) * (u.skillId === 'bone_archers' ? 245 : 200),
                damage: uDmg, crit: false, life: 0.9, maxLife: 0.9, radius: 4, color: def.color,
                hitIds: new Set(), forkLeft: 0, chainLeft: 0,
                addFire: isFireSplash ? 1 : 0,
                addCold: false,
                addPoison: isPoison,
                splashRadius: u.skillId === 'astral_phoenix' ? 42 : u.skillId === 'pyre_drakelings' ? 30 : u.skillId === 'plague_alchemists' ? 32 : undefined,
                lifeLeech: 0, pierce: u.skillId === 'bone_archers' ? 1 : 0
              });
            }
          } else {
            // Melee attacks with unique racial effects
            const isVoidCrit = u.skillId === 'void_stalkers' && Math.random() < 0.35;
            const isExecCrit = u.skillId === 'shadow_reapers' && target.hp < target.maxHp * 0.5;
            const isCrit = isVoidCrit || isExecCrit;
            const dmg = isExecCrit ? Math.round(uDmg * 1.45) : isVoidCrit ? Math.round(uDmg * 1.8) : uDmg;
            const lifesteal = u.skillId === 'necrosouls' ? 0.25 : u.skillId === 'blood_knights' ? 0.2 : 0;
            const chill = u.skillId === 'frostbound_valkyries' || u.skillId === 'verdant_treants';
            const shock = u.skillId === 'abyss_hounds';
            this.damageEnemy(target, dmg, isCrit, false, chill, lifesteal, shock, false, u);
            if (u.skillId === 'ironforge_automata' || u.skillId === 'crystal_golems' || u.skillId === 'blood_knights') {
              this.burstParticles(target.x, target.y - 4, def.color, 8);
              const clR = u.skillId === 'crystal_golems' ? 40 : 32;
              for (const o of this.world.enemies) {
                if (!o.dead && o.id !== target.id && Math.hypot(o.x - target.x, o.y - target.y) <= clR) {
                  this.damageEnemy(o, Math.round(dmg * 0.55), false, false, false, lifesteal, false, false, u);
                }
              }
            } else if (u.skillId === 'frostbound_valkyries' || u.skillId === 'verdant_treants') {
              this.burstParticles(target.x, target.y - 4, def.color, 7);
              for (const o of this.world.enemies) {
                if (!o.dead && o.id !== target.id && Math.hypot(o.x - target.x, o.y - target.y) <= 32) {
                  this.damageEnemy(o, Math.round(dmg * 0.5), false, false, true, 0, false, false, u);
                }
              }
            }
          }
        }
      } else {
        // Orbit faithfully around the player
        u.orbitAngle += dt * 0.85;
        const tx = this.player.x + Math.cos(u.orbitAngle) * 28;
        const ty = this.player.y + Math.sin(u.orbitAngle) * 22;
        const d = Math.hypot(tx - u.x, ty - u.y);
        if (d > 6) {
          const a = Math.atan2(ty - u.y, tx - u.x);
          u.x += Math.cos(a) * Math.min(d, u.speed * dt);
          u.y += Math.sin(a) * Math.min(d, u.speed * dt);
          u.facing = Math.cos(a) < 0 ? -1 : 1;
        }
        if (d > 220) { u.x = tx; u.y = ty; }
      }
    }
    if (seraphHealing) this.addBuff('seraph_grace', 'Seraph Grace', 0.4, '#f5d26a');
    if (this.net.online && !this.soloServerMode && this.summonUnits.length > 0) {
      this.summonsSyncTimer += dt;
      if (this.summonsSyncTimer >= 0.2) {
        this.summonsSyncTimer = 0;
        this.net.broadcastSummonsSync(
          this.summonUnits.filter((u) => !u.dead).slice(0, 12).map((u) => ({
            id: u.id, skillId: u.skillId, x: Math.round(u.x), y: Math.round(u.y),
            facing: u.facing, hp: Math.round(u.hp), maxHp: Math.round(u.maxHp)
          }))
        );
      }
    }
  }

  private updateGroundZones(dt: number) {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.age = (z.age ?? 0) + dt;
      z.life -= dt;
      if (z.life <= 0) { this.groundZones.splice(i, 1); continue; }
      z.burstTimer = (z.burstTimer ?? 0.6) - dt;
      if (z.burstTimer <= 0) {
        z.burstTimer = 0.72 + Math.random() * 0.45;
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * z.radius * 0.78;
        this.burstParticles(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.72, z.accent, 2);
      }
      if (z.visualOnly) {
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.45;
          if (Math.random() < 0.7) this.burstParticles(z.x + (Math.random() - 0.5) * z.radius, z.y + (Math.random() - 0.5) * z.radius * 0.65, z.accent, 2);
        }
        continue;
      }
      const pDist = Math.hypot(this.player.x - z.x, this.player.y - z.y);
      if (pDist <= z.radius) {
        if (z.healPlayerPct) this.healPlayer(this.player.maxHp * z.healPlayerPct * dt);
        if (z.overdrive) this.addBuff('runic_overdrive', 'Runic Overdrive (+30% Dmg)', 0.45, '#06b6d4');
        if (z.shieldPerSec) this.grantShield(Math.max(this.player.shield, Math.round(this.player.shield + z.shieldPerSec * dt)), 2.5);
        if (z.grantCritSpeed) this.addBuff('sanctuary_blessing', 'Aegis Sanctuary', 0.45, '#facc15');
        if (z.grantInvis) this.addBuff('invis', 'Cloaked Sanctuary', 0.45, '#94a3b8');
        if (z.cleansePoison) { this.playerDebuffs.poison = 0; this.playerDebuffs.no_healing = 0; }
      }
      if (z.pullStrength) {
        for (const e of this.world.enemies) {
          if (e.dead || e.rarity === 'elite_boss') continue;
          const d = Math.hypot(e.x - z.x, e.y - z.y);
          if (d <= z.radius && d > 8) {
            const pa = Math.atan2(z.y - e.y, z.x - e.x);
            e.x += Math.cos(pa) * z.pullStrength * dt;
            e.y += Math.sin(pa) * z.pullStrength * dt;
          }
        }
      }
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.45;
        if (Math.random() < 0.7) this.burstParticles(z.x + (Math.random() - 0.5) * z.radius, z.y + (Math.random() - 0.5) * z.radius * 0.65, z.accent, 2);
        for (const e of this.world.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius) {
            this.damageEnemy(e, z.damage, false, !!z.ignite, !!z.chill, 0, !!z.shock, !!z.poison, undefined, z.sourceSkillId);
          }
        }
      }
    }
  }

  private renderAreaTargetingPreview(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    if (!this.started || this.dead || this.paused || this.mobileMode || this.isMounted) return;
    const areaMechs = new Set([
      'area_zone', 'sup_invis_dome', 'sup_aegis_dome', 'aoe_meteor',
      'aoe_vortex', 'rain_telegraph', 'electrode_storm', 'cursed_broadside',
      'bane_spiders', 'cold_ice_wall'
    ]);
    // Prefer slot 3 (E) or slot 1 (RMB/Q) if ready & cursor-targeted
    let pick: SkillDef | null = null;
    for (const idx of [3, 1, 2]) {
      const sid = this.equippedSkills[idx];
      if (!sid) continue;
      const st = this.skillSlots[sid];
      const def = SKILLS[sid];
      if (def && st && st.cooldown <= 0 && areaMechs.has(def.mechanism) && def.radius) {
        pick = def;
        break;
      }
    }
    if (!pick || !pick.radius) return;
    const dx = this.mouse.wx - this.player.x;
    const dy = this.mouse.wy - (this.player.y - 6);
    const angle = Math.atan2(dy, dx);
    const dist = Math.min(155, Math.hypot(dx, dy));
    if (dist < 14) return;
    const skLv = this.getSkillLevelMultipliers(pick.id);
    const gb = this.getGemBonuses(pick.id, this.skillSlots[pick.id]?.gems ?? []);
    const r = pick.radius * (1 + this.stats.aoeScale / 100) * skLv.aoeMult * gb.aoeMult;
    const px = this.player.x + Math.cos(angle) * dist - cx;
    const py = this.player.y + Math.sin(angle) * dist - cy;

    ctx.save();
    ctx.globalAlpha = 0.24 + Math.sin(this.time * 4) * 0.05;
    ctx.strokeStyle = pick.color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Subtle inner crosshair matching exact center
    ctx.beginPath();
    ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py);
    ctx.moveTo(px, py - 4); ctx.lineTo(px, py + 4);
    ctx.stroke();
    ctx.restore();
  }

  private renderGroundZones(ctx: CanvasRenderingContext2D, cx: number, cy: number, ultraSmooth = false) {
    for (const z of this.groundZones) {
      if (z.x < cx - z.radius - 20 || z.x > cx + this.logicalW + z.radius + 20) continue;
      const zx = Math.round(z.x - cx), zy = Math.round(z.y - cy);
      const age = z.age ?? 0.5;
      const placeDur = z.placementDur ?? 0.26;
      const placeP = Math.min(1, age / placeDur);
      const fadeOut = Math.min(1, z.life / 0.65);
      const alphaEnv = Math.min(1, placeP * 1.4) * fadeOut;
      const pulse = ultraSmooth ? 1.0 : 0.88 + Math.sin(this.time * 5 + z.id) * 0.12;
      const rEdge = z.radius;
      const ryEdge = z.radius * 0.72;

      ctx.save();
      // Stage 1: Expanding placement shockwave ring on cast
      if (!ultraSmooth && placeP < 1) {
        const expR = rEdge * (0.25 + placeP * 0.75);
        ctx.globalAlpha = (1 - placeP) * 0.85;
        ctx.strokeStyle = z.accent;
        ctx.lineWidth = 3.2 * (1 - placeP) + 1;
        ctx.beginPath(); ctx.ellipse(zx, zy, expR, expR * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // Soft feathered interior fill (flat alpha fill in Ultra Smooth for zero gradient overhead!)
      if (ultraSmooth) {
        ctx.globalAlpha = alphaEnv * 0.22;
        ctx.fillStyle = z.color;
      } else {
        const ig = ctx.createRadialGradient(zx, zy, 4, zx, zy, rEdge);
        ig.addColorStop(0, `${z.color}55`);
        ig.addColorStop(0.62, `${z.color}28`);
        ig.addColorStop(1, `${z.color}08`);
        ctx.globalAlpha = alphaEnv * pulse;
        ctx.fillStyle = ig;
      }
      ctx.beginPath(); ctx.ellipse(zx, zy, rEdge, ryEdge, 0, 0, Math.PI * 2); ctx.fill();

      // Stage 2: Exact-radius perimeter ring (strictly matches collision hitbox!)
      ctx.globalAlpha = 0.86 * alphaEnv;
      ctx.strokeStyle = z.accent;
      ctx.lineWidth = z.kind === 'runic' || z.kind === 'consecrated' || z.kind === 'aegis_dome' ? 2.2 : 1.7;
      if (!ultraSmooth) ctx.setLineDash(z.kind === 'gravity' || z.kind === 'storm' ? [6, 5] : []);
      ctx.beginPath(); ctx.ellipse(zx, zy, rEdge, ryEdge, 0, 0, Math.PI * 2); ctx.stroke();
      if (!ultraSmooth) ctx.setLineDash([]);

      if (!ultraSmooth) {
        // Stage 3: Rotating exact-edge rune/element ticks inside active loop
        const ticks = z.kind === 'runic' || z.kind === 'consecrated' ? 8 : 6;
        const rot = this.time * (z.kind === 'gravity' ? -1.4 : 0.7) + z.id;
        ctx.fillStyle = z.accent;
        ctx.globalAlpha = 0.65 * alphaEnv;
        for (let t = 0; t < ticks; t++) {
          const a = rot + (t / ticks) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(zx + Math.cos(a) * rEdge, zy + Math.sin(a) * ryEdge, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        if (z.kind === 'runic' || z.kind === 'consecrated' || z.kind === 'aegis_dome') {
          ctx.globalAlpha = 0.55 * alphaEnv;
          ctx.beginPath(); ctx.ellipse(zx, zy, rEdge * 0.58, ryEdge * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private parseHexLight(col: string | undefined, fallback = 0xffb454): number {
    if (!col) return fallback;
    if (col[0] === '#') {
      if (col.length === 4) {
        const r = col[1], g = col[2], b = col[3];
        const parsed = parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
        return Number.isFinite(parsed) ? parsed : fallback;
      }
      const parsed = parseInt(col.slice(1, 7), 16);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  }

  private collectDynamicLights(cx: number, cy: number, solar: SolarLunarState) {
    const out = this.dynamicLights;
    out.length = 0;
    const pad = 110;
    const minX = cx - pad, maxX = cx + this.logicalW + pad;
    const minY = cy - pad, maxY = cy + this.logicalH + pad;
    const ng = solar.nightGlowFactor;

    // 1. World Night Lights & Emissive Landmarks
    for (const p of this.propGrid.query(this.world.props, minX, minY, maxX, maxY)) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      if (p.type === 'campfire') {
        const c = p.glowColor || '#ff7b24';
        out.push({ x: p.x, y: p.y - 4, color: c, hex: this.parseHexLight(c, 0xff7b24), radius: p.glowRadius ?? 78, intensity: 0.72 + ng * 0.95, flickerAmp: 0.16, flickerSpeed: 11.2, seed: p.id, priority: 3 });
      } else if (p.type === 'torch_post' || p.type === 'brazier') {
        const c = p.glowColor || '#ff9436';
        out.push({ x: p.x, y: p.y - 10, color: c, hex: this.parseHexLight(c, 0xff9436), radius: p.glowRadius ?? 62, intensity: 0.56 + ng * 0.88, flickerAmp: 0.18, flickerSpeed: 13.0, seed: p.id, priority: 2 });
      } else if (p.type === 'lantern_post') {
        const c = p.glowColor || '#ffc062';
        out.push({ x: p.x, y: p.y - 12, color: c, hex: this.parseHexLight(c, 0xffc062), radius: p.glowRadius ?? 56, intensity: 0.35 + ng * 0.92, flickerAmp: 0.11, flickerSpeed: 8.4, seed: p.id, priority: 2 });
      } else if (p.type === 'ruin_cottage') {
        const c = p.glowColor || '#ffbe55';
        out.push({ x: p.x, y: p.y - 6, color: c, hex: this.parseHexLight(c, 0xffbe55), radius: p.glowRadius ?? 72, intensity: 0.14 + ng * 1.02, flickerAmp: 0.08, flickerSpeed: 5.2, seed: p.id, priority: 2 });
      } else if (p.type === 'glowing_plant') {
        const c = p.glowColor || '#5ef2b6';
        out.push({ x: p.x, y: p.y - 3, color: c, hex: this.parseHexLight(c, 0x5ef2b6), radius: p.glowRadius ?? 42, intensity: 0.16 + ng * 0.78, flickerAmp: 0.1, flickerSpeed: 2.8, seed: p.id, priority: 1 });
      } else if (p.type === 'map_portal' || p.type === 'void_breach_portal' || p.type === 'void_exit_portal' || p.type === 'waypoint') {
        const c = p.type === 'void_breach_portal' ? '#c084fc' : p.type === 'void_exit_portal' ? '#7dd3fc' : p.glowColor || '#5fd4ff';
        out.push({ x: p.x, y: p.y - 8, color: c, hex: this.parseHexLight(c, 0x5fd4ff), radius: p.glowRadius ?? 74, intensity: 0.72 + ng * 0.65, flickerAmp: 0.1, flickerSpeed: 4.5, seed: p.id, priority: 4 });
      } else if (p.type === 'crystal_spire' || p.type === 'void_monolith' || (p.type.startsWith('shrine_') && !p.used)) {
        const c = p.glowColor || (p.type === 'crystal_spire' ? '#55e8ff' : '#b86bff');
        out.push({ x: p.x, y: p.y - 8, color: c, hex: this.parseHexLight(c, 0x55e8ff), radius: p.glowRadius ?? 48, intensity: 0.44 + ng * 0.65, flickerAmp: 0.08, flickerSpeed: 3.4, seed: p.id, priority: 2 });
      }
    }

    // 2. Active Combat Skills, Fire, Lightning & Dragon Breaths
    let projLights = 0;
    for (const pr of this.projectiles) {
      if (projLights >= 14) break;
      if (pr.x < minX || pr.x > maxX || pr.y < minY || pr.y > maxY) continue;
      const isLit = pr.kind === 'fireball' || pr.kind === 'fire_arrow' || pr.kind === 'frost_shard' || pr.kind === 'void_orb' || pr.kind === 'spirit_arrow' || Boolean(pr.gemStyle);
      if (!isLit) continue;
      projLights++;
      const c = pr.color || '#ffb454';
      out.push({ x: pr.x, y: pr.y, color: c, hex: this.parseHexLight(c, 0xffb454), radius: pr.kind === 'void_orb' || pr.kind === 'fireball' ? 42 : 28, intensity: 0.68 + ng * 0.42, priority: 4 });
    }
    for (let i = 0; i < this.lightningArcs.length && i < 6; i++) {
      const arc = this.lightningArcs[i];
      if (!arc.points.length) continue;
      const mid = arc.points[Math.floor(arc.points.length * 0.5)];
      const c = arc.color || '#7dd3fc';
      out.push({ x: mid.x, y: mid.y, color: c, hex: this.parseHexLight(c, 0x7dd3fc), radius: 72, intensity: 1.25, priority: 6 });
    }
    if (this.dragonBreathState?.active) {
      const eq = this.getEquippedMount();
      if (eq) {
        const c = eq.dragonId === 'nemesis_dragon' ? '#38bdf8' : eq.dragonId === 'inferno_dragon' ? '#facc15' : '#ff5a1a';
        const hex = this.parseHexLight(c, 0xff5a1a);
        // Moving dual dynamic lights sweeping along the dragon's breath stream!
        for (const dist of [48, 108]) {
          const bx = this.player.x + Math.cos(this.dragonBreathState.angle) * dist;
          const by = this.player.y + Math.sin(this.dragonBreathState.angle) * dist;
          out.push({ x: bx, y: by, color: c, hex, radius: dist < 70 ? 86 : 112, intensity: 1.25, flickerAmp: 0.16, flickerSpeed: 18, priority: 7 });
        }
      }
    }
    this.skillVfx.collectVfxLights(out, cx, cy, this.logicalW, this.logicalH);
    for (let i = 0; i < this.dragonStrikes.length && i < 6; i++) {
      const st = this.dragonStrikes[i];
      if (st.timer < 0) continue;
      const c = st.dragonId === 'nemesis_dragon' ? '#38bdf8' : st.dragonId === 'inferno_dragon' ? '#f59e0b' : '#ff3d00';
      out.push({ x: st.x, y: st.y, color: c, hex: this.parseHexLight(c, 0xff3d00), radius: 68, intensity: 1.2, priority: 5 });
    }
    for (let i = 0; i < this.groundZones.length && i < 8; i++) {
      const gz = this.groundZones[i];
      if (gz.x < minX || gz.x > maxX || gz.y < minY || gz.y > maxY) continue;
      const c = gz.color || '#fbbf24';
      out.push({ x: gz.x, y: gz.y, color: c, hex: this.parseHexLight(c, 0xfbbf24), radius: Math.min(115, gz.radius * 1.15), intensity: 0.58 + ng * 0.45, priority: 4 });
    }
  }

  private renderTerrainDynamicLights(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    solar: SolarLunarState,
    budget: QualityBudget
  ) {
    const fx = this.gfxSettings.flashIntensity;
    if (fx <= 0.02 || this.dynamicLights.length === 0) return;
    const cap = Math.min(budget.maxTerrainLights, this.dynamicLights.length);
    const ng = solar.nightGlowFactor;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < cap; i++) {
      const l = this.dynamicLights[i];
      const lx = l.x - cx;
      const ly = l.y - cy;
      if (lx < -l.radius || lx > this.logicalW + l.radius || ly < -l.radius || ly > this.logicalH + l.radius) continue;
      const flick = l.flickerAmp
        ? 1 + Math.sin(this.time * (l.flickerSpeed ?? 10) + (l.seed ?? i * 2.1)) * l.flickerAmp
        : 1;
      const alpha = Math.min(0.32, (0.075 + ng * 0.21) * l.intensity * flick * fx);
      if (alpha <= 0.008) continue;
      const r = (l.hex >> 16) & 255;
      const g = (l.hex >> 8) & 255;
      const b = l.hex & 255;
      // 5-stop smooth exponential Gaussian falloff (zero hard circular edges!)
      const grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, l.radius * 1.18);
      grad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.62).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.30).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.09).toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(lx, ly, l.radius * 1.18, l.radius * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderAtmosphericPipeline(
    octx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    pscrX: number,
    pscrY: number,
    solar: SolarLunarState,
    budget: QualityBudget
  ) {
    const w = this.cssW;
    const h = this.cssH;
    const fx = this.gfxSettings.flashIntensity;

    // 1. Volumetric Drifting Ground Fog (Medium / High — subtle, smooth, zero lag!)
    if (budget.volumetricFog && solar.fogAlpha > 0.01) {
      octx.save();
      const bands = this.mobileMode ? 2 : 3;
      for (let i = 0; i < bands; i++) {
        const drift = ((this.time * (14 + i * 7) + i * 290) % (w + 480)) - 240;
        const fy = h * (0.28 + i * 0.28) + Math.sin(this.time * 0.25 + i * 2.1) * 28;
        const rw = 260 + i * 85;
        const rh = 110 + i * 32;
        const fg = octx.createRadialGradient(drift, fy, 10, drift, fy, rw);
        fg.addColorStop(0, solar.fogColor);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        octx.fillStyle = fg;
        octx.beginPath();
        octx.ellipse(drift, fy, rw, rh, 0, 0, Math.PI * 2);
        octx.fill();
      }
      octx.restore();
    }

    // (Diagonal light-shaft stripes removed per user feedback!)

    // 2. Red Moon Crimson Sky Reflection Disc (only during Red Moon event!)
    if (this.redMoonActive) {
      const mx = w * 0.84;
      const my = h * 0.16;
      const mr = Math.min(w, h) * 0.075;
      octx.save();
      const corona = octx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.4);
      corona.addColorStop(0, 'rgba(255, 32, 68, 0.36)');
      corona.addColorStop(0.5, 'rgba(180, 12, 34, 0.16)');
      corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
      octx.fillStyle = corona;
      octx.beginPath();
      octx.arc(mx, my, mr * 3.4, 0, Math.PI * 2);
      octx.fill();
      const disc = octx.createRadialGradient(mx - mr * 0.2, my - mr * 0.2, mr * 0.1, mx, my, mr);
      disc.addColorStop(0, 'rgba(255, 110, 120, 0.55)');
      disc.addColorStop(0.65, 'rgba(200, 18, 42, 0.48)');
      disc.addColorStop(1, 'rgba(110, 4, 18, 0.08)');
      octx.fillStyle = disc;
      octx.beginPath();
      octx.arc(mx, my, mr, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }

    // 3. Night Shroud with Real Dynamic Light Cutouts (so torches, campfires, cottages & skills carve warm light!)
    if (solar.nightGlowFactor > 0.02) {
      const ni = solar.nightGlowFactor;
      const toSX = (wx: number) => ((wx - cx) / this.logicalW) * w;
      const toSY = (wy: number) => ((wy - cy) / this.logicalH) * h;
      const scaleX = w / Math.max(1, this.logicalW);
      if (budget.ultraSmooth || this.resolution.scale < .75) {
        // Ultra Smooth: single flat tint pass with zero canvas gradients or mask compositing!
        octx.fillStyle = `rgba(4, 7, 22, ${(0.48 * ni).toFixed(2)})`;
        octx.fillRect(0, 0, w, h);
      } else if (budget.nightLightCutouts) {
        const mw = Math.max(160, Math.floor(w * 0.5));
        const mh = Math.max(90, Math.floor(h * 0.5));
        if (this.nightMaskCanvas.width !== mw || this.nightMaskCanvas.height !== mh) {
          this.nightMaskCanvas.width = mw;
          this.nightMaskCanvas.height = mh;
        }
        const mctx = this.nightMaskCtx;
        const sxR = mw / Math.max(1, w);
        const syR = mh / Math.max(1, h);
        mctx.globalCompositeOperation = 'source-over';
        mctx.clearRect(0, 0, mw, mh);
        // Balanced darkness so enemies & warnings remain readable while night feels atmospheric
        mctx.fillStyle = `rgba(3, 6, 18, ${(0.76 * ni).toFixed(3)})`;
        mctx.fillRect(0, 0, mw, mh);

        mctx.globalCompositeOperation = 'destination-out';
        // Player personal warm lantern halo
        const pRad = (this.mobileMode ? 205 : 265) * sxR * (1.28 - 0.24 * ni);
        const pGrad = mctx.createRadialGradient(pscrX * sxR, pscrY * syR, pRad * 0.14, pscrX * sxR, pscrY * syR, pRad);
        pGrad.addColorStop(0, 'rgba(0,0,0,0.96)');
        pGrad.addColorStop(0.55, 'rgba(0,0,0,0.62)');
        pGrad.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = pGrad;
        mctx.beginPath();
        mctx.arc(pscrX * sxR, pscrY * syR, pRad, 0, Math.PI * 2);
        mctx.fill();

        // Carve cutouts for visible torches, campfires, cottages, glowing plants, portals & combat skills
        const maxCut = Math.min(budget.maxTerrainLights, this.dynamicLights.length);
        for (let i = 0; i < maxCut; i++) {
          const l = this.dynamicLights[i];
          const lx = toSX(l.x) * sxR;
          const ly = toSY(l.y) * syR;
          const lr = Math.max(22, l.radius * scaleX * 1.42 * sxR);
          if (lx < -lr || lx > mw + lr || ly < -lr || ly > mh + lr) continue;
          const cutA = Math.min(0.95, (0.58 + 0.34 * l.intensity) * (l.flickerAmp ? 0.94 + Math.sin(this.time * 9 + (l.seed ?? i)) * 0.06 : 1));
          const g = mctx.createRadialGradient(lx, ly, lr * 0.1, lx, ly, lr);
          g.addColorStop(0, `rgba(0,0,0,${cutA.toFixed(2)})`);
          g.addColorStop(0.55, `rgba(0,0,0,${(cutA * 0.48).toFixed(2)})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(lx, ly, lr, 0, Math.PI * 2);
          mctx.fill();
        }

        octx.save();
        octx.drawImage(this.nightMaskCanvas, 0, 0, w, h);
        octx.restore();
      } else {
        // Low quality preset: ultra-fast single radial night shroud around player
        const sightInner = (this.mobileMode ? 95 : 120) * (1.28 - 0.28 * ni);
        const sightOuter = (this.mobileMode ? 245 : 310) * (1.55 - 0.55 * ni);
        const ng = octx.createRadialGradient(pscrX, pscrY, sightInner, pscrX, pscrY, sightOuter);
        ng.addColorStop(0, `rgba(6, 10, 26, ${(0.04 * ni).toFixed(2)})`);
        ng.addColorStop(0.55, `rgba(4, 7, 22, ${(0.50 * ni).toFixed(2)})`);
        ng.addColorStop(1, `rgba(2, 4, 14, ${(0.76 * ni).toFixed(2)})`);
        octx.fillStyle = ng;
        octx.fillRect(0, 0, w, h);
      }
    }

    // 4. Zero-Readback Soft Selective Emissive Bloom (NO WebGL->2D copy, zero lag, gentle glow!)
    if (budget.bloom && fx > 0.05 && this.dynamicLights.length > 0) {
      const toSX = (wx: number) => ((wx - cx) / this.logicalW) * w;
      const toSY = (wy: number) => ((wy - cy) / this.logicalH) * h;
      const scaleX = w / Math.max(1, this.logicalW);
      const bCap = Math.min(8, this.dynamicLights.length);
      octx.save();
      octx.globalCompositeOperation = 'screen';
      for (let i = 0; i < bCap; i++) {
        const l = this.dynamicLights[i];
        if ((l.priority ?? 0) < 2 && l.intensity < 0.7) continue;
        const lx = toSX(l.x);
        const ly = toSY(l.y);
        const lr = Math.max(24, l.radius * scaleX * 0.72);
        if (lx < -lr || lx > w + lr || ly < -lr || ly > h + lr) continue;
        const ba = Math.min(0.14, l.intensity * budget.bloomStrength * fx * 0.58);
        if (ba <= 0.008) continue;
        const r = (l.hex >> 16) & 255;
        const g = (l.hex >> 8) & 255;
        const b = l.hex & 255;
        const grad = octx.createRadialGradient(lx, ly, 2, lx, ly, lr);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${ba.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        octx.fillStyle = grad;
        octx.beginPath();
        octx.arc(lx, ly, lr, 0, Math.PI * 2);
        octx.fill();
      }
      octx.restore();
    }

    // 5. Subtle Cinematic Color Grade (skipped in Ultra Smooth)
    if (this.resolution.scale >= .75 && !budget.ultraSmooth && solar.gradeAlpha > 0.005) {
      octx.save();
      octx.fillStyle = solar.gradeTint;
      octx.fillRect(0, 0, w, h);
      octx.restore();
    }

    // 6. Red Moon Event Top-Center Warning Banner (non-blocking, fades smoothly)
    if (this.redMoonBannerTimer > 0) {
      const ba = Math.min(1, this.redMoonBannerTimer * 0.75, (7.5 - this.redMoonBannerTimer) * 2.2 + 0.1);
      octx.save();
      octx.globalAlpha = Math.max(0, ba);
      const bw = Math.min(w - 40, this.mobileMode ? 300 : 440);
      const bx = (w - bw) * 0.5;
      const by = this.mobileMode ? 52 : 66;
      const bg = octx.createLinearGradient(bx, by, bx + bw, by);
      bg.addColorStop(0, 'rgba(69, 6, 18, 0.0)');
      bg.addColorStop(0.18, 'rgba(69, 6, 18, 0.88)');
      bg.addColorStop(0.82, 'rgba(69, 6, 18, 0.88)');
      bg.addColorStop(1, 'rgba(69, 6, 18, 0.0)');
      octx.fillStyle = bg;
      octx.fillRect(bx, by, bw, 46);
      octx.strokeStyle = 'rgba(255, 56, 88, 0.85)';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.moveTo(bx + bw * 0.14, by); octx.lineTo(bx + bw * 0.86, by);
      octx.moveTo(bx + bw * 0.14, by + 46); octx.lineTo(bx + bw * 0.86, by + 46);
      octx.stroke();
      octx.textAlign = 'center';
      octx.font = this.mobileMode ? '800 13px Cinzel, Georgia, serif' : '800 16px Cinzel, Georgia, serif';
      octx.fillStyle = '#ffccd5';
      octx.fillText('🩸 THE RED MOON RISES 🩸', w * 0.5, by + 20);
      octx.font = this.mobileMode ? '600 9.5px Inter, system-ui, sans-serif' : '600 11px Inter, system-ui, sans-serif';
      octx.fillStyle = '#fda4af';
      octx.fillText('+50% Enemy HP • +30% DMG • Dodgeable Lethal Strikes • Boosted Loot!', w * 0.5, by + 36);
      octx.restore();
    }
  }

  // ================= Dual-Pass Render (Pixel World + Native HD Text Overlay) =================
  private render() {
    const ctx = this.ctx;
    const octx = this.octx;
    const frameBudget = getQualityBudget(this.gfxSettings.quality, this.mobileMode, this.gfxSettings);
    // Shed optional compositing before compromising gameplay cues or actor counts.
    if (this.resolution.scale < .89) {
      frameBudget.volumetricFog = false;
      frameBudget.bloom = false;
      frameBudget.volumetricPropVfx = false;
      frameBudget.maxTerrainLights = Math.min(6, frameBudget.maxTerrainLights);
      if (this.resolution.scale<.75) {
        frameBudget.terrainAnimations=false;
        frameBudget.shadowDistance=0;
        frameBudget.nightLightCutouts=false;
      }
    }
    ctx.imageSmoothingEnabled = !frameBudget.ultraSmooth;
    octx.clearRect(0, 0, this.cssW, this.cssH);

    const sx = this.shakeTime > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;
    const sy = this.shakeTime > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;
    const nX = this.playerDebuffs.nausea > 0 ? Math.round(Math.sin(this.time * 5.2) * 3.5) : 0;
    const nY = this.playerDebuffs.nausea > 0 ? Math.round(Math.cos(this.time * 4.4) * 3.0) : 0;
    // Align chunk seams to backing pixels, including during pinch zoom.
    const gridX = this.canvas.width/this.logicalW;
    const gridY = this.canvas.height/this.logicalH;
    const cx = Math.round((this.camX + sx + nX)*gridX)/gridX;
    const cy = Math.round((this.camY + sy + nY)*gridY)/gridY;

    const toScreenX = (wx: number) => ((wx - cx) / this.logicalW) * this.cssW;
    const toScreenY = (wy: number) => ((wy - cy) / this.logicalH) * this.cssH;

    // 1. Lazy chunked static terrain (blits only visible chunks for 10x maps!)
    drawWorldTerrain(ctx, this.world, cx, cy, this.logicalW, this.logicalH);

    // 2. Animated water/lava/void ripples (skipped in Ultra Smooth mode & tiny mobile zoom!)
    const mapDef = MAPS[this.world.id];
    if (frameBudget.terrainAnimations && !(this.mobileMode && this.currentZoom < 0.85)) {
      const qTime = Math.floor(this.time * 8) * 0.125;
      const startTx = Math.max(0, Math.floor(cx / 16));
      const endTx = Math.min(this.world.width - 1, Math.ceil((cx + this.logicalW) / 16));
      const startTy = Math.max(0, Math.floor(cy / 16));
      const endTy = Math.min(this.world.height - 1, Math.ceil((cy + this.logicalH) / 16));
      for (let ty = startTy; ty <= endTy; ty++) {
        for (let tx = startTx; tx <= endTx; tx++) {
          if (this.world.tiles[ty * this.world.width + tx] === 'water') {
            const rx = tx * 16 - cx, ry = ty * 16 - cy;
            const wave = Math.sin(qTime * 3.5 + ty * 0.9 + tx * 0.5);
            ctx.fillStyle = mapDef.waterMid;
            ctx.fillRect(rx + 2, ry + 3 + Math.round(wave * 2), 6, 1);
            ctx.fillRect(rx + 8, ry + 10 - Math.round(wave * 2), 5, 1);
            if (wave > 0.65) { ctx.fillStyle = mapDef.waterFoam; ctx.fillRect(rx + 5, ry + 6, 4, 1); }
          }
        }
      }
    }

    // 3. Persistent Skill Decals & Exact-Radius Ground Zones (yellow PC cursor circle removed per user request!)
    this.skillVfx.renderDecals(ctx, cx, cy, this.logicalW, this.logicalH, frameBudget.ultraSmooth);
    this.renderGroundZones(ctx, cx, cy, frameBudget.ultraSmooth);
    for (const tg of this.telegraphs) {
      const tx = Math.round(tg.x - cx), ty = Math.round(tg.y - cy);
      const pct = Math.min(1, tg.timer / tg.duration);
      ctx.save();
      if (tg.kind === 'red_moon_lethal') {
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 22);
        ctx.fillStyle = `rgba(255, 18, 56, ${(0.18 + pct * 0.24).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(tx, ty, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255, 224, 230, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.ellipse(tx, ty, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(tx, ty, tg.radius * pct, tg.radius * 0.72 * pct, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '700 8px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe4e6';
        ctx.fillText('☠ DODGE!', tx, ty + 3);
      } else {
        ctx.strokeStyle = tg.color; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.ellipse(tx, ty, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = tg.color; ctx.globalAlpha = 0.2 + pct * 0.22;
        ctx.beginPath(); ctx.ellipse(tx, ty, tg.radius * pct, tg.radius * 0.72 * pct, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 3b. Ground-layer Abyssal Maw & Personalized Biome Hazards
    const epochSec = Date.now() / 1000;
    if (this.world.worldHazards) {
      for (const h of this.world.worldHazards) {
        if (!isGroundLayerHazard(h.kind)) continue;
        if (h.x < cx - 90 || h.x > cx + this.logicalW + 90 || h.y < cy - 90 || h.y > cy + this.logicalH + 90) continue;
        if (h.kind !== 'abyss_maw') {
          renderGroundBiomeHazard(ctx, h, cx, cy, this.time, epochSec);
          continue;
        }
        const hx = Math.round(h.x - cx), hy = Math.round(h.y - cy);
        ctx.save();
        if (!h.active) {
          const pulse = 0.35 + Math.sin(this.time * 4 + h.id) * 0.2;
          ctx.fillStyle = `rgba(17, 10, 32, ${pulse.toFixed(2)})`;
          ctx.beginPath(); ctx.ellipse(hx, hy, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(168, 85, 247, ${(pulse * 0.85).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(hx - 10, hy); ctx.lineTo(hx - 3, hy - 3); ctx.lineTo(hx + 5, hy + 2); ctx.lineTo(hx + 11, hy - 1); ctx.stroke();
        } else {
          const pct = Math.min(1, h.charge / Math.max(0.01, h.maxCharge));
          const rad = 18 + pct * 28;
          ctx.fillStyle = '#090512';
          ctx.beginPath(); ctx.ellipse(hx, hy, rad, rad * 0.68, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(hx, hy, rad, rad * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
          // Jagged bone-white teeth snapping inward
          const teeth = 10;
          ctx.fillStyle = '#f1f5f9';
          for (let i = 0; i < teeth; i++) {
            const a = (i / teeth) * Math.PI * 2 + this.time * 0.8;
            const ox = hx + Math.cos(a) * rad;
            const oy = hy + Math.sin(a) * rad * 0.68;
            const ix = hx + Math.cos(a) * rad * (0.72 - pct * 0.34);
            const iy = hy + Math.sin(a) * rad * 0.68 * (0.72 - pct * 0.34);
            const pa = a + 0.18, pb = a - 0.18;
            ctx.beginPath();
            ctx.moveTo(hx + Math.cos(pa) * (rad * 0.96), hy + Math.sin(pa) * (rad * 0.66));
            ctx.lineTo(ix, iy);
            ctx.lineTo(hx + Math.cos(pb) * (rad * 0.96), hy + Math.sin(pb) * (rad * 0.66));
            ctx.closePath(); ctx.fill();
            void ox; void oy;
          }
        }
        ctx.restore();
      }
    }

    // 4. Y-sorted entities (Three.js renders Ultra-HD 3D props, trees, rocks, cats, standing hazards, summons, heroes, enemies & bosses!)
    const useThreeWorld = this.threeEnemies.isActive();
    const drawList: { y: number; draw: () => void }[] = [];

    // Cursed Blood-Eye Totems & Extra Lethal World Hazards (2D fallback when WebGL off)
    if (!useThreeWorld && this.world.worldHazards) {
      for (const h of this.world.worldHazards) {
        if (isGroundLayerHazard(h.kind)) continue;
        if (h.x < cx - 180 || h.x > cx + this.logicalW + 180 || h.y < cy - 180 || h.y > cy + this.logicalH + 180) continue;
        drawList.push({
          y: h.y,
          draw: () =>
            h.kind === 'blood_totem'
              ? this.renderBloodTotem(ctx, h, cx, cy)
              : renderExtraWorldHazard(ctx, h, cx, cy, this.time, this.player.x, this.player.y, epochSec)
        });
      }
    }

    if (!useThreeWorld) {
      for (const p of this.propGrid.query(this.world.props, cx-56, cy-56, cx+this.logicalW+56, cy+this.logicalH+56)) {
        if (this.afkEvent && this.afkEvent.propId === p.id) continue;
        if (p.x < cx - 40 || p.x > cx + this.logicalW + 40 || p.y < cy - 50 || p.y > cy + this.logicalH + 50) continue;
        drawList.push({
          y: p.y,
          draw: () => {
            const spr = p.type === 'chest' && p.used
              ? this.sprites.chestOpen
              : (this.sprites.props[p.type]?.[p.variant % (this.sprites.props[p.type]?.length || 1)] ?? this.sprites.props.rock[0]);
            const isTree = p.type === 'conifer' || p.type === 'oak' || p.type === 'charred_pine' || p.type === 'frost_pine' || p.type === 'dead_tree';
            if (isTree) {
              const sway = Math.sin(this.time * 1.9 + p.x * 0.03 + p.y * 0.02) * 0.048;
              ctx.save();
              ctx.translate(Math.round(p.x - cx), Math.round(p.y - cy + 2));
              ctx.transform(1, 0, sway, 1, 0, 0);
              ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 2);
              ctx.restore();
            } else {
              const dx = Math.round(p.x - cx - spr.width / 2);
              const dy = Math.round(p.y - cy - spr.height + 4);
              if (p.type.startsWith('shrine_') && p.used) { ctx.save(); ctx.globalAlpha = 0.45; ctx.drawImage(spr, dx, dy); ctx.restore(); }
              else ctx.drawImage(spr, dx, dy);
            }
          }
        });
      }
    }

    // Spooky AFK Ambush animated entity (zombified tree / stone horror / black ground roots)
    if (this.afkEvent) {
      const ev = this.afkEvent;
      drawList.push({
        y: ev.kind === 'roots' ? this.player.y + 4 : ev.y + 2,
        draw: () => this.renderAfkEntity(ctx, ev, cx, cy)
      });
    }

    if (!useThreeWorld) {
      for (const c of this.world.critters) {
        if (c.x < cx - 24 || c.x > cx + this.logicalW + 24 || c.y < cy - 24 || c.y > cy + this.logicalH + 24) continue;
        drawList.push({
          y: c.y,
          draw: () => {
            const frame = c.state === 'walk' || c.state === 'hop' ? Math.floor(c.anim) % 2 : 0;
            const spr = this.sprites.critters[c.kind][frame];
            const breath = 1 + Math.sin(c.breathPhase) * 0.045;
            const peckDip = c.state === 'peck' || c.state === 'graze' ? Math.sin(this.time * 7 + c.id) * 1.2 : 0;
            ctx.save();
            ctx.translate(Math.round(c.x - cx), Math.round(c.y - cy - c.hopZ));
            ctx.scale(c.facing < 0 ? -1 : 1, breath);
            ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 2 + peckDip);
            ctx.restore();
          }
        });
      }
    }

    // Loot sprites & beams
    for (const l of this.groundLoot) {
      if (l.x < cx - 30 || l.x > cx + this.logicalW + 30 || l.y < cy - 30 || l.y > cy + this.logicalH + 30) continue;
      drawList.push({
        y: l.y - 1,
        draw: () => {
          const lx = Math.round(l.x - cx), ly = Math.round(l.y - cy - l.z);
          const blinkAlpha = l.life < 5 ? 0.35 + 0.65 * Math.abs(Math.sin(this.time * 10)) : 1;
          const showSlimBeam =
            !!l.beamColor &&
            (l.item?.rarity === 'unique' || l.currency === 'crypton' || l.kind === 'summon_skill' || !!l.isBossDrop);
          ctx.save();
          if (blinkAlpha < 0.99) ctx.globalAlpha = blinkAlpha;
          if (showSlimBeam) {
            ctx.globalAlpha = 0.24 * blinkAlpha;
            ctx.fillStyle = l.beamColor!;
            ctx.fillRect(lx - 1, ly - 22, 1.5, 22);
            ctx.globalAlpha = blinkAlpha;
          }
          if (l.kind === 'hp_globe') { ctx.fillStyle = '#e04248'; ctx.fillRect(lx - 2, ly - 4, 4, 4); }
          else if (l.kind === 'mana_globe') { ctx.fillStyle = '#3c8ce8'; ctx.fillRect(lx - 2, ly - 4, 4, 4); }
          else if (l.kind === 'summon_skill') ctx.drawImage(this.sprites.icons.summon_tome, lx - 6, ly - 10, 12, 12);
          else if (l.kind === 'currency' && l.currency) ctx.drawImage(this.sprites.icons[CURRENCY_INFO[l.currency].iconKey], lx - 6, ly - 10, 12, 12);
          else if (l.kind === 'gem') ctx.drawImage(this.sprites.icons.gem_support, lx - 6, ly - 10, 12, 12);
          else if (l.item) ctx.drawImage(this.sprites.icons[l.item.iconKey], lx - 6, ly - 10, 12, 12);
          ctx.restore();
        }
      });
    }

    // Autonomous Summon Units (2D fallback when WebGL off; Three.js renders 3D summons on #three-canvas!)
    if (!useThreeWorld) {
      for (const u of this.summonUnits) {
        if (u.dead) continue;
        drawList.push({
          y: u.y,
          draw: () => {
            const spr = this.sprites.summons[u.skillId][Math.floor(u.anim) % 2];
            const hover = u.skillId === 'solar_seraphim' || u.skillId === 'pyre_drakelings' || u.skillId === 'storm_djinn' ? Math.sin(this.time * 5 + u.id) * 2.5 : 0;
            ctx.save();
            if (u.hitFlash > 0) ctx.filter = 'brightness(2.2)';
            ctx.translate(Math.round(u.x - cx), Math.round(u.y - cy - hover));
            if (u.facing < 0) ctx.scale(-1, 1);
            ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 3);
            ctx.restore();
          }
        });
      }
      for (const units of this.net.remoteSummons.values()) {
        for (const u of units) {
          if (u.x < cx - 32 || u.x > cx + this.logicalW + 32 || u.y < cy - 32 || u.y > cy + this.logicalH + 32) continue;
          drawList.push({
            y: u.y,
            draw: () => {
              const frames = this.sprites.summons[u.skillId];
              if (!frames) return;
              const spr = frames[Math.floor(this.time * 6 + u.id) % 2];
              ctx.save();
              ctx.globalAlpha = 0.9;
              ctx.translate(Math.round(u.x - cx), Math.round(u.y - cy));
              if (u.facing < 0) ctx.scale(-1, 1);
              ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 3);
              ctx.restore();
            }
          });
        }
      }
    }

    // Enemies — Three.js 3D models render on #three-canvas; 2D canvas keeps ground shadow / ring & graceful fallback!
    const useThreeEnemies = this.threeEnemies.isActive();
    for (const e of this.world.enemies) {
      if (e.dead || e.dormant || e.x < cx - 56 || e.x > cx + this.logicalW + 56 || e.y < cy - 72 || e.y > cy + this.logicalH + 56) continue;
      drawList.push({
        y: e.y,
        draw: () => {
          const dx = Math.round(e.x - cx), dy = Math.round(e.y - cy);
          if (useThreeEnemies) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(dx, dy + 2, Math.max(7, e.radius * (e.isUltraMythical ? 2.1 : e.rarity === 'elite_boss' ? 1.7 : e.rarity === 'miniboss' ? 1.35 : 0.95)), Math.max(4, e.radius * 0.5), 0, 0, Math.PI * 2);
            ctx.fill();
            if (!e.stealthCloak && (e.rarity === 'rare' || e.rarity === 'miniboss' || e.rarity === 'elite_boss' || e.isUltraMythical)) {
              ctx.strokeStyle = e.isUltraMythical ? 'rgba(255,120,0,0.88)' : e.rarity === 'elite_boss' ? 'rgba(255,95,120,0.82)' : e.rarity === 'miniboss' ? 'rgba(255,175,65,0.78)' : 'rgba(245,215,110,0.6)';
              ctx.lineWidth = e.isUltraMythical ? 2 : 1.3;
              ctx.beginPath(); ctx.ellipse(dx, dy + 2, e.radius + (e.isUltraMythical ? 14 : e.rarity === 'elite_boss' ? 9 : 4), (e.radius + 4) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
            return;
          }
          if (e.isUltraMythical) {
            renderUltraMythicalBoss(ctx, e, dx, dy, this.time);
            return;
          }
          if (e.opThreatKind) {
            renderOpThreatEntity(ctx, e, dx, dy, this.time);
            return;
          }
          if (e.chestBoss) {
            this.renderChestBoss(ctx, e, dx, dy);
            return;
          }
          if (e.ghostVariant) {
            this.renderGhostEntity(ctx, e, dx, dy);
            return;
          }
          const spr = this.sprites.enemies[e.archetype][Math.floor(e.animTimer) % 2];
          const scale = e.rarity === 'miniboss' ? 1.28 : 1;
          ctx.save();
          if (e.stealthCloak) ctx.globalAlpha = e.ghostAlerted ? 0.92 : 0.14;
          if (e.hitFlash > 0) ctx.filter = 'brightness(2.5)';
          else if (e.chillTimer > 0) ctx.filter = 'hue-rotate(150deg) saturate(1.4)';
          if (!e.stealthCloak && (e.rarity === 'rare' || e.rarity === 'miniboss' || e.rarity === 'elite_boss')) {
            ctx.strokeStyle = e.rarity === 'elite_boss' ? 'rgba(255,95,120,0.75)' : e.rarity === 'miniboss' ? 'rgba(255,175,65,0.75)' : 'rgba(245,215,110,0.55)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(dx, dy, e.radius + 3, (e.radius + 3) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.translate(dx, dy);
          ctx.scale((e.facing < 0 ? -1 : 1) * scale, scale);
          ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 3);
          ctx.restore();
        }
      });
    }

    // Remote Multiplayer Players (2D fallback when WebGL off; Three.js renders 3D ground heroes!)
    if (!useThreeWorld) {
      for (const rp of this.net.remotePlayers.values()) {
        if (rp.mountedDragonId) continue;
        if (!rp.alive || rp.x < cx - 40 || rp.x > cx + this.logicalW + 40 || rp.y < cy - 40 || rp.y > cy + this.logicalH + 40) continue;
        drawList.push({
          y: rp.y,
          draw: () => {
            const walkFrame = rp.moving ? Math.floor(rp.anim) % 4 : 0;
            const spr = this.sprites.hero[rp.facing][walkFrame];
            const dx = Math.round(rp.x - cx);
            const dy = Math.round(rp.y - cy);
            const flaggedByMe = this.net.flaggedByMe.has(rp.id);
            const flaggedMe = this.net.flaggedMe.has(rp.id);
            const isAlly = this.net.allies.has(rp.id);

            ctx.save();
            let outlineCol: string | null = null;
            let lw = 2;
            if (flaggedMe && Math.sin(this.time * 16) > 0) {
              outlineCol = '#ff2244'; lw = 2.6;
            } else if (flaggedByMe) {
              outlineCol = '#e61c34'; lw = 2.5;
            } else if (rp.teamColor) {
              outlineCol = rp.teamColor; lw = 2.2;
            } else if (isAlly) {
              outlineCol = '#4ade80'; lw = 2.0;
            }
            if (outlineCol) {
              ctx.strokeStyle = outlineCol;
              ctx.lineWidth = lw;
              ctx.beginPath();
              ctx.ellipse(dx, dy - 7, 10, 12, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (rp.pvpProtected) {
              ctx.strokeStyle = 'rgba(90, 230, 255, 0.85)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(dx, dy - 9, 14, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (rp.hitFlash > 0) ctx.filter = 'brightness(2.3)';
            ctx.drawImage(spr, dx - Math.round(spr.width / 2), dy - spr.height + 3);
            ctx.restore();
          }
        });
      }
    }

    // Alive Hero (Three.js renders Ultra-HD 3D hero when active; 2D canvas keeps server portal beam & tempest ring!)
    const localEqMount = this.isMounted ? this.getEquippedMount() : null;
    if (!localEqMount && !useThreeWorld) {
      drawList.push({
        y: this.player.y,
        draw: () => {
        for (const a of this.afterimages) {
          const spr = this.sprites.hero[a.facing][0];
          ctx.save(); ctx.globalAlpha = (a.life / a.maxLife) * 0.45;
          ctx.drawImage(spr, Math.round(a.x - cx - spr.width / 2), Math.round(a.y - cy - spr.height + 3));
          ctx.restore();
        }
        const moving = Math.hypot(this.player.vx, this.player.vy) > 5;
        const walkFrame = moving ? Math.floor(this.player.anim) % 4 : 0;
        const spr = this.sprites.hero[this.player.facing][walkFrame];
        const breathY = moving ? 1 : 1 + Math.sin(this.time * 3.4) * 0.032;
        const lean = moving ? Math.max(-0.08, Math.min(0.08, this.player.vx / 1100)) : 0;
        const recoil = this.player.attackRecoil > 0 ? 1.07 : 1;
        const dx = Math.round(this.player.x - cx), dy = Math.round(this.player.y - cy + 2);
        ctx.save();
        if (this.net.teamColor) {
          ctx.strokeStyle = this.net.teamColor;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(dx, dy - 9, 10, 12, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (this.pvpProtectTimer > 0 || this.isGuiUntargetable) {
          const pulse = 0.72 + Math.sin(this.time * 6) * 0.22;
          ctx.strokeStyle = this.isGuiUntargetable ? `rgba(56, 189, 248, ${pulse.toFixed(2)})` : 'rgba(90, 230, 255, 0.85)';
          ctx.lineWidth = this.isGuiUntargetable ? 2.2 : 1.5;
          ctx.beginPath(); ctx.arc(dx, dy - 10, this.isGuiUntargetable ? 15 + Math.sin(this.time * 4) * 1.2 : 14, 0, Math.PI * 2); ctx.stroke();
        }
        if (this.hasBuff('team_invuln')) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(dx, dy - 10, 17 + Math.sin(this.time * 9) * 1.5, 0, Math.PI * 2); ctx.stroke();
        } else if (this.player.shield > 0) {
          ctx.strokeStyle = this.hasBuff('reflect_shield') ? '#c084fc' : this.hasBuff('bulwark_shield') ? '#fbbf24' : '#22d3ee';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(dx, dy - 10, 15.5, 0, Math.PI * 2); ctx.stroke();
        }
        if (this.hasBuff('threat_ward') || this.hasBuff('hazard_ward')) {
          ctx.strokeStyle = this.hasBuff('threat_ward') ? 'rgba(232, 121, 249, 0.78)' : 'rgba(45, 212, 191, 0.78)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.ellipse(dx, dy - 1, 16, 8, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
        if (this.hasBuff('invis')) ctx.globalAlpha = 0.34;
        else if (this.isGuiUntargetable) ctx.globalAlpha = 0.72;
        let portalScaleX = recoil;
        let portalScaleY = breathY;
        if (this.serverPortalFx) {
          const p = Math.max(0, Math.min(1, 1 - this.serverPortalFx.timer / this.serverPortalFx.maxTimer));
          if (this.serverPortalFx.phase === 'out') {
            ctx.globalAlpha = Math.max(0.05, 1 - p * 0.95);
            portalScaleX *= 1 - p * 0.55;
            portalScaleY *= 1 + p * 0.65;
          } else {
            ctx.globalAlpha = Math.max(0.15, p);
            portalScaleX *= 0.45 + p * 0.55;
            portalScaleY *= 1.55 - p * 0.55;
          }
          // In-world swirling spooky rift underneath the player
          ctx.save();
          const rx = dx, ry = dy - 3;
          const ringR = this.serverPortalFx.phase === 'out' ? 12 + p * 18 : 26 - p * 8;
          ctx.fillStyle = 'rgba(18, 4, 34, 0.78)';
          ctx.beginPath(); ctx.ellipse(rx, ry, ringR, ringR * 0.56, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(rx, ry, ringR, ringR * 0.56, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.ellipse(rx, ry, ringR * 0.72, ringR * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          const beamAlpha = this.serverPortalFx.phase === 'out' ? p * 0.48 : (1 - p) * 0.55;
          ctx.fillStyle = `rgba(217, 70, 239, ${beamAlpha.toFixed(2)})`;
          ctx.fillRect(rx - 10, ry - 90, 20, 92);
          if (this.serverPortalFx.phase === 'in') {
            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - p).toFixed(2)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(rx, ry, 14 + p * 46, (14 + p * 46) * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
        }
        if (this.player.hitFlash > 0) ctx.filter = 'brightness(2.4)';
        ctx.translate(dx, dy);
        ctx.transform(portalScaleX, 0, lean, portalScaleY, 0, 0);
        ctx.drawImage(spr, -Math.round(spr.width / 2), -spr.height + 1);
        ctx.restore();

        if (this.tempestTimer > 0) {
          ctx.save(); ctx.strokeStyle = '#ffaa44'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(Math.round(this.player.x - cx), Math.round(this.player.y - cy - 3), 18, 11, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      }
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    const dnState = this.getDayNightState();
    this.audio.setNightIntensity(dnState.nightIntensity);
    const mDefLit = MAPS[this.world.id] ?? MAPS.verdant_expanse;
    const cycleSec = ((Date.now() / 1000) % DAY_NIGHT_CYCLE_SEC + DAY_NIGHT_CYCLE_SEC) % DAY_NIGHT_CYCLE_SEC;
    const solar = computeSolarLunarState(cycleSec, DAY_NIGHT_CYCLE_SEC, {
      lava: mDefLit.riverStyle === 'lava' || mDefLit.bossMusic === 'volcanic',
      glacial: mDefLit.riverStyle === 'glacier' || mDefLit.bossMusic === 'glacial',
      isVoid: mDefLit.bossMusic === 'void' || mDefLit.saga === 'eternal_void' || mDefLit.saga === 'void',
      isClock: mDefLit.bossMusic === 'clockwork'
    }, this.redMoonActive);
    const budget = frameBudget;
    if (budget.max3DPointLights > 0 || budget.maxTerrainLights > 0 || budget.nightLightCutouts) {
      this.collectDynamicLights(cx, cy, solar);
      if (budget.maxTerrainLights > 0) this.renderTerrainDynamicLights(ctx, cx, cy, solar, budget);
    } else {
      this.dynamicLights.length = 0;
    }
    const useThreeDragons = this.threeEnemies.isActive();
    if (useThreeDragons) {
      const threeDragons: DragonRenderEntry[] = [];
      const threeHeroes: HeroRenderEntry[] = [];
      const threeSummons: SummonRenderEntry[] = [];

      for (const rp of this.net.remotePlayers.values()) {
        if (!rp.alive) continue;
        if (rp.mountedDragonId) {
          const fallbackAng = rp.facing === 1 ? Math.PI : rp.facing === 2 ? 0 : rp.facing === 3 ? -Math.PI / 2 : Math.PI / 2;
          const dragonAng = rp.dragonBreathing ? (rp.dragonBreathAngle ?? rp.moveAngle ?? fallbackAng) : (rp.moveAngle ?? fallbackAng);
          threeDragons.push({
            id: `rem_${rp.id}`,
            dragonId: rp.mountedDragonId,
            x: rp.x,
            y: rp.y,
            angle: dragonAng,
            level: rp.mountLevel ?? 1,
            moving: rp.moving,
            tailWhip: rp.dragonTailWhip ?? 0,
            breathing: !!rp.dragonBreathing,
            breathAngle: rp.dragonBreathAngle ?? dragonAng,
            cloakColor: rp.teamColor || '#38bdf8',
            hitFlash: rp.hitFlash > 0
          });
        } else {
          const flaggedByMe = this.net.flaggedByMe.has(rp.id);
          const flaggedMe = this.net.flaggedMe.has(rp.id);
          const isAlly = this.net.allies.has(rp.id);
          let outlineColor: string | null = null;
          if (flaggedMe && Math.sin(this.time * 16) > 0) outlineColor = '#ff2244';
          else if (flaggedByMe) outlineColor = '#e61c34';
          else if (rp.teamColor) outlineColor = rp.teamColor;
          else if (isAlly) outlineColor = '#4ade80';
          const fallbackAng = rp.facing === 1 ? Math.PI : rp.facing === 2 ? 0 : rp.facing === 3 ? -Math.PI / 2 : Math.PI / 2;
          threeHeroes.push({
            id: `rem_${rp.id}`,
            x: rp.x,
            y: rp.y,
            angle: rp.moveAngle ?? fallbackAng,
            aimAngle: rp.aimAngle ?? rp.moveAngle ?? fallbackAng,
            aimActive: !!rp.aimActive,
            castAnim: rp.castAnim ?? null,
            moving: (rp.actualSpeed ?? (rp.moving ? 84 : 0)) > 4,
            speed: rp.actualSpeed ?? (rp.moving ? 84 : 0),
            anim: rp.anim,
            characterClass: rp.characterClass ?? 'damage_dealer',
            cloakColor: rp.teamColor || (rp.characterClass === 'support' ? '#38bdf8' : '#d93848'),
            hitFlash: rp.hitFlash > 0,
            outlineColor,
            pvpProtected: rp.pvpProtected
          });
        }
      }
      if (!this.dead && localEqMount) {
        const moving = Math.hypot(this.player.vx, this.player.vy) > 5;
        const breathing = !!this.dragonBreathState?.active;
        const breathAng = this.dragonBreathState?.angle ?? this.playerMoveAngle;
        let opacity = this.hasBuff('invis') ? 0.34 : this.isGuiUntargetable ? 0.72 : 1;
        let scaleX = 1;
        let scaleY = 1;
        if (this.serverPortalFx) {
          const p = Math.max(0, Math.min(1, 1 - this.serverPortalFx.timer / this.serverPortalFx.maxTimer));
          if (this.serverPortalFx.phase === 'out') {
            opacity = Math.max(0.05, 1 - p * 0.95);
            scaleX = 1 - p * 0.55;
            scaleY = 1 + p * 0.35;
          } else {
            opacity = Math.max(0.15, p);
            scaleX = 0.45 + p * 0.55;
            scaleY = 1.35 - p * 0.35;
          }
        }
        threeDragons.push({
          id: 'local_player',
          dragonId: localEqMount.dragonId,
          x: this.player.x,
          y: this.player.y + 2,
          angle: breathing ? breathAng : this.playerMoveAngle,
          level: localEqMount.level,
          moving,
          tailWhip: this.dragonTailWhipTimer,
          breathing,
          breathAngle: breathAng,
          cloakColor: this.net.teamColor || '#d93848',
          opacity,
          hitFlash: this.player.hitFlash > 0,
          scaleX,
          scaleY
        });
      } else if (!this.dead) {
        const moving = this.playerGroundSpeed > 4;
        let opacity = this.hasBuff('invis') ? 0.34 : this.isGuiUntargetable ? 0.72 : 1;
        let scaleX = 1;
        let scaleY = 1;
        if (this.serverPortalFx) {
          const p = Math.max(0, Math.min(1, 1 - this.serverPortalFx.timer / this.serverPortalFx.maxTimer));
          if (this.serverPortalFx.phase === 'out') {
            opacity = Math.max(0.05, 1 - p * 0.95);
            scaleX = 1 - p * 0.55;
            scaleY = 1 + p * 0.45;
          } else {
            opacity = Math.max(0.15, p);
            scaleX = 0.45 + p * 0.55;
            scaleY = 1.4 - p * 0.4;
          }
        }
        const localAim = this.getAuthoritativeAim(false);
        threeHeroes.push({
          id: 'local_player',
          x: this.player.x,
          y: this.player.y + 2,
          angle: this.playerMoveAngle,
          aimAngle: localAim.angle,
          aimActive: localAim.active,
          castAnim: this.castPoseTimer > 0 ? this.castAnimState : null,
          moving,
          speed: this.playerGroundSpeed,
          anim: this.player.anim,
          characterClass: this.characterClass,
          cloakColor: this.net.teamColor || (this.characterClass === 'support' ? '#38bdf8' : '#d93848'),
          opacity,
          hitFlash: this.player.hitFlash > 0,
          recoil: this.player.attackRecoil,
          castPose: this.castPoseTimer > 0 ? 1 - this.castPoseTimer / Math.max(0.05, this.castPoseDur) : 0,
          scaleX,
          scaleY,
          outlineColor: this.net.teamColor || null,
          skinTier:
            this.equipped.armor?.rarity === 'unique'
              ? 'legendary'
              : this.equipped.armor?.rarity === 'rare' || this.equipped.armor?.rarity === 'magic'
              ? 'rare'
              : 'common',
          pvpProtected: this.pvpProtectTimer > 0 || this.isGuiUntargetable,
          hasShield: this.player.shield > 0,
          shieldColor: this.hasBuff('reflect_shield') ? 0xc084fc : this.hasBuff('bulwark_shield') ? 0xfbbf24 : 0x22d3ee,
          hasInvuln: this.hasBuff('team_invuln'),
          hasWard: this.hasBuff('threat_ward') || this.hasBuff('hazard_ward'),
          wardColor: this.hasBuff('threat_ward') ? 0xe879f9 : 0x2dd4bf
        });
      }

      for (const u of this.summonUnits) {
        if (u.dead) continue;
        threeSummons.push({ id: `loc_${u.id}`, skillId: u.skillId, x: u.x, y: u.y, facing: u.facing, anim: u.anim, hitFlash: u.hitFlash > 0 });
      }
      for (const [owner, units] of this.net.remoteSummons.entries()) {
        for (const u of units) {
          threeSummons.push({ id: `rem_${owner}_${u.id}`, skillId: u.skillId, x: u.x, y: u.y, facing: u.facing, anim: this.time * 4 + u.id, opacity: 0.9 });
        }
      }

      const threeStrikes: DragonStrikeEntry[] = [];
      for (const st of this.dragonStrikes) {
        if (st.timer < 0) continue;
        threeStrikes.push({ x: st.x, y: st.y, progress: st.timer / st.duration, dragonId: st.dragonId });
      }
      const mDef = MAPS[this.world.id] ?? MAPS.verdant_expanse;
      this.threeEnemies.render(
        this.world.enemies, cx, cy, this.logicalW, this.logicalH,
        this.time, this.lastFrameDt, dnState.nightIntensity, this.mobileMode,
        threeDragons, threeStrikes,
        {
          terrain: this.resolution.scale >= .75 ? this.world : undefined,
          props: this.propGrid.query(this.world.props, cx-56, cy-56, cx+this.logicalW+56, cy+this.logicalH+56),
          critters: this.world.critters,
          hazards: this.world.worldHazards,
          heroes: threeHeroes,
          summons: threeSummons,
          remotePlayers: this.net.remotePlayers,
          playerX: this.player.x,
          playerY: this.player.y,
          biomeTheme: mDef.bossMusic,
          saga: mDef.saga,
          riverStyle: mDef.riverStyle,
          epochSec,
          hiddenPropId: this.afkEvent?.propId ?? undefined
        },
        solar,
        this.dynamicLights,
        budget,
        this.gfxSettings.flashIntensity,
        this.redMoonActive
      );
    }

    // Mobile-only aim indicator & closest-threat lock reticle (never shown on desktop PC!)
    if (this.mobileMode && this.started && !this.dead && !this.isGuiUntargetable) {
      const px = Math.round(this.player.x - cx);
      const py = Math.round(this.player.y - 6 - cy);
      const ang = this.mobileAimAngle;
      ctx.save();
      if (this.mobileAimTarget?.isThreat) {
        const tx = Math.round(this.mobileAimTarget.x - cx);
        const ty = Math.round(this.mobileAimTarget.y + 4 - cy);
        const pulse = 1 + Math.sin(this.time * 8) * 0.1;
        ctx.strokeStyle = 'rgba(255, 92, 119, 0.92)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(tx, ty, 13 * pulse, 8 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(px + Math.cos(ang) * 14, py + Math.sin(ang) * 14); ctx.lineTo(tx, ty - 4); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fb7185';
      } else {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      }
      // Subtle directional chevron orbiting the hero showing active aim direction
      const ax = px + Math.cos(ang) * 15;
      const ay = py + Math.sin(ang) * 15;
      ctx.beginPath();
      ctx.moveTo(ax + Math.cos(ang) * 4, ay + Math.sin(ang) * 4);
      ctx.lineTo(ax + Math.cos(ang + 2.35) * 3.5, ay + Math.sin(ang + 2.35) * 3.5);
      ctx.lineTo(ax + Math.cos(ang - 2.35) * 3.5, ay + Math.sin(ang - 2.35) * 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 1b. Interactive Disconnected Biome Grass Patches (skipped in Ultra Smooth mode for max FPS!)
    const gPatches = this.world.grassPatches;
    if (gPatches && gPatches.length > 0 && frameBudget.terrainAnimations) {
      const windT = this.time;
      const gCap = this.mobileMode ? 180 : 440;
      let drawn = 0;
      ctx.save();
      ctx.lineCap = 'round';
      for (let gi = 0; gi < gPatches.length && drawn < gCap; gi++) {
        const gp = gPatches[gi];
        if ((gp.regrowTimer ?? 0) > 0) continue;
        if (gp.x < cx - 22 || gp.x > cx + this.logicalW + 22 || gp.y < cy - 22 || gp.y > cy + this.logicalH + 22) continue;
        drawn++;
        const sx = gp.x - cx;
        const sy = gp.y - cy;
        const liveScale = Math.max(0.24, 1 - gp.eaten * 0.72);
        const isFire = gp.kind === 'fire_lava';
        const wind = Math.sin(windT * (isFire ? 3.8 : 2.1) + gp.phase) * (gp.kind === 'short_dry' ? 1.1 : 2.2);
        const bendPx = gp.bend * (gp.kind === 'short_dry' ? 3.2 : 6.2);
        const bx = gp.bendDirX * bendPx;
        const by = gp.bendDirY * (bendPx * 0.35);

        // Subtle patch base shadow for grounded look
        ctx.fillStyle = isFire ? 'rgba(180,32,8,0.24)' : 'rgba(6,10,8,0.22)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 1, 7.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const blades = gp.blades;
        for (let b = 0; b < blades; b++) {
          const frac = blades > 1 ? b / (blades - 1) - 0.5 : 0;
          const ox = frac * 11;
          const oy = Math.sin(gp.phase + b * 2.1) * 2.2;
          const h = gp.height * liveScale * (0.76 + (b % 3) * 0.14) * (1 - gp.bend * 0.52);
          const sway = wind + frac * 2.6 + bx;
          ctx.lineWidth = gp.kind === 'short_dry' ? 1.1 : 1.5;
          ctx.strokeStyle = gp.color;
          ctx.beginPath();
          ctx.moveTo(sx + ox, sy + oy);
          ctx.lineTo(sx + ox + sway * 0.55, sy + oy - h * 0.58 + by * 0.5);
          ctx.stroke();

          ctx.strokeStyle = gp.tipColor;
          ctx.beginPath();
          ctx.moveTo(sx + ox + sway * 0.55, sy + oy - h * 0.58 + by * 0.5);
          ctx.lineTo(sx + ox + sway, sy + oy - h + by);
          ctx.stroke();

          // Flickering burning ember tip on lava-map red fire grass!
          if (isFire && (b + Math.floor(windT * 9 + gi)) % 3 === 0) {
            ctx.fillStyle = Math.sin(windT * 14 + b + gp.phase) > 0 ? '#ffe066' : '#ff5a1a';
            ctx.fillRect(sx + ox + sway - 1, sy + oy - h + by - 2, 2, 2.2);
          }
        }
      }
      ctx.restore();
    }

    // 5. Projectiles & Lightning Arcs (gem-styled colors, flames, sparkles, frost, poison, void & prismatic omni!)
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x - cx), py = Math.round(pr.y - cy);
      const gs = pr.gemStyle;
      const drawCol = gs === 'omni'
        ? ['#f43f5e', '#facc15', '#4ade80', '#38bdf8', '#c084fc'][Math.floor((this.time * 14 + pr.id) % 5)]
        : pr.color;
      const coreCol = pr.gemCore || '#fff';
      const accCol = pr.gemAccent || drawCol;

      if (pr.fromPlayer && (pr.kind === 'arrow' || pr.kind === 'fire_arrow' || pr.kind === 'spirit_arrow')) {
        const a = Math.atan2(pr.vy, pr.vx);
        ctx.save();
        ctx.translate(px, py); ctx.rotate(a);
        if (gs === 'flame' || gs === 'solar_flame' || gs === 'magma') {
          ctx.fillStyle = accCol; ctx.globalAlpha = 0.55;
          ctx.fillRect(-10, -2.5, 9, 5);
          ctx.globalAlpha = 1;
        } else if (gs === 'spark' || gs === 'spark_arc' || gs === 'sparkle_gold' || gs === 'omni') {
          ctx.fillStyle = accCol;
          ctx.fillRect(-8, -2, 3, 1); ctx.fillRect(-6, 2, 3, 1);
          ctx.fillRect(-2, -3, 2, 6);
        } else if (gs === 'poison') {
          ctx.fillStyle = accCol; ctx.globalAlpha = 0.7;
          ctx.fillRect(-8, -2, 2, 2); ctx.fillRect(-5, 1.5, 2, 2);
          ctx.globalAlpha = 1;
        } else if (gs === 'frost' || gs === 'frost_nova') {
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(0, -3.5); ctx.lineTo(-6, 0); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill();
        } else if (gs === 'void' || gs === 'shadow' || gs === 'blood') {
          ctx.fillStyle = accCol; ctx.globalAlpha = 0.55;
          ctx.beginPath(); ctx.arc(-2, 0, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#121216'; ctx.fillRect(-5, -1, 10, 3);
        ctx.fillStyle = drawCol; ctx.fillRect(-4, 0, 8, 1.5);
        ctx.fillStyle = coreCol; ctx.fillRect(2, -1, 2.5, 3);
        ctx.restore();
      } else if (gs) {
        ctx.save();
        // Distinct styled glow/halo behind gem-modified spells & bolts
        ctx.globalAlpha = gs === 'void' || gs === 'solar_flame' || gs === 'omni' ? 0.52 : 0.42;
        ctx.fillStyle = accCol;
        if (gs === 'frost' || gs === 'frost_nova' || gs === 'prism') {
          ctx.translate(px, py); ctx.rotate(this.time * 8 + pr.id);
          ctx.fillRect(-4.5, -4.5, 9, 9);
        } else if (gs === 'spark' || gs === 'spark_arc' || gs === 'sparkle_gold') {
          ctx.fillRect(px - 5, py - 1, 10, 2);
          ctx.fillRect(px - 1, py - 5, 2, 10);
        } else if (gs === 'poison') {
          ctx.beginPath(); ctx.arc(px, py, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#a3e635'; ctx.fillRect(px - 2, py + 3, 2, 2);
        } else {
          ctx.beginPath(); ctx.arc(px, py, gs === 'magma' || gs === 'solar_flame' ? 5.8 : 4.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = '#121216'; ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = drawCol; ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = coreCol; ctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        ctx.fillStyle = '#121216'; ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = pr.color; ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = '#fff'; ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }
    for (const arc of this.lightningArcs) {
      ctx.save(); ctx.strokeStyle = arc.color; ctx.lineWidth = 2; ctx.globalAlpha = arc.life / arc.maxLife;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x - cx, pt.y - cy) : ctx.lineTo(pt.x - cx, pt.y - cy)));
      ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    }

    // 6. Particles (single save/restore outside loop for crisp high FPS!)
    ctx.save();
    for (const p of this.particles) {
      const px = Math.round(p.x - cx), py = Math.round(p.y - cy);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      if (p.leaf) {
        ctx.save();
        ctx.translate(px, py); ctx.rotate(p.rot ?? 0);
        ctx.fillRect(-1, -1, 3, 2);
        ctx.restore();
      } else {
        ctx.fillRect(px, py, p.size, p.size);
      }
    }
    ctx.restore();

    // Phase 3: Keyframed Skill VFX Bursts (steam vents, phantom train, ice walls, tendrils, spiders, debris & secondary bursts!)
    this.skillVfx.renderBursts(ctx, cx, cy, this.logicalW, this.logicalH, this.time, frameBudget.ultraSmooth || this.resolution.scale < .75);

    // (Legacy flat 2D circular prop glow pass replaced with real 3D WebGL volumetric light shaders in threeWorld.ts!)

    const curT = TERRITORIES[getTerritoryAt(this.world, this.player.x, this.player.y)];
    if (curT.tintOverlay) { ctx.fillStyle = curT.tintOverlay; ctx.fillRect(0, 0, this.logicalW, this.logicalH); }

    // 8. NATIVE HD OVERLAY PASS — Apply atmosphere/bloom beneath text so nameplates & warnings stay razor-sharp!
    const hdScaleX = this.cssW / this.logicalW;
    const hdScaleY = this.cssH / this.logicalH;
    this.renderAtmosphericPipeline(octx, cx, cy, toScreenX(this.player.x), toScreenY(this.player.y - 8), solar, budget);

    // 8a. Native HD Mounted Dragons (local + remote, naturally soaring above terrain, props & 3D ground enemies!)
    const hdDragons: Array<{
      y: number;
      draw: () => void;
    }> = [];
    for (const rp of this.net.remotePlayers.values()) {
      if (!rp.alive || !rp.mountedDragonId) continue;
      const cullPad = 96;
      if (rp.x < cx - cullPad || rp.x > cx + this.logicalW + cullPad || rp.y < cy - cullPad || rp.y > cy + this.logicalH + cullPad) continue;
      hdDragons.push({
        y: rp.y,
        draw: () => {
          const fallbackAng = rp.facing === 1 ? Math.PI : rp.facing === 2 ? 0 : rp.facing === 3 ? -Math.PI / 2 : Math.PI / 2;
          const dragonAng = rp.dragonBreathing ? (rp.dragonBreathAngle ?? rp.moveAngle ?? fallbackAng) : (rp.moveAngle ?? fallbackAng);
          const dragonFaceLeft = rp.dragonBreathing
            ? (Math.abs(Math.cos(dragonAng)) > 0.08 ? Math.cos(dragonAng) < 0 : rp.faceLeft)
            : rp.faceLeft;
          const flaggedByMe = this.net.flaggedByMe.has(rp.id);
          const flaggedMe = this.net.flaggedMe.has(rp.id);
          const isAlly = this.net.allies.has(rp.id);
          let outlineCol: string | null = null;
          let lw = 2;
          if (flaggedMe && Math.sin(this.time * 16) > 0) { outlineCol = '#ff2244'; lw = 2.6; }
          else if (flaggedByMe) { outlineCol = '#e61c34'; lw = 2.5; }
          else if (rp.teamColor) { outlineCol = rp.teamColor; lw = 2.2; }
          else if (isAlly) { outlineCol = '#4ade80'; lw = 2.0; }

          octx.save();
          octx.translate(toScreenX(rp.x), toScreenY(rp.y));
          octx.scale(hdScaleX, hdScaleY);
          if (outlineCol) {
            octx.strokeStyle = outlineCol;
            octx.lineWidth = lw;
            octx.beginPath(); octx.ellipse(0, 6, 25, 12, 0, 0, Math.PI * 2); octx.stroke();
          }
          if (rp.pvpProtected) {
            octx.strokeStyle = 'rgba(90, 230, 255, 0.85)';
            octx.lineWidth = 1.5;
            octx.beginPath(); octx.arc(0, -10, 25, 0, Math.PI * 2); octx.stroke();
          }
          if (!this.threeEnemies.dragonReady(rp.mountedDragonId!)) {
            if (rp.hitFlash > 0) octx.filter = 'brightness(2.2)';
            drawMountedDragon(
              octx, 0, 0, dragonAng, this.time, rp.mountedDragonId!, rp.mountLevel ?? 1,
              rp.moving, rp.dragonTailWhip ?? 0, !!rp.dragonBreathing, rp.dragonBreathAngle ?? dragonAng,
              rp.teamColor || '#38bdf8', dragonFaceLeft
            );
          }
          octx.restore();
        }
      });
    }
    if (!this.dead && localEqMount) {
      hdDragons.push({
        y: this.player.y,
        draw: () => {
          const moving = Math.hypot(this.player.vx, this.player.vy) > 5;
          const breathing = !!this.dragonBreathState?.active;
          const breathAng = this.dragonBreathState?.angle ?? this.playerMoveAngle;
          const dragonAng = breathing ? breathAng : this.playerMoveAngle;
          const dragonFaceLeft = breathing
            ? (Math.abs(Math.cos(breathAng)) > 0.08 ? Math.cos(breathAng) < 0 : this.playerFaceLeft)
            : this.playerFaceLeft;

          octx.save();
          octx.translate(toScreenX(this.player.x), toScreenY(this.player.y + 2));
          octx.scale(hdScaleX, hdScaleY);
          if (this.net.teamColor) {
            octx.strokeStyle = this.net.teamColor;
            octx.lineWidth = 2;
            octx.beginPath(); octx.ellipse(0, 6, 25, 12, 0, 0, Math.PI * 2); octx.stroke();
          }
          if (this.pvpProtectTimer > 0 || this.isGuiUntargetable) {
            const pulse = 0.72 + Math.sin(this.time * 6) * 0.22;
            octx.strokeStyle = this.isGuiUntargetable ? `rgba(56, 189, 248, ${pulse.toFixed(2)})` : 'rgba(90, 230, 255, 0.85)';
            octx.lineWidth = this.isGuiUntargetable ? 2.2 : 1.5;
            octx.beginPath(); octx.arc(0, -10, this.isGuiUntargetable ? 26 + Math.sin(this.time * 4) * 1.4 : 25, 0, Math.PI * 2); octx.stroke();
          }
          if (this.hasBuff('team_invuln')) {
            octx.strokeStyle = '#fde047';
            octx.lineWidth = 2.6;
            octx.beginPath(); octx.arc(0, -10, 28 + Math.sin(this.time * 9) * 1.6, 0, Math.PI * 2); octx.stroke();
          } else if (this.player.shield > 0) {
            octx.strokeStyle = this.hasBuff('reflect_shield') ? '#c084fc' : this.hasBuff('bulwark_shield') ? '#fbbf24' : '#22d3ee';
            octx.lineWidth = 2;
            octx.beginPath(); octx.arc(0, -10, 26, 0, Math.PI * 2); octx.stroke();
          }
          if (this.hasBuff('threat_ward') || this.hasBuff('hazard_ward')) {
            octx.strokeStyle = this.hasBuff('threat_ward') ? 'rgba(232, 121, 249, 0.78)' : 'rgba(45, 212, 191, 0.78)';
            octx.lineWidth = 1.4;
            octx.setLineDash([4, 3]);
            octx.beginPath(); octx.ellipse(0, 6, 29, 14, 0, 0, Math.PI * 2); octx.stroke();
            octx.setLineDash([]);
          }
          if (this.hasBuff('invis')) octx.globalAlpha = 0.34;
          else if (this.isGuiUntargetable) octx.globalAlpha = 0.72;
          if (this.serverPortalFx) {
            const p = Math.max(0, Math.min(1, 1 - this.serverPortalFx.timer / this.serverPortalFx.maxTimer));
            if (this.serverPortalFx.phase === 'out') {
              octx.globalAlpha = Math.max(0.05, 1 - p * 0.95);
              octx.scale(1 - p * 0.55, 1 + p * 0.35);
            } else {
              octx.globalAlpha = Math.max(0.15, p);
              octx.scale(0.45 + p * 0.55, 1.35 - p * 0.35);
            }
          }
          if (!this.threeEnemies.dragonReady(localEqMount.dragonId)) {
            if (this.player.hitFlash > 0) octx.filter = 'brightness(2.2)';
            drawMountedDragon(
              octx, 0, 0, dragonAng, this.time, localEqMount.dragonId, localEqMount.level, moving,
              this.dragonTailWhipTimer, breathing, breathAng,
              this.net.teamColor || '#d93848', dragonFaceLeft
            );
          }
          octx.restore();
        }
      });
    }
    hdDragons.sort((a, b) => a.y - b.y);
    for (const d of hdDragons) d.draw();

    // 8b. Falling Dragon Strikes (2D fallback only — WebGL renders 3D spikes/meteors/lances in Three.js!)
    if (!useThreeDragons) {
      for (const st of this.dragonStrikes) {
        if (st.timer < 0) continue;
        octx.save();
        octx.translate(toScreenX(st.x), toScreenY(st.y));
        octx.scale(hdScaleX, hdScaleY);
        drawDragonSkillStrike(octx, 0, 0, st.timer / st.duration, st.dragonId);
        octx.restore();
      }
    }

    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    // Void Breach Portal floating countdown
    if (this.voidState.activePortal) {
      const vp = this.voidState.activePortal;
      const sxp = toScreenX(vp.x), syp = toScreenY(vp.y - 34);
      octx.font = '700 12px Inter, system-ui, sans-serif';
      octx.fillStyle = 'rgba(18, 6, 30, 0.88)';
      octx.strokeStyle = '#e06bff';
      octx.lineWidth = 1.5;
      const txt = `VOID BREACH • ${Math.ceil(vp.remaining)}s`;
      const tw = octx.measureText(txt).width + 18;
      octx.beginPath(); octx.roundRect(sxp - tw / 2, syp - 11, tw, 22, 6); octx.fill(); octx.stroke();
      octx.fillStyle = '#f4b3ff';
      octx.fillText(txt, sxp, syp);
    }

    // Summon HP bars & clean race tags
    for (const u of this.summonUnits) {
      if (u.dead || u.x < cx - 30 || u.x > cx + this.logicalW + 30) continue;
      const ux = toScreenX(u.x), uy = toScreenY(u.y - 24);
      const col = SUMMON_SKILLS[u.skillId].color;
      octx.fillStyle = 'rgba(10,12,18,0.85)';
      octx.fillRect(ux - 16, uy - 2, 32, 4);
      octx.fillStyle = col;
      octx.fillRect(ux - 15, uy - 1, Math.max(1, (u.hp / u.maxHp) * 30), 2);
    }

    // Enemy Levels, Names & Boss Bars (decluttered on mobile for undamaged normal mobs)
    for (const e of this.world.enemies) {
      if (e.dead || e.rarity === 'elite_boss') continue;
      if (e.x < cx - 40 || e.x > cx + this.logicalW + 40 || e.y < cy - 50 || e.y > cy + this.logicalH + 40) continue;
      const hideMobText = this.mobileMode && e.rarity === 'normal' && e.hp >= e.maxHp;
      if (hideMobText) continue;
      const ex = toScreenX(e.x), ey = toScreenY(e.y - e.radius - (e.rarity === 'miniboss' ? 24 : 15));
      if (!(this.mobileMode && e.rarity === 'normal')) {
        octx.font = e.rarity === 'miniboss' ? '700 10.5px Inter, system-ui, sans-serif' : '600 9.5px Inter, system-ui, sans-serif';
        const label = e.rarity === 'miniboss' ? `★ ${e.name} (Lv.${e.level})` : `Lv.${e.level}`;
        octx.fillStyle = 'rgba(0,0,0,0.78)';
        octx.fillText(label, ex + 1, ey + 1);
        octx.fillStyle = e.rarity === 'miniboss' ? '#ffae42' : e.rarity === 'rare' ? '#f5d76e' : e.rarity === 'magic' ? '#82b0ff' : '#f1f5f9';
        octx.fillText(label, ex, ey);
      }
      if (e.hp < e.maxHp || e.rarity !== 'normal') {
        const bw = e.rarity === 'miniboss' ? 54 : e.rarity === 'rare' ? 40 : 30;
        octx.fillStyle = 'rgba(12,12,16,0.86)';
        octx.fillRect(ex - bw / 2 - 1, ey + 6, bw + 2, 4);
        octx.fillStyle = e.rarity === 'miniboss' ? '#ff8b2e' : e.rarity === 'rare' ? '#f5c742' : '#e04248';
        octx.fillRect(ex - bw / 2, ey + 7, Math.max(1, (e.hp / e.maxHp) * bw), 2);
      }
    }

    // Minimalist Cached Loot Labels (capped 5 mobile / 10 desktop to keep combat clear!)
    const maxLabels = this.mobileMode ? 5 : 10;
    const labelRects: { x: number; y: number; w: number; h: number }[] = [];
    const visLoot = this.groundLoot
      .filter((l) => {
        if (!l.label || l.kind === 'hp_globe' || l.kind === 'mana_globe') return false;
        if (l.x < cx - 32 || l.x > cx + this.logicalW + 32 || l.y < cy - 26 || l.y > cy + this.logicalH + 26) return false;
        if (this.hoveredLoot === l) return true;
        const highTier = l.item?.rarity === 'unique' || l.item?.rarity === 'rare' || l.kind === 'summon_skill' || l.kind === 'gem' || l.kind === 'currency' || !!l.isBossDrop;
        if (highTier) return true;
        return Math.hypot(l.x - this.player.x, l.y - this.player.y) <= 65;
      })
      .sort((a, b) => {
        const ap = a === this.hoveredLoot ? 3 : a.item?.rarity === 'unique' || a.isBossDrop ? 2 : 0;
        const bp = b === this.hoveredLoot ? 3 : b.item?.rarity === 'unique' || b.isBossDrop ? 2 : 0;
        if (ap !== bp) return bp - ap;
        return Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y);
      })
      .slice(0, maxLabels);
    octx.font = this.mobileMode ? '600 8.5px Inter, system-ui, sans-serif' : '600 9.5px Inter, system-ui, sans-serif';
    const th = this.mobileMode ? 13 : 14;
    for (const l of visLoot) {
      const elig = this.canPickupLoot(l);
      const text = !elig.ok && elig.reason
        ? `${l.label} • ${elig.reason}`
        : l.isDuplicate
        ? `${l.label} (Dup)`
        : l.label;
      if (l._cachedLabel !== text) {
        l._cachedLabel = text;
        l._cachedW = Math.ceil(octx.measureText(text).width) + 10;
      }
      const tw = l._cachedW ?? 48;
      let rx = Math.round(toScreenX(l.x) - tw / 2);
      let ry = Math.round(toScreenY(l.y - l.z - 14) - th / 2);
      rx = Math.max(4, Math.min(this.cssW - tw - 4, rx));
      for (let g = 0; g < 6; g++) {
        const hit = labelRects.find((r) => !(rx + tw + 3 < r.x || rx > r.x + r.w + 3 || ry + th + 2 < r.y || ry > r.y + r.h + 2));
        if (!hit) break;
        ry = hit.y - th - 2;
      }
      labelRects.push({ x: rx, y: ry, w: tw, h: th });
      const hovered = this.hoveredLoot === l;
      const blink = l.life < 5 ? 0.35 + 0.65 * Math.abs(Math.sin(this.time * 10)) : 1;
      octx.save();
      if (blink < 0.99) octx.globalAlpha = blink;
      octx.fillStyle = hovered ? 'rgba(34, 28, 20, 0.9)' : 'rgba(10, 13, 22, 0.72)';
      octx.strokeStyle = hovered ? '#ffffff' : l.color;
      octx.lineWidth = hovered ? 1.3 : 0.8;
      octx.beginPath(); octx.roundRect(rx, ry, tw, th, 3); octx.fill(); octx.stroke();
      octx.fillStyle = l.color;
      octx.fillText(text, rx + tw / 2, ry + th / 2 + 0.5);
      octx.restore();
    }

    // Remote Player HD Nameplates (with enemy/ally/team badges!)
    octx.font = '700 11px Inter, system-ui, sans-serif';
    for (const rp of this.net.remotePlayers.values()) {
      const cullPad = rp.mountedDragonId ? 96 : 36;
      if (!rp.alive || rp.x < cx - cullPad || rp.x > cx + this.logicalW + cullPad) continue;
      const rx = toScreenX(rp.x), ry = toScreenY(rp.y - (rp.mountedDragonId ? 48 : 30));
      const flaggedMe = this.net.flaggedMe.has(rp.id);
      const flaggedByMe = this.net.flaggedByMe.has(rp.id);
      const isAlly = this.net.allies.has(rp.id);
      const isFriend = this.net.friends.has(rp.id);
      const tag = flaggedMe ? '⚠ ENEMY' : flaggedByMe ? '⚔ FLAGGED' : isAlly ? '🛡 ALLY' : isFriend ? '★' : '';
      const mountTag = rp.mountedDragonId ? '🐉 ' : '';
      const nameTxt = `${tag ? tag + ' ' : ''}${mountTag}${rp.username} (Lv.${rp.level})`;
      octx.fillStyle = 'rgba(0,0,0,0.85)';
      octx.fillText(nameTxt, rx + 1, ry + 1);
      octx.fillStyle = flaggedMe || flaggedByMe ? '#ff5c77' : isAlly ? '#4ade80' : rp.teamColor || '#f1f5f9';
      octx.fillText(nameTxt, rx, ry);
      // HP bar
      octx.fillStyle = 'rgba(10,12,18,0.85)';
      octx.fillRect(rx - 20, ry + 8, 40, 4);
      octx.fillStyle = flaggedByMe || flaggedMe ? '#ef4444' : '#38bdf8';
      octx.fillRect(rx - 19, ry + 9, Math.max(1, (rp.hp / Math.max(1, rp.maxHp)) * 38), 2);
      // Glowing live voice chat speaking indicator above remote player
      if (this.voice?.isPeerSpeaking(rp.id)) {
        const pulse = 0.72 + Math.sin(this.time * 16) * 0.28;
        const isTeam = !!this.net.teamId && rp.teamId === this.net.teamId;
        octx.save();
        octx.globalAlpha = pulse;
        octx.font = '700 12px Inter, system-ui, sans-serif';
        octx.textAlign = 'center';
        octx.fillStyle = isTeam ? '#4ade80' : '#facc15';
        octx.fillText('🔊', rx, ry - 11);
        octx.restore();
      }
    }

    // Glowing speaking indicator above local hero when talking
    if (this.voice?.isPeerSpeaking('__local__')) {
      const lx = toScreenX(this.player.x);
      const ly = toScreenY(this.player.y - (this.isMounted ? 56 : 40));
      const pulse = 0.72 + Math.sin(this.time * 16) * 0.28;
      octx.save();
      octx.globalAlpha = pulse;
      octx.font = '700 12px Inter, system-ui, sans-serif';
      octx.textAlign = 'center';
      octx.fillStyle = this.voice.speakMode === 'team' ? '#4ade80' : '#facc15';
      octx.fillText(this.voice.speakMode === 'team' ? '🎤 TEAM' : '🎤', lx, ly);
      octx.restore();
    }

    // HD Speech Cloud Bubbles above speaking players (Global & Quick Chat)
    const bubbleNow = performance.now();
    for (const [bid, b] of this.chatBubbles.entries()) {
      const ageSec = (bubbleNow - b.createdAt) / 1000;
      if (ageSec >= b.duration) {
        this.chatBubbles.delete(bid);
        continue;
      }
      if (bid === '__local__') {
        this.drawSpeechCloud(
          octx,
          toScreenX(this.player.x),
          toScreenY(this.player.y - 30),
          b.text,
          ageSec,
          b.duration,
          b.isQuick
        );
      } else {
        const rp = this.net.remotePlayers.get(bid);
        if (!rp || !rp.alive || rp.x < cx - 36 || rp.x > cx + this.logicalW + 36) continue;
        this.drawSpeechCloud(
          octx,
          toScreenX(rp.x),
          toScreenY(rp.y - 44),
          b.text,
          ageSec,
          b.duration,
          b.isQuick
        );
      }
    }

    // Co-op Team Member Mini Directional Guide Cursors + Distance (PC & Mobile; same map only!)
    if (this.net.teamId && this.net.remotePlayers.size > 0) {
      const nowMs = Date.now();
      const padL = this.mobileMode ? 44 : 52;
      const padR = this.mobileMode ? 112 : 185;
      const padT = this.mobileMode ? 66 : 78;
      const padB = this.mobileMode ? 94 : 98;
      const minX = padL, maxX = Math.max(padL + 40, this.cssW - padR);
      const minY = padT, maxY = Math.max(padT + 40, this.cssH - padB);
      const midX = this.cssW * 0.5;
      const midY = this.cssH * 0.5;

      for (const rp of this.net.remotePlayers.values()) {
        if (rp.teamId !== this.net.teamId || !rp.alive) continue;
        // Hide directional guide automatically if teammate is on a different map
        const vit = this.net.teamVitals.get(rp.id);
        if (vit?.mapId && vit.mapId !== this.world.id) continue;

        const sx = toScreenX(rp.x);
        const sy = toScreenY(rp.y - 16);
        const distPx = Math.hypot(rp.x - this.player.x, rp.y - this.player.y);
        const distM = Math.max(1, Math.round(distPx / 32));
        const distTxt = `${distM}m`;
        const isHighlighted =
          this.hoveredTeammateId === rp.id ||
          ((this.teammateMapPings.get(rp.id)?.expiresAt ?? 0) > nowMs);
        const guideCol = isHighlighted
          ? (Math.sin(this.time * 16) > 0 ? '#4ade80' : '#bbf7d0')
          : (rp.teamColor || '#38bdf8');

        const onScreen = sx >= minX - 18 && sx <= maxX + 18 && sy >= minY - 18 && sy <= maxY + 18;
        if (onScreen) {
          if (distPx > 140) {
            octx.save();
            octx.font = `700 ${this.mobileMode ? 9 : 10}px Inter, system-ui, sans-serif`;
            octx.textAlign = 'center';
            octx.textBaseline = 'middle';
            const tagY = sy - 36;
            const tw = octx.measureText(distTxt).width + 10;
            octx.fillStyle = 'rgba(8, 12, 22, 0.78)';
            octx.strokeStyle = guideCol;
            octx.lineWidth = 1.2;
            octx.beginPath();
            octx.roundRect(sx - tw / 2, tagY - 7, tw, 14, 7);
            octx.fill();
            octx.stroke();
            octx.fillStyle = guideCol;
            octx.fillText(distTxt, sx, tagY + 0.5);
            octx.restore();
          }
          continue;
        }

        // Off-screen: clamp co-op directional guide arrow + short name + distance along safe viewport edge
        const vx = sx - midX;
        const vy = sy - midY;
        const ang = Math.atan2(vy, vx);
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const tx = dx > 0.001 ? (maxX - midX) / dx : dx < -0.001 ? (minX - midX) / dx : Infinity;
        const ty = dy > 0.001 ? (maxY - midY) / dy : dy < -0.001 ? (minY - midY) / dy : Infinity;
        const tEdge = Math.max(20, Math.min(tx, ty));
        const ax = Math.max(minX, Math.min(maxX, midX + dx * tEdge));
        const ay = Math.max(minY, Math.min(maxY, midY + dy * tEdge));

        const shortName = rp.username.length > 9 ? `${rp.username.slice(0, 8)}…` : rp.username;
        const label = this.mobileMode ? distTxt : `${shortName} • ${distTxt}`;

        octx.save();
        octx.font = `700 ${this.mobileMode ? 9 : 10}px Inter, system-ui, sans-serif`;
        const lw = octx.measureText(label).width;
        const pillW = lw + 16;
        const pillH = this.mobileMode ? 17 : 19;

        // Pill positioned slightly inward from pointer tip
        const px = Math.max(minX + pillW / 2 - 4, Math.min(maxX - pillW / 2 + 4, ax - dx * 18));
        const py = Math.max(minY + pillH / 2 - 4, Math.min(maxY - pillH / 2 + 4, ay - dy * 18));

        // Shadow + directional pointer arrow
        octx.save();
        octx.translate(ax, ay);
        octx.rotate(ang);
        octx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        octx.beginPath();
        octx.moveTo(10, 1);
        octx.lineTo(-5, -6.5);
        octx.lineTo(-2, 1);
        octx.lineTo(-5, 8.5);
        octx.closePath();
        octx.fill();
        octx.fillStyle = guideCol;
        octx.strokeStyle = '#070b14';
        octx.lineWidth = 1.4;
        octx.beginPath();
        octx.moveTo(9, 0);
        octx.lineTo(-5, -6.5);
        octx.lineTo(-2, 0);
        octx.lineTo(-5, 6.5);
        octx.closePath();
        octx.fill();
        octx.stroke();
        octx.restore();

        // Compact pill badge showing name & distance
        octx.fillStyle = isHighlighted ? 'rgba(6, 46, 22, 0.90)' : 'rgba(9, 13, 24, 0.86)';
        octx.strokeStyle = guideCol;
        octx.lineWidth = isHighlighted ? 1.8 : 1.3;
        octx.beginPath();
        octx.roundRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 9);
        octx.fill();
        octx.stroke();

        octx.fillStyle = '#f8fafc';
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillText(label, px, py + 0.5);
        octx.restore();
      }
    }

    // Lighter Floating Damage / Heal Numbers (smaller, faster fade, single loop save)
    if (this.floatingTexts.length > 0) {
      const basePx = this.mobileMode ? 10 : 11;
      octx.save();
      for (const ft of this.floatingTexts) {
        const fx = toScreenX(ft.x), fy = toScreenY(ft.y);
        octx.globalAlpha = Math.min(0.92, (ft.life / ft.maxLife) * 1.45);
        octx.font = `700 ${Math.round(basePx * ft.scale)}px Inter, system-ui, sans-serif`;
        octx.fillStyle = 'rgba(0,0,0,0.72)';
        octx.fillText(ft.text, fx + 1, fy + 1);
        octx.fillStyle = ft.color;
        octx.fillText(ft.text, fx, fy);
      }
      octx.restore();
    }

    // Player Debuff Overlays: Blindness Shroud, Nausea Wave, Dizzy Stars, Silence/No-Heal Ring
    const pscrX = toScreenX(this.player.x);
    const pscrY = toScreenY(this.player.y - 8);
    if (this.playerDebuffs.dizziness > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 6 + (i * Math.PI * 2) / 3;
        octx.fillStyle = i % 2 === 0 ? '#fde047' : '#e879f9';
        octx.beginPath();
        octx.arc(pscrX + Math.cos(a) * 16, pscrY - 22 + Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        octx.fill();
      }
    }
    if (this.playerDebuffs.silenced > 0 || this.playerDebuffs.no_healing > 0) {
      octx.save();
      octx.strokeStyle = this.playerDebuffs.silenced > 0 ? '#e879f9' : '#fb7185';
      octx.lineWidth = 2.4;
      octx.setLineDash([5, 4]);
      octx.beginPath();
      octx.arc(pscrX, pscrY, 24 + Math.sin(this.time * 10) * 2, 0, Math.PI * 2);
      octx.stroke();
      octx.restore();
    }
    if (this.playerDebuffs.nausea > 0) {
      const ng = octx.createRadialGradient(this.cssW / 2, this.cssH / 2, this.cssH * 0.18, this.cssW / 2, this.cssH / 2, this.cssW * 0.65);
      ng.addColorStop(0, 'rgba(74, 222, 128, 0.04)');
      ng.addColorStop(1, `rgba(22, 101, 52, ${(0.34 + Math.sin(this.time * 5) * 0.12).toFixed(2)})`);
      octx.fillStyle = ng;
      octx.fillRect(0, 0, this.cssW, this.cssH);
    }
    if (this.playerDebuffs.blindness > 0) {
      const bg = octx.createRadialGradient(pscrX, pscrY, 72, pscrX, pscrY, 195);
      bg.addColorStop(0, 'rgba(3, 5, 10, 0)');
      bg.addColorStop(0.65, 'rgba(3, 5, 10, 0.72)');
      bg.addColorStop(1, 'rgba(3, 5, 10, 0.94)');
      octx.fillStyle = bg;
      octx.fillRect(0, 0, this.cssW, this.cssH);
    }

    // Dynamic Dread & Fear Vignette (pulses near Bosses, Dread Ambushes, AFK Horror, or low HP!)
    let dread = this.dreadPulseTimer > 0 ? Math.min(0.6, this.dreadPulseTimer * 0.16) : 0;
    if (this.afkEvent) {
      dread = Math.max(dread, this.afkEvent.lethal ? 0.62 : 0.36);
    }
    if (this.activeBoss) {
      const bd = Math.hypot(this.activeBoss.x - this.player.x, this.activeBoss.y - this.player.y);
      if (this.activeBoss.chestBoss && bd < 260) dread = Math.max(dread, 0.44);
      else if (this.activeBoss.rarity === 'elite_boss' && bd < 260) dread = Math.max(dread, 0.36);
      else if (bd < 180) dread = Math.max(dread, 0.22);
    }
    // Dread Vignette Boost near Grim Reapers, active Blood-Eye Totems & active Abyssal Maws
    for (const e of this.world.enemies) {
      if (!e.dead && e.ghostVariant === 'reaper' && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 230) {
        dread = Math.max(dread, 0.46);
        break;
      }
    }
    // HD Moving Sand (Quicksand) 10s Lethal Swallow Countdown Warning above player
    if (this.quicksandSinkTimer > 0.15 && !this.dead) {
      const rem = Math.max(0, 10 - this.quicksandSinkTimer);
      const pct = Math.min(1, this.quicksandSinkTimer / 10);
      const px = toScreenX(this.player.x);
      const py = toScreenY(this.player.y - 42);
      const urgent = rem < 3.5;
      const pulse = urgent ? 0.65 + 0.35 * Math.sin(this.time * 16) : 1;
      const txt = `⏳ MOVING SAND — DODGE [SHIFT]! ${rem.toFixed(1)}s`;
      octx.save();
      octx.font = this.mobileMode ? '700 10px Inter, system-ui, sans-serif' : '700 11.5px Inter, system-ui, sans-serif';
      const tw = Math.max(170, octx.measureText(txt).width + 20);
      const bh = 28;
      octx.globalAlpha = pulse;
      octx.fillStyle = urgent ? 'rgba(69, 10, 10, 0.92)' : 'rgba(28, 19, 8, 0.9)';
      octx.strokeStyle = urgent ? '#ef4444' : '#f59e0b';
      octx.lineWidth = urgent ? 2 : 1.5;
      octx.beginPath(); octx.roundRect(px - tw / 2, py - bh / 2, tw, bh, 7); octx.fill(); octx.stroke();
      octx.fillStyle = urgent ? '#fecaca' : '#fde68a';
      octx.fillText(txt, px, py - 4);
      // Progress fill bar
      const bw = tw - 18;
      octx.fillStyle = 'rgba(0,0,0,0.65)';
      octx.fillRect(px - bw / 2, py + 6, bw, 5);
      octx.fillStyle = urgent ? '#ef4444' : '#f59e0b';
      octx.fillRect(px - bw / 2, py + 6, Math.max(2, bw * (1 - pct)), 5);
      octx.restore();
    }

    if (this.world.worldHazards) {
      for (const h of this.world.worldHazards) {
        if (
          h.active &&
          (h.kind === 'blood_totem' || h.kind === 'abyss_maw' || h.kind === 'soul_gallows' || h.kind === 'sculk_shrieker' || h.kind === 'gravity_anomaly') &&
          Math.hypot(h.x - this.player.x, h.y - this.player.y) < 220
        ) {
          dread = Math.max(dread, h.kind === 'blood_totem' ? 0.48 : 0.36);
          break;
        }
      }
    }
    if (this.quicksandSinkTimer > 0.5) {
      dread = Math.max(dread, Math.min(0.65, (this.quicksandSinkTimer / 10) * 0.65));
    }
    const hpPct = this.player.hp / Math.max(1, this.player.maxHp);
    if (hpPct < 0.35) dread = Math.max(dread, (0.35 - hpPct) * 1.4);
    if (dread > 0.02) {
      const pulse = 0.78 + Math.sin(this.time * 5.2) * 0.22;
      const g = octx.createRadialGradient(this.cssW / 2, this.cssH / 2, this.cssH * 0.28, this.cssW / 2, this.cssH / 2, this.cssW * 0.65);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, this.dreadPulseTimer > 0 ? `rgba(147, 30, 110, ${(dread * pulse).toFixed(2)})` : `rgba(155, 18, 38, ${(dread * pulse).toFixed(2)})`);
      octx.fillStyle = g;
      octx.fillRect(0, 0, this.cssW, this.cssH);
    }

    // Team Leader 5s Green Circular Teammate Map Ping (world-space ring + off-screen edge radar)
    if (this.teammateMapPings.size > 0) {
      const nowMs = Date.now();
      let pingExpired = false;
      for (const [pid, ping] of this.teammateMapPings.entries()) {
        if (nowMs >= ping.expiresAt) {
          this.teammateMapPings.delete(pid);
          pingExpired = true;
          continue;
        }
        const rp = this.net.remotePlayers.get(pid);
        if (!rp) continue;
        const remSec = Math.max(0, (ping.expiresAt - nowMs) / 1000);
        const sxp = toScreenX(rp.x);
        const syp = toScreenY(rp.y);
        const blink = Math.sin(this.time * 16) > 0;
        const onScreen = sxp >= -40 && sxp <= this.cssW + 40 && syp >= -40 && syp <= this.cssH + 40;
        octx.save();
        if (onScreen) {
          for (let ring = 0; ring < 2; ring++) {
            const p = (this.time * 1.45 + ring * 0.5) % 1;
            octx.strokeStyle = ring === 0 ? '#22c55e' : '#86efac';
            octx.lineWidth = 3.0 - p * 1.4;
            octx.globalAlpha = (1 - p) * 0.92;
            octx.beginPath();
            octx.arc(sxp, syp - 6, 18 + p * 54, 0, Math.PI * 2);
            octx.stroke();
          }
          octx.globalAlpha = 1;
          octx.strokeStyle = blink ? '#4ade80' : '#16a34a';
          octx.lineWidth = 3.0;
          octx.beginPath();
          octx.arc(sxp, syp - 6, 28 + (blink ? 2 : 0), 0, Math.PI * 2);
          octx.stroke();

          octx.font = '700 10.5px Inter, system-ui, sans-serif';
          const tag = `📍 ${ping.username} • ${remSec.toFixed(1)}s`;
          const tw = octx.measureText(tag).width + 14;
          octx.fillStyle = 'rgba(5, 46, 22, 0.9)';
          octx.strokeStyle = '#4ade80';
          octx.lineWidth = 1.4;
          octx.beginPath(); octx.roundRect(sxp - tw / 2, syp - 56, tw, 18, 5); octx.fill(); octx.stroke();
          octx.fillStyle = '#bbf7d0';
          octx.fillText(tag, sxp, syp - 47);
        } else {
          // Off-screen flashing green circular radar arrow clamped to viewport edge
          const pad = 28;
          const cxS = this.cssW / 2;
          const cyS = this.cssH / 2;
          const ang = Math.atan2(syp - cyS, sxp - cxS);
          const dx = Math.cos(ang), dy = Math.sin(ang);
          const tx = dx !== 0 ? ((dx > 0 ? this.cssW - pad : pad) - cxS) / dx : 1e6;
          const ty = dy !== 0 ? ((dy > 0 ? this.cssH - pad : pad) - cyS) / dy : 1e6;
          const t = Math.min(tx, ty);
          const ex = Math.max(pad, Math.min(this.cssW - pad, cxS + dx * t));
          const ey = Math.max(pad, Math.min(this.cssH - pad, cyS + dy * t));
          const p = (this.time * 1.8) % 1;
          octx.strokeStyle = '#4ade80';
          octx.lineWidth = 2.2;
          octx.globalAlpha = (1 - p) * 0.9;
          octx.beginPath(); octx.arc(ex, ey, 11 + p * 18, 0, Math.PI * 2); octx.stroke();
          octx.globalAlpha = 1;
          octx.fillStyle = blink ? '#22c55e' : '#15803d';
          octx.strokeStyle = '#dcfce7';
          octx.lineWidth = 2;
          octx.beginPath(); octx.arc(ex, ey, 11, 0, Math.PI * 2); octx.fill(); octx.stroke();
          // Directional pointer tip
          octx.save();
          octx.translate(ex, ey);
          octx.rotate(ang);
          octx.fillStyle = '#fefce8';
          octx.beginPath(); octx.moveTo(7, 0); octx.lineTo(-4, -4.5); octx.lineTo(-4, 4.5); octx.closePath(); octx.fill();
          octx.restore();
          octx.font = '700 9.5px Inter, system-ui, sans-serif';
          octx.fillStyle = '#bbf7d0';
          octx.fillText(`${ping.username} ${remSec.toFixed(1)}s`, ex, ey + 19);
        }
        octx.restore();
      }
      if (pingExpired) this.onStateChange();
    }

    this.minimapTimer += this.lastFrameDt;
    if (this.minimapTimer >= (this.teammateMapPings.size > 0 || this.hoveredTeammateId ? 0.033 : 0.1)) {
      this.minimapTimer = 0;
      this.renderMinimap();
    }
  }

  toggleJumpscares(): boolean {
    this.jumpscaresEnabled = !this.jumpscaresEnabled;
    this.onToast(this.jumpscaresEnabled ? '👻 Wilderness Jumpscares ENABLED' : 'Wilderness Jumpscares disabled.');
    return this.jumpscaresEnabled;
  }

  triggerJumpscare(kind: JumpscareKind, title: string, durationMs = 560) {
    this.audio.playJumpscareScreech();
    this.addShake(0.45, 5.2);
    this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 4.2);
    if (this.jumpscaresEnabled) {
      this.onJumpscare(kind, title, durationMs);
    }
  }

  private updateWildernessJumpscareSystem(dt: number) {
    if (!this.started || this.dead || this.isGuiUntargetable || this.pvpProtectTimer > 0) return;
    if (this.world.id === 'void_sanctum') return;
    const distFromSpawn = Math.hypot(this.player.x - this.world.spawnX, this.player.y - this.world.spawnY);
    if (distFromSpawn < 240) return;
    if (Math.hypot(this.player.vx, this.player.vy) < 6) return;

    this.wildernessScareCooldown -= dt;
    if (this.wildernessScareCooldown <= 4.0 && !this.wildernessWhisperPlayed) {
      this.wildernessWhisperPlayed = true;
      this.audio.playWhisperStalker();
      this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.5);
      this.spawnFloat(this.player.x, this.player.y - 34, '...something is watching you...', '#cbd5e1', 0.95);
    }
    if (this.wildernessScareCooldown <= 0) {
      const mDef = MAPS[this.world.id];
      const orderDrop = Math.min(18, Math.floor((mDef.order ?? 0) / 8));
      this.wildernessScareCooldown = Math.max(35, 55 + Math.random() * 35 - orderDrop);
      this.wildernessWhisperPlayed = false;

      const kinds: [JumpscareKind, string, 'skinwalker' | 'wendigo'][] = [
        ['wendigo_skull', 'IT FOUND YOU IN THE DARK!', 'wendigo'],
        ['skull_maw', 'SOMETHING IS BEHIND YOU!', 'skinwalker'],
        ['shadow_wraith', 'NO ESCAPE FROM THE WILDS!', 'wendigo']
      ];
      const [jk, jtitle, okind] = kinds[Math.floor(Math.random() * kinds.length)];
      this.triggerJumpscare(jk, jtitle, 620);

      // Spawn a real progression-scaled OP threat right behind the player!
      const behindAng = (this.player.facing === 1 ? 0 : this.player.facing === 2 ? Math.PI : this.player.facing === 3 ? Math.PI / 2 : -Math.PI / 2) + (Math.random() - 0.5) * 0.6;
      const sx = Math.max(48, Math.min(this.world.width * 16 - 48, this.player.x + Math.cos(behindAng) * 76));
      const sy = Math.max(48, Math.min(this.world.height * 16 - 48, this.player.y + Math.sin(behindAng) * 76));
      const amb = makeOpThreatEntity(
        this.genSharedEnemyId(), okind, sx, sy, getTerritoryAt(this.world, sx, sy),
        mDef, this.world.modifier, Math.random, Math.floor((mDef.order ?? 0) / 8)
      );
      amb.disguised = false;
      amb.ghostAlerted = true;
      amb.dynamicSpawn = true;
      this.world.enemies.push(amb);
      if (this.net.online && !this.soloServerMode) {
        this.net.broadcastWorldEvent({
          kind: 'dynamic_enemies', fromId: this.net.userId,
          enemies: [this.serializeDynamicEnemy(amb)],
          toast: `☠ WILDERNESS AMBUSH: ${amb.name} emerged!`, toastCls: 'unique'
        });
      }
      this.onToast(`☠ WILDERNESS AMBUSH: ${amb.name} emerged behind you!`, 'unique');
    }
  }

  private updateWorldHazards(dt: number) {
    this.biomeSlowMult = 1;
    if (!this.world.worldHazards) {
      this.quicksandSinkTimer = 0;
      this.quicksandLastWarnSec = 0;
      return;
    }
    if (this.dead || this.isGuiUntargetable) {
      this.quicksandSinkTimer = 0;
      this.quicksandLastWarnSec = 0;
    }
    const mDef = MAPS[this.world.id] ?? MAPS.verdant_expanse;
    const hScale = getMapThreatScale(mDef, Math.floor((mDef.order ?? 0) / 8)).dmgMult;
    const scaleBoost = Math.min(2.4, 0.9 + hScale * 0.08);
    const myId = this.net.userId || 'local';
    const syncActive = this.net.online && !this.soloServerMode && this.net.remotePlayers.size > 0;
    const epochSec = Date.now() / 1000;
    let inQuicksand = false;
    let inLavaActive = false;
    let inBog = false;
    this.hazardSyncTimer += dt;
    const sendTick = this.hazardSyncTimer >= 0.16;
    if (sendTick) this.hazardSyncTimer = 0;

    for (const h of this.world.worldHazards) {
      if (h.fireFlash && h.fireFlash > 0) h.fireFlash = Math.max(0, h.fireFlash - dt);

      // Multi-Target Live-Synced Blood-Eye Totem (spectators & teammates see every locked beam live!)
      if (h.kind === 'blood_totem') {
        if (h.cooldown > 0) {
          h.cooldown = Math.max(0, h.cooldown - dt);
          h.active = false; h.charge = 0; h.targetIds = [];
          continue;
        }
        const localDist = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        let anyNear = localDist <= 520;
        if (!anyNear && syncActive) {
          for (const rp of this.net.remotePlayers.values()) {
            if (Math.hypot(rp.x - h.x, rp.y - h.y) <= 520) { anyNear = true; break; }
          }
        }
        if (!anyNear) continue;

        const isAuth = !syncActive || this.isAreaAuthority(h.x, h.y, 520) || (localDist > 520 && this.isMapHost());
        if (isAuth) {
          const lockRange = h.active ? h.radius + 28 : h.radius;
          const targets: { id: string; isLocal: boolean; x: number; y: number }[] = [];
          if (!this.dead && !this.isGuiUntargetable && !this.hasBuff('invis') && !this.hasBuff('team_invuln') && !this.hasBuff('threat_ward') && this.pvpProtectTimer <= 0 && localDist <= lockRange) {
            targets.push({ id: myId, isLocal: true, x: this.player.x, y: this.player.y });
          }
          if (syncActive) {
            for (const rp of this.net.remotePlayers.values()) {
              if (!rp.alive || rp.pvpProtected) continue;
              if (Math.hypot(rp.x - h.x, rp.y - h.y) <= lockRange) {
                targets.push({ id: rp.id, isLocal: false, x: rp.x, y: rp.y });
              }
            }
          }
          const nextIds = targets.map((t) => t.id);
          const prevIds = h.targetIds ?? [];
          const targetsChanged = nextIds.length !== prevIds.length || nextIds.some((id, idx) => id !== prevIds[idx]);

          if (targets.length > 0) {
            if (!h.active) {
              h.active = true; h.charge = 0; h.targetIds = nextIds;
              if (localDist <= 460) this.audio.playReaperToll();
              this.spawnFloat(h.x, h.y - 26, targets.length > 1 ? `👁 MULTI-LOCK (×${targets.length})!` : '👁 BLOOD-EYE LOCKED!', '#ef4444', 1.1);
              if (syncActive) {
                this.net.broadcastWorldEvent({ kind: 'hazard_state', fromId: myId, hazardId: h.id, active: true, cooldown: 0, charge: 0, targetIds: nextIds });
              }
            } else {
              h.targetIds = nextIds;
              if (syncActive && (targetsChanged || sendTick)) {
                this.net.broadcastWorldEvent({ kind: 'hazard_state', fromId: myId, hazardId: h.id, active: true, cooldown: 0, charge: h.charge, targetIds: nextIds });
              }
            }
            h.charge += dt;
            if (targets.some((t) => t.isLocal)) {
              this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 0.7);
            }
            if (Math.random() < 0.25) {
              for (const t of targets) {
                const tt = Math.random();
                this.burstParticles(h.x + (t.x - h.x) * tt, (h.y - 18) + (t.y - 8 - (h.y - 18)) * tt, '#ef4444', 1);
              }
            }
            if (h.charge >= h.maxCharge) {
              if (localDist <= 460) this.audio.playHorrorShriek();
              for (const t of targets) {
                if (t.isLocal) {
                  const dmg = Math.max(48, Math.round(this.player.maxHp * 0.55 * scaleBoost));
                  this.damagePlayer(dmg);
                  this.applyPlayerAffliction({ kind: 'no_healing', duration: 5.0 });
                  this.applyPlayerAffliction({ kind: 'blindness', duration: 3.0 });
                  this.addShake(0.38, 4.2);
                  this.burstParticles(this.player.x, this.player.y - 6, '#ef4444', 16);
                  this.spawnFloat(this.player.x, this.player.y - 28, 'BLOOD-EYE BEAM!', '#ef4444', 1.15);
                } else {
                  const rp = this.net.remotePlayers.get(t.id);
                  if (rp) rp.hitFlash = 0.2;
                  this.burstParticles(t.x, t.y - 6, '#ef4444', 14);
                  this.spawnFloat(t.x, t.y - 28, 'BLOOD-EYE BEAM!', '#ef4444', 1.05);
                }
              }
              h.active = false; h.charge = 0; h.cooldown = 5.2; h.fireFlash = 0.28; h.targetIds = [];
              if (syncActive) {
                this.net.broadcastWorldEvent({ kind: 'hazard_state', fromId: myId, hazardId: h.id, active: false, cooldown: h.cooldown, charge: 0, targetIds: nextIds, fired: true });
              }
            }
          } else if (h.active) {
            h.active = false; h.charge = 0; h.targetIds = [];
            if (syncActive) {
              this.net.broadcastWorldEvent({ kind: 'hazard_state', fromId: myId, hazardId: h.id, active: false, cooldown: 0, charge: 0, targetIds: [] });
            }
          }
        } else if (h.active) {
          h.charge = Math.min(h.maxCharge, h.charge + dt);
          const tIds = h.targetIds ?? [];
          if (tIds.includes(myId)) {
            this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 0.7);
          }
          if (Math.random() < 0.22) {
            for (const tid of tIds) {
              const tp = tid === myId ? { x: this.player.x, y: this.player.y } : this.net.remotePlayers.get(tid);
              if (!tp) continue;
              const tt = Math.random();
              this.burstParticles(h.x + (tp.x - h.x) * tt, (h.y - 18) + (tp.y - 8 - (h.y - 18)) * tt, '#ef4444', 1);
            }
          }
        }
        continue;
      }

      if (Math.abs(h.x - this.player.x) > 320 || Math.abs(h.y - this.player.y) > 320) continue;
      if (this.isGuiUntargetable || this.hasBuff('invis') || this.hasBuff('team_invuln')) {
        h.active = false; h.charge = 0;
        continue;
      }
      if (h.cooldown > 0) {
        h.cooldown = Math.max(0, h.cooldown - dt);
        h.active = false; h.charge = 0;
        continue;
      }
      const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
      if (h.kind === 'lava_vent') {
        const ep = getBiomeHazardEpochPhase(h, epochSec);
        h.active = ep.stage === 'active';
        if (h.active && !this.isMounted && !this.hasBuff('hazard_ward') && d <= h.radius) {
          inLavaActive = true;
        }
        continue;
      } else if (h.kind === 'quicksand') {
        if (this.isMounted || this.player.dashTimer > 0) continue;
        if (d <= h.radius) {
          inQuicksand = true;
          this.biomeSlowMult = Math.min(this.biomeSlowMult, 0.36);
          if (d > 4) {
            const ang = Math.atan2(h.y - this.player.y, h.x - this.player.x);
            const res = this.resolveSolidMove(this.player.x, this.player.y, Math.cos(ang) * 18 * dt, Math.sin(ang) * 18 * dt, 5);
            this.player.x = res.x; this.player.y = res.y;
          }
          if (Math.random() < 0.35) {
            this.burstParticles(this.player.x + (Math.random() - 0.5) * 10, this.player.y, '#d9a452', 1);
          }
          this.quicksandSinkTimer += dt;
          const secInt = Math.floor(this.quicksandSinkTimer);
          if ((secInt === 3 || secInt === 6 || secInt === 8) && secInt !== this.quicksandLastWarnSec) {
            this.quicksandLastWarnSec = secInt;
            this.spawnFloat(this.player.x, this.player.y - 30, `⏳ SINKING (${10 - secInt}s)! DODGE [SHIFT]!`, '#f59e0b', 1.15);
            if (secInt === 8) this.audio.playSpookyCreak();
          }
          if (this.quicksandSinkTimer >= 10.0) {
            this.audio.playMawSnap();
            this.burstParticles(this.player.x, this.player.y - 4, '#d9a452', 26);
            this.spawnFloat(this.player.x, this.player.y - 32, '⏳ SWALLOWED BY MOVING SAND!', '#ef4444', 1.3);
            this.onToast('⏳ You were swallowed alive by the Moving Sands! Use [SHIFT] dash to escape.', 'unique');
            if (syncActive) {
              this.net.broadcastWorldEvent({
                kind: 'hazard_state', fromId: myId, hazardId: h.id,
                active: false, cooldown: 0, charge: 0, targetIds: [myId],
                fired: true, eventLabel: '⏳ SWALLOWED BY SAND!'
              });
            }
            this.quicksandSinkTimer = 0;
            this.quicksandLastWarnSec = 0;
            this.damagePlayer(this.player.hp + this.player.shield + 9999);
          }
        }
        continue;
      } else if (h.kind === 'ice_geyser') {
        if (this.isMounted || this.hasBuff('hazard_ward')) { h.active = false; h.charge = 0; continue; }
        if (d <= h.radius) {
          this.biomeSlowMult = Math.min(this.biomeSlowMult, 0.58);
          if (!h.active) { h.active = true; h.charge = 0; this.audio.playSpookyCreak(); }
          h.charge += dt;
          if (h.charge >= h.maxCharge) {
            this.audio.playSpookyCreak();
            this.burstParticles(h.x, h.y - 4, '#7dd3fc', 22);
            this.addShake(0.24, 2.8);
            const dmg = Math.max(30, Math.round(this.player.maxHp * 0.32 * scaleBoost));
            this.damagePlayer(dmg);
            this.applyPlayerAffliction({ kind: 'slowness', duration: 3.5 });
            this.spawnFloat(this.player.x, this.player.y - 28, '❄ ICE GEYSER!', '#38bdf8', 1.15);
            h.active = false; h.charge = 0; h.cooldown = 6.5;
            if (syncActive) {
              this.net.broadcastWorldEvent({
                kind: 'hazard_state', fromId: myId, hazardId: h.id,
                active: false, cooldown: h.cooldown, charge: 0, targetIds: [myId],
                fired: true, eventLabel: '❄ ICE GEYSER!'
              });
            }
          }
        } else if (h.active) {
          h.active = false; h.charge = 0;
        }
        continue;
      } else if (h.kind === 'toxic_bog') {
        if (!this.isMounted && !this.hasBuff('hazard_ward') && d <= h.radius) {
          inBog = true;
          this.biomeSlowMult = Math.min(this.biomeSlowMult, 0.56);
        }
        continue;
      } else if (h.kind === 'thorns_snare') {
        if (this.isMounted || this.player.dashTimer > 0 || this.hasBuff('hazard_ward')) { h.active = false; continue; }
        if (d <= h.radius) {
          this.biomeSlowMult = Math.min(this.biomeSlowMult, 0.22);
          if (!h.active) {
            h.active = true;
            this.audio.playRootsErupt(false);
            this.burstParticles(this.player.x, this.player.y - 4, '#84cc16', 16);
            const dmg = Math.max(24, Math.round(this.player.maxHp * 0.24 * scaleBoost));
            this.damagePlayer(dmg);
            this.applyPlayerAffliction({ kind: 'no_healing', duration: 3.0 });
            this.spawnFloat(this.player.x, this.player.y - 28, '🌿 BRIAR SNARE!', '#84cc16', 1.15);
            h.cooldown = 7.0;
            h.active = false;
            if (syncActive) {
              this.net.broadcastWorldEvent({
                kind: 'hazard_state', fromId: myId, hazardId: h.id,
                active: false, cooldown: h.cooldown, charge: 0, targetIds: [myId],
                fired: true, eventLabel: '🌿 BRIAR SNARE!'
              });
            }
          }
        }
        continue;
      } else if (h.kind === 'sculk_shrieker') {
        if (this.hasBuff('threat_ward')) { h.active = false; h.charge = 0; continue; }
        const moving = Math.hypot(this.player.vx, this.player.vy) > 8;
        if (d <= h.radius && moving) {
          if (!h.active) { h.active = true; h.charge = 0; this.audio.playReaperToll(); }
          h.charge += dt;
          if (h.charge >= h.maxCharge) {
            this.audio.playHorrorShriek();
            this.burstParticles(h.x, h.y - 6, '#22d3ee', 22);
            this.addShake(0.28, 3.2);
            const dmg = Math.max(34, Math.round(this.player.maxHp * 0.34 * scaleBoost));
            this.damagePlayer(dmg);
            this.applyPlayerAffliction({ kind: 'blindness', duration: 3.0 });
            this.applyPlayerAffliction({ kind: 'silenced', duration: 2.2 });
            this.spawnFloat(this.player.x, this.player.y - 28, '🔊 SCULK SHRIEK!', '#22d3ee', 1.2);
            h.active = false; h.charge = 0; h.cooldown = 8.5;
            if (syncActive) {
              this.net.broadcastWorldEvent({
                kind: 'hazard_state', fromId: myId, hazardId: h.id,
                active: false, cooldown: h.cooldown, charge: 0, targetIds: [myId],
                fired: true, eventLabel: '🔊 SCULK SHRIEK!'
              });
            }
          }
        } else if (h.active) {
          h.charge = Math.max(0, h.charge - dt * 0.6);
          if (h.charge <= 0) h.active = false;
        }
        continue;
      } else if (h.kind === 'lightning_pylon') {
        const ep = getBiomeHazardEpochPhase(h, epochSec);
        h.active = ep.stage === 'active';
        if (ep.stage === 'active' && this.lastHazardEpochCycle.get(h.id) !== ep.cycleIndex) {
          this.lastHazardEpochCycle.set(h.id, ep.cycleIndex);
          const hitTargets: string[] = [];
          if (d <= h.radius) {
            hitTargets.push(myId);
            this.spawnLightningArc(h.x, h.y - 36, this.player.x, this.player.y - 8, '#fef08a');
            if (!this.hasBuff('hazard_ward')) {
              const dmg = Math.max(30, Math.round(this.player.maxHp * 0.30 * scaleBoost));
              this.damagePlayer(dmg);
              this.applyPlayerAffliction({ kind: 'dizziness', duration: 2.0 });
              this.spawnFloat(this.player.x, this.player.y - 28, '⚡ ARC DISCHARGE!', '#fde047', 1.15);
            }
          }
          if (syncActive) {
            for (const rp of this.net.remotePlayers.values()) {
              if (rp.alive && Math.hypot(rp.x - h.x, rp.y - h.y) <= h.radius) {
                hitTargets.push(rp.id);
                this.spawnLightningArc(h.x, h.y - 36, rp.x, rp.y - 8, '#fef08a');
              }
            }
          }
          if (hitTargets.length > 0 || d <= 300) {
            this.audio.playArc();
            this.burstParticles(h.x, h.y - 36, '#38bdf8', 14);
          }
        }
        continue;
      } else if (h.kind === 'gravity_anomaly') {
        const ep = getBiomeHazardEpochPhase(h, epochSec);
        h.active = ep.stage === 'active';
        if (ep.stage === 'warning' && d <= h.radius * 1.45 && d > 4 && this.player.dashTimer <= 0) {
          const ang = Math.atan2(h.y - this.player.y, h.x - this.player.x);
          const res = this.resolveSolidMove(this.player.x, this.player.y, Math.cos(ang) * 24 * dt, Math.sin(ang) * 24 * dt, 5, this.isMounted);
          this.player.x = res.x; this.player.y = res.y;
        }
        if (ep.stage === 'active' && this.lastHazardEpochCycle.get(h.id) !== ep.cycleIndex) {
          this.lastHazardEpochCycle.set(h.id, ep.cycleIndex);
          if (d <= 280) {
            this.audio.playRootsErupt(true);
            this.burstParticles(h.x, h.y - 4, '#e879f9', 22);
          }
          if (d <= h.radius && !this.hasBuff('hazard_ward')) {
            const dmg = Math.max(36, Math.round(this.player.maxHp * 0.35 * scaleBoost));
            this.damagePlayer(dmg);
            this.applyPlayerAffliction({ kind: 'nausea', duration: 3.0 });
            this.addShake(0.28, 3.2);
            this.spawnFloat(this.player.x, this.player.y - 28, '🌀 GRAVITY COLLAPSE!', '#e879f9', 1.2);
          }
        }
        continue;
      } else if (h.kind === 'cursed_mirror') {
        if (this.hasBuff('threat_ward')) continue;
        if (d <= h.radius) {
          h.cooldown = 28;
          this.audio.playMirrorShatter();
          this.triggerJumpscare('mirror_phantom', 'THE MIRROR SHATTERED!', 600);
          this.damagePlayer(Math.max(45, Math.round(this.player.maxHp * 0.42 * scaleBoost)));
          this.applyPlayerAffliction({ kind: 'dizziness', duration: 3.5 });
          this.applyPlayerAffliction({ kind: 'blindness', duration: 3.0 });
          const clone = makeOpThreatEntity(
            this.genSharedEnemyId(), 'mirror_clone', h.x, h.y + 12, getTerritoryAt(this.world, h.x, h.y),
            mDef, this.world.modifier, Math.random, Math.floor((mDef.order ?? 0) / 8)
          );
          clone.dynamicSpawn = true;
          this.world.enemies.push(clone);
          if (this.net.online && !this.soloServerMode) {
            this.net.broadcastWorldEvent({
              kind: 'dynamic_enemies', fromId: this.net.userId,
              hazardId: h.id, hazardCooldown: 28,
              enemies: [this.serializeDynamicEnemy(clone)],
              toast: '☠ THE CURSED MIRROR SHATTERED — Dread Doppelgänger spawned!', toastCls: 'unique'
            });
          }
          this.onToast('☠ THE CURSED MIRROR SHATTERED — Dread Doppelgänger spawned!', 'unique');
        }
      } else if (h.kind === 'soul_gallows') {
        if (this.hasBuff('hazard_ward')) { h.active = false; h.charge = 0; continue; }
        if (!h.active && d <= h.radius) {
          h.active = true; h.charge = 0;
          this.audio.playReaperToll();
          this.spawnFloat(h.x, h.y - 26, '⛓ SOUL-BOUND!', '#f87171', 1.15);
        }
        if (h.active) {
          h.charge += dt;
          if (d > h.radius + 40) { h.active = false; h.charge = 0; continue; }
          const ang = Math.atan2(h.y - this.player.y, h.x - this.player.x);
          const res = this.resolveSolidMove(this.player.x, this.player.y, Math.cos(ang) * 38 * dt, Math.sin(ang) * 38 * dt, 5);
          this.player.x = res.x; this.player.y = res.y;
          this.playerDebuffs.slowness = Math.max(this.playerDebuffs.slowness, 0.7);
          this.playerDebuffs.silenced = Math.max(this.playerDebuffs.silenced, 0.5);
          if (h.charge >= h.maxCharge) {
            this.damagePlayer(Math.max(48, Math.round(this.player.maxHp * 0.48 * scaleBoost)));
            this.applyPlayerAffliction({ kind: 'no_healing', duration: 4.5 });
            this.audio.playHorrorShriek();
            this.addShake(0.35, 3.8);
            this.burstParticles(this.player.x, this.player.y - 8, '#ef4444', 20);
            h.active = false; h.charge = 0; h.cooldown = 9.0;
            if (this.net.online && !this.soloServerMode) {
              this.net.broadcastWorldEvent({ kind: 'hazard_state', fromId: this.net.userId, hazardId: h.id, active: false, cooldown: h.cooldown, charge: 0 });
            }
          }
        }
      } else if (h.kind === 'void_fissure') {
        if (this.hasBuff('hazard_ward')) { h.active = false; h.charge = 0; continue; }
        if (d <= h.radius) {
          h.active = true; h.cooldown = 8.0;
          this.audio.playRootsErupt(false);
          this.addShake(0.28, 3.2);
          for (let g = 0; g < 3; g++) {
            this.telegraphs.push({
              id: this.nextEntityId++, kind: 'void_beam',
              x: this.player.x + (Math.random() - 0.5) * 42,
              y: this.player.y + (Math.random() - 0.5) * 42,
              radius: 34, timer: 0, duration: 0.6 + g * 0.25, color: '#c084fc',
              damage: Math.max(36, Math.round(this.player.maxHp * 0.34 * scaleBoost)),
              fromPlayer: false,
              affliction: g % 2 === 0 ? { kind: 'nausea', duration: 4.0 } : { kind: 'poison', duration: 5.5, poisonDps: Math.max(6, Math.round(this.player.maxHp * 0.05)) }
            });
          }
          this.spawnFloat(h.x, h.y - 22, '⚡ VOID FISSURE!', '#c084fc', 1.15);
        }
      } else {
        if (this.hasBuff('hazard_ward')) { h.active = false; h.charge = 0; continue; }
        if (!h.active && d <= h.radius) {
          h.active = true; h.charge = 0;
          this.audio.playSpookyCreak();
          this.spawnFloat(h.x, h.y - 22, '🕳 ABYSSAL MAW!', '#c084fc', 1.1);
        }
        if (h.active) {
          h.charge += dt;
          if (d < h.radius + 10 && d > 4 && this.player.dashTimer <= 0) {
            const ang = Math.atan2(h.y - this.player.y, h.x - this.player.x);
            const res = this.resolveSolidMove(this.player.x, this.player.y, Math.cos(ang) * 42 * dt, Math.sin(ang) * 42 * dt, 5);
            this.player.x = res.x; this.player.y = res.y;
            this.playerDebuffs.slowness = Math.max(this.playerDebuffs.slowness, 0.8);
          }
          if (h.charge >= h.maxCharge) {
            this.audio.playMawSnap();
            this.addShake(0.32, 3.6);
            this.burstParticles(h.x, h.y, '#e2e8f0', 18);
            this.burstParticles(h.x, h.y, '#1e1b4b', 16);
            if (d <= 46) {
              const dmg = Math.max(42, Math.round(this.player.maxHp * 0.48 * scaleBoost));
              this.damagePlayer(dmg);
              this.applyPlayerAffliction({ kind: 'poison', duration: 6.0, poisonDps: Math.max(6, Math.round(this.player.maxHp * 0.05)) });
              this.applyPlayerAffliction({ kind: 'blindness', duration: 2.5 });
              this.spawnFloat(this.player.x, this.player.y - 28, 'DEVOURING BITE!', '#e879f9', 1.2);
            }
            h.active = false; h.charge = 0; h.cooldown = 6.2;
          }
        }
      }
    }

    if (!inQuicksand) {
      this.quicksandSinkTimer = 0;
      this.quicksandLastWarnSec = 0;
    }
    if (inLavaActive) {
      this.lavaBurnTickTimer += dt;
      if (this.lavaBurnTickTimer >= 0.48) {
        this.lavaBurnTickTimer = 0;
        const dmg = Math.max(18, Math.round(this.player.maxHp * 0.14 * scaleBoost));
        this.damagePlayer(dmg);
        this.burstParticles(this.player.x, this.player.y - 4, '#ff6d00', 8);
        this.spawnFloat(this.player.x, this.player.y - 26, '🔥 SCORCHING LAVA!', '#fb923c', 1.05);
      }
    } else {
      this.lavaBurnTickTimer = 0;
    }
    if (inBog) {
      this.bogTickTimer += dt;
      if (this.bogTickTimer >= 0.65) {
        this.bogTickTimer = 0;
        const dmg = Math.max(12, Math.round(this.player.maxHp * 0.09 * scaleBoost));
        this.damagePlayer(dmg);
        this.applyPlayerAffliction({ kind: 'poison', duration: 4.0, poisonDps: Math.max(5, Math.round(this.player.maxHp * 0.04)) });
        this.applyPlayerAffliction({ kind: 'nausea', duration: 2.5 });
        this.burstParticles(this.player.x, this.player.y - 4, '#4ade80', 6);
        this.spawnFloat(this.player.x, this.player.y - 26, '☣ TOXIC BOG!', '#4ade80', 1.0);
      }
    } else {
      this.bogTickTimer = 0;
    }
  }

  private spawnChestMimicBoss(x: number, y: number, openedPropId?: number) {
    const mapLv = Math.max(this.level, MAPS[this.world.id]?.levelRange[1] ?? 6);
    const hpScale = 1 + Math.max(0, mapLv - 10) * 0.14 + Math.pow(Math.max(0, mapLv - 15), 1.2) * 0.04;
    const maxHp = Math.round((420 + mapLv * 95) * 0.9 * hpScale * this.world.modifier.monsterHpMult);
    const damage = Math.round((24 + mapLv * 4.8) * 0.9 * (1 + Math.max(0, mapLv - 12) * 0.06) * this.world.modifier.monsterDmgMult);
    const mimic: Enemy = {
      id: this.genSharedEnemyId(),
      chestBoss: true,
      dynamicSpawn: true,
      archetype: 'boss_ignis',
      name: 'Gilded Devourer (Chest Boss)',
      level: mapLv + 2,
      rarity: 'elite_boss',
      mods: ['Giant Mimic', '3× Treasure Vault', 'Ultra-Rare Drop'],
      territory: getTerritoryAt(this.world, x, y),
      x, y, vx: 0, vy: 0, homeX: x, homeY: y,
      hp: maxHp, maxHp, damage,
      speed: 58, radius: 20, aggroRange: 340, attackRange: 30, attackCooldown: 1.05, attackTimer: 0.45,
      behavior: 'boss', bossPhaseTimer: 2.2, bossPattern: 0,
      animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0, igniteDps: 0, shockTimer: 0, facing: 1, aiStateTimer: 0
    };
    this.world.enemies.push(mimic);
    if (this.net.online && !this.soloServerMode) {
      this.net.broadcastWorldEvent({
        kind: 'dynamic_enemies', fromId: this.net.userId,
        openedPropId,
        enemies: [this.serializeDynamicEnemy(mimic)],
        toast: '☠ THE CHEST IS ALIVE! Gilded Devourer awakens!', toastCls: 'unique'
      });
    }
    this.audio.playMawSnap();
    this.audio.playBossRoar();
    this.audio.playHorrorShriek();
    this.addShake(0.48, 4.8);
    this.dreadPulseTimer = 6.0;
    this.burstParticles(x, y - 10, '#ffd452', 26);
    this.burstParticles(x, y - 10, '#ef4444', 20);
    this.onToast('☠ THE CHEST IS ALIVE! Gilded Devourer awakens!', 'unique');
    this.spawnFloat(x, y - 34, '☠ GIANT CHEST BOSS!', '#ff922b', 1.3);
  }

  private updateUltraBossPassives(e: Enemy, dt: number, d: number) {
    if (!e.ultraPassives?.length) return;
    if ((e.ultraShieldTimer ?? 0) > 0) e.ultraShieldTimer = Math.max(0, (e.ultraShieldTimer ?? 0) - dt);
    e.ultraPassiveTimer = (e.ultraPassiveTimer ?? 1.5) - dt;
    const pSet = e.ultraPassives;

    if (pSet.includes('soul_siphon') && d <= 340) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.008 * dt);
    }
    if (!this.isGuiUntargetable && !this.dead && !this.hasBuff('invis') && !this.hasBuff('team_invuln')) {
      if (pSet.includes('mana_burn_field') && d <= 185) {
        this.player.mana = Math.max(0, this.player.mana - this.player.maxMana * 0.04 * dt);
      }
      if (pSet.includes('gravity_well') && d <= 210 && d > 36 && this.player.dashTimer <= 0) {
        const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        const res = this.resolveSolidMove(this.player.x, this.player.y, Math.cos(ang) * 28 * dt, Math.sin(ang) * 28 * dt, 5, this.isMounted);
        this.player.x = res.x; this.player.y = res.y;
      }
      if (pSet.includes('dread_presence') && d <= 210) {
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 1.4);
      }
    }

    if (e.ultraPassiveTimer > 0) return;
    e.ultraPassiveTimer = 1.65;

    if (pSet.includes('void_mirror') && (e.ultraShieldTimer ?? 0) <= 0 && Math.random() < 0.25) {
      e.ultraShieldTimer = 3.0;
      this.spawnFloat(e.x, e.y - 42, '🛡 MIRROR AEGIS!', '#e879f9', 1.1);
    }
    if (pSet.includes('frostbite_aura') && d <= 165 && !this.isGuiUntargetable) {
      this.damagePlayer(Math.max(12, Math.round(e.damage * 0.22)));
      this.applyPlayerAffliction({ kind: 'slowness', duration: 2.0 });
      this.burstParticles(this.player.x, this.player.y - 6, '#7dd3fc', 6);
    }
    if (pSet.includes('inferno_aura') && d <= 165 && !this.isGuiUntargetable) {
      this.damagePlayer(Math.max(14, Math.round(e.damage * 0.24)));
      this.burstParticles(this.player.x, this.player.y - 6, '#ff6d00', 6);
    }
    if (pSet.includes('plague_miasma') && Math.random() < 0.48) {
      this.groundZones.push({
        id: this.nextEntityId++, kind: 'miasma', x: e.x, y: e.y,
        radius: 44, life: 5.0, maxLife: 5.0, tickTimer: 0.4,
        color: '#22c55e', accent: '#bbf7d0', damage: Math.max(10, Math.round(e.damage * 0.2)), poison: true
      });
    }
    if (pSet.includes('storm_conduit') && d <= 290 && Math.random() < 0.72) {
      this.telegraphs.push({
        id: this.nextEntityId++, kind: 'void_beam', x: this.player.x, y: this.player.y,
        radius: 30, timer: 0, duration: 0.78, color: '#fde047',
        damage: Math.max(20, Math.round(e.damage * 0.45)), fromPlayer: false
      });
    }
    if (pSet.includes('dread_presence') && d <= 195 && Math.random() < 0.35 && !this.isGuiUntargetable) {
      this.applyPlayerAffliction({ kind: 'blindness', duration: 1.8 });
    }
  }

  private executeUltraBossActiveTechnique(
    e: Enemy,
    techId: UltraBossActiveId,
    focus: { x: number; y: number },
    focusList: { x: number; y: number }[],
    activeFighters: { x: number; y: number }[],
    poisonDps: number
  ) {
    const def = ULTRA_ACTIVES[techId];
    this.spawnFloat(e.x, e.y - 44, `☠ ${def.callout}`, def.color, 1.3);
    this.addShake(0.28, 3.4);

    switch (techId) {
      case 'chrono_prison': {
        for (const ft of focusList) {
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'boss_nova', x: ft.x, y: ft.y,
            radius: 56, timer: 0, duration: 0.9, color: def.color,
            damage: Math.round(e.damage * 1.15), fromPlayer: false,
            affliction: { kind: 'slowness', duration: 4.5 }
          });
        }
        break;
      }
      case 'volcanic_fissure_cross': {
        for (let arm = 0; arm < 4; arm++) {
          const a = (arm * Math.PI) / 2 + Math.PI / 4;
          for (let st = 1; st <= 5; st++) {
            this.telegraphs.push({
              id: this.nextEntityId++, kind: 'meteor',
              x: e.x + Math.cos(a) * st * 38, y: e.y + Math.sin(a) * st * 38,
              radius: 26, timer: 0, duration: 0.65 + st * 0.14, color: def.color,
              damage: Math.round(e.damage * 1.25), fromPlayer: false,
              affliction: { kind: 'no_healing', duration: 4.0 }
            });
          }
        }
        break;
      }
      case 'serpent_gaze_cone': {
        const baseA = Math.atan2(focus.y - e.y, focus.x - e.x);
        for (let k = -4; k <= 4; k++) {
          const a = baseA + k * 0.14;
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: false, kind: 'spore',
            x: e.x, y: e.y - 8, vx: Math.cos(a) * 155, vy: Math.sin(a) * 155,
            damage: Math.round(e.damage * 0.85), crit: false, life: 2.1, maxLife: 2.1, radius: 5, color: def.color,
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
            affliction: { kind: 'slowness', duration: 4.5 }
          });
        }
        break;
      }
      case 'twin_eclipse_blades': {
        for (const ft of focusList) {
          const ba = Math.atan2(ft.y - e.y, ft.x - e.x);
          for (const off of [-0.28, 0, 0.28]) {
            this.projectiles.push({
              id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
              x: e.x, y: e.y - 8, vx: Math.cos(ba + off) * 175, vy: Math.sin(ba + off) * 175,
              damage: Math.round(e.damage * 0.92), crit: false, life: 2.2, maxLife: 2.2, radius: 5.5, color: def.color,
              hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
              affliction: { kind: 'blindness', duration: 3.0 }
            });
          }
        }
        break;
      }
      case 'blood_tsunami': {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
            x: e.x, y: e.y - 8, vx: Math.cos(a) * 128, vy: Math.sin(a) * 128,
            damage: Math.round(e.damage * 0.88), crit: false, life: 2.6, maxLife: 2.6, radius: 6, color: def.color,
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
            affliction: { kind: 'no_healing', duration: 5.0 }
          });
        }
        break;
      }
      case 'cauldron_storm_hex': {
        for (let i = 0; i < 6; i++) {
          const tgt = activeFighters.length > 0 ? activeFighters[i % activeFighters.length] : focus;
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'void_beam',
            x: tgt.x + (Math.random() - 0.5) * 90, y: tgt.y + (Math.random() - 0.5) * 90,
            radius: 32, timer: 0, duration: 0.72 + i * 0.14, color: def.color,
            damage: Math.round(e.damage * 1.05), fromPlayer: false,
            affliction: { kind: 'silenced', duration: 2.0 }
          });
        }
        break;
      }
      case 'abyssal_gravity_crush': {
        this.telegraphs.push({
          id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y,
          radius: 132, timer: 0, duration: 1.15, color: def.color,
          damage: Math.round(e.damage * 1.38), fromPlayer: false,
          affliction: { kind: 'dizziness', duration: 3.5 }
        });
        break;
      }
      case 'solar_judgement_pillars': {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + this.time;
          this.telegraphs.push({
            id: this.nextEntityId++, kind: 'void_beam',
            x: focus.x + Math.cos(a) * 58, y: focus.y + Math.sin(a) * 58,
            radius: 36, timer: 0, duration: 0.8 + i * 0.12, color: def.color,
            damage: Math.round(e.damage * 1.28), fromPlayer: false,
            affliction: { kind: 'blindness', duration: 3.0 }
          });
        }
        break;
      }
      case 'frost_shatter_nova': {
        this.telegraphs.push({
          id: this.nextEntityId++, kind: 'boss_nova', x: e.x, y: e.y,
          radius: 112, timer: 0, duration: 0.95, color: def.color,
          damage: Math.round(e.damage * 1.18), fromPlayer: false,
          affliction: { kind: 'slowness', duration: 5.0 }
        });
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: false, kind: 'frost_shard',
            x: e.x, y: e.y - 8, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165,
            damage: Math.round(e.damage * 0.8), crit: false, life: 2.0, maxLife: 2.0, radius: 4.5, color: '#bae6fd',
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: true, lifeLeech: 0, pierce: 0,
            affliction: { kind: 'slowness', duration: 3.5 }
          });
        }
        break;
      }
      case 'scarab_plague_swarm': {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: false, kind: 'spore',
            x: e.x, y: e.y - 6, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120,
            damage: Math.round(e.damage * 0.78), crit: false, life: 2.4, maxLife: 2.4, radius: 4.5, color: def.color,
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
            affliction: { kind: 'poison', duration: 6.0, poisonDps }
          });
        }
        break;
      }
      case 'kaleidoscope_spiral': {
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2 + this.time * 2;
          const cols = ['#a3e635', '#c084fc', '#38bdf8'];
          this.projectiles.push({
            id: this.nextEntityId++, fromPlayer: false, kind: 'void_orb',
            x: e.x, y: e.y - 8, vx: Math.cos(a) * 145, vy: Math.sin(a) * 145,
            damage: Math.round(e.damage * 0.82), crit: false, life: 2.3, maxLife: 2.3, radius: 4.8, color: cols[k % 3],
            hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
            affliction: { kind: 'dizziness', duration: 3.0 }
          });
        }
        break;
      }
      case 'dimensional_rift_summon': {
        const nearAdds = this.world.enemies.filter((o) => !o.dead && o.id !== e.id && !o.isUltraMythical && Math.hypot(o.x - e.x, o.y - e.y) < 300).length;
        if (nearAdds < 6) {
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * Math.PI * 2;
            const sx = e.x + Math.cos(a) * 52, sy = e.y + Math.sin(a) * 52;
            this.world.enemies.push({
              id: this.nextEntityId++, archetype: 'void_stalker',
              name: 'Mythical Rift Guard', level: e.level - 2, rarity: 'rare',
              mods: ['Riftborn', 'Volatile'], territory: e.territory,
              x: sx, y: sy, vx: 0, vy: 0, homeX: sx, homeY: sy,
              hp: Math.round(e.maxHp * 0.045), maxHp: Math.round(e.maxHp * 0.045),
              damage: Math.round(e.damage * 0.25), speed: 78, radius: 10,
              aggroRange: 300, attackRange: 22, attackCooldown: 0.95, attackTimer: 0.35,
              behavior: 'charge', animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0,
              igniteDps: 0, shockTimer: 0, facing: 1, aiStateTimer: 0
            });
          }
        }
        break;
      }
    }
  }

  private renderBloodTotem(ctx: CanvasRenderingContext2D, h: WorldHazard, cx: number, cy: number) {
    const sx = Math.round(h.x - cx), sy = Math.round(h.y - cy);
    const pct = h.active ? Math.min(1, h.charge / Math.max(0.01, h.maxCharge)) : 0;
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Obsidian obelisk
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(sx - 7, sy + 2); ctx.lineTo(sx - 5, sy - 22); ctx.lineTo(sx, sy - 30); ctx.lineTo(sx + 5, sy - 22); ctx.lineTo(sx + 7, sy + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = h.active ? '#ef4444' : '#334155'; ctx.lineWidth = 1; ctx.stroke();
    // Crimson rune slits
    ctx.fillStyle = h.active ? '#f87171' : '#7f1d1d';
    ctx.fillRect(sx - 2, sy - 10, 4, 2);
    ctx.fillRect(sx - 1, sy - 6, 2, 4);
    // Glowing blood eye at apex
    const eyeH = 2 + pct * 4.5 + (h.active ? 1.5 : 0);
    ctx.fillStyle = h.cooldown > 0 ? '#3f3f46' : h.active ? '#fef2f2' : '#991b1b';
    ctx.beginPath(); ctx.ellipse(sx, sy - 19, 5, eyeH * 0.65, 0, 0, Math.PI * 2); ctx.fill();
    if (h.cooldown <= 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(sx, sy - 19, 1.5 + pct * 2, 0, Math.PI * 2); ctx.fill();
    }
    // Multi-Target Synced Blood-Eye Death-Rays (all locked players + pulsing halos!)
    const flash = h.fireFlash ?? 0;
    const tIds = h.targetIds ?? [];
    if (h.active || flash > 0) {
      if (tIds.length >= 2 || flash > 0) {
        const haloR = flash > 0 ? 12 + (0.28 - flash) * 42 : 9 + pct * 6 + Math.sin(this.time * 16) * 2;
        ctx.strokeStyle = `rgba(248, 113, 113, ${(flash > 0 ? flash * 3 : 0.45 + pct * 0.4).toFixed(2)})`;
        ctx.lineWidth = flash > 0 ? 2.5 : 1.6;
        ctx.beginPath(); ctx.arc(sx, sy - 19, haloR, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (h.active) {
      const myId = this.net.userId || 'local';
      const pts: { x: number; y: number }[] = [];
      for (const tid of tIds) {
        if (tid === myId) {
          pts.push({ x: this.player.x, y: this.player.y });
        } else {
          const rp = this.net.remotePlayers.get(tid);
          if (rp && rp.alive) pts.push({ x: rp.x, y: rp.y });
        }
      }
      if (pts.length === 0 && (!this.net.online || this.soloServerMode)) {
        pts.push({ x: this.player.x, y: this.player.y });
      }
      for (const pt of pts) {
        const px = Math.round(pt.x - cx), py = Math.round(pt.y - 8 - cy);
        // Crimson lock-on ring at each target's feet
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.4 + pct * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(px, py + 8, 11 + (1 - pct) * 5, 6 + (1 - pct) * 3, 0, 0, Math.PI * 2); ctx.stroke();
        // Outer crackling crimson beam + white-hot core
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.35 + pct * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1.2 + pct * 3.4;
        ctx.beginPath(); ctx.moveTo(sx, sy - 19); ctx.lineTo(px, py); ctx.stroke();
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = Math.max(0.6, pct * 1.4);
        ctx.beginPath(); ctx.moveTo(sx, sy - 19); ctx.lineTo(px, py); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderGhostEntity(ctx: CanvasRenderingContext2D, e: Enemy, dx: number, dy: number) {
    const bob = Math.sin(this.time * 3.8 + e.id * 1.3) * 4;
    const isReaper = e.ghostVariant === 'reaper';
    const isBanshee = e.ghostVariant === 'banshee';
    const baseCol = isReaper ? '#111827' : isBanshee ? '#581c87' : '#0891b2';
    const glowCol = isReaper ? '#ef4444' : isBanshee ? '#e879f9' : '#67e8f9';
    const sz = isReaper ? 1.28 : isBanshee ? 1.08 : 0.96;

    ctx.save();
    ctx.translate(dx, Math.round(dy + bob - 4));
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.6)';
    ctx.globalAlpha = isReaper ? 0.88 : 0.68 + Math.sin(this.time * 5 + e.id) * 0.14;

    // Soft ethereal aura
    ctx.fillStyle = glowCol;
    ctx.globalAlpha *= 0.24;
    ctx.beginPath(); ctx.ellipse(0, -10 * sz, 13 * sz, 16 * sz, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = isReaper ? 0.9 : 0.72 + Math.sin(this.time * 5 + e.id) * 0.12;

    if (e.facing < 0) ctx.scale(-1, 1);

    // Billowing spectral cloak with tattered hem
    ctx.fillStyle = baseCol;
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -22 * sz);
    ctx.quadraticCurveTo(10 * sz, -18 * sz, 10 * sz, -4 * sz);
    const wave = Math.sin(this.time * 7 + e.id) * 2.5;
    ctx.lineTo(8 * sz, (4 + wave) * sz);
    ctx.lineTo(3 * sz, (1 - wave) * sz);
    ctx.lineTo(0, (5 + wave * 0.6) * sz);
    ctx.lineTo(-4 * sz, (1 + wave) * sz);
    ctx.lineTo(-9 * sz, (4 - wave) * sz);
    ctx.quadraticCurveTo(-10 * sz, -18 * sz, 0, -22 * sz);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing hollow eyes
    ctx.fillStyle = glowCol;
    ctx.fillRect(-3.5 * sz, -15 * sz, 2.5 * sz, 2.5 * sz);
    ctx.fillRect(1.5 * sz, -15 * sz, 2.5 * sz, 2.5 * sz);
    if (isBanshee) {
      // Screaming hollow mouth
      ctx.fillRect(-2 * sz, -11 * sz, 4 * sz, 4 * sz);
    }

    // Animated Death Scythe for Grim Reapers!
    if (isReaper) {
      const swing = Math.sin(this.time * 4.2 + e.id) * 0.28;
      ctx.save();
      ctx.translate(8 * sz, -8 * sz);
      ctx.rotate(swing - 0.35);
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-2, 12); ctx.lineTo(4, -22); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.quadraticCurveTo(-12, -26, -18, -12);
      ctx.quadraticCurveTo(-8, -18, 3, -17);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private renderChestBoss(ctx: CanvasRenderingContext2D, e: Enemy, dx: number, dy: number) {
    const hop = Math.abs(Math.sin(this.time * 6.2 + e.id)) * 5;
    const chomp = 0.35 + Math.abs(Math.sin(this.time * 8.5 + e.id)) * 0.65;
    ctx.save();
    // Dread golden-crimson ground aura
    ctx.strokeStyle = Math.sin(this.time * 10) > 0 ? 'rgba(255, 146, 43, 0.85)' : 'rgba(239, 68, 68, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(dx, dy + 2, 24, 12, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(dx, dy + 2, 20, 9, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(dx, Math.round(dy - hop));
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.4)';
    if (e.facing < 0) ctx.scale(-1, 1);

    // Lower massive wood-and-gold chest base (~38x18)
    ctx.fillStyle = '#5c2d16'; ctx.strokeStyle = '#1e1b18'; ctx.lineWidth = 1.4;
    ctx.fillRect(-19, -14, 38, 17); ctx.strokeRect(-19, -14, 38, 17);
    // Gold trim bands & lock clasp
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-17, -14, 4, 17); ctx.fillRect(13, -14, 4, 17); ctx.fillRect(-19, -1, 38, 3);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-4, -10, 8, 7);

    // Snapping gaping dark maw inside
    const openH = 7 + chomp * 8;
    ctx.fillStyle = '#18050b';
    ctx.fillRect(-16, -14 - openH, 32, openH);

    // Lashing crimson tongue
    const tongueWave = Math.sin(this.time * 11) * 4;
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(8, -11 - chomp * 4, 14 + tongueWave * 0.6, -7 + tongueWave); ctx.stroke();

    // Glowing molten-gold demonic eyes inside the maw
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-10, -14 - openH * 0.65, 5, 3);
    ctx.fillRect(5, -14 - openH * 0.65, 5, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-8, -14 - openH * 0.65, 2, 3);
    ctx.fillRect(7, -14 - openH * 0.65, 2, 3);

    // Upper hinged snapping lid
    ctx.fillStyle = '#7c3a1a';
    ctx.fillRect(-19, -25 - openH, 38, 12);
    ctx.strokeRect(-19, -25 - openH, 38, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-17, -25 - openH, 4, 12); ctx.fillRect(13, -25 - openH, 4, 12); ctx.fillRect(-19, -25 - openH, 38, 3);

    // Razor-sharp bone-white teeth along both jaws
    ctx.fillStyle = '#f8fafc';
    for (let tx = -14; tx <= 10; tx += 6) {
      // Lower teeth pointing up
      ctx.beginPath(); ctx.moveTo(tx, -13); ctx.lineTo(tx + 2.5, -13 - 4.5); ctx.lineTo(tx + 5, -13); ctx.closePath(); ctx.fill();
      // Upper teeth pointing down
      ctx.beginPath(); ctx.moveTo(tx, -13 - openH); ctx.lineTo(tx + 2.5, -13 - openH + 5); ctx.lineTo(tx + 5, -13 - openH); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  private triggerDreadAmbush(zone: DreadZone) {
    zone.triggered = true;
    this.dreadPulseTimer = 4.6;
    this.audio.playBossRoar();
    this.addShake(0.4, 3.8);
    this.burstParticles(zone.x, zone.y - 6, '#e879f9', 30);
    this.onToast(`⚠ DREAD AMBUSH: ${zone.label} — Nightmares surge from the dark!`, 'void');

    const tid = getTerritoryAt(this.world, zone.x, zone.y);
    const tDef = TERRITORIES[tid];
    const mLv = Math.max(tDef.levelRange[1], MAPS[this.world.id]?.levelRange[0] ?? 1);
    const count = 5;
    const spawnedAdds: Enemy[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sx = this.player.x + Math.cos(a) * 115;
      const sy = this.player.y + Math.sin(a) * 95;
      const arch = tDef.enemies[i % tDef.enemies.length] ?? 'void_stalker';
      const isHunter = i === 0;
      const eLv = isHunter ? mLv + 1 : mLv;
      const rHp = isHunter ? 2.6 : 1.4;
      const maxHp = Math.round((48 + eLv * 12) * rHp * (1 + Math.max(0, eLv - 15) * 0.08));
      const dmg = Math.round((11 + eLv * 2.2) * (isHunter ? 1.4 : 1.1));
      const add: Enemy = {
        id: this.genSharedEnemyId(), archetype: arch, dynamicSpawn: true,
        name: isHunter ? `Nightmare ${arch.replace(/_/g, ' ')}` : `Ambush Stalker`,
        level: eLv, rarity: isHunter ? 'rare' : 'magic',
        mods: isHunter ? ['Nightmare', 'Volatile'] : ['Stalker'],
        territory: tid, x: sx, y: sy, vx: 0, vy: 0, homeX: sx, homeY: sy,
        hp: maxHp, maxHp, damage: dmg, speed: isHunter ? 64 : 58,
        radius: isHunter ? 10 : 8, aggroRange: 280, attackRange: 18, attackCooldown: 1.0, attackTimer: 0.3,
        behavior: 'charge', animTimer: 0, hitFlash: 0, chillTimer: 0, igniteTimer: 0, igniteDps: 0,
        shockTimer: 0, facing: 1, aiStateTimer: 0
      };
      this.world.enemies.push(add);
      spawnedAdds.push(add);
    }
    if (this.net.online && !this.soloServerMode) {
      this.net.broadcastWorldEvent({
        kind: 'dynamic_enemies', fromId: this.net.userId,
        triggeredDreadZoneId: zone.id,
        enemies: spawnedAdds.map((a) => this.serializeDynamicEnemy(a)),
        toast: `⚠ DREAD AMBUSH: ${zone.label} — Nightmares surge from the dark!`, toastCls: 'void'
      });
    }
  }

  private resetAfkState() {
    this.afkTimer = 0;
    this.afkStage = 0;
    this.afkEvent = null;
  }

  private registerPlayerActivity() {
    this.afkTimer = 0;
    this.afkStage = 0;
    if (this.afkEvent && this.afkEvent.kind === 'roots' && this.afkEvent.phase !== 'retract') {
      this.afkEvent.phase = 'retract';
      this.afkEvent.timer = 0;
      this.audio.playRootsErupt(true);
      this.spawnFloat(this.player.x, this.player.y - 24, 'Roots Recede...', '#a7f3d0', 0.9);
      this.burstParticles(this.player.x, this.player.y - 2, '#1f2937', 8);
    }
  }

  private getMapScaledAfkDamage(lethal: boolean): number {
    const mapLv = MAPS[this.world.id]?.bossLevel ?? 6;
    if (lethal) {
      return Math.max(38, Math.round(this.player.maxHp * 0.34 + mapLv * 4.5));
    }
    return Math.max(12, Math.round((14 + mapLv * 2.8) * (1 + Math.max(0, mapLv - 15) * 0.05)));
  }

  private triggerAfkAmbush(lethal: boolean) {
    const isTreeProp = (t: string) =>
      t === 'conifer' || t === 'oak' || t === 'charred_pine' || t === 'frost_pine' || t === 'dead_tree';
    const isRockProp = (t: string) => t === 'rock' || t === 'gravestone' || t === 'stump';

    let bestTree: (typeof this.world.props)[number] | null = null;
    let bestTreeD = 88;
    let bestRock: (typeof this.world.props)[number] | null = null;
    let bestRockD = 88;

    for (const p of this.world.props) {
      const dx = p.x - this.player.x;
      const dy = p.y - this.player.y;
      if (Math.abs(dx) > 90 || Math.abs(dy) > 90) continue;
      const d = Math.hypot(dx, dy);
      if (isTreeProp(p.type) && d < bestTreeD) { bestTreeD = d; bestTree = p; }
      else if (isRockProp(p.type) && d < bestRockD) { bestRockD = d; bestRock = p; }
    }

    if (bestTree) {
      this.afkEvent = {
        kind: 'tree', propId: bestTree.id, x: bestTree.x, y: bestTree.y,
        lethal, phase: 'awaken', timer: 0, progress: 0,
        strikesDone: 0, maxStrikes: lethal ? 5 : 2, strikeCooldown: 0.3, lungeAnim: 0, elapsedTotal: 0
      };
      if (lethal) {
        this.audio.playHorrorShriek();
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 6.0);
        this.addShake(0.45, 4.2);
        this.onToast('☠ THE TREE AWAKENS IN WRATH! Move now!', 'unique');
      } else {
        this.audio.playSpookyCreak();
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.2);
        this.addShake(0.22, 2.2);
        this.onToast('Something stirs in the branches beside you...', 'void');
      }
      this.burstParticles(bestTree.x, bestTree.y - 16, '#4ade80', lethal ? 26 : 14);
    } else if (bestRock) {
      this.afkEvent = {
        kind: 'rock', propId: bestRock.id, x: bestRock.x, y: bestRock.y,
        lethal, phase: 'awaken', timer: 0, progress: 0,
        strikesDone: 0, maxStrikes: lethal ? 5 : 2, strikeCooldown: 0.3, lungeAnim: 0, elapsedTotal: 0
      };
      if (lethal) {
        this.audio.playHorrorShriek();
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 6.0);
        this.addShake(0.45, 4.5);
        this.onToast('☠ AN ANCIENT ROCK HORROR RISES TO CRUSH YOU!', 'unique');
      } else {
        this.audio.playSpookyCreak();
        this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 3.2);
        this.addShake(0.24, 2.6);
        this.onToast('The stone beside you cracks open...', 'void');
      }
      this.burstParticles(bestRock.x, bestRock.y - 8, '#cbd5e1', lethal ? 26 : 14);
    } else {
      this.afkEvent = {
        kind: 'roots', propId: null, x: this.player.x, y: this.player.y,
        lethal, phase: 'awaken', timer: 0, progress: 0,
        strikesDone: 0, maxStrikes: 999, strikeCooldown: 0.35, lungeAnim: 0, elapsedTotal: 0
      };
      if (lethal) this.audio.playHorrorShriek();
      else this.audio.playRootsErupt(false);
      this.dreadPulseTimer = Math.max(this.dreadPulseTimer, lethal ? 6.0 : 4.0);
      this.addShake(0.3, 3.0);
      this.burstParticles(this.player.x, this.player.y, '#18181b', 22);
      this.onToast('Black venomous roots erupt beneath your feet! Move to escape!', 'void');
    }
  }

  private updateAfkSystem(dt: number) {
    if (!this.started || this.dead || this.isGuiUntargetable) return;

    if (!this.afkEvent) {
      this.afkTimer += dt;
      if (this.afkTimer >= 30) {
        this.afkTimer = 0;
        if (this.afkStage === 0) {
          this.afkStage = 1;
          this.triggerAfkAmbush(false);
        } else {
          this.afkStage = 2;
          this.triggerAfkAmbush(true);
        }
      }
      return;
    }

    const ev = this.afkEvent;
    ev.timer += dt;
    ev.elapsedTotal += dt;
    ev.lungeAnim = Math.max(0, ev.lungeAnim - dt * 2.8);

    if (ev.phase === 'awaken') {
      ev.progress = Math.min(1, ev.timer / 0.9);
      if (Math.random() < 0.25) {
        const col = ev.kind === 'tree' ? '#4ade80' : ev.kind === 'rock' ? '#94a3b8' : '#0f172a';
        this.burstParticles(ev.x + (Math.random() - 0.5) * 16, ev.y - 6, col, 2);
      }
      if (ev.timer >= 0.9) {
        ev.phase = 'attack';
        ev.timer = 0;
        ev.strikeCooldown = 0.25;
      }
      return;
    }

    if (ev.phase === 'attack') {
      ev.progress = 1;
      if (ev.kind === 'roots') {
        ev.x = this.player.x;
        ev.y = this.player.y;
        if (ev.elapsedTotal >= 30 && !ev.lethal) {
          ev.lethal = true;
          this.audio.playHorrorShriek();
          this.dreadPulseTimer = Math.max(this.dreadPulseTimer, 6.0);
          this.onToast('☠ THE BLACK ROOTS GROW VENOMOUS AND LETHAL! MOVE!', 'unique');
        }
      }

      ev.strikeCooldown -= dt;
      if (ev.strikeCooldown <= 0) {
        const mapLv = MAPS[this.world.id]?.bossLevel ?? 6;
        ev.lungeAnim = 1;
        ev.strikesDone += 1;

        if (ev.kind === 'roots') {
          ev.strikeCooldown = ev.lethal ? 0.95 : 1.25;
          const dmg = Math.round(this.getMapScaledAfkDamage(ev.lethal) * 0.65);
          this.player.iFrames = 0;
          this.damagePlayer(dmg);
          this.applyPlayerAffliction({
            kind: 'poison',
            duration: 5.5,
            poisonDps: Math.max(5, Math.round(dmg * 0.25 + mapLv * 0.4))
          });
          if (ev.lethal) {
            this.applyPlayerAffliction(
              ev.strikesDone % 2 === 0 ? { kind: 'slowness', duration: 3.5 } : { kind: 'no_healing', duration: 4.5 }
            );
          }
          this.burstParticles(this.player.x, this.player.y - 4, '#22c55e', 8);
          this.addShake(0.18, 2.6);
        } else {
          ev.strikeCooldown = ev.lethal ? 0.95 : 1.15;
          const dmg = this.getMapScaledAfkDamage(ev.lethal);
          this.player.iFrames = 0;
          this.damagePlayer(dmg);
          this.addShake(ev.lethal ? 0.3 : 0.16, ev.lethal ? 3.8 : 2.2);
          this.burstParticles(
            this.player.x, this.player.y - 8,
            ev.kind === 'tree' ? '#4ade80' : '#fb923c',
            ev.lethal ? 16 : 9
          );

          // Stage 2 Lethal extra horror techniques!
          if (ev.lethal) {
            if (ev.strikesDone % 2 === 1) this.audio.playHorrorShriek();
            else this.audio.playSpookyCreak();

            if (ev.kind === 'tree') {
              if (ev.strikesDone === 1) {
                this.applyPlayerAffliction({ kind: 'poison', duration: 5.5, poisonDps: Math.max(8, mapLv * 1.4) });
                for (let k = 0; k < 10; k++) {
                  const a = (k / 10) * Math.PI * 2 + this.time;
                  this.projectiles.push({
                    id: this.nextEntityId++, fromPlayer: false, kind: 'spore',
                    x: ev.x, y: ev.y - 14, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105,
                    damage: Math.round(dmg * 0.4), crit: false, life: 1.8, maxLife: 1.8, radius: 4, color: '#4ade80',
                    hitIds: new Set(), forkLeft: 0, chainLeft: 0, addFire: 0, addCold: false, lifeLeech: 0, pierce: 0,
                    affliction: { kind: 'poison', duration: 5.0, poisonDps: Math.max(6, mapLv) }
                  });
                }
              } else if (ev.strikesDone === 2) {
                this.applyPlayerAffliction({ kind: 'blindness', duration: 3.5 });
              } else if (ev.strikesDone === 3) {
                this.applyPlayerAffliction({ kind: 'silenced', duration: 2.0 });
                this.telegraphs.push({
                  id: this.nextEntityId++, kind: 'void_beam', x: this.player.x, y: this.player.y,
                  radius: 44, timer: 0, duration: 0.72, color: '#4ade80', damage: Math.round(dmg * 0.75), fromPlayer: false,
                  affliction: { kind: 'silenced', duration: 2.0 }
                });
              }
            } else if (ev.kind === 'rock') {
              if (ev.strikesDone === 1) {
                this.applyPlayerAffliction({ kind: 'dizziness', duration: 3.0 });
              } else if (ev.strikesDone === 2) {
                this.applyPlayerAffliction({ kind: 'no_healing', duration: 5.0 });
                this.applyPlayerAffliction({ kind: 'slowness', duration: 3.5 });
              } else if (ev.strikesDone === 3) {
                for (let m = 0; m < 3; m++) {
                  this.telegraphs.push({
                    id: this.nextEntityId++, kind: 'meteor',
                    x: this.player.x + (Math.random() - 0.5) * 60, y: this.player.y + (Math.random() - 0.5) * 60,
                    radius: 30, timer: 0, duration: 0.65 + m * 0.14, color: '#fb923c',
                    damage: Math.round(dmg * 0.7), fromPlayer: false,
                    affliction: { kind: 'dizziness', duration: 3.0 }
                  });
                }
              }
            }
          }

          if (ev.strikesDone >= ev.maxStrikes || this.dead) {
            ev.phase = 'revert';
            ev.timer = 0;
            this.audio.playSpookyCreak();
          }
        }
      }
      return;
    }

    // Revert / Retract back to original tree/rock or underground
    ev.progress = Math.max(0, 1 - ev.timer / 0.75);
    if (ev.timer >= 0.75) {
      const wasRoots = ev.kind === 'roots';
      this.afkEvent = null;
      this.afkTimer = 0;
      if (!wasRoots && this.afkStage === 1) {
        this.onToast('It slumbers again... Stay still 30s more and it will return to kill you!', 'void');
      }
    }
  }

  private renderAfkEntity(ctx: CanvasRenderingContext2D, ev: AfkAmbushEvent, cx: number, cy: number) {
    const sx = Math.round(ev.x - cx);
    const sy = Math.round(ev.y - cy);
    const p = ev.progress;
    const t = this.time;
    const dx = this.player.x - ev.x;
    const dy = this.player.y - ev.y;
    const lunge = ev.lungeAnim;

    ctx.save();
    if (ev.kind === 'tree') {
      // Shadow pool
      ctx.fillStyle = ev.lethal ? 'rgba(120, 18, 32, 0.55)' : 'rgba(12, 48, 22, 0.52)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, 16 + p * 6, 8 + p * 3, 0, 0, Math.PI * 2); ctx.fill();

      // Twisted green zombified bark trunk leaning toward player
      const lean = Math.sign(dx || 1) * (p * 3 + lunge * 6);
      ctx.fillStyle = ev.lethal ? '#18331e' : '#1f3f26';
      ctx.strokeStyle = ev.lethal ? '#0f1f14' : '#0b2412';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy + 2);
      ctx.lineTo(sx - 8 + lean * 0.6, sy - 22 * (0.7 + 0.3 * p));
      ctx.lineTo(sx + 8 + lean * 0.6, sy - 22 * (0.7 + 0.3 * p));
      ctx.lineTo(sx + 6, sy + 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Haunted mossy canopy
      ctx.fillStyle = ev.lethal ? '#164e2e' : '#266b3a';
      ctx.beginPath();
      ctx.ellipse(sx + lean * 0.7, sy - 26 - p * 4, 15 + p * 3, 11 + p * 2, Math.sin(t * 4) * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ev.lethal ? '#4ade80' : '#6ee7b7';
      ctx.globalAlpha = 0.25 + Math.sin(t * 6) * 0.12;
      ctx.beginPath();
      ctx.ellipse(sx + lean * 0.7, sy - 27 - p * 4, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Glowing eerie eyes & jagged maw
      const ex = sx + lean * 0.55;
      const ey = sy - 16;
      const eyeCol = ev.lethal ? '#ff3b5c' : '#86efac';
      ctx.fillStyle = eyeCol;
      ctx.fillRect(ex - 4, ey, 2.5, 2.5);
      ctx.fillRect(ex + 2, ey, 2.5, 2.5);
      ctx.fillStyle = '#07140b';
      ctx.fillRect(ex - 4, ey + 5, 8, 2 + Math.round(p * 2 + lunge * 2));

      // Whipping zombified green vine-branches reaching toward the player!
      const bCount = ev.lethal ? 6 : 4;
      for (let i = 0; i < bCount; i++) {
        const spread = (i - (bCount - 1) / 2) * 0.42;
        const reach = (0.35 + p * 0.65) * (0.65 + lunge * 0.62);
        const wave = Math.sin(t * (ev.lethal ? 11 : 7) + i * 1.4) * 8;
        const tx = sx + dx * reach + Math.cos(spread) * wave;
        const ty = sy - 16 + dy * reach + Math.sin(spread) * wave;
        const cpx = (sx + tx) / 2 + wave * 0.7;
        const cpy = (sy - 18 + ty) / 2 - 12 * p;
        ctx.strokeStyle = i % 2 === 0 ? '#166534' : '#22c55e';
        ctx.lineWidth = (ev.lethal ? 3.5 : 2.6) * p;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx + lean * 0.4, sy - 14); ctx.quadraticCurveTo(cpx, cpy, tx, ty); ctx.stroke();
        // Claw tip
        ctx.fillStyle = ev.lethal ? '#fb7185' : '#bbf7d0';
        ctx.beginPath(); ctx.arc(tx, ty, 1.8 + lunge * 1.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (ev.kind === 'rock') {
      // Cracked fissure beneath rock
      ctx.fillStyle = 'rgba(10, 10, 16, 0.78)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, 16 + p * 8, 7 + p * 4, 0, 0, Math.PI * 2); ctx.fill();

      // Rising jagged Stone Horror emerging from under the boulder
      const rise = p * 20;
      const slam = lunge * 7;
      ctx.fillStyle = ev.lethal ? '#292524' : '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 2 - rise * 0.15);
      ctx.lineTo(sx - 14, sy - 10 - rise);
      ctx.lineTo(sx - 5, sy - 18 - rise);
      ctx.lineTo(sx + 6, sy - 17 - rise);
      ctx.lineTo(sx + 14, sy - 9 - rise);
      ctx.lineTo(sx + 12, sy + 2 - rise * 0.15);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Glowing molten rune cracks & eyes
      const runeCol = ev.lethal ? '#ff4d6d' : '#fbbf24';
      ctx.strokeStyle = runeCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy - 14 - rise); ctx.lineTo(sx + 1, sy - 6 - rise); ctx.lineTo(sx - 2, sy - 1 - rise);
      ctx.stroke();
      ctx.fillStyle = runeCol;
      ctx.fillRect(sx - 5, sy - 11 - rise, 3, 2.5);
      ctx.fillRect(sx + 3, sy - 11 - rise, 3, 2.5);

      // Heavy swinging stone fists slamming toward player
      for (const dir of [-1, 1]) {
        const fistX = sx + dir * (15 - lunge * 4) + (dx * 0.45 * lunge);
        const fistY = sy - 8 - rise + Math.sin(t * 7 + dir) * 4 + slam + (dy * 0.45 * lunge);
        ctx.fillStyle = ev.lethal ? '#3f3f46' : '#64748b';
        ctx.strokeStyle = runeCol;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(fistX, fistY, 5 + (ev.lethal ? 1.5 : 0), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else {
      // Pitch-black venomous roots erupting right beneath the player!
      ctx.fillStyle = 'rgba(5, 5, 10, 0.85)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, 18 * Math.max(0.2, p), 8 * Math.max(0.2, p), 0, 0, Math.PI * 2); ctx.fill();

      const rCount = 7;
      for (let i = 0; i < rCount; i++) {
        const a = (i / rCount) * Math.PI * 2 + Math.sin(t * 1.5 + i) * 0.15;
        const bx = sx + Math.cos(a) * 14 * p;
        const by = sy + Math.sin(a) * 7 * p;
        const h = (18 + (i % 3) * 7 + lunge * 10) * p;
        const whip = Math.sin(t * (ev.lethal ? 12 : 8) + i * 1.9) * (6 + lunge * 5);
        const tx = sx + whip * 0.4 + Math.cos(a) * (4 - lunge * 3);
        const ty = sy - h;
        const cpx = bx + whip * 0.8;
        const cpy = (by + ty) / 2;

        // Thick obsidian root body
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = (ev.lethal ? 4.2 : 3.2) * Math.max(0.35, p);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cpx, cpy, tx, ty); ctx.stroke();
        // Glowing venomous green/violet inner vein
        ctx.strokeStyle = ev.lethal ? '#d946ef' : '#22c55e';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cpx, cpy, tx, ty); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderMinimap() {
    const mc = this.mctx;
    const w = this.minimapCanvas.width, h = this.minimapCanvas.height;
    mc.imageSmoothingEnabled = false;
    mc.drawImage(this.world.minimapCanvas, 0, 0, w, h);
    const sx = w / this.world.width, sy = h / this.world.height;

    for (const p of this.world.props) {
      if (p.type === 'map_portal') {
        mc.fillStyle = '#5fd4ff';
        mc.fillRect((p.x / 16) * sx - 2.5, (p.y / 16) * sy - 2.5, 5, 5);
      } else if (p.type === 'void_exit_portal') {
        const px = (p.x / 16) * sx, py = (p.y / 16) * sy;
        mc.fillStyle = Math.sin(this.time * 8) > 0 ? '#38bdf8' : '#7dd3fc';
        mc.beginPath(); mc.arc(px, py, 4, 0, Math.PI * 2); mc.fill();
        mc.fillStyle = '#ffffff';
        mc.beginPath(); mc.arc(px, py, 2, 0, Math.PI * 2); mc.fill();
      } else if (p.type.startsWith('shrine_') && !p.used) {
        mc.fillStyle = '#6eff9a';
        mc.fillRect((p.x / 16) * sx - 1.5, (p.y / 16) * sy - 1.5, 3, 3);
      }
    }

    // Untriggered Cursed Dread Ambush Zones (hidden at Night for sudden jumpscares!)
    const isNightNow = this.getDayNightState().isNight;
    if (!isNightNow && this.world.dreadZones && !this.isGuiUntargetable) {
      mc.fillStyle = Math.sin(this.time * 5) > 0 ? '#f43f5e' : '#c084fc';
      for (const z of this.world.dreadZones) {
        if (z.triggered) continue;
        mc.beginPath(); mc.arc((z.x / 16) * sx, (z.y / 16) * sy, 2.3, 0, Math.PI * 2); mc.fill();
      }
    }

    // Cursed Blood-Eye Totem markers (hidden at Night!)
    if (!isNightNow && this.world.worldHazards) {
      mc.fillStyle = '#b91c1c';
      for (const h of this.world.worldHazards) {
        if (h.kind !== 'blood_totem') continue;
        mc.beginPath(); mc.arc((h.x / 16) * sx, (h.y / 16) * sy, 1.9, 0, Math.PI * 2); mc.fill();
      }
    }

    // Mini-boss diamonds (orange), Chest Boss (gold/red), Wandering Ghosts (flickering cyan), Elite Boss skull (red/gold)
    // Stealth Night-Stalkers & ALL stalking threats stay hidden at Night until faced!
    for (const e of this.world.enemies) {
      if (e.dead || e.dormant) continue;
      if (e.stealthCloak && !e.ghostAlerted) continue;
      if (isNightNow && (e.isNightThreat || e.ghostVariant || e.opThreatKind) && !e.ghostAlerted) continue;
      if (e.opThreatKind && (e.disguised || e.burrowed || !e.ghostAlerted)) continue;
      const ex = (e.x / 16) * sx, ey = (e.y / 16) * sy;
      if (e.opThreatKind) {
        mc.fillStyle = Math.sin(this.time * 14) > 0 ? '#ff1f44' : '#f43f5e';
        mc.beginPath(); mc.moveTo(ex, ey - 4.2); mc.lineTo(ex + 4.2, ey); mc.lineTo(ex, ey + 4.2); mc.lineTo(ex - 4.2, ey); mc.closePath(); mc.fill();
      } else if (e.chestBoss) {
        mc.fillStyle = Math.sin(this.time * 12) > 0 ? '#ffd452' : '#ef4444';
        mc.fillRect(ex - 3.5, ey - 3.5, 7, 7);
        mc.fillStyle = '#18050b';
        mc.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      } else if (e.ghostVariant) {
        const flick = Math.sin(this.time * 9 + e.id) > -0.2;
        if (e.ghostVariant === 'reaper') {
          mc.strokeStyle = flick ? '#ef4444' : '#67e8f9';
          mc.lineWidth = 1.4;
          mc.beginPath(); mc.arc(ex, ey, 3.6, 0, Math.PI * 2); mc.stroke();
        }
        mc.fillStyle = flick ? '#a5f3fc' : '#67e8f9';
        mc.beginPath(); mc.arc(ex, ey, e.ghostVariant === 'reaper' ? 2.2 : 1.9, 0, Math.PI * 2); mc.fill();
      } else if (e.rarity === 'miniboss') {
        mc.fillStyle = '#ff9c38';
        mc.beginPath(); mc.moveTo(ex, ey - 3.5); mc.lineTo(ex + 3.5, ey); mc.lineTo(ex, ey + 3.5); mc.lineTo(ex - 3.5, ey); mc.closePath(); mc.fill();
      } else if (e.isUltraMythical) {
        const up = (this.time * 3.5) % 1;
        mc.strokeStyle = Math.sin(this.time * 16) > 0 ? '#ff6d00' : '#facc15';
        mc.lineWidth = 2.2;
        mc.beginPath(); mc.arc(ex, ey, 4 + up * 14, 0, Math.PI * 2); mc.stroke();
        mc.fillStyle = Math.sin(this.time * 16) > 0 ? '#ff3d00' : '#fef08a';
        mc.beginPath(); mc.arc(ex, ey, 4.6, 0, Math.PI * 2); mc.fill();
        mc.fillStyle = '#18050b';
        mc.beginPath(); mc.arc(ex, ey, 1.8, 0, Math.PI * 2); mc.fill();
      } else if (e.rarity === 'elite_boss') {
        mc.fillStyle = '#ff3850';
        mc.fillRect(ex - 3.5, ey - 3.5, 7, 7);
        mc.fillStyle = '#ffe28a';
        mc.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }
    }

    // ACTIVELY FLASHING VOID BREACH PORTAL ICON until it despawns!
    if (this.voidState.activePortal) {
      const vx = (this.voidState.activePortal.x / 16) * sx;
      const vy = (this.voidState.activePortal.y / 16) * sy;
      const pulse = (this.time * 4) % 1;
      mc.save();
      mc.strokeStyle = Math.sin(this.time * 14) > 0 ? '#ff6bff' : '#ffffff';
      mc.lineWidth = 2;
      mc.beginPath();
      mc.arc(vx, vy, 4 + pulse * 13, 0, Math.PI * 2);
      mc.stroke();
      mc.fillStyle = Math.sin(this.time * 14) > 0 ? '#e042ff' : '#ffffff';
      mc.beginPath();
      mc.arc(vx, vy, 4.5, 0, Math.PI * 2);
      mc.fill();
      mc.restore();
    }

    // Same-map Teammate markers + Team Leader 5s flashing green circular outline pings
    if (this.net.teamId) {
      const nowMs = Date.now();
      for (const rp of this.net.remotePlayers.values()) {
        if (rp.teamId !== this.net.teamId) continue;
        const tx = (rp.x / 16) * sx;
        const ty = (rp.y / 16) * sy;
        const ping = this.teammateMapPings.get(rp.id);
        const isPinged = Boolean(ping && nowMs < ping.expiresAt);
        const isHovered = this.hoveredTeammateId === rp.id;
        if (isPinged || isHovered) {
          const blink = Math.sin(this.time * 16) > 0;
          mc.save();
          // Flashing green overlay bordered circles strictly on the MINIMAP!
          for (let r = 0; r < 3; r++) {
            const p = (this.time * 1.65 + r * 0.333) % 1;
            mc.strokeStyle = r === 0 ? '#22c55e' : r === 1 ? '#4ade80' : '#bbf7d0';
            mc.lineWidth = 2.4 - r * 0.35;
            mc.globalAlpha = (1 - p) * 0.98;
            mc.beginPath();
            mc.arc(tx, ty, 5 + p * 17, 0, Math.PI * 2);
            mc.stroke();
          }
          mc.globalAlpha = 1;
          mc.fillStyle = '#052e16';
          mc.beginPath(); mc.arc(tx, ty, 6.2, 0, Math.PI * 2); mc.fill();
          mc.fillStyle = blink ? '#4ade80' : '#ffffff';
          mc.beginPath(); mc.arc(tx, ty, 4.3, 0, Math.PI * 2); mc.fill();
          mc.strokeStyle = blink ? '#22c55e' : '#86efac';
          mc.lineWidth = 2.0;
          mc.beginPath(); mc.arc(tx, ty, 7.2, 0, Math.PI * 2); mc.stroke();
          mc.restore();
        } else {
          if (ping && nowMs >= ping.expiresAt) this.teammateMapPings.delete(rp.id);
          mc.fillStyle = '#0c0f16'; mc.beginPath(); mc.arc(tx, ty, 3.2, 0, Math.PI * 2); mc.fill();
          mc.fillStyle = rp.teamColor || '#38bdf8'; mc.beginPath(); mc.arc(tx, ty, 2.0, 0, Math.PI * 2); mc.fill();
        }
      }
    }

    // Player marker
    const px = (this.player.x / 16) * sx, py = (this.player.y / 16) * sy;
    mc.fillStyle = '#0c0f16'; mc.beginPath(); mc.arc(px, py, 3.8, 0, Math.PI * 2); mc.fill();
    mc.fillStyle = '#ff595e'; mc.beginPath(); mc.arc(px, py, 2.4, 0, Math.PI * 2); mc.fill();
  }

  private drawSpeechCloud(
    octx: CanvasRenderingContext2D,
    anchorX: number,
    anchorY: number,
    text: string,
    ageSec: number,
    duration: number,
    isQuick: boolean
  ) {
    const popScale = ageSec < 0.14 ? 0.72 + (ageSec / 0.14) * 0.28 : 1;
    const rem = duration - ageSec;
    const alpha = rem < 0.65 ? Math.max(0, rem / 0.65) : 1;
    if (alpha <= 0.01) return;

    octx.save();
    octx.globalAlpha = alpha;
    octx.font = '600 11px Inter, system-ui, sans-serif';
    const maxLineW = 158;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (octx.measureText(test).width > maxLineW && cur) {
        lines.push(cur);
        cur = w;
        if (lines.length === 2) break;
      } else {
        cur = test;
      }
    }
    if (cur && lines.length < 3) lines.push(cur);
    if (lines.length === 0) lines.push(text.slice(0, 24));
    const maxW = Math.max(34, ...lines.map((l) => octx.measureText(l).width));
    const padX = 10;
    const padY = 6;
    const lineH = 14;
    const boxW = Math.min(maxLineW + padX * 2, maxW + padX * 2);
    const boxH = lines.length * lineH + padY * 2;
    const cx = Math.max(boxW / 2 + 6, Math.min(this.cssW - boxW / 2 - 6, anchorX));
    const bottomY = Math.max(boxH + 10, anchorY - 6);

    octx.translate(cx, bottomY);
    octx.scale(popScale, popScale);
    octx.translate(-cx, -bottomY);

    octx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    octx.beginPath();
    octx.roundRect(cx - boxW / 2 + 1, bottomY - boxH + 2, boxW, boxH, 10);
    octx.fill();

    octx.fillStyle = 'rgba(252, 250, 245, 0.96)';
    octx.strokeStyle = isQuick ? '#38bdf8' : '#d4b06a';
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.roundRect(cx - boxW / 2, bottomY - boxH, boxW, boxH, 10);
    octx.fill();
    octx.stroke();

    // Downward cloud tail
    const tailX = Math.max(cx - boxW / 2 + 10, Math.min(cx + boxW / 2 - 10, anchorX));
    octx.beginPath();
    octx.moveTo(tailX - 5, bottomY - 0.5);
    octx.lineTo(tailX + 5, bottomY - 0.5);
    octx.lineTo(tailX, bottomY + 6);
    octx.closePath();
    octx.fill();
    octx.stroke();
    octx.fillStyle = 'rgba(252, 250, 245, 0.96)';
    octx.fillRect(tailX - 4.5, bottomY - 2, 9, 2.5);

    octx.fillStyle = '#111827';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    lines.forEach((ln, idx) => {
      octx.fillText(ln, cx, bottomY - boxH + padY + idx * lineH + lineH / 2);
    });
    octx.restore();
  }

  private emitHud() {
    const tid = getTerritoryAt(this.world, this.player.x, this.player.y);
    const tDef = TERRITORIES[tid];
    const mDef = MAPS[this.world.id];
    const lvStr = tDef.levelRange[0] === tDef.levelRange[1] ? `Lv.${tDef.levelRange[0]}` : `Lv.${tDef.levelRange[0]}-${tDef.levelRange[1]}`;

    const scaledPairs = QUESTS.map((q) => {
      const sq = getScaledQuest(q, this.questTier);
      const st = this.quests[q.id] ?? { progress: 0, claimed: false };
      return { sq, st, complete: st.progress >= sq.target };
    });

    const claimable = scaledPairs.filter(({ st, complete }) => !st.claimed && complete).length;

    const activeQuests = scaledPairs
      .filter(({ st }) => !st.claimed)
      .sort((a, b) => {
        if (a.complete !== b.complete) return a.complete ? -1 : 1;
        return (b.st.progress / Math.max(1, b.sq.target)) - (a.st.progress / Math.max(1, a.sq.target));
      })
      .slice(0, 3)
      .map(({ sq, st, complete }) => ({
        id: sq.id, title: sq.title,
        progress: st.progress, target: sq.target,
        complete
      }));

    // Live Right-Side Status Icons (hover refreshes countdown every frame!)
    const statusIcons: StatusIconInfo[] = [];
    if (this.isGuiUntargetable) {
      statusIcons.push({
        id: 'gui_untargetable', icon: '🛡', label: 'GUI Safe',
        remainingSec: 1, color: '#38bdf8',
        tooltipTitle: 'Untargetable (GUI Open)',
        tooltipBody: 'The world continues running live while you are completely untouchable until you close the GUI.'
      });
    }
    if (this.pvpProtectTimer > 0) {
      statusIcons.push({
        id: 'pvp_shield', icon: '🛡', label: `${Math.ceil(this.pvpProtectTimer)}s`,
        remainingSec: this.pvpProtectTimer, color: '#38bdf8',
        tooltipTitle: 'PvPvE Spawn Protection',
        tooltipBody: `Immune to all player & monster damage for ${this.pvpProtectTimer.toFixed(1)}s.`
      });
    }
    if (this.tradeBanRemainingSec > 0) {
      const isBan = this.tradeBanRemainingSec > 60;
      statusIcons.push({
        id: 'trade_ban', icon: '🚫', label: this.formatSec(this.tradeBanRemainingSec),
        remainingSec: this.tradeBanRemainingSec, color: '#ef4444',
        tooltipTitle: isBan ? 'Trade Banned (30m Penalty)' : 'Trade Timeout',
        tooltipBody: `Trading disabled for ${this.formatSec(this.tradeBanRemainingSec)}. Timer only counts down while actively playing.`
      });
    }
    if (this.inPvpCombatTimer > 0) {
      statusIcons.push({
        id: 'pvp_combat', icon: '⚔', label: `${Math.ceil(this.inPvpCombatTimer)}s`,
        remainingSec: this.inPvpCombatTimer, color: '#f97316',
        tooltipTitle: 'In PvP Combat',
        tooltipBody: `Logging out now drops 5% of your inventory on the ground! (${Math.ceil(this.inPvpCombatTimer)}s left)`
      });
    }
    for (const b of this.buffs) {
      statusIcons.push({
        id: b.id, icon: '✦', label: `${Math.ceil(b.remaining)}s`,
        remainingSec: b.remaining, color: b.color,
        tooltipTitle: b.label,
        tooltipBody: `Active buff remaining: ${b.remaining.toFixed(1)}s.`
      });
    }

    // Live Debuff / Affliction Status Icons on the right side!
    const debuffMeta: { k: PlayerDebuffKind; icon: string; name: string; color: string; desc: string }[] = [
      { k: 'blindness', icon: '👁', name: 'Blindness', color: '#cbd5e1', desc: 'Vision shrouded & slight aim jitter.' },
      { k: 'slowness', icon: '❄', name: 'Slowness', color: '#7dd3fc', desc: 'Movement speed reduced by 50%.' },
      { k: 'nausea', icon: '🤢', name: 'Nausea', color: '#86efac', desc: 'Unstable undulating vision & emerald haze.' },
      { k: 'dizziness', icon: '😵', name: 'Dizziness', color: '#fde047', desc: 'Movement controls are inverted!' },
      { k: 'no_healing', icon: '🩸', name: 'No Healing', color: '#fb7185', desc: 'Life flasks, regen, globes, leech & auras blocked!' },
      { k: 'poison', icon: '☠', name: 'Poison', color: '#4ade80', desc: 'Taking periodic poison damage over time.' },
      { k: 'silenced', icon: '🔇', name: 'Silenced', color: '#e879f9', desc: 'Unable to cast active or summoning skills!' }
    ];
    for (const dm of debuffMeta) {
      const rem = this.playerDebuffs[dm.k];
      if (rem > 0) {
        statusIcons.push({
          id: `debuff_${dm.k}`, icon: dm.icon, label: `${rem.toFixed(1)}s`,
          remainingSec: rem, color: dm.color,
          tooltipTitle: `Affliction: ${dm.name}`,
          tooltipBody: `${dm.desc} (${rem.toFixed(1)}s remaining)`
        });
      }
    }
    if (this.afkEvent) {
      const ev = this.afkEvent;
      const lbl =
        ev.kind === 'tree'
          ? ev.lethal ? 'Wrath Tree!' : 'Awakened Tree'
          : ev.kind === 'rock'
          ? ev.lethal ? 'Stone Terror!' : 'Rock Horror'
          : 'Black Roots!';
      statusIcons.push({
        id: 'afk_ambush',
        icon: ev.kind === 'tree' ? '🌲' : ev.kind === 'rock' ? '🪨' : '🖤',
        label: lbl,
        remainingSec: 1,
        color: ev.lethal ? '#ef4444' : '#a855f7',
        tooltipTitle: ev.lethal ? 'AFK Horror (LETHAL)' : 'AFK Ambush',
        tooltipBody: ev.kind === 'roots'
          ? 'Black venomous roots lash from underground! Move to escape!'
          : 'You stood AFK for too long! Move or press a key to break the ambush.'
      });
    }

    this.onHudUpdate({
      hp: Math.round(this.player.hp), maxHp: this.player.maxHp,
      shield: Math.round(this.player.shield), maxShield: Math.round(this.player.maxShield),
      characterClass: this.characterClass,
      mana: Math.round(this.player.mana), maxMana: this.player.maxMana,
      level: this.level, xp: this.xp, xpNeeded: this.xpNeededForLevel(this.level),
      unspentPassives: this.unspentPassives, vaalSouls: Math.floor(this.vaalSouls),
      territoryName: tDef.name, territoryColor: tDef.accentColor, territoryLv: lvStr,
      mapName: mDef.name,
      buffs: this.buffs.map((b) => ({ ...b })),
      flasks: this.flasks.map((f) => ({ charges: f.charges, max: f.max })),
      skills: this.equippedSkills.map((id, slotIndex) => ({
        slotIndex,
        keyLabel: SKILL_SLOT_KEYS[slotIndex],
        id,
        cd: this.skillSlots[id]?.cooldown ?? 0,
        maxCd: SKILLS[id]?.baseCooldown ?? 1,
        gems: [...(this.skillSlots[id]?.gems ?? [])],
        isVaal: !!SKILLS[id]?.isVaal,
        vaalReady: SKILLS[id]?.isVaal ? this.vaalSouls >= (SKILLS[id].vaalCost ?? 100) : false,
        level: this.skillProgress[id]?.level ?? 1
      })),
      summonSlots: this.equippedSummons.map((id) => {
        const alive = id ? this.summonUnits.filter((u) => u.skillId === id && !u.dead) : [];
        return {
          id, level: id ? this.summonLevels[id] ?? 0 : 0,
          cd: id ? this.summonCooldowns[id] : 0,
          activeCount: alive.length,
          activeLifeSec: alive.length > 0 ? Math.max(...alive.map((u) => u.life)) : 0,
          maxLifeSec: SUMMON_DECAY_SEC
        };
      }),
      dayNight: this.getDayNightState(),
      boss: this.activeBoss
        ? {
            name: this.activeBoss.name, level: this.activeBoss.level,
            hp: Math.max(0, Math.round(this.activeBoss.hp)), maxHp: this.activeBoss.maxHp,
            isElite: this.activeBoss.rarity === 'elite_boss',
            isUltra: !!this.activeBoss.isUltraMythical,
            title: this.activeBoss.ultraTitle,
            passives: this.activeBoss.ultraPassives?.map((pid) => ULTRA_PASSIVES[pid].short),
            actives: this.activeBoss.ultraActives?.map((aid) => ULTRA_ACTIVES[aid].name)
          }
        : null,
      interactPrompt: this.nearestPrompt,
      muted: this.audio.isMuted(),
      zoomPct: Math.round(this.currentZoom * 100),
      voidAlert: {
        active: !!this.voidState.activePortal,
        remaining: this.voidState.activePortal ? Math.max(0, this.voidState.activePortal.remaining) : 0,
        inVoid: this.voidState.inVoidRealm,
        returnTimer: Math.max(0, this.voidState.voidReturnTimer),
        nextSpawnSec: Math.max(0, Math.round(this.voidState.nextSpawnTimer))
      },
      claimableQuests: claimable,
      questTier: this.questTier,
      questTierName: getQuestTierInfo(this.questTier).name,
      totalQuestsCompleted: this.totalQuestsCompleted,
      ownedSummonCount: Object.keys(this.summonLevels).length,
      activeQuests,
      statusIcons,
      username: this.net.username,
      online: this.net.online && !this.soloServerMode,
      soloServerMode: this.soloServerMode,
      serverShard: this.serverShard,
      serverPlayerCount: this.soloServerMode ? 1 : this.getServerRoster().length,
      serverMaxPlayers: this.soloServerMode ? 1 : MAX_PLAYERS_PER_SERVER,
      serverRoster: this.getServerRoster(),
      remoteCount: this.net.remotePlayers.size,
      teamColor: this.net.teamColor,
      teamSize: this.net.getTeamMembers().length,
      teamRoster: this.getTeamPartyRoster(),
      inTeam: !!this.net.teamId,
      isTeamLeader: this.net.isTeamLeader(),
      teamLeaderName: this.net.getTeamLeaderName(),
      silenced: this.playerDebuffs.silenced > 0,
      crypton: this.currency.crypton ?? 0,
      isMounted: this.isMounted,
      equippedMount: this.getEquippedMount(),
      ownedMounts: this.ownedMounts.map((m) => ({ ...m })),
      dragonSkillCds: [this.dragonSkillCooldowns[0], this.dragonSkillCooldowns[1]],
      dragonBreathing: !!this.dragonBreathState?.active,
      ultraBossAlert: (() => {
        const ub = this.activeUltraBossId !== null
          ? this.world.enemies.find((e) => e.id === this.activeUltraBossId && !e.dead && e.isUltraMythical)
          : undefined;
        if (ub) {
          return {
            name: ub.name, title: ub.ultraTitle || ULTRA_BOSS_CATALOG[ub.ultraBossId ?? 'blob_annihilation'].title, active: true,
            nextSpawnSec: 0, hpPct: Math.max(0, Math.min(100, (ub.hp / Math.max(1, ub.maxHp)) * 100))
          };
        }
        return this.ultraBossSpawnAt > 0
          ? { name: '', title: '', active: false, nextSpawnSec: Math.max(0, Math.ceil((this.ultraBossSpawnAt - Date.now()) / 1000)), hpPct: 0 }
          : null;
      })()
    });
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    this.meter?.remove();
    this.threeEnemies.destroy();
  }
}
