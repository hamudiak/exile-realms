// Verifies 100% VFX profile + icon atlas coverage across all 81 active skills and 6 dragon abilities.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const skillIds = Array.from(file('src/game/skills.ts').matchAll(/^    id: '([a-z0-9_]+)'/gm), (m) => m[1]);
assert.equal(skillIds.length, 81, `Expected 81 active skills, found ${skillIds.length}`);

const dragonSkillIds = ['fire_charge', 'abomination', 'solar_blaze', 'cinder_cataclysm', 'frost_torrent', 'nemesis_maelstrom'];

const vfxSrc = file('src/game/skillVfx.ts');
const registryStart = vfxSrc.indexOf('export const SKILL_VFX_PROFILES');
const registryEnd = vfxSrc.indexOf('};', registryStart);
assert.ok(registryStart > 0 && registryEnd > registryStart, 'SKILL_VFX_PROFILES registry missing');
const registryBlock = vfxSrc.slice(registryStart, registryEnd);

const vfxEntries = new Map();
for (const m of registryBlock.matchAll(/^\s+([a-z0-9_]+):\s*mkProf\('([a-z_]+)',\s*'([a-z_]+)',\s*'([a-z_]+)',\s*'([a-z0-9_]+)'/gm)) {
  vfxEntries.set(m[1], { family: m[2], shape: m[3], theme: m[4], gesture: m[5] });
}

const missingActive = skillIds.filter((id) => !vfxEntries.has(id));
assert.equal(missingActive.length, 0, 'Missing VFX profiles for active skills: ' + missingActive.join(', '));

const missingDragon = dragonSkillIds.filter((id) => !vfxEntries.has(id));
assert.equal(missingDragon.length, 0, 'Missing VFX profiles for dragon skills: ' + missingDragon.join(', '));

const families = new Set(Array.from(vfxEntries.values()).map((v) => v.family));
for (const fam of ['fire', 'ice', 'lightning', 'void', 'poison', 'holy', 'physical', 'ranged']) {
  assert.ok(families.has(fam), 'Missing elemental family representation: ' + fam);
}

const shapes = new Set(Array.from(vfxEntries.values()).map((v) => v.shape));
assert.ok(shapes.size >= 10, `Expected rich variety of VFX shapes (>=10), found ${shapes.size}`);

// Verify icon atlas coverage matches all 81 active skills
const atlasSlots = Array.from(file('src/game/skillArt.ts').split('];')[0].matchAll(/'([a-z0-9_]+)'/g), (m) => m[1]);
assert.equal(atlasSlots.length, 81, 'Expected 81 icon atlas slots');
assert.deepEqual(new Set(atlasSlots), new Set(skillIds), 'Icon atlas mismatch against SKILL_ORDER');

console.log(`Skills VFX & icon coverage passed: ${skillIds.length} active + ${dragonSkillIds.length} dragon skills, ${families.size} families, ${shapes.size} distinct VFX shapes.`);
