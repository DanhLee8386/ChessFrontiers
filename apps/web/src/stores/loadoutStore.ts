import { create } from 'zustand';
import { Color, DEFAULT_LOADOUT, Loadout, PieceType, SkillId } from '@skillchess/engine';
import { getSkillsMetadataForPiece } from '@skillchess/skill-data';

export interface LoadoutPreset {
  id: string;
  name: string;
  loadout: Loadout;
}

const STORAGE_KEY = 'chess-frontiers-presets-v1';

function loadPresetsFromStorage(): LoadoutPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LoadoutPreset[];
  } catch {
    return [];
  }
}

function savePresetsToStorage(presets: LoadoutPreset[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}

const PIECE_TYPES: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

interface LoadoutStoreState {
  loadouts: Record<Color, Loadout>;
  presets: LoadoutPreset[];
  setSkill: (color: Color, piece: PieceType, skillId: SkillId) => void;
  resetLoadout: (color: Color) => void;
  randomizeLoadout: (color: Color) => void;
  applyPreset: (color: Color, presetId: string) => void;
  savePreset: (name: string, loadout: Loadout) => void;
  deletePreset: (presetId: string) => void;
}

export const useLoadoutStore = create<LoadoutStoreState>((set, get) => ({
  loadouts: {
    w: { ...DEFAULT_LOADOUT },
    b: { ...DEFAULT_LOADOUT },
  },
  presets: loadPresetsFromStorage(),

  setSkill: (color, piece, skillId) =>
    set((s) => ({
      loadouts: {
        ...s.loadouts,
        [color]: {
          ...s.loadouts[color],
          [piece]: skillId,
        },
      },
    })),

  resetLoadout: (color) =>
    set((s) => ({
      loadouts: {
        ...s.loadouts,
        [color]: { ...DEFAULT_LOADOUT },
      },
    })),

  randomizeLoadout: (color) => {
    const random = { ...DEFAULT_LOADOUT };
    for (const pt of PIECE_TYPES) {
      const options = getSkillsMetadataForPiece(pt);
      if (options.length > 0) {
        random[pt] = options[Math.floor(Math.random() * options.length)].id;
      }
    }
    set((s) => ({
      loadouts: {
        ...s.loadouts,
        [color]: random,
      },
    }));
  },

  applyPreset: (color, presetId) => {
    const preset = get().presets.find((p) => p.id === presetId);
    if (!preset) return;
    set((s) => ({
      loadouts: {
        ...s.loadouts,
        [color]: { ...preset.loadout },
      },
    }));
  },

  savePreset: (name, loadout) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: LoadoutPreset[] = [
      ...get().presets,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        loadout: { ...loadout },
      },
    ];
    savePresetsToStorage(next);
    set({ presets: next });
  },

  deletePreset: (presetId) => {
    const next = get().presets.filter((p) => p.id !== presetId);
    savePresetsToStorage(next);
    set({ presets: next });
  },
}));
