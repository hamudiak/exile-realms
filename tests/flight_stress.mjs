// 50x Repeated Dragon Mount / Dismount Resource & Leak Stress Test across all 3 dragons.
// Verifies WebGL geometries, textures, programs, dragon pool count, visibility, and zero runtime errors.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const server = await createServer({ server: { host: '127.0.0.1', port: 5249, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader']
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, serviceWorkers: 'block'
  });
  const origin = server.resolvedUrls.local[0];
  const errors = [];
  await context.routeWebSocket(/.*/, () => {});
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (!req.url().startsWith(origin)) return route.fulfill({ json: [] });
    if (url.pathname !== '/src/main.ts') return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.game = engine;' });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('exile_guest_id_v1', '99999997'));
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('btn-guest').click();
    document.getElementById('btn-confirm-class').click();
  });
  await page.waitForFunction(() => window.game?.started && window.game?.threeEnemies?.dragonManager?.models?.size === 3,
    null, { timeout: 60000 });

  const report = await page.evaluate(async () => {
    const { makeMountItem } = await import('/src/game/dragons.ts');
    const frame = () => new Promise(requestAnimationFrame);
    const e = window.game;
    const mgr = e.threeEnemies.dragonManager;
    const r = e.threeEnemies.renderer;
    e.player.iFrames = 999;

    const ids = ['abyssal_drake', 'inferno_dragon', 'nemesis_dragon'];
    const mounts = ids.map(id => makeMountItem(id));
    e.ownedMounts = mounts;

    // Warm up each dragon + Skill 1 breath shader once so baseline includes compiled shaders
    for (const m of mounts) {
      e.equipMount(m.id);
      e.dragonSkillCooldowns = [0, 0];
      e.player.mana = e.player.maxMana;
      e.toggleMount();
      await frame();
      e.castSkillSlot(0);
      await frame();
      e.toggleMount();
      await frame();
    }

    let midMem = null;
    // Execute 50 full mount -> fly/cast -> dismount cycles rotating across all 3 dragons!
    let cyclesOk = 0;
    for (let i = 0; i < 50; i++) {
      const m = mounts[i % mounts.length];
      e.equipMount(m.id);
      e.dragonSkillCooldowns = [0, 0];
      e.player.mana = e.player.maxMana;
      e.toggleMount();
      await frame();
      const rig = mgr.pool.get('local_player|' + m.dragonId);
      if (!e.isMounted || !rig || !rig.root.visible) {
        throw new Error(`Mount visibility failed on cycle ${i} (${m.dragonId})`);
      }
      if (i % 10 === 0) {
        e.castSkillSlot(0);
        await frame();
      }
      e.toggleMount();
      await frame();
      if (e.isMounted || rig.root.visible) {
        throw new Error(`Dismount hide failed on cycle ${i} (${m.dragonId})`);
      }
      cyclesOk++;
      if (i === 24) {
        midMem = {
          geometries: r.info.memory.geometries,
          textures: r.info.memory.textures,
          programs: r.info.programs?.length ?? 0,
          poolSize: mgr.pool.size
        };
      }
    }

    const endMem = {
      geometries: r.info.memory.geometries,
      textures: r.info.memory.textures,
      programs: r.info.programs?.length ?? 0,
      poolSize: mgr.pool.size
    };
    return { cyclesOk, midMem, endMem };
  });

  assert.equal(errors.length, 0, 'Stress test runtime errors: ' + errors.join('; '));
  assert.equal(report.cyclesOk, 50, 'Did not finish 50 cycles');
  assert.equal(report.endMem.poolSize, report.midMem.poolSize, 'Dragon pool leaked rigs: ' + JSON.stringify(report));
  assert.equal(report.endMem.geometries, report.midMem.geometries, 'Geometry leak detected across cycles 10->50: ' + JSON.stringify(report));
  assert.equal(report.endMem.textures, report.midMem.textures, 'Texture leak detected across cycles 10->50: ' + JSON.stringify(report));
  assert.equal(report.endMem.programs, report.midMem.programs, 'Shader program leak detected across cycles 10->50: ' + JSON.stringify(report));
  console.log('50x Dragon Mount/Dismount Stress Test PASSED (zero leaks cycles 25->50):', JSON.stringify(report));
  await context.close();
} finally {
  await browser?.close();
  await server.close();
}
