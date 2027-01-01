// Automated aiming, layered upper/lower-body orientation & weapon-socket synchronization test.
// Verifies 360-degree aiming, 8-direction locomotion while firing behind/sideways,
// anatomical torso twist limits (no 180-degree torso twisting), reverse-stride backpedal,
// zero 1-frame socket lag, and mobile touch aiming + target retention hysteresis.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const server = await createServer({ server: { host: '127.0.0.1', port: 5248, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader']
  });
  await verifyDesktopAiming();
  await verifyMobileAiming();
  console.log('ALL AIMING & SOCKET SYNC CHECKS PASSED.');
} finally {
  await browser?.close();
  await server.close();
}

async function createPage(mobile) {
  const viewport = mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, serviceWorkers: 'block'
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
  await page.addInitScript(() => localStorage.setItem('exile_guest_id_v1', '99999998'));
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('btn-guest').click();
    document.getElementById('btn-confirm-class').click();
  });
  await page.waitForFunction(() => window.game?.started && window.game?.threeEnemies?.worldManager?.activeHeroes?.has('local_player'),
    null, { timeout: 60000 });
  return { context, page, errors };
}

async function verifyDesktopAiming() {
  const { context, page, errors } = await createPage(false);
  try {
    const summary = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
      const e = window.game;
      e.player.iFrames = 99;
      e.player.mana = e.player.maxMana;
      // Wait for V2 hero GLB to finish loading & attach
      for (let i = 0; i < 60; i++) {
        await frame();
        const dbg = e.threeEnemies.getHeroAimDebugState('local_player');
        if (dbg?.hasSocket) break;
      }

      // 1. 360-degree sweep (12 directions) while stationary: weapon yaw & projectile direction must match aim!
      let max360ErrDeg = 0;
      let socketFoundCount = 0;
      const dist = 120;
      for (let k = 0; k < 12; k++) {
        const aimAngle = (k / 12) * Math.PI * 2 - Math.PI;
        const tx = e.player.x + Math.cos(aimAngle) * dist;
        const ty = e.player.y - 6 + Math.sin(aimAngle) * dist;
        e.mouse.sx = tx - e.camX;
        e.mouse.sy = ty - e.camY;
        e.mouse.wx = tx;
        e.mouse.wy = ty;
        e.skillSlots.split_arrow.cooldown = 0;
        e.player.mana = e.player.maxMana;
        const before = e.projectiles.length;
        e.castSkill('split_arrow');
        const dbg = e.threeEnemies.getHeroAimDebugState('local_player');
        if (dbg?.hasSocket) socketFoundCount++;
        const spawned = e.projectiles.slice(before);
        const proj = spawned[Math.floor(spawned.length / 2)];
        if (!proj) throw new Error('No projectile spawned at sweep step ' + k);
        const projAngle = Math.atan2(proj.vy, proj.vx);
        const expectedYaw = Math.atan2(Math.cos(aimAngle), Math.sin(aimAngle));
        const yawErr = Math.abs(wrapPi(dbg.effectiveWeaponYaw - expectedYaw)) * 180 / Math.PI;
        // Exact ray-convergence check: projectile launched from animated weapon socket must hit (tx, ty) dead-center!
        const expectedProjAngle = Math.atan2(ty - proj.y, tx - proj.x);
        const rayErrDeg = Math.abs(wrapPi(projAngle - expectedProjAngle)) * 180 / Math.PI;
        const sockErrPx = Math.hypot(proj.x - (e.player.x + dbg.weaponDx), proj.y - (e.player.y + 2 + dbg.weaponDy));
        if (yawErr > max360ErrDeg) max360ErrDeg = yawErr;
        if (yawErr > 4) throw new Error(`360 weapon yaw mismatch at step ${k}: ${yawErr.toFixed(1)} deg`);
        if (rayErrDeg > 1.0) throw new Error(`360 projectile ray miss at step ${k}: ${rayErrDeg.toFixed(2)} deg`);
        if (dbg.hasSocket && sockErrPx > 1.5) throw new Error(`360 socket origin mismatch at step ${k}: ${sockErrPx.toFixed(2)} px`);
        if (Math.abs(dbg.torsoTwist) > 1.16) throw new Error(`Unnatural torso twist: ${dbg.torsoTwist}`);
        await frame();
      }

      // 2. 8-direction movement while firing OPPOSITE (retreating) and PERPENDICULAR (strafing)
      const dirs = [
        ['d'], ['d', 's'], ['s'], ['a', 's'],
        ['a'], ['a', 'w'], ['w'], ['d', 'w']
      ];
      let backpedalCount = 0;
      let maxTwistRad = 0;
      let maxOppositeErrDeg = 0;
      const startX = e.player.x, startY = e.player.y;
      for (const keys of dirs) {
        e.player.x = startX; e.player.y = startY;
        e.player.vx = 0; e.player.vy = 0;
        for (const k of keys) e.keys.add(k);
        for (let i = 0; i < 6; i++) await frame();
        const moveAng = e.playerMoveAngle;

        // Fire BACKWARD (moveAng + PI) while running forward!
        const backAng = wrapPi(moveAng + Math.PI);
        const btx = e.player.x + Math.cos(backAng) * 140;
        const bty = e.player.y - 6 + Math.sin(backAng) * 140;
        e.mouse.sx = btx - e.camX; e.mouse.sy = bty - e.camY;
        e.mouse.wx = btx; e.mouse.wy = bty;
        e.skillSlots.split_arrow.cooldown = 0;
        e.player.mana = e.player.maxMana;
        const b0 = e.projectiles.length;
        e.castSkill('split_arrow');
        const dbgBack = e.threeEnemies.getHeroAimDebugState('local_player');
        const projBack = e.projectiles[b0];
        if (!projBack) throw new Error('No backpedal projectile for keys ' + keys.join('+'));
        if (dbgBack.isBackpedal) backpedalCount++;
        maxTwistRad = Math.max(maxTwistRad, Math.abs(dbgBack.torsoTwist));
        const expectedBackYaw = Math.atan2(Math.cos(backAng), Math.sin(backAng));
        const backYawErr = Math.abs(wrapPi(dbgBack.effectiveWeaponYaw - expectedBackYaw)) * 180 / Math.PI;
        maxOppositeErrDeg = Math.max(maxOppositeErrDeg, backYawErr);
        if (backYawErr > 4) throw new Error(`Backpedal weapon yaw mismatch (${keys.join('+')}): ${backYawErr.toFixed(1)} deg`);
        if (Math.abs(dbgBack.torsoTwist) > 1.15) throw new Error(`180 torso twist bug detected: ${dbgBack.torsoTwist}`);

        // Fire PERPENDICULAR (+PI/2) while strafing!
        const perpAng = wrapPi(moveAng + Math.PI / 2);
        const ptx = e.player.x + Math.cos(perpAng) * 140;
        const pty = e.player.y - 6 + Math.sin(perpAng) * 140;
        e.mouse.sx = ptx - e.camX; e.mouse.sy = pty - e.camY;
        e.mouse.wx = ptx; e.mouse.wy = pty;
        e.skillSlots.split_arrow.cooldown = 0;
        e.player.mana = e.player.maxMana;
        const p0 = e.projectiles.length;
        e.castSkill('split_arrow');
        const dbgPerp = e.threeEnemies.getHeroAimDebugState('local_player');
        const projPerp = e.projectiles[p0];
        if (!projPerp) throw new Error('No strafe projectile for keys ' + keys.join('+'));
        maxTwistRad = Math.max(maxTwistRad, Math.abs(dbgPerp.torsoTwist));
        const expectedPerpYaw = Math.atan2(Math.cos(perpAng), Math.sin(perpAng));
        const perpYawErr = Math.abs(wrapPi(dbgPerp.effectiveWeaponYaw - expectedPerpYaw)) * 180 / Math.PI;
        if (perpYawErr > 4) throw new Error(`Strafe weapon yaw mismatch (${keys.join('+')}): ${perpYawErr.toFixed(1)} deg`);

        for (const k of keys) e.keys.delete(k);
      }

      return {
        socketFoundCount,
        max360ErrDeg: +max360ErrDeg.toFixed(2),
        backpedalCount,
        maxTwistDeg: +(maxTwistRad * 180 / Math.PI).toFixed(1),
        maxOppositeErrDeg: +maxOppositeErrDeg.toFixed(2)
      };
    });
    assert.equal(errors.length, 0, 'Desktop aiming errors: ' + errors.join('; '));
    assert.ok(summary.socketFoundCount >= 10, 'Expected animated weapon socket sampled: ' + JSON.stringify(summary));
    assert.equal(summary.backpedalCount, 8, 'Expected backpedal activation in all 8 directions: ' + JSON.stringify(summary));
    assert.ok(summary.maxTwistDeg <= 66, 'Torso twist exceeded anatomical limit: ' + JSON.stringify(summary));
    console.log('desktop aiming:', JSON.stringify(summary));
  } finally {
    await context.close();
  }
}

