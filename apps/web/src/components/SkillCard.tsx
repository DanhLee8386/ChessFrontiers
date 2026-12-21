import { SkillMetadata } from '@skillchess/skill-data';
import { Sparkles } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useSessionStore } from '../stores/sessionStore.js';
import { PieceSvg } from './PieceSvg.js';

interface SkillCardProps {
  skill: SkillMetadata;
  selected?: boolean;
  onSelect?: () => void;
  colorPreview?: 'w' | 'b';
}

export function SkillCard({
  skill,
  selected = false,
  onSelect,
  colorPreview = 'w',
}: SkillCardProps) {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
        selected
          ? 'border-amber-400 bg-amber-500/10 shadow-[0_0_20px_rgba(251,191,36,0.15)]'
          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:bg-slate-900'
      } ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/90 border border-slate-700/70">
              <PieceSvg type={skill.piece} color={colorPreview} className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">{skill.name[lang]}</h3>
              <span className="text-[11px] text-slate-400">{t.pieceNames[skill.piece]}</span>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              skill.isDefault
                ? 'bg-slate-800 text-slate-400'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }`}
          >
            {!skill.isDefault && <Sparkles className="h-2.5 w-2.5" />}
            {skill.isDefault ? t.defaultBadge : t.customBadge}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-300">{skill.summary[lang]}</p>
      </div>

      {!skill.isDefault && (
        <div className="mt-3 rounded-lg border border-rose-500/20 bg-rose-950/30 px-2.5 py-1.5 text-[11px] text-rose-200/90">
          <span className="font-semibold text-rose-300">{t.tradeoff}: </span>
          {skill.tradeoff[lang]}
        </div>
      )}
    </button>
  );
}
