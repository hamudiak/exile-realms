// Optional local integration test. From the repo root with Chrome installed:
// npm install --no-save --package-lock=false playwright-core@1.66.1
// node tests/flight.mjs   (or set CHROMIUM_PATH to a Chromium executable)
// Fresh contexts, mocked remote services and no changes to any production entry point.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const server = await createServer({ server: { host: '127.0.0.1', port: 5247, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader']
  });
  for (const mobile of [false, true]) await checkFlight(mobile);
} finally {
  await browser?.close();
  await server.close();
}

async function checkFlight(mobile) {
  const viewport = mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, serviceWorkers: 'block'
  });
  const origin = server.resolvedUrls.local[0];
  const errors = [];
  const writes = [];
  await context.routeWebSocket(/.*/, () => {});
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (!req.url().startsWith(origin)) {
      if (url.pathname.endsWith('/map_servers') && req.method() === 'POST') writes.push(url.pathname);
      return route.fulfill({ json: [] });
    }
    if (url.pathname !== '/src/main.ts') return route.continue();
    // Expose this instance only to this temporary browser, after Vite transpiles it.
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.game = engine;' });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('exile_guest_id_v1', '99999999'));
  await page.goto(origin + '?perf=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('btn-guest').click();
    document.getElementById('btn-confirm-class').click();
  });
  await page.waitForFunction(() => game.started && game.threeEnemies.dragonManager.models.size === 3,
    null, { timeout: 60000 });
  const results = await page.evaluate(async touch => {
    const { makeMountItem } = await import('/src/game/dragons.ts');
    const { isTileWalkable } = await import('/src/game/worldGen.ts');
    const frame = () => new Promise(requestAnimationFrame);
    const expect = (value, label) => { if (!value) throw Error(label); };
    const e = window.game;
    const player = e.player;
    const manager = e.threeEnemies.dragonManager;
    const ride = () => touch
      ? document.getElementById('tb-ride').dispatchEvent(new Event('touchstart', { cancelable: true }))
      : document.getElementById('btn-ride').click();
    expect(e.mobileMode === touch, 'input mode mismatch');
    expect(e.net.online && !e.isAuthenticated, 'expected public guest mode');
    const mapId = e.world.id, shardId = e.serverShard;
    e.net.cb.onShardSynced({ mapId, shardId, peerCount: 0, isRelogin: true });
    e.recordWorldMutation({});
    expect(e.sessionShardStates.has(mapId + ':' + shardId), 'missing local shard state');

    const ids = ['abyssal_drake', 'inferno_dragon', 'nemesis_dragon'];
    const blocker = e.world.props.filter(p => p.solid)
      .sort((a,b) => Math.hypot(a.x-player.x, a.y-player.y) - Math.hypot(b.x-player.x, b.y-player.y))[0];
    const start = { x: player.x, y: player.y, vx: 0, vy: 0 };
    for (const id of ids) {
      Object.assign(player, start);
      const mount = makeMountItem(id);
      e.ownedMounts = [mount];
      e.equipMount(mount.id);
      e.dragonSkillCooldowns = [0, 0];
      ride();
      const rig = manager.pool.get('local_player|' + id);
      if (touch) e.setTouchMove(1, 0);
      else e.keys.add('d');
      for (let i = 0; i < 5; i++) await frame();
      e.keys.delete('d');
      if (touch) e.setTouchMove(0, 0);
      expect(e.isMounted && rig?.root.visible && player.x > start.x, id + ' flight');
      player.mana = player.maxMana;
      e.castSkillSlot(0);
      await frame();
      await frame();
      expect(e.dragonSkillCooldowns[0] > 0 && rig.trail.visible && rig.trail.scale.x > 0, id + ' breath');
      const target = e.world.enemies.find(t => !t.dead && !t.dormant && !t.isUltraMythical);
      expect(target, id + ' requires a target');
      target.x = player.x + 36;
      target.y = player.y;
      e.castSkillSlot(1);
      await frame();
      await frame();
      expect(e.dragonSkillCooldowns[1] > 0 && manager.rings.count > 0 && manager.bolts.count > 0, id + ' strike');
      // Dismount directly over a blocking prop, before motion can move us off it.
      Object.assign(player, { x: blocker.x, y: blocker.y, vx: 0, vy: 0 });
      ride();
      const ts = e.world.tileSize;
      expect(isTileWalkable(e.world, Math.floor(player.x / ts), Math.floor(player.y / ts)), id + ' walkable');
      expect(!e.world.props.some(p => p.solid && Math.hypot(player.x-p.x, player.y-p.y) < p.radius + 5), id + ' blocked');
      await frame();
      await frame();
      expect(!e.isMounted && !e.dragonBreathState && !rig.root.visible, id + ' dismount');
    }

    e.player.iFrames = e.pvpProtectTimer = e.player.shield = 0;
    e.damagePlayer(1e6);
    await frame();
    expect(e.dead && document.querySelector('#death-overlay').offsetWidth, 'death UI');
    document.getElementById('btn-respawn').click();
    await frame();
    expect(!e.dead && player.hp > 0, 'respawn');

    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    for (let i = 0; i < 40 && !e.meter.textContent; i++) await frame();
    const meter = rect('#perf-meter');
    expect(meter.width && meter.top > rect('#tp-online').bottom && meter.bottom <= rect('.action-dock').top,
      'performance meter placement');
    document.getElementById('btn-gems').click();
    await frame();
    const chips = [...document.querySelectorAll('.gems-hotbar .hotbar-chip')];
    expect(chips.length > 0, 'missing Grimoire');
    for (const chip of chips) {
      const name = chip.querySelector('.hc-name').getBoundingClientRect();
      const level = chip.querySelector('.hc-lv').getBoundingClientRect();
      const key = chip.querySelector('.hc-key').getBoundingClientRect();
      expect(name.width > 0 && name.bottom <= level.top && key.right < level.left &&
        level.right <= chip.getBoundingClientRect().right, 'overlapping skill text');
    }
    return { ids, chips: chips.length };
  }, mobile);
  assert.deepEqual(writes, [], 'guest wrote to map_servers');
  assert.deepEqual(errors, []);
  console.log(viewport, results, 'passed, no guest shard writes');
  await context.close();
}
