import { SkillDef, SkillId } from './types';

export const SKILLS: Record<SkillId, SkillDef> = {
  split_arrow: {
    id: 'split_arrow',
    name: 'Split Arrow',
    keyLabel: 'LMB',
    manaCost: 2,
    baseCooldown: 0.28,
    maxSockets: 3,
    description: 'Fires crisp arrows toward the cursor. Scales with GMP, Fork, Chain & elemental gems.'
  },
  arc_shot: {
    id: 'arc_shot',
    name: 'Arc Shot',
    keyLabel: 'RMB/Q',
    manaCost: 11,
    baseCooldown: 0.85,
    maxSockets: 3,
    description: 'Unleashes crackling lightning that jumps between nearby enemies.'
  },
  whirling_dash: {
    id: 'whirling_dash',
    name: 'Whirling Dash',
    keyLabel: 'SHIFT',
    manaCost: 8,
    baseCooldown: 1.55,
    maxSockets: 2,
    description: 'Swiftly dash with brief invulnerability and leave a damaging shockwave.'
  },
  rain_of_arrows: {
    id: 'rain_of_arrows',
    name: 'Rain of Arrows',
    keyLabel: 'E',
    manaCost: 18,
    baseCooldown: 3.4,
    maxSockets: 3,
    description: 'Calls down a deadly volley of arrows at the cursor location.'
  },
  vaal_tempest: {
    id: 'vaal_tempest',
    name: 'Vaal Tempest',
    keyLabel: 'R',
    manaCost: 0,
    baseCooldown: 0.5,
    maxSockets: 3,
    isVaal: true,
    vaalCost: 100,
    description: 'Consume 100 Vaal Souls (from kills) to unleash a 5s storm of auto-targeting spirit arrows!'
  }
};

export const SKILL_ORDER: SkillId[] = [
  'split_arrow',
  'arc_shot',
  'whirling_dash',
  'rain_of_arrows',
  'vaal_tempest'
];
