export interface SkillMetadata {
  id: string;
  piece: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
  isDefault: boolean;
  name: { vi: string; en: string };
  summary: { vi: string; en: string };
  tradeoff: { vi: string; en: string };
  since: string;
}

export const SKILLS_METADATA: SkillMetadata[] = [];
