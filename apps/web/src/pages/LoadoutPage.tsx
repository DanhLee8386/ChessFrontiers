import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Color, PieceType } from '@skillchess/engine';
import { getSkillsMetadataForPiece } from '@skillchess/skill-data';
import { Dices, RotateCcw, Save, Swords, Trash2 } from 'lucide-react';
import { SkillCard } from '../components/SkillCard.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useSessionStore } from '../stores/sessionStore.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

export function LoadoutPage() {
  const navigate = useNavigate();
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const {
    loadouts,
    presets,
    setSkill,
    resetLoadout,
    randomizeLoadout,
    applyPreset,
    savePreset,
    deletePreset,
  } = useLoadoutStore();

  const [activeColor, setActiveColor] = useState<Color>('w');
  const [presetName, setPresetName] = useState('');

  const currentLoadout = loadouts[activeColor];

  const handleSavePreset = () => {
    if (!presetName.trim()) return;
    savePreset(presetName, currentLoadout);
    setPresetName('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {/* Header & Side Tabs */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {t.selectLoadoutFor}{' '}
            <span className="text-amber-300">
              {activeColor === 'w' ? t.white : t.black}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            {(['w', 'b'] as Color[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setActiveColor(c)}
                className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                  activeColor === c
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {c === 'w' ? t.white : t.black}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => randomizeLoadout(activeColor)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400"
          >
            <Dices className="h-4 w-4 text-amber-400" />
            {t.randomize}
          </button>

          <button
            type="button"
            onClick={() => resetLoadout(activeColor)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            <RotateCcw className="h-4 w-4 text-slate-400" />
            {t.resetDefault}
          </button>

          <button
            type="button"
            onClick={() => navigate('/versus')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            <Swords className="h-4 w-4" />
            {t.startMatch}
          </button>
        </div>
      </div>

      {/* Presets Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.savedPresets}:
          </span>
          {presets.length === 0 ? (
            <span className="text-xs text-slate-500">{t.noPresets}</span>
          ) : (
            presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 pl-2.5 pr-1 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => applyPreset(activeColor, p.id)}
                  className="font-medium text-amber-200 hover:text-amber-100"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => deletePreset(p.id)}
                  className="rounded p-0.5 text-slate-400 hover:text-rose-400"
                  aria-label="Delete preset"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder={t.presetNamePlaceholder}
            className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSavePreset}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Save className="h-3.5 w-3.5" />
            {t.savePreset}
          </button>
        </div>
      </div>

      {/* 6 Piece Rows x 3 Skill Cards */}
      <div className="space-y-6">
        {PIECE_ORDER.map((pt) => {
          const skills = getSkillsMetadataForPiece(pt);
          return (
            <section key={pt}>
              <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wider text-slate-400">
                {t.pieceNames[pt]} ({pt})
              </h2>
              <div className="grid gap-3 md:grid-cols-3">
                {skills.map((skill) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    selected={currentLoadout[pt] === skill.id}
                    onSelect={() => setSkill(activeColor, pt, skill.id)}
                    colorPreview={activeColor}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
