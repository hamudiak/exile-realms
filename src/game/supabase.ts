import { createClient, Session } from '@supabase/supabase-js';
import { CharacterClass, PlayerPlatform, SaveData, ServerPlayerInfo, ServerWorldState, WorldDropPayloadItem } from './types';

export const SUPABASE_URL = 'https://muauaahwjhazumiarfkm.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_dALdfyZOiNG4-h_mM0xOcw_0G2Srdpw';
export const SITE_URL =
  window.location.hostname === 'localhost'
    ? window.location.origin + window.location.pathname
    : 'https://hamudiak.github.io/exile-realms/';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export interface CloudProfile {
  id: string;
  username: string;
  character_class?: CharacterClass | null;
  save_data: Partial<SaveData>;
  trade_ban_remaining_sec: number;
  trade_cancel_count: number;
}

export async function signUpAccount(
  username: string,
  email: string,
  password: string
): Promise<{ session: Session | null; needsConfirm: boolean; error?: string; username?: string }> {
  const uname = username.trim();
  const mail = email.trim().toLowerCase();
  if (uname.length < 3 || uname.length > 20) {
    return { session: null, needsConfirm: false, error: 'Username must be 3–20 characters.' };
  }
  if (!mail.includes('@')) {
    return { session: null, needsConfirm: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { session: null, needsConfirm: false, error: 'Password must be at least 6 characters.' };
  }

  // Check username availability first
  try {
    const chk = await fetch(`${SUPABASE_URL}/functions/v1/auth-signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ action: 'check_username', username: uname })
    });
    const chkJson = await chk.json();
    if (!chkJson.available) {
      return { session: null, needsConfirm: false, error: chkJson.reason || 'That username is already taken.' };
    }
  } catch {
    // Continue and let unique DB constraint enforce it
  }

  const { data, error } = await supabase.auth.signUp({
    email: mail,
    password,
    options: { data: { username: uname }, emailRedirectTo: SITE_URL }
  });

  if (error) return { session: null, needsConfirm: false, error: error.message };
  if (!data.user) return { session: null, needsConfirm: false, error: 'Signup failed. Try again.' };

  if (data.session) {
    await supabase.from('profiles').upsert({
      id: data.user.id,
      username: uname,
      save_data: {},
      trade_ban_remaining_sec: 0,
      trade_cancel_count: 0
    });
    await supabase.from('player_directory').upsert({
      id: data.user.id,
      username: uname,
      level: 1,
      current_map: 'verdant_expanse'
    });
    return { session: data.session, needsConfirm: false, username: uname };
  }

  return { session: null, needsConfirm: true, username: uname };
}

export async function signInAccount(
  identifier: string,
  password: string
): Promise<{ session: Session | null; username?: string; error?: string }> {
  const idStr = identifier.trim();
  if (!idStr || !password) return { session: null, error: 'Enter your username/email and password.' };

  try {
    const resp = await fetch(`${SUPABASE_URL}/functions/v1/auth-signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ identifier: idStr, password })
    });
    const json = await resp.json();
    if (!resp.ok || !json.session) {
      return { session: null, error: json.error || 'Invalid credentials.' };
    }
    await supabase.auth.setSession({
      access_token: json.session.access_token,
      refresh_token: json.session.refresh_token
    });
    return { session: json.session, username: json.username };
  } catch (err) {
    return { session: null, error: (err as Error).message || 'Network error.' };
  }
}

