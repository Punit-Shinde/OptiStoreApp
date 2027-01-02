import type { AppFeatureFlags } from '../businessConfig';
import { checkBusiness } from './checkBusiness';
import { checkCustomer } from './checkCustomer';
import { closeDay } from './closeDay';
import { collectUdhar } from './collectUdhar';
import { findWeakSpots } from './findWeakSpots';
import { orderStock } from './orderStock';
import { paySalaries } from './paySalaries';
import { planMonth } from './planMonth';
import { studySales } from './studySales';
import { testCost } from './testCost';
import { testPrice } from './testPrice';
import { testTarget } from './testTarget';
import type { Skill } from './types';

/** In the order of the "/" menu. To add a skill: write its file, then put it here. */
export const SKILLS: Skill[] = [
  closeDay,
  collectUdhar,
  orderStock,
  checkBusiness,
  checkCustomer,
  paySalaries,
  planMonth,
  studySales,
  findWeakSpots,
  testTarget,
  testPrice,
  testCost,
];

/** The skill a message asks for, and the name said with it. Null for any other message. */
export function findSkill(message: string, flags: AppFeatureFlags): { skill: Skill; about: string } | null {
  const text = message
    .toLowerCase()
    .replace(/^\s*\//, '')
    .replace(/@/g, '')
    .replace(/['’]/g, '')
    .replace(/[?!.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^please /, '');
  for (const skill of SKILLS) {
    if (skill.module && !flags[skill.module]) continue;
    for (const pattern of skill.says) {
      const found = text.match(pattern);
      if (found) return { skill, about: found[1]?.trim() || '' };
    }
  }
  return null;
}
