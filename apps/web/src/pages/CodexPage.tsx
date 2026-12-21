import { useState } from 'react';
import { PieceTypeKey, SKILLS_METADATA } from '@skillchess/skill-data';
import { SkillCard } from '../components/SkillCard.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useSessionStore } from '../stores/sessionStore.js';

const FILTERS: ('ALL' | PieceTypeKey)[] = ['ALL', 'K', 'Q', 'R', 'B', 'N', 'P'];

export function CodexPage() {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const [filter, setFilter] = useState<'ALL' | PieceTypeKey>('ALL');

  const filtered =
    filter === 'ALL'
      ? SKILLS_METADATA
      : SKILLS_METADATA.filter((s) => s.piece === filter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t.codexTitle}</h1>
          <p className="mt-1 text-sm text-slate-400">{t.openCodexDesc}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === f
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              {f === 'ALL' ? t.allPieces : t.pieceNames[f]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((skill) => (
          <SkillCard key={skill.id} skill={skill} />
        ))}
      </div>
    </div>
  );
}