export async function sendPasswordResetEmail(email: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: SITE_URL });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateAccountPassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  if (newPassword.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function fetchOrCreateProfile(uid: string, fallbackName: string): Promise<CloudProfile | null> {
  const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (data) return data as CloudProfile;
  const cleanName = fallbackName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || `Exile${uid.slice(0, 4)}`;
  const { data: ins } = await supabase
    .from('profiles')
    .upsert({ id: uid, username: cleanName, save_data: {}, trade_ban_remaining_sec: 0, trade_cancel_count: 0 })
    .select('*')
    .single();
  await supabase.from('player_directory').upsert({ id: uid, username: cleanName, level: 1, current_map: 'verdant_expanse' });
  return (ins as CloudProfile) ?? null;
}

export async function pushCloudSave(
  uid: string,
  username: string,
  saveData: SaveData,
  tradeBanRemainingSec: number,
  tradeCancelCount: number
) {
  await supabase
    .from('profiles')
    .update({
      save_data: saveData,
      trade_ban_remaining_sec: Math.max(0, Math.round(tradeBanRemainingSec)),
      trade_cancel_count: Math.max(0, Math.round(tradeCancelCount)),
      updated_at: new Date().toISOString()
    })
    .eq('id', uid);

  await supabase.from('player_directory').upsert({
    id: uid,
    username,
    level: saveData.level,
    current_map: saveData.currentMap,
    updated_at: new Date().toISOString()
  });
}

export function sendCombatLogDrop(
  accessToken: string,
  mapId: string,
  x: number,
  y: number,
  ownerName: string,
  droppedItems: WorldDropPayloadItem[],
  updatedSave: SaveData
) {
  try {
    fetch(`${SUPABASE_URL}/functions/v1/combat-log-drop`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        access_token: accessToken,
        map_id: mapId,
        x,
        y,
        owner_name: ownerName,
        dropped_items: droppedItems,
        updated_save: updatedSave
      })
    }).catch(() => {});
  } catch { /* ignore */ }
}

export interface WorldDropRow {
  id: string;
  map_id: string;
  x: number;
  y: number;
  owner_id: string;
  owner_name: string;
  payload: WorldDropPayloadItem[];
}

export async function fetchWorldDrops(mapId: string): Promise<WorldDropRow[]> {
  const { data } = await supabase
    .from('world_drops')
    .select('id, map_id, x, y, owner_id, owner_name, payload')
    .eq('map_id', mapId)
    .is('claimed_by', null);
  return (data as WorldDropRow[]) ?? [];
}

export async function claimWorldDrop(dropId: string, uid: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('world_drops')
    .update({ claimed_by: uid })
    .eq('id', dropId)
    .is('claimed_by', null)
    .select('id')
    .maybeSingle();
  return !error && !!data;
}

export async function fetchFriendIds(uid: string): Promise<string[]> {
  const { data } = await supabase
    .from('friendships')
    .select('user_a, user_b, status')
    .eq('status', 'accepted')
    .or(`user_a.eq.${uid},user_b.eq.${uid}`);
  if (!data) return [];
  return data.map((r) => (r.user_a === uid ? r.user_b : r.user_a));
}

export async function saveFriendship(userA: string, userB: string) {
  await supabase.from('friendships').upsert({
    user_a: userA,
    user_b: userB,
    status: 'accepted'
  });
}

export async function fetchMapServerState(mapId: string, shardId: number): Promise<ServerWorldState | null> {
  const { data, error } = await supabase
    .from('map_servers')
    .select('opened_props, slain_bosses, boss_defeated')
    .eq('map_id', mapId)
    .eq('shard_id', shardId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    openedProps: Array.isArray(data.opened_props) ? data.opened_props : [],
    slainBosses: Array.isArray(data.slain_bosses) ? data.slain_bosses : [],
    bossDefeated: !!data.boss_defeated
  };
}

export async function saveMapServerState(mapId: string, shardId: number, state: ServerWorldState): Promise<void> {
  await supabase.from('map_servers').upsert(
    {
      map_id: mapId,
      shard_id: shardId,
      opened_props: state.openedProps,
      slain_bosses: state.slainBosses,
      boss_defeated: state.bossDefeated,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'map_id,shard_id' }
  );
}

export async function resetMapServerState(mapId: string, shardId: number): Promise<void> {
  await saveMapServerState(mapId, shardId, { openedProps: [], slainBosses: [], bossDefeated: false });
}

const GUEST_ID_KEY = 'exile_guest_id_v1';
const GUEST_LOCAL_SEQ_KEY = 'exile_guest_local_seq_v1';
const GUEST_CLASS_KEY = 'exile_guest_class_v1';

export function getLockedGuestClass(): CharacterClass | null {
  try {
    const val = localStorage.getItem(GUEST_CLASS_KEY);
    return val === 'damage_dealer' || val === 'support' ? val : null;
  } catch {
    return null;
  }
}

