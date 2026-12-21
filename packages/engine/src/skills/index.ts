import './pawn/default.js';
import './pawn/crown.js';
import './pawn/retreat.js';

import './rook/default.js';
import './rook/pierce.js';
import './rook/guard.js';

import './bishop/default.js';
import './bishop/switch.js';
import './bishop/slip.js';

import './knight/default.js';
import './knight/assassin.js';
import './knight/leap.js';

import './queen/default.js';
import './queen/guard.js';
import './queen/aura.js';

import './king/default.js';
import './king/awakening.js';
import './king/domain.js';

export { SKILL_BALANCE } from './balance.js';
export { isKingAwakened } from './king/awakening.js';
export { registerSkill, getSkill, hasSkill, skillsFor, allSkills, validateLoadout } from './registry.js';
