import { Loadout, PieceType, SkillDef, SkillId, ValidationResult } from '../types.js';

const registry = new Map<SkillId, SkillDef>();

export function registerSkill(skill: SkillDef): void {
  registry.set(skill.id, skill);
}

export function getSkill(id: SkillId): SkillDef {
  const skill = registry.get(id);
  if (!skill) {
    throw new Error(`Unknown skill id: ${id}`);
  }
  return skill;
}

export function hasSkill(id: SkillId): boolean {
  return registry.has(id);
}

export function skillsFor(piece: PieceType): SkillDef[] {
  const result: SkillDef[] = [];
  for (const s of registry.values()) {
    if (s.piece === piece) result.push(s);
  }
  return result;
}

export function allSkills(): SkillDef[] {
  return [...registry.values()];
}

const PIECE_TYPES: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

export function validateLoadout(loadout: Loadout): ValidationResult {
  const errors: string[] = [];
  for (const pt of PIECE_TYPES) {
    const id = loadout[pt];
    if (!id) {
      errors.push(`Missing skill for piece ${pt}`);
      continue;
    }
    const def = registry.get(id);
    if (!def) {
      errors.push(`Unknown skill "${id}" for piece ${pt}`);
    } else if (def.piece !== pt) {
      errors.push(`Skill "${id}" belongs to ${def.piece}, not ${pt}`);
    }
  }
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