export function lockGuestClass(cls: CharacterClass): CharacterClass {
  const existing = getLockedGuestClass();
  if (existing) return existing;
  try { localStorage.setItem(GUEST_CLASS_KEY, cls); } catch { /* ignore */ }
  return cls;
}

export async function lockAccountCharacterClass(uid: string, cls: CharacterClass): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ character_class: cls })
      .eq('id', uid)
      .is('character_class', null)
      .select('character_class')
      .maybeSingle();
    if (error) return false;
    return !!data || true;
  } catch {
    return false;
  }
}

export function getCachedGuestId(): string | null {
  try {
    const val = localStorage.getItem(GUEST_ID_KEY);
    return val && /^\d{8}$/.test(val) ? val : null;
  } catch {
    return null;
  }
}

export async function claimNextGuestId(): Promise<string> {
  const cached = getCachedGuestId();
  if (cached) return cached;

  try {
    const { data, error } = await supabase.rpc('claim_next_guest_id');
    if (!error && typeof data === 'string' && /^\d{8}$/.test(data)) {
      try { localStorage.setItem(GUEST_ID_KEY, data); } catch { /* ignore */ }
      return data;
    }
  } catch { /* fallback below */ }

  let next = 1;
  try {
    const raw = localStorage.getItem(GUEST_LOCAL_SEQ_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    next = Number.isFinite(parsed) && parsed >= 1 ? parsed + 1 : 1;
    localStorage.setItem(GUEST_LOCAL_SEQ_KEY, String(next));
  } catch { /* ignore */ }
  const id = String(next).padStart(8, '0');
  try { localStorage.setItem(GUEST_ID_KEY, id); } catch { /* ignore */ }
  return id;
}

export async function claimPublicServer(
  playerId: string,
  username: string,
  mapId: string,
  platform: PlayerPlatform,
  characterClass: CharacterClass,
  level: number
): Promise<{ serverId: number; playerCount: number }> {
  try {
    const { data, error } = await supabase.rpc('claim_public_server', {
      p_player_id: playerId,
      p_username: username,
      p_map_id: mapId,
      p_platform: platform,
      p_character_class: characterClass,
      p_level: level
    });
    if (!error && Array.isArray(data) && data[0]?.server_id) {
      return {
        serverId: Number(data[0].server_id),
        playerCount: Number(data[0].player_count || 1)
      };
    }
  } catch { /* fallback below */ }
  return { serverId: 1, playerCount: 1 };
}

export async function heartbeatPublicServer(
  playerId: string,
  username: string,
  mapId: string,
  serverId: number,
  platform: PlayerPlatform,
  characterClass: CharacterClass,
  level: number
): Promise<void> {
  if (!playerId || serverId < 1 || serverId > 99) return;
  try {
    await supabase.from('server_players').upsert({
      player_id: playerId,
      username: username.slice(0, 28) || 'Exile',
      map_id: mapId,
      server_id: serverId,
      platform,
      character_class: characterClass,
      level: Math.max(1, level),
      last_seen: new Date().toISOString()
    });
  } catch { /* ignore */ }
}

export async function leavePublicServer(playerId: string): Promise<void> {
  if (!playerId) return;
  try {
    await supabase.from('server_players').delete().eq('player_id', playerId);
  } catch { /* ignore */ }
}

export function sendLeavePublicServerBeacon(playerId: string): void {
  if (!playerId) return;
  try {
    fetch(`${SUPABASE_URL}/rest/v1/server_players?player_id=eq.${encodeURIComponent(playerId)}`, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
      }
    }).catch(() => {});
  } catch { /* ignore */ }
}

export async function fetchServerPlayers(serverId: number): Promise<ServerPlayerInfo[]> {
  try {
    const cutoff = new Date(Date.now() - 45000).toISOString();
    const { data, error } = await supabase
      .from('server_players')
      .select('player_id, username, map_id, platform, character_class, level')
      .eq('server_id', serverId)
      .gte('last_seen', cutoff);
    if (error || !data) return [];
    return data.map((row) => ({
      id: row.player_id,
      username: row.username,
      mapId: row.map_id,
      platform: row.platform === 'mobile' ? 'mobile' : 'pc',
      characterClass: row.character_class === 'support' ? 'support' : 'damage_dealer',
      level: row.level || 1
    }));
  } catch {
    return [];
  }
}
