import { create } from 'zustand';
import { Lang } from '../i18n/translations.js';

interface SessionState {
  lang: Lang;
  soundEnabled: boolean;
  autoFlip: boolean;
  setLang: (lang: Lang) => void;
  toggleSound: () => void;
  toggleAutoFlip: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  lang: 'vi',
  soundEnabled: true,
  autoFlip: false,
  setLang: (lang) => set({ lang }),
  toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
  toggleAutoFlip: () => set((s) => ({ autoFlip: !s.autoFlip })),
}));
