import { useNavigate } from 'react-router-dom';
import { Color, PieceType } from '@skillchess/engine';
import { getSkillMetadata } from '@skillchess/skill-data';
import { ArrowLeft, Swords } from 'lucide-react';
import { PieceSvg } from '../components/PieceSvg.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useGameStore } from '../stores/gameStore.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useSessionStore } from '../stores/sessionStore.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

export function VersusPage() {
  const navigate = useNavigate();
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const { loadouts } = useLoadoutStore();
  const { startLocalGame } = useGameStore();

  const handleStart = () => {
    startLocalGame(loadouts.w, loadouts.b);
    navigate('/game');
  };

  const renderColumn = (color: Color) => (
    <div className="flex-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
        <h2 className="text-lg font-bold text-white">
          {color === 'w' ? t.white : t.black}
        </h2>
        <span
          className={`h-4 w-4 rounded-full border ${
            color === 'w'
              ? 'bg-slate-100 border-slate-400'
              : 'bg-slate-800 border-slate-400'
          }`}
        />
      </div>
      <div className="space-y-2.5">
        {PIECE_ORDER.map((pt) => {
          const meta = getSkillMetadata(loadouts[color][pt]);
          if (!meta) return null;
          return (
            <div
              key={pt}
              className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800">
                <PieceSvg type={pt} color={color} className="h-7 w-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-100">{meta.name[lang]}</span>
                  {!meta.isDefault && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      {t.customBadge}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{meta.summary[lang]}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-400">
          Chess Frontiers
        </span>
        <h1 className="mt-1 text-3xl font-extrabold text-white">
          {t.white} <span className="text-amber-400">VS</span> {t.black}
        </h1>
      </div>

      <div className="flex flex-col gap-5 md:flex-row md:items-stretch">
        {renderColumn('w')}
        {renderColumn('b')}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/loadout')}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.backToLoadout}
        </button>
        <button
          type="button"
          onClick={handleStart}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-7 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-400"
        >
          <Swords className="h-4 w-4" />
          {t.readyBattle}
        </button>
      </div>
    </div>
  );
}