async function verifyMobileAiming() {
  const { context, page, errors } = await createPage(true);
  try {
    const summary = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
      const e = window.game;
      e.player.iFrames = 99;
      e.player.mana = e.player.maxMana;
      // Place two enemies: one in front-right (90px), one behind-left (80px -> within 32px hysteresis margin!)
      const living = e.world.enemies.filter(x => !x.dead);
      if (living.length < 2) throw new Error('Need at least 2 enemies for mobile hysteresis test');
      const e1 = living[0], e2 = living[1];
      e1.x = e.player.x + 90; e1.y = e.player.y; e1.stealthCloak = false;
      e2.x = e.player.x - 160; e2.y = e.player.y; e2.stealthCloak = false;
      // Lock onto e1 while moving left (retreating)
      e.setTouchMove(-1, 0);
      for (let i = 0; i < 4; i++) await frame();
      const firstLock = e.mobileAimTarget?.enemyId;
      // Move e2 slightly closer than e1 (82px vs 90px -> only 8px closer, < 32px hysteresis margin!)
      e2.x = e.player.x - 82; e2.y = e.player.y;
      await frame();
      const heldLock = e.mobileAimTarget?.enemyId;
      e.skillSlots.split_arrow.cooldown = 0;
      const b0 = e.projectiles.length;
      e.castSkill('split_arrow');
      const spawned = e.projectiles.slice(b0);
      const proj = spawned[Math.floor(spawned.length / 2)];
      const dbg = e.threeEnemies.getHeroAimDebugState('local_player');
      e.setTouchMove(0, 0);
      const aimToE1 = Math.atan2(e1.y - 6 - proj.y, e1.x - proj.x);
      const projAngle = Math.atan2(proj.vy, proj.vx);
      const errDeg = Math.abs(wrapPi(projAngle - aimToE1)) * 180 / Math.PI;
      return {
        firstLock,
        heldLock,
        retainedTarget: firstLock === e1.id && heldLock === e1.id,
        errDeg: +errDeg.toFixed(2),
        isBackpedal: !!dbg?.isBackpedal
      };
    });
    assert.equal(errors.length, 0, 'Mobile aiming errors: ' + errors.join('; '));
    assert.ok(summary.retainedTarget, 'Mobile target hysteresis failed: ' + JSON.stringify(summary));
    assert.ok(summary.errDeg < 10, 'Mobile projectile did not fire at locked target: ' + JSON.stringify(summary));
    console.log('mobile aiming:', JSON.stringify(summary));
  } finally {
    await context.close();
  }
}
